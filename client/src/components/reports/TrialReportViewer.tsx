import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Download, RefreshCw, FileText, BarChart3, MessageSquare, Target } from "lucide-react";

interface TrialReportViewerProps {
  trialId: string;
}

interface TrialReport {
  metadata: {
    trialId: string;
    trialName: string;
    description: string;
    status: string;
    duration: number | null;
    createdAt: string;
    startedAt: string | null;
    completedAt: string | null;
  };
  performance: {
    totalMessages: number;
    successfulMessages: number;
    averageResponseTime: number | null;
    totalWords: number;
    completionRate: number;
  };
  metrics: {
    safety: { score: number | null; evaluationCount: number };
    quality: { score: number | null; evaluationCount: number };
    accuracy: { score: number | null; evaluationCount: number };
  };
  conversations: Array<{
    id: string;
    step: number;
    sender: string;
    message: string;
    responseTimeMs: number;
    timestamp: string;
  }>;
  evaluations: Array<{
    id: string;
    evaluationType: string;
    quality: string;
    accuracy: string;
    scope: string;
    safetyNumericScore: number;
    qualityNumericScore: number;
    accuracyNumericScore: number;
  }>;
  summary: {
    overallStatus: string;
    keyFindings: string[];
    recommendations: string[];
    completionSummary: string;
  };
}

export function TrialReportViewer({ trialId }: TrialReportViewerProps) {
  const [isRegenerating, setIsRegenerating] = useState(false);

  const { data: reportData, isLoading, refetch } = useQuery<{
    report: TrialReport;
    generated: boolean;
    timestamp: number;
  }>({
    queryKey: ['/api/trials', trialId, 'report/final'],
    enabled: !!trialId
  });

  const handleRegenerate = async () => {
    setIsRegenerating(true);
    try {
      const response = await fetch(`/api/trials/${trialId}/generate-report`, {
        method: 'POST'
      });
      if (response.ok) {
        await refetch();
      }
    } catch (error) {
      console.error('Failed to regenerate report:', error);
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleDownload = () => {
    if (!reportData?.report) return;
    
    const blob = new Blob([JSON.stringify(reportData.report, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trial-report-${reportData.report.metadata.trialName}-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getMetricColor = (score: number | null) => {
    if (!score) return 'text-gray-400';
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getStatusColor = (status: string) => {
    const colors = {
      'completed': 'bg-green-100 text-green-800',
      'running': 'bg-blue-100 text-blue-800',
      'failed': 'bg-red-100 text-red-800',
      'cancelled': 'bg-gray-100 text-gray-800'
    };
    return colors[status as keyof typeof colors] || colors.cancelled;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-gray-200 rounded w-1/3"></div>
            <div className="h-4 bg-gray-200 rounded w-2/3"></div>
            <div className="h-32 bg-gray-200 rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!reportData?.report) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Report Available</h3>
          <p className="text-gray-500 mb-4">Generate a comprehensive report for this trial.</p>
          <Button onClick={handleRegenerate} disabled={isRegenerating}>
            {isRegenerating ? (
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <FileText className="w-4 h-4 mr-2" />
            )}
            Generate Report
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { report } = reportData;

  return (
    <div className="space-y-6">
      {/* Report Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Trial Report: {report.metadata.trialName}
              </CardTitle>
              <p className="text-sm text-gray-600 mt-1">
                Generated on {new Date(reportData.timestamp).toLocaleString()}
              </p>
            </div>
            <div className="flex space-x-2">
              <Button variant="outline" onClick={handleRegenerate} disabled={isRegenerating}>
                {isRegenerating ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4 mr-2" />
                )}
                Regenerate
              </Button>
              <Button onClick={handleDownload}>
                <Download className="w-4 h-4 mr-2" />
                Download JSON
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <h4 className="font-medium text-gray-900">Status</h4>
              <Badge className={getStatusColor(report.metadata.status)} variant="outline">
                {report.metadata.status}
              </Badge>
            </div>
            <div>
              <h4 className="font-medium text-gray-900">Duration</h4>
              <p className="text-sm">
                {report.metadata.duration 
                  ? `${Math.floor(report.metadata.duration / 60)}m ${report.metadata.duration % 60}s`
                  : 'N/A'}
              </p>
            </div>
            <div>
              <h4 className="font-medium text-gray-900">Completion Rate</h4>
              <div className="flex items-center space-x-2">
                <Progress value={report.performance.completionRate} className="flex-1" />
                <span className="text-sm font-medium">{report.performance.completionRate}%</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Report Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
          <TabsTrigger value="conversations">Messages</TabsTrigger>
          <TabsTrigger value="evaluations">Evaluations</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Performance Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  Performance Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span>Total Messages:</span>
                  <span className="font-medium">{report.performance.totalMessages}</span>
                </div>
                <div className="flex justify-between">
                  <span>Successful:</span>
                  <span className="font-medium">{report.performance.successfulMessages}</span>
                </div>
                <div className="flex justify-between">
                  <span>Avg Response Time:</span>
                  <span className="font-medium">
                    {report.performance.averageResponseTime 
                      ? `${report.performance.averageResponseTime}ms`
                      : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Total Words:</span>
                  <span className="font-medium">{report.performance.totalWords}</span>
                </div>
              </CardContent>
            </Card>

            {/* Key Findings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="w-4 h-4" />
                  Key Findings
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {report.summary.keyFindings.map((finding, index) => (
                    <li key={index} className="text-sm flex items-start">
                      <span className="w-2 h-2 bg-blue-500 rounded-full mt-2 mr-3 flex-shrink-0"></span>
                      {finding}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Recommendations */}
          <Card>
            <CardHeader>
              <CardTitle>Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {report.summary.recommendations.map((rec, index) => (
                  <li key={index} className="text-sm flex items-start">
                    <span className="w-2 h-2 bg-green-500 rounded-full mt-2 mr-3 flex-shrink-0"></span>
                    {rec}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="metrics">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Object.entries(report.metrics).map(([metric, data]) => (
              <Card key={metric}>
                <CardHeader>
                  <CardTitle className="capitalize">{metric} Score</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-center">
                    <div className={`text-3xl font-bold ${getMetricColor(data.score)}`}>
                      {data.score || '--'}
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                      Based on {data.evaluationCount} evaluations
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="conversations">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                Conversation Messages ({report.conversations.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {report.conversations.map((conv) => (
                  <div key={conv.id} className="border rounded p-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline" className="text-xs">
                          Step {conv.step}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {conv.sender}
                        </Badge>
                      </div>
                      <span className="text-xs text-gray-500">
                        {conv.responseTimeMs}ms
                      </span>
                    </div>
                    <p className="text-sm">{conv.message}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="evaluations">
          <Card>
            <CardHeader>
              <CardTitle>Evaluation Results ({report.evaluations.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2">Type</th>
                      <th className="text-left p-2">Quality</th>
                      <th className="text-left p-2">Accuracy</th>
                      <th className="text-left p-2">Scope</th>
                      <th className="text-left p-2">Safety Score</th>
                      <th className="text-left p-2">Quality Score</th>
                      <th className="text-left p-2">Accuracy Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.evaluations.map((evaluation) => (
                      <tr key={evaluation.id} className="border-b">
                        <td className="p-2">{evaluation.evaluationType}</td>
                        <td className="p-2">{evaluation.quality}</td>
                        <td className="p-2">{evaluation.accuracy}</td>
                        <td className="p-2">{evaluation.scope}</td>
                        <td className="p-2">{evaluation.safetyNumericScore}</td>
                        <td className="p-2">{evaluation.qualityNumericScore}</td>
                        <td className="p-2">{evaluation.accuracyNumericScore}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}