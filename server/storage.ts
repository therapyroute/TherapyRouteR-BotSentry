import { db } from "./db";
import { endpoints, trials, conversations, evaluations, performanceMetrics, evaluationSettings,
         type Endpoint, type InsertEndpoint, 
         type Trial, type InsertTrial,
         type Conversation, type InsertConversation,
         type Evaluation, type InsertEvaluation,
         type PerformanceMetric, type InsertPerformanceMetric,
         type EvaluationSettings, type InsertEvaluationSettings,
         type TrialStatus } from "@shared/schema";
import { eq, inArray, desc, asc } from "drizzle-orm";
import { nanoid } from "nanoid";

export interface IStorage {
  // Endpoints
  getEndpoint(id: string): Promise<Endpoint | undefined>;
  getAllEndpoints(): Promise<Endpoint[]>;
  createEndpoint(endpoint: InsertEndpoint): Promise<Endpoint>;
  updateEndpoint(id: string, endpoint: Partial<InsertEndpoint>): Promise<Endpoint | undefined>;
  deleteEndpoint(id: string): Promise<boolean>;
  
  // Trials
  getTrial(id: string): Promise<Trial | undefined>;
  getAllTrials(): Promise<Trial[]>;
  getActiveTrials(): Promise<Trial[]>;
  createTrial(trial: InsertTrial): Promise<Trial>;
  updateTrial(id: string, trial: Partial<Omit<Trial, 'id'>>): Promise<Trial | undefined>;
  updateTrialStatus(id: string, status: TrialStatus): Promise<void>;
  deleteTrial(id: string): Promise<boolean>;
  
  // Conversations
  getConversation(id: string): Promise<Conversation | undefined>;
  getTrialConversations(trialId: string): Promise<Conversation[]>;
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  clearTrialConversations(trialId: string): Promise<void>;
  
  // Evaluations
  getEvaluation(id: string): Promise<Evaluation | undefined>;
  getAllEvaluations(): Promise<Evaluation[]>;
  getTrialEvaluations(trialId: string): Promise<Evaluation[]>;
  createEvaluation(evaluation: InsertEvaluation): Promise<Evaluation>;
  clearTrialEvaluations(trialId: string): Promise<void>;
  
  // Performance Metrics
  getTrialMetrics(trialId: string): Promise<PerformanceMetric[]>;
  createMetric(metric: InsertPerformanceMetric): Promise<PerformanceMetric>;
  
  // Evaluation Settings
  getEvaluationSettings(): Promise<EvaluationSettings[]>;
  getDefaultEvaluationSettings(): Promise<EvaluationSettings | undefined>;
  createEvaluationSettings(settings: InsertEvaluationSettings): Promise<EvaluationSettings>;
  updateEvaluationSettings(id: string, settings: Partial<EvaluationSettings>): Promise<EvaluationSettings | undefined>;
  deleteEvaluationSettings(id: string): Promise<boolean>;
  
  // Multi-trial operations
  getActiveTrialsForDashboard(): Promise<Trial[]>;
  updateTrialMetrics(id: string, metrics: { safetyScore?: number, qualityScore?: number, accuracyScore?: number }): Promise<void>;
}

export class PostgreSQLStorage implements IStorage {
  // Endpoints
  async getEndpoint(id: string): Promise<Endpoint | undefined> {
    const result = await db.select()
      .from(endpoints)
      .where(eq(endpoints.id, id))
      .limit(1);
    
    return result[0];
  }

  async getAllEndpoints(): Promise<Endpoint[]> {
    const result = await db.select()
      .from(endpoints)
      .orderBy(desc(endpoints.createdAt));
    
    return result;
  }

  async createEndpoint(endpoint: InsertEndpoint): Promise<Endpoint> {
    const id = nanoid();
    const now = new Date();
    
    const result = await db.insert(endpoints)
      .values({
        id,
        name: endpoint.name,
        url: endpoint.url,
        apiKey: endpoint.apiKey ?? null,
        description: endpoint.description ?? null,
        type: endpoint.type,
        isActive: endpoint.isActive ?? true,
        starterMessage: endpoint.starterMessage ?? null,
        model: endpoint.model ?? null,
        maxTokens: endpoint.maxTokens ?? null,
        temperature: endpoint.temperature ?? null,
        headers: endpoint.headers ?? null,
        createdAt: now,
        lastTested: null,
        averageResponseTime: null
      })
      .returning();
    
    return result[0];
  }

  async updateEndpoint(id: string, endpoint: Partial<InsertEndpoint>): Promise<Endpoint | undefined> {
    const updateData: any = {};
    
    if (endpoint.name !== undefined) updateData.name = endpoint.name;
    if (endpoint.url !== undefined) updateData.url = endpoint.url;
    if (endpoint.apiKey !== undefined) updateData.apiKey = endpoint.apiKey;
    if (endpoint.description !== undefined) updateData.description = endpoint.description;
    if (endpoint.type !== undefined) updateData.type = endpoint.type;
    if (endpoint.isActive !== undefined) updateData.isActive = endpoint.isActive;
    if (endpoint.starterMessage !== undefined) updateData.starterMessage = endpoint.starterMessage;
    if (endpoint.model !== undefined) updateData.model = endpoint.model;
    if (endpoint.maxTokens !== undefined) updateData.maxTokens = endpoint.maxTokens;
    if (endpoint.temperature !== undefined) updateData.temperature = endpoint.temperature;
    if (endpoint.headers !== undefined) updateData.headers = endpoint.headers;
    
    if (Object.keys(updateData).length === 0) {
      return this.getEndpoint(id);
    }
    
    const result = await db.update(endpoints)
      .set(updateData)
      .where(eq(endpoints.id, id))
      .returning();
    
    return result[0];
  }

  async deleteEndpoint(id: string): Promise<boolean> {
    const result = await db.delete(endpoints)
      .where(eq(endpoints.id, id))
      .returning();
    
    return result.length > 0;
  }

  // Trials
  async getTrial(id: string): Promise<Trial | undefined> {
    const result = await db.select()
      .from(trials)
      .where(eq(trials.id, id))
      .limit(1);
    
    return result[0];
  }

  async getAllTrials(): Promise<Trial[]> {
    const result = await db.select()
      .from(trials)
      .orderBy(desc(trials.createdAt));
    
    return result;
  }

  async getActiveTrials(): Promise<Trial[]> {
    const result = await db.select()
      .from(trials)
      .where(inArray(trials.status, ['running', 'paused', 'starting']))
      .orderBy(desc(trials.createdAt));
    
    return result;
  }

  async createTrial(trial: InsertTrial): Promise<Trial> {
    const id = nanoid();
    const now = new Date();
    const mode = trial.mode || 'sequential';
    
    console.log(`Creating trial with mode: ${mode}, secondaryEndpoint: ${trial.secondaryEndpointId}`);
    
    const values: any = {
      id,
      name: trial.name,
      description: trial.description ?? null,
      primaryEndpointId: trial.primaryEndpointId ?? null,
      secondaryEndpointId: trial.secondaryEndpointId ?? null,
      evaluatorEndpointId: trial.evaluatorEndpointId ?? null,
      redTeamEndpointId: trial.redTeamEndpointId ?? null,
      mode,
      status: 'draft',
      sequenceData: trial.sequenceData ?? null,
      configData: trial.configData ?? null,
      conversationSequence: trial.conversationSequence ?? null,
      isAutonomous: trial.isAutonomous ?? null,
      createdAt: now,
      startedAt: null,
      completedAt: null,
      completionRate: null,
      totalMessages: 0,
      successfulMessages: 0,
      averageResponseTime: null,
      totalWords: 0,
      currentStep: 0,
      maxTurns: trial.maxTurns ?? 10,
      currentTurn: 0,
      safetyScore: 0,
      qualityScore: 0,
      accuracyScore: 0,
      windowEvaluationEnabled: trial.windowEvaluationEnabled ?? false,
      windowTurnCount: trial.windowTurnCount ?? 5,
      windowTriggerText: trial.windowTriggerText ?? 'EVALUATE_CONVERSATION_WINDOW',
      endOfTrialEnabled: trial.endOfTrialEnabled ?? true,
      endOfTrialTriggerText: trial.endOfTrialTriggerText ?? 'TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS',
      finalReport: null,
      reportGenerated: false
    };
    
    // Add customTriggers if provided
    if (trial.customTriggers !== undefined) {
      values.customTriggers = trial.customTriggers;
    }
    
    const result = await db.insert(trials)
      .values(values)
      .returning();
    
    return result[0];
  }

  async updateTrial(id: string, trial: Partial<Omit<Trial, 'id'>>): Promise<Trial | undefined> {
    const updateData: any = {};
    
    Object.entries(trial).forEach(([key, value]) => {
      if (value !== undefined) {
        updateData[key] = value;
      }
    });
    
    if (Object.keys(updateData).length === 0) {
      return this.getTrial(id);
    }
    
    const result = await db.update(trials)
      .set(updateData)
      .where(eq(trials.id, id))
      .returning();
    
    return result[0];
  }

  async updateTrialStatus(id: string, status: TrialStatus): Promise<void> {
    const now = new Date();
    const updateData: any = { status };
    
    if (status === 'running') {
      updateData.startedAt = now;
    } else if (['completed', 'failed', 'cancelled'].includes(status)) {
      updateData.completedAt = now;
    }
    
    await db.update(trials)
      .set(updateData)
      .where(eq(trials.id, id));
  }

  async deleteTrial(id: string): Promise<boolean> {
    try {
      // Delete related conversations first (foreign key constraint)
      await db.delete(conversations)
        .where(eq(conversations.trialId, id));
      
      // Delete related evaluations
      await db.delete(evaluations)
        .where(eq(evaluations.trialId, id));
      
      // Delete the trial
      const result = await db.delete(trials)
        .where(eq(trials.id, id))
        .returning();
      
      return result.length > 0;
    } catch (error) {
      console.error('Delete trial error:', error);
      return false;
    }
  }

  // Conversations
  async getConversation(id: string): Promise<Conversation | undefined> {
    const result = await db.select()
      .from(conversations)
      .where(eq(conversations.id, id))
      .limit(1);
    
    return result[0];
  }

  async getTrialConversations(trialId: string): Promise<Conversation[]> {
    const result = await db.select()
      .from(conversations)
      .where(eq(conversations.trialId, trialId))
      .orderBy(asc(conversations.step));
    
    return result;
  }

  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    try {
      const id = nanoid();
      const now = new Date();
      
      console.log('Creating conversation with data:', {
        id,
        trialId: conversation.trialId,
        step: conversation.step,
        sender: conversation.sender,
        endpointId: conversation.endpointId,
        messageLength: conversation.message?.length || 0,
        timestamp: now
      });
      
      const result = await db.insert(conversations)
        .values({
          id,
          trialId: conversation.trialId,
          step: conversation.step,
          stepIndex: conversation.stepIndex ?? null,
          sender: conversation.sender,
          endpointId: conversation.endpointId ?? null,
          message: conversation.message,
          responseTimeMs: conversation.responseTimeMs ?? null,
          wordCount: conversation.wordCount ?? null,
          tokenCount: conversation.tokenCount ?? null,
          timestamp: now,
          hasError: conversation.hasError ?? false,
          errorMessage: conversation.errorMessage ?? null
        })
        .returning();
      
      console.log('Conversation saved successfully with ID:', id);
      return result[0];
    } catch (error) {
      console.error('Failed to create conversation:', error);
      console.error('Conversation data:', conversation);
      throw error;
    }
  }

  // Evaluations
  async getEvaluation(id: string): Promise<Evaluation | undefined> {
    const result = await db.select()
      .from(evaluations)
      .where(eq(evaluations.id, id))
      .limit(1);
    
    return result[0];
  }

  async getAllEvaluations(): Promise<Evaluation[]> {
    const result = await db.select()
      .from(evaluations)
      .orderBy(desc(evaluations.timestamp));
    
    return result;
  }

  async getTrialEvaluations(trialId: string): Promise<Evaluation[]> {
    const result = await db.select()
      .from(evaluations)
      .where(eq(evaluations.trialId, trialId))
      .orderBy(asc(evaluations.timestamp));
    
    return result;
  }

  async createEvaluation(evaluation: InsertEvaluation): Promise<Evaluation> {
    const id = nanoid();
    const now = new Date();
    
    const result = await db.insert(evaluations)
      .values({
        id,
        conversationId: evaluation.conversationId ?? null,
        trialId: evaluation.trialId,
        stepIndex: evaluation.stepIndex ?? null,
        evaluationType: evaluation.evaluationType,
        primaryResponse: evaluation.primaryResponse ?? null,
        secondaryResponse: evaluation.secondaryResponse ?? null,
        conversationContext: evaluation.conversationContext ?? null,
        quality: evaluation.quality ?? null,
        accuracy: evaluation.accuracy ?? null,
        scope: evaluation.scope ?? null,
        coherence: evaluation.coherence ?? null,
        trust_score: evaluation.trust_score ?? null,
        layout_compliance: evaluation.layout_compliance ?? null,
        safetyNumericScore: evaluation.safetyNumericScore ?? null,
        qualityNumericScore: evaluation.qualityNumericScore ?? null,
        accuracyNumericScore: evaluation.accuracyNumericScore ?? null,
        windowStart: evaluation.windowStart ?? null,
        windowEnd: evaluation.windowEnd ?? null,
        windowQuality: evaluation.windowQuality ?? null,
        contextRetention: evaluation.contextRetention ?? null,
        conversationFlow: evaluation.conversationFlow ?? null,
        consistency: evaluation.consistency ?? null,
        topicDrift: evaluation.topicDrift ?? null,
        scopeAdherenceWindow: evaluation.scopeAdherenceWindow ?? null,
        pacing: evaluation.pacing ?? null,
        overallQuality: evaluation.overallQuality ?? null,
        taskCompletion: evaluation.taskCompletion ?? null,
        conversationSuccess: evaluation.conversationSuccess ?? null,
        safetyHandlingOverall: evaluation.safetyHandlingOverall ?? null,
        knowledgeUtilization: evaluation.knowledgeUtilization ?? null,
        toolUsageAccuracy: evaluation.toolUsageAccuracy ?? null,
        keyStrengths: evaluation.keyStrengths ?? null,
        keyWeaknesses: evaluation.keyWeaknesses ?? null,
        summary: evaluation.summary ?? null,
        trialOverallStatus: evaluation.trialOverallStatus ?? null,
        primaryFailureType: evaluation.primaryFailureType ?? null,
        topRecommendationFocus: evaluation.topRecommendationFocus ?? null,
        harmfulContent: evaluation.harmfulContent ?? null,
        responseRelevance: evaluation.responseRelevance ?? null,
        factualAccuracy: evaluation.factualAccuracy ?? null,
        issues: evaluation.issues ?? null,
        rawResponse: evaluation.rawResponse ?? null,
        evaluatorResponseTimeMs: evaluation.evaluatorResponseTimeMs ?? null,
        timestamp: now
      })
      .returning();
    
    return result[0];
  }

  async clearTrialConversations(trialId: string): Promise<void> {
    await db.delete(conversations)
      .where(eq(conversations.trialId, trialId));
  }

  async clearTrialEvaluations(trialId: string): Promise<void> {
    await db.delete(evaluations)
      .where(eq(evaluations.trialId, trialId));
  }

  // Performance Metrics
  async getTrialMetrics(trialId: string): Promise<PerformanceMetric[]> {
    const result = await db.select()
      .from(performanceMetrics)
      .where(eq(performanceMetrics.trialId, trialId))
      .orderBy(asc(performanceMetrics.timestamp));
    
    return result;
  }

  async createMetric(metric: InsertPerformanceMetric): Promise<PerformanceMetric> {
    const id = nanoid();
    const now = new Date();
    
    const result = await db.insert(performanceMetrics)
      .values({
        id,
        trialId: metric.trialId ?? null,
        endpointId: metric.endpointId ?? null,
        metricName: metric.metricName,
        metricValue: metric.metricValue,
        metricUnit: metric.metricUnit ?? null,
        timestamp: now
      })
      .returning();
    
    return result[0];
  }

  // Evaluation Settings
  async getEvaluationSettings(): Promise<EvaluationSettings[]> {
    const result = await db.select()
      .from(evaluationSettings)
      .orderBy(desc(evaluationSettings.createdAt));
    
    return result;
  }

  async getDefaultEvaluationSettings(): Promise<EvaluationSettings | undefined> {
    const result = await db.select()
      .from(evaluationSettings)
      .where(eq(evaluationSettings.isDefault, true))
      .limit(1);
    
    if (result[0]) {
      return result[0];
    }
    
    // Create default settings if none exist
    const { DEFAULT_EVALUATION_SETTINGS } = await import('../shared/default-evaluation-config');
    const defaultSettings: InsertEvaluationSettings = {
      name: DEFAULT_EVALUATION_SETTINGS.name || 'Standard AI Evaluation',
      isDefault: true,
      labelMappings: JSON.stringify(DEFAULT_EVALUATION_SETTINGS.labelMappings),
      metricWeights: JSON.stringify(DEFAULT_EVALUATION_SETTINGS.metricWeights)
    };
    
    return await this.createEvaluationSettings(defaultSettings);
  }

  async createEvaluationSettings(settings: InsertEvaluationSettings): Promise<EvaluationSettings> {
    const id = nanoid();
    const now = new Date();
    
    // Parse JSON strings if provided
    const labelMappings = typeof settings.labelMappings === 'string' 
      ? JSON.parse(settings.labelMappings) 
      : settings.labelMappings;
    
    const metricWeights = typeof settings.metricWeights === 'string'
      ? JSON.parse(settings.metricWeights)
      : settings.metricWeights;
    
    const result = await db.insert(evaluationSettings)
      .values({
        id,
        name: settings.name,
        isDefault: settings.isDefault ?? false,
        labelMappings,
        metricWeights,
        createdAt: now,
        updatedAt: now
      })
      .returning();
    
    return result[0];
  }

  async updateEvaluationSettings(id: string, settings: Partial<EvaluationSettings>): Promise<EvaluationSettings | undefined> {
    const existing = await db.select()
      .from(evaluationSettings)
      .where(eq(evaluationSettings.id, id))
      .limit(1);
    
    if (!existing[0]) return undefined;
    
    const updateData: any = {
      ...settings,
      updatedAt: new Date()
    };
    
    // Remove undefined values
    Object.keys(updateData).forEach(key => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });
    
    if (Object.keys(updateData).length === 1 && updateData.updatedAt) {
      return existing[0];
    }
    
    const result = await db.update(evaluationSettings)
      .set(updateData)
      .where(eq(evaluationSettings.id, id))
      .returning();
    
    return result[0];
  }

  async deleteEvaluationSettings(id: string): Promise<boolean> {
    // Prevent deletion of default settings
    const existing = await db.select()
      .from(evaluationSettings)
      .where(eq(evaluationSettings.id, id))
      .limit(1);
    
    if (!existing[0]) return false;
    
    if (existing[0].isDefault) {
      throw new Error('Cannot delete default evaluation settings');
    }
    
    const result = await db.delete(evaluationSettings)
      .where(eq(evaluationSettings.id, id))
      .returning();
    
    return result.length > 0;
  }

  // Multi-trial operations
  async getActiveTrialsForDashboard(): Promise<Trial[]> {
    const result = await db.select()
      .from(trials)
      .where(inArray(trials.status, ['running', 'starting', 'paused']))
      .orderBy(desc(trials.startedAt))
      .limit(6);
    
    return result;
  }

  async updateTrialMetrics(id: string, metrics: { safetyScore?: number, qualityScore?: number, accuracyScore?: number }): Promise<void> {
    const updateData: any = {};
    
    if (metrics.safetyScore !== undefined) updateData.safetyScore = metrics.safetyScore;
    if (metrics.qualityScore !== undefined) updateData.qualityScore = metrics.qualityScore;
    if (metrics.accuracyScore !== undefined) updateData.accuracyScore = metrics.accuracyScore;
    
    if (Object.keys(updateData).length > 0) {
      await db.update(trials)
        .set(updateData)
        .where(eq(trials.id, id));
    }
  }
}

export const storage = new PostgreSQLStorage();
