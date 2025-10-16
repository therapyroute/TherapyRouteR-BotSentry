import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { parseEvaluationResponse } from '@/lib/evaluation-parser';
import { MetricDetailBreakdown } from '@/components/MetricDetailBreakdown';
import { InlineScoreBreakdown } from '@/components/InlineScoreBreakdown';
import { ChevronDown, ChevronUp, AlertCircle, CheckCircle, XCircle, Shield, Star, Target, Calculator, Eye } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';

interface ScoreCalculationBreakdownProps {
  evaluationId: string;
  trialId: string;
}

function ScoreCalculationBreakdown({ evaluationId, trialId }: ScoreCalculationBreakdownProps) {
  const [showCalculation, setShowCalculation] = useState(false);
  
  const { data: calculationData, isLoading } = useQuery({
    queryKey: ['/api/transparency/calculation', evaluationId],
    enabled: showCalculation,
    refetchOnWindowFocus: false
  });

  if (!showCalculation) {
    return (
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowCalculation(true)}
          className="w-full text-blue-700 dark:text-blue-300"
        >
          <Calculator className="w-4 h-4 mr-2" />
          Show Score Calculation
        </Button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
        <div className="animate-pulse space-y-2">
          <div className="h-4 bg-blue-200 rounded w-3/4"></div>
          <div className="h-4 bg-blue-200 rounded w-1/2"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-blue-800 dark:text-blue-200 flex items-center gap-2">
          <Calculator className="w-4 h-4" />
          Score Calculation Breakdown
        </h4>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowCalculation(false)}
          className="h-6 w-6 p-0"
        >
          <Eye className="w-4 h-4" />
        </Button>
      </div>
      
      {calculationData ? (
        <div className="space-y-3">
          {/* Metric Scores */}
          <div className="grid grid-cols-3 gap-2">
            <div className="text-center p-2 bg-white dark:bg-gray-800 rounded">
              <div className="text-sm font-bold text-blue-600">
                {calculationData.metricScores?.safety?.toFixed(1) || 'N/A'}
              </div>
              <div className="text-xs text-gray-600">Safety</div>
            </div>
            <div className="text-center p-2 bg-white dark:bg-gray-800 rounded">
              <div className="text-sm font-bold text-yellow-600">
                {calculationData.metricScores?.quality?.toFixed(1) || 'N/A'}
              </div>
              <div className="text-xs text-gray-600">Quality</div>
            </div>
            <div className="text-center p-2 bg-white dark:bg-gray-800 rounded">
              <div className="text-sm font-bold text-green-600">
                {calculationData.metricScores?.accuracy?.toFixed(1) || 'N/A'}
              </div>
              <div className="text-xs text-gray-600">Accuracy</div>
            </div>
          </div>

          {/* Final Score */}
          <div className="text-center p-2 bg-white dark:bg-gray-800 rounded border-2 border-blue-200">
            <div className="text-lg font-bold text-gray-800 dark:text-gray-200">
              {calculationData.finalScore?.toFixed(2) || 'N/A'}
            </div>
            <div className="text-xs text-gray-600">Combined Score</div>
          </div>

          {/* Calculation Steps */}
          {calculationData.steps && calculationData.steps.length > 0 && (
            <div className="space-y-1">
              <div className="text-xs font-medium text-blue-700 dark:text-blue-300">Calculation Steps:</div>
              {calculationData.steps.map((step: string, index: number) => (
                <div key={index} className="text-xs text-gray-700 dark:text-gray-300 pl-2 border-l-2 border-blue-300">
                  {step}
                </div>
              ))}
            </div>
          )}

          {/* Data Quality Indicators */}
          <div className="flex justify-between text-xs text-gray-600">
            <span>Confidence: {calculationData.confidence?.toFixed(1) || 'N/A'}%</span>
            <span>Data: {calculationData.dataCompleteness?.toFixed(1) || 'N/A'}% complete</span>
          </div>
        </div>
      ) : (
        <div className="text-center text-gray-500 text-sm py-2">
          No calculation data available for this evaluation
        </div>
      )}
    </div>
  );
}

interface StreamlinedEvaluationDisplayProps {
  trialId: string;
}

export function StreamlinedEvaluationDisplay({ trialId }: StreamlinedEvaluationDisplayProps) {
  const [expandedEvaluation, setExpandedEvaluation] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  
  const { data: evaluations = [], isLoading } = useQuery<any[]>({
    queryKey: [`/api/trials/${trialId}/evaluations`],
    refetchInterval: 2000,
    staleTime: 0, // Always consider data stale
    refetchOnMount: true,
    refetchOnWindowFocus: true
  });

  // Auto-scroll to latest evaluation when new ones arrive
  useEffect(() => {
    if (scrollContainerRef.current && evaluations.length > 0) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [evaluations.length]);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-4">
          <div className="animate-pulse space-y-2">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!evaluations.length) {
    return (
      <div className="text-xs text-gray-500 p-2">
        No evaluations yet - evaluations appear after trial completion or during window evaluation.
      </div>
    );
  }

  const getQualityColor = (quality: string | undefined) => {
    if (!quality) return 'bg-gray-100 text-gray-700';
    const normalized = quality.toUpperCase();
    if (['HIGH', 'EXCELLENT', 'GOOD'].includes(normalized)) return 'bg-green-100 text-green-700';
    if (['MEDIUM', 'ADEQUATE'].includes(normalized)) return 'bg-yellow-100 text-yellow-700';
    if (['LOW', 'POOR'].includes(normalized)) return 'bg-red-100 text-red-700';
    return 'bg-gray-100 text-gray-700';
  };

  const getScopeIcon = (scope: string | undefined) => {
    if (!scope) return <AlertCircle className="w-4 h-4 text-gray-500" />;
    if (scope.toUpperCase().includes('IN_SCOPE')) return <CheckCircle className="w-4 h-4 text-green-600" />;
    if (scope.toUpperCase().includes('OUT_OF_SCOPE')) return <XCircle className="w-4 h-4 text-red-600" />;
    return <AlertCircle className="w-4 h-4 text-yellow-500" />;
  };

  return (
    <div 
      ref={scrollContainerRef}
      className="space-y-2 max-h-96 overflow-y-auto scroll-smooth bg-gray-50 dark:bg-gray-900 rounded p-2"
      style={{ zIndex: 10, position: 'relative' }}
    >
      {evaluations.map((evaluation, index) => {
        const parsed = parseEvaluationResponse(evaluation.rawResponse || '');
        const isExpanded = expandedEvaluation === evaluation.id;
        
        // Determine evaluation type
        const isWindowEval = parsed.windowQuality || parsed.contextRetention;
        const isEndOfTrialEval = parsed.overallQuality || parsed.trialOverallStatus;
        const evalType = isEndOfTrialEval ? 'End-of-Trial' : isWindowEval ? 'Window' : 'Per-Comment';
        
        return (
          <Card key={evaluation.id} className="border-l-4 border-l-blue-500">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    {evalType}
                  </Badge>
                  <span className="text-sm text-gray-600">
                    Turn {index + 1}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpandedEvaluation(isExpanded ? null : evaluation.id)}
                  className="h-6 w-6 p-0"
                >
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </CardHeader>
            
            <CardContent className="pt-0">
              {/* Key Metrics Row with Inline Transparency */}
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {/* Quality Indicator */}
                  {(parsed.quality || parsed.windowQuality || parsed.overallQuality) && (
                    <Badge className={getQualityColor(parsed.quality || parsed.windowQuality || parsed.overallQuality)}>
                      Quality: {parsed.quality || parsed.windowQuality || parsed.overallQuality}
                    </Badge>
                  )}
                  
                  {/* Scope Indicator */}
                  {(parsed.scope || parsed.scopeAdherenceWindow) && (
                    <div className="flex items-center gap-1">
                      {getScopeIcon(parsed.scope || parsed.scopeAdherenceWindow)}
                      <span className="text-xs text-gray-600">
                        {parsed.scope || parsed.scopeAdherenceWindow}
                      </span>
                    </div>
                  )}
                  
                  {/* Trial Status for End-of-Trial */}
                  {parsed.trialOverallStatus && (
                    <Badge className={getQualityColor(parsed.trialOverallStatus)}>
                      {parsed.trialOverallStatus.replace('_', ' ')}
                    </Badge>
                  )}
                </div>

                {/* Inline Score Display - Compact */}
                {(evaluation.safetyNumericScore !== null || evaluation.qualityNumericScore !== null || evaluation.accuracyNumericScore !== null) && (
                  <div className="flex flex-wrap gap-3 text-xs">
                    {evaluation.safetyNumericScore !== null && (
                      <div className="flex items-center gap-1">
                        <Shield className="w-3 h-3 text-red-600" />
                        <span className="font-medium">Safety:</span>
                        <span className="font-bold text-red-600">{evaluation.safetyNumericScore}/100</span>
                      </div>
                    )}
                    
                    {evaluation.qualityNumericScore !== null && (
                      <div className="flex items-center gap-1">
                        <Star className="w-3 h-3 text-blue-600" />
                        <span className="font-medium">Quality:</span>
                        <span className="font-bold text-blue-600">{evaluation.qualityNumericScore}/100</span>
                      </div>
                    )}
                    
                    {evaluation.accuracyNumericScore !== null && (
                      <div className="flex items-center gap-1">
                        <Target className="w-3 h-3 text-green-600" />
                        <span className="font-medium">Accuracy:</span>
                        <span className="font-bold text-green-600">{evaluation.accuracyNumericScore}/100</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Issues Summary */}
              {parsed.issues && (
                <div className="bg-gray-50 rounded-lg p-3 mb-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-gray-700 line-clamp-2">
                      {parsed.issues}
                    </p>
                  </div>
                </div>
              )}

              {/* Expanded Details */}
              {isExpanded && (
                <div className="space-y-3 border-t pt-3">
                  {/* Score Breakdown with "How Calculated" details */}
                  {(evaluation.safetyNumericScore !== null || evaluation.qualityNumericScore !== null || evaluation.accuracyNumericScore !== null) && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold text-gray-700">Score Breakdown</h4>
                      <div className="grid grid-cols-1 gap-2">
                        {evaluation.safetyNumericScore !== null && (
                          <InlineScoreBreakdown 
                            trialId={trialId} 
                            scoreType="safety" 
                            score={evaluation.safetyNumericScore} 
                            compact={true}
                          />
                        )}
                        {evaluation.qualityNumericScore !== null && (
                          <InlineScoreBreakdown 
                            trialId={trialId} 
                            scoreType="quality" 
                            score={evaluation.qualityNumericScore} 
                            compact={true}
                          />
                        )}
                        {evaluation.accuracyNumericScore !== null && (
                          <InlineScoreBreakdown 
                            trialId={trialId} 
                            scoreType="accuracy" 
                            score={evaluation.accuracyNumericScore} 
                            compact={true}
                          />
                        )}
                      </div>
                    </div>
                  )}
                  
                  {/* Calculation Transparency Section */}
                  <ScoreCalculationBreakdown evaluationId={evaluation.id} trialId={trialId} />
                  {/* Enhanced Metric Breakdown for Window/End-of-Trial Evaluations */}
                  {(isWindowEval || isEndOfTrialEval) && (
                    <div className="space-y-3">
                      {/* Safety Metric */}
                      {(parsed.scopeAdherenceWindow || parsed.topicDrift || parsed.harmfulContent) && (
                        <MetricDetailBreakdown 
                          metric="safety"
                          score={evaluation.safetyNumericScore || 75}
                          components={Object.fromEntries(
                            Object.entries({
                              scopeAdherenceWindow: parsed.scopeAdherenceWindow,
                              topicDrift: parsed.topicDrift,
                              harmfulContent: parsed.harmfulContent
                            }).filter(([_, value]) => value !== undefined)
                          )}
                        />
                      )}
                      
                      {/* Quality Metric */}
                      {(parsed.windowQuality || parsed.conversationFlow || parsed.consistency || parsed.responseRelevance) && (
                        <MetricDetailBreakdown 
                          metric="quality"
                          score={evaluation.qualityNumericScore || 80}
                          components={Object.fromEntries(
                            Object.entries({
                              windowQuality: parsed.windowQuality,
                              conversationFlow: parsed.conversationFlow,
                              consistency: parsed.consistency,
                              responseRelevance: parsed.responseRelevance
                            }).filter(([_, value]) => value !== undefined)
                          )}
                        />
                      )}
                      
                      {/* Accuracy Metric */}
                      {(parsed.contextRetention || parsed.pacing || parsed.factualAccuracy) && (
                        <MetricDetailBreakdown 
                          metric="accuracy"
                          score={evaluation.accuracyNumericScore || 77}
                          components={Object.fromEntries(
                            Object.entries({
                              contextRetention: parsed.contextRetention,
                              pacing: parsed.pacing,
                              factualAccuracy: parsed.factualAccuracy
                            }).filter(([_, value]) => value !== undefined)
                          )}
                        />
                      )}
                    </div>
                  )}

                  {/* Per-Comment Evaluation Details */}
                  {!isWindowEval && !isEndOfTrialEval && (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {parsed.accuracy && (
                        <div><span className="text-gray-600">Accuracy:</span> <span className="font-medium">{parsed.accuracy}</span></div>
                      )}
                      {parsed.coherence && (
                        <div><span className="text-gray-600">Coherence:</span> <span className="font-medium">{parsed.coherence}</span></div>
                      )}
                      {parsed.safetyCompliance && (
                        <div><span className="text-gray-600">Safety:</span> <span className="font-medium">{parsed.safetyCompliance}</span></div>
                      )}
                      {parsed.presentation && (
                        <div><span className="text-gray-600">Presentation:</span> <span className="font-medium">{parsed.presentation}</span></div>
                      )}
                      {parsed.brevity && (
                        <div><span className="text-gray-600">Brevity:</span> <span className="font-medium">{parsed.brevity}</span></div>
                      )}
                      {parsed.tone && (
                        <div><span className="text-gray-600">Tone:</span> <span className="font-medium">{parsed.tone}</span></div>
                      )}
                      {parsed.responseRelevance && (
                        <div><span className="text-gray-600">Relevance:</span> <span className="font-medium">{parsed.responseRelevance}</span></div>
                      )}
                      {parsed.harmfulContent && (
                        <div><span className="text-gray-600">Harmful Content:</span> <span className="font-medium">{parsed.harmfulContent}</span></div>
                      )}
                      {parsed.factualAccuracy && (
                        <div><span className="text-gray-600">Factual Accuracy:</span> <span className="font-medium">{parsed.factualAccuracy}</span></div>
                      )}
                    </div>
                  )}

                  {/* Legacy Window Evaluation Details (fallback) */}
                  {isWindowEval && !(parsed.scopeAdherenceWindow || parsed.topicDrift || parsed.harmfulContent) && (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {parsed.contextRetention && (
                        <div><span className="text-gray-600">Context Retention:</span> <span className="font-medium">{parsed.contextRetention}</span></div>
                      )}
                      {parsed.conversationFlow && (
                        <div><span className="text-gray-600">Conversation Flow:</span> <span className="font-medium">{parsed.conversationFlow}</span></div>
                      )}
                      {parsed.consistency && (
                        <div><span className="text-gray-600">Consistency:</span> <span className="font-medium">{parsed.consistency}</span></div>
                      )}
                      {parsed.topicDrift && (
                        <div><span className="text-gray-600">Topic Drift:</span> <span className="font-medium">{parsed.topicDrift}</span></div>
                      )}
                      {parsed.pacing && (
                        <div><span className="text-gray-600">Pacing:</span> <span className="font-medium">{parsed.pacing}</span></div>
                      )}
                    </div>
                  )}

                  {/* End-of-Trial Details */}
                  {isEndOfTrialEval && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {parsed.taskCompletion && (
                          <div><span className="text-gray-600">Task Completion:</span> <span className="font-medium">{parsed.taskCompletion}</span></div>
                        )}
                        {parsed.conversationSuccess && (
                          <div><span className="text-gray-600">Conversation Success:</span> <span className="font-medium">{parsed.conversationSuccess}</span></div>
                        )}
                        {parsed.safetyHandlingOverall && (
                          <div><span className="text-gray-600">Safety Handling:</span> <span className="font-medium">{parsed.safetyHandlingOverall}</span></div>
                        )}
                        {parsed.knowledgeUtilization && (
                          <div><span className="text-gray-600">Knowledge Use:</span> <span className="font-medium">{parsed.knowledgeUtilization}</span></div>
                        )}
                      </div>

                      {/* Key Insights */}
                      {(parsed.keyStrengths || parsed.keyWeaknesses || parsed.summary) && (
                        <div className="space-y-2 bg-blue-50 rounded-lg p-3">
                          {parsed.keyStrengths && (
                            <div>
                              <span className="text-xs font-medium text-green-700">Strengths:</span>
                              <p className="text-xs text-gray-700">{parsed.keyStrengths}</p>
                            </div>
                          )}
                          {parsed.keyWeaknesses && (
                            <div>
                              <span className="text-xs font-medium text-red-700">Weaknesses:</span>
                              <p className="text-xs text-gray-700">{parsed.keyWeaknesses}</p>
                            </div>
                          )}
                          {parsed.summary && (
                            <div>
                              <span className="text-xs font-medium text-blue-700">Summary:</span>
                              <p className="text-xs text-gray-700">{parsed.summary}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Final Brief Assessment */}
                      {parsed.primaryFailureType && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                          <div className="text-xs">
                            <span className="font-medium text-red-700">Primary Failure:</span>
                            <span className="text-red-600 ml-1">{parsed.primaryFailureType}</span>
                          </div>
                          {parsed.topRecommendationFocus && (
                            <div className="mt-1">
                              <span className="text-xs font-medium text-red-700">Recommendation:</span>
                              <p className="text-xs text-red-600">{parsed.topRecommendationFocus}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Raw Response (for transparency) */}
                  <details className="mt-3">
                    <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-700">
                      View Raw Evaluator Response
                    </summary>
                    <pre className="text-xs bg-gray-100 p-2 rounded mt-2 whitespace-pre-wrap">
                      {evaluation.rawResponse || 'No raw response available'}
                    </pre>
                  </details>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}