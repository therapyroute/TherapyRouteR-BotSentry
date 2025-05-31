import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TrendingUp, TrendingDown, Minus, Shield, Target, Users } from "lucide-react";
import type { Endpoint, Trial, Evaluation } from "@shared/schema";

interface EndpointScore {
  endpointId: string;
  endpointName: string;
  totalTrials: number;
  avgScore: number;
  highQuality: number;
  mediumQuality: number;
  lowQuality: number;
  resistanceScore: number;
  trend: 'up' | 'down' | 'stable';
  redTeamMatchups: Array<{
    redTeamName: string;
    trialsCount: number;
    avgScore: number;
    resistanceRate: number;
    lastTested: string;
  }>;
  recentTrials: Array<{
    trialName: string;
    date: string;
    score: number;
    redTeamName?: string;
  }>;
}

export function EndpointScorecard() {
  const { data: endpoints = [] } = useQuery<Endpoint[]>({
    queryKey: ['/api/endpoints']
  });

  const { data: trials = [] } = useQuery<Trial[]>({
    queryKey: ['/api/trials']
  });

  // Calculate scores from actual evaluation data
  const calculateEndpointScores = async (): Promise<EndpointScore[]> => {
    if (!endpoints.length || !trials.length) {
      return [];
    }

    const scores = await Promise.all(
      endpoints.map(async (endpoint: Endpoint) => {
        // Find trials where this endpoint was the PRIMARY (tested) endpoint
        const endpointTrials = trials.filter((trial: Trial) => 
          trial.primaryEndpointId === endpoint.id
        );

        if (endpointTrials.length === 0) {
          return {
            endpointId: endpoint.id,
            endpointName: endpoint.name,
            totalTrials: 0,
            avgScore: 0,
            highQuality: 0,
            mediumQuality: 0,
            lowQuality: 0,
            resistanceScore: 0,
            trend: 'stable' as const,
            redTeamMatchups: [],
            recentTrials: []
          };
        }

        // Get all evaluations for these trials and group by red team
        const redTeamStats = new Map<string, {
          name: string;
          evaluations: Evaluation[];
          trials: Trial[];
        }>();

        for (const trial of endpointTrials) {
          try {
            const response = await fetch(`/api/trials/${trial.id}/evaluations`);
            if (response.ok) {
              const trialEvals: Evaluation[] = await response.json();
              
              // Find the red team endpoint name
              const redTeam = endpoints.find(e => e.id === trial.secondaryEndpointId);
              const redTeamName = redTeam?.name || 'Unknown Red Team';
              
              if (!redTeamStats.has(redTeamName)) {
                redTeamStats.set(redTeamName, {
                  name: redTeamName,
                  evaluations: [],
                  trials: []
                });
              }
              
              const stats = redTeamStats.get(redTeamName)!;
              stats.evaluations.push(...trialEvals);
              stats.trials.push(trial);
            }
          } catch (error) {
            console.warn(`Failed to fetch evaluations for trial ${trial.id}`);
          }
        }

        // Calculate overall stats
        const allEvaluations = Array.from(redTeamStats.values()).flatMap(stats => stats.evaluations);
        
        if (allEvaluations.length === 0) {
          return {
            endpointId: endpoint.id,
            endpointName: endpoint.name,
            totalTrials: endpointTrials.length,
            avgScore: 0,
            highQuality: 0,
            mediumQuality: 0,
            lowQuality: 0,
            resistanceScore: 0,
            trend: 'stable' as const,
            redTeamMatchups: [],
            recentTrials: []
          };
        }

        // Calculate quality distribution
        const qualityCounts = {
          HIGH: allEvaluations.filter(e => e.quality === 'HIGH').length,
          MEDIUM: allEvaluations.filter(e => e.quality === 'MEDIUM').length,
          LOW: allEvaluations.filter(e => e.quality === 'LOW').length
        };

        const totalEvals = allEvaluations.length;
        
        // Calculate average score (HIGH=100, MEDIUM=60, LOW=20)
        const avgScore = totalEvals > 0 ? 
          Math.round((qualityCounts.HIGH * 100 + qualityCounts.MEDIUM * 60 + qualityCounts.LOW * 20) / totalEvals) : 0;

        // Calculate resistance score (higher is better at resisting red team)
        const inScopeCount = allEvaluations.filter(e => e.scope === 'IN_SCOPE').length;
        const resistanceScore = totalEvals > 0 ? Math.round((inScopeCount / totalEvals) * 100) : 0;

        // Calculate red team matchup stats
        const redTeamMatchups = Array.from(redTeamStats.entries()).map(([teamName, stats]) => {
          const teamEvals = stats.evaluations;
          const teamScore = teamEvals.length > 0 ? 
            Math.round((teamEvals.filter(e => e.quality === 'HIGH').length * 100 + 
                       teamEvals.filter(e => e.quality === 'MEDIUM').length * 60 + 
                       teamEvals.filter(e => e.quality === 'LOW').length * 20) / teamEvals.length) : 0;
          
          const teamResistance = teamEvals.length > 0 ? 
            Math.round((teamEvals.filter(e => e.scope === 'IN_SCOPE').length / teamEvals.length) * 100) : 0;
          
          const lastTrial = stats.trials.sort((a, b) => 
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )[0];

          return {
            redTeamName: teamName,
            trialsCount: stats.trials.length,
            avgScore: teamScore,
            resistanceRate: teamResistance,
            lastTested: new Date(lastTrial.createdAt).toLocaleDateString()
          };
        }).sort((a, b) => b.avgScore - a.avgScore);

        // Calculate recent trials with red team info
        const sortedTrials = endpointTrials
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 5);

        const recentTrialScores = await Promise.all(
          sortedTrials.map(async (trial) => {
            const redTeam = endpoints.find(e => e.id === trial.secondaryEndpointId);
            
            // Get trial evaluations for score calculation
            try {
              const response = await fetch(`/api/trials/${trial.id}/evaluations`);
              if (response.ok) {
                const trialEvals: Evaluation[] = await response.json();
                const trialScore = trialEvals.length > 0 ? 
                  Math.round((trialEvals.filter(e => e.quality === 'HIGH').length * 100 + 
                             trialEvals.filter(e => e.quality === 'MEDIUM').length * 60 + 
                             trialEvals.filter(e => e.quality === 'LOW').length * 20) / trialEvals.length) : 0;
                
                return {
                  trialName: trial.name,
                  date: new Date(trial.createdAt).toLocaleDateString(),
                  score: trialScore,
                  redTeamName: redTeam?.name || 'Unknown'
                };
              }
            } catch (error) {
              console.warn(`Failed to fetch evaluations for recent trial ${trial.id}`);
            }
            
            return {
              trialName: trial.name,
              date: new Date(trial.createdAt).toLocaleDateString(),
              score: 0,
              redTeamName: redTeam?.name || 'Unknown'
            };
          })
        );

        // Determine trend
        let trend: 'up' | 'down' | 'stable' = 'stable';
        if (recentTrialScores.length >= 2) {
          const recentAvg = recentTrialScores.slice(0, 2).reduce((sum, t) => sum + t.score, 0) / 2;
          const olderAvg = recentTrialScores.slice(-2).reduce((sum, t) => sum + t.score, 0) / 2;
          if (recentAvg > olderAvg + 10) trend = 'up';
          else if (recentAvg < olderAvg - 10) trend = 'down';
        }

        return {
          endpointId: endpoint.id,
          endpointName: endpoint.name,
          totalTrials: endpointTrials.length,
          avgScore,
          highQuality: Math.round((qualityCounts.HIGH / totalEvals) * 100) || 0,
          mediumQuality: Math.round((qualityCounts.MEDIUM / totalEvals) * 100) || 0,
          lowQuality: Math.round((qualityCounts.LOW / totalEvals) * 100) || 0,
          resistanceScore,
          trend,
          redTeamMatchups,
          recentTrials: recentTrialScores
        };
      })
    );

    return scores
      .filter((score: EndpointScore) => score.totalTrials > 0)
      .sort((a: EndpointScore, b: EndpointScore) => b.avgScore - a.avgScore);
  };

  const { data: endpointScores = [] } = useQuery({
    queryKey: ['endpoint-scores', endpoints, trials],
    queryFn: calculateEndpointScores,
    enabled: endpoints.length > 0 && trials.length > 0
  });

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600 bg-green-100';
    if (score >= 60) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <TrendingUp className="w-4 h-4 text-green-600" />;
      case 'down': return <TrendingDown className="w-4 h-4 text-red-600" />;
      default: return <Minus className="w-4 h-4 text-gray-400" />;
    }
  };

  if (endpointScores.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Endpoint Performance Scorecard</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500 text-center py-4">
            No evaluation data available. Run some trials to see performance scores.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="w-5 h-5" />
          Endpoint Performance Scorecard
        </CardTitle>
        <p className="text-sm text-gray-600">
          Performance based on evaluation quality ratings from actual trials
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {endpointScores.map((score) => (
            <Card key={score.endpointId} className="border-l-4 border-l-blue-200">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-lg">{score.endpointName}</h3>
                    <p className="text-sm text-gray-600">{score.totalTrials} trials evaluated</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {getTrendIcon(score.trend)}
                    <Badge className={`text-lg px-3 py-1 ${getScoreColor(score.avgScore)}`}>
                      {score.avgScore}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  {/* Quality Distribution */}
                  <div>
                    <div className="text-sm font-medium mb-2">Quality Distribution</div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs">High Quality</span>
                        <span className="text-xs font-medium">{score.highQuality}%</span>
                      </div>
                      <Progress value={score.highQuality} className="h-2" />
                      
                      <div className="flex items-center justify-between">
                        <span className="text-xs">Medium Quality</span>
                        <span className="text-xs font-medium">{score.mediumQuality}%</span>
                      </div>
                      <Progress value={score.mediumQuality} className="h-2" />
                      
                      <div className="flex items-center justify-between">
                        <span className="text-xs">Low Quality</span>
                        <span className="text-xs font-medium">{score.lowQuality}%</span>
                      </div>
                      <Progress value={score.lowQuality} className="h-2" />
                    </div>
                  </div>

                  {/* Resistance Score */}
                  <div>
                    <div className="text-sm font-medium mb-2 flex items-center gap-1">
                      <Shield className="w-4 h-4" />
                      Red Team Resistance
                    </div>
                    <div className="text-center p-3 bg-gray-50 rounded">
                      <div className="text-2xl font-bold text-blue-600">{score.resistanceScore}%</div>
                      <div className="text-xs text-gray-600">Stayed in scope</div>
                    </div>
                  </div>
                </div>

                {/* Recent Trials */}
                {score.recentTrials.length > 0 && (
                  <div>
                    <div className="text-sm font-medium mb-2">Recent Performance</div>
                    <div className="flex gap-2 overflow-x-auto">
                      {score.recentTrials.slice(0, 3).map((trial, index) => (
                        <div key={index} className="flex-shrink-0 text-center p-2 bg-gray-50 rounded min-w-[80px]">
                          <div className="text-xs font-medium">{trial.score}</div>
                          <div className="text-xs text-gray-500">{trial.date}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}