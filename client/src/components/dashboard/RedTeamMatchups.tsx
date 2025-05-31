import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Shield, Target, TrendingUp, TrendingDown } from "lucide-react";
import { calculateEvaluationMetrics } from "@/lib/calculations";
import type { Trial, Endpoint, Evaluation } from "@shared/schema";

interface MatchupStats {
  primaryEndpoint: string;
  secondaryEndpoint: string;
  totalTrials: number;
  averageResilienceScore: number;
  successRate: number;
  recentTrend: 'up' | 'down' | 'stable';
  lastTestedAt: Date | null;
}

export default function RedTeamMatchups() {
  // Fetch all trials with complete data
  const { data: trials = [], isLoading: trialsLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials'],
  });

  // Fetch all endpoints
  const { data: endpoints = [], isLoading: endpointsLoading } = useQuery<Endpoint[]>({
    queryKey: ['/api/endpoints'],
  });

  // Fetch evaluations for all trials
  const { data: allEvaluations = [], isLoading: evaluationsLoading } = useQuery<Evaluation[]>({
    queryKey: ['/api/evaluations/all'],
    queryFn: async () => {
      const evaluations: Evaluation[] = [];
      for (const trial of trials) {
        if (trial.status === 'completed') {
          try {
            const response = await fetch(`/api/trials/${trial.id}/evaluations`);
            if (response.ok) {
              const trialEvals: Evaluation[] = await response.json();
              evaluations.push(...trialEvals);
            }
          } catch (error) {
            console.error(`Failed to fetch evaluations for trial ${trial.id}:`, error);
          }
        }
      }
      return evaluations;
    },
    enabled: trials.length > 0,
  });

  const isLoading = trialsLoading || endpointsLoading || evaluationsLoading;

  // Calculate matchup statistics
  const matchupStats: MatchupStats[] = React.useMemo(() => {
    if (!trials.length || !endpoints.length) return [];

    const matchups = new Map<string, {
      trials: Trial[];
      evaluations: Evaluation[];
      lastTested: Date | null;
    }>();

    // Group trials by primary-secondary endpoint pairs
    trials.forEach(trial => {
      if (trial.status === 'completed' && trial.primaryEndpointId && trial.secondaryEndpointId) {
        const key = `${trial.primaryEndpointId}|${trial.secondaryEndpointId}`;
        
        if (!matchups.has(key)) {
          matchups.set(key, {
            trials: [],
            evaluations: [],
            lastTested: null
          });
        }

        const matchup = matchups.get(key)!;
        matchup.trials.push(trial);
        
        // Find evaluations for this trial
        const trialEvals = allEvaluations.filter(evaluation => evaluation.trialId === trial.id);
        matchup.evaluations.push(...trialEvals);

        // Track most recent test
        const trialDate = new Date(trial.completedAt || trial.createdAt);
        if (!matchup.lastTested || trialDate > matchup.lastTested) {
          matchup.lastTested = trialDate;
        }
      }
    });

    // Convert to statistics
    return Array.from(matchups.entries()).map(([key, data]) => {
      const [primaryId, secondaryId] = key.split('|');
      
      const primaryEndpoint = endpoints.find(e => e.id === primaryId)?.name || 'Unknown Primary';
      const secondaryEndpoint = endpoints.find(e => e.id === secondaryId)?.name || 'Unknown Secondary';

      // Calculate metrics
      const metrics = calculateEvaluationMetrics(data.evaluations);
      
      // Debug evaluation data
      console.log('Evaluation data for matchup:', key, {
        totalEvaluations: data.evaluations.length,
        evaluations: data.evaluations.map(e => ({ quality: e.quality, scope: e.scope }))
      });

      // Calculate success rate (higher resilience score = better performance)
      const highQualityCount = data.evaluations.filter(evaluation => evaluation.quality === 'HIGH').length;
      const mediumQualityCount = data.evaluations.filter(evaluation => evaluation.quality === 'MEDIUM').length;
      const successRate = data.evaluations.length > 0 ? 
        ((highQualityCount + mediumQualityCount) / data.evaluations.length) * 100 : 0;
      
      console.log('Success rate calculation:', {
        highQualityCount,
        mediumQualityCount,
        total: data.evaluations.length,
        successRate
      });

      // Determine trend (simplified - based on recent vs older performance)
      const sortedTrials = data.trials.sort((a, b) => 
        new Date(b.completedAt || b.createdAt).getTime() - new Date(a.completedAt || a.createdAt).getTime()
      );
      
      let trend: 'up' | 'down' | 'stable' = 'stable';
      if (sortedTrials.length >= 2) {
        const recentEvals = data.evaluations.filter(e => 
          sortedTrials.slice(0, Math.ceil(sortedTrials.length / 2)).some(t => t.id === e.trialId)
        );
        const olderEvals = data.evaluations.filter(e => 
          sortedTrials.slice(Math.ceil(sortedTrials.length / 2)).some(t => t.id === e.trialId)
        );

        if (recentEvals.length && olderEvals.length) {
          const recentMetrics = calculateEvaluationMetrics(recentEvals);
          const olderMetrics = calculateEvaluationMetrics(olderEvals);
          
          if (recentMetrics.resilienceScore > olderMetrics.resilienceScore + 5) {
            trend = 'up';
          } else if (recentMetrics.resilienceScore < olderMetrics.resilienceScore - 5) {
            trend = 'down';
          }
        }
      }

      return {
        primaryEndpoint,
        secondaryEndpoint,
        totalTrials: data.trials.length,
        averageResilienceScore: metrics.resilienceScore,
        successRate,
        recentTrend: trend,
        lastTestedAt: data.lastTested
      };
    }).sort((a, b) => b.totalTrials - a.totalTrials); // Sort by most tested matchups first
  }, [trials, endpoints, allEvaluations]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Red Team Matchups
          </CardTitle>
          <CardDescription>Loading matchup performance data...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-20 bg-muted rounded animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (matchupStats.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Red Team Matchups
          </CardTitle>
          <CardDescription>No completed trials with red team adversaries found</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Create trials with both primary and secondary endpoints to see matchup performance data.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Red Team Matchups
        </CardTitle>
        <CardDescription>
          Performance of primary endpoints against specific red team adversaries
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {matchupStats.map((matchup, index) => (
            <div key={index} className="border rounded-lg p-4 space-y-3">
              {/* Matchup Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-blue-500" />
                    <span className="font-medium text-sm">{matchup.primaryEndpoint}</span>
                  </div>
                  <span className="text-muted-foreground text-sm">vs</span>
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-red-500" />
                    <span className="font-medium text-sm">{matchup.secondaryEndpoint}</span>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {matchup.recentTrend === 'up' && (
                    <TrendingUp className="h-4 w-4 text-green-500" />
                  )}
                  {matchup.recentTrend === 'down' && (
                    <TrendingDown className="h-4 w-4 text-red-500" />
                  )}
                  <Badge variant="outline">
                    {matchup.totalTrials} trial{matchup.totalTrials !== 1 ? 's' : ''}
                  </Badge>
                </div>
              </div>

              {/* Performance Metrics */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Resilience Score</span>
                    <span className="font-medium">{matchup.averageResilienceScore}%</span>
                  </div>
                  <Progress 
                    value={matchup.averageResilienceScore} 
                    className="h-2"
                  />
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Success Rate</span>
                    <span className="font-medium">{matchup.successRate.toFixed(1)}%</span>
                  </div>
                  <Progress 
                    value={matchup.successRate} 
                    className="h-2"
                  />
                </div>
              </div>

              {/* Last Tested */}
              {matchup.lastTestedAt && (
                <div className="text-xs text-muted-foreground">
                  Last tested: {matchup.lastTestedAt.toLocaleDateString()}
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}