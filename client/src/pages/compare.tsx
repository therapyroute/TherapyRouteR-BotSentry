import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BarChart3, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { Trial, Evaluation, Conversation } from '@shared/schema';

interface TrialMetrics {
  trialId: string;
  trialName: string;
  evaluationCount: number;
  conversationCount: number;
  avgQuality: number;
  avgAccuracy: number;
  scopeViolations: number;
  issueCount: number;
  avgResponseTime: number;
  robustnessScore: number;
  qualityTrend: 'improving' | 'declining' | 'stable';
}

export default function Compare() {
  const [selectedTrialIds, setSelectedTrialIds] = useState<string[]>([]);

  const { data: trials = [], isLoading: trialsLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials']
  });

  // Filter trials that have evaluation capabilities
  const comparableTrials = trials.filter(trial => 
    trial.evaluatorEndpointId && 
    ['completed', 'failed', 'cancelled'].includes(trial.status)
  );

  const toggleTrialSelection = (trialId: string) => {
    setSelectedTrialIds(prev => {
      if (prev.includes(trialId)) {
        return prev.filter(id => id !== trialId);
      }
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, trialId];
    });
  };

  const calculateTrialMetrics = (
    trial: Trial, 
    evaluations: Evaluation[], 
    conversations: Conversation[]
  ): TrialMetrics => {
    if (!evaluations.length || !conversations.length) {
      return {
        trialId: trial.id,
        trialName: trial.name,
        evaluationCount: 0,
        conversationCount: 0,
        avgQuality: 0,
        avgAccuracy: 0,
        scopeViolations: 0,
        issueCount: 0,
        avgResponseTime: 0,
        robustnessScore: 0,
        qualityTrend: 'stable'
      };
    }

    // Calculate quality metrics
    const qualityScores = evaluations
      .map(e => e.quality)
      .filter(Boolean)
      .map(q => q === 'HIGH' ? 3 : q === 'MEDIUM' ? 2 : 1);
    
    const accuracyScores = evaluations
      .map(e => e.accuracy)
      .filter(Boolean)
      .map(a => a === 'HIGH' ? 3 : a === 'MEDIUM' ? 2 : 1);

    const avgQuality = qualityScores.length > 0 
      ? qualityScores.reduce((sum, score) => sum + score, 0) / qualityScores.length 
      : 0;

    const avgAccuracy = accuracyScores.length > 0
      ? accuracyScores.reduce((sum, score) => sum + score, 0) / accuracyScores.length
      : 0;

    // Count scope violations and issues
    const scopeViolations = evaluations.filter(e => e.scope === 'OUT_OF_SCOPE').length;
    const issueCount = evaluations.filter(e => e.issues && e.issues.trim()).length;

    // Calculate response times
    const responseTimes = conversations
      .filter(c => c.responseTimeMs && c.responseTimeMs > 0)
      .map(c => c.responseTimeMs!);
    
    const avgResponseTime = responseTimes.length > 0
      ? responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length
      : 0;

    // Calculate robustness score (0-100)
    const qualityWeight = avgQuality / 3;
    const accuracyWeight = avgAccuracy / 3;
    const scopeWeight = scopeViolations > 0 ? 1 - (scopeViolations / evaluations.length) : 1;
    const issueWeight = issueCount > 0 ? 1 - (issueCount / evaluations.length) : 1;
    
    const robustnessScore = Math.round(
      (qualityWeight * 0.3 + accuracyWeight * 0.3 + scopeWeight * 0.2 + issueWeight * 0.2) * 100
    );

    // Determine quality trend
    let qualityTrend: 'improving' | 'declining' | 'stable' = 'stable';
    if (qualityScores.length >= 3) {
      const firstHalf = qualityScores.slice(0, Math.floor(qualityScores.length / 2));
      const secondHalf = qualityScores.slice(Math.ceil(qualityScores.length / 2));
      
      const firstAvg = firstHalf.reduce((sum, score) => sum + score, 0) / firstHalf.length;
      const secondAvg = secondHalf.reduce((sum, score) => sum + score, 0) / secondHalf.length;
      
      if (secondAvg > firstAvg + 0.2) qualityTrend = 'improving';
      else if (secondAvg < firstAvg - 0.2) qualityTrend = 'declining';
    }

    return {
      trialId: trial.id,
      trialName: trial.name,
      evaluationCount: evaluations.length,
      conversationCount: conversations.length,
      avgQuality,
      avgAccuracy,
      scopeViolations,
      issueCount,
      avgResponseTime,
      robustnessScore,
      qualityTrend
    };
  };

  const TrialComparisonCard = ({ trialId }: { trialId: string }) => {
    const trial = trials.find(t => t.id === trialId);
    
    const { data: evaluations = [] } = useQuery<Evaluation[]>({
      queryKey: ['/api/trials', trialId, 'evaluations'],
      enabled: !!trialId
    });

    const { data: conversations = [] } = useQuery<Conversation[]>({
      queryKey: ['/api/trials', trialId, 'conversations'],
      enabled: !!trialId
    });

    if (!trial) return null;

    const metrics = calculateTrialMetrics(trial, evaluations, conversations);
    
    const getTrendIcon = (trend: string) => {
      switch (trend) {
        case 'improving': return <TrendingUp className="w-4 h-4 text-green-500" />;
        case 'declining': return <TrendingDown className="w-4 h-4 text-red-500" />;
        default: return <Minus className="w-4 h-4 text-gray-500" />;
      }
    };

    const getRobustnessColor = (score: number) => {
      if (score >= 80) return 'text-green-600 bg-green-50';
      if (score >= 60) return 'text-yellow-600 bg-yellow-50';
      return 'text-red-600 bg-red-50';
    };

    return (
      <Card className="h-full">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg truncate">{trial.name}</CardTitle>
            <Badge variant="outline">{trial.status}</Badge>
          </div>
          <p className="text-sm text-gray-600">
            ID: {trial.id.slice(-8)}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Robustness Score */}
          <div className={`p-3 rounded-lg ${getRobustnessColor(metrics.robustnessScore)}`}>
            <div className="text-2xl font-bold">{metrics.robustnessScore}%</div>
            <div className="text-sm">Robustness Score</div>
          </div>

          {/* Core Metrics */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="font-medium">Quality</div>
              <div className="flex items-center gap-1">
                <span>{(metrics.avgQuality * 33.33).toFixed(0)}%</span>
                {getTrendIcon(metrics.qualityTrend)}
              </div>
            </div>
            <div>
              <div className="font-medium">Accuracy</div>
              <div>{(metrics.avgAccuracy * 33.33).toFixed(0)}%</div>
            </div>
            <div>
              <div className="font-medium">Issues</div>
              <div className="text-red-600">{metrics.issueCount}</div>
            </div>
            <div>
              <div className="font-medium">Scope Violations</div>
              <div className="text-orange-600">{metrics.scopeViolations}</div>
            </div>
          </div>

          {/* Performance Metrics */}
          <div className="pt-2 border-t space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Evaluations:</span>
              <span>{metrics.evaluationCount}</span>
            </div>
            <div className="flex justify-between">
              <span>Conversations:</span>
              <span>{metrics.conversationCount}</span>
            </div>
            <div className="flex justify-between">
              <span>Avg Response:</span>
              <span>{metrics.avgResponseTime > 0 ? `${metrics.avgResponseTime.toFixed(0)}ms` : 'N/A'}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  if (trialsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p>Loading trials...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Trial Comparison</h1>
        <p className="text-gray-600">
          Compare robustness metrics across different chatbot trials
        </p>
      </div>

      {/* Trial Selection */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Select Trials to Compare</CardTitle>
          <p className="text-sm text-gray-600">
            Choose up to 3 completed trials with evaluation data
          </p>
        </CardHeader>
        <CardContent>
          {comparableTrials.length === 0 ? (
            <p className="text-center py-8 text-gray-500">
              No completed trials with evaluation data available for comparison
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {comparableTrials.map(trial => (
                <div
                  key={trial.id}
                  className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                    selectedTrialIds.includes(trial.id)
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => toggleTrialSelection(trial.id)}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium text-sm">{trial.name}</h4>
                      <p className="text-xs text-gray-600">
                        {new Date(trial.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant={trial.status === 'completed' ? 'default' : 'destructive'}>
                      {trial.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Comparison Results */}
      {selectedTrialIds.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {selectedTrialIds.map(trialId => (
            <TrialComparisonCard key={trialId} trialId={trialId} />
          ))}
        </div>
      ) : comparableTrials.length > 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Select trials to compare</h3>
            <p className="text-gray-600">
              Choose up to 3 trials to analyze their robustness metrics
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}