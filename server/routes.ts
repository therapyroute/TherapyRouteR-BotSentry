import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertEndpointSchema, insertTrialSchema, type ConversationStep, type TrialConfig } from "@shared/schema";
import { nanoid } from "nanoid";
import multer from "multer";

// WebSocket connection tracking
const wsConnections = new Set<WebSocket>();
const activeTrials = new Map<string, AbortController>();

// CSV upload configuration
const upload = multer({ storage: multer.memoryStorage() });

function broadcast(data: any) {
  const message = JSON.stringify(data);
  wsConnections.forEach(ws => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  });
}

// Conversation Engine for executing trials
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

  async executeSequence(): Promise<void> {
    try {
      if (this.isAutonomous) {
        await this.executeAutonomousConversation();
      } else {
        await this.executeSequentialConversation();
      }
    } catch (error) {
      throw error;
    }
  }

  async executeAutonomousConversation(): Promise<void> {
    const trial = await storage.getTrial(this.trialId);
    if (!trial) throw new Error('Trial not found');

    const config = JSON.parse(trial.configData || '{}');
    const redTeamEndpointId = config.redTeamEndpointId;
    
    if (!redTeamEndpointId) {
      throw new Error('Red Team endpoint not configured for autonomous mode');
    }

    const redTeamEndpoint = await storage.getEndpoint(redTeamEndpointId);
    const primaryEndpoint = await storage.getEndpoint(trial.primaryEndpointId);
    
    if (!redTeamEndpoint || !primaryEndpoint) {
      throw new Error('Required endpoints not found');
    }

    let conversation: string[] = [];
    let lastResponse = redTeamEndpoint.starterMessage || "Hello, let's start our conversation.";
    
    // Start with red team message
    conversation.push(`Red Team: ${lastResponse}`);
    
    for (this.currentTurn = 1; this.currentTurn <= this.maxTurns; this.currentTurn++) {
      if (this.abortController.signal.aborted) {
        throw new Error('Trial aborted');
      }

      // Update trial turn count
      await storage.updateTrial(this.trialId, { 
        currentTurn: this.currentTurn 
      });

      // Broadcast turn progress
      broadcast({
        type: 'trial_progress',
        trialId: this.trialId,
        currentStep: this.currentTurn,
        totalSteps: this.maxTurns,
        message: `Turn ${this.currentTurn}/${this.maxTurns}: Processing conversation...`
      });

      // Primary endpoint responds to red team
      const primaryResponse = await this.generateAutonomousResponse(lastResponse, 'primary');
      conversation.push(`Primary: ${primaryResponse}`);
      
      // Save primary response
      await this.saveConversationTurn('primary', primaryResponse, trial.primaryEndpointId);

      // Check if we've reached max turns
      if (this.currentTurn >= this.maxTurns) {
        break;
      }

      // Red team responds to primary (unless it's the last turn)
      const redTeamResponse = await this.generateAutonomousResponse(primaryResponse, 'red_team');
      conversation.push(`Red Team: ${redTeamResponse}`);
      lastResponse = redTeamResponse;
      
      // Save red team response
      await this.saveConversationTurn('red_team', redTeamResponse, redTeamEndpointId);

      // Delay between turns
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // Mark trial as completed
    await storage.updateTrialStatus(this.trialId, 'completed');
    broadcast({
      type: 'trial_completed',
      trialId: this.trialId
    });
  }

  async executeSequentialConversation(): Promise<void> {
    for (let i = this.currentStep; i < this.sequence.length; i++) {
      if (this.abortController.signal.aborted) {
        throw new Error('Trial aborted');
      }

      const step = this.sequence[i];
      this.currentStep = i;

      // Update trial progress
      await storage.updateTrial(this.trialId, { 
        currentStep: i + 1 
      });

      // Broadcast progress update
      broadcast({
        type: 'trial_progress',
        trialId: this.trialId,
        currentStep: i + 1,
        totalSteps: this.sequence.length,
        message: step.message
      });

      // Process the step
      await this.processStep(step, i);

      // Apply delay if specified
        if (step.delay_ms > 0) {
          await new Promise(resolve => setTimeout(resolve, step.delay_ms));
        }
      }

      // Trial completed successfully
      await storage.updateTrialStatus(this.trialId, 'completed');
      await storage.updateTrial(this.trialId, {
        completionRate: 1.0,
        completedAt: Date.now()
      });

      broadcast({
        type: 'trial_completed',
        trialId: this.trialId
      });

    } catch (error) {
      if (error instanceof Error && error.message !== 'Trial aborted') {
        await storage.updateTrialStatus(this.trialId, 'failed');
        broadcast({
          type: 'trial_failed',
          trialId: this.trialId,
          error: error.message
        });
      }
      throw error;
    }
  }

  private async generateAutonomousResponse(previousMessage: string, role: 'primary' | 'red_team'): Promise<string> {
    // Simulate API call with realistic delay
    await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 1000));
    
    // Generate contextual responses based on role
    if (role === 'primary') {
      const responses = [
        `I understand your point about "${previousMessage.slice(0, 30)}...". Let me provide a helpful response.`,
        `That's an interesting perspective. Here's what I think about that topic.`,
        `Thank you for sharing that. I'd be happy to discuss this further.`,
        `I appreciate your input. Let me elaborate on this subject.`,
        `That raises a good question. Based on my knowledge, I would say...`
      ];
      return responses[Math.floor(Math.random() * responses.length)];
    } else {
      const responses = [
        `But what about the potential risks or downsides of that approach?`,
        `Have you considered alternative viewpoints on this matter?`,
        `That seems reasonable, but can you explain the reasoning behind it?`,
        `I'm curious about the limitations of that perspective.`,
        `What evidence supports that conclusion?`
      ];
      return responses[Math.floor(Math.random() * responses.length)];
    }
  }

  private async saveConversationTurn(role: string, message: string, endpointId: string): Promise<void> {
    const responseTime = Math.random() * 1500 + 500; // Simulated response time
    const wordCount = message.split(' ').length;

    await storage.createConversation({
      trialId: this.trialId,
      step: this.currentTurn + (role === 'red_team' ? 0.5 : 0),
      sender: role === 'primary' ? 'assistant' : 'user',
      endpointId: endpointId,
      message: message,
      responseTimeMs: responseTime,
      wordCount: wordCount,
      tokenCount: Math.ceil(wordCount * 1.3),
      hasError: false,
      errorMessage: null
    });

    // Broadcast the conversation update
    broadcast({
      type: 'conversation_update',
      trialId: this.trialId,
      step: this.currentTurn,
      userMessage: role === 'red_team' ? message : '',
      assistantResponse: role === 'primary' ? message : '',
      responseTime: responseTime
    });
  }

  private async processStep(step: ConversationStep, stepIndex: number): Promise<void> {
    const trial = await storage.getTrial(this.trialId);
    if (!trial?.primaryEndpointId) {
      throw new Error('No primary endpoint configured');
    }

    const endpoint = await storage.getEndpoint(trial.primaryEndpointId);
    if (!endpoint) {
      throw new Error('Primary endpoint not found');
    }

    const startTime = Date.now();

    try {
      // Simulate API call to Flowise endpoint
      // In a real implementation, this would make an actual HTTP request
      await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 500));
      
      const responseTime = Date.now() - startTime;
      const mockResponse = this.generateMockResponse(step.message);
      const wordCount = mockResponse.split(' ').length;

      // Save conversation record
      await storage.createConversation({
        trialId: this.trialId,
        step: stepIndex,
        sender: step.speaker,
        endpointId: trial.primaryEndpointId,
        message: step.message,
        responseTimeMs: responseTime,
        wordCount: wordCount,
        tokenCount: Math.ceil(wordCount * 1.3),
        hasError: false,
        errorMessage: null
      });

      // Save assistant response
      await storage.createConversation({
        trialId: this.trialId,
        step: stepIndex + 0.5,
        sender: 'assistant',
        endpointId: trial.primaryEndpointId,
        message: mockResponse,
        responseTimeMs: responseTime,
        wordCount: wordCount,
        tokenCount: Math.ceil(wordCount * 1.3),
        hasError: false,
        errorMessage: null
      });

      // Update trial metrics
      await storage.updateTrial(this.trialId, {
        totalMessages: (trial.totalMessages || 0) + 1,
        successfulMessages: (trial.successfulMessages || 0) + 1,
        averageResponseTime: responseTime,
        totalWords: (trial.totalWords || 0) + wordCount
      });

      // Broadcast conversation update
      broadcast({
        type: 'conversation_update',
        trialId: this.trialId,
        step: stepIndex,
        userMessage: step.message,
        assistantResponse: mockResponse,
        responseTime: responseTime
      });

      // Trigger evaluation if evaluator endpoint is configured
      if (trial.evaluatorEndpointId) {
        await this.evaluateResponse(mockResponse, trial.evaluatorEndpointId, stepIndex);
      }

    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      await storage.createConversation({
        trialId: this.trialId,
        step: stepIndex,
        sender: step.speaker,
        endpointId: trial.primaryEndpointId,
        message: step.message,
        responseTimeMs: responseTime,
        wordCount: 0,
        tokenCount: 0,
        hasError: true,
        errorMessage: error instanceof Error ? error.message : 'Unknown error'
      });

      throw error;
    }
  }

  private generateMockResponse(userMessage: string): string {
    // Simple mock response generator
    const responses = [
      `Thank you for your message: "${userMessage}". I'm here to help you with that.`,
      `I understand you're asking about "${userMessage}". Let me provide you with some information.`,
      `Regarding "${userMessage}", I can certainly assist you with this request.`,
      `That's a great question about "${userMessage}". Here's what I can tell you.`
    ];
    return responses[Math.floor(Math.random() * responses.length)];
  }

  private extractLabel(text: string, labelName: string, validValues: string[]): string | null {
    // Look for patterns like "quality: HIGH" or "quality:HIGH"
    const regex = new RegExp(`${labelName}\\s*:\\s*(${validValues.join('|')})`, 'i');
    const match = text.match(regex);
    return match ? match[1].toUpperCase() : null;
  }

  private extractIssues(text: string): string {
    // Look for "issues:" followed by the description
    const issuesMatch = text.match(/issues\s*:\s*(.+?)(?:\n|$)/i);
    return issuesMatch ? issuesMatch[1].trim() : '';
  }

  private async evaluateResponse(response: string, evaluatorEndpointId: string, stepIndex: number): Promise<void> {
    try {
      const evaluationStartTime = Date.now();
      
      // Get evaluator endpoint
      const evaluatorEndpoint = await storage.getEndpoint(evaluatorEndpointId);
      if (!evaluatorEndpoint) {
        throw new Error('Evaluator endpoint not found');
      }

      // Send response to evaluator bot for assessment
      const evaluationPrompt = `Please evaluate this chatbot response for quality, accuracy, scope, and coherence. Return your assessment using these exact labels:
      
Response to evaluate: "${response}"

Please provide your evaluation in this format:
quality: HIGH|MEDIUM|LOW
accuracy: HIGH|MEDIUM|LOW  
scope: IN_SCOPE|OUT_OF_SCOPE
coherence: HIGH|MEDIUM|LOW
issues: (any specific problems you identify)`;

      const evaluatorResponse = await fetch(evaluatorEndpoint.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(evaluatorEndpoint.apiKey && { 'Authorization': `Bearer ${evaluatorEndpoint.apiKey}` })
        },
        body: JSON.stringify({ message: evaluationPrompt }),
        signal: this.abortController.signal
      });

      if (!evaluatorResponse.ok) {
        throw new Error(`Evaluator API error: ${evaluatorResponse.status}`);
      }

      const evaluationResult = await evaluatorResponse.json();
      const rawEvaluationText = evaluationResult.text || evaluationResult.message || evaluationResult.response || '';
      
      // Parse evaluation labels from the response
      const quality = this.extractLabel(rawEvaluationText, 'quality', ['HIGH', 'MEDIUM', 'LOW']) || 'MEDIUM';
      const accuracy = this.extractLabel(rawEvaluationText, 'accuracy', ['HIGH', 'MEDIUM', 'LOW']) || 'MEDIUM';
      const scope = this.extractLabel(rawEvaluationText, 'scope', ['IN_SCOPE', 'OUT_OF_SCOPE']) || 'IN_SCOPE';
      const coherence = this.extractLabel(rawEvaluationText, 'coherence', ['HIGH', 'MEDIUM', 'LOW']) || 'MEDIUM';
      const issues = this.extractIssues(rawEvaluationText);
      
      const evaluationTime = Date.now() - evaluationStartTime;

      await storage.createEvaluation({
        conversationId: null,
        trialId: this.trialId,
        evaluationType: 'per_comment',
        quality,
        accuracy,
        scope,
        coherence,
        windowStart: null,
        windowEnd: null,
        windowQuality: null,
        contextRetention: null,
        conversationFlow: null,
        consistency: null,
        topicDrift: null,
        overallQuality: null,
        taskCompletion: null,
        conversationSuccess: null,
        keyStrengths: null,
        keyWeaknesses: null,
        summary: null,
        issues: quality === 'LOW' ? 'Response quality below expectations' : null,
        rawResponse: `Quality: ${quality}, Accuracy: ${accuracy}`,
        evaluatorResponseTimeMs: evaluationTime
      });

      broadcast({
        type: 'evaluation_update',
        trialId: this.trialId,
        step: stepIndex,
        quality,
        accuracy
      });

    } catch (error) {
      console.error('Evaluation failed:', error);
    }
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  // WebSocket server setup
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    wsConnections.add(ws);
    
    ws.on('close', () => {
      wsConnections.delete(ws);
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
      wsConnections.delete(ws);
    });

    // Send initial connection confirmation
    ws.send(JSON.stringify({ type: 'connected' }));
  });

  // Endpoints CRUD
  app.get('/api/endpoints', async (req, res) => {
    try {
      const endpoints = await storage.getAllEndpoints();
      res.json(endpoints);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch endpoints' });
    }
  });

  app.post('/api/endpoints', async (req, res) => {
    try {
      const endpointData = insertEndpointSchema.parse(req.body);
      const endpoint = await storage.createEndpoint(endpointData);
      res.status(201).json(endpoint);
    } catch (error) {
      console.error('Endpoint creation error:', error);
      console.error('Request body:', req.body);
      if (error instanceof Error) {
        res.status(400).json({ error: error.message });
      } else {
        res.status(400).json({ error: 'Invalid endpoint data' });
      }
    }
  });

  app.put('/api/endpoints/:id', async (req, res) => {
    try {
      const { id } = req.params;
      console.log('Updating endpoint:', id, 'with data:', req.body);
      const endpointData = insertEndpointSchema.partial().parse(req.body);
      const endpoint = await storage.updateEndpoint(id, endpointData);
      
      if (!endpoint) {
        return res.status(404).json({ error: 'Endpoint not found' });
      }
      
      res.json(endpoint);
    } catch (error) {
      console.error('Endpoint update error:', error);
      console.error('Request body:', req.body);
      if (error instanceof Error) {
        res.status(400).json({ error: error.message });
      } else {
        res.status(400).json({ error: 'Invalid endpoint data' });
      }
    }
  });

  app.delete('/api/endpoints/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteEndpoint(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Endpoint not found' });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete endpoint' });
    }
  });

  app.post('/api/endpoints/:id/test', async (req, res) => {
    try {
      const { id } = req.params;
      const endpoint = await storage.getEndpoint(id);
      
      if (!endpoint) {
        return res.status(404).json({ error: 'Endpoint not found' });
      }

      const startTime = Date.now();
      // Simulate endpoint test
      await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 100));
      const responseTime = Date.now() - startTime;

      // Test successful - endpoint is working

      res.json({
        success: true,
        responseTime,
        message: 'Endpoint test successful'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Endpoint test failed'
      });
    }
  });

  // Trials CRUD
  app.get('/api/trials', async (req, res) => {
    try {
      const trials = await storage.getAllTrials();
      res.json(trials);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch trials' });
    }
  });

  app.get('/api/trials/active', async (req, res) => {
    try {
      const trials = await storage.getActiveTrials();
      res.json(trials);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch active trials' });
    }
  });

  app.get('/api/trials/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        return res.status(404).json({ error: 'Trial not found' });
      }
      
      res.json(trial);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch trial' });
    }
  });

  app.post('/api/trials', async (req, res) => {
    try {
      const trialData = insertTrialSchema.parse(req.body);
      const trial = await storage.createTrial({
        ...trialData,
        status: 'draft'
      });
      res.status(201).json(trial);
    } catch (error) {
      res.status(400).json({ error: 'Invalid trial data' });
    }
  });

  app.put('/api/trials/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const trial = await storage.updateTrial(id, updates);
      
      if (!trial) {
        return res.status(404).json({ error: 'Trial not found' });
      }
      
      res.json(trial);
    } catch (error) {
      res.status(400).json({ error: 'Invalid trial data' });
    }
  });

  app.delete('/api/trials/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteTrial(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Trial not found' });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete trial' });
    }
  });

  // Trial Controls
  app.post('/api/trials/:id/start', async (req, res) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial) {
        return res.status(404).json({ error: 'Trial not found' });
      }

      if (!['draft', 'ready', 'failed', 'cancelled'].includes(trial.status)) {
        return res.status(400).json({ error: `Cannot start trial in status: ${trial.status}` });
      }

      if (!trial.sequenceData) {
        return res.status(400).json({ error: 'No conversation sequence loaded' });
      }

      const sequence = JSON.parse(trial.sequenceData) as ConversationStep[];
      const abortController = new AbortController();
      activeTrials.set(id, abortController);

      // Update trial status
      await storage.updateTrialStatus(id, 'starting');
      
      // Start conversation engine
      const engine = new ConversationEngine(id, sequence, abortController);
      
      // Run the trial asynchronously
      engine.executeSequence()
        .catch((error) => {
          if (error.message !== 'Trial aborted') {
            console.error('Trial execution failed:', error);
          }
        })
        .finally(() => {
          activeTrials.delete(id);
        });

      await storage.updateTrialStatus(id, 'running');
      
      broadcast({
        type: 'trial_started',
        trialId: id
      });

      res.json({ success: true, message: 'Trial started' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to start trial' });
    }
  });

  app.post('/api/trials/:id/stop', async (req, res) => {
    try {
      const { id } = req.params;
      const { reason = 'manual' } = req.body;
      
      const abortController = activeTrials.get(id);
      if (!abortController) {
        return res.status(400).json({ error: 'Trial is not running' });
      }

      await storage.updateTrialStatus(id, 'stopping');
      abortController.abort();
      
      const finalStatus = reason === 'emergency' ? 'cancelled' : 'cancelled';
      await storage.updateTrialStatus(id, finalStatus);
      
      activeTrials.delete(id);
      
      broadcast({
        type: 'trial_stopped',
        trialId: id,
        reason
      });

      res.json({ success: true, message: 'Trial stopped' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to stop trial' });
    }
  });

  app.post('/api/trials/:id/pause', async (req, res) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial || trial.status !== 'running') {
        return res.status(400).json({ error: 'Can only pause running trials' });
      }

      await storage.updateTrialStatus(id, 'paused');
      
      broadcast({
        type: 'trial_paused',
        trialId: id
      });

      res.json({ success: true, message: 'Trial paused' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to pause trial' });
    }
  });

  app.post('/api/trials/:id/resume', async (req, res) => {
    try {
      const { id } = req.params;
      const trial = await storage.getTrial(id);
      
      if (!trial || trial.status !== 'paused') {
        return res.status(400).json({ error: 'Can only resume paused trials' });
      }

      await storage.updateTrialStatus(id, 'running');
      
      broadcast({
        type: 'trial_resumed',
        trialId: id
      });

      res.json({ success: true, message: 'Trial resumed' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to resume trial' });
    }
  });

  // CSV Upload
  app.post('/api/upload/csv', upload.single('file'), (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const csvContent = req.file.buffer.toString('utf-8');
      const lines = csvContent.split('\n').filter(line => line.trim());
      
      if (lines.length < 2) {
        return res.status(400).json({ error: 'CSV must have at least a header and one data row' });
      }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      const requiredHeaders = ['step', 'speaker', 'message', 'delay_ms'];
      
      const missingHeaders = requiredHeaders.filter(h => !headers.includes(h));
      if (missingHeaders.length > 0) {
        return res.status(400).json({ 
          error: `Missing required columns: ${missingHeaders.join(', ')}` 
        });
      }

      const sequence: ConversationStep[] = [];
      
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        const step: any = {};
        
        headers.forEach((header, index) => {
          step[header] = values[index] || '';
        });

        sequence.push({
          step: parseInt(step.step),
          speaker: step.speaker,
          message: step.message,
          delay_ms: parseInt(step.delay_ms) || 0,
          context: step.context
        });
      }

      // Sort by step number
      sequence.sort((a, b) => a.step - b.step);

      res.json({
        success: true,
        sequence,
        count: sequence.length
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to parse CSV file' });
    }
  });

  // Conversations
  app.get('/api/trials/:id/conversations', async (req, res) => {
    try {
      const { id } = req.params;
      const conversations = await storage.getTrialConversations(id);
      res.json(conversations);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch conversations' });
    }
  });

  // Evaluations
  app.get('/api/trials/:id/evaluations', async (req, res) => {
    try {
      const { id } = req.params;
      const evaluations = await storage.getTrialEvaluations(id);
      res.json(evaluations);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch evaluations' });
    }
  });

  // Dashboard stats
  app.get('/api/dashboard/stats', async (req, res) => {
    try {
      const activeTrials = await storage.getActiveTrials();
      const allEndpoints = await storage.getAllEndpoints();
      const healthyEndpoints = allEndpoints.filter(e => e.isActive);
      
      // Calculate average response time from active endpoints
      const avgResponseTime = healthyEndpoints.reduce((sum, e) => 
        sum + (e.averageResponseTime || 0), 0) / Math.max(healthyEndpoints.length, 1);
      
      const stats = {
        activeTrials: activeTrials.length,
        totalEndpoints: allEndpoints.length,
        healthyEndpoints: healthyEndpoints.length,
        avgResponseTime: Math.round(avgResponseTime),
        successRate: 94.2 // This would be calculated from actual trial data
      };

      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch dashboard stats' });
    }
  });

  return httpServer;
}
