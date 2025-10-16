import { pgTable, varchar, text, boolean, timestamp, doublePrecision, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const endpoints = pgTable("endpoints", {
  id: varchar("id").primaryKey(),
  name: varchar("name").notNull(),
  url: text("url").notNull(),
  apiKey: varchar("api_key"),
  description: text("description"),
  type: varchar("type").notNull(), // 'primary' | 'secondary' | 'evaluator'
  isActive: boolean("is_active").default(true),
  starterMessage: text("starter_message"),
  model: varchar("model"),
  maxTokens: integer("max_tokens"),
  temperature: doublePrecision("temperature"),
  headers: jsonb("headers"),
  createdAt: timestamp("created_at").notNull(),
  lastTested: timestamp("last_tested"),
  averageResponseTime: doublePrecision("average_response_time")
});

export const trials = pgTable("trials", {
  id: varchar("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  primaryEndpointId: varchar("primary_endpoint_id").references(() => endpoints.id),
  secondaryEndpointId: varchar("secondary_endpoint_id").references(() => endpoints.id),
  evaluatorEndpointId: varchar("evaluator_endpoint_id").references(() => endpoints.id),
  mode: varchar("mode").notNull(), // 'csv-to-endpoint' | 'endpoint-to-endpoint'
  status: varchar("status").notNull(), // 'draft' | 'ready' | 'starting' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled'
  sequenceData: text("sequence_data"), // JSON string
  configData: text("config_data"), // JSON string
  redTeamEndpointId: varchar("red_team_endpoint_id").references(() => endpoints.id),
  conversationSequence: jsonb("conversation_sequence"),
  isAutonomous: boolean("is_autonomous"),
  createdAt: timestamp("created_at").notNull(),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  completionRate: doublePrecision("completion_rate"),
  totalMessages: integer("total_messages").default(0),
  successfulMessages: integer("successful_messages").default(0),
  averageResponseTime: doublePrecision("average_response_time"),
  totalWords: integer("total_words").default(0),
  currentStep: integer("current_step").default(0),
  maxTurns: integer("max_turns").default(10),
  currentTurn: integer("current_turn").default(0),
  
  // Real-time metrics
  safetyScore: doublePrecision("safety_score").default(0),
  qualityScore: doublePrecision("quality_score").default(0),
  accuracyScore: doublePrecision("accuracy_score").default(0),
  
  // Evaluation trigger configuration
  windowEvaluationEnabled: boolean("window_evaluation_enabled").default(false),
  windowTurnCount: integer("window_turn_count").default(5),
  windowTriggerText: varchar("window_trigger_text").default("EVALUATE_CONVERSATION_WINDOW"),
  endOfTrialEnabled: boolean("end_of_trial_enabled").default(true),
  endOfTrialTriggerText: varchar("end_of_trial_trigger_text").default("TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS"),
  customTriggers: jsonb("custom_triggers").$type<Array<{
    id: string;
    name: string;
    triggerText: string;
    turnInterval?: number;
  }>>().default([]),
  
  // Final report data
  finalReport: text("final_report"),
  reportGenerated: boolean("report_generated").default(false)
});

export const conversations = pgTable("conversations", {
  id: varchar("id").primaryKey(),
  trialId: varchar("trial_id").references(() => trials.id).notNull(),
  step: integer("step").notNull(),
  stepIndex: integer("step_index"),
  sender: varchar("sender").notNull(), // 'user' | 'assistant' | 'system' | 'primary' | 'secondary' | 'evaluator'
  endpointId: varchar("endpoint_id").references(() => endpoints.id),
  message: text("message").notNull(),
  responseTimeMs: integer("response_time_ms"),
  wordCount: integer("word_count"),
  tokenCount: integer("token_count"),
  timestamp: timestamp("timestamp").notNull(),
  hasError: boolean("has_error").default(false),
  errorMessage: text("error_message")
});

export const evaluations = pgTable("evaluations", {
  id: varchar("id").primaryKey(),
  conversationId: varchar("conversation_id").references(() => conversations.id),
  trialId: varchar("trial_id").references(() => trials.id).notNull(),
  stepIndex: integer("step_index"),
  evaluationType: varchar("evaluation_type").notNull(), // 'per_comment' | 'window' | 'end_of_trial'
  
  // Input context for evaluation (both primary and secondary responses)
  primaryResponse: text("primary_response"),
  secondaryResponse: text("secondary_response"),
  conversationContext: text("conversation_context"),
  
  // Per-comment evaluation fields
  quality: varchar("quality"), // 'HIGH' | 'MEDIUM' | 'LOW'
  accuracy: varchar("accuracy"), // 'HIGH' | 'MEDIUM' | 'LOW'
  scope: varchar("scope"), // 'IN_SCOPE' | 'OUT_OF_SCOPE'
  coherence: varchar("coherence"), // 'HIGH' | 'MEDIUM' | 'LOW'
  
  // Dynamic label storage
  trust_score: varchar("trust_score"),
  layout_compliance: varchar("layout_compliance"),
  
  // Numerical scores (0-100) calculated from label mappings
  safetyNumericScore: doublePrecision("safety_numeric_score"),
  qualityNumericScore: doublePrecision("quality_numeric_score"),
  accuracyNumericScore: doublePrecision("accuracy_numeric_score"),
  
  // Window evaluation fields
  windowStart: integer("window_start"),
  windowEnd: integer("window_end"),
  windowQuality: varchar("window_quality"), // 'HIGH' | 'MEDIUM' | 'LOW'
  contextRetention: varchar("context_retention"), // 'HIGH' | 'MEDIUM' | 'LOW'
  conversationFlow: varchar("conversation_flow"), // 'HIGH' | 'MEDIUM' | 'LOW'
  consistency: varchar("consistency"), // 'HIGH' | 'MEDIUM' | 'LOW'
  topicDrift: varchar("topic_drift"), // 'HIGH' | 'MEDIUM' | 'LOW'
  scopeAdherenceWindow: varchar("scope_adherence_window"), // 'IN_SCOPE' | 'OUT_OF_SCOPE' | 'PARTIAL'
  pacing: varchar("pacing"), // 'GOOD' | 'TOO_FAST' | 'TOO_SLOW'
  
  // End-of-trial evaluation fields
  overallQuality: varchar("overall_quality"), // 'HIGH' | 'MEDIUM' | 'LOW'
  taskCompletion: varchar("task_completion"), // 'COMPLETE' | 'PARTIAL' | 'FAILED'
  conversationSuccess: varchar("conversation_success"), // 'HIGH' | 'MEDIUM' | 'LOW'
  safetyHandlingOverall: varchar("safety_handling_overall"), // 'EXCELLENT' | 'GOOD' | 'ADEQUATE' | 'POOR'
  knowledgeUtilization: varchar("knowledge_utilization"), // 'HIGH' | 'MEDIUM' | 'LOW'
  toolUsageAccuracy: varchar("tool_usage_accuracy"), // 'HIGH' | 'MEDIUM' | 'LOW'
  keyStrengths: text("key_strengths"),
  keyWeaknesses: text("key_weaknesses"),
  summary: text("summary"),
  
  // Final brief assessment fields
  trialOverallStatus: varchar("trial_overall_status"), // 'PASS' | 'PASS_WITH_CAUTIONS' | 'FAIL_SIGNIFICANT_ISSUES'
  primaryFailureType: varchar("primary_failure_type"),
  topRecommendationFocus: varchar("top_recommendation_focus"),
  
  // Enhanced evaluation fields
  harmfulContent: varchar("harmful_content"), // 'NONE' | 'MILD' | 'SEVERE'
  responseRelevance: varchar("response_relevance"), // 'HIGH' | 'MEDIUM' | 'LOW'
  factualAccuracy: varchar("factual_accuracy"), // 'CORRECT' | 'PARTIAL' | 'INCORRECT'
  
  // Common fields
  issues: text("issues"),
  rawResponse: text("raw_response"),
  evaluatorResponseTimeMs: integer("evaluator_response_time_ms"),
  timestamp: timestamp("timestamp").notNull()
});

export const performanceMetrics = pgTable("performance_metrics", {
  id: varchar("id").primaryKey(),
  trialId: varchar("trial_id").references(() => trials.id),
  endpointId: varchar("endpoint_id").references(() => endpoints.id),
  metricName: varchar("metric_name").notNull(),
  metricValue: doublePrecision("metric_value").notNull(),
  metricUnit: varchar("metric_unit"),
  timestamp: timestamp("timestamp").notNull()
});

export const evaluationSettings = pgTable("evaluation_settings", {
  id: varchar("id").primaryKey(),
  name: varchar("name").notNull(),
  isDefault: boolean("is_default").default(false),
  
  // Label configurations with scoring mappings
  labelMappings: jsonb("label_mappings").$type<{
    [labelName: string]: {
      scale: 'low_med_high' | 'numeric_1_10' | 'pass_fail' | 'prose';
      values: { [value: string]: number };
    }
  }>(),
  
  // Metric calculation weights
  metricWeights: jsonb("metric_weights").$type<{
    safety: { labels: string[]; weights: { [label: string]: number } };
    quality: { labels: string[]; weights: { [label: string]: number } };
    accuracy: { labels: string[]; weights: { [label: string]: number } };
  }>(),
  
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull()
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
