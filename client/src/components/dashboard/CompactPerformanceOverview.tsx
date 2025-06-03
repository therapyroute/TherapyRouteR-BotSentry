import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Trophy, Shield, Target, Clock } from "lucide-react";

interface ChallengerStats {
  endpointId: string;
  endpointName: string;
  maxQualityScore: number;
  maxResilienceScore: number;
  totalTrials: number;
  avgResponseTime: number;
  lastTestedDate: string;
  redTeamOpponents: string[];
  successRate: number;
}

export function CompactPerformanceOverview() {
  const { data: leaderboardData = [], isLoading } = useQuery({
    queryKey: ['/api/dashboard/challenger-leaderboard'],
    queryFn: async (): Promise<ChallengerStats[]> => {
      const response = await fetch('/api/dashboard/challenger-leaderboard');
      if (!response.ok) throw new Error('Failed to fetch performance data');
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

  const formatResponseTime = (ms: number) => {
    if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
    return `${ms.toFixed(0)}ms`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Challenger Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="h-16 bg-gray-200 rounded-lg"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const sortedData = [...leaderboardData].sort((a, b) => {
    const scoreA = (a.maxQualityScore + a.maxResilienceScore) / 2;
    const scoreB = (b.maxQualityScore + b.maxResilienceScore) / 2;
    return scoreB - scoreA;
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Challenger Performance
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px]">
          <div className="space-y-3">
            {sortedData.map((challenger, index) => (
              <div
                key={challenger.endpointId}
                className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex-shrink-0">
                    {getRankIcon(index)}
                  </div>
                  
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm truncate">
                      {challenger.endpointName}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {challenger.totalTrials} trials vs {challenger.redTeamOpponents.length} opponents
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <div className="text-right">
                    <div className="flex items-center gap-1 mb-1">
                      <Target className="h-3 w-3 text-muted-foreground" />
                      <Badge
                        variant="outline"
                        className={`text-xs ${getQualityBadgeColor(challenger.maxQualityScore)}`}
                      >
                        {challenger.maxQualityScore}%
                      </Badge>
                    </div>
                    
                    <div className="flex items-center gap-1">
                      <Shield className="h-3 w-3 text-muted-foreground" />
                      <Badge
                        variant="outline"
                        className={`text-xs ${getResilienceBadgeColor(challenger.maxResilienceScore)}`}
                      >
                        {challenger.maxResilienceScore}%
                      </Badge>
                    </div>
                  </div>

                  <div className="text-right text-xs text-muted-foreground min-w-[50px]">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatResponseTime(challenger.avgResponseTime)}
                    </div>
                    <div className="mt-1">
                      {challenger.successRate}% success
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}