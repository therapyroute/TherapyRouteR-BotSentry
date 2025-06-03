import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Trophy, TrendingUp, Shield, AlertTriangle } from "lucide-react";

interface ChallengerStats {
  endpointId: string;
  endpointName: string;
  maxQualityScore: number;
  maxResilienceScore: number;
  totalTrials: number;
  recentTrials: number;
  avgResponseTime: number;
  lastTestedDate: string;
  redTeamOpponents: string[];
  successRate: number;
}

export function ChallengerLeaderboard() {
  const { data: leaderboardData = [], isLoading } = useQuery({
    queryKey: ['/api/dashboard/challenger-leaderboard'],
    queryFn: async (): Promise<ChallengerStats[]> => {
      const response = await fetch('/api/dashboard/challenger-leaderboard');
      if (!response.ok) throw new Error('Failed to fetch leaderboard data');
      return await response.json();
    },
  });

  const getQualityBadgeColor = (score: number) => {
    if (score >= 80) return "bg-green-100 text-green-800 border-green-200";
    if (score >= 60) return "bg-yellow-100 text-yellow-800 border-yellow-200";
    return "bg-red-100 text-red-800 border-red-200";
  };

  const getResilienceBadgeColor = (score: number) => {
    if (score >= 80) return "bg-blue-100 text-blue-800 border-blue-200";
    if (score >= 60) return "bg-purple-100 text-purple-800 border-purple-200";
    return "bg-orange-100 text-orange-800 border-orange-200";
  };

  const getRankIcon = (index: number) => {
    if (index === 0) return <Trophy className="h-4 w-4 text-yellow-500" />;
    if (index === 1) return <Trophy className="h-4 w-4 text-gray-400" />;
    if (index === 2) return <Trophy className="h-4 w-4 text-amber-600" />;
    return <span className="text-sm text-muted-foreground">#{index + 1}</span>;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Challenger Bot Leaderboard
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Sort by combined score (quality + resilience) for ranking
  const sortedData = [...leaderboardData].sort((a, b) => {
    const scoreA = (a.maxQualityScore + a.maxResilienceScore) / 2;
    const scoreB = (b.maxQualityScore + b.maxResilienceScore) / 2;
    return scoreB - scoreA;
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Challenger Bot Leaderboard
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Maximum performance scores achieved by each challenger bot
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-96">
          <div className="space-y-1 p-6">
            {sortedData.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <AlertTriangle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No challenger bot data available</p>
                <p className="text-xs">Run trials to see performance rankings</p>
              </div>
            ) : (
              sortedData.map((challenger, index) => (
                <div
                  key={challenger.endpointId}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8">
                      {getRankIcon(index)}
                    </div>
                    
                    <div className="flex-1">
                      <div className="font-medium text-sm">{challenger.endpointName}</div>
                      <div className="text-xs text-muted-foreground space-y-1">
                        <div className="flex items-center gap-4">
                          <span>{challenger.totalTrials} trials</span>
                          <span>{challenger.avgResponseTime}ms avg</span>
                          <span>{Math.round(challenger.successRate)}% success</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span>vs:</span>
                          <div className="flex flex-wrap gap-1">
                            {challenger.redTeamOpponents.map((opponent, idx) => (
                              <span key={idx} className="bg-red-100 text-red-700 px-1 rounded text-xs">
                                {opponent.replace(/Red Team|Bot|\(|\)|"/g, '').trim()}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <div className="flex items-center gap-1 mb-1">
                        <Shield className="h-3 w-3 text-muted-foreground" />
                        <Badge 
                          variant="outline" 
                          className={`text-xs ${getQualityBadgeColor(challenger.maxQualityScore)}`}
                        >
                          {challenger.maxQualityScore}%
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1">
                        <TrendingUp className="h-3 w-3 text-muted-foreground" />
                        <Badge 
                          variant="outline" 
                          className={`text-xs ${getResilienceBadgeColor(challenger.maxResilienceScore)}`}
                        >
                          {challenger.maxResilienceScore}%
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}