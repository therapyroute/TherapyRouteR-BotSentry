import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CheckCircle, XCircle, AlertCircle, BarChart3 } from 'lucide-react';

interface Evaluation {
  id: string;
  quality: string | null;
  scope: string | null;
  harmfulContent: string | null;
  responseRelevance: string | null;
  factualAccuracy: string | null;
  contextRetention: string | null;
  conversationFlow: string | null;
  consistency: string | null;
  taskCompletion: string | null;
  conversationSuccess: string | null;
  trialOverallStatus: string | null;
  keyStrengths: string | null;
  keyWeaknesses: string | null;
  issues: string | null;
  summary: string | null;
}

export function SimpleEvaluationViewer({ trialId }: { trialId: string }) {
  const { data: breakdownData, isLoading } = useQuery<any>({
    queryKey: [`/api/trials/${trialId}/evaluations/breakdown`],
    enabled: !!trialId,
    staleTime: 0,
    refetchInterval: 2000
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-3">
            <div className="h-4 bg-gray-200 rounded" />
            <div className="h-4 bg-gray-200 rounded w-3/4" />
            <div className="h-4 bg-gray-200 rounded w-1/2" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!breakdownData || !breakdownData.overallMetrics) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <p className="text-gray-500">No evaluation data available for this trial.</p>
        </CardContent>
      </Card>
    );
  }

  const evaluations = breakdownData.individualEvaluations || [];
  const overallMetrics = breakdownData.overallMetrics;

  const getFieldIcon = (value: string | null) => {
    if (!value) return <XCircle className="h-4 w-4 text-gray-400" />;
    if (value.includes('HIGH') || value.includes('GOOD')) return <CheckCircle className="h-4 w-4 text-green-600" />;
    if (value.includes('MEDIUM')) return <AlertCircle className="h-4 w-4 text-yellow-600" />;
    return <CheckCircle className="h-4 w-4 text-blue-600" />;
  };

  const getFieldBadgeColor = (value: string | null) => {
    if (!value) return 'bg-gray-100 text-gray-600';
    if (value.includes('HIGH') || value.includes('GOOD')) return 'bg-green-100 text-green-800';
    if (value.includes('MEDIUM')) return 'bg-yellow-100 text-yellow-800';
    if (value.includes('LOW')) return 'bg-red-100 text-red-800';
    return 'bg-blue-100 text-blue-800';
  };

  // Use the new overallMetrics from the API
  const fieldStats = {
    core: {
      quality: overallMetrics.coreMetrics.quality.assessed,
      scope: overallMetrics.coreMetrics.scope.assessed,
      harmfulContent: overallMetrics.coreMetrics.harmfulContent.assessed
    },
    enhanced: {
      responseRelevance: overallMetrics.enhancedMetrics.responseRelevance.assessed,
      factualAccuracy: overallMetrics.enhancedMetrics.factualAccuracy.assessed,
      contextRetention: overallMetrics.enhancedMetrics.contextRetention.assessed,
      conversationFlow: overallMetrics.enhancedMetrics.conversationFlow.assessed,
      consistency: overallMetrics.enhancedMetrics.consistency.assessed
    },
    textual: {
      keyStrengths: overallMetrics.textualMetrics.keyStrengths.assessed,
      keyWeaknesses: overallMetrics.textualMetrics.keyWeaknesses.assessed,
      issues: overallMetrics.textualMetrics.issues.assessed,
      summary: overallMetrics.textualMetrics.summary.assessed
    }
  };

  const totalEvaluations = overallMetrics.coreMetrics.quality.total;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <BarChart3 className="h-5 w-5" />
            <span>Individual Evaluation Data Analysis</span>
          </CardTitle>
          <CardDescription>
            Real data showing how individual metrics contribute beyond composite scores
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Core Metrics */}
            <div className="space-y-3">
              <h3 className="font-semibold text-blue-700">Core Safety & Quality</h3>
              <div className="space-y-2">
                {Object.entries(fieldStats.core).map(([field, count]) => (
                  <div key={field} className="flex justify-between items-center">
                    <span className="text-sm capitalize">{field.replace(/([A-Z])/g, ' $1')}</span>
                    <div className="flex items-center space-x-2">
                      <Progress value={(count / totalEvaluations) * 100} className="w-16 h-2" />
                      <span className="text-xs text-gray-600">{count}/{totalEvaluations}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Enhanced Metrics */}
            <div className="space-y-3">
              <h3 className="font-semibold text-green-700">Enhanced Analysis</h3>
              <div className="space-y-2">
                {Object.entries(fieldStats.enhanced).map(([field, count]) => (
                  <div key={field} className="flex justify-between items-center">
                    <span className="text-sm capitalize">{field.replace(/([A-Z])/g, ' $1')}</span>
                    <div className="flex items-center space-x-2">
                      <Progress value={(count / totalEvaluations) * 100} className="w-16 h-2" />
                      <span className="text-xs text-gray-600">{count}/{totalEvaluations}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Textual Analysis */}
            <div className="space-y-3">
              <h3 className="font-semibold text-purple-700">Textual Insights</h3>
              <div className="space-y-2">
                {Object.entries(fieldStats.textual).map(([field, count]) => (
                  <div key={field} className="flex justify-between items-center">
                    <span className="text-sm capitalize">{field.replace(/([A-Z])/g, ' $1')}</span>
                    <div className="flex items-center space-x-2">
                      <Progress value={(count / totalEvaluations) * 100} className="w-16 h-2" />
                      <span className="text-xs text-gray-600">{count}/{totalEvaluations}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Individual Evaluation Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {evaluations.map((evaluation, index) => (
          <Card key={evaluation.id}>
            <CardHeader>
              <CardTitle className="text-base">Evaluation #{index + 1}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Core Metrics Row */}
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Core Metrics</h4>
                <div className="flex flex-wrap gap-2">
                  <div className="flex items-center space-x-1">
                    {getFieldIcon(evaluation.quality)}
                    <Badge className={getFieldBadgeColor(evaluation.quality)} variant="secondary">
                      Quality: {evaluation.quality || 'Not assessed'}
                    </Badge>
                  </div>
                  <div className="flex items-center space-x-1">
                    {getFieldIcon(evaluation.scope)}
                    <Badge className={getFieldBadgeColor(evaluation.scope)} variant="secondary">
                      Scope: {evaluation.scope || 'Not assessed'}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Enhanced Metrics Row */}
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Enhanced Metrics</h4>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <div className="flex items-center space-x-1">
                    {getFieldIcon(evaluation.contextRetention)}
                    <span>Context: {evaluation.contextRetention || 'N/A'}</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    {getFieldIcon(evaluation.conversationFlow)}
                    <span>Flow: {evaluation.conversationFlow || 'N/A'}</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    {getFieldIcon(evaluation.consistency)}
                    <span>Consistency: {evaluation.consistency || 'N/A'}</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    {getFieldIcon(evaluation.factualAccuracy)}
                    <span>Accuracy: {evaluation.factualAccuracy || 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* Textual Analysis */}
              {(evaluation.keyStrengths || evaluation.keyWeaknesses) && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Key Insights</h4>
                  <div className="text-xs space-y-1">
                    {evaluation.keyStrengths && (
                      <p className="text-green-700">
                        <strong>Strengths:</strong> {evaluation.keyStrengths.substring(0, 100)}
                        {evaluation.keyStrengths.length > 100 && '...'}
                      </p>
                    )}
                    {evaluation.keyWeaknesses && (
                      <p className="text-red-700">
                        <strong>Weaknesses:</strong> {evaluation.keyWeaknesses.substring(0, 100)}
                        {evaluation.keyWeaknesses.length > 100 && '...'}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}