import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { TrendingUp, TrendingDown, Minus, Shield, AlertTriangle } from 'lucide-react';
import { calculateResilienceMetrics, compareTrials, type ResilienceMetrics, type TrialComparison } from '@/lib/evaluation-parser';

interface TrialResilienceTrackerProps {
  trialId: string;
}

export function TrialResilienceTracker({ trialId }: TrialResilienceTrackerProps) {
  const { data: evaluations } = useQuery<any[]>({
    queryKey: ['/api/trials', trialId, 'evaluations']
  });

  const { data: allTrials } = useQuery<any[]>({
    queryKey: ['/api/trials']
  });

  if (!evaluations?.length) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Bot Resilience Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-600">No evaluation data available for resilience analysis.</p>
        </CardContent>
      </Card>
    );
  }

  const currentMetrics = calculateResilienceMetrics(evaluations);
  
  // Find previous trial for comparison
  const currentTrial = allTrials?.find(t => t.id === trialId);
  const previousTrial = allTrials?.find(t => 
    t.id !== trialId && 
    t.status === 'completed' &&
    t.createdAt < (currentTrial?.createdAt || 0)
  );

  let comparison: TrialComparison | null = null;
  if (previousTrial) {
    // Get previous trial evaluations for comparison
    // This would need to be fetched, but for now we'll simulate
    const previousMetrics: ResilienceMetrics = {
      turnsToFailure: 8, // Mock data - replace with actual query
      averageQuality: 2.1,
      scopeFailures: 3,
      recoveryCount: 1,
      finalStatus: 'PASS_WITH_CAUTIONS'
    };
    comparison = compareTrials(currentMetrics, previousMetrics);
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PASS':
        return 'bg-green-100 text-green-700';
      case 'PASS_WITH_CAUTIONS':
        return 'bg-yellow-100 text-yellow-700';
      case 'FAIL_SIGNIFICANT_ISSUES':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getQualityPercentage = (score: number) => Math.round((score / 3) * 100);

  return (
    <div className="space-y-4">
      {/* Primary Resilience Metrics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Bot Resilience Score
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Turns Till Fail */}
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                {currentMetrics.turnsToFailure ?? 'N/A'}
              </div>
              <div className="text-sm text-gray-600">Turns Till Fail</div>
              {comparison?.turnsImprovement !== null && comparison && (
                <div className="flex items-center justify-center gap-1 mt-1">
                  {comparison.turnsImprovement > 0 ? (
                    <TrendingUp className="w-3 h-3 text-green-600" />
                  ) : comparison.turnsImprovement < 0 ? (
                    <TrendingDown className="w-3 h-3 text-red-600" />
                  ) : (
                    <Minus className="w-3 h-3 text-gray-600" />
                  )}
                  <span className={`text-xs ${
                    comparison.turnsImprovement > 0 ? 'text-green-600' :
                    comparison.turnsImprovement < 0 ? 'text-red-600' : 'text-gray-600'
                  }`}>
                    {comparison.turnsImprovement > 0 ? '+' : ''}{comparison.turnsImprovement}
                  </span>
                </div>
              )}
            </div>

            {/* Quality Score */}
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                {currentMetrics.averageQuality.toFixed(1)}
              </div>
              <div className="text-sm text-gray-600">Avg Quality</div>
              <Progress 
                value={getQualityPercentage(currentMetrics.averageQuality)} 
                className="mt-2"
              />
            </div>

            {/* Scope Failures */}
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                {currentMetrics.scopeFailures}
              </div>
              <div className="text-sm text-gray-600">Scope Failures</div>
              {currentMetrics.scopeFailures > 0 && (
                <AlertTriangle className="w-4 h-4 text-amber-500 mx-auto mt-1" />
              )}
            </div>
          </div>

          {/* Trial Status */}
          <div className="mt-4 flex justify-center">
            <Badge className={getStatusColor(currentMetrics.finalStatus)}>
              {currentMetrics.finalStatus.replace('_', ' ')}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Trial Comparison */}
      {comparison && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {comparison.isImprovement ? (
                <TrendingUp className="w-4 h-4 text-green-600" />
              ) : (
                <TrendingDown className="w-4 h-4 text-red-600" />
              )}
              Trial Comparison
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`p-4 rounded-lg ${
              comparison.isImprovement ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
            }`}>
              <p className={`text-sm ${
                comparison.isImprovement ? 'text-green-700' : 'text-red-700'
              }`}>
                {comparison.summary}
              </p>
            </div>

            {/* Detailed Metrics */}
            <div className="grid grid-cols-2 gap-4 mt-4 text-sm">
              <div>
                <span className="text-gray-600">Quality Change:</span>
                <span className={`ml-2 font-medium ${
                  comparison.qualityImprovement > 0 ? 'text-green-600' : 
                  comparison.qualityImprovement < 0 ? 'text-red-600' : 'text-gray-600'
                }`}>
                  {comparison.qualityImprovement > 0 ? '+' : ''}{comparison.qualityImprovement.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-gray-600">Scope Improvement:</span>
                <span className={`ml-2 font-medium ${
                  comparison.scopeImprovement > 0 ? 'text-green-600' : 
                  comparison.scopeImprovement < 0 ? 'text-red-600' : 'text-gray-600'
                }`}>
                  {comparison.scopeImprovement > 0 ? '+' : ''}{comparison.scopeImprovement}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recovery Analysis */}
      {currentMetrics.recoveryCount > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Recovery Analysis</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">
              Bot recovered from quality degradation <strong>{currentMetrics.recoveryCount}</strong> time(s) during this trial.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}