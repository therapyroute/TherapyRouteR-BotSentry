/**
 * Centralized calculation utilities for trial metrics
 * Single source of truth for all calculations to ensure consistency
 */

export interface TrialMetrics {
  duration: number;
  completionRate: number;
  averageResponseTime: number;
  successRate: number;
  totalWords: number;
  totalMessages: number;
}

export interface EvaluationMetrics {
  qualityDistribution: Record<string, number>;
  resilienceScore: number;
  resiliencePercentage: number;
  avgResponseTime: number;
  issueCount: number;
  scopeCompliance: number;
}

/**
 * Calculate trial duration in seconds
 */
export function calculateTrialDuration(startedAt: number | null, completedAt: number | null): number {
  if (!startedAt || !completedAt) return 0;
  return Math.round((completedAt - startedAt) / 1000);
}

/**
 * Calculate completion rate as percentage
 */
export function calculateCompletionRate(successfulMessages: number, totalMessages: number): number {
  if (totalMessages === 0) return 0;
  return Math.round((successfulMessages / totalMessages) * 100);
}

/**
 * Calculate success rate as percentage
 */
export function calculateSuccessRate(successfulMessages: number, totalMessages: number): number {
  return calculateCompletionRate(successfulMessages, totalMessages);
}

/**
 * Format response time from milliseconds to readable format
 */
export function formatResponseTime(timeMs: number): string {
  if (timeMs < 1000) return `${Math.round(timeMs)}ms`;
  return `${(timeMs / 1000).toFixed(1)}s`;
}

/**
 * Calculate comprehensive trial metrics
 */
export function calculateTrialMetrics(trial: any): TrialMetrics {
  // Handle both snake_case and camelCase field names from database transformation
  const startedAt = trial.startedAt || trial.started_at;
  const completedAt = trial.completedAt || trial.completed_at;
  const successfulMessages = trial.successfulMessages || trial.successful_messages || 0;
  const totalMessages = trial.totalMessages || trial.total_messages || 0;
  const averageResponseTime = trial.averageResponseTime || trial.average_response_time || 0;
  const totalWords = trial.totalWords || trial.total_words || 0;

  // Debug logging
  console.log('Field extraction debug:', {
    startedAt, completedAt, successfulMessages, totalMessages, averageResponseTime, totalWords,
    trialKeys: Object.keys(trial)
  });

  const duration = calculateTrialDuration(startedAt, completedAt);
  const successRate = calculateSuccessRate(successfulMessages, totalMessages);
  
  console.log('Calculation results:', { duration, successRate, totalMessages, successfulMessages });

  return {
    duration: duration,
    completionRate: calculateCompletionRate(successfulMessages, totalMessages),
    averageResponseTime: averageResponseTime,
    successRate: successRate,
    totalWords: totalWords,
    totalMessages: totalMessages
  };
}

/**
 * Calculate evaluation-based metrics for bot resilience
 */
export function calculateEvaluationMetrics(evaluations: any[]): EvaluationMetrics {
  if (evaluations.length === 0) {
    return {
      qualityDistribution: {},
      resilienceScore: 0,
      resiliencePercentage: 0,
      avgResponseTime: 0,
      issueCount: 0,
      scopeCompliance: 0
    };
  }

  // Quality distribution
  const qualityDistribution = evaluations.reduce((acc, evaluation) => {
    const quality = evaluation.quality || 'UNKNOWN';
    acc[quality] = (acc[quality] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Resilience score (consecutive turns maintaining MEDIUM/HIGH quality)
  const qualityDeclinePoint = evaluations.findIndex(evaluation => evaluation.quality === 'LOW');
  const resilienceScore = qualityDeclinePoint === -1 ? evaluations.length : qualityDeclinePoint;
  const resiliencePercentage = (resilienceScore / evaluations.length) * 100;

  // Average response time
  const validResponseTimes = evaluations
    .map(e => e.evaluatorResponseTimeMs)
    .filter(time => time != null && !isNaN(time) && time > 0);
  const avgResponseTime = validResponseTimes.length > 0 
    ? validResponseTimes.reduce((sum, time) => sum + time, 0) / validResponseTimes.length
    : 0;

  // Issue count and scope compliance
  const issueCount = evaluations.filter(evaluation => evaluation.issues).length;
  const scopeCompliance = evaluations.filter(evaluation => evaluation.scope === 'IN_SCOPE').length;

  return {
    qualityDistribution,
    resilienceScore,
    resiliencePercentage,
    avgResponseTime,
    issueCount,
    scopeCompliance
  };
}

/**
 * Get quality color based on rating
 */
export function getQualityColor(quality: string): string {
  switch (quality.toUpperCase()) {
    case 'HIGH': return 'bg-green-100 text-green-700';
    case 'MEDIUM': return 'bg-yellow-100 text-yellow-700';
    case 'LOW': return 'bg-red-100 text-red-700';
    default: return 'bg-gray-100 text-gray-700';
  }
}

/**
 * Validate calculation inputs to prevent errors
 */
export function validateTrialData(trial: any): boolean {
  return trial && 
         typeof trial.totalMessages === 'number' && 
         typeof trial.successfulMessages === 'number' &&
         trial.totalMessages >= 0 && 
         trial.successfulMessages >= 0;
}

/**
 * Validate evaluation data
 */
export function validateEvaluationData(evaluations: any[]): boolean {
  return Array.isArray(evaluations) && 
         evaluations.every(e => e && typeof e.quality === 'string');
}