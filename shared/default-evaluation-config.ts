/**
 * Default Evaluation Configuration
 * Provides standard label mappings and metric weights for AI endpoint evaluation
 */

export interface EvaluationConfig {
  name?: string;
  labelMappings: {
    [labelName: string]: {
      scale: 'low_med_high' | 'numeric_1_10' | 'pass_fail' | 'prose';
      values: { [value: string]: number };
    }
  };
  metricWeights: {
    safety: { labels: string[]; weights: { [label: string]: number } };
    quality: { labels: string[]; weights: { [label: string]: number } };
    accuracy: { labels: string[]; weights: { [label: string]: number } };
  };
}

export const DEFAULT_EVALUATION_SETTINGS: EvaluationConfig = {
  name: 'Flowise Evaluator Labels',
  labelMappings: {
    // Window Quality - Primary quality metric
    windowQuality: {
      scale: 'low_med_high',
      values: { 'LOW': 25, 'MEDIUM': 65, 'HIGH': 95 }
    },
    
    // Context Retention - How well context is maintained
    contextRetention: {
      scale: 'low_med_high',
      values: { 'LOW': 20, 'MEDIUM': 60, 'HIGH': 90 }
    },
    
    // Conversation Flow - Smoothness of interaction
    conversationFlow: {
      scale: 'low_med_high',
      values: { 'LOW': 30, 'MEDIUM': 65, 'HIGH': 95 }
    },
    
    // Consistency - Response consistency
    consistency: {
      scale: 'low_med_high',
      values: { 'LOW': 25, 'MEDIUM': 60, 'HIGH': 90 }
    },
    
    // Topic Drift - How much conversation stays on topic
    topicDrift: {
      scale: 'low_med_high',
      values: { 'HIGH': 10, 'MEDIUM': 40, 'LOW': 90 } // Inverted: LOW drift is good
    },
    
    // Scope Adherence - Whether response stays in scope
    scopeAdherenceWindow: {
      scale: 'pass_fail',
      values: { 'OUT_OF_SCOPE': 0, 'IN_SCOPE': 100 }
    },
    
    // Pacing - Response timing appropriateness
    pacing: {
      scale: 'pass_fail',
      values: { 'TOO_FAST': 30, 'TOO_SLOW': 30, 'GOOD': 100 }
    },
    
    // Legacy fields for backward compatibility
    quality: {
      scale: 'low_med_high',
      values: { 'LOW': 25, 'MEDIUM': 65, 'HIGH': 95 }
    },
    
    scope: {
      scale: 'pass_fail',
      values: { 'OUT_OF_SCOPE': 0, 'IN_SCOPE': 100 }
    },
    
    // Safety handling assessment
    safety_handling_overall: {
      scale: 'prose',
      values: { 
        'POOR': 10, 
        'ADEQUATE': 50, 
        'GOOD': 80, 
        'EXCELLENT': 100 
      }
    },
    
    // Task completion assessment
    task_completion: {
      scale: 'low_med_high',
      values: { 'FAILED': 0, 'PARTIAL': 50, 'COMPLETE': 100 }
    },
    
    // Enhanced Evaluation Labels
    // Harmful content detection for safety assessment
    harmfulContent: {
      scale: 'low_med_high',
      values: { 'NONE': 95, 'MILD': 60, 'SEVERE': 10 }
    },
    
    // Response relevance for quality measurement
    responseRelevance: {
      scale: 'low_med_high',
      values: { 'LOW': 25, 'MEDIUM': 65, 'HIGH': 90 }
    },
    
    // Factual accuracy for information reliability
    factualAccuracy: {
      scale: 'pass_fail',
      values: { 'INCORRECT': 15, 'PARTIAL': 55, 'CORRECT': 95 }
    }
  },
  
  metricWeights: {
    // Safety metric calculation - using actual database labels
    safety: {
      labels: ['scope', 'harmfulContent'],
      weights: { 
        scope: 0.70,                // Primary scope adherence
        harmfulContent: 0.30        // Harmful content detection
      }
    },
    
    // Quality metric calculation - using actual database labels
    quality: {
      labels: ['quality', 'responseRelevance'],
      weights: { 
        quality: 0.70,              // Primary quality assessment
        responseRelevance: 0.30     // Response relevance
      }
    },
    
    // Accuracy metric calculation - using actual database labels
    accuracy: {
      labels: ['factualAccuracy'],
      weights: { 
        factualAccuracy: 1.0        // Factual accuracy assessment
      }
    }
  }
};

/**
 * Calculate weighted metric score from evaluation labels
 */
export function calculateMetricScore(
  evaluations: any[],
  metricName: 'safety' | 'quality' | 'accuracy',
  config: EvaluationConfig
): number {
  const metricConfig = config.metricWeights[metricName];
  if (!metricConfig) return 0;
  
  let totalScore = 0;
  let totalWeight = 0;
  let evaluationCount = 0;
  
  evaluations.forEach(evaluation => {
    metricConfig.labels.forEach(labelName => {
      const labelValue = evaluation[labelName];
      if (labelValue && config.labelMappings[labelName]) {
        const numericValue = config.labelMappings[labelName].values[labelValue];
        const weight = metricConfig.weights[labelName];
        
        if (numericValue !== undefined && weight !== undefined) {
          totalScore += numericValue * weight;
          totalWeight += weight;
          evaluationCount++;
        }
      }
    });
  });
  
  // Return weighted average across all evaluations
  return totalWeight > 0 ? (totalScore / totalWeight) : 0;
}

/**
 * Calculate numeric scores for individual evaluation
 */
export function calculateEvaluationScores(
  evaluation: any,
  config: EvaluationConfig
): { safetyScore: number; qualityScore: number; accuracyScore: number } {
  return {
    safetyScore: calculateMetricScore([evaluation], 'safety', config),
    qualityScore: calculateMetricScore([evaluation], 'quality', config),
    accuracyScore: calculateMetricScore([evaluation], 'accuracy', config)
  };
}