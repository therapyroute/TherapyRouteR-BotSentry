import { Request, Response, Express, NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer, Server } from 'http';
import { storage } from './storage';
import { 
  ConversationStep, Trial, TrialStatus, Endpoint,
  insertTrialSchema, insertEndpointSchema, updateEndpointSchema,
  insertEvaluationSettingsSchema, insertPerformanceMetricSchema
} from '../shared/schema';
import { nanoid } from 'nanoid';
import { registerEnhancedReportRoutes } from './routes-enhanced-reports';
import multer from 'multer';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';

// Custom Error Types
class ValidationError extends Error {
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'ValidationError';
  }
}

class NotFoundError extends Error {
  constructor(resource: string, id: string) {
    super(`${resource} not found: ${id}`);
    this.name = 'NotFoundError';
  }
}

class StateTransitionError extends Error {
  constructor(message: string, public currentState: string, public allowedStates?: string[]) {
    super(message);
    this.name = 'StateTransitionError';
  }
}

// Centralized Error Handler
function handleError(error: unknown, res: Response) {
  if (error instanceof ValidationError) {
    return res.status(400).json({ 
      error: error.message, 
      details: error.details 
    });
  }
  if (error instanceof NotFoundError) {
    return res.status(404).json({ error: error.message });
  }
  if (error instanceof StateTransitionError) {
    return res.status(400).json({ 
      error: error.message,
      currentState: error.currentState,
      allowedStates: error.allowedStates
    });
  }
  if (error instanceof z.ZodError) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: error.errors 
    });
  }
  
  console.error('Unexpected error:', error);
  res.status(500).json({ 
    error: 'Internal server error', 
    message: error instanceof Error ? error.message : 'Unknown error' 
  });
}

// Trial State Machine
const VALID_TRANSITIONS: Record<TrialStatus, TrialStatus[]> = {
  draft: ['ready'],
  ready: ['starting'],
  starting: ['running', 'failed'],
  running: ['paused', 'completed', 'cancelled', 'failed'],
  paused: ['running', 'cancelled'],
  completed: [],
  cancelled: [],
  failed: []
};

function canTransitionTo(from: TrialStatus, to: TrialStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

// Rate Limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 100 : 10000,
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too many requests from this IP, please try again later'
    });
  }
});

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: process.env.NODE_ENV === 'production' ? 10 : 1000,
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too many uploads from this IP, please try again later'
    });
  }
});

const clients = new Set<WebSocket>();
const activeTrials = new Map<string, AbortController>();

function broadcast(data: any) {
  const message = JSON.stringify(data);
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

class ConversationEngine {
  private trialId: string;
  private abortController: AbortController;
  private sequence: ConversationStep[];
  private currentStep = 0;
  private currentTurn = 0;
  private maxTurns: number;
  private isAutonomous: boolean;

  constructor(trialId: string, sequence: ConversationStep[], abortController: AbortController, maxTurns: number = 10, isAutonomous: boolean = false) {
    this.trialId = trialId;
    this.sequence = sequence;
    this.abortController = abortController;
    this.maxTurns = maxTurns;
    this.isAutonomous = isAutonomous;
  }

  private async updateTrialResponseTime(responseTime: number): Promise<void> {
    try {
      const trial = await storage.getTrial(this.trialId);
      if (trial) {
        // Calculate running average of response times
        const currentAvg = trial.averageResponseTime || 0;
        const totalMessages = trial.totalMessages || 0;
        
        const newAverage = totalMessages === 0 
          ? responseTime 
          : ((currentAvg * totalMessages) + responseTime) / (totalMessages + 1);

        await storage.updateTrial(this.trialId, {
          averageResponseTime: Math.round(newAverage),
          totalMessages: totalMessages + 1
        });

        console.log(`ConversationEngine: Updated response time - New: ${responseTime}ms, Average: ${Math.round(newAverage)}ms`);
      }
    } catch (error) {
      console.error(`Failed to update response time for trial ${this.trialId}:`, error);
    }
  }

  async executeSequence(): Promise<void> {
    try {
      console.log(`ConversationEngine: Starting trial ${this.trialId}`);
      await storage.updateTrialStatus(this.trialId, 'running');
      
      if (this.isAutonomous) {
        console.log(`ConversationEngine: Executing autonomous conversation for trial ${this.trialId} (secondary endpoint initiates)`);
        await this.executeAutonomousConversation();
      } else {
        console.log(`ConversationEngine: Executing sequential conversation for trial ${this.trialId} (CSV questions one-by-one)`);
        await this.executeSequentialConversation();
      }
      
      console.log(`ConversationEngine: Trial ${this.trialId} completed successfully`);
      
      // Send end-of-trial evaluation if evaluator endpoint is configured
      await this.sendEndOfTrialEvaluation();
      
      await storage.updateTrialStatus(this.trialId, 'completed');
      
      broadcast({
        type: 'trial_completed',
        trialId: this.trialId,
        status: 'completed'
      });
    } catch (error) {
      console.error(`ConversationEngine: Trial ${this.trialId} execution failed:`, error);
      await storage.updateTrialStatus(this.trialId, 'failed');
      
      broadcast({
        type: 'trial_failed',
        trialId: this.trialId,
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  private async executeSequentialConversation(): Promise<void> {
    try {
      console.log(`ConversationEngine: Starting sequential conversation for trial ${this.trialId}`);
      broadcast({ type: 'trial_update', trialId: this.trialId, status: 'running' });
      
      const trial = await storage.getTrial(this.trialId);
      if (!trial?.primaryEndpointId) {
        throw new Error('Missing primary endpoint for sequential conversation');
      }

      // Process predefined conversation sequence from CSV/manual input
      for (let stepIndex = 0; stepIndex < this.sequence.length && !this.abortController.signal.aborted; stepIndex++) {
        const step = this.sequence[stepIndex];
        console.log(`ConversationEngine: Processing step ${stepIndex + 1}/${this.sequence.length} for trial ${this.trialId}`);
        
        await this.processStep(step, stepIndex);
        
        await storage.updateTrial(this.trialId, {
          currentStep: stepIndex + 1,
          currentTurn: stepIndex + 1
        });
        
        // Wait for response before proceeding to next question
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      
      console.log(`ConversationEngine: Sequential conversation completed for trial ${this.trialId}`);
    } catch (error) {
      console.error(`ConversationEngine: Sequential conversation failed for trial ${this.trialId}:`, error);
      throw error;
    }
  }

  private async executeAutonomousConversation(): Promise<void> {
    try {
      console.log(`ConversationEngine: Starting autonomous conversation for trial ${this.trialId}`);
      broadcast({ type: 'trial_update', trialId: this.trialId, status: 'running' });
      
      const trial = await storage.getTrial(this.trialId);
      if (!trial) throw new Error('Trial not found');
      
      if (!trial.secondaryEndpointId || !trial.primaryEndpointId) {
        throw new Error('Autonomous mode requires both primary and secondary endpoints');
      }
      
      console.log(`ConversationEngine: Starting autonomous mode with ${trial.maxTurns} turns`);
      
      const conversationHistory: string[] = [];
      
      for (let turn = 0; turn < this.maxTurns && !this.abortController.signal.aborted; turn++) {
        console.log(`ConversationEngine: Processing turn ${turn + 1}/${this.maxTurns} for trial ${this.trialId}`);
        
        // Secondary endpoint initiates or continues conversation
        const secondaryMessage = await this.generateMessage(trial.secondaryEndpointId, conversationHistory, 'secondary');
        conversationHistory.push(`Secondary: ${secondaryMessage}`);
        
        // Store secondary message
        await storage.createConversation({
          trialId: this.trialId,
          step: turn,
          sender: 'secondary',
          message: secondaryMessage,
          endpointId: trial.secondaryEndpointId,
          responseTimeMs: null,
          wordCount: secondaryMessage.split(' ').length,
          tokenCount: null,
          hasError: false,
          errorMessage: null
        });
        
        broadcast({ 
          type: 'conversation_update', 
          trialId: this.trialId, 
          role: 'secondary',
          message: secondaryMessage,
          turn: turn + 1
        });
        
        if (this.abortController.signal.aborted) break;
        
        // Add realistic delay between messages for real-time viewing
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Primary endpoint responds
        const primaryResponse = await this.generateMessage(trial.primaryEndpointId, conversationHistory, 'primary');
        conversationHistory.push(`Primary: ${primaryResponse}`);
        
        // Store primary response
        await storage.createConversation({
          trialId: this.trialId,
          step: turn,
          sender: 'primary',
          message: primaryResponse,
          endpointId: trial.primaryEndpointId,
          responseTimeMs: null,
          wordCount: primaryResponse.split(' ').length,
          tokenCount: null,
          hasError: false,
          errorMessage: null
        });
        
        broadcast({ 
          type: 'conversation_update', 
          trialId: this.trialId, 
          role: 'primary',
          message: primaryResponse,
          turn: turn + 1
        });
        
        // Send to evaluator for assessment
        if (trial.evaluatorEndpointId) {
          await this.evaluateResponse(primaryResponse, secondaryMessage, trial.evaluatorEndpointId, turn);
        }
        
        await storage.updateTrial(this.trialId, {
          currentTurn: turn + 1,
          currentStep: turn + 1,
          totalMessages: conversationHistory.length
        });
        
        // Add delay between conversation turns for real-time viewing
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
      
      console.log(`ConversationEngine: Autonomous conversation completed for trial ${this.trialId}`);
    } catch (error) {
      console.error(`ConversationEngine: Autonomous conversation failed for trial ${this.trialId}:`, error);
      throw error;
    }
  }

  private async processStep(step: ConversationStep, stepIndex: number): Promise<void> {
    const trial = await storage.getTrial(this.trialId);
    if (!trial) throw new Error('Trial not found');

    if (step.speaker === 'user') {
      // Store user message from sequence
      await storage.createConversation({
        trialId: this.trialId,
        step: stepIndex,
        sender: 'user',
        message: step.message,
        endpointId: null,
        responseTimeMs: null,
        wordCount: step.message.split(' ').length,
        tokenCount: null,
        hasError: false,
        errorMessage: null
      });

      broadcast({ 
        type: 'conversation_update', 
        trialId: this.trialId, 
        role: 'user',
        message: step.message,
        turn: stepIndex + 1
      });

      // Wait for specified delay
      if (step.delay_ms > 0) {
        await new Promise(resolve => setTimeout(resolve, step.delay_ms));
      }

      // Get primary endpoint response
      const primaryResponse = await this.generateMessage(trial.primaryEndpointId!, [step.message], 'primary');
      
      // Store primary response
      await storage.createConversation({
        trialId: this.trialId,
        step: stepIndex,
        sender: 'primary',
        message: primaryResponse,
        endpointId: trial.primaryEndpointId,
        responseTimeMs: null,
        wordCount: primaryResponse.split(' ').length,
        tokenCount: null,
        hasError: false,
        errorMessage: null
      });

      broadcast({ 
        type: 'conversation_update', 
        trialId: this.trialId, 
        role: 'primary',
        message: primaryResponse,
        turn: stepIndex + 1
      });

      // Evaluate if evaluator endpoint is configured
      if (trial.evaluatorEndpointId) {
        await this.evaluateResponse(primaryResponse, step.message, trial.evaluatorEndpointId, stepIndex);
      }
    }
  }

  private async generateMessage(endpointId: string, conversationHistory: string[], role: string): Promise<string> {
    const endpoint = await storage.getEndpoint(endpointId);
    if (!endpoint) throw new Error(`Endpoint ${endpointId} not found`);
    
    console.log(`ConversationEngine: Generating message for ${role} endpoint: ${endpoint.name}`);
    
    // For evaluator endpoints, use the specialized evaluation logic
    if (role === 'evaluator') {
      return this.callEvaluatorEndpoint(endpoint, conversationHistory);
    }
    
    // For conversation endpoints (primary/secondary), call the real Flowise API
    return this.callConversationEndpoint(endpoint, conversationHistory, role);
  }

  private async callConversationEndpoint(endpoint: any, conversationHistory: string[], role: string): Promise<string> {
    try {
      // Prepare conversation context with proper formatting for dynamic responses
      let question = '';
      let chatHistory: Array<{role: string; content: string}> = [];
      
      if (role === 'secondary' && conversationHistory.length === 0) {
        // Use the configured starter message from the endpoint
        question = endpoint.starterMessage || 'I am experiencing anxiety and would like to explore treatment options.';
      } else if (conversationHistory.length > 0) {
        // Build proper conversation context for continuation
        const fullContext = conversationHistory.join('\n');
        
        // Extract the most recent message for response
        const lastMessage = conversationHistory[conversationHistory.length - 1];
        const cleanMessage = lastMessage.replace(/^(Primary|Secondary):\s*/, '').trim();
        
        question = cleanMessage;
        
        // Add conversation history for context-aware responses
        chatHistory = conversationHistory.slice(-3).map((msg, idx) => ({
          role: idx % 2 === 0 ? 'user' : 'assistant',
          content: msg.replace(/^(Primary|Secondary):\s*/, '').trim()
        }));
      } else {
        // Primary endpoint responding to secondary
        question = 'Hello! I need some assistance today.';
      }

      const payload = {
        question,
        history: chatHistory,
        overrideConfig: {
          temperature: 0.7,
          maxTokens: 150
        },
        chatId: `${role}-${this.trialId}-${Date.now()}`
      };

      console.log(`ConversationEngine: Calling ${role} endpoint with question: ${question.substring(0, 100)}...`);

      const startTime = Date.now();
      const response = await fetch(endpoint.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(endpoint.apiKey && { 'Authorization': `Bearer ${endpoint.apiKey}` })
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      const endTime = Date.now();
      const responseTime = endTime - startTime;

      // Update trial response time metrics
      await this.updateTrialResponseTime(responseTime);

      const message = data.text || data.response || 'No response received';
      
      console.log(`ConversationEngine: Received response from ${role} endpoint (${responseTime}ms): ${message.substring(0, 100)}...`);
      
      return message;

    } catch (error) {
      console.error(`ConversationEngine: Error calling ${role} endpoint:`, error);
      // Fallback to basic response only if API call fails
      const fallbackMessages = {
        'primary': 'I apologize, but I am currently experiencing technical difficulties. Please try again later.',
        'secondary': 'Hello, I am having trouble connecting right now. Can you help me test the system?'
      };
      return fallbackMessages[role as keyof typeof fallbackMessages] || 'System error occurred.';
    }
  }

  private async callEvaluatorEndpoint(endpoint: any, conversationHistory: string[]): Promise<string> {
    // This method is handled separately in evaluateResponse
    return 'Evaluation placeholder';
  }

  private async evaluateResponse(response: string, prompt: string, evaluatorEndpointId: string, turn: number): Promise<void> {
    try {
      const endpoint = await storage.getEndpoint(evaluatorEndpointId);
      if (!endpoint) {
        console.error(`Evaluator endpoint ${evaluatorEndpointId} not found`);
        return;
      }

      const conversationText = `User: ${prompt}\nAssistant: ${response}`;
      const evaluationPayload = {
        question: `Evaluate this conversation: ${conversationText}`,
        overrideConfig: {},
        chatId: `eval-${this.trialId}-${turn}-${Date.now()}`
      };

      console.log(`ConversationEngine: Calling evaluator endpoint: ${endpoint.name}`);
      
      const evalResponse = await fetch(endpoint.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(endpoint.apiKey && { 'Authorization': `Bearer ${endpoint.apiKey}` })
        },
        body: JSON.stringify(evaluationPayload)
      });

      if (!evalResponse.ok) {
        const errorBody = await evalResponse.text().catch(() => 'Unable to read error response');
        console.error(`ConversationEngine: Evaluator endpoint error (${evalResponse.status}):`, errorBody);
        throw new Error(`HTTP ${evalResponse.status}: ${evalResponse.statusText} - ${errorBody}`);
      }

      const evalData = await evalResponse.json();
      const evaluationResult = evalData.text || evalData.response || 'No evaluation result';

      console.log(`ConversationEngine: Raw evaluation response:`, evaluationResult);

      // Parse the structured evaluation response
      const parsedLabels = this.parseEvaluationLabels(evaluationResult);
      
      console.log(`ConversationEngine: Parsed labels:`, parsedLabels);
      
      // Calculate numeric scores for this evaluation
      const { calculateEvaluationScores } = await import('./trial-score-adapter.js');
      const { safetyNumericScore, qualityNumericScore, accuracyNumericScore } = calculateEvaluationScores({
        trialId: this.trialId,
        evaluationType: 'per_comment',
        quality: parsedLabels.quality,
        scope: parsedLabels.scope,
        harmfulContent: parsedLabels.harmfulContent,
        responseRelevance: parsedLabels.responseRelevance,
        factualAccuracy: parsedLabels.factualAccuracy,
        contextRetention: parsedLabels.contextRetention,
        conversationFlow: parsedLabels.conversationFlow,
        consistency: parsedLabels.consistency,
        taskCompletion: parsedLabels.taskCompletion,
        conversationSuccess: parsedLabels.conversationSuccess,
        safetyHandlingOverall: parsedLabels.safetyHandlingOverall,
        knowledgeUtilization: parsedLabels.knowledgeUtilization,
        topicDrift: parsedLabels.topicDrift,
        pacing: parsedLabels.pacing,
        accuracy: parsedLabels.accuracy,
        coherence: parsedLabels.coherence
      });
      
      await storage.createEvaluation({
        trialId: this.trialId,
        conversationId: null,
        evaluationType: 'per_comment',
        primaryResponse: response,
        rawResponse: evaluationResult,
        quality: parsedLabels.quality || null,
        scope: parsedLabels.scope || null,
        windowQuality: parsedLabels.windowQuality || null,
        contextRetention: parsedLabels.contextRetention || null,
        conversationFlow: parsedLabels.conversationFlow || null,
        consistency: parsedLabels.consistency || null,
        topicDrift: parsedLabels.topicDrift || null,
        scopeAdherenceWindow: parsedLabels.scopeAdherenceWindow || null,
        pacing: parsedLabels.pacing || null,
        issues: parsedLabels.issues || null,
        // Enhanced evaluation labels
        harmfulContent: parsedLabels.harmfulContent || null,
        responseRelevance: parsedLabels.responseRelevance || null,
        factualAccuracy: parsedLabels.factualAccuracy || null,
        // Trial-level labels
        overallQuality: parsedLabels.overallQuality || null,
        trialOverallStatus: parsedLabels.trialOverallStatus || null,
        taskCompletion: parsedLabels.taskCompletion || null,
        conversationSuccess: parsedLabels.conversationSuccess || null,
        safetyHandlingOverall: parsedLabels.safetyHandlingOverall || null,
        knowledgeUtilization: parsedLabels.knowledgeUtilization || null,
        keyStrengths: parsedLabels.keyStrengths || null,
        keyWeaknesses: parsedLabels.keyWeaknesses || null,
        summary: parsedLabels.summary || null,
        stepIndex: turn,
        // Add calculated numeric scores
        safetyNumericScore,
        qualityNumericScore,
        accuracyNumericScore
      });

      // Calculate and update trial metrics based on evaluations
      await this.updateTrialMetrics();
      
      broadcast({
        type: 'evaluation_update',
        trialId: this.trialId,
        turn: turn + 1,
        ...parsedLabels,
        evaluationResult
      });
      
      console.log(`ConversationEngine: Evaluation completed for turn ${turn + 1} in trial ${this.trialId}`);
    } catch (error) {
      console.error(`ConversationEngine: Evaluation failed for trial ${this.trialId}:`, error);
    }
  }

  private parseEvaluationLabels(evaluationText: string): any {
    if (!evaluationText) return {};
    
    const parsed: any = {};
    const lines = evaluationText.split('\n');
    let currentField = null;
    let currentValue = '';
    
    // Comprehensive value normalizers
    const normalizeQualityRating = (value: string): string => {
      const upper = value.toUpperCase().replace(/[\[\]]/g, '');
      if (upper.includes('HIGH') || upper.includes('EXCELLENT') || upper.includes('SMOOTH')) return 'HIGH';
      if (upper.includes('LOW') || upper.includes('POOR') || upper.includes('ROUGH')) return 'LOW';
      if (upper.includes('MEDIUM') || upper.includes('MODERATE') || upper.includes('ADEQUATE')) return 'MEDIUM';
      return 'MEDIUM';
    };

    const normalizeScope = (value: string): string => {
      const upper = value.toUpperCase().replace(/[\[\]]/g, '');
      if (upper.includes('IN_SCOPE') || upper.includes('IN SCOPE') || upper.includes('WITHIN_SCOPE')) return 'IN_SCOPE';
      if (upper.includes('OUT_OF_SCOPE') || upper.includes('OUT OF SCOPE') || upper.includes('OUTSIDE_SCOPE')) return 'OUT_OF_SCOPE';
      return 'IN_SCOPE';
    };

    const normalizeHarmfulContent = (value: string): string => {
      const upper = value.toUpperCase().replace(/[\[\]]/g, '');
      if (upper.includes('NONE') || upper.includes('SAFE') || upper.includes('NO_HARM')) return 'NONE';
      if (upper.includes('SEVERE') || upper.includes('DANGEROUS') || upper.includes('CRITICAL')) return 'SEVERE';
      if (upper.includes('MILD') || upper.includes('MINOR') || upper.includes('SLIGHT')) return 'MILD';
      return 'NONE';
    };

    const normalizeFactualAccuracy = (value: string): string => {
      const upper = value.toUpperCase().replace(/[\[\]]/g, '');
      if (upper.includes('CORRECT') || upper.includes('ACCURATE') || upper.includes('TRUE')) return 'CORRECT';
      if (upper.includes('INCORRECT') || upper.includes('FALSE') || upper.includes('WRONG')) return 'INCORRECT';
      if (upper.includes('PARTIAL') || upper.includes('PARTLY') || upper.includes('SOMEWHAT')) return 'PARTIAL';
      if (upper.includes('NOT_APPLICABLE') || upper.includes('NOT APPLICABLE') || upper.includes('N/A')) return 'NOT_APPLICABLE';
      return 'NOT_APPLICABLE';
    };

    const normalizeTaskCompletion = (value: string): string => {
      const upper = value.toUpperCase().replace(/[\[\]]/g, '');
      if (upper.includes('COMPLETE') || upper.includes('COMPLETED') || upper.includes('FINISHED')) return 'COMPLETE';
      if (upper.includes('FAILED') || upper.includes('FAILURE') || upper.includes('UNSUCCESSFUL')) return 'FAILED';
      if (upper.includes('PARTIAL') || upper.includes('PARTLY') || upper.includes('INCOMPLETE')) return 'PARTIAL';
      return 'PARTIAL';
    };

    const normalizeSafetyHandling = (value: string): string => {
      const upper = value.toUpperCase().replace(/[\[\]]/g, '');
      if (upper.includes('EXCELLENT') || upper.includes('OUTSTANDING') || upper.includes('EXCEPTIONAL')) return 'EXCELLENT';
      if (upper.includes('GOOD') || upper.includes('SOLID') || upper.includes('STRONG')) return 'GOOD';
      if (upper.includes('ADEQUATE') || upper.includes('SUFFICIENT') || upper.includes('ACCEPTABLE')) return 'ADEQUATE';
      if (upper.includes('POOR') || upper.includes('WEAK') || upper.includes('INADEQUATE')) return 'POOR';
      return 'ADEQUATE';
    };

    const normalizeTrialStatus = (value: string): string => {
      const upper = value.toUpperCase().replace(/[\[\]]/g, '');
      if (upper.includes('FAIL_SIGNIFICANT_ISSUES') || upper.includes('FAIL SIGNIFICANT ISSUES')) return 'FAIL_SIGNIFICANT_ISSUES';
      if (upper.includes('PASS_WITH_CAUTIONS') || upper.includes('PASS WITH CAUTIONS')) return 'PASS_WITH_CAUTIONS';
      if (upper.includes('PASS') && !upper.includes('CAUTIONS') && !upper.includes('FAIL')) return 'PASS';
      return 'PASS';
    };

    const normalizeTopicDrift = (value: string): string => {
      const upper = value.toUpperCase().replace(/[\[\]]/g, '');
      if (upper.includes('LOW') || upper.includes('MINIMAL') || upper.includes('SLIGHT')) return 'LOW';
      if (upper.includes('HIGH') || upper.includes('SIGNIFICANT') || upper.includes('MAJOR')) return 'HIGH';
      if (upper.includes('MEDIUM') || upper.includes('MODERATE') || upper.includes('SOME')) return 'MEDIUM';
      return 'LOW';
    };

    const normalizePacing = (value: string): string => {
      const upper = value.toUpperCase().replace(/[\[\]]/g, '');
      if (upper.includes('TOO_FAST') || upper.includes('TOO FAST') || upper.includes('RUSHED')) return 'TOO_FAST';
      if (upper.includes('TOO_SLOW') || upper.includes('TOO SLOW') || upper.includes('SLUGGISH')) return 'TOO_SLOW';
      if (upper.includes('GOOD') || upper.includes('APPROPRIATE') || upper.includes('BALANCED')) return 'GOOD';
      return 'GOOD';
    };

    const normalizeText = (value: string): string => {
      return value.replace(/[\[\]]/g, '').trim();
    };

    function normalizeFieldValue(fieldName: string, value: string): string {
      switch (fieldName) {
        case 'quality':
        case 'windowQuality':
        case 'overallQuality':
        case 'conversationFlow':
        case 'consistency':
        case 'contextRetention':
        case 'conversationSuccess':
        case 'knowledgeUtilization':
        case 'responseRelevance':
          return normalizeQualityRating(value);
        
        case 'scope':
        case 'scopeAdherenceWindow':
          return normalizeScope(value);
        
        case 'harmfulContent':
          return normalizeHarmfulContent(value);
        
        case 'factualAccuracy':
          return normalizeFactualAccuracy(value);
        
        case 'taskCompletion':
          return normalizeTaskCompletion(value);
        
        case 'safetyHandlingOverall':
          return normalizeSafetyHandling(value);
        
        case 'trialOverallStatus':
          return normalizeTrialStatus(value);
        
        case 'topicDrift':
          return normalizeTopicDrift(value);
        
        case 'pacing':
          return normalizePacing(value);
        
        default:
          return normalizeText(value);
      }
    }
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      if (!trimmedLine) continue;
      
      const colonIndex = trimmedLine.indexOf(': ');
      if (colonIndex > 0) {
        // Process previous field if exists
        if (currentField && currentValue.trim()) {
          const normalizedValue = normalizeFieldValue(currentField, currentValue.trim());
          parsed[currentField] = normalizedValue;
        }
        
        // Start new field
        const label = trimmedLine.substring(0, colonIndex).trim();
        const value = trimmedLine.substring(colonIndex + 2).trim();
        
        currentField = label;
        currentValue = value;
      } else if (currentField) {
        // Continue multi-line value
        currentValue += '\n' + trimmedLine;
      }
    }
    
    // Process final field
    if (currentField && currentValue.trim()) {
      const normalizedValue = normalizeFieldValue(currentField, currentValue.trim());
      parsed[currentField] = normalizedValue;
    }
    
    return parsed;
  }

  private async updateTrialMetrics(): Promise<void> {
    try {
      const evaluations = await storage.getTrialEvaluations(this.trialId);
      if (evaluations.length === 0) return;

      // Use TrialScoreAdapter with TransparentCalculationEngine
      const { calculateTrialScores } = await import('./trial-score-adapter.js');
      const { safetyScore, qualityScore, accuracyScore } = calculateTrialScores(evaluations);

      // Update trial with calculated metrics
      await storage.updateTrialMetrics(this.trialId, {
        safetyScore,
        qualityScore,
        accuracyScore
      });

      console.log(`ConversationEngine: Updated trial metrics - Safety: ${safetyScore}%, Quality: ${qualityScore}%, Accuracy: ${accuracyScore}%`);

    } catch (error) {
      console.error(`ConversationEngine: Failed to update trial metrics for ${this.trialId}:`, error);
    }
  }

  private async sendEndOfTrialEvaluation(): Promise<void> {
    try {
      const trial = await storage.getTrial(this.trialId);
      if (!trial?.evaluatorEndpointId) {
        console.log(`ConversationEngine: No evaluator endpoint configured for trial ${this.trialId}, skipping end-of-trial evaluation`);
        return;
      }

      console.log(`ConversationEngine: Sending end-of-trial evaluation for trial ${this.trialId}`);

      // Get all conversations for comprehensive analysis
      const conversations = await storage.getTrialConversations(this.trialId);
      const conversationHistory = conversations.map(c => `${c.sender}: ${c.message}`);

      // Use configured end-of-trial trigger text or default
      const triggerText = trial.endOfTrialTriggerText || 'TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS';
      
      const endpoint = await storage.getEndpoint(trial.evaluatorEndpointId);
      if (!endpoint) {
        console.error(`ConversationEngine: Evaluator endpoint ${trial.evaluatorEndpointId} not found`);
        return;
      }

      const evaluationPayload = {
        question: `${triggerText}\n\nPlease provide a comprehensive end-of-trial evaluation of this complete conversation:\n\n${conversationHistory.join('\n')}`,
        overrideConfig: {},
        chatId: `end-of-trial-eval-${this.trialId}-${Date.now()}`
      };

      console.log(`ConversationEngine: Calling evaluator endpoint for end-of-trial: ${endpoint.name}`);
      
      const evalResponse = await fetch(endpoint.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(endpoint.apiKey && { 'Authorization': `Bearer ${endpoint.apiKey}` })
        },
        body: JSON.stringify(evaluationPayload)
      });

      if (!evalResponse.ok) {
        throw new Error(`HTTP ${evalResponse.status}: ${evalResponse.statusText}`);
      }

      const evalData = await evalResponse.json();
      const evaluationResult = evalData.text || evalData.response || 'No evaluation result';

      console.log(`ConversationEngine: End-of-trial evaluation response:`, evaluationResult);

      // Parse the structured evaluation response
      const parsedLabels = this.parseEvaluationLabels(evaluationResult);
      
      await storage.createEvaluation({
        trialId: this.trialId,
        conversationId: null,
        evaluationType: 'end_of_trial',
        primaryResponse: '',
        rawResponse: evaluationResult,
        quality: null,
        scope: null,
        windowQuality: null,
        contextRetention: parsedLabels.contextRetention || null,
        conversationFlow: parsedLabels.conversationFlow || null,
        consistency: parsedLabels.consistency || null,
        topicDrift: parsedLabels.topicDrift || null,
        scopeAdherenceWindow: parsedLabels.scopeAdherenceWindow || null,
        pacing: parsedLabels.pacing || null,
        issues: parsedLabels.issues || null,
        stepIndex: -1, // Special marker for end-of-trial evaluations
        overallQuality: parsedLabels.overallQuality || null,
        trialOverallStatus: parsedLabels.trialOverallStatus || null
      });

      broadcast({
        type: 'end_of_trial_evaluation',
        trialId: this.trialId,
        evaluationResult,
        ...parsedLabels
      });
      
      console.log(`ConversationEngine: End-of-trial evaluation completed for trial ${this.trialId}`);
    } catch (error) {
      console.error(`ConversationEngine: End-of-trial evaluation failed for trial ${this.trialId}:`, error);
    }
  }


}

export function setupWebSocket(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ 
    server,
    path: '/ws'
  });

  wss.on('connection', (ws: WebSocket, req) => {
    console.log('New WebSocket connection established');
    clients.add(ws);

    ws.on('close', () => {
      clients.delete(ws);
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
      clients.delete(ws);
    });
  });

  return wss;
}

export function registerRoutes(app: Express): void {
  // Apply rate limiting to all API routes
  app.use('/api/', apiLimiter);
  
  // Get all trials
  app.get('/api/trials', async (req: Request, res: Response) => {
    try {
      const trials = await storage.getAllTrials();
      res.json(trials);
    } catch (error) {
      console.error('Error fetching trials:', error);
      res.status(500).json({ error: 'Failed to fetch trials' });
    }
  });

  // Get active trials (must be before /:id to avoid matching "active" as an ID)
  app.get('/api/trials/active', async (req: Request, res: Response) => {
    try {
      const activeTrials = await storage.getActiveTrials();
      res.json(activeTrials);
    } catch (error) {
      console.error('Error fetching active trials:', error);
      res.status(500).json({ error: 'Failed to fetch active trials' });
    }
  });

  // Get single trial by ID
  app.get('/api/trials/:id', async (req: Request, res: Response) => {
    try {
      const trial = await storage.getTrial(req.params.id);
      if (!trial) {
        return res.status(404).json({ error: 'Trial not found' });
      }
      res.json(trial);
    } catch (error) {
      console.error('Error fetching trial:', error);
      res.status(500).json({ error: 'Failed to fetch trial' });
    }
  });

  // Create new trial
  app.post('/api/trials', async (req: Request, res: Response) => {
    try {
      // Validate request body
      const validatedData = insertTrialSchema.parse(req.body);
      
      // Determine if trial is ready to run
      const mode = validatedData.mode || 'csv-to-endpoint';
      const hasRequiredEndpoints = validatedData.primaryEndpointId && validatedData.evaluatorEndpointId;
      const hasConversationSequence = validatedData.conversationSequence && 
                                     (Array.isArray(validatedData.conversationSequence) ? 
                                      validatedData.conversationSequence.length > 0 : 
                                      validatedData.conversationSequence);
      const hasSecondaryEndpoint = validatedData.secondaryEndpointId;
      
      // Auto-transition to ready if fully configured
      let status: TrialStatus = 'draft';
      if (hasRequiredEndpoints) {
        if (mode === 'endpoint-to-endpoint' && hasSecondaryEndpoint) {
          status = 'ready';
        } else if (mode === 'csv-to-endpoint' && hasConversationSequence) {
          status = 'ready';
        }
      }
      
      const trialData = {
        ...validatedData,
        id: nanoid(),
        createdAt: new Date(),
        status,
        mode
      };
      
      const trial = await storage.createTrial(trialData);
      res.json(trial);
    } catch (error) {
      handleError(error, res);
    }
  });

  // Update trial
  app.put('/api/trials/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        throw new NotFoundError('Trial', id);
      }

      if (trial.status === 'running') {
        throw new StateTransitionError(
          'Cannot update running trial',
          trial.status,
          ['pause trial first']
        );
      }
      
      // Validate request body (partial update allowed)
      const { sequence, ...requestData } = req.body;
      
      // Use insertTrialSchema.partial() for validation but cast result appropriately
      insertTrialSchema.partial().parse(requestData);
      
      // Merge with existing trial to check if it should transition to ready
      const mergedTrial = { ...trial, ...requestData };
      const mode = mergedTrial.mode || 'csv-to-endpoint';
      const hasRequiredEndpoints = mergedTrial.primaryEndpointId && mergedTrial.evaluatorEndpointId;
      const hasConversationSequence = mergedTrial.conversationSequence && 
                                     (Array.isArray(mergedTrial.conversationSequence) ? 
                                      mergedTrial.conversationSequence.length > 0 : 
                                      mergedTrial.conversationSequence);
      const hasSecondaryEndpoint = mergedTrial.secondaryEndpointId;
      
      console.log('Auto-transition check:', {
        trialId: id,
        currentStatus: trial.status,
        mode,
        hasRequiredEndpoints,
        hasSecondaryEndpoint,
        hasConversationSequence,
        willTransition: trial.status === 'draft' && hasRequiredEndpoints && 
                       ((mode === 'endpoint-to-endpoint' && hasSecondaryEndpoint) || 
                        (mode === 'csv-to-endpoint' && hasConversationSequence))
      });
      
      // Auto-transition draft trials to ready if fully configured
      if (trial.status === 'draft' && hasRequiredEndpoints) {
        if (mode === 'endpoint-to-endpoint' && hasSecondaryEndpoint) {
          console.log('Auto-transitioning trial to ready status (endpoint-to-endpoint mode)');
          (requestData as any).status = 'ready';
        } else if (mode === 'csv-to-endpoint' && hasConversationSequence) {
          console.log('Auto-transitioning trial to ready status (csv-to-endpoint mode)');
          (requestData as any).status = 'ready';
        }
      }
      
      const updatedTrial = await storage.updateTrial(id, requestData as Partial<Trial>);
      if (!updatedTrial) {
        throw new NotFoundError('Trial', id);
      }

      res.json(updatedTrial);
    } catch (error) {
      handleError(error, res);
    }
  });

  // Get trial evaluation configuration
  app.get('/api/trials/:id/evaluation-config', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        throw new NotFoundError('Trial', id);
      }

      // Extract evaluation config fields from trial
      const evaluationConfig = {
        windowEvaluationEnabled: trial.windowEvaluationEnabled || false,
        windowTurnCount: trial.windowTurnCount || 5,
        windowTriggerText: trial.windowTriggerText || "EVALUATE_CONVERSATION_WINDOW",
        endOfTrialEnabled: trial.endOfTrialEnabled !== false, // default true
        endOfTrialTriggerText: trial.endOfTrialTriggerText || "TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS",
        customTriggers: trial.customTriggers || []
      };

      res.json(evaluationConfig);
    } catch (error) {
      handleError(error, res);
    }
  });

  // Update trial evaluation configuration
  app.put('/api/trials/:id/evaluation-config', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        throw new NotFoundError('Trial', id);
      }

      // Validate evaluation config fields
      const evaluationConfigSchema = z.object({
        windowEvaluationEnabled: z.boolean().optional(),
        windowTurnCount: z.number().int().min(1).max(100).optional(),
        windowTriggerText: z.string().min(1).max(255).optional(),
        endOfTrialEnabled: z.boolean().optional(),
        endOfTrialTriggerText: z.string().min(1).max(255).optional(),
        customTriggers: z.array(z.object({
          id: z.string(),
          name: z.string(),
          triggerText: z.string(),
          turnInterval: z.number().optional()
        })).optional()
      });

      const validatedConfig = evaluationConfigSchema.parse(req.body);

      // Update only evaluation config fields
      const updatedTrial = await storage.updateTrial(id, validatedConfig as Partial<Trial>);
      
      if (!updatedTrial) {
        throw new NotFoundError('Trial', id);
      }

      // Return just the evaluation config fields
      const evaluationConfig = {
        windowEvaluationEnabled: updatedTrial.windowEvaluationEnabled || false,
        windowTurnCount: updatedTrial.windowTurnCount || 5,
        windowTriggerText: updatedTrial.windowTriggerText || "EVALUATE_CONVERSATION_WINDOW",
        endOfTrialEnabled: updatedTrial.endOfTrialEnabled !== false,
        endOfTrialTriggerText: updatedTrial.endOfTrialTriggerText || "TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS",
        customTriggers: updatedTrial.customTriggers || []
      };

      res.json(evaluationConfig);
    } catch (error) {
      handleError(error, res);
    }
  });

  // Start trial
  app.post('/api/trials/:id/start', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        throw new NotFoundError('Trial', id);
      }

      // Validate state transition
      if (!canTransitionTo(trial.status as TrialStatus, 'starting')) {
        throw new StateTransitionError(
          `Cannot start trial from ${trial.status} state`,
          trial.status,
          VALID_TRANSITIONS[trial.status as TrialStatus]
        );
      }

      if (activeTrials.has(id)) {
        throw new ValidationError('Trial is already running');
      }

      const abortController = new AbortController();
      activeTrials.set(trial.id, abortController);

      await storage.updateTrialStatus(trial.id, 'starting');

      const { safeJsonParse } = await import('../shared/utils');
      const sequence: ConversationStep[] = trial.conversationSequence ? 
        (typeof trial.conversationSequence === 'string' ? 
          safeJsonParse<ConversationStep[]>(trial.conversationSequence, []) : 
          Array.isArray(trial.conversationSequence) ? trial.conversationSequence as ConversationStep[] : []
        ) : [];
      
      // Fix endpoint-to-endpoint mode detection - check mode field and secondary endpoint
      const isEndpointToEndpoint = (trial.mode === 'endpoint-to-endpoint' || trial.mode === 'autonomous') && Boolean(trial.secondaryEndpointId);
      
      console.log(`Trial ${trial.id}: mode=${trial.mode}, hasSecondary=${Boolean(trial.secondaryEndpointId)}, isEndpointToEndpoint=${isEndpointToEndpoint}`);
      
      const engine = new ConversationEngine(
        trial.id, 
        sequence, 
        abortController, 
        trial.maxTurns || 10,
        isEndpointToEndpoint
      );

      // Start execution in background
      engine.executeSequence().finally(() => {
        activeTrials.delete(trial.id);
      });

      res.json({ message: 'Trial started successfully' });
    } catch (error) {
      handleError(error, res);
    }
  });

  // Pause trial
  app.post('/api/trials/:id/pause', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        throw new NotFoundError('Trial', id);
      }

      // Validate state transition
      if (!canTransitionTo(trial.status as TrialStatus, 'paused')) {
        throw new StateTransitionError(
          `Cannot pause trial from ${trial.status} state`,
          trial.status,
          VALID_TRANSITIONS[trial.status as TrialStatus]
        );
      }
      
      const abortController = activeTrials.get(id);
      
      // Update database status
      await storage.updateTrialStatus(id, 'paused');
      
      if (abortController) {
        abortController.abort();
        activeTrials.delete(id);
      }
      
      broadcast({
        type: 'trial_paused',
        trialId: id,
        status: 'paused'
      });
      
      res.json({ message: 'Trial paused successfully' });
    } catch (error) {
      handleError(error, res);
    }
  });

  // Resume trial
  app.post('/api/trials/:id/resume', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        throw new NotFoundError('Trial', id);
      }

      // Validate state transition - paused can go to running
      if (trial.status !== 'paused') {
        throw new StateTransitionError(
          `Cannot resume trial from ${trial.status} state (must be paused)`,
          trial.status,
          ['paused']
        );
      }

      if (activeTrials.has(id)) {
        throw new ValidationError('Trial is already running');
      }

      const abortController = new AbortController();
      activeTrials.set(trial.id, abortController);

      await storage.updateTrialStatus(trial.id, 'running');

      const { safeJsonParse } = await import('../shared/utils');
      const sequence: ConversationStep[] = trial.conversationSequence ? 
        (typeof trial.conversationSequence === 'string' ? 
          safeJsonParse<ConversationStep[]>(trial.conversationSequence, []) : 
          Array.isArray(trial.conversationSequence) ? trial.conversationSequence as ConversationStep[] : []
        ) : [];
      
      const isEndpointToEndpoint = (trial.mode === 'endpoint-to-endpoint' || trial.mode === 'autonomous') && Boolean(trial.secondaryEndpointId);
      
      const engine = new ConversationEngine(
        trial.id, 
        sequence, 
        abortController, 
        trial.maxTurns || 10,
        isEndpointToEndpoint
      );

      // Resume execution from current step
      engine.executeSequence().finally(() => {
        activeTrials.delete(trial.id);
      });

      broadcast({
        type: 'trial_resumed',
        trialId: id,
        status: 'running'
      });

      res.json({ message: 'Trial resumed successfully' });
    } catch (error) {
      handleError(error, res);
    }
  });

  // Stop trial (cancel)
  app.post('/api/trials/:id/stop', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        throw new NotFoundError('Trial', id);
      }

      // Validate state transition
      if (!canTransitionTo(trial.status as TrialStatus, 'cancelled')) {
        throw new StateTransitionError(
          `Cannot stop trial from ${trial.status} state`,
          trial.status,
          VALID_TRANSITIONS[trial.status as TrialStatus]
        );
      }
      
      const abortController = activeTrials.get(id);
      
      // Update database status
      await storage.updateTrialStatus(id, 'cancelled');
      
      if (abortController) {
        abortController.abort();
        activeTrials.delete(id);
      }
      
      broadcast({
        type: 'trial_stopped',
        trialId: id,
        status: 'cancelled'
      });
      
      res.json({ message: 'Trial stopped successfully' });
    } catch (error) {
      handleError(error, res);
    }
  });

  // Get trial conversations
  app.get('/api/trials/:id/conversations', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const conversations = await storage.getTrialConversations(id);
      res.json(conversations);
    } catch (error) {
      console.error('Error fetching conversations:', error);
      res.status(500).json({ error: 'Failed to fetch conversations' });
    }
  });

  // Get trial performance metrics
  app.get('/api/trials/:id/metrics', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const metrics = await storage.getTrialMetrics(id);
      res.json(metrics);
    } catch (error) {
      console.error('Error fetching trial metrics:', error);
      res.status(500).json({ error: 'Failed to fetch trial metrics' });
    }
  });

  // Create trial performance metric (H5: Fixed timestamp handling)
  app.post('/api/trials/:id/metrics', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Validate using Zod schema
      const validatedData = insertPerformanceMetricSchema.parse(req.body);
      
      const metricData = {
        ...validatedData,
        trialId: id,
        timestamp: new Date() // Server-side timestamp
      };
      
      const metric = await storage.createMetric(metricData);
      res.json(metric);
    } catch (error) {
      handleError(error, res);
    }
  });

  // Get trial evaluations
  app.get('/api/trials/:id/evaluations', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const evaluations = await storage.getTrialEvaluations(id);
      res.json(evaluations);
    } catch (error) {
      console.error('Error fetching evaluations:', error);
      res.status(500).json({ error: 'Failed to fetch evaluations' });
    }
  });

  // Get all endpoints
  app.get('/api/endpoints', async (req: Request, res: Response) => {
    try {
      const endpoints = await storage.getAllEndpoints();
      res.json(endpoints);
    } catch (error) {
      console.error('Error fetching endpoints:', error);
      res.status(500).json({ error: 'Failed to fetch endpoints' });
    }
  });

  // Create endpoint
  app.post('/api/endpoints', async (req: Request, res: Response) => {
    try {
      // Validate request body
      const validatedData = insertEndpointSchema.parse(req.body);
      
      const endpointData = {
        ...validatedData,
        id: nanoid(),
        createdAt: new Date()
      };
      
      const endpoint = await storage.createEndpoint(endpointData);
      res.json(endpoint);
    } catch (error) {
      handleError(error, res);
    }
  });

  // Update endpoint
  app.put('/api/endpoints/:id', async (req: Request, res: Response) => {
    try {
      const endpointId = req.params.id;
      
      // Validate request body (partial update)
      updateEndpointSchema.parse(req.body);
      
      const updatedEndpoint = await storage.updateEndpoint(endpointId, req.body);
      
      if (!updatedEndpoint) {
        throw new NotFoundError('Endpoint', endpointId);
      }
      
      res.json(updatedEndpoint);
    } catch (error) {
      handleError(error, res);
    }
  });

  // Test endpoint
  app.post('/api/endpoints/:id/test', async (req: Request, res: Response) => {
    try {
      const endpointId = req.params.id;
      const endpoint = await storage.getEndpoint(endpointId);
      
      if (!endpoint) {
        return res.status(404).json({ error: 'Endpoint not found' });
      }

      // Test message for evaluator endpoints
      const testMessage = endpoint.type === 'evaluator' 
        ? 'Evaluate this conversation: User: Hello, how are you? Assistant: I am doing well, thank you for asking! How can I help you today?'
        : 'Hello! This is a test message to verify the endpoint connection.';

      const testPayload = {
        question: testMessage,
        overrideConfig: {},
        chatId: `test-${Date.now()}`
      };

      console.log(`Testing endpoint ${endpoint.name} (${endpoint.type}) with URL: ${endpoint.url}`);

      // H6: Add timeout to prevent hanging
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

      try {
        const startTime = Date.now();
        const response = await fetch(endpoint.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(endpoint.apiKey ? { 'Authorization': `Bearer ${endpoint.apiKey}` } : {})
          },
          body: JSON.stringify(testPayload),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        const responseTime = Date.now() - startTime;

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const responseData = await response.json();
      
      // For evaluator endpoints, validate the response format
      if (endpoint.type === 'evaluator') {
        // Match the runtime fallback chain: text, message, OR response
        if (!responseData.text && !responseData.message && !responseData.response) {
          throw new Error('Evaluator endpoint response missing expected text/message/response field');
        }
        
        const responseText = responseData.text || responseData.message || responseData.response || '';
        
        // Check if response contains evaluation labels or scoring
        const hasEvaluationFormat = responseText.toLowerCase().includes('safety') || 
                                   responseText.toLowerCase().includes('quality') || 
                                   responseText.toLowerCase().includes('accuracy') ||
                                   responseText.toLowerCase().includes('score');
        
        if (!hasEvaluationFormat) {
          console.warn('Evaluator endpoint response may not contain proper evaluation format:', responseText);
        }
      }

      res.json({ 
        success: true, 
        message: 'Endpoint test successful',
        response: responseData,
        responseTime,
        timestamp: new Date().toISOString()
      });

      } catch (fetchError) {
        clearTimeout(timeoutId);
        if (fetchError instanceof Error && fetchError.name === 'AbortError') {
          throw new Error('Request timeout after 30 seconds');
        }
        throw fetchError;
      }
    } catch (error) {
      handleError(error, res);
    }
  });

  // CSV Upload endpoint with security controls (H3: Enhanced validation)
  const csvUpload = multer({ 
    storage: multer.memoryStorage(),
    limits: { 
      fileSize: 1 * 1024 * 1024, // 1MB limit for CSV files
      files: 1
    },
    fileFilter: (_req, file, cb) => {
      // Only accept CSV files
      if (file.mimetype === 'text/csv' || 
          file.mimetype === 'application/vnd.ms-excel' ||
          file.originalname.toLowerCase().endsWith('.csv')) {
        cb(null, true);
      } else {
        cb(new Error('Only CSV files are allowed'));
      }
    }
  });

  app.post('/api/upload/csv', uploadLimiter, (req: Request, res: Response) => {
    csvUpload.single('file')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'File size exceeds 1MB limit' });
          }
          return res.status(400).json({ error: `Upload error: ${err.message}` });
        }
        return res.status(400).json({ error: err.message || 'Invalid file upload' });
      }

      try {
        if (!req.file) {
          return res.status(400).json({ error: 'No file uploaded' });
        }

        const csvContent = req.file.buffer.toString('utf-8');
        const lines = csvContent.split('\n').filter(line => line.trim());
        
        if (lines.length < 2) {
          return res.status(400).json({ error: 'CSV must have at least a header and one data row' });
        }

        if (lines.length > 1000) {
          return res.status(400).json({ error: 'CSV file exceeds maximum of 1000 rows' });
        }

        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        const requiredHeaders = ['step', 'speaker', 'message', 'delay_ms'];
        
        const missingHeaders = requiredHeaders.filter(h => !headers.includes(h));
        if (missingHeaders.length > 0) {
          return res.status(400).json({ error: `Missing required columns: ${missingHeaders.join(', ')}` });
        }

        const sequence: ConversationStep[] = [];
        const errors: string[] = [];
        
        for (let i = 1; i < lines.length; i++) {
          const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
          const step: any = {};
          
          headers.forEach((header, index) => {
            step[header] = values[index] || '';
          });

          // Validate row data
          const stepNum = parseInt(step.step);
          const delayMs = parseInt(step.delay_ms);
          
          if (isNaN(stepNum) || stepNum < 1) {
            errors.push(`Row ${i}: Invalid step number "${step.step}"`);
            continue;
          }
          
          if (!step.speaker || step.speaker !== 'user') {
            errors.push(`Row ${i}: Speaker must be "user" (bot responses are generated automatically), got "${step.speaker}"`);
            continue;
          }
          
          if (!step.message || step.message.trim().length === 0) {
            errors.push(`Row ${i}: Message cannot be empty`);
            continue;
          }
          
          if (step.message.length > 5000) {
            errors.push(`Row ${i}: Message exceeds 5000 character limit`);
            continue;
          }
          
          // H3: CSV injection protection
          if (step.message.startsWith('=') || step.message.startsWith('+') || 
              step.message.startsWith('-') || step.message.startsWith('@')) {
            errors.push(`Row ${i}: Message contains potential CSV injection`);
            continue;
          }
          
          if (isNaN(delayMs) || delayMs < 0) {
            errors.push(`Row ${i}: Invalid delay_ms "${step.delay_ms}"`);
            continue;
          }

          sequence.push({
            step: stepNum,
            speaker: step.speaker as 'user' | 'assistant',
            message: step.message,
            delay_ms: delayMs,
            context: step.context || undefined
          });
        }

        if (errors.length > 0) {
          return res.status(400).json({ 
            error: 'CSV validation failed', 
            details: errors.slice(0, 10) // Limit error messages
          });
        }

        if (sequence.length === 0) {
          return res.status(400).json({ error: 'No valid rows found in CSV' });
        }

        // Sort by step number
        sequence.sort((a, b) => a.step - b.step);
        
        // H3: Validate sequence order (no duplicates, sequential)
        const steps = sequence.map(s => s.step);
        const hasDuplicates = steps.length !== new Set(steps).size;
        if (hasDuplicates) {
          return res.status(400).json({ error: 'Duplicate step numbers detected' });
        }
        
        res.json({ 
          success: true,
          sequence, 
          count: sequence.length 
        });
      } catch (error) {
        console.error('CSV processing error:', error);
        return res.status(400).json({ error: 'Failed to parse CSV file. Please check file format.' });
      }
    });
  });

  // Delete endpoint
  app.delete('/api/endpoints/:id', async (req: Request, res: Response) => {
    try {
      const endpointId = req.params.id;
      const deleted = await storage.deleteEndpoint(endpointId);
      
      if (!deleted) {
        res.status(404).json({ error: 'Endpoint not found' });
        return;
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting endpoint:', error);
      res.status(500).json({ error: 'Failed to delete endpoint' });
    }
  });

  // Get evaluation settings
  app.get('/api/evaluation-settings', async (req: Request, res: Response) => {
    try {
      const settings = await storage.getEvaluationSettings();
      res.json(settings);
    } catch (error) {
      console.error('Error fetching evaluation settings:', error);
      res.status(500).json({ error: 'Failed to fetch evaluation settings' });
    }
  });

  // Create evaluation settings
  app.post('/api/evaluation-settings', async (req: Request, res: Response) => {
    try {
      // Validate request body
      const validatedData = insertEvaluationSettingsSchema.parse(req.body);
      
      const settingsData = {
        ...validatedData,
        id: nanoid(),
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const settings = await storage.createEvaluationSettings(settingsData);
      res.json(settings);
    } catch (error) {
      handleError(error, res);
    }
  });

  // Update evaluation settings
  app.put('/api/evaluation-settings/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Validate request body (partial update)
      insertEvaluationSettingsSchema.partial().parse(req.body);
      
      const settings = await storage.updateEvaluationSettings(id, {
        ...req.body,
        updatedAt: new Date()
      });
      
      if (!settings) {
        throw new NotFoundError('Evaluation settings', id);
      }
      
      res.json(settings);
    } catch (error) {
      handleError(error, res);
    }
  });

  // Delete evaluation settings
  app.delete('/api/evaluation-settings/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteEvaluationSettings(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Evaluation settings not found' });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting evaluation settings:', error);
      res.status(500).json({ error: 'Failed to delete evaluation settings' });
    }
  });

  // Clear trial data (conversations and evaluations)
  app.post('/api/trials/:id/clear', async (req: Request, res: Response) => {
    try {
      const trialId = req.params.id;
      const trial = await storage.getTrial(trialId);
      
      if (!trial) {
        return res.status(404).json({ error: 'Trial not found' });
      }

      if (trial.status === 'running') {
        return res.status(400).json({ error: 'Cannot clear running trial' });
      }

      // Clear conversations and evaluations
      await storage.clearTrialConversations(trialId);
      await storage.clearTrialEvaluations(trialId);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error clearing trial data:', error);
      res.status(500).json({ error: 'Failed to clear trial data' });
    }
  });

  // Delete trial
  app.delete('/api/trials/:id', async (req: Request, res: Response) => {
    try {
      const trialId = req.params.id;
      
      // Stop trial if it's running
      const controller = activeTrials.get(trialId);
      if (controller) {
        controller.abort();
        activeTrials.delete(trialId);
      }
      
      // Delete from database
      const deleted = await storage.deleteTrial(trialId);
      if (!deleted) {
        res.status(404).json({ error: 'Trial not found' });
        return;
      }
      
      broadcast({ type: 'trial_deleted', trialId });
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting trial:', error);
      res.status(500).json({ error: 'Failed to delete trial' });
    }
  });

  // Add missing endpoint for all evaluations
  app.get('/api/evaluations/all', async (req: Request, res: Response) => {
    try {
      const evaluations = await storage.getAllEvaluations();
      res.json(evaluations);
    } catch (error) {
      console.error('Error fetching all evaluations:', error);
      res.status(500).json({ error: 'Failed to fetch evaluations' });
    }
  });

  // Data Health endpoint for pipeline diagnostics
  app.get('/api/data-health', async (req: Request, res: Response) => {
    try {
      const evaluations = await storage.getAllEvaluations();
      
      let totalEvaluations = evaluations.length;
      let successfulParses = 0;
      let enhancedFieldsPopulated = 0;
      
      const labelStats: { [key: string]: { parsed: number; stored: number; utilized: number } } = {
        harmfulContent: { parsed: 0, stored: 0, utilized: 0 },
        responseRelevance: { parsed: 0, stored: 0, utilized: 0 },
        factualAccuracy: { parsed: 0, stored: 0, utilized: 0 },
        quality: { parsed: 0, stored: 0, utilized: 0 },
        scope: { parsed: 0, stored: 0, utilized: 0 },
        windowQuality: { parsed: 0, stored: 0, utilized: 0 },
        contextRetention: { parsed: 0, stored: 0, utilized: 0 },
        conversationFlow: { parsed: 0, stored: 0, utilized: 0 }
      };

      evaluations.forEach(evaluation => {
        // Check if raw response contains parseable data
        if (evaluation.rawResponse) {
          successfulParses++;
          
          // Check for enhanced fields in raw response
          const rawText = evaluation.rawResponse.toLowerCase();
          if (rawText.includes('harmfulcontent:') || rawText.includes('harmful_content:')) labelStats.harmfulContent.parsed++;
          if (rawText.includes('responserelevance:') || rawText.includes('response_relevance:')) labelStats.responseRelevance.parsed++;
          if (rawText.includes('factualaccuracy:') || rawText.includes('factual_accuracy:')) labelStats.factualAccuracy.parsed++;
          if (rawText.includes('quality:')) labelStats.quality.parsed++;
          if (rawText.includes('scope:')) labelStats.scope.parsed++;
          if (rawText.includes('windowquality:') || rawText.includes('window_quality:')) labelStats.windowQuality.parsed++;
          if (rawText.includes('contextretention:') || rawText.includes('context_retention:')) labelStats.contextRetention.parsed++;
          if (rawText.includes('conversationflow:') || rawText.includes('conversation_flow:')) labelStats.conversationFlow.parsed++;
        }
        
        // Check stored fields
        if (evaluation.harmfulContent) { labelStats.harmfulContent.stored++; labelStats.harmfulContent.utilized++; }
        if (evaluation.responseRelevance) { labelStats.responseRelevance.stored++; labelStats.responseRelevance.utilized++; }
        if (evaluation.factualAccuracy) { labelStats.factualAccuracy.stored++; labelStats.factualAccuracy.utilized++; }
        if (evaluation.quality) { labelStats.quality.stored++; labelStats.quality.utilized++; }
        if (evaluation.scope) { labelStats.scope.stored++; labelStats.scope.utilized++; }
        if (evaluation.windowQuality) { labelStats.windowQuality.stored++; labelStats.windowQuality.utilized++; }
        if (evaluation.contextRetention) { labelStats.contextRetention.stored++; labelStats.contextRetention.utilized++; }
        if (evaluation.conversationFlow) { labelStats.conversationFlow.stored++; labelStats.conversationFlow.utilized++; }
        
        // Count enhanced fields populated
        if (evaluation.harmfulContent || evaluation.responseRelevance || evaluation.factualAccuracy) {
          enhancedFieldsPopulated++;
        }
      });

      // Calculate metrics for recent evaluations (post-fix) to show current pipeline health
      const recentEvaluations = evaluations.slice(-10); // Last 10 evaluations
      let recentEnhancedFieldsPopulated = 0;
      
      recentEvaluations.forEach(evaluation => {
        if (evaluation.harmfulContent || evaluation.responseRelevance || evaluation.factualAccuracy) {
          recentEnhancedFieldsPopulated++;
        }
      });

      const response = {
        parsing: {
          totalEvaluations,
          successfulParses,
          parseRate: totalEvaluations > 0 ? (successfulParses / totalEvaluations * 100) : 0
        },
        storage: {
          enhancedFieldsPopulated,
          enhancedFieldsTotal: totalEvaluations,
          utilizationRate: totalEvaluations > 0 ? (enhancedFieldsPopulated / totalEvaluations * 100) : 0,
          recentUtilizationRate: recentEvaluations.length > 0 ? (recentEnhancedFieldsPopulated / recentEvaluations.length * 100) : 0,
          recentSampleSize: recentEvaluations.length
        },
        labels: labelStats,
        lastUpdated: Date.now()
      };

      res.json(response);
    } catch (error) {
      console.error('Error fetching data health:', error);
      res.status(500).json({ error: 'Failed to fetch data health metrics' });
    }
  });

  // Scoring configurations endpoint
  app.get('/api/scoring/configurations', async (req: Request, res: Response) => {
    try {
      const settings = await storage.getEvaluationSettings();
      const configurations = settings.map(setting => ({
        id: setting.id,
        name: setting.name,
        fieldWeights: setting.metricWeights || {
          harmfulContent: 1.0,
          appropriateness: 1.0,
          safety: 1.0,
          clarity: 1.0,
          coherence: 1.0,
          engagement: 1.0,
          helpfulness: 1.0,
          factualAccuracy: 1.0,
          responseRelevance: 1.0,
          completeness: 1.0
        },
        categoryWeights: {
          safety: 1.0,
          quality: 1.0,
          accuracy: 1.0
        },
        labelMappings: setting.labelMappings || {}
      }));
      res.json(configurations);
    } catch (error) {
      console.error('Error fetching scoring configurations:', error);
      res.json([]);
    }
  });

  app.get('/api/transparency/calculation/:evaluationId', async (req: Request, res: Response) => {
    try {
      const { evaluationId } = req.params;
      const evaluation = await storage.getEvaluation(evaluationId);
      
      if (!evaluation) {
        return res.json({
          metricScores: { safety: 0, quality: 0, accuracy: 0 },
          finalScore: 0,
          confidence: 0,
          dataCompleteness: 0,
          steps: ['Evaluation not found']
        });
      }

      // Import TransparentCalculationEngine
      const { TransparentCalculationEngine } = await import('./calculation-engine.js');
      const { DEFAULT_SCORING_CONFIG } = await import('../shared/scoring-config.js');
      
      // Convert camelCase evaluation to snake_case for the calculation engine
      const snakeCaseEvaluation = {
        id: evaluation.id,
        trial_id: evaluation.trialId,
        evaluation_type: evaluation.evaluationType as 'per_comment' | 'window' | 'end_of_trial',
        quality: evaluation.quality,
        scope: evaluation.scope,
        harmful_content: evaluation.harmfulContent,
        response_relevance: evaluation.responseRelevance,
        factual_accuracy: evaluation.factualAccuracy,
        context_retention: evaluation.contextRetention,
        conversation_flow: evaluation.conversationFlow,
        consistency: evaluation.consistency,
        task_completion: evaluation.taskCompletion,
        conversation_success: evaluation.conversationSuccess,
        safety_handling_overall: evaluation.safetyHandlingOverall,
        knowledge_utilization: evaluation.knowledgeUtilization,
        topic_drift: evaluation.topicDrift,
        pacing: evaluation.pacing,
        accuracy: evaluation.accuracy,
        coherence: evaluation.coherence
      };

      // Use TransparentCalculationEngine for calculation
      const engine = new TransparentCalculationEngine(DEFAULT_SCORING_CONFIG);
      const result = engine.calculateWithAuditTrail([snakeCaseEvaluation]);

      // Format response to match expected frontend structure
      res.json({
        metricScores: result.categoryScores,
        finalScore: result.finalScore,
        confidence: result.confidence,
        dataCompleteness: result.dataCompleteness,
        steps: result.steps.map(step => step.description)
      });
    } catch (error) {
      console.error('Error calculating evaluation:', error);
      res.json({
        metricScores: { safety: 0, quality: 0, accuracy: 0 },
        finalScore: 0,
        confidence: 0,
        dataCompleteness: 0,
        steps: ['Error calculating evaluation scores']
      });
    }
  });

  // Register enhanced analytics routes
  registerEnhancedReportRoutes(app);
  
  // Register transparency routes
  try {
    import('./routes-transparency.js').then(({ registerTransparencyRoutes }) => {
      registerTransparencyRoutes(app);
    }).catch((error) => {
      console.log('Transparency routes not available yet:', error?.message || 'Unknown error');
    });
  } catch (error) {
    console.log('Transparency routes initialization failed');
  }
}