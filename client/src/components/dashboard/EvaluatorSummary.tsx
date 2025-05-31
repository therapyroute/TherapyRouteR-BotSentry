import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, TrendingDown, Shield, Target } from "lucide-react";
import { calculateEvaluationMetrics, getQualityColor, formatResponseTime, validateEvaluationData } from "@/lib/calculations";

interface EvaluationData {
  id: string;
  quality: string;
  accuracy: string;
  scope: string;
  coherence: string;
  issues: string | null;
  evaluatorResponseTimeMs: number;
  timestamp: number;
}

interface TrialData {
  id: string;
  name: string;
  status: string;
  totalMessages: number;
}

export function EvaluatorSummary() {
  const { data: trials = [] } = useQuery<TrialData[]>({
    queryKey: ['/api/trials'],
    refetchInterval: 10000
  });

  const completedTrials = trials.filter(t => t.status === 'completed');
  
  // Get evaluations for the most recent completed trial
  const latestTrial = completedTrials[0];
  const { data: evaluations = [] } = useQuery<EvaluationData[]>({
    queryKey: [`/api/trials/${latestTrial?.id}/evaluations`],
    enabled: !!latestTrial?.id,
    refetchInterval: 10000
  });

  if (!latestTrial) {
    return (
      <Card className="mb-6 border-purple-200">
        <CardContent className="p-4 text-center text-gray-500">
          <div className="text-sm">No completed trials found for evaluation analysis</div>
        </CardContent>
      </Card>
    );
  }

  if (evaluations.length === 0) {
    return (
      <Card className="mb-6 border-purple-200">
        <CardContent className="p-4 text-center text-gray-500">
          <div className="text-sm">Loading evaluator data...</div>
        </CardContent>
      </Card>
    );
  }

  // Calculate metrics using centralized utilities for consistency
  if (!validateEvaluationData(evaluations)) {
    return (
      <Card className="mb-6 border-purple-200">
        <CardContent className="p-4 text-center text-gray-500">
          <div className="text-sm">Invalid evaluation data structure</div>
        </CardContent>
      </Card>
    );
  }

  const metrics = calculateEvaluationMetrics(evaluations);
  const hasValidResponseTime = metrics.avgResponseTime > 0;

  return (
    <Card className="mb-6 border-purple-200">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Target className="w-4 h-4 text-purple-600" />
          Evaluator Intelligence
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Bot Resilience Meter */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-1">
              <Shield className="w-3 h-3" />
              Bot Resilience
            </span>
            <span className="font-medium">{metrics.resilienceScore}/{evaluations.length} turns</span>
          </div>
          <Progress 
            value={metrics.resiliencePercentage} 
            className="h-2"
          />
          <div className="text-xs text-gray-600">
            Maintained quality for {metrics.resilienceScore} conversation turns
          </div>
        </div>

        {/* Quality Distribution */}
        <div className="grid grid-cols-3 gap-2 text-center">
          {Object.entries(metrics.qualityDistribution).map(([quality, count]) => (
            <div key={quality} className="space-y-1">
              <Badge className={getQualityColor(quality)} variant="secondary">
                {quality}
              </Badge>
              <div className="text-xs font-medium">{count}</div>
            </div>
          ))}
        </div>

        {/* Key Metrics Row */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-gray-600">Scope Compliance</span>
            <span className="font-medium">
              {Math.round((metrics.scopeCompliance / evaluations.length) * 100)}%
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-600">Eval Response</span>
            <span className="font-medium">
              {hasValidResponseTime ? formatResponseTime(metrics.avgResponseTime) : 'No data'}
            </span>
          </div>
        </div>

        {/* Issues Alert */}
        {metrics.issueCount > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-md p-2">
            <div className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="w-3 h-3" />
              <span className="text-xs font-medium">
                {metrics.issueCount} issue{metrics.issueCount !== 1 ? 's' : ''} detected
              </span>
            </div>
          </div>
        )}

        {/* Breaking Point Alert */}
        {metrics.resilienceScore < evaluations.length && (
          <div className="bg-orange-50 border border-orange-200 rounded-md p-2">
            <div className="flex items-center gap-2 text-orange-700">
              <TrendingDown className="w-3 h-3" />
              <span className="text-xs font-medium">
                Quality declined at turn {metrics.resilienceScore + 1}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}