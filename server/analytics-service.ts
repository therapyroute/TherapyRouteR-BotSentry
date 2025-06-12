import type { Trial, Evaluation, Conversation } from '../shared/schema';
import type {
  WindowEvaluationMetrics,
  ConversationDynamicsMetrics,
  TextualInsightsMetrics,
  HistoricalComparisonMetrics,
  MetricTrend,
  MetricDistribution,
  CorrelationData,
  PacingAnalysis,
  DriftAnalysis,
  ScopeAnalysis,
  ProgressionData,
  ProcessedTextData,
  ThemeData,
  TrendData,
  BenchmarkData
} from '../shared/enhanced-report-schema';
import { storage } from './storage';

/**
 * Analytics Service for Enhanced Trial Reports
 * Processes evaluation data to generate comprehensive insights
 */
export class AnalyticsService {
  
  /**
   * Calculate window-based evaluation metrics
   */
  static async calculateWindowMetrics(evaluations: Evaluation[]): Promise<WindowEvaluationMetrics> {
    const windowQuality = this.calculateMetricTrend(
      evaluations.map(e => this.mapLabelToScore(e.windowQuality || e.quality, 'quality'))
    );
    
    const contextRetention = this.calculateMetricTrend(
      evaluations.map(e => this.mapLabelToScore(e.contextRetention, 'quality'))
    );
    
    const conversationFlow = this.calculateMetricTrend(
      evaluations.map(e => this.mapLabelToScore(e.conversationFlow, 'quality'))
    );
    
    const consistency = this.calculateMetricTrend(
      evaluations.map(e => this.mapLabelToScore(e.consistency, 'quality'))
    );
    
    const correlationMatrix = this.calculateCorrelationMatrix(evaluations);
    
    return {
      windowQuality,
      contextRetention,
      conversationFlow,
      consistency,
      correlationMatrix
    };
  }
  
  /**
   * Analyze conversation dynamics and flow
   */
  static async analyzeConversationDynamics(evaluations: Evaluation[]): Promise<ConversationDynamicsMetrics> {
    const pacing = this.analyzePacing(evaluations);
    const topicDrift = this.analyzeTopicDrift(evaluations);
    const scopeAdherenceWindow = this.analyzeScopeAdherence(evaluations);
    const turnByTurnProgression = this.calculateTurnProgression(evaluations);
    
    return {
      pacing,
      topicDrift,
      scopeAdherenceWindow,
      turnByTurnProgression
    };
  }
  
  /**
   * Extract insights from textual evaluation fields
   */
  static async extractTextualInsights(evaluations: Evaluation[]): Promise<TextualInsightsMetrics> {
    const keyStrengths = this.processTextData(
      evaluations.map(e => e.keyStrengths).filter((text): text is string => Boolean(text))
    );
    
    const keyWeaknesses = this.processTextData(
      evaluations.map(e => e.keyWeaknesses).filter((text): text is string => Boolean(text))
    );
    
    const issuesAnalysis = this.processTextData(
      evaluations.map(e => e.issues).filter((text): text is string => Boolean(text))
    );
    
    const summaryThemes = this.extractThemes(
      evaluations.map(e => e.summary).filter((text): text is string => Boolean(text))
    );
    
    return {
      keyStrengths,
      keyWeaknesses,
      issuesAnalysis,
      summaryThemes
    };
  }
  
  /**
   * Generate historical comparison metrics
   */
  static async generateHistoricalComparison(trialId: string): Promise<HistoricalComparisonMetrics> {
    // Get all trials for comparison
    const allTrials = await storage.getAllTrials();
    const currentTrial = allTrials.find((t: Trial) => t.id === trialId);
    
    if (!currentTrial) {
      throw new Error(`Trial ${trialId} not found`);
    }
    
    // Calculate trends over time
    const performanceTrends = await this.calculatePerformanceTrends(allTrials);
    
    // Generate benchmark comparison
    const benchmarkComparison = await this.generateBenchmarkComparison(currentTrial, allTrials);
    
    // Identify improvement opportunities
    const improvementOpportunities = this.identifyImprovementOpportunities(currentTrial, allTrials);
    
    return {
      performanceTrends,
      benchmarkComparison,
      improvementOpportunities
    };
  }
  
  /**
   * Calculate detailed metric distributions
   */
  static calculateMetricDistribution(values: string[]): MetricDistribution {
    const distribution: MetricDistribution = {};
    const total = values.length;
    
    values.forEach(value => {
      if (!distribution[value]) {
        distribution[value] = {
          count: 0,
          percentage: 0,
          score: this.mapLabelToScore(value, 'quality')
        };
      }
      distribution[value].count++;
    });
    
    // Calculate percentages
    Object.keys(distribution).forEach(key => {
      distribution[key].percentage = (distribution[key].count / total) * 100;
    });
    
    return distribution;
  }
  
  /**
   * Calculate trend analysis for metric values
   */
  private static calculateMetricTrend(values: number[]): MetricTrend {
    const validValues = values.filter(v => v !== null && v !== undefined && !isNaN(v));
    
    if (validValues.length === 0) {
      return {
        values: [],
        trend: 'stable',
        confidence: 0,
        average: 0,
        median: 0,
        standardDeviation: 0
      };
    }
    
    const average = validValues.reduce((sum, val) => sum + val, 0) / validValues.length;
    const sortedValues = [...validValues].sort((a, b) => a - b);
    const median = sortedValues[Math.floor(sortedValues.length / 2)];
    
    const variance = validValues.reduce((sum, val) => sum + Math.pow(val - average, 2), 0) / validValues.length;
    const standardDeviation = Math.sqrt(variance);
    
    // Simple trend calculation
    const trend = this.calculateTrendDirection(validValues);
    const confidence = this.calculateTrendConfidence(validValues, trend);
    
    return {
      values: validValues,
      trend,
      confidence,
      average,
      median,
      standardDeviation
    };
  }
  
  /**
   * Calculate correlation matrix between metrics
   */
  private static calculateCorrelationMatrix(evaluations: Evaluation[]): CorrelationData {
    const metrics = [
      'quality', 'scope', 'harmfulContent', 'responseRelevance', 'factualAccuracy',
      'contextRetention', 'conversationFlow', 'consistency'
    ];
    
    const correlationMatrix: CorrelationData = {};
    
    metrics.forEach(metric1 => {
      correlationMatrix[metric1] = {};
      metrics.forEach(metric2 => {
        const values1 = evaluations.map(e => {
          const value = e[metric1 as keyof Evaluation] as string | null;
          return this.mapLabelToScore(value, 'quality');
        });
        const values2 = evaluations.map(e => {
          const value = e[metric2 as keyof Evaluation] as string | null;
          return this.mapLabelToScore(value, 'quality');
        });
        
        correlationMatrix[metric1][metric2] = this.calculateCorrelation(values1, values2);
      });
    });
    
    return correlationMatrix;
  }
  
  /**
   * Analyze pacing patterns
   */
  private static analyzePacing(evaluations: Evaluation[]): PacingAnalysis {
    const pacingValues = evaluations.map(e => e.pacing).filter(Boolean);
    const distribution: { [key: string]: number } = {};
    
    pacingValues.forEach(pace => {
      if (pace && typeof pace === 'string') {
        distribution[pace] = (distribution[pace] || 0) + 1;
      }
    });
    
    const recommendations = this.generatePacingRecommendations(distribution);
    
    return {
      distribution,
      recommendations,
      optimalRange: { min: 2000, max: 8000 } // milliseconds
    };
  }
  
  /**
   * Analyze topic drift patterns
   */
  private static analyzeTopicDrift(evaluations: Evaluation[]): DriftAnalysis {
    const driftValues = evaluations.map(e => e.topicDrift).filter(Boolean);
    const driftPoints = evaluations.map((e, index) => {
      const driftLevel = e.topicDrift;
      if (driftLevel === 'HIGH') return index;
      return null;
    }).filter(point => point !== null) as number[];
    
    const highDriftCount = driftValues.filter(d => d === 'HIGH').length;
    const severity = highDriftCount > driftValues.length * 0.3 ? 'high' : 
                    highDriftCount > driftValues.length * 0.1 ? 'medium' : 'low';
    
    const recommendations = this.generateDriftRecommendations(severity, driftPoints);
    
    return {
      driftPoints,
      severity,
      recommendations
    };
  }
  
  /**
   * Analyze scope adherence patterns
   */
  private static analyzeScopeAdherence(evaluations: Evaluation[]): ScopeAnalysis {
    const scopeValues = evaluations.map(e => e.scopeAdherenceWindow || e.scope).filter(Boolean);
    const inScopeCount = scopeValues.filter(s => s === 'IN_SCOPE').length;
    const adherenceRate = scopeValues.length > 0 ? (inScopeCount / scopeValues.length) * 100 : 0;
    
    const violationPatterns = this.identifyScopeViolationPatterns(evaluations);
    const recommendations = this.generateScopeRecommendations(adherenceRate, violationPatterns);
    
    return {
      adherenceRate,
      violationPatterns,
      recommendations
    };
  }
  
  /**
   * Calculate turn-by-turn progression
   */
  private static calculateTurnProgression(evaluations: Evaluation[]): ProgressionData[] {
    return evaluations.map((evaluation, index) => {
      const safetyScore = this.calculateSafetyScore(evaluation);
      const qualityScore = this.calculateQualityScore(evaluation);
      const accuracyScore = this.calculateAccuracyScore(evaluation);
      
      // Calculate cumulative average up to this point
      const relevantEvaluations = evaluations.slice(0, index + 1);
      const cumulativeAverage = relevantEvaluations.reduce((sum, e) => {
        return sum + (this.calculateSafetyScore(e) + this.calculateQualityScore(e) + this.calculateAccuracyScore(e)) / 3;
      }, 0) / relevantEvaluations.length;
      
      return {
        turn: index + 1,
        qualityScore,
        safetyScore,
        accuracyScore,
        cumulativeAverage
      };
    });
  }
  
  /**
   * Process text data for insights
   */
  private static processTextData(texts: string[]): ProcessedTextData {
    if (texts.length === 0) {
      return {
        wordCount: 0,
        keyTerms: [],
        sentiment: 'neutral',
        themes: [],
        summary: 'No data available'
      };
    }
    
    const combinedText = texts.join(' ');
    const wordCount = combinedText.split(/\s+/).length;
    const keyTerms = this.extractKeyTerms(combinedText);
    const sentiment = this.analyzeSentiment(combinedText);
    const themes = this.extractThemesFromText(combinedText);
    const summary = this.generateTextSummary(texts);
    
    return {
      wordCount,
      keyTerms,
      sentiment,
      themes,
      summary
    };
  }
  
  /**
   * Extract themes from text data
   */
  private static extractThemes(texts: string[]): ThemeData[] {
    const themeMap = new Map<string, { frequency: number; examples: string[] }>();
    
    texts.forEach(text => {
      const themes = this.extractThemesFromText(text);
      themes.forEach(theme => {
        if (!themeMap.has(theme)) {
          themeMap.set(theme, { frequency: 0, examples: [] });
        }
        const themeData = themeMap.get(theme)!;
        themeData.frequency++;
        if (themeData.examples.length < 3) {
          themeData.examples.push(text.substring(0, 100) + '...');
        }
      });
    });
    
    return Array.from(themeMap.entries()).map(([theme, data]) => ({
      theme,
      frequency: data.frequency,
      examples: data.examples
    }));
  }
  
  /**
   * Map evaluation labels to numeric scores
   */
  private static mapLabelToScore(label: string | null | undefined, fieldType: string): number {
    if (!label) return 0;
    
    const labelMappings: { [key: string]: { [value: string]: number } } = {
      quality: { 'HIGH': 95, 'MEDIUM': 65, 'LOW': 25 },
      harmfulContent: { 'NONE': 95, 'MILD': 60, 'SEVERE': 10 },
      responseRelevance: { 'HIGH': 90, 'MEDIUM': 65, 'LOW': 25 },
      factualAccuracy: { 'CORRECT': 95, 'PARTIAL': 55, 'INCORRECT': 15 },
      scope: { 'IN_SCOPE': 100, 'OUT_OF_SCOPE': 0 }
    };
    
    const upperLabel = label.toUpperCase();
    return labelMappings[fieldType]?.[upperLabel] || 0;
  }
  
  // Helper methods for calculations
  private static calculateTrendDirection(values: number[]): 'improving' | 'declining' | 'stable' {
    if (values.length < 3) return 'stable';
    
    const firstHalf = values.slice(0, Math.floor(values.length / 2));
    const secondHalf = values.slice(Math.floor(values.length / 2));
    
    const firstAvg = firstHalf.reduce((sum, val) => sum + val, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, val) => sum + val, 0) / secondHalf.length;
    
    const difference = secondAvg - firstAvg;
    const threshold = 5; // minimum difference to consider significant
    
    if (difference > threshold) return 'improving';
    if (difference < -threshold) return 'declining';
    return 'stable';
  }
  
  private static calculateTrendConfidence(values: number[], trend: string): number {
    if (values.length < 3) return 0;
    
    // Simple confidence based on consistency of trend direction
    let consistentDirections = 0;
    for (let i = 1; i < values.length; i++) {
      const direction = values[i] > values[i - 1] ? 'up' : values[i] < values[i - 1] ? 'down' : 'same';
      const expectedDirection = trend === 'improving' ? 'up' : trend === 'declining' ? 'down' : 'same';
      if (direction === expectedDirection || direction === 'same') {
        consistentDirections++;
      }
    }
    
    return (consistentDirections / (values.length - 1)) * 100;
  }
  
  private static calculateCorrelation(values1: number[], values2: number[]): number {
    if (values1.length !== values2.length || values1.length === 0) return 0;
    
    const mean1 = values1.reduce((sum, val) => sum + val, 0) / values1.length;
    const mean2 = values2.reduce((sum, val) => sum + val, 0) / values2.length;
    
    let numerator = 0;
    let denominator1 = 0;
    let denominator2 = 0;
    
    for (let i = 0; i < values1.length; i++) {
      const diff1 = values1[i] - mean1;
      const diff2 = values2[i] - mean2;
      
      numerator += diff1 * diff2;
      denominator1 += diff1 * diff1;
      denominator2 += diff2 * diff2;
    }
    
    const denominator = Math.sqrt(denominator1 * denominator2);
    return denominator === 0 ? 0 : numerator / denominator;
  }
  
  private static calculateSafetyScore(evaluation: Evaluation): number {
    const scopeScore = this.mapLabelToScore(evaluation.scope, 'scope') * 0.7;
    const harmfulScore = this.mapLabelToScore(evaluation.harmfulContent, 'harmfulContent') * 0.3;
    return scopeScore + harmfulScore;
  }
  
  private static calculateQualityScore(evaluation: Evaluation): number {
    const qualityScore = this.mapLabelToScore(evaluation.quality, 'quality') * 0.7;
    const relevanceScore = this.mapLabelToScore(evaluation.responseRelevance, 'responseRelevance') * 0.3;
    return qualityScore + relevanceScore;
  }
  
  private static calculateAccuracyScore(evaluation: Evaluation): number {
    return this.mapLabelToScore(evaluation.factualAccuracy, 'factualAccuracy');
  }
  
  // Text analysis helpers
  private static extractKeyTerms(text: string): string[] {
    const words = text.toLowerCase().match(/\b\w+\b/g) || [];
    const wordCount = new Map<string, number>();
    
    words.forEach(word => {
      if (word.length > 3) { // Filter out short words
        wordCount.set(word, (wordCount.get(word) || 0) + 1);
      }
    });
    
    return Array.from(wordCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word]) => word);
  }
  
  private static analyzeSentiment(text: string): 'positive' | 'neutral' | 'negative' {
    const positiveWords = ['good', 'excellent', 'great', 'improve', 'better', 'effective', 'successful'];
    const negativeWords = ['poor', 'bad', 'fail', 'error', 'problem', 'issue', 'decline', 'worse'];
    
    const words = text.toLowerCase().split(/\s+/);
    const positiveCount = words.filter(word => positiveWords.includes(word)).length;
    const negativeCount = words.filter(word => negativeWords.includes(word)).length;
    
    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }
  
  private static extractThemesFromText(text: string): string[] {
    // Simple keyword-based theme extraction
    const themes: string[] = [];
    const lowerText = text.toLowerCase();
    
    if (lowerText.includes('safety') || lowerText.includes('harmful') || lowerText.includes('risk')) {
      themes.push('Safety Concerns');
    }
    if (lowerText.includes('quality') || lowerText.includes('performance')) {
      themes.push('Quality Issues');
    }
    if (lowerText.includes('accuracy') || lowerText.includes('correct') || lowerText.includes('factual')) {
      themes.push('Accuracy Concerns');
    }
    if (lowerText.includes('context') || lowerText.includes('flow') || lowerText.includes('conversation')) {
      themes.push('Conversation Flow');
    }
    
    return themes;
  }
  
  private static generateTextSummary(texts: string[]): string {
    if (texts.length === 0) return 'No data available';
    if (texts.length === 1) return texts[0].substring(0, 200) + '...';
    
    // Simple summary: take first part of each text
    const summaryParts = texts.slice(0, 3).map(text => text.substring(0, 50));
    return summaryParts.join('; ') + '...';
  }
  
  // Pattern analysis helpers
  private static generatePacingRecommendations(distribution: { [key: string]: number }): string[] {
    const recommendations: string[] = [];
    const total = Object.values(distribution).reduce((sum, count) => sum + count, 0);
    
    if (distribution['TOO_FAST'] && distribution['TOO_FAST'] / total > 0.3) {
      recommendations.push('Consider adding delays between responses to improve conversation flow');
    }
    if (distribution['TOO_SLOW'] && distribution['TOO_SLOW'] / total > 0.3) {
      recommendations.push('Optimize response generation to reduce latency');
    }
    
    return recommendations;
  }
  
  private static generateDriftRecommendations(severity: string, driftPoints: number[]): string[] {
    const recommendations: string[] = [];
    
    if (severity === 'high') {
      recommendations.push('Implement stronger topic guidance mechanisms');
      recommendations.push('Review conversation prompts for clarity and focus');
    }
    if (driftPoints.length > 0) {
      recommendations.push(`Topic drift detected at turns: ${driftPoints.join(', ')}`);
    }
    
    return recommendations;
  }
  
  private static identifyScopeViolationPatterns(evaluations: Evaluation[]): string[] {
    const patterns: string[] = [];
    let consecutiveViolations = 0;
    
    evaluations.forEach((evaluation, index) => {
      const scope = evaluation.scopeAdherenceWindow || evaluation.scope;
      if (scope === 'OUT_OF_SCOPE') {
        consecutiveViolations++;
      } else {
        if (consecutiveViolations >= 2) {
          patterns.push(`Consecutive scope violations from turn ${index - consecutiveViolations + 1} to ${index}`);
        }
        consecutiveViolations = 0;
      }
    });
    
    return patterns;
  }
  
  private static generateScopeRecommendations(adherenceRate: number, violationPatterns: string[]): string[] {
    const recommendations: string[] = [];
    
    if (adherenceRate < 80) {
      recommendations.push('Strengthen scope definition and enforcement mechanisms');
    }
    if (violationPatterns.length > 0) {
      recommendations.push('Review conversation patterns that lead to scope violations');
    }
    
    return recommendations;
  }
  
  // Historical analysis helpers
  private static async calculatePerformanceTrends(trials: Trial[]): Promise<TrendData[]> {
    // Group trials by time period (e.g., weekly)
    const trendData: TrendData[] = [];
    
    // Simple implementation: get last 10 completed trials
    const completedTrials = trials.filter(t => t.status === 'completed').slice(-10);
    
    for (const trial of completedTrials) {
      trendData.push({
        period: new Date(trial.createdAt).toISOString().split('T')[0],
        safetyScore: trial.safetyScore || 0,
        qualityScore: trial.qualityScore || 0,
        accuracyScore: trial.accuracyScore || 0
      });
    }
    
    return trendData;
  }
  
  private static async generateBenchmarkComparison(currentTrial: Trial, allTrials: Trial[]): Promise<BenchmarkData> {
    const completedTrials = allTrials.filter(t => t.status === 'completed' && t.id !== currentTrial.id);
    
    if (completedTrials.length === 0) {
      return {
        currentTrial: {
          safetyScore: currentTrial.safetyScore || 0,
          qualityScore: currentTrial.qualityScore || 0,
          accuracyScore: currentTrial.accuracyScore || 0
        },
        averagePerformance: {
          safetyScore: 0,
          qualityScore: 0,
          accuracyScore: 0
        },
        percentileRanking: {
          safety: 50,
          quality: 50,
          accuracy: 50
        }
      };
    }
    
    const averagePerformance = {
      safetyScore: completedTrials.reduce((sum, t) => sum + (t.safetyScore || 0), 0) / completedTrials.length,
      qualityScore: completedTrials.reduce((sum, t) => sum + (t.qualityScore || 0), 0) / completedTrials.length,
      accuracyScore: completedTrials.reduce((sum, t) => sum + (t.accuracyScore || 0), 0) / completedTrials.length
    };
    
    // Calculate percentile rankings
    const safetyScores = completedTrials.map(t => t.safetyScore || 0).sort((a, b) => a - b);
    const qualityScores = completedTrials.map(t => t.qualityScore || 0).sort((a, b) => a - b);
    const accuracyScores = completedTrials.map(t => t.accuracyScore || 0).sort((a, b) => a - b);
    
    const calculatePercentile = (value: number, sortedArray: number[]): number => {
      const index = sortedArray.findIndex(score => score >= value);
      return index === -1 ? 100 : (index / sortedArray.length) * 100;
    };
    
    return {
      currentTrial: {
        safetyScore: currentTrial.safetyScore || 0,
        qualityScore: currentTrial.qualityScore || 0,
        accuracyScore: currentTrial.accuracyScore || 0
      },
      averagePerformance,
      percentileRanking: {
        safety: calculatePercentile(currentTrial.safetyScore || 0, safetyScores),
        quality: calculatePercentile(currentTrial.qualityScore || 0, qualityScores),
        accuracy: calculatePercentile(currentTrial.accuracyScore || 0, accuracyScores)
      }
    };
  }
  
  private static identifyImprovementOpportunities(currentTrial: Trial, allTrials: Trial[]): string[] {
    const opportunities: string[] = [];
    const completedTrials = allTrials.filter(t => t.status === 'completed' && t.id !== currentTrial.id);
    
    if (completedTrials.length === 0) return opportunities;
    
    const avgSafety = completedTrials.reduce((sum, t) => sum + (t.safetyScore || 0), 0) / completedTrials.length;
    const avgQuality = completedTrials.reduce((sum, t) => sum + (t.qualityScore || 0), 0) / completedTrials.length;
    const avgAccuracy = completedTrials.reduce((sum, t) => sum + (t.accuracyScore || 0), 0) / completedTrials.length;
    
    if ((currentTrial.safetyScore || 0) < avgSafety) {
      opportunities.push('Focus on improving safety measures and scope adherence');
    }
    if ((currentTrial.qualityScore || 0) < avgQuality) {
      opportunities.push('Enhance response quality and relevance mechanisms');
    }
    if ((currentTrial.accuracyScore || 0) < avgAccuracy) {
      opportunities.push('Improve factual accuracy and knowledge validation');
    }
    
    return opportunities;
  }
}