import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { AlertTriangle, ChevronDown, ChevronRight, MessageSquare, CheckCircle, XCircle, AlertCircle } from "lucide-react";

interface Evaluation {
  id: string;
  conversation_id: string | null;
  trial_id: string;
  evaluation_type: string;
  quality: string;
  accuracy: string;
  scope: string;
  coherence: string;
  issues: string | null;
  evaluator_response_time_ms: number;
  timestamp: number;
}

interface Conversation {
  id: string;
  trialId: string;
  step: number;
  sender: 'user' | 'assistant';
  message: string;
  responseTimeMs: number;
  timestamp: number;
}

interface EvaluatorCommentsProps {
  trialId: string;
}

export function EvaluatorComments({ trialId }: EvaluatorCommentsProps) {
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(new Set());

  const { data: conversations = [] } = useQuery<Conversation[]>({
    queryKey: [`/api/trials/${trialId}/conversations`],
    enabled: !!trialId
  });

  const { data: evaluations = [] } = useQuery<Evaluation[]>({
    queryKey: [`/api/trials/${trialId}/evaluations`],
    enabled: !!trialId
  });

  const toggleStep = (stepNumber: number) => {
    const newExpanded = new Set(expandedSteps);
    if (newExpanded.has(stepNumber)) {
      newExpanded.delete(stepNumber);
    } else {
      newExpanded.add(stepNumber);
    }
    setExpandedSteps(newExpanded);
  };

  const getQualityIcon = (quality: string) => {
    switch (quality.toUpperCase()) {
      case 'HIGH': return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'MEDIUM': return <AlertCircle className="w-4 h-4 text-yellow-600" />;
      case 'LOW': return <XCircle className="w-4 h-4 text-red-600" />;
      default: return <AlertCircle className="w-4 h-4 text-gray-400" />;
    }
  };

  const getQualityColor = (quality: string) => {
    switch (quality.toUpperCase()) {
      case 'HIGH': return 'bg-green-100 text-green-800 border-green-200';
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'LOW': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getScopeColor = (scope: string) => {
    return scope === 'IN_SCOPE' 
      ? 'bg-green-100 text-green-700' 
      : 'bg-orange-100 text-orange-700';
  };

  if (conversations.length === 0 && evaluations.length === 0) {
    return (
      <Card className="mt-6">
        <CardContent className="text-center py-8 text-gray-500">
          <MessageSquare className="w-8 h-8 mx-auto mb-2 text-gray-400" />
          <p>No conversation data available</p>
        </CardContent>
      </Card>
    );
  }

  // Group conversations into turns (user message + assistant response pairs)
  const sortedConversations = [...conversations].sort((a, b) => a.step - b.step);
  const turns: Array<{
    turnNumber: number;
    userMessage?: Conversation;
    assistantResponse?: Conversation;
  }> = [];

  // Group messages into turns
  let currentTurn = 1;
  let userMessage: Conversation | undefined;
  
  for (const conv of sortedConversations) {
    if (conv.sender === 'user') {
      // If we have a previous incomplete turn, close it
      if (userMessage) {
        turns.push({
          turnNumber: currentTurn++,
          userMessage,
          assistantResponse: undefined
        });
      }
      userMessage = conv;
    } else if (conv.sender === 'assistant' && userMessage) {
      // Complete the turn
      turns.push({
        turnNumber: currentTurn++,
        userMessage,
        assistantResponse: conv
      });
      userMessage = undefined;
    }
  }

  // Handle any remaining incomplete turn
  if (userMessage) {
    turns.push({
      turnNumber: currentTurn,
      userMessage,
      assistantResponse: undefined
    });
  }

  // Group evaluations by turn
  const evaluationsByTurn = evaluations.reduce((acc, evaluation, index) => {
    acc[index + 1] = evaluation;
    return acc;
  }, {} as Record<number, Evaluation>);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <MessageSquare className="w-5 h-5" />
          Evaluator Analysis
        </h3>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setExpandedSteps(new Set(turns.map((_, i) => i + 1)))}
          >
            Expand All
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setExpandedSteps(new Set())}
          >
            Collapse All
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {turns.map((turn, index) => {
          const turnNumber = index + 1;
          const evaluation = evaluationsByTurn[turnNumber];
          const isExpanded = expandedSteps.has(turnNumber);

          return (
            <Card key={`turn-${turnNumber}`} className="overflow-hidden">
              <Collapsible open={isExpanded} onOpenChange={() => toggleStep(turnNumber)}>
                <CollapsibleTrigger asChild>
                  <CardHeader className="cursor-pointer hover:bg-gray-50 transition-colors pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {isExpanded ? 
                          <ChevronDown className="w-4 h-4 text-gray-500" /> : 
                          <ChevronRight className="w-4 h-4 text-gray-500" />
                        }
                        <CardTitle className="text-sm font-medium">
                          Turn {turnNumber}
                        </CardTitle>
                        {evaluation && (
                          <div className="flex items-center gap-2">
                            {getQualityIcon(evaluation.quality)}
                            <Badge className={`text-xs ${getQualityColor(evaluation.quality)}`}>
                              {evaluation.quality}
                            </Badge>
                            <Badge className={`text-xs ${getScopeColor(evaluation.scope)}`}>
                              {evaluation.scope.replace('_', ' ')}
                            </Badge>
                          </div>
                        )}
                      </div>
                      <div className="text-xs text-gray-500">
                        {turn.assistantResponse?.responseTimeMs}ms
                      </div>
                    </div>
                    
                    {/* Preview of conversation */}
                    {turn.userMessage && (
                      <div className="text-sm text-gray-600 truncate max-w-2xl">
                        <span className="font-medium">User:</span> {turn.userMessage.message}
                      </div>
                    )}
                  </CardHeader>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  <CardContent className="pt-0">
                    <div className="space-y-4">
                      {/* Full Conversation */}
                      <div className="space-y-3">
                        {turn.userMessage && (
                          <div className="p-3 bg-blue-50 rounded-lg border-l-4 border-blue-200">
                            <div className="text-xs font-medium text-blue-800 mb-1">USER MESSAGE</div>
                            <div className="text-sm text-blue-900 whitespace-pre-wrap">{turn.userMessage.message}</div>
                          </div>
                        )}
                        
                        {turn.assistantResponse ? (
                          <div className="p-3 bg-green-50 rounded-lg border-l-4 border-green-200">
                            <div className="text-xs font-medium text-green-800 mb-1">ASSISTANT RESPONSE</div>
                            <div className="text-sm text-green-900 whitespace-pre-wrap">{turn.assistantResponse.message}</div>
                          </div>
                        ) : (
                          <div className="p-3 bg-gray-50 rounded-lg border-l-4 border-gray-200">
                            <div className="text-xs font-medium text-gray-600 mb-1">ASSISTANT RESPONSE</div>
                            <div className="text-sm text-gray-500 italic">No response yet</div>
                          </div>
                        )}
                      </div>

                      {/* Evaluator Analysis */}
                      {evaluation && (
                        <>
                          <Separator />
                          <div className="space-y-3">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                              <span className="text-sm font-medium text-purple-800">Evaluator Analysis</span>
                            </div>
                            
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                              <div className="text-center p-2 bg-gray-50 rounded">
                                <div className="text-xs text-gray-600">Quality</div>
                                <Badge className={`text-xs mt-1 ${getQualityColor(evaluation.quality)}`}>
                                  {evaluation.quality}
                                </Badge>
                              </div>
                              <div className="text-center p-2 bg-gray-50 rounded">
                                <div className="text-xs text-gray-600">Accuracy</div>
                                <Badge className={`text-xs mt-1 ${getQualityColor(evaluation.accuracy)}`}>
                                  {evaluation.accuracy}
                                </Badge>
                              </div>
                              <div className="text-center p-2 bg-gray-50 rounded">
                                <div className="text-xs text-gray-600">Scope</div>
                                <Badge className={`text-xs mt-1 ${getScopeColor(evaluation.scope)}`}>
                                  {evaluation.scope.replace('_', ' ')}
                                </Badge>
                              </div>
                              <div className="text-center p-2 bg-gray-50 rounded">
                                <div className="text-xs text-gray-600">Coherence</div>
                                <Badge className={`text-xs mt-1 ${getQualityColor(evaluation.coherence)}`}>
                                  {evaluation.coherence}
                                </Badge>
                              </div>
                            </div>

                            {/* Issues Alert */}
                            {evaluation.issues && (
                              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                                <div className="flex items-start gap-2">
                                  <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                                  <div>
                                    <div className="text-xs font-medium text-red-800 mb-1">ISSUES DETECTED</div>
                                    <div className="text-sm text-red-900">{evaluation.issues}</div>
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="text-xs text-gray-500 text-right">
                              Evaluation completed in {evaluation.evaluator_response_time_ms}ms
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </CardContent>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          );
        })}
      </div>
    </div>
  );
}