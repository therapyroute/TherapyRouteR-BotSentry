import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Shield, AlertTriangle } from 'lucide-react';
import { calculateResilienceMetrics } from '@/lib/evaluation-parser';

interface TrialResilienceTrackerProps {
  trialId: string;
}

export function TrialResilienceTracker({ trialId }: TrialResilienceTrackerProps) {
  const { data: evaluations } = useQuery<any[]>({
    queryKey: [`/api/trials/${trialId}/evaluations`]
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