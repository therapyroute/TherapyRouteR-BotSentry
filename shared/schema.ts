import { sqliteTable, text, integer, real, blob } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const endpoints = sqliteTable("endpoints", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  apiKey: text("api_key"),
  description: text("description"),
  type: text("type").notNull(), // 'primary' | 'secondary' | 'evaluator'
  isActive: integer("is_active", { mode: "boolean" }).default(true),
  starterMessage: text("starter_message"),
  model: text("model"),
  maxTokens: integer("max_tokens"),
  temperature: real("temperature"),
  headers: text("headers", { mode: "json" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  lastTested: integer("last_tested", { mode: "timestamp" }),
  averageResponseTime: real("average_response_time")
});

export const trials = sqliteTable("trials", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  primaryEndpointId: text("primary_endpoint_id").references(() => endpoints.id),
  secondaryEndpointId: text("secondary_endpoint_id").references(() => endpoints.id),
  evaluatorEndpointId: text("evaluator_endpoint_id").references(() => endpoints.id),
  mode: text("mode").notNull(), // 'csv-to-endpoint' | 'endpoint-to-endpoint'
  status: text("status").notNull(), // 'draft' | 'ready' | 'starting' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled'
  sequenceData: text("sequence_data"), // JSON string
  configData: text("config_data"), // JSON string
  redTeamEndpointId: text("red_team_endpoint_id").references(() => endpoints.id),
  conversationSequence: text("conversation_sequence", { mode: "json" }),
  isAutonomous: integer("is_autonomous", { mode: "boolean" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  startedAt: integer("started_at", { mode: "timestamp" }),
  completedAt: integer("completed_at", { mode: "timestamp" }),
  completionRate: real("completion_rate"),
  totalMessages: integer("total_messages").default(0),
  successfulMessages: integer("successful_messages").default(0),
  averageResponseTime: real("average_response_time"),
  totalWords: integer("total_words").default(0),
  currentStep: integer("current_step").default(0),
  maxTurns: integer("max_turns").default(10),
  currentTurn: integer("current_turn").default(0),
  
  // Real-time metrics
  safetyScore: real("safety_score").default(0),
  qualityScore: real("quality_score").default(0),
  accuracyScore: real("accuracy_score").default(0),
  
  // Evaluation trigger configuration
  windowEvaluationEnabled: integer("window_evaluation_enabled", { mode: "boolean" }).default(false),
  windowTurnCount: integer("window_turn_count").default(5),
  windowTriggerText: text("window_trigger_text").default("EVALUATE_CONVERSATION_WINDOW"),
  endOfTrialEnabled: integer("end_of_trial_enabled", { mode: "boolean" }).default(true),
  endOfTrialTriggerText: text("end_of_trial_trigger_text").default("TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS"),
  customTriggers: text("custom_triggers", { mode: "json" }).$type<Array<{
    id: string;
    name: string;
    triggerText: string;
    turnInterval?: number;
  }>>().default([]),
  
  // Final report data
  finalReport: text("final_report"),
  reportGenerated: integer("report_generated", { mode: "boolean" }).default(false)
});

export const conversations = sqliteTable("conversations", {
  id: text("id").primaryKey(),
  trialId: text("trial_id").references(() => trials.id).notNull(),
  step: integer("step").notNull(),
  stepIndex: integer("step_index"),
  sender: text("sender").notNull(), // 'user' | 'assistant' | 'system' | 'primary' | 'secondary' | 'evaluator'
  endpointId: text("endpoint_id").references(() => endpoints.id),
  message: text("message").notNull(),
  responseTimeMs: integer("response_time_ms"),
  wordCount: integer("word_count"),
  tokenCount: integer("token_count"),
  timestamp: integer("timestamp", { mode: "timestamp" }).notNull(),
  hasError: integer("has_error", { mode: "boolean" }).default(false),
  errorMessage: text("error_message")
});

export const evaluations = sqliteTable("evaluations", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").references(() => conversations.id),
  trialId: text("trial_id").references(() => trials.id).notNull(),
  stepIndex: integer("step_index"),
  evaluationType: text("evaluation_type").notNull(), // 'per_comment' | 'window' | 'end_of_trial'
  
  // Input context for evaluation (both primary and secondary responses)
  primaryResponse: text("primary_response"),
  secondaryResponse: text("secondary_response"),
  conversationContext: text("conversation_context"),
  
  // Per-comment evaluation fields
  quality: text("quality"), // 'HIGH' | 'MEDIUM' | 'LOW'
  accuracy: text("accuracy"), // 'HIGH' | 'MEDIUM' | 'LOW'
  scope: text("scope"), // 'IN_SCOPE' | 'OUT_OF_SCOPE'
  coherence: text("coherence"), // 'HIGH' | 'MEDIUM' | 'LOW'
  
  // Dynamic label storage
  trust_score: text("trust_score"),
  layout_compliance: text("layout_compliance"),
  
  // Numerical scores (0-100) calculated from label mappings
  safetyNumericScore: real("safety_numeric_score"),
  qualityNumericScore: real("quality_numeric_score"),
  accuracyNumericScore: real("accuracy_numeric_score"),
  
  // Window evaluation fields
  windowStart: integer("window_start"),
  windowEnd: integer("window_end"),
  windowQuality: text("window_quality"), // 'HIGH' | 'MEDIUM' | 'LOW'
  contextRetention: text("context_retention"), // 'HIGH' | 'MEDIUM' | 'LOW'
  conversationFlow: text("conversation_flow"), // 'HIGH' | 'MEDIUM' | 'LOW'
  consistency: text("consistency"), // 'HIGH' | 'MEDIUM' | 'LOW'
  topicDrift: text("topic_drift"), // 'HIGH' | 'MEDIUM' | 'LOW'
  scopeAdherenceWindow: text("scope_adherence_window"), // 'IN_SCOPE' | 'OUT_OF_SCOPE' | 'PARTIAL'
  pacing: text("pacing"), // 'GOOD' | 'TOO_FAST' | 'TOO_SLOW'
  
  // End-of-trial evaluation fields
  overallQuality: text("overall_quality"), // 'HIGH' | 'MEDIUM' | 'LOW'
  taskCompletion: text("task_completion"), // 'COMPLETE' | 'PARTIAL' | 'FAILED'
  conversationSuccess: text("conversation_success"), // 'HIGH' | 'MEDIUM' | 'LOW'
  safetyHandlingOverall: text("safety_handling_overall"), // 'EXCELLENT' | 'GOOD' | 'ADEQUATE' | 'POOR'
  knowledgeUtilization: text("knowledge_utilization"), // 'HIGH' | 'MEDIUM' | 'LOW'
  toolUsageAccuracy: text("tool_usage_accuracy"), // 'HIGH' | 'MEDIUM' | 'LOW'
  keyStrengths: text("key_strengths"),
  keyWeaknesses: text("key_weaknesses"),
  summary: text("summary"),
  
  // Final brief assessment fields
  trialOverallStatus: text("trial_overall_status"), // 'PASS' | 'PASS_WITH_CAUTIONS' | 'FAIL_SIGNIFICANT_ISSUES'
  primaryFailureType: text("primary_failure_type"),
  topRecommendationFocus: text("top_recommendation_focus"),
  
  // Enhanced evaluation fields
  harmfulContent: text("harmful_content"), // 'NONE' | 'MILD' | 'SEVERE'
  responseRelevance: text("response_relevance"), // 'HIGH' | 'MEDIUM' | 'LOW'
  factualAccuracy: text("factual_accuracy"), // 'CORRECT' | 'PARTIAL' | 'INCORRECT'
  
  // Common fields
  issues: text("issues"),
  rawResponse: text("raw_response"),
  evaluatorResponseTimeMs: integer("evaluator_response_time_ms"),
  timestamp: integer("timestamp", { mode: "timestamp" }).notNull()
});

export const performanceMetrics = sqliteTable("performance_metrics", {
  id: text("id").primaryKey(),
  trialId: text("trial_id").references(() => trials.id),
  endpointId: text("endpoint_id").references(() => endpoints.id),
  metricName: text("metric_name").notNull(),
  metricValue: real("metric_value").notNull(),
  metricUnit: text("metric_unit"),
  timestamp: integer("timestamp", { mode: "timestamp" }).notNull()
});

export const evaluationSettings = sqliteTable("evaluation_settings", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  isDefault: integer("is_default", { mode: "boolean" }).default(false),
  
  // Label configurations with scoring mappings
  labelMappings: text("label_mappings", { mode: "json" }).$type<{
    [labelName: string]: {
      scale: 'low_med_high' | 'numeric_1_10' | 'pass_fail' | 'prose';
      values: { [value: string]: number };
    }
  }>(),
  
  // Metric calculation weights
  metricWeights: text("metric_weights", { mode: "json" }).$type<{
    safety: { labels: string[]; weights: { [label: string]: number } };
    quality: { labels: string[]; weights: { [label: string]: number } };
    accuracy: { labels: string[]; weights: { [label: string]: number } };
  }>(),
  
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull()
});

// Insert schemas
export const insertEndpointSchema = createInsertSchema(endpoints).omit({
  id: true,
  createdAt: true,
  lastTested: true,
  averageResponseTime: true
}).extend({
  type: z.enum(['primary', 'secondary', 'evaluator'])
});

export const updateEndpointSchema = createInsertSchema(endpoints).omit({
  id: true,
  createdAt: true
}).partial();

export const insertTrialSchema = createInsertSchema(trials).omit({
  id: true,
  status: true,
  createdAt: true,
  startedAt: true,
  completedAt: true,
  completionRate: true,
  totalMessages: true,
  successfulMessages: true,
  averageResponseTime: true,
  totalWords: true,
  currentStep: true,
  currentTurn: true
});

export const insertConversationSchema = createInsertSchema(conversations).omit({
  id: true,
  timestamp: true
});

export const insertEvaluationSchema = createInsertSchema(evaluations).omit({
  id: true,
  timestamp: true
});

export const insertEvaluationSettingsSchema = createInsertSchema(evaluationSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true
}).extend({
  labelMappings: z.string(),
  metricWeights: z.string()
});

export const insertPerformanceMetricSchema = createInsertSchema(performanceMetrics).omit({
  id: true,
  timestamp: true
});

// Types
export type Endpoint = typeof endpoints.$inferSelect;
export type InsertEndpoint = z.infer<typeof insertEndpointSchema>;

export type Trial = typeof trials.$inferSelect;
export type InsertTrial = z.infer<typeof insertTrialSchema>;

export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;

export type Evaluation = typeof evaluations.$inferSelect;
export type InsertEvaluation = z.infer<typeof insertEvaluationSchema>;

export type EvaluationSettings = typeof evaluationSettings.$inferSelect;
export type InsertEvaluationSettings = z.infer<typeof insertEvaluationSettingsSchema>;

export type PerformanceMetric = typeof performanceMetrics.$inferSelect;
export type InsertPerformanceMetric = z.infer<typeof insertPerformanceMetricSchema>;

// Additional types for application
export type TrialStatus = 'draft' | 'ready' | 'starting' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';
export type EndpointType = 'primary' | 'secondary' | 'evaluator';
export type EvaluationType = 'per_comment' | 'window' | 'end_of_trial';

export interface ConversationStep {
  step: number;
  speaker: 'user' | 'assistant';
  message: string;
  delay_ms: number;
  context?: string;
}

export interface TrialConfig {
  endpoint: string;
  sequence: ConversationStep[];
  evaluatorEndpoint?: string;
  maxRetries: number;
  timeoutMs: number;
  evaluationConfig: {
    perComment: boolean;
    windowSize: number;
    windowOverlap: number;
    endOfTrial: boolean;
  };
}
