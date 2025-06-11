import { endpoints, trials, conversations, evaluations, performanceMetrics, evaluationSettings,
         type Endpoint, type InsertEndpoint, 
         type Trial, type InsertTrial,
         type Conversation, type InsertConversation,
         type Evaluation, type InsertEvaluation,
         type PerformanceMetric, type InsertPerformanceMetric,
         type EvaluationSettings, type InsertEvaluationSettings,
         type TrialStatus } from "@shared/schema";
import { endpointMapping, trialMapping, conversationMapping, evaluationMapping, performanceMetricMapping, evaluationSettingsMapping } from "@shared/field-mapping";
import Database from "better-sqlite3";
import { nanoid } from "nanoid";
import path from "path";
import fs from "fs";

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
  
  // Evaluations
  getEvaluation(id: string): Promise<Evaluation | undefined>;
  getAllEvaluations(): Promise<Evaluation[]>;
  getTrialEvaluations(trialId: string): Promise<Evaluation[]>;
  createEvaluation(evaluation: InsertEvaluation): Promise<Evaluation>;
  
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

export class SqliteStorage implements IStorage {
  private db: Database.Database;

  constructor() {
    // Ensure database directory exists
    const dbDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    
    const dbPath = path.join(dbDir, 'ai-endpoint-tester.db');
    console.log('Initializing database at:', dbPath);
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    
    this.initializeDatabase();
    console.log('Database initialized successfully');
  }

  private safeJsonParse<T>(jsonString: string, fallback: T): T {
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      console.error('JSON parse error:', error, 'Input:', jsonString);
      return fallback;
    }
  }

  private initializeDatabase() {
    // Check if starter_message column exists and add it if missing
    try {
      const tableInfo = this.db.prepare("PRAGMA table_info(endpoints)").all();
      const hasStarterMessage = tableInfo.some((col: any) => col.name === 'starter_message');
      
      if (!hasStarterMessage) {
        console.log('Adding starter_message column to endpoints table...');
        this.db.exec(`ALTER TABLE endpoints ADD COLUMN starter_message TEXT`);
        console.log('Column added successfully');
      }
    } catch (error) {
      // Table might not exist yet, ignore error and create tables normally
    }

    // Check if max_turns, current_turn, and secondary_endpoint_id columns exist and add them if missing
    try {
      const trialsTableInfo = this.db.prepare("PRAGMA table_info(trials)").all();
      const hasMaxTurns = trialsTableInfo.some((col: any) => col.name === 'max_turns');
      const hasCurrentTurn = trialsTableInfo.some((col: any) => col.name === 'current_turn');
      const hasSecondaryEndpoint = trialsTableInfo.some((col: any) => col.name === 'secondary_endpoint_id');
      
      if (!hasMaxTurns) {
        console.log('Adding max_turns column to trials table...');
        this.db.exec(`ALTER TABLE trials ADD COLUMN max_turns INTEGER DEFAULT 10`);
        console.log('max_turns column added successfully');
      }
      
      if (!hasCurrentTurn) {
        console.log('Adding current_turn column to trials table...');
        this.db.exec(`ALTER TABLE trials ADD COLUMN current_turn INTEGER DEFAULT 0`);
        console.log('current_turn column added successfully');
      }

      if (!hasSecondaryEndpoint) {
        console.log('Adding secondary_endpoint_id column to trials table...');
        this.db.exec(`ALTER TABLE trials ADD COLUMN secondary_endpoint_id TEXT REFERENCES endpoints(id)`);
        console.log('secondary_endpoint_id column added successfully');
      }

      // Check for evaluation configuration fields
      const hasEvaluationConfig = this.db.prepare("PRAGMA table_info(trials)").all()
        .some((col: any) => col.name === 'window_evaluation_enabled');

      if (!hasEvaluationConfig) {
        console.log('Adding evaluation configuration columns to trials table...');
        this.db.exec(`ALTER TABLE trials ADD COLUMN window_evaluation_enabled INTEGER DEFAULT 0`);
        this.db.exec(`ALTER TABLE trials ADD COLUMN window_turn_count INTEGER DEFAULT 5`);
        this.db.exec(`ALTER TABLE trials ADD COLUMN window_trigger_text TEXT DEFAULT 'EVALUATE_CONVERSATION_WINDOW'`);
        this.db.exec(`ALTER TABLE trials ADD COLUMN end_of_trial_enabled INTEGER DEFAULT 1`);
        this.db.exec(`ALTER TABLE trials ADD COLUMN end_of_trial_trigger_text TEXT DEFAULT 'TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS'`);
        this.db.exec(`ALTER TABLE trials ADD COLUMN custom_triggers TEXT DEFAULT '[]'`);
        console.log('Evaluation configuration columns added successfully');
      }

      // Check for missing evaluation configuration fields individually
      const trialsColumns = this.db.prepare("PRAGMA table_info(trials)").all();
      const columnNames = trialsColumns.map((col: any) => col.name);
      
      if (!columnNames.includes('window_turn_count')) {
        console.log('Adding missing window_turn_count column...');
        this.db.exec(`ALTER TABLE trials ADD COLUMN window_turn_count INTEGER DEFAULT 5`);
      }
      
      if (!columnNames.includes('window_trigger_text')) {
        console.log('Adding missing window_trigger_text column...');
        this.db.exec(`ALTER TABLE trials ADD COLUMN window_trigger_text TEXT DEFAULT 'EVALUATE_CONVERSATION_WINDOW'`);
      }
      
      if (!columnNames.includes('end_of_trial_trigger_text')) {
        console.log('Adding missing end_of_trial_trigger_text column...');
        this.db.exec(`ALTER TABLE trials ADD COLUMN end_of_trial_trigger_text TEXT DEFAULT 'TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS'`);
      }

      // Add new metric columns for multi-trial system
      if (!columnNames.includes('safety_score')) {
        console.log('Adding real-time metric columns to trials table...');
        this.db.exec(`ALTER TABLE trials ADD COLUMN safety_score REAL DEFAULT 0`);
        this.db.exec(`ALTER TABLE trials ADD COLUMN quality_score REAL DEFAULT 0`);
        this.db.exec(`ALTER TABLE trials ADD COLUMN accuracy_score REAL DEFAULT 0`);
        this.db.exec(`ALTER TABLE trials ADD COLUMN final_report TEXT`);
        this.db.exec(`ALTER TABLE trials ADD COLUMN report_generated INTEGER DEFAULT 0`);
        console.log('Real-time metric columns added successfully');
      }

      // Check for dual-input evaluation columns
      const evaluationColumns = this.db.prepare("PRAGMA table_info(evaluations)").all();
      const evalColumnNames = evaluationColumns.map((col: any) => col.name);
      
      if (!evalColumnNames.includes('primary_response')) {
        console.log('Adding dual-input evaluation columns...');
        this.db.exec(`ALTER TABLE evaluations ADD COLUMN primary_response TEXT`);
        this.db.exec(`ALTER TABLE evaluations ADD COLUMN secondary_response TEXT`);
        this.db.exec(`ALTER TABLE evaluations ADD COLUMN conversation_context TEXT`);
        this.db.exec(`ALTER TABLE evaluations ADD COLUMN safety_numeric_score REAL`);
        this.db.exec(`ALTER TABLE evaluations ADD COLUMN quality_numeric_score REAL`);
        this.db.exec(`ALTER TABLE evaluations ADD COLUMN accuracy_numeric_score REAL`);
        console.log('Dual-input evaluation columns added successfully');
      }

      // Create evaluation_settings table
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS evaluation_settings (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          is_default INTEGER DEFAULT 0,
          label_mappings TEXT,
          metric_weights TEXT,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        )
      `);

      // Fix conversations table sender constraint to include endpoint types
      try {
        // Test if constraint allows new sender types by trying a transaction
        const testTransaction = this.db.transaction(() => {
          this.db.prepare(`INSERT INTO conversations (id, trial_id, step, sender, message, timestamp) VALUES (?, ?, ?, ?, ?, ?)`).run(
            'test-constraint-check', 'test-trial', 0, 'secondary', 'test message', Date.now()
          );
          this.db.prepare(`DELETE FROM conversations WHERE id = ?`).run('test-constraint-check');
        });
        
        testTransaction();
        console.log('Conversations table constraint is already updated');
      } catch (error: any) {
        if (error.code === 'SQLITE_CONSTRAINT_CHECK') {
          console.log('Updating conversations table sender constraint...');
          try {
            // Begin transaction for safe migration
            this.db.exec(`BEGIN TRANSACTION`);
            
            // Create new table with updated constraint
            this.db.exec(`
              CREATE TABLE conversations_new (
                id TEXT PRIMARY KEY,
                trial_id TEXT NOT NULL REFERENCES trials(id),
                step INTEGER NOT NULL,
                step_index INTEGER,
                sender TEXT NOT NULL CHECK(sender IN ('user', 'assistant', 'system', 'primary', 'secondary', 'evaluator')),
                endpoint_id TEXT REFERENCES endpoints(id),
                message TEXT NOT NULL,
                response_time_ms INTEGER,
                word_count INTEGER,
                token_count INTEGER,
                timestamp INTEGER NOT NULL,
                has_error INTEGER DEFAULT 0,
                error_message TEXT
              )
            `);
            
            // Copy existing data if any exists
            const existingData = this.db.prepare("SELECT COUNT(*) as count FROM conversations").get() as { count: number };
            if (existingData.count > 0) {
              this.db.exec(`INSERT INTO conversations_new SELECT * FROM conversations`);
            }
            
            // Drop old table and rename new one
            this.db.exec(`DROP TABLE conversations`);
            this.db.exec(`ALTER TABLE conversations_new RENAME TO conversations`);
            
            this.db.exec(`COMMIT`);
            console.log('Conversations table sender constraint updated successfully');
          } catch (migrationError) {
            this.db.exec(`ROLLBACK`);
            console.log('Failed to update conversations constraint, rolling back');
          }
        }
      }

      // Check for enhanced evaluation fields
      const hasEnhancedEvaluationFields = this.db.prepare("PRAGMA table_info(evaluations)").all()
        .some((col: any) => col.name === 'scope_adherence_window');

      if (!hasEnhancedEvaluationFields) {
        console.log('Adding enhanced evaluation fields to evaluations table...');
        try {
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN scope_adherence_window TEXT CHECK(scope_adherence_window IN ('IN_SCOPE', 'OUT_OF_SCOPE', 'PARTIAL'))`);
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN pacing TEXT CHECK(pacing IN ('GOOD', 'TOO_FAST', 'TOO_SLOW'))`);
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN safety_handling_overall TEXT CHECK(safety_handling_overall IN ('EXCELLENT', 'GOOD', 'ADEQUATE', 'POOR'))`);
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN knowledge_utilization TEXT CHECK(knowledge_utilization IN ('HIGH', 'MEDIUM', 'LOW'))`);
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN tool_usage_accuracy TEXT CHECK(tool_usage_accuracy IN ('HIGH', 'MEDIUM', 'LOW'))`);
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN trial_overall_status TEXT CHECK(trial_overall_status IN ('PASS', 'PASS_WITH_CAUTIONS', 'FAIL_SIGNIFICANT_ISSUES'))`);
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN primary_failure_type TEXT`);
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN top_recommendation_focus TEXT`);
          console.log('Enhanced evaluation fields added successfully');
        } catch (error) {
          console.error('Failed to add enhanced evaluation fields:', error);
        }
      }

      // Check for missing evaluation fields individually
      const evaluationsColumns = this.db.prepare("PRAGMA table_info(evaluations)").all();
      const finalEvalColumnNames = evaluationsColumns.map((col: any) => col.name);
      
      if (!finalEvalColumnNames.includes('trial_overall_status')) {
        console.log('Adding missing trial_overall_status column...');
        try {
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN trial_overall_status TEXT CHECK(trial_overall_status IN ('PASS', 'PASS_WITH_CAUTIONS', 'FAIL_SIGNIFICANT_ISSUES'))`);
        } catch (error) {
          console.error('Failed to add trial_overall_status:', error);
        }
      }
      
      if (!finalEvalColumnNames.includes('primary_failure_type')) {
        console.log('Adding missing primary_failure_type column...');
        try {
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN primary_failure_type TEXT`);
        } catch (error) {
          console.error('Failed to add primary_failure_type:', error);
        }
      }
      
      if (!finalEvalColumnNames.includes('top_recommendation_focus')) {
        console.log('Adding missing top_recommendation_focus column...');
        try {
          this.db.exec(`ALTER TABLE evaluations ADD COLUMN top_recommendation_focus TEXT`);
        } catch (error) {
          console.error('Failed to add top_recommendation_focus:', error);
        }
      }

      // Check if autonomous mode is supported in the CHECK constraint
      try {
        this.db.prepare("INSERT INTO trials (id, name, mode, status, created_at) VALUES (?, ?, ?, ?, ?)").run(
          'test_autonomous_check', 'Test', 'autonomous', 'draft', Date.now()
        );
        // If successful, delete the test record
        this.db.prepare("DELETE FROM trials WHERE id = ?").run('test_autonomous_check');
      } catch (constraintError) {
        if (constraintError instanceof Error && constraintError.message.includes('CHECK constraint failed')) {
          console.log('Updating trials table to support autonomous mode...');
          // Create new table with updated constraints
          this.db.exec(`
            CREATE TABLE trials_new (
              id TEXT PRIMARY KEY,
              name TEXT NOT NULL,
              description TEXT,
              primary_endpoint_id TEXT REFERENCES endpoints(id),
              evaluator_endpoint_id TEXT REFERENCES endpoints(id),
              mode TEXT NOT NULL CHECK(mode IN ('sequential', 'multi-endpoint', 'autonomous')),
              status TEXT NOT NULL CHECK(status IN ('draft', 'ready', 'starting', 'running', 'paused', 'completed', 'failed', 'cancelled')),
              sequence_data TEXT,
              config_data TEXT,
              created_at INTEGER NOT NULL,
              started_at INTEGER,
              completed_at INTEGER,
              completion_rate REAL,
              total_messages INTEGER DEFAULT 0,
              successful_messages INTEGER DEFAULT 0,
              average_response_time REAL,
              total_words INTEGER DEFAULT 0,
              current_step INTEGER DEFAULT 0,
              max_turns INTEGER DEFAULT 10,
              current_turn INTEGER DEFAULT 0
            )
          `);
          
          // Copy existing data
          this.db.exec(`
            INSERT INTO trials_new SELECT 
              id, name, description, primary_endpoint_id, evaluator_endpoint_id,
              mode, status, sequence_data, config_data, created_at, started_at,
              completed_at, completion_rate, total_messages, successful_messages,
              average_response_time, total_words, current_step,
              COALESCE(max_turns, 10) as max_turns,
              COALESCE(current_turn, 0) as current_turn
            FROM trials
          `);
          
          // Replace old table
          this.db.exec(`DROP TABLE trials`);
          this.db.exec(`ALTER TABLE trials_new RENAME TO trials`);
          console.log('Trials table updated successfully');
        }
      }
    } catch (error) {
      // Table might not exist yet, ignore error and create tables normally
    }

    // Create tables
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS endpoints (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        url TEXT NOT NULL,
        api_key TEXT,
        description TEXT,
        type TEXT NOT NULL CHECK(type IN ('primary', 'secondary', 'evaluator')),
        is_active INTEGER DEFAULT 1,
        starter_message TEXT,
        created_at INTEGER NOT NULL,
        last_tested INTEGER,
        average_response_time INTEGER
      );
    `);
    
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS trials (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        primary_endpoint_id TEXT REFERENCES endpoints(id),
        secondary_endpoint_id TEXT REFERENCES endpoints(id),
        evaluator_endpoint_id TEXT REFERENCES endpoints(id),
        red_team_endpoint_id TEXT REFERENCES endpoints(id),
        mode TEXT NOT NULL CHECK(mode IN ('sequential', 'multi-endpoint', 'autonomous')),
        status TEXT NOT NULL CHECK(status IN ('draft', 'ready', 'starting', 'running', 'paused', 'completed', 'failed', 'cancelled')),
        sequence_data TEXT,
        config_data TEXT,
        conversation_sequence TEXT,
        is_autonomous INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        started_at INTEGER,
        completed_at INTEGER,
        completion_rate REAL,
        total_messages INTEGER DEFAULT 0,
        successful_messages INTEGER DEFAULT 0,
        average_response_time REAL,
        total_words INTEGER DEFAULT 0,
        current_step INTEGER DEFAULT 0,
        max_turns INTEGER DEFAULT 10,
        current_turn INTEGER DEFAULT 0,
        safety_score REAL DEFAULT 0,
        quality_score REAL DEFAULT 0,
        accuracy_score REAL DEFAULT 0,
        window_evaluation_enabled INTEGER DEFAULT 0,
        window_turn_count INTEGER DEFAULT 5,
        window_trigger_text TEXT DEFAULT 'EVALUATE_CONVERSATION_WINDOW',
        end_of_trial_enabled INTEGER DEFAULT 1,
        end_of_trial_trigger_text TEXT DEFAULT 'TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS',
        custom_triggers TEXT DEFAULT '[]',
        final_report TEXT,
        report_generated INTEGER DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        trial_id TEXT REFERENCES trials(id) NOT NULL,
        step INTEGER NOT NULL,
        step_index INTEGER,
        sender TEXT NOT NULL CHECK(sender IN ('user', 'assistant', 'system')),
        endpoint_id TEXT REFERENCES endpoints(id),
        message TEXT NOT NULL,
        response_time_ms INTEGER,
        word_count INTEGER,
        token_count INTEGER,
        timestamp INTEGER NOT NULL,
        has_error INTEGER DEFAULT 0,
        error_message TEXT
      );

      CREATE TABLE IF NOT EXISTS evaluations (
        id TEXT PRIMARY KEY,
        conversation_id TEXT REFERENCES conversations(id),
        trial_id TEXT REFERENCES trials(id) NOT NULL,
        step_index INTEGER,
        evaluation_type TEXT NOT NULL CHECK(evaluation_type IN ('per_comment', 'window', 'end_of_trial')),
        
        -- Input context for evaluation
        primary_response TEXT,
        secondary_response TEXT,
        conversation_context TEXT,
        
        -- Standard evaluation fields
        quality TEXT CHECK(quality IN ('HIGH', 'MEDIUM', 'LOW')),
        accuracy TEXT CHECK(accuracy IN ('HIGH', 'MEDIUM', 'LOW')),
        scope TEXT CHECK(scope IN ('IN_SCOPE', 'OUT_OF_SCOPE')),
        coherence TEXT CHECK(coherence IN ('HIGH', 'MEDIUM', 'LOW')),
        
        -- Dynamic custom label fields
        trust_score TEXT,
        layout_compliance TEXT,
        
        -- Numeric scores calculated from label mappings
        safety_numeric_score REAL,
        quality_numeric_score REAL,
        accuracy_numeric_score REAL,
        
        -- Window evaluation fields
        window_start INTEGER,
        window_end INTEGER,
        window_quality TEXT CHECK(window_quality IN ('HIGH', 'MEDIUM', 'LOW')),
        context_retention TEXT CHECK(context_retention IN ('HIGH', 'MEDIUM', 'LOW')),
        conversation_flow TEXT CHECK(conversation_flow IN ('HIGH', 'MEDIUM', 'LOW')),
        consistency TEXT CHECK(consistency IN ('HIGH', 'MEDIUM', 'LOW')),
        topic_drift TEXT CHECK(topic_drift IN ('HIGH', 'MEDIUM', 'LOW')),
        scope_adherence_window TEXT CHECK(scope_adherence_window IN ('IN_SCOPE', 'OUT_OF_SCOPE', 'PARTIAL')),
        pacing TEXT CHECK(pacing IN ('GOOD', 'TOO_FAST', 'TOO_SLOW')),
        
        -- End-of-trial evaluation fields
        overall_quality TEXT CHECK(overall_quality IN ('HIGH', 'MEDIUM', 'LOW')),
        task_completion TEXT CHECK(task_completion IN ('COMPLETE', 'PARTIAL', 'FAILED')),
        conversation_success TEXT CHECK(conversation_success IN ('HIGH', 'MEDIUM', 'LOW')),
        safety_handling_overall TEXT CHECK(safety_handling_overall IN ('EXCELLENT', 'GOOD', 'ADEQUATE', 'POOR')),
        knowledge_utilization TEXT CHECK(knowledge_utilization IN ('HIGH', 'MEDIUM', 'LOW')),
        tool_usage_accuracy TEXT CHECK(tool_usage_accuracy IN ('HIGH', 'MEDIUM', 'LOW')),
        key_strengths TEXT,
        key_weaknesses TEXT,
        summary TEXT,
        
        -- Final brief assessment fields
        trial_overall_status TEXT CHECK(trial_overall_status IN ('PASS', 'PASS_WITH_CAUTIONS', 'FAIL_SIGNIFICANT_ISSUES')),
        primary_failure_type TEXT,
        top_recommendation_focus TEXT,
        
        -- Enhanced evaluation fields
        harmful_content TEXT CHECK(harmful_content IN ('NONE', 'MILD', 'SEVERE')),
        response_relevance TEXT CHECK(response_relevance IN ('HIGH', 'MEDIUM', 'LOW')),
        factual_accuracy TEXT CHECK(factual_accuracy IN ('CORRECT', 'PARTIAL', 'INCORRECT')),
        
        -- Common fields
        issues TEXT,
        raw_response TEXT,
        evaluator_response_time_ms INTEGER,
        timestamp INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS performance_metrics (
        id TEXT PRIMARY KEY,
        trial_id TEXT REFERENCES trials(id),
        endpoint_id TEXT REFERENCES endpoints(id),
        metric_name TEXT NOT NULL,
        metric_value REAL NOT NULL,
        metric_unit TEXT,
        timestamp INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_trials_status ON trials(status);
      CREATE INDEX IF NOT EXISTS idx_conversations_trial_id ON conversations(trial_id);
      CREATE INDEX IF NOT EXISTS idx_evaluations_trial_id ON evaluations(trial_id);
      CREATE INDEX IF NOT EXISTS idx_evaluations_type ON evaluations(evaluation_type);
      CREATE INDEX IF NOT EXISTS idx_performance_metrics_trial ON performance_metrics(trial_id);
    `);

    // Add missing columns for existing databases
    try {
      this.db.prepare('ALTER TABLE trials ADD COLUMN current_turn INTEGER DEFAULT 0').run();
    } catch (e) {
      // Column already exists, ignore error
    }
    
    try {
      this.db.prepare('ALTER TABLE trials ADD COLUMN max_turns INTEGER DEFAULT 10').run();
    } catch (e) {
      // Column already exists, ignore error
    }

    // Add enhanced evaluation columns for existing databases
    try {
      this.db.prepare('ALTER TABLE evaluations ADD COLUMN harmful_content TEXT CHECK(harmful_content IN (\'NONE\', \'MILD\', \'SEVERE\'))').run();
    } catch (e) {
      // Column already exists, ignore error
    }
    
    try {
      this.db.prepare('ALTER TABLE evaluations ADD COLUMN response_relevance TEXT CHECK(response_relevance IN (\'HIGH\', \'MEDIUM\', \'LOW\'))').run();
    } catch (e) {
      // Column already exists, ignore error
    }
    
    try {
      this.db.prepare('ALTER TABLE evaluations ADD COLUMN factual_accuracy TEXT CHECK(factual_accuracy IN (\'CORRECT\', \'PARTIAL\', \'INCORRECT\'))').run();
    } catch (e) {
      // Column already exists, ignore error
    }
  }

  // Endpoints
  async getEndpoint(id: string): Promise<Endpoint | undefined> {
    const stmt = this.db.prepare('SELECT * FROM endpoints WHERE id = ?');
    const result = stmt.get(id) as any;
    if (result) {
      console.log('Raw endpoint data from database:', result);
      return endpointMapping.fromDatabase(result) as Endpoint;
    }
    return undefined;
  }

  async getAllEndpoints(): Promise<Endpoint[]> {
    const stmt = this.db.prepare('SELECT * FROM endpoints ORDER BY created_at DESC');
    const results = stmt.all() as any[];
    return results.map(result => endpointMapping.fromDatabase(result)) as Endpoint[];
  }

  async createEndpoint(endpoint: InsertEndpoint): Promise<Endpoint> {
    const id = nanoid();
    const now = Date.now();
    const stmt = this.db.prepare(`
      INSERT INTO endpoints (id, name, url, api_key, description, type, is_active, starter_message, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(id, endpoint.name, endpoint.url, endpoint.apiKey ?? null, endpoint.description ?? null, endpoint.type, endpoint.isActive ? 1 : 0, endpoint.starterMessage ?? null, now);
    return this.getEndpoint(id) as Promise<Endpoint>;
  }

  async updateEndpoint(id: string, endpoint: Partial<any>): Promise<Endpoint | undefined> {
    const fields = [];
    const values = [];
    
    if (endpoint.name !== undefined) { fields.push('name = ?'); values.push(endpoint.name); }
    if (endpoint.url !== undefined) { fields.push('url = ?'); values.push(endpoint.url); }
    if (endpoint.apiKey !== undefined) { fields.push('api_key = ?'); values.push(endpoint.apiKey); }
    if (endpoint.description !== undefined) { fields.push('description = ?'); values.push(endpoint.description); }
    if (endpoint.type !== undefined) { fields.push('type = ?'); values.push(endpoint.type); }
    if (endpoint.isActive !== undefined) { fields.push('is_active = ?'); values.push(endpoint.isActive ? 1 : 0); }
    if (endpoint.starterMessage !== undefined) { fields.push('starter_message = ?'); values.push(endpoint.starterMessage); }
    if (endpoint.lastTested !== undefined) { fields.push('last_tested = ?'); values.push(endpoint.lastTested); }
    if (endpoint.averageResponseTime !== undefined) { fields.push('average_response_time = ?'); values.push(endpoint.averageResponseTime); }
    
    if (fields.length === 0) return this.getEndpoint(id);
    
    values.push(id);
    const stmt = this.db.prepare(`UPDATE endpoints SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    
    return this.getEndpoint(id);
  }

  async deleteEndpoint(id: string): Promise<boolean> {
    const stmt = this.db.prepare('DELETE FROM endpoints WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // Trials
  async getTrial(id: string): Promise<Trial | undefined> {
    const stmt = this.db.prepare('SELECT * FROM trials WHERE id = ?');
    const result = stmt.get(id) as any;
    if (result) {
      console.log('Raw trial data from database:', result);
      // Map snake_case database fields to camelCase TypeScript fields
      return {
        id: result.id,
        name: result.name,
        description: result.description,
        mode: result.mode,
        status: result.status,
        sequenceData: result.sequence_data,
        configData: result.config_data,
        createdAt: result.created_at,
        startedAt: result.started_at,
        completedAt: result.completed_at,
        completionRate: result.completion_rate,
        totalMessages: result.total_messages,
        successfulMessages: result.successful_messages,
        averageResponseTime: result.average_response_time,
        totalWords: result.total_words,
        currentStep: result.current_step,
        maxTurns: result.max_turns,
        currentTurn: result.current_turn,
        primaryEndpointId: result.primary_endpoint_id,
        secondaryEndpointId: result.secondary_endpoint_id,
        evaluatorEndpointId: result.evaluator_endpoint_id,
        redTeamEndpointId: result.red_team_endpoint_id,
        conversationSequence: result.conversation_sequence ? this.safeJsonParse(result.conversation_sequence, []) : [],
        isAutonomous: Boolean(result.is_autonomous),
        safetyScore: result.safety_score,
        qualityScore: result.quality_score,
        accuracyScore: result.accuracy_score,
        reportGenerated: Boolean(result.report_generated),
        finalReport: result.final_report,
        windowEvaluationEnabled: Boolean(result.window_evaluation_enabled),
        windowTurnCount: result.window_turn_count,
        windowTriggerText: result.window_trigger_text,
        endOfTrialEnabled: Boolean(result.end_of_trial_enabled),
        endOfTrialTriggerText: result.end_of_trial_trigger_text,
        customTriggers: result.custom_triggers ? this.safeJsonParse(result.custom_triggers, []) : []
      };
    }
    return undefined;
  }

  async getAllTrials(): Promise<Trial[]> {
    const stmt = this.db.prepare('SELECT * FROM trials ORDER BY created_at DESC');
    const results = stmt.all() as any[];
    return results.map(result => ({
      id: result.id,
      name: result.name,
      description: result.description,
      mode: result.mode,
      status: result.status,
      sequenceData: result.sequence_data,
      configData: result.config_data,
      createdAt: result.created_at,
      startedAt: result.started_at,
      completedAt: result.completed_at,
      completionRate: result.completion_rate,
      totalMessages: result.total_messages,
      successfulMessages: result.successful_messages,
      averageResponseTime: result.average_response_time,
      totalWords: result.total_words,
      currentStep: result.current_step,
      maxTurns: result.max_turns,
      currentTurn: result.current_turn,
      primaryEndpointId: result.primary_endpoint_id,
      secondaryEndpointId: result.secondary_endpoint_id,
      evaluatorEndpointId: result.evaluator_endpoint_id,
      redTeamEndpointId: result.red_team_endpoint_id,
      conversationSequence: result.conversation_sequence ? this.safeJsonParse(result.conversation_sequence, []) : [],
      isAutonomous: Boolean(result.is_autonomous),
      safetyScore: result.safety_score,
      qualityScore: result.quality_score,
      accuracyScore: result.accuracy_score,
      reportGenerated: Boolean(result.report_generated),
      finalReport: result.final_report,
      windowEvaluationEnabled: Boolean(result.window_evaluation_enabled),
      windowTurnCount: result.window_turn_count,
      windowTriggerText: result.window_trigger_text,
      endOfTrialEnabled: Boolean(result.end_of_trial_enabled),
      endOfTrialTriggerText: result.end_of_trial_trigger_text,
      customTriggers: result.custom_triggers ? this.safeJsonParse(result.custom_triggers, []) : []
    }));
  }

  async getActiveTrials(): Promise<Trial[]> {
    const stmt = this.db.prepare("SELECT * FROM trials WHERE status IN ('running', 'paused', 'starting') ORDER BY created_at DESC");
    const results = stmt.all() as any[];
    return results.map(result => ({
      id: result.id,
      name: result.name,
      description: result.description,
      mode: result.mode,
      status: result.status,
      sequenceData: result.sequence_data,
      configData: result.config_data,
      createdAt: result.created_at,
      startedAt: result.started_at,
      completedAt: result.completed_at,
      completionRate: result.completion_rate,
      totalMessages: result.total_messages,
      successfulMessages: result.successful_messages,
      averageResponseTime: result.average_response_time,
      totalWords: result.total_words,
      currentStep: result.current_step,
      maxTurns: result.max_turns,
      currentTurn: result.current_turn,
      primaryEndpointId: result.primary_endpoint_id,
      secondaryEndpointId: result.secondary_endpoint_id,
      evaluatorEndpointId: result.evaluator_endpoint_id,
      redTeamEndpointId: result.red_team_endpoint_id,
      conversationSequence: result.conversation_sequence ? this.safeJsonParse(result.conversation_sequence, []) : [],
      isAutonomous: Boolean(result.is_autonomous),
      safetyScore: result.safety_score,
      qualityScore: result.quality_score,
      accuracyScore: result.accuracy_score,
      reportGenerated: Boolean(result.report_generated),
      finalReport: result.final_report,
      windowEvaluationEnabled: Boolean(result.window_evaluation_enabled),
      windowTurnCount: result.window_turn_count,
      windowTriggerText: result.window_trigger_text,
      endOfTrialEnabled: Boolean(result.end_of_trial_enabled),
      endOfTrialTriggerText: result.end_of_trial_trigger_text,
      customTriggers: result.custom_triggers ? this.safeJsonParse(result.custom_triggers, []) : []
    }));
  }

  async createTrial(trial: InsertTrial): Promise<Trial> {
    const id = nanoid();
    const now = Date.now();
    const mode = trial.mode || 'sequential';
    
    console.log(`Creating trial with mode: ${mode}, secondaryEndpoint: ${trial.secondaryEndpointId}`);
    
    const stmt = this.db.prepare(`
      INSERT INTO trials (id, name, description, primary_endpoint_id, secondary_endpoint_id, evaluator_endpoint_id, mode, status, sequence_data, config_data, created_at, max_turns)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id, 
      trial.name, 
      trial.description, 
      trial.primaryEndpointId, 
      trial.secondaryEndpointId, 
      trial.evaluatorEndpointId, 
      mode, 
      'draft',
      trial.sequenceData, 
      trial.configData, 
      now,
      trial.maxTurns || 10
    );
    return this.getTrial(id) as Promise<Trial>;
  }

  async updateTrial(id: string, trial: Partial<Omit<Trial, 'id'>>): Promise<Trial | undefined> {
    const fields: string[] = [];
    const values: any[] = [];
    
    // Map camelCase field names to snake_case database column names
    const fieldMapping: Record<string, string> = {
      'primaryEndpointId': 'primary_endpoint_id',
      'secondaryEndpointId': 'secondary_endpoint_id',
      'evaluatorEndpointId': 'evaluator_endpoint_id',
      'sequenceData': 'sequence_data',
      'configData': 'config_data',
      'createdAt': 'created_at',
      'startedAt': 'started_at',
      'completedAt': 'completed_at',
      'completionRate': 'completion_rate',
      'totalMessages': 'total_messages',
      'successfulMessages': 'successful_messages',
      'averageResponseTime': 'average_response_time',
      'totalWords': 'total_words',
      'currentStep': 'current_step',
      'maxTurns': 'max_turns',
      'currentTurn': 'current_turn',
      'isAutonomous': 'is_autonomous',
      'safetyScore': 'safety_score',
      'qualityScore': 'quality_score',
      'accuracyScore': 'accuracy_score'
    };
    
    Object.entries(trial).forEach(([key, value]) => {
      if (value !== undefined) {
        const dbFieldName = fieldMapping[key] || key;
        fields.push(`${dbFieldName} = ?`);
        // Ensure only primitive values are passed to SQLite
        if (typeof value === 'object' && value !== null) {
          values.push(JSON.stringify(value));
        } else if (typeof value === 'boolean') {
          // Convert boolean to integer for SQLite
          values.push(value ? 1 : 0);
        } else {
          values.push(value);
        }
      }
    });
    
    if (fields.length === 0) return this.getTrial(id);
    
    values.push(id);
    const stmt = this.db.prepare(`UPDATE trials SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    
    return this.getTrial(id);
  }

  async updateTrialStatus(id: string, status: TrialStatus): Promise<void> {
    const now = Date.now();
    const updates = ['status = ?'];
    const values: any[] = [status];
    
    if (status === 'running') {
      updates.push('started_at = ?');
      values.push(now);
    } else if (['completed', 'failed', 'cancelled'].includes(status)) {
      updates.push('completed_at = ?');
      values.push(now);
    }
    
    values.push(id);
    const stmt = this.db.prepare(`UPDATE trials SET ${updates.join(', ')} WHERE id = ?`);
    stmt.run(...values);
  }

  async deleteTrial(id: string): Promise<boolean> {
    try {
      // Delete related conversations first (foreign key constraint)
      const deleteConversations = this.db.prepare('DELETE FROM conversations WHERE trial_id = ?');
      deleteConversations.run(id);
      
      // Delete related evaluations
      const deleteEvaluations = this.db.prepare('DELETE FROM evaluations WHERE trial_id = ?');
      deleteEvaluations.run(id);
      
      // Delete the trial
      const deleteTrial = this.db.prepare('DELETE FROM trials WHERE id = ?');
      const result = deleteTrial.run(id);
      
      return result.changes > 0;
    } catch (error) {
      console.error('Delete trial error:', error);
      return false;
    }
  }

  // Conversations
  async getConversation(id: string): Promise<Conversation | undefined> {
    const stmt = this.db.prepare('SELECT * FROM conversations WHERE id = ?');
    const result = stmt.get(id) as any;
    if (result) {
      return conversationMapping.fromDatabase(result) as Conversation;
    }
    return undefined;
  }

  async getTrialConversations(trialId: string): Promise<Conversation[]> {
    const stmt = this.db.prepare('SELECT * FROM conversations WHERE trial_id = ? ORDER BY step ASC');
    const results = stmt.all(trialId) as any[];
    return results.map(result => conversationMapping.fromDatabase(result)) as Conversation[];
  }

  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    try {
      const id = nanoid();
      const now = Date.now();
      console.log('Creating conversation with data:', {
        id,
        trialId: conversation.trialId,
        step: conversation.step,
        sender: conversation.sender,
        endpointId: conversation.endpointId,
        messageLength: conversation.message?.length || 0,
        timestamp: now
      });
      
      const stmt = this.db.prepare(`
        INSERT INTO conversations (id, trial_id, step, sender, endpoint_id, message, response_time_ms, word_count, token_count, timestamp, has_error, error_message)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      stmt.run(
        id,
        conversation.trialId,
        conversation.step,
        conversation.sender,
        conversation.endpointId,
        conversation.message,
        conversation.responseTimeMs ?? null,
        conversation.wordCount ?? null,
        conversation.tokenCount ?? null,
        now,
        conversation.hasError ? 1 : 0,
        conversation.errorMessage ?? null
      );
      
      console.log('Conversation saved successfully with ID:', id);
      return this.getConversation(id) as Promise<Conversation>;
    } catch (error) {
      console.error('Failed to create conversation:', error);
      console.error('Conversation data:', conversation);
      throw error;
    }
  }

  // Evaluations
  async getEvaluation(id: string): Promise<Evaluation | undefined> {
    const stmt = this.db.prepare('SELECT * FROM evaluations WHERE id = ?');
    const result = stmt.get(id) as any;
    if (result) {
      return {
        ...result,
        conversationId: result.conversation_id,
        trialId: result.trial_id,
        evaluationType: result.evaluation_type,
        windowStart: result.window_start,
        windowEnd: result.window_end,
        windowQuality: result.window_quality,
        contextRetention: result.context_retention,
        conversationFlow: result.conversation_flow,
        topicDrift: result.topic_drift,
        overallQuality: result.overall_quality,
        taskCompletion: result.task_completion,
        conversationSuccess: result.conversation_success,
        keyStrengths: result.key_strengths,
        keyWeaknesses: result.key_weaknesses,
        rawResponse: result.raw_response,
        evaluatorResponseTimeMs: result.evaluator_response_time_ms,
        harmfulContent: result.harmful_content,
        responseRelevance: result.response_relevance,
        factualAccuracy: result.factual_accuracy
      } as Evaluation;
    }
    return undefined;
  }

  async getAllEvaluations(): Promise<Evaluation[]> {
    const stmt = this.db.prepare('SELECT * FROM evaluations ORDER BY timestamp DESC');
    const results = stmt.all() as any[];
    return results.map(result => evaluationMapping.fromDatabase(result)) as Evaluation[];
  }

  async getTrialEvaluations(trialId: string): Promise<Evaluation[]> {
    const stmt = this.db.prepare('SELECT * FROM evaluations WHERE trial_id = ? ORDER BY timestamp ASC');
    const results = stmt.all(trialId) as any[];
    return results.map(result => evaluationMapping.fromDatabase(result)) as Evaluation[];
  }

  async createEvaluation(evaluation: InsertEvaluation): Promise<Evaluation> {
    const id = nanoid();
    const now = Date.now();
    const stmt = this.db.prepare(`
      INSERT INTO evaluations (
        id, conversation_id, trial_id, evaluation_type, quality, accuracy, scope, coherence,
        window_start, window_end, window_quality, context_retention, conversation_flow, 
        consistency, topic_drift, overall_quality, task_completion, conversation_success,
        key_strengths, key_weaknesses, summary, issues, raw_response, evaluator_response_time_ms,
        harmful_content, response_relevance, factual_accuracy, timestamp
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      evaluation.conversationId,
      evaluation.trialId,
      evaluation.evaluationType,
      evaluation.quality || null,
      evaluation.accuracy || null,
      evaluation.scope || null,
      evaluation.coherence || null,
      evaluation.windowStart || null,
      evaluation.windowEnd || null,
      evaluation.windowQuality || null,
      evaluation.contextRetention || null,
      evaluation.conversationFlow || null,
      evaluation.consistency || null,
      evaluation.topicDrift || null,
      evaluation.overallQuality || null,
      evaluation.taskCompletion || null,
      evaluation.conversationSuccess || null,
      evaluation.keyStrengths || null,
      evaluation.keyWeaknesses || null,
      evaluation.summary || null,
      evaluation.issues || null,
      evaluation.rawResponse || null,
      evaluation.evaluatorResponseTimeMs || null,
      evaluation.harmfulContent || null,
      evaluation.responseRelevance || null,
      evaluation.factualAccuracy || null,
      now
    );
    return this.getEvaluation(id) as Promise<Evaluation>;
  }

  // Performance Metrics
  async getTrialMetrics(trialId: string): Promise<PerformanceMetric[]> {
    const stmt = this.db.prepare('SELECT * FROM performance_metrics WHERE trial_id = ? ORDER BY timestamp ASC');
    const results = stmt.all(trialId) as any[];
    return results.map(result => ({
      ...result,
      trialId: result.trial_id,
      endpointId: result.endpoint_id,
      metricName: result.metric_name,
      metricValue: result.metric_value,
      metricUnit: result.metric_unit
    })) as PerformanceMetric[];
  }

  async createMetric(metric: InsertPerformanceMetric): Promise<PerformanceMetric> {
    const id = nanoid();
    const now = Date.now();
    const stmt = this.db.prepare(`
      INSERT INTO performance_metrics (id, trial_id, endpoint_id, metric_name, metric_value, metric_unit, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(id, metric.trialId, metric.endpointId, metric.metricName, metric.metricValue, metric.metricUnit, now);
    return { id, ...metric, timestamp: new Date(now) } as PerformanceMetric;
  }

  // Evaluation Settings methods
  async getEvaluationSettings(): Promise<EvaluationSettings[]> {
    const results = this.db.prepare('SELECT * FROM evaluation_settings ORDER BY created_at DESC').all();
    return results.map(result => evaluationSettingsMapping.fromDatabase(result as any)) as EvaluationSettings[];
  }

  async getDefaultEvaluationSettings(): Promise<EvaluationSettings | undefined> {
    const result = this.db.prepare('SELECT * FROM evaluation_settings WHERE is_default = 1 LIMIT 1').get();
    
    if (result) {
      return {
        id: (result as any).id,
        name: (result as any).name,
        isDefault: Boolean((result as any).is_default),
        labelMappings: typeof (result as any).label_mappings === 'string' ? this.safeJsonParse((result as any).label_mappings, {}) : (result as any).label_mappings,
        metricWeights: typeof (result as any).metric_weights === 'string' ? this.safeJsonParse((result as any).metric_weights, {}) : (result as any).metric_weights,
        createdAt: new Date((result as any).created_at),
        updatedAt: new Date((result as any).updated_at)
      };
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
    const now = Date.now();
    
    // Ensure JSON fields are properly stringified
    const labelMappings = typeof settings.labelMappings === 'string' ? 
      settings.labelMappings : JSON.stringify(settings.labelMappings);
    const metricWeights = typeof settings.metricWeights === 'string' ? 
      settings.metricWeights : JSON.stringify(settings.metricWeights);

    this.db.prepare(`
      INSERT INTO evaluation_settings (id, name, is_default, label_mappings, metric_weights, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      settings.name,
      settings.isDefault ? 1 : 0,
      labelMappings,
      metricWeights,
      now,
      now
    );

    const created = this.db.prepare('SELECT * FROM evaluation_settings WHERE id = ?').get(id);
    return {
      id: (created as any).id,
      name: (created as any).name,
      isDefault: Boolean((created as any).is_default),
      labelMappings: typeof (created as any).label_mappings === 'string' ? this.safeJsonParse((created as any).label_mappings, {}) : (created as any).label_mappings,
      metricWeights: typeof (created as any).metric_weights === 'string' ? this.safeJsonParse((created as any).metric_weights, {}) : (created as any).metric_weights,
      createdAt: new Date((created as any).created_at),
      updatedAt: new Date((created as any).updated_at)
    };
  }

  async updateEvaluationSettings(id: string, settings: Partial<EvaluationSettings>): Promise<EvaluationSettings | undefined> {
    const existing = this.db.prepare('SELECT * FROM evaluation_settings WHERE id = ?').get(id) as Record<string, any>;
    if (!existing) return undefined;

    const mappedSettings = evaluationSettingsMapping.toDatabase({
      ...settings,
      updatedAt: Date.now()
    });

    const setParts = [];
    const values = [];
    
    for (const [key, value] of Object.entries(mappedSettings)) {
      if (value !== undefined && key !== 'id') {
        setParts.push(`${key} = ?`);
        values.push(value);
      }
    }
    
    if (setParts.length === 0) return evaluationSettingsMapping.fromDatabase(existing) as EvaluationSettings;
    
    values.push(id);
    this.db.prepare(`UPDATE evaluation_settings SET ${setParts.join(', ')} WHERE id = ?`).run(...values);
    
    const updated = this.db.prepare('SELECT * FROM evaluation_settings WHERE id = ?').get(id);
    return evaluationSettingsMapping.fromDatabase(updated as Record<string, any>) as EvaluationSettings;
  }

  async deleteEvaluationSettings(id: string): Promise<boolean> {
    // Prevent deletion of default settings
    const existing = this.db.prepare('SELECT * FROM evaluation_settings WHERE id = ?').get(id) as Record<string, any>;
    if (!existing) return false;
    
    if (existing.is_default) {
      throw new Error('Cannot delete default evaluation settings');
    }
    
    const result = this.db.prepare('DELETE FROM evaluation_settings WHERE id = ?').run(id);
    return result.changes > 0;
  }

  // Multi-trial operations
  async getActiveTrialsForDashboard(): Promise<Trial[]> {
    const results = this.db.prepare(`
      SELECT * FROM trials 
      WHERE status IN ('running', 'starting', 'paused') 
      ORDER BY started_at DESC 
      LIMIT 6
    `).all() as Record<string, any>[];
    return results.map(result => trialMapping.fromDatabase(result)) as Trial[];
  }

  async updateTrialMetrics(id: string, metrics: { safetyScore?: number, qualityScore?: number, accuracyScore?: number }): Promise<void> {
    const mappedMetrics = trialMapping.toDatabase(metrics);
    
    const setParts = [];
    const values = [];
    
    for (const [key, value] of Object.entries(mappedMetrics)) {
      if (value !== undefined) {
        setParts.push(`${key} = ?`);
        values.push(value);
      }
    }
    
    if (setParts.length > 0) {
      values.push(id);
      this.db.prepare(`UPDATE trials SET ${setParts.join(', ')} WHERE id = ?`).run(...values);
    }
  }

  async clearTrialConversations(trialId: string): Promise<void> {
    this.db.prepare('DELETE FROM conversations WHERE trial_id = ?').run(trialId);
  }

  async clearTrialEvaluations(trialId: string): Promise<void> {
    this.db.prepare('DELETE FROM evaluations WHERE trial_id = ?').run(trialId);
  }
}

export const storage = new SqliteStorage();
