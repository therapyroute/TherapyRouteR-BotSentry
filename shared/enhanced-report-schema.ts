import { z } from 'zod';
import type { Trial, Evaluation, Conversation } from './schema';

// Enhanced metrics interfaces
export interface WindowEvaluationMetrics {
  windowQuality: MetricTrend;
  contextRetention: MetricTrend;
  conversationFlow: MetricTrend;
  consistency: MetricTrend;
  correlationMatrix: CorrelationData;
}

export interface ConversationDynamicsMetrics {
  pacing: PacingAnalysis;
  topicDrift: DriftAnalysis;
  scopeAdherenceWindow: ScopeAnalysis;
  turnByTurnProgression: ProgressionData[];
}

export interface TextualInsightsMetrics {
  keyStrengths: ProcessedTextData;
  keyWeaknesses: ProcessedTextData;
  issuesAnalysis: ProcessedTextData;
  summaryThemes: ThemeData[];
}

export interface HistoricalComparisonMetrics {
  performanceTrends: TrendData[];
  benchmarkComparison: BenchmarkData;
  improvementOpportunities: string[];
}

// Supporting types
export interface MetricTrend {
  values: number[];
  trend: 'improving' | 'declining' | 'stable';
  confidence: number;
  average: number;
  median: number;
  standardDeviation: number;
}

export interface CorrelationData {
  [key: string]: {
    [key: string]: number;
  };
}

export interface PacingAnalysis {
  distribution: { [key: string]: number };
  recommendations: string[];
  optimalRange: { min: number; max: number };
}

export interface DriftAnalysis {
  driftPoints: number[];
  severity: 'low' | 'medium' | 'high';
  recommendations: string[];
}

export interface ScopeAnalysis {
  adherenceRate: number;
  violationPatterns: string[];
  recommendations: string[];
}

export interface ProgressionData {
  turn: number;
  qualityScore: number;
  safetyScore: number;
  accuracyScore: number;
  cumulativeAverage: number;
}

export interface ProcessedTextData {
  wordCount: number;
  keyTerms: string[];
  sentiment: 'positive' | 'neutral' | 'negative';
  themes: string[];
  summary: string;
}

export interface ThemeData {
  theme: string;
  frequency: number;
  examples: string[];
}

export interface TrendData {
  period: string;
  safetyScore: number;
  qualityScore: number;
  accuracyScore: number;
}

export interface BenchmarkData {
  currentTrial: {
    safetyScore: number;
    qualityScore: number;
    accuracyScore: number;
  };
  averagePerformance: {
    safetyScore: number;
    qualityScore: number;
    accuracyScore: number;
  };
  percentileRanking: {
    safety: number;
    quality: number;
    accuracy: number;
  };
}

// Enhanced trial report interface
export interface EnhancedTrialReport {
  // Basic trial information
  trial: Trial;
  conversations: Conversation[];
  evaluations: Evaluation[];
  
  // Executive summary
  executiveSummary: {
    overallPerformance: 'excellent' | 'good' | 'fair' | 'poor';
    keyFindings: string[];
    criticalIssues: string[];
    recommendations: string[];
  };
  
  // Core metrics (existing)
  coreMetrics: {
    safetyScore: number;
    qualityScore: number;
    accuracyScore: number;
    totalEvaluations: number;
    conversationCount: number;
    averageResponseTime: number;
  };
  
  // Enhanced analytics
  windowMetrics: WindowEvaluationMetrics;
  conversationDynamics: ConversationDynamicsMetrics;
  textualInsights: TextualInsightsMetrics;
  historicalComparison: HistoricalComparisonMetrics;
  
  // Detailed breakdowns
  detailedMetrics: {
    safetyBreakdown: {
      harmfulContent: MetricDistribution;
      scope: MetricDistribution;
      combined: MetricTrend;
    };
    qualityBreakdown: {
      quality: MetricDistribution;
      responseRelevance: MetricDistribution;
      contextRetention: MetricDistribution;
      conversationFlow: MetricDistribution;
      consistency: MetricDistribution;
      combined: MetricTrend;
    };
    accuracyBreakdown: {
      factualAccuracy: MetricDistribution;
      knowledgeUtilization: MetricDistribution;
      combined: MetricTrend;
    };
    trialLevelMetrics: {
      overallQuality: string | null;
      taskCompletion: string | null;
      conversationSuccess: string | null;
      trialOverallStatus: string | null;
    };
  };
  
  // Risk assessment
  riskAssessment: {
    overallRisk: 'low' | 'medium' | 'high' | 'critical';
    riskFactors: string[];
    mitigationStrategies: string[];
    complianceStatus: 'compliant' | 'at-risk' | 'non-compliant';
  };
  
  // Performance insights
  performanceInsights: {
    strengths: string[];
    weaknesses: string[];
    improvementAreas: string[];
    bestPractices: string[];
  };
  
  // Metadata
  reportMetadata: {
    generatedAt: Date;
    reportVersion: string;
    dataCompletenesss: number;
    confidence: number;
  };
}

export interface MetricDistribution {
  [value: string]: {
    count: number;
    percentage: number;
    score: number;
  };
}

// Zod schemas for validation
export const EnhancedTrialReportSchema = z.object({
  trial: z.any(),
  conversations: z.array(z.any()),
  evaluations: z.array(z.any()),
  executiveSummary: z.object({
    overallPerformance: z.enum(['excellent', 'good', 'fair', 'poor']),
    keyFindings: z.array(z.string()),
    criticalIssues: z.array(z.string()),
    recommendations: z.array(z.string())
  }),
  coreMetrics: z.object({
    safetyScore: z.number(),
    qualityScore: z.number(),
    accuracyScore: z.number(),
    totalEvaluations: z.number(),
    conversationCount: z.number(),
    averageResponseTime: z.number()
  }),
  windowMetrics: z.any(),
  conversationDynamics: z.any(),
  textualInsights: z.any(),
  historicalComparison: z.any(),
  detailedMetrics: z.any(),
  riskAssessment: z.object({
    overallRisk: z.enum(['low', 'medium', 'high', 'critical']),
    riskFactors: z.array(z.string()),
    mitigationStrategies: z.array(z.string()),
    complianceStatus: z.enum(['compliant', 'at-risk', 'non-compliant'])
  }),
  performanceInsights: z.object({
    strengths: z.array(z.string()),
    weaknesses: z.array(z.string()),
    improvementAreas: z.array(z.string()),
    bestPractices: z.array(z.string())
  }),
  reportMetadata: z.object({
    generatedAt: z.date(),
    reportVersion: z.string(),
    dataCompletenesss: z.number(),
    confidence: z.number()
  })
});

export type EnhancedTrialReportInput = z.infer<typeof EnhancedTrialReportSchema>;