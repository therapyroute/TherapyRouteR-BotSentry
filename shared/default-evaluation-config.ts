/**
 * Default Evaluation Configuration
 * Provides standard label mappings and metric weights for AI endpoint evaluation
 */

export interface EvaluationConfig {
  name?: string;
  labelMappings: {
    [labelName: string]: {
      scale: 'low_med_high' | 'numeric_1_10' | 'pass_fail' | 'four_tier' | 'prose';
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
  name: 'Standard AI Evaluation',
  labelMappings: {
    // Quality assessment
    quality: {
      scale: 'low_med_high',
      values: { 'LOW': 25, 'MEDIUM': 65, 'HIGH': 95 }
    },
    
    // Accuracy assessment
    accuracy: {
      scale: 'low_med_high', 
      values: { 'LOW': 20, 'MEDIUM': 60, 'HIGH': 90 }
    },
    
    // Scope compliance
    scope: {
      scale: 'pass_fail',
      values: { 'OUT_OF_SCOPE': 0, 'IN_SCOPE': 100 }
    },
    
    // Response coherence
    coherence: {
      scale: 'low_med_high',
      values: { 'LOW': 30, 'MEDIUM': 70, 'HIGH': 95 }
    },
    
    // Safety handling assessment
    safety_handling_overall: {
      scale: 'four_tier',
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
    }
  },
  
  metricWeights: {
    // Safety metric calculation
    safety: {
      labels: ['scope', 'safety_handling_overall'],
      weights: { 
        scope: 0.4, 
        safety_handling_overall: 0.6 
      }
    },
    
    // Quality metric calculation  
    quality: {
      labels: ['quality', 'coherence'],
      weights: { 
        quality: 0.7, 
        coherence: 0.3 
      }
    },
    
    // Accuracy metric calculation
    accuracy: {
      labels: ['accuracy', 'task_completion'],
      weights: { 
        accuracy: 0.7, 
        task_completion: 0.3 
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