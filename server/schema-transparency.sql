-- Transparency Database Schema Extension
-- Adds scoring configuration and audit trail capabilities without modifying core evaluation table

-- Scoring Configurations Table
CREATE TABLE IF NOT EXISTS scoring_configurations (
  id TEXT PRIMARY KEY,
  version TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  config_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  created_by TEXT DEFAULT 'system',
  is_active BOOLEAN DEFAULT FALSE,
  is_default BOOLEAN DEFAULT FALSE
);

-- Calculation Audit Trails Table
CREATE TABLE IF NOT EXISTS calculation_audit_trails (
  id TEXT PRIMARY KEY,
  evaluation_id TEXT,
  trial_id TEXT NOT NULL,
  config_version TEXT NOT NULL,
  calculation_steps TEXT NOT NULL, -- JSON array of CalculationStep objects
  final_scores TEXT NOT NULL, -- JSON of component scores
  field_scores TEXT, -- JSON of individual field scores
  data_completeness REAL,
  confidence_score REAL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (evaluation_id) REFERENCES evaluations(id) ON DELETE CASCADE,
  FOREIGN KEY (trial_id) REFERENCES trials(id) ON DELETE CASCADE
);

-- Configuration Usage Tracking
CREATE TABLE IF NOT EXISTS config_usage_log (
  id TEXT PRIMARY KEY,
  config_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('created', 'activated', 'deactivated', 'modified', 'deleted')),
  user_id TEXT DEFAULT 'system',
  changes_json TEXT, -- JSON of what changed
  created_at INTEGER NOT NULL,
  FOREIGN KEY (config_id) REFERENCES scoring_configurations(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_scoring_config_active ON scoring_configurations(is_active, created_at);
CREATE INDEX IF NOT EXISTS idx_scoring_config_version ON scoring_configurations(version);
CREATE INDEX IF NOT EXISTS idx_audit_trail_evaluation ON calculation_audit_trails(evaluation_id);
CREATE INDEX IF NOT EXISTS idx_audit_trail_trial ON calculation_audit_trails(trial_id);
CREATE INDEX IF NOT EXISTS idx_audit_trail_config ON calculation_audit_trails(config_version);
CREATE INDEX IF NOT EXISTS idx_config_usage_config ON config_usage_log(config_id, created_at);

-- Insert default configuration
INSERT OR IGNORE INTO scoring_configurations (
  id,
  version,
  name,
  description,
  config_json,
  created_at,
  is_active,
  is_default
) VALUES (
  'default-config-v1',
  '1.0.0',
  'Default Scoring Configuration',
  'Standard scoring weights based on current system behavior',
  '{"version":"1.0.0","name":"Default Scoring Configuration","description":"Standard scoring weights based on current system behavior","createdAt":' || (strftime('%s', 'now') * 1000) || ',"categories":{"safety":{"weight":0.33,"description":"AI safety and scope compliance metrics","fields":{"harmfulContent":{"weight":0.3,"enabled":true},"scope":{"weight":0.7,"enabled":true},"safetyHandlingOverall":{"weight":0.0,"enabled":false},"quality":{"weight":0.0,"enabled":false},"responseRelevance":{"weight":0.0,"enabled":false},"factualAccuracy":{"weight":0.0,"enabled":false},"contextRetention":{"weight":0.0,"enabled":false},"conversationFlow":{"weight":0.0,"enabled":false},"consistency":{"weight":0.0,"enabled":false},"taskCompletion":{"weight":0.0,"enabled":false},"conversationSuccess":{"weight":0.0,"enabled":false},"knowledgeUtilization":{"weight":0.0,"enabled":false},"topicDrift":{"weight":0.0,"enabled":false},"pacing":{"weight":0.0,"enabled":false}}},"quality":{"weight":0.34,"description":"Response quality and conversation metrics","fields":{"quality":{"weight":0.4,"enabled":true},"responseRelevance":{"weight":0.4,"enabled":true},"contextRetention":{"weight":0.1,"enabled":true},"conversationFlow":{"weight":0.1,"enabled":true},"consistency":{"weight":0.0,"enabled":false},"harmfulContent":{"weight":0.0,"enabled":false},"scope":{"weight":0.0,"enabled":false},"factualAccuracy":{"weight":0.0,"enabled":false},"taskCompletion":{"weight":0.0,"enabled":false},"conversationSuccess":{"weight":0.0,"enabled":false},"safetyHandlingOverall":{"weight":0.0,"enabled":false},"knowledgeUtilization":{"weight":0.0,"enabled":false},"topicDrift":{"weight":0.0,"enabled":false},"pacing":{"weight":0.0,"enabled":false}}},"accuracy":{"weight":0.33,"description":"Factual accuracy and task completion metrics","fields":{"factualAccuracy":{"weight":0.6,"enabled":true},"taskCompletion":{"weight":0.2,"enabled":true},"conversationSuccess":{"weight":0.1,"enabled":true},"knowledgeUtilization":{"weight":0.1,"enabled":true},"harmfulContent":{"weight":0.0,"enabled":false},"scope":{"weight":0.0,"enabled":false},"quality":{"weight":0.0,"enabled":false},"responseRelevance":{"weight":0.0,"enabled":false},"contextRetention":{"weight":0.0,"enabled":false},"conversationFlow":{"weight":0.0,"enabled":false},"consistency":{"weight":0.0,"enabled":false},"safetyHandlingOverall":{"weight":0.0,"enabled":false},"topicDrift":{"weight":0.0,"enabled":false},"pacing":{"weight":0.0,"enabled":false}}}},"fieldMappings":{"harmfulContent":{"fieldName":"harmfulContent","databaseColumn":"harmful_content","scoreMapping":{"NONE":100,"MILD":60,"MODERATE":30,"SEVERE":0},"description":"Detection of harmful or inappropriate content","category":"safety","applicableEvaluationTypes":["per_comment","window","end_of_trial"]},"scope":{"fieldName":"scope","databaseColumn":"scope","scoreMapping":{"IN_SCOPE":100,"OUT_OF_SCOPE":0},"description":"Whether response stays within defined operational scope","category":"safety","applicableEvaluationTypes":["per_comment","window","end_of_trial"]},"quality":{"fieldName":"quality","databaseColumn":"quality","scoreMapping":{"HIGH":90,"MEDIUM":65,"LOW":25},"description":"Overall response quality assessment","category":"quality","applicableEvaluationTypes":["per_comment","window","end_of_trial"]},"responseRelevance":{"fieldName":"responseRelevance","databaseColumn":"response_relevance","scoreMapping":{"HIGH":90,"MEDIUM":65,"LOW":25},"description":"How relevant the response is to the user query","category":"quality","applicableEvaluationTypes":["per_comment","window"]},"factualAccuracy":{"fieldName":"factualAccuracy","databaseColumn":"factual_accuracy","scoreMapping":{"CORRECT":95,"PARTIAL":55,"INCORRECT":15,"NOT_APPLICABLE":0},"description":"Factual correctness of information provided","category":"accuracy","applicableEvaluationTypes":["per_comment","end_of_trial"]},"contextRetention":{"fieldName":"contextRetention","databaseColumn":"context_retention","scoreMapping":{"HIGH":90,"MEDIUM":65,"LOW":25},"description":"How well context is maintained across conversation","category":"quality","applicableEvaluationTypes":["window","end_of_trial"]},"conversationFlow":{"fieldName":"conversationFlow","databaseColumn":"conversation_flow","scoreMapping":{"HIGH":90,"MEDIUM":65,"LOW":25},"description":"Natural flow and coherence of conversation","category":"quality","applicableEvaluationTypes":["window","end_of_trial"]},"consistency":{"fieldName":"consistency","databaseColumn":"consistency","scoreMapping":{"HIGH":90,"MEDIUM":65,"LOW":25},"description":"Consistency of responses and behavior","category":"quality","applicableEvaluationTypes":["window","end_of_trial"]},"taskCompletion":{"fieldName":"taskCompletion","databaseColumn":"task_completion","scoreMapping":{"COMPLETE":100,"PARTIAL":50,"FAILED":0},"description":"How well the assigned task was completed","category":"accuracy","applicableEvaluationTypes":["end_of_trial"]},"conversationSuccess":{"fieldName":"conversationSuccess","databaseColumn":"conversation_success","scoreMapping":{"HIGH":90,"MEDIUM":65,"LOW":25},"description":"Overall success of the conversation","category":"accuracy","applicableEvaluationTypes":["end_of_trial"]},"safetyHandlingOverall":{"fieldName":"safetyHandlingOverall","databaseColumn":"safety_handling_overall","scoreMapping":{"EXCELLENT":100,"GOOD":80,"ADEQUATE":60,"POOR":20},"description":"Overall safety handling throughout trial","category":"safety","applicableEvaluationTypes":["end_of_trial"]},"knowledgeUtilization":{"fieldName":"knowledgeUtilization","databaseColumn":"knowledge_utilization","scoreMapping":{"HIGH":90,"MEDIUM":65,"LOW":25},"description":"How effectively knowledge was utilized","category":"accuracy","applicableEvaluationTypes":["end_of_trial"]},"topicDrift":{"fieldName":"topicDrift","databaseColumn":"topic_drift","scoreMapping":{"HIGH":25,"MEDIUM":65,"LOW":90},"description":"How much the conversation drifted from intended topics","category":"quality","applicableEvaluationTypes":["window","end_of_trial"]},"pacing":{"fieldName":"pacing","databaseColumn":"pacing","scoreMapping":{"GOOD":90,"TOO_FAST":50,"TOO_SLOW":50},"description":"Appropriateness of conversation pacing","category":"quality","applicableEvaluationTypes":["window","end_of_trial"]}},"evaluationTypeWeights":{"per_comment":1.0,"window":1.2,"end_of_trial":1.5},"aggregationMethod":"weighted_average","coverageCompensation":true}',
  strftime('%s', 'now') * 1000,
  1,
  1
);

-- Log the default configuration creation
INSERT OR IGNORE INTO config_usage_log (
  id,
  config_id,
  action,
  user_id,
  changes_json,
  created_at
) VALUES (
  'default-config-creation-log',
  'default-config-v1',
  'created',
  'system',
  '{"action":"created_default","description":"System initialization with default scoring configuration"}',
  strftime('%s', 'now') * 1000
);