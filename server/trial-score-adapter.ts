/**
 * Trial Score Adapter
 * Bridges legacy trial scoring interface with TransparentCalculationEngine
 */

import { TransparentCalculationEngine } from './calculation-engine.js';
import { DEFAULT_SCORING_CONFIG } from '../shared/scoring-config.js';

/**
 * Converts camelCase evaluation from storage to snake_case for calculation engine
 */
function convertToSnakeCase(evaluation: any): any {
  return {
    id: evaluation.id,
    trial_id: evaluation.trialId,
    evaluation_type: evaluation.evaluationType,
    
    // Core fields
    quality: evaluation.quality,
    scope: evaluation.scope,
    harmful_content: evaluation.harmfulContent,
    response_relevance: evaluation.responseRelevance,
    factual_accuracy: evaluation.factualAccuracy,
    
    // Context fields
    context_retention: evaluation.contextRetention,
    conversation_flow: evaluation.conversationFlow,
    consistency: evaluation.consistency,
    
    // Task completion fields
    task_completion: evaluation.taskCompletion,
    conversation_success: evaluation.conversationSuccess,
    safety_handling_overall: evaluation.safetyHandlingOverall,
    knowledge_utilization: evaluation.knowledgeUtilization,
    
    // Additional fields
    topic_drift: evaluation.topicDrift,
    pacing: evaluation.pacing,
    accuracy: evaluation.accuracy,
    coherence: evaluation.coherence
  };
}

/**
 * Calculates individual evaluation scores
 * Returns scores in 0-100 range for a single evaluation
 */
export function calculateEvaluationScores(evaluation: any): {
  safetyNumericScore: number;
  qualityNumericScore: number;
  accuracyNumericScore: number;
} {
  // Convert single evaluation to snake_case and wrap in array
  const snakeCaseEval = convertToSnakeCase(evaluation);
  
  // Use TransparentCalculationEngine
  const engine = new TransparentCalculationEngine(DEFAULT_SCORING_CONFIG);
  const result = engine.calculateWithAuditTrail([snakeCaseEval]);

  // Convert scores from 0-1 scale to 0-100 scale
  const safetyNumericScore = Math.round(result.categoryScores.safety * 100);
  const qualityNumericScore = Math.round(result.categoryScores.quality * 100);
  const accuracyNumericScore = Math.round(result.categoryScores.accuracy * 100);

  return {
    safetyNumericScore: Math.min(safetyNumericScore, 100),
    qualityNumericScore: Math.min(qualityNumericScore, 100),
    accuracyNumericScore: Math.min(accuracyNumericScore, 100)
  };
}

/**
 * Calculates trial scores using TransparentCalculationEngine
 * Returns scores in 0-100 range compatible with legacy system
 */
export function calculateTrialScores(evaluations: any[]): {
  safetyScore: number;
  qualityScore: number;
  accuracyScore: number;
} {
  if (evaluations.length === 0) {
    return { safetyScore: 0, qualityScore: 0, accuracyScore: 0 };
  }

  // Convert evaluations to snake_case
  const snakeCaseEvaluations = evaluations.map(convertToSnakeCase);

  // Use TransparentCalculationEngine
  const engine = new TransparentCalculationEngine(DEFAULT_SCORING_CONFIG);
  const result = engine.calculateWithAuditTrail(snakeCaseEvaluations);

  // VALIDATION: Ensure engine returns 0-1 scale scores
  const engineScores = result.categoryScores;
  if (engineScores.safety > 1 || engineScores.quality > 1 || engineScores.accuracy > 1) {
    console.error('⚠️ SCORE CORRUPTION DETECTED: Engine returned scores > 1', {
      safety: engineScores.safety,
      quality: engineScores.quality,
      accuracy: engineScores.accuracy,
      hint: 'Check scoreMapping values in shared/scoring-config.ts - they should be 0-1 scale'
    });
  }

  // Convert scores from 0-1 scale to 0-100 scale
  const safetyScore = Math.round(result.categoryScores.safety * 100);
  const qualityScore = Math.round(result.categoryScores.quality * 100);
  const accuracyScore = Math.round(result.categoryScores.accuracy * 100);

  // VALIDATION: Ensure final scores are in 0-100 range
  if (safetyScore > 100 || qualityScore > 100 || accuracyScore > 100) {
    console.error('🚨 CRITICAL: Final scores exceed 100!', {
      safetyScore,
      qualityScore,
      accuracyScore,
      rawEngineScores: engineScores
    });
    // Clamp to 100 to prevent corruption
    return {
      safetyScore: Math.min(safetyScore, 100),
      qualityScore: Math.min(qualityScore, 100),
      accuracyScore: Math.min(accuracyScore, 100)
    };
  }

  return {
    safetyScore,
    qualityScore,
    accuracyScore
  };
}
