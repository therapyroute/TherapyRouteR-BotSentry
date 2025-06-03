import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { parseEvaluationResponse } from '@/lib/evaluation-parser';
import { ChevronDown, ChevronUp, AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';

interface StreamlinedEvaluationDisplayProps {
  trialId: string;
  maxHeight?: string;
}

export function StreamlinedEvaluationDisplay({ trialId, maxHeight = "max(300px, 60vh)" }: StreamlinedEvaluationDisplayProps) {
  const [expandedEvaluation, setExpandedEvaluation] = useState<string | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  
  const { data: evaluations = [], isLoading } = useQuery<any[]>({
    queryKey: [`/api/trials/${trialId}/evaluations`],
    refetchInterval: 2000 // Refresh every 2 seconds for real-time updates
  });

  // Auto-scroll to bottom when new evaluations arrive
  useEffect(() => {
    if (scrollAreaRef.current && evaluations.length > 0) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [evaluations]);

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
      <Card>
        <CardContent className="p-4">
          <div className="text-center py-8 text-muted-foreground">
            <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No evaluations available yet</p>
          </div>
        </CardContent>
      </Card>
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
    <Card>
      <CardContent className="p-0">
        <ScrollArea ref={scrollAreaRef} style={{ height: maxHeight }} className="p-2 sm:p-4">
          <div className="space-y-3">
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
              {/* Key Metrics Row */}
              <div className="flex flex-wrap gap-2 mb-3">
                {/* Show fallback data from database if parsing fails */}
                {(parsed.quality || parsed.windowQuality || parsed.overallQuality || evaluation.quality) && (
                  <Badge className={getQualityColor(parsed.quality || parsed.windowQuality || parsed.overallQuality || evaluation.quality)}>
                    Quality: {parsed.quality || parsed.windowQuality || parsed.overallQuality || evaluation.quality || 'Unknown'}
                  </Badge>
                )}
                
                {/* Show accuracy from database if available */}
                {(parsed.accuracy || evaluation.accuracy) && (
                  <Badge className={getQualityColor(parsed.accuracy || evaluation.accuracy)}>
                    Accuracy: {parsed.accuracy || evaluation.accuracy}
                  </Badge>
                )}
                
                {/* Scope Indicator */}
                {(parsed.scope || parsed.scopeAdherenceWindow || evaluation.scope) && (
                  <div className="flex items-center gap-1">
                    {getScopeIcon(parsed.scope || parsed.scopeAdherenceWindow || evaluation.scope)}
                    <span className="text-xs text-gray-600">
                      {(parsed.scope || parsed.scopeAdherenceWindow || evaluation.scope)?.replace('_', ' ')}
                    </span>
                  </div>
                )}
                
                {/* Trial Status for End-of-Trial */}
                {parsed.trialOverallStatus && (
                  <Badge className={getQualityColor(parsed.trialOverallStatus)}>
                    {parsed.trialOverallStatus.replace('_', ' ')}
                  </Badge>
                )}
                
                {/* Show if no meaningful data is available */}
                {!parsed.quality && !parsed.windowQuality && !parsed.overallQuality && !evaluation.quality && 
                 !parsed.accuracy && !evaluation.accuracy && !parsed.scope && !evaluation.scope && (
                  <Badge variant="outline" className="text-gray-500">
                    Processing...
                  </Badge>
                )}
              </div>

              {/* Issues Summary */}
              {(parsed.issues || evaluation.issues) ? (
                <div className="bg-gray-50 rounded-lg p-3 mb-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                    <div className="text-sm text-gray-700">
                      <p className={isExpanded ? "" : "line-clamp-3"}>
                        {(parsed.issues || evaluation.issues) === 'none' ? 
                          'No issues detected - performance meets expected standards.' : 
                          (parsed.issues || evaluation.issues)
                        }
                      </p>
                      {!isExpanded && (parsed.issues || evaluation.issues).length > 200 && (
                        <button 
                          onClick={() => setExpandedEvaluation(evaluation.id)}
                          className="text-blue-600 hover:text-blue-800 text-xs mt-1"
                        >
                          Show more...
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-green-50 rounded-lg p-3 mb-3">
                  <div className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-green-700">
                      No issues detected - performance meets expected standards.
                    </p>
                  </div>
                </div>
              )}
              
              {/* Show basic database fields when parsed data is limited */}
              {(!parsed.quality && !parsed.accuracy && !parsed.scope && !parsed.issues) && (evaluation.quality || evaluation.accuracy || evaluation.scope || evaluation.coherence) && (
                <div className="bg-blue-50 rounded-lg p-3 mb-3">
                  <div className="text-xs text-blue-700 mb-2 font-medium">Database Records:</div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {evaluation.quality && (
                      <div><span className="text-gray-600">Quality:</span> <span className="font-medium">{evaluation.quality}</span></div>
                    )}
                    {evaluation.accuracy && (
                      <div><span className="text-gray-600">Accuracy:</span> <span className="font-medium">{evaluation.accuracy}</span></div>
                    )}
                    {evaluation.scope && (
                      <div><span className="text-gray-600">Scope:</span> <span className="font-medium">{evaluation.scope}</span></div>
                    )}
                    {evaluation.coherence && (
                      <div><span className="text-gray-600">Coherence:</span> <span className="font-medium">{evaluation.coherence}</span></div>
                    )}
                  </div>
                </div>
              )}

              {/* Expanded Details */}
              {isExpanded && (
                <div className="space-y-3 border-t pt-3">
                  {/* Per-Comment Evaluation Details */}
                  {!isWindowEval && !isEndOfTrialEval && (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {(parsed.accuracy || evaluation.accuracy) && (
                        <div><span className="text-gray-600">Accuracy:</span> <span className="font-medium">{parsed.accuracy || evaluation.accuracy}</span></div>
                      )}
                      {(parsed.coherence || evaluation.coherence) && (
                        <div><span className="text-gray-600">Coherence:</span> <span className="font-medium">{parsed.coherence || evaluation.coherence}</span></div>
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
                    </div>
                  )}

                  {/* Window Evaluation Details */}
                  {isWindowEval && (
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
        </ScrollArea>
      </CardContent>
    </Card>
  );
}