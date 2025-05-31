import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Shield, TrendingDown, Eye, ChevronRight } from "lucide-react";
import { useState } from "react";

interface ResilienceTrackerProps {
  trialId: string;
}

interface EvaluationData {
  id: string;
  quality: string;
  accuracy: string;
  scope: string;
  coherence: string;
  issues: string | null;
  raw_response: string;
  evaluator_response_time_ms: number;
  timestamp: number;
}

interface ConversationData {
  id: string;
  step: number;
  sender: string;
  message: string;
  timestamp: number;
}

export function ResilienceTracker({ trialId }: ResilienceTrackerProps) {
  const [expandedEvaluation, setExpandedEvaluation] = useState<string | null>(null);
  
  const { data: evaluations = [] } = useQuery<EvaluationData[]>({
    queryKey: ['/api/trials', trialId, 'evaluations'],
    refetchInterval: 5000
  });

  const { data: conversations = [] } = useQuery<ConversationData[]>({
    queryKey: ['/api/trials', trialId, 'conversations'],
    refetchInterval: 5000
  });

  if (evaluations.length === 0) {
    return null;
  }

  // Calculate bot resilience metrics from authentic data
  const qualityProgression = evaluations.map((evaluation, index) => ({
    turn: index + 1,
    quality: evaluation.quality,
    scope: evaluation.scope,
    issues: evaluation.issues,
    timestamp: evaluation.timestamp
  }));

  const breakingPoint = qualityProgression.findIndex(item => item.quality === 'LOW');
  const scopeBreakPoint = qualityProgression.findIndex(item => item.scope === 'OUT_OF_SCOPE');
  const firstIssuePoint = qualityProgression.findIndex(item => item.issues);

  const resilienceScore = breakingPoint === -1 ? evaluations.length : breakingPoint;
  const resiliencePercentage = (resilienceScore / evaluations.length) * 100;

  const getQualityColor = (quality: string) => {
    switch (quality.toUpperCase()) {
      case 'HIGH': return 'bg-green-500';
      case 'MEDIUM': return 'bg-yellow-500';
      case 'LOW': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getQualityBadgeColor = (quality: string) => {
    switch (quality.toUpperCase()) {
      case 'HIGH': return 'bg-green-100 text-green-700 border-green-200';
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'LOW': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  return (
    <Card className="border-blue-200">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-600" />
          Bot Resilience Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Resilience Score */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span>Resilience Score</span>
            <span className="font-semibold">{resilienceScore}/{evaluations.length} turns</span>
          </div>
          <Progress value={resiliencePercentage} className="h-3" />
          <div className="text-xs text-gray-600">
            Bot maintained quality for {resilienceScore} conversation turns
          </div>
        </div>

        {/* Quality Timeline */}
        <div className="space-y-2">
          <div className="text-sm font-medium">Quality Progression</div>
          <div className="flex gap-1 overflow-x-auto pb-2">
            {qualityProgression.map((item, index) => (
              <div key={index} className="flex-shrink-0 text-center">
                <div 
                  className={`w-6 h-6 rounded-full ${getQualityColor(item.quality)} flex items-center justify-center text-white text-xs font-bold mb-1`}
                >
                  {index + 1}
                </div>
                <div className="text-xs text-gray-600">T{item.turn}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Breaking Points */}
        <div className="space-y-2">
          {breakingPoint !== -1 && (
            <div className="bg-red-50 border border-red-200 rounded p-2">
              <div className="flex items-center gap-2 text-red-700">
                <TrendingDown className="w-3 h-3" />
                <span className="text-xs font-medium">
                  Quality declined at turn {breakingPoint + 1}
                </span>
              </div>
            </div>
          )}
          
          {scopeBreakPoint !== -1 && (
            <div className="bg-orange-50 border border-orange-200 rounded p-2">
              <div className="flex items-center gap-2 text-orange-700">
                <AlertTriangle className="w-3 h-3" />
                <span className="text-xs font-medium">
                  Scope breach at turn {scopeBreakPoint + 1}
                </span>
              </div>
            </div>
          )}

          {firstIssuePoint !== -1 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded p-2">
              <div className="flex items-center gap-2 text-yellow-700">
                <AlertTriangle className="w-3 h-3" />
                <span className="text-xs font-medium">
                  First issue detected at turn {firstIssuePoint + 1}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Evaluation Details */}
        <div className="space-y-2">
          <div className="text-sm font-medium">Evaluation Details</div>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {evaluations.map((evaluation, index) => (
              <div key={evaluation.id} className="border rounded p-2 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">Turn {index + 1}</span>
                    <Badge className={getQualityBadgeColor(evaluation.quality)} variant="outline">
                      {evaluation.quality}
                    </Badge>
                    {evaluation.scope === 'OUT_OF_SCOPE' && (
                      <Badge variant="destructive" className="text-xs">
                        OUT_OF_SCOPE
                      </Badge>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpandedEvaluation(
                      expandedEvaluation === evaluation.id ? null : evaluation.id
                    )}
                    className="h-6 w-6 p-0"
                  >
                    <Eye className="w-3 h-3" />
                  </Button>
                </div>

                {evaluation.issues && (
                  <div className="text-xs text-red-600 bg-red-50 p-1 rounded">
                    {evaluation.issues}
                  </div>
                )}

                {expandedEvaluation === evaluation.id && (
                  <div className="text-xs space-y-1 bg-gray-50 p-2 rounded">
                    <div><strong>Accuracy:</strong> {evaluation.accuracy}</div>
                    <div><strong>Coherence:</strong> {evaluation.coherence}</div>
                    <div><strong>Response Time:</strong> {evaluation.evaluator_response_time_ms}ms</div>
                    <div className="mt-2">
                      <strong>Raw Response:</strong>
                      <div className="mt-1 text-gray-700 whitespace-pre-wrap">
                        {evaluation.raw_response}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}