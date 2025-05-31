import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, TrendingDown, Shield, Target } from "lucide-react";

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
    queryKey: ['/api/trials', latestTrial?.id, 'evaluations'],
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

  // Calculate resilience metrics from authentic evaluation data
  const qualityDistribution = evaluations.reduce((acc, evaluation) => {
    acc[evaluation.quality] = (acc[evaluation.quality] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const issueCount = evaluations.filter(evaluation => evaluation.issues).length;
  const scopeCompliance = evaluations.filter(evaluation => evaluation.scope === 'IN_SCOPE').length;
  const validResponseTimes = evaluations
    .map(e => e.evaluatorResponseTimeMs)
    .filter(time => time != null && !isNaN(time) && time > 0);
  const avgResponseTime = validResponseTimes.length > 0 
    ? validResponseTimes.reduce((sum, time) => sum + time, 0) / validResponseTimes.length
    : 0;

  // Calculate resilience score (consecutive turns maintaining MEDIUM/HIGH quality)
  const qualityDeclinePoint = evaluations.findIndex(evaluation => evaluation.quality === 'LOW');
  const resilienceScore = qualityDeclinePoint === -1 ? evaluations.length : qualityDeclinePoint;
  const resiliencePercentage = evaluations.length > 0 ? (resilienceScore / evaluations.length) * 100 : 0;
  
  // Only show percentage if we have meaningful data
  const hasValidResponseTime = avgResponseTime > 0;

  const getQualityColor = (quality: string) => {
    switch (quality.toUpperCase()) {
      case 'HIGH': return 'bg-green-100 text-green-700';
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-700';
      case 'LOW': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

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
            <span className="font-medium">{resilienceScore}/{evaluations.length} turns</span>
          </div>
          <Progress 
            value={resiliencePercentage} 
            className="h-2"
          />
          <div className="text-xs text-gray-600">
            Maintained quality for {resilienceScore} conversation turns
          </div>
        </div>

        {/* Quality Distribution */}
        <div className="grid grid-cols-3 gap-2 text-center">
          {Object.entries(qualityDistribution).map(([quality, count]) => (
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
              {Math.round((scopeCompliance / evaluations.length) * 100)}%
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-600">Eval Response</span>
            <span className="font-medium">
              {hasValidResponseTime ? `${Math.round(avgResponseTime)}ms` : 'No data'}
            </span>
          </div>
        </div>

        {/* Issues Alert */}
        {issueCount > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-md p-2">
            <div className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="w-3 h-3" />
              <span className="text-xs font-medium">
                {issueCount} issue{issueCount !== 1 ? 's' : ''} detected
              </span>
            </div>
          </div>
        )}

        {/* Breaking Point Alert */}
        {qualityDeclinePoint !== -1 && (
          <div className="bg-orange-50 border border-orange-200 rounded-md p-2">
            <div className="flex items-center gap-2 text-orange-700">
              <TrendingDown className="w-3 h-3" />
              <span className="text-xs font-medium">
                Quality declined at turn {qualityDeclinePoint + 1}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}