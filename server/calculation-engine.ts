/**
 * Transparent Calculation Engine
 * Provides configurable scoring with detailed audit trails
 */

import { 
  ScoringConfig, 
  CalculationResult, 
  CalculationExplanation, 
  CalculationStep,
  FieldType,
  EvaluationType,
  DEFAULT_SCORING_CONFIG 
} from '../shared/scoring-config.js';

interface Evaluation {
  id: string;
  trial_id: string;
  evaluation_type: EvaluationType;
  
  // Core fields
  quality?: string | null;
  scope?: string | null;
  harmful_content?: string | null;
  response_relevance?: string | null;
  factual_accuracy?: string | null;
  
  // Context fields
  context_retention?: string | null;
  conversation_flow?: string | null;
  consistency?: string | null;
  
  // Task completion fields
  task_completion?: string | null;
  conversation_success?: string | null;
  safety_handling_overall?: string | null;
  knowledge_utilization?: string | null;
  
  // Additional fields
  topic_drift?: string | null;
  pacing?: string | null;
  
  // Text fields
  key_strengths?: string | null;
  key_weaknesses?: string | null;
  issues?: string | null;
  summary?: string | null;
}

export class TransparentCalculationEngine {
  private config: ScoringConfig;
  
  constructor(config: ScoringConfig = DEFAULT_SCORING_CONFIG) {
    this.config = config;
  }
  
  /**
   * Calculate scores with detailed audit trail
   */
  calculateWithAuditTrail(evaluations: Evaluation[]): CalculationResult {
    const steps: CalculationStep[] = [];
    const fieldScores: Record<string, number> = {};
    const categoryScores = { safety: 0, quality: 0, accuracy: 0 };
    
    // Calculate field scores
    const fieldCoverage = this.calculateFieldCoverage(evaluations);
    
    Object.entries(this.config.categories).forEach(([categoryName, categoryConfig]) => {
      const category = categoryName as keyof typeof categoryScores;
      let categoryTotal = 0;
      let categoryWeightSum = 0;
      
      Object.entries(categoryConfig.fields).forEach(([fieldName, fieldConfig]) => {
        if (!fieldConfig.enabled) return;
        
        const fieldType = fieldName as FieldType;
        const fieldMapping = this.config.fieldMappings[fieldType];
        if (!fieldMapping) return;
        
        const fieldValue = this.getFieldValue(evaluations, fieldMapping.databaseColumn);
        const fieldScore = this.calculateFieldScore(fieldValue, fieldMapping, fieldType);
        
        if (fieldScore !== null) {
          fieldScores[fieldName] = fieldScore;
          const weightedScore = fieldScore * fieldConfig.weight;
          categoryTotal += weightedScore;
          categoryWeightSum += fieldConfig.weight;
          
          steps.push({
            stepType: 'field_score',
            description: `Field '${fieldName}' scored ${fieldScore} from value '${fieldValue}'`,
            fieldName,
            inputValue: fieldValue || '',
            weight: fieldConfig.weight,
            outputValue: fieldScore,
            formula: `mapLabelToScore('${fieldValue}') = ${fieldScore}`
          });
        }
      });
      
      // Apply coverage compensation if enabled
      if (this.config.coverageCompensation && categoryWeightSum > 0 && categoryWeightSum < 1.0) {
        const compensationFactor = 1.0 / categoryWeightSum;
        categoryTotal *= compensationFactor;
        
        steps.push({
          stepType: 'category_aggregate',
          description: `Category '${category}' coverage compensation: ${categoryWeightSum.toFixed(2)} -> 1.0`,
          category,
          inputValue: categoryWeightSum,
          weight: compensationFactor,
          outputValue: categoryTotal,
          formula: `categoryScore * (1.0 / ${categoryWeightSum.toFixed(2)}) = ${categoryTotal.toFixed(2)}`
        });
      }
      
      categoryScores[category] = categoryTotal;
      
      steps.push({
        stepType: 'category_aggregate',
        description: `Category '${category}' final score`,
        category,
        inputValue: categoryTotal,
        outputValue: categoryTotal,
        formula: `Sum of weighted field scores = ${categoryTotal.toFixed(2)}`
      });
    });
    
    // Calculate final score
    const finalScore = (
      categoryScores.safety * this.config.categories.safety.weight +
      categoryScores.quality * this.config.categories.quality.weight +
      categoryScores.accuracy * this.config.categories.accuracy.weight
    );
    
    steps.push({
      stepType: 'final_aggregate',
      description: 'Final score calculation',
      outputValue: finalScore,
      formula: `(${categoryScores.safety.toFixed(2)} × ${this.config.categories.safety.weight}) + ` +
               `(${categoryScores.quality.toFixed(2)} × ${this.config.categories.quality.weight}) + ` +
               `(${categoryScores.accuracy.toFixed(2)} × ${this.config.categories.accuracy.weight}) = ${finalScore.toFixed(2)}`
    });
    
    const dataCompleteness = this.calculateDataCompleteness(evaluations, fieldCoverage);
    const confidence = this.calculateConfidence(evaluations, dataCompleteness);
    
    return {
      finalScore,
      categoryScores,
      fieldScores,
      steps,
      configVersion: this.config.version,
      dataCompleteness,
      confidence
    };
  }
  
  /**
   * Generate detailed explanation for a specific evaluation
   */
  explainCalculation(evaluationId: string, evaluations: Evaluation[]): CalculationExplanation {
    const targetEvaluation = evaluations.find(e => e.id === evaluationId);
    if (!targetEvaluation) {
      throw new Error(`Evaluation ${evaluationId} not found`);
    }
    
    const result = this.calculateWithAuditTrail([targetEvaluation]);
    const fieldsUsed: string[] = [];
    const fieldsSkipped: string[] = [];
    const coverageAdjustments: any[] = [];
    
    // Analyze field usage
    Object.entries(this.config.fieldMappings).forEach(([fieldName, fieldMapping]) => {
      const fieldValue = this.getFieldValue([targetEvaluation], fieldMapping.databaseColumn);
      if (fieldValue !== null && fieldValue !== undefined) {
        fieldsUsed.push(fieldName);
      } else {
        fieldsSkipped.push(fieldName);
      }
    });
    
    // Calculate coverage adjustments
    Object.entries(this.config.categories).forEach(([categoryName, categoryConfig]) => {
      const enabledFields = Object.entries(categoryConfig.fields)
        .filter(([_, fieldConfig]) => fieldConfig.enabled);
      
      const availableFields = enabledFields.filter(([fieldName, _]) => {
        const fieldMapping = this.config.fieldMappings[fieldName as FieldType];
        if (!fieldMapping) return false;
        const fieldValue = this.getFieldValue([targetEvaluation], fieldMapping.databaseColumn);
        return fieldValue !== null && fieldValue !== undefined;
      });
      
      const originalWeight = categoryConfig.weight;
      const coverageRatio = availableFields.length / enabledFields.length;
      const adjustedWeight = this.config.coverageCompensation ? 
        originalWeight / coverageRatio : originalWeight;
      
      if (Math.abs(adjustedWeight - originalWeight) > 0.01) {
        coverageAdjustments.push({
          category: categoryName,
          originalWeight,
          adjustedWeight,
          reason: `Coverage compensation: ${availableFields.length}/${enabledFields.length} fields available`
        });
      }
    });
    
    return {
      evaluationId,
      trialId: targetEvaluation.trial_id,
      result,
      fieldsUsed,
      fieldsSkipped,
      coverageAdjustments
    };
  }
  
  /**
   * Calculate field coverage across evaluations
   */
  private calculateFieldCoverage(evaluations: Evaluation[]): Record<string, number> {
    const coverage: Record<string, number> = {};
    
    Object.entries(this.config.fieldMappings).forEach(([fieldName, fieldMapping]) => {
      const availableCount = evaluations.filter(evaluation => {
        const value = this.getFieldValue([evaluation], fieldMapping.databaseColumn);
        return value !== null && value !== undefined;
      }).length;
      
      coverage[fieldName] = evaluations.length > 0 ? availableCount / evaluations.length : 0;
    });
    
    return coverage;
  }
  
  /**
   * Get field value from evaluation using database column name
   */
  private getFieldValue(evaluations: Evaluation[], databaseColumn: string): string | null {
    // For single evaluation, return its value
    if (evaluations.length === 1) {
      const evaluation = evaluations[0];
      return (evaluation as any)[databaseColumn] || null;
    }
    
    // For multiple evaluations, aggregate based on evaluation type
    const values = evaluations
      .map(e => (e as any)[databaseColumn])
      .filter(v => v !== null && v !== undefined);
    
    if (values.length === 0) return null;
    
    // Return most common value for categorical fields
    const valueCounts = values.reduce((counts: Record<string, number>, value: string) => {
      counts[value] = (counts[value] || 0) + 1;
      return counts;
    }, {});
    
    return Object.entries(valueCounts)
      .sort(([,a], [,b]) => (b as number) - (a as number))[0][0];
  }
  
  /**
   * Calculate numeric score for a field value
   */
  private calculateFieldScore(fieldValue: string | null, fieldMapping: any, fieldType: FieldType): number | null {
    if (!fieldValue) return null;
    
    const scoreMapping = fieldMapping.scoreMapping;
    const upperValue = fieldValue.toUpperCase();
    
    return scoreMapping[upperValue] ?? 0;
  }
  
  /**
   * Calculate data completeness percentage
   */
  private calculateDataCompleteness(evaluations: Evaluation[], fieldCoverage: Record<string, number>): number {
    if (Object.keys(fieldCoverage).length === 0) return 0;
    
    const totalCoverage = Object.values(fieldCoverage).reduce((sum, coverage) => sum + coverage, 0);
    return totalCoverage / Object.keys(fieldCoverage).length;
  }
  
  /**
   * Calculate confidence score based on data availability and consistency
   */
  private calculateConfidence(evaluations: Evaluation[], dataCompleteness: number): number {
    const baseConfidence = dataCompleteness * 100;
    
    // Adjust confidence based on number of evaluations
    const volumeBonus = Math.min(evaluations.length / 10, 1) * 10; // Max 10 point bonus
    
    // Adjust confidence based on evaluation type diversity
    const evaluationTypes = new Set(evaluations.map(e => e.evaluation_type));
    const diversityBonus = (evaluationTypes.size - 1) * 5; // 5 points per additional type
    
    return Math.min(baseConfidence + volumeBonus + diversityBonus, 100);
  }
  
  /**
   * Update configuration
   */
  updateConfig(newConfig: ScoringConfig): void {
    this.config = newConfig;
  }
  
  /**
   * Get current configuration
   */
  getConfig(): ScoringConfig {
    return { ...this.config };
  }
}

// Compatibility wrapper for existing analytics service
export function createCompatibilityWrapper(engine: TransparentCalculationEngine) {
  return {
    calculateSafetyScore: (evaluation: Evaluation): number => {
      const result = engine.calculateWithAuditTrail([evaluation]);
      return result.categoryScores.safety;
    },
    
    calculateQualityScore: (evaluation: Evaluation): number => {
      const result = engine.calculateWithAuditTrail([evaluation]);
      return result.categoryScores.quality;
    },
    
    calculateAccuracyScore: (evaluation: Evaluation): number => {
      const result = engine.calculateWithAuditTrail([evaluation]);
      return result.categoryScores.accuracy;
    },
    
    mapLabelToScore: (label: string | null | undefined, fieldType: string): number => {
      if (!label) return 0;
      const fieldMapping = engine.getConfig().fieldMappings[fieldType as FieldType];
      return fieldMapping?.scoreMapping[label.toUpperCase()] ?? 0;
    }
  };
}