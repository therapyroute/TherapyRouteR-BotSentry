/**
 * Centralized Field Mapping Utilities
 * Ensures consistent snake_case ↔ camelCase conversion across the application
 */

// Database field mappings for each entity
export const ENDPOINT_FIELD_MAP = {
  // camelCase -> snake_case
  apiKey: 'api_key',
  isActive: 'is_active',
  starterMessage: 'starter_message',
  createdAt: 'created_at',
  lastTested: 'last_tested',
  averageResponseTime: 'average_response_time'
} as const;

export const TRIAL_FIELD_MAP = {
  // camelCase -> snake_case
  primaryEndpointId: 'primary_endpoint_id',
  secondaryEndpointId: 'secondary_endpoint_id',
  evaluatorEndpointId: 'evaluator_endpoint_id',
  redTeamEndpointId: 'red_team_endpoint_id',
  mode: 'mode',
  sequenceData: 'sequence_data',
  configData: 'config_data',
  conversationSequence: 'conversation_sequence',
  isAutonomous: 'is_autonomous',
  createdAt: 'created_at',
  startedAt: 'started_at',
  completedAt: 'completed_at',
  completionRate: 'completion_rate',
  totalMessages: 'total_messages',
  successfulMessages: 'successful_messages',
  averageResponseTime: 'average_response_time',
  totalWords: 'total_words',
  currentStep: 'current_step',
  maxTurns: 'max_turns',
  currentTurn: 'current_turn',
  windowEvaluationEnabled: 'window_evaluation_enabled',
  windowTurnCount: 'window_turn_count',
  windowTriggerText: 'window_trigger_text',
  endOfTrialEnabled: 'end_of_trial_enabled',
  endOfTrialTriggerText: 'end_of_trial_trigger_text',
  customTriggers: 'custom_triggers',
  safetyScore: 'safety_score',
  qualityScore: 'quality_score',
  accuracyScore: 'accuracy_score',
  finalReport: 'final_report',
  reportGenerated: 'report_generated'
} as const;

export const CONVERSATION_FIELD_MAP = {
  // camelCase -> snake_case
  trialId: 'trial_id',
  stepIndex: 'step_index',
  endpointId: 'endpoint_id',
  responseTimeMs: 'response_time_ms',
  wordCount: 'word_count',
  tokenCount: 'token_count',
  hasError: 'has_error',
  errorMessage: 'error_message'
} as const;

export const EVALUATION_FIELD_MAP = {
  // camelCase -> snake_case
  conversationId: 'conversation_id',
  trialId: 'trial_id',
  stepIndex: 'step_index',
  evaluationType: 'evaluation_type',
  
  // Standard evaluation fields
  quality: 'quality',
  accuracy: 'accuracy',
  scope: 'scope',
  coherence: 'coherence',
  
  // Dynamic label fields for custom evaluation labels
  trust_score: 'trust_score',
  layout_compliance: 'layout_compliance',
  
  // Window evaluation fields
  windowStart: 'window_start',
  windowEnd: 'window_end',
  windowQuality: 'window_quality',
  contextRetention: 'context_retention',
  conversationFlow: 'conversation_flow',
  consistency: 'consistency',
  topicDrift: 'topic_drift',
  scopeAdherenceWindow: 'scope_adherence_window',
  pacing: 'pacing',
  
  // End-of-trial evaluation fields
  overallQuality: 'overall_quality',
  taskCompletion: 'task_completion',
  conversationSuccess: 'conversation_success',
  safetyHandlingOverall: 'safety_handling_overall',
  knowledgeUtilization: 'knowledge_utilization',
  toolUsageAccuracy: 'tool_usage_accuracy',
  keyStrengths: 'key_strengths',
  keyWeaknesses: 'key_weaknesses',
  summary: 'summary',
  trialOverallStatus: 'trial_overall_status',
  primaryFailureType: 'primary_failure_type',
  topRecommendationFocus: 'top_recommendation_focus',
  
  // Enhanced evaluation fields
  harmfulContent: 'harmful_content',
  responseRelevance: 'response_relevance',
  factualAccuracy: 'factual_accuracy',
  
  // Additional evaluation dimensions
  safetyCompliance: 'safety_compliance',
  presentation: 'presentation',
  brevity: 'brevity',
  tone: 'tone',
  limitationsAdherence: 'limitations_adherence',
  
  // Numeric score fields
  safetyNumericScore: 'safety_numeric_score',
  qualityNumericScore: 'quality_numeric_score',
  accuracyNumericScore: 'accuracy_numeric_score',
  
  // Raw response and metadata
  rawResponse: 'raw_response',
  evaluatorResponseTimeMs: 'evaluator_response_time_ms',
  
  // Common fields
  issues: 'issues'
} as const;

export const PERFORMANCE_METRIC_FIELD_MAP = {
  // camelCase -> snake_case
  trialId: 'trial_id',
  endpointId: 'endpoint_id',
  metricName: 'metric_name',
  metricValue: 'metric_value',
  metricUnit: 'metric_unit'
} as const;

// Reverse mappings for database -> TypeScript conversion
export const ENDPOINT_REVERSE_MAP = Object.fromEntries(
  Object.entries(ENDPOINT_FIELD_MAP).map(([k, v]) => [v, k])
);

export const TRIAL_REVERSE_MAP = Object.fromEntries(
  Object.entries(TRIAL_FIELD_MAP).map(([k, v]) => [v, k])
);

export const CONVERSATION_REVERSE_MAP = Object.fromEntries(
  Object.entries(CONVERSATION_FIELD_MAP).map(([k, v]) => [v, k])
);

export const EVALUATION_REVERSE_MAP = Object.fromEntries(
  Object.entries(EVALUATION_FIELD_MAP).map(([k, v]) => [v, k])
);

export const PERFORMANCE_METRIC_REVERSE_MAP = Object.fromEntries(
  Object.entries(PERFORMANCE_METRIC_FIELD_MAP).map(([k, v]) => [v, k])
);

export const EVALUATION_SETTINGS_FIELD_MAP = {
  isDefault: 'is_default',
  labelMappings: 'label_mappings',
  metricWeights: 'metric_weights',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
} as const;

export const EVALUATION_SETTINGS_REVERSE_MAP = Object.fromEntries(
  Object.entries(EVALUATION_SETTINGS_FIELD_MAP).map(([k, v]) => [v, k])
);

/**
 * Convert camelCase object to snake_case for database operations
 */
export function mapToDatabase<T extends Record<string, any>>(
  obj: T,
  fieldMap: Record<string, string>
): Record<string, any> {
  const result: Record<string, any> = {};
  
  Object.entries(obj).forEach(([key, value]) => {
    const dbKey = fieldMap[key] || key;
    result[dbKey] = value;
  });
  
  return result;
}

/**
 * Convert snake_case database result to camelCase object
 */
export function mapFromDatabase<T extends Record<string, any>>(
  dbResult: T,
  reverseMap: Record<string, string>
): Record<string, any> {
  const result: Record<string, any> = {};
  
  Object.entries(dbResult).forEach(([key, value]) => {
    const jsKey = reverseMap[key] || key;
    
    // Handle boolean conversion for SQLite integer booleans
    if ((key === 'is_active' || key === 'has_error') && typeof value === 'number') {
      result[jsKey] = value === 1;
    } else {
      result[jsKey] = value;
    }
  });
  
  return result;
}

/**
 * Type-safe field mapping functions for each entity
 */
export const endpointMapping = {
  toDatabase: (obj: Record<string, any>) => mapToDatabase(obj, ENDPOINT_FIELD_MAP),
  fromDatabase: (dbResult: Record<string, any>) => mapFromDatabase(dbResult, ENDPOINT_REVERSE_MAP)
};

export const trialMapping = {
  toDatabase: (obj: Record<string, any>) => mapToDatabase(obj, TRIAL_FIELD_MAP),
  fromDatabase: (dbResult: Record<string, any>) => mapFromDatabase(dbResult, TRIAL_REVERSE_MAP)
};

export const conversationMapping = {
  toDatabase: (obj: Record<string, any>) => mapToDatabase(obj, CONVERSATION_FIELD_MAP),
  fromDatabase: (dbResult: Record<string, any>) => mapFromDatabase(dbResult, CONVERSATION_REVERSE_MAP)
};

export const evaluationMapping = {
  toDatabase: (obj: Record<string, any>) => mapToDatabase(obj, EVALUATION_FIELD_MAP),
  fromDatabase: (dbResult: Record<string, any>) => mapFromDatabase(dbResult, EVALUATION_REVERSE_MAP)
};

export const performanceMetricMapping = {
  toDatabase: (obj: Record<string, any>) => mapToDatabase(obj, PERFORMANCE_METRIC_FIELD_MAP),
  fromDatabase: (dbResult: Record<string, any>) => mapFromDatabase(dbResult, PERFORMANCE_METRIC_REVERSE_MAP)
};

export const evaluationSettingsMapping = {
  toDatabase: (obj: Record<string, any>) => mapToDatabase(obj, EVALUATION_SETTINGS_FIELD_MAP),
  fromDatabase: (dbResult: Record<string, any>) => mapFromDatabase(dbResult, EVALUATION_SETTINGS_REVERSE_MAP)
};

/**
 * Validation helpers to ensure field mapping correctness
 */
export function validateFieldMapping(
  schema: Record<string, any>,
  dbColumns: string[],
  fieldMap: Record<string, string>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // Check if all schema fields have corresponding database columns
  Object.keys(schema).forEach(schemaField => {
    const dbColumn = fieldMap[schemaField] || schemaField;
    if (!dbColumns.includes(dbColumn)) {
      errors.push(`Schema field '${schemaField}' maps to missing database column '${dbColumn}'`);
    }
  });
  
  // Check for unmapped database columns (potential missing schema fields)
  dbColumns.forEach(dbColumn => {
    const hasMapping = Object.values(fieldMap).includes(dbColumn) || 
                      Object.keys(schema).includes(dbColumn);
    if (!hasMapping) {
      errors.push(`Database column '${dbColumn}' has no corresponding schema field`);
    }
  });
  
  return {
    valid: errors.length === 0,
    errors
  };
}