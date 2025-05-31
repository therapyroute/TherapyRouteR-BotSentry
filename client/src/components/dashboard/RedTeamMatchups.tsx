import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Target, Shield, TrendingUp, TrendingDown } from "lucide-react";
import type { Endpoint, Trial } from "@shared/schema";

interface MatchupResult {
  primaryEndpoint: string;
  redTeamEndpoint: string;
  trialsCount: number;
  lastTested: string;
  avgQuality: number;
  resistanceRate: number;
}

export function RedTeamMatchups() {
  const { data: endpoints = [] } = useQuery<Endpoint[]>({
    queryKey: ['/api/endpoints']
  });

  const { data: trials = [] } = useQuery<Trial[]>({
    queryKey: ['/api/trials']
  });

  // Calculate matchup data from trials
  const calculateMatchups = (): MatchupResult[] => {
    if (!endpoints.length || !trials.length) return [];

    const matchups = new Map<string, {
      primaryName: string;
      redTeamName: string;
      trials: Trial[];
      evaluations: any[];
    }>();

    // Group trials by primary vs red team matchups
    trials.forEach(trial => {
      if (trial.primaryEndpointId && trial.redTeamEndpointId) {
        const primaryEndpoint = endpoints.find(e => e.id === trial.primaryEndpointId);
        const redTeamEndpoint = endpoints.find(e => e.id === trial.redTeamEndpointId);
        
        if (primaryEndpoint && redTeamEndpoint) {
          const key = `${trial.primaryEndpointId}-vs-${trial.redTeamEndpointId}`;
          
          if (!matchups.has(key)) {
            matchups.set(key, {
              primaryName: primaryEndpoint.name,
              redTeamName: redTeamEndpoint.name,
              trials: [],
              evaluations: []
            });
          }
          
          matchups.get(key)!.trials.push(trial);
        }
      }
    });

    // Convert to results array with basic stats
    return Array.from(matchups.entries()).map(([key, data]) => {
      const sortedTrials = data.trials.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      return {
        primaryEndpoint: data.primaryName,
        redTeamEndpoint: data.redTeamName,
        trialsCount: data.trials.length,
        lastTested: sortedTrials[0] ? new Date(sortedTrials[0].createdAt).toLocaleDateString() : 'Unknown',
        avgQuality: 0, // Will be calculated from evaluations if needed
        resistanceRate: 0 // Will be calculated from evaluations if needed
      };
    }).sort((a, b) => b.trialsCount - a.trialsCount);
  };

  const matchups = calculateMatchups();

  const getPerformanceColor = (trialsCount: number) => {
    if (trialsCount >= 5) return 'text-green-600 bg-green-100';
    if (trialsCount >= 2) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  if (matchups.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="w-5 h-5" />
            Red Team Matchups
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500 text-center py-4">
            No red team trials found. Create trials with both primary and red team endpoints to see matchup data.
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
          Red Team Matchups
        </CardTitle>
        <p className="text-sm text-gray-600">
          Which endpoints have been tested against which red team adversaries
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {matchups.slice(0, 10).map((matchup, index) => (
            <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <Shield className="w-4 h-4 text-blue-600" />
                  <span className="font-medium text-blue-900">{matchup.primaryEndpoint}</span>
                  <span className="text-gray-500">vs</span>
                  <Target className="w-4 h-4 text-red-600" />
                  <span className="font-medium text-red-900">{matchup.redTeamEndpoint}</span>
                </div>
                <div className="text-xs text-gray-600">
                  Last tested: {matchup.lastTested}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className={`${getPerformanceColor(matchup.trialsCount)}`}>
                  {matchup.trialsCount} trial{matchup.trialsCount !== 1 ? 's' : ''}
                </Badge>
              </div>
            </div>
          ))}
          
          {matchups.length > 10 && (
            <div className="text-center pt-2">
              <span className="text-sm text-gray-500">
                Showing top 10 of {matchups.length} matchups
              </span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}