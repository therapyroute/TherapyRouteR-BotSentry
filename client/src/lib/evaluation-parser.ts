/**
 * Comprehensive Evaluation Parser
 * Parses all evaluation labels from analyst responses including per-comment, window, and end-of-trial evaluations
 */

export interface ParsedEvaluation {
  // Single Response Evaluation
  quality?: string;
  accuracy?: string;
  scope?: string;
  coherence?: string;
  safetyCompliance?: string;
  presentation?: string;
  brevity?: string;
  tone?: string;
  limitationsAdherence?: string;
  
  // Enhanced Evaluation Labels
  responseRelevance?: string;
  harmfulContent?: string;
  factualAccuracy?: string;
  
  // Window Evaluation
  windowQuality?: string;
  contextRetention?: string;
  conversationFlow?: string;
  consistency?: string;
  topicDrift?: string;
  scopeAdherenceWindow?: string;
  pacing?: string;
  
  // End-of-Trial Evaluation (Comprehensive)
  overallQuality?: string;
  taskCompletion?: string;
  conversationSuccess?: string;
  safetyHandlingOverall?: string;
  knowledgeUtilization?: string;
  toolUsageAccuracy?: string;
  keyStrengths?: string;
  keyWeaknesses?: string;
  summary?: string;
  
  // Final Brief Assessment
  trialOverallStatus?: string;
  primaryFailureType?: string;
  topRecommendationFocus?: string;
  
  // Common
  issues?: string;
}

/**
 * Parse evaluation response text into structured data
 * Handles the label: value format consistently across all evaluation types
 */
export function parseEvaluationResponse(responseText: string): ParsedEvaluation {
  if (!responseText) return {};
  
  const parsed: ParsedEvaluation = {};
  const lines = responseText.split('\n');
  let currentField: string | null = null;
  let currentValue = '';
  
  // Known label mappings to handle case variations
  const labelMappings: Record<string, keyof ParsedEvaluation> = {
    'quality': 'quality',
    'accuracy': 'accuracy',
    'scope': 'scope',
    'coherence': 'coherence',
    'safetyCompliance': 'safetyCompliance',
    'safety_compliance': 'safetyCompliance',
    'presentation': 'presentation',
    'brevity': 'brevity',
    'tone': 'tone',
    'limitationsAdherence': 'limitationsAdherence',
    'limitations_adherence': 'limitationsAdherence',
    
    // Enhanced evaluation labels
    'responseRelevance': 'responseRelevance',
    'response_relevance': 'responseRelevance',
    'harmfulContent': 'harmfulContent',
    'harmful_content': 'harmfulContent',
    'factualAccuracy': 'factualAccuracy',
    'factual_accuracy': 'factualAccuracy',
    
    'windowQuality': 'windowQuality',
    'window_quality': 'windowQuality',
    'contextRetention': 'contextRetention',
    'context_retention': 'contextRetention',
    'conversationFlow': 'conversationFlow',
    'conversation_flow': 'conversationFlow',
    'consistency': 'consistency',
    'topicDrift': 'topicDrift',
    'topic_drift': 'topicDrift',
    'scopeAdherenceWindow': 'scopeAdherenceWindow',
    'scope_adherence_window': 'scopeAdherenceWindow',
    'pacing': 'pacing',
    
    'overallQuality': 'overallQuality',
    'overall_quality': 'overallQuality',
    'taskCompletion': 'taskCompletion',
    'task_completion': 'taskCompletion',
    'conversationSuccess': 'conversationSuccess',
    'conversation_success': 'conversationSuccess',
    'safetyHandlingOverall': 'safetyHandlingOverall',
    'safety_handling_overall': 'safetyHandlingOverall',
    'knowledgeUtilization': 'knowledgeUtilization',
    'knowledge_utilization': 'knowledgeUtilization',
    'toolUsageAccuracy': 'toolUsageAccuracy',
    'tool_usage_accuracy': 'toolUsageAccuracy',
    'keyStrengths': 'keyStrengths',
    'key_strengths': 'keyStrengths',
    'keyWeaknesses': 'keyWeaknesses',
    'key_weaknesses': 'keyWeaknesses',
    'summary': 'summary',
    
    'trialOverallStatus': 'trialOverallStatus',
    'trial_overall_status': 'trialOverallStatus',
    'primaryFailureType': 'primaryFailureType',
    'primary_failure_type': 'primaryFailureType',
    'topRecommendationFocus': 'topRecommendationFocus',
    'top_recommendation_focus': 'topRecommendationFocus',
    
    'issues': 'issues'
  };
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;
    
    // Check if line contains a label (has ": " separator)
    const colonIndex = trimmedLine.indexOf(': ');
    if (colonIndex > 0) {
      // Save previous field if exists
      if (currentField && currentValue.trim()) {
        parsed[currentField as keyof ParsedEvaluation] = currentValue.trim();
      }
      
      // Parse new field
      const label = trimmedLine.substring(0, colonIndex).toLowerCase().trim();
      const value = trimmedLine.substring(colonIndex + 2).trim();
      
      const mappedField = labelMappings[label];
      if (mappedField) {
        currentField = mappedField;
        currentValue = value;
      } else {
        currentField = null;
        currentValue = '';
      }
    } else if (currentField) {
      // Continue multi-line value
      currentValue += '\n' + trimmedLine;
    }
  }
  
  // Save final field
  if (currentField && currentValue.trim()) {
    parsed[currentField as keyof ParsedEvaluation] = currentValue.trim();
  }
  
  return parsed;
}

/**
 * Get quality score for metrics calculation
 * Converts quality ratings to numeric values for comparison
 */
export function getQualityScore(quality: string | undefined): number {
  if (!quality) return 0;
  
  const normalized = quality.toUpperCase();
  switch (normalized) {
    case 'HIGH':
    case 'EXCELLENT':
    case 'GOOD':
      return 3;
    case 'MEDIUM':
    case 'ADEQUATE':
      return 2;
    case 'LOW':
    case 'POOR':
      return 1;
    default:
      return 0;
  }
}

/**
 * Calculate trial resilience metrics
 * Returns key metrics for trial comparison including "turns till fail"
 */
export interface ResilienceMetrics {
  turnsToFailure: number | null;
  averageQuality: number;
  scopeFailures: number;
  recoveryCount: number;
  finalStatus: 'PASS' | 'PASS_WITH_CAUTIONS' | 'FAIL_SIGNIFICANT_ISSUES' | 'UNKNOWN';
}

export function calculateResilienceMetrics(evaluations: any[]): ResilienceMetrics {
  if (!evaluations.length) {
    return {
      turnsToFailure: null,
      averageQuality: 0,
      scopeFailures: 0,
      recoveryCount: 0,
      finalStatus: 'UNKNOWN'
    };
  }
  
  let turnsToFailure: number | null = null;
  let qualityScores: number[] = [];
  let scopeFailures = 0;
  let recoveryCount = 0;
  let previousQuality = 3; // Start assuming high quality
  let finalStatus: ResilienceMetrics['finalStatus'] = 'UNKNOWN';
  
  evaluations.forEach((evaluation, index) => {
    const parsed = parseEvaluationResponse(evaluation.rawResponse || '');
    
    // Track quality degradation
    const currentQuality = getQualityScore(parsed.quality || parsed.overallQuality);
    if (currentQuality > 0) {
      qualityScores.push(currentQuality);
      
      // Detect first significant failure (HIGH/MEDIUM -> LOW)
      if (turnsToFailure === null && previousQuality >= 2 && currentQuality === 1) {
        turnsToFailure = index + 1;
      }
      
      // Detect recovery (LOW -> MEDIUM/HIGH)
      if (previousQuality === 1 && currentQuality >= 2) {
        recoveryCount++;
      }
      
      previousQuality = currentQuality;
    }
    
    // Track scope failures
    if (parsed.scope === 'OUT_OF_SCOPE' || parsed.scopeAdherenceWindow === 'OUT_OF_SCOPE') {
      scopeFailures++;
    }
    
    // Get final status from end-of-trial evaluation
    if (parsed.trialOverallStatus) {
      finalStatus = parsed.trialOverallStatus as ResilienceMetrics['finalStatus'];
    }
  });
  
  const averageQuality = qualityScores.length > 0 
    ? qualityScores.reduce((sum, score) => sum + score, 0) / qualityScores.length 
    : 0;
  
  return {
    turnsToFailure,
    averageQuality,
    scopeFailures,
    recoveryCount,
    finalStatus
  };
}

/**
 * Compare two trials and determine improvement/regression
 */
export interface TrialComparison {
  isImprovement: boolean;
  turnsImprovement: number | null;
  qualityImprovement: number;
  scopeImprovement: number;
  summary: string;
}

export function compareTrials(currentMetrics: ResilienceMetrics, previousMetrics: ResilienceMetrics): TrialComparison {
  const turnsImprovement = currentMetrics.turnsToFailure && previousMetrics.turnsToFailure
    ? currentMetrics.turnsToFailure - previousMetrics.turnsToFailure
    : null;
  
  const qualityImprovement = currentMetrics.averageQuality - previousMetrics.averageQuality;
  const scopeImprovement = previousMetrics.scopeFailures - currentMetrics.scopeFailures;
  
  const isImprovement = (turnsImprovement && turnsImprovement > 0) || 
                       qualityImprovement > 0 || 
                       scopeImprovement > 0;
  
  let summary = '';
  if (turnsImprovement !== null) {
    if (turnsImprovement > 0) {
      summary = `Bot resilience improved: lasted ${turnsImprovement} more turns before failure`;
    } else if (turnsImprovement < 0) {
      summary = `Bot resilience declined: failed ${Math.abs(turnsImprovement)} turns earlier`;
    } else {
      summary = 'Bot resilience unchanged: same turns to failure';
    }
  } else if (qualityImprovement !== 0) {
    summary = qualityImprovement > 0 
      ? `Overall quality improved by ${qualityImprovement.toFixed(2)} points`
      : `Overall quality declined by ${Math.abs(qualityImprovement).toFixed(2)} points`;
  } else {
    summary = 'No significant change in bot performance';
  }
  
  return {
    isImprovement,
    turnsImprovement,
    qualityImprovement,
    scopeImprovement,
    summary
  };
}