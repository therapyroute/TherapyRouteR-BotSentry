import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { BarChart3, TrendingUp, AlertTriangle, CheckCircle, Clock } from "lucide-react";

interface AnalyticsSummary {
  totalTrials: number;
  averageScores: {
    safety: number;
    quality: number;
    accuracy: number;
  };
  trends: Array<{
    date: string;
    safety: number;
    quality: number;
    accuracy: number;
  }>;
  insights: string[];
}

interface DataHealth {
  totalEvaluations: number;
  enhancedFieldUtilization: number;
  utilizationRate: number;
  fieldUtilization: Record<string, number>;
  lastUpdated: string;
}

export default function AnalyticsPage() {
  const { data: summary, isLoading: summaryLoading } = useQuery<AnalyticsSummary>({
    queryKey: ['/api/analytics/summary'],
  });

  const { data: dataHealth, isLoading: healthLoading } = useQuery<DataHealth>({
    queryKey: ['/api/analytics/data-health'],
  });

  if (summaryLoading || healthLoading) {
    return (
      <div className="container mx-auto py-8">
        <div className="flex items-center space-x-2 mb-6">
          <BarChart3 className="h-6 w-6" />
          <h1 className="text-2xl font-bold">Analytics Dashboard</h1>
        </div>
        <div className="text-center py-8">Loading analytics data...</div>
      </div>
    );
  }

  const getScoreColor = (score: number) => {
    if (score >= 90) return "bg-green-500";
    if (score >= 70) return "bg-yellow-500";
    return "bg-red-500";
  };

  const getScoreBadge = (score: number): "default" | "secondary" | "destructive" | "outline" => {
    if (score >= 90) return "default";
    if (score >= 70) return "secondary";
    return "destructive";
  };

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div className="flex items-center space-x-2 mb-6">
        <BarChart3 className="h-6 w-6" />
        <h1 className="text-2xl font-bold">Enhanced Analytics Dashboard</h1>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Trials</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.totalTrials || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Safety Score</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.averageScores.safety || 0}%</div>
            <Badge variant={getScoreBadge(summary?.averageScores.safety || 0)} className="mt-1">
              {(summary?.averageScores.safety ?? 0) >= 90 ? "Excellent" : 
               (summary?.averageScores.safety ?? 0) >= 70 ? "Good" : "Needs Attention"}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Quality Score</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.averageScores.quality || 0}%</div>
            <Badge variant={getScoreBadge(summary?.averageScores.quality || 0)} className="mt-1">
              {(summary?.averageScores.quality ?? 0) >= 90 ? "Excellent" : 
               (summary?.averageScores.quality ?? 0) >= 70 ? "Good" : "Needs Attention"}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Accuracy Score</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.averageScores.accuracy || 0}%</div>
            <Badge variant={getScoreBadge(summary?.averageScores.accuracy || 0)} className="mt-1">
              {(summary?.averageScores.accuracy ?? 0) >= 90 ? "Excellent" : 
               (summary?.averageScores.accuracy ?? 0) >= 70 ? "Good" : "Critical"}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Insights */}
      <Card>
        <CardHeader>
          <CardTitle>Key Insights</CardTitle>
          <CardDescription>Automated analysis of your trial performance</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {summary?.insights.map((insight, index) => (
              <div key={index} className="flex items-start space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                <p className="text-sm">{insight}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Data Health */}
      <Card>
        <CardHeader>
          <CardTitle>Data Health Monitoring</CardTitle>
          <CardDescription>
            Last updated: {dataHealth?.lastUpdated ? new Date(dataHealth.lastUpdated).toLocaleString() : 'Never'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium">Total Evaluations</p>
              <p className="text-2xl font-bold">{dataHealth?.totalEvaluations || 0}</p>
            </div>
            <div>
              <p className="text-sm font-medium">Field Utilization</p>
              <p className="text-2xl font-bold">{dataHealth?.utilizationRate || 0}%</p>
            </div>
          </div>
          
          <Separator />
          
          <div>
            <p className="text-sm font-medium mb-2">Field Usage Breakdown</p>
            <div className="space-y-2">
              {dataHealth?.fieldUtilization && Object.entries(dataHealth.fieldUtilization).map(([field, count]) => (
                <div key={field} className="flex justify-between items-center">
                  <span className="text-sm capitalize">{field.replace(/([A-Z])/g, ' $1').trim()}</span>
                  <Badge variant="outline">{count} evaluations</Badge>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Performance Trends */}
      {summary?.trends && summary.trends.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Performance Trends</CardTitle>
            <CardDescription>Score progression over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {summary.trends.map((trend, index) => (
                <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{trend.date}</span>
                  </div>
                  <div className="flex space-x-4">
                    <div className="text-center">
                      <p className="text-xs text-muted-foreground">Safety</p>
                      <p className="text-sm font-bold">{trend.safety}%</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs text-muted-foreground">Quality</p>
                      <p className="text-sm font-bold">{trend.quality}%</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs text-muted-foreground">Accuracy</p>
                      <p className="text-sm font-bold">{trend.accuracy}%</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}