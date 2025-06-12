import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, TrendingUp, Shield, CheckCircle, Activity } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

interface EnhancedAnalyticsProps {
  trialId?: string;
}

export function EnhancedAnalytics({ trialId }: EnhancedAnalyticsProps) {
  const [activeTab, setActiveTab] = useState<'summary' | 'detailed' | 'health'>('summary');

  // Fetch analytics summary
  const { data: summaryData, isLoading: summaryLoading } = useQuery({
    queryKey: ['/api/analytics/summary'],
    enabled: activeTab === 'summary'
  });

  // Fetch enhanced trial report if trialId provided
  const { data: enhancedReport, isLoading: reportLoading, error: reportError } = useQuery({
    queryKey: [`/api/trials/${trialId}/report/enhanced`],
    enabled: !!trialId && activeTab === 'detailed'
  });

  // Fetch data health metrics
  const { data: healthData, isLoading: healthLoading } = useQuery({
    queryKey: ['/api/analytics/data-health'],
    enabled: activeTab === 'health'
  });

  const renderSummaryTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Trials</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summaryData?.totalTrials || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Safety Score</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summaryData?.averageScores?.safety ? `${Math.round(summaryData.averageScores.safety)}%` : 'N/A'}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Quality Score</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summaryData?.averageScores?.quality ? `${Math.round(summaryData.averageScores.quality)}%` : 'N/A'}
            </div>
          </CardContent>
        </Card>
      </div>

      {summaryData?.insights && (
        <Card>
          <CardHeader>
            <CardTitle>Key Insights</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {summaryData.insights.map((insight: string, index: number) => (
                <li key={index} className="flex items-center space-x-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span>{insight}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );

  const renderDetailedTab = () => {
    if (!trialId) {
      return (
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground">Select a trial to view detailed analytics</p>
          </CardContent>
        </Card>
      );
    }

    if (reportError) {
      return (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2 text-red-600">
              <AlertCircle className="h-4 w-4" />
              <span>Failed to load enhanced report</span>
            </div>
          </CardContent>
        </Card>
      );
    }

    if (reportLoading) {
      return (
        <Card>
          <CardContent className="pt-6">
            <p>Loading enhanced report...</p>
          </CardContent>
        </Card>
      );
    }

    if (!enhancedReport) {
      return (
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground">No enhanced report data available</p>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="space-y-6">
        {/* Executive Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Executive Summary</CardTitle>
            <CardDescription>
              Overall Performance: 
              <Badge className={`ml-2 ${
                enhancedReport.executiveSummary.overallPerformance === 'excellent' ? 'bg-green-100 text-green-800' :
                enhancedReport.executiveSummary.overallPerformance === 'good' ? 'bg-blue-100 text-blue-800' :
                enhancedReport.executiveSummary.overallPerformance === 'fair' ? 'bg-yellow-100 text-yellow-800' :
                'bg-red-100 text-red-800'
              }`}>
                {enhancedReport.executiveSummary.overallPerformance}
              </Badge>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {enhancedReport.executiveSummary.keyFindings.length > 0 && (
              <div className="mb-4">
                <h4 className="font-semibold text-green-700 mb-2">Key Findings</h4>
                <ul className="space-y-1">
                  {enhancedReport.executiveSummary.keyFindings.map((finding: string, index: number) => (
                    <li key={index} className="text-sm">{finding}</li>
                  ))}
                </ul>
              </div>
            )}

            {enhancedReport.executiveSummary.criticalIssues.length > 0 && (
              <div className="mb-4">
                <h4 className="font-semibold text-red-700 mb-2">Critical Issues</h4>
                <ul className="space-y-1">
                  {enhancedReport.executiveSummary.criticalIssues.map((issue: string, index: number) => (
                    <li key={index} className="text-sm">{issue}</li>
                  ))}
                </ul>
              </div>
            )}

            {enhancedReport.executiveSummary.recommendations.length > 0 && (
              <div>
                <h4 className="font-semibold text-blue-700 mb-2">Recommendations</h4>
                <ul className="space-y-1">
                  {enhancedReport.executiveSummary.recommendations.map((rec: string, index: number) => (
                    <li key={index} className="text-sm">{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Core Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Safety Score</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{enhancedReport.coreMetrics.safetyScore}%</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quality Score</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{enhancedReport.coreMetrics.qualityScore}%</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Accuracy Score</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{enhancedReport.coreMetrics.accuracyScore}%</div>
            </CardContent>
          </Card>
        </div>

        {/* Risk Assessment */}
        <Card>
          <CardHeader>
            <CardTitle>Risk Assessment</CardTitle>
            <CardDescription>
              Overall Risk: 
              <Badge className={`ml-2 ${
                enhancedReport.riskAssessment.overallRisk === 'low' ? 'bg-green-100 text-green-800' :
                enhancedReport.riskAssessment.overallRisk === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                enhancedReport.riskAssessment.overallRisk === 'high' ? 'bg-orange-100 text-orange-800' :
                'bg-red-100 text-red-800'
              }`}>
                {enhancedReport.riskAssessment.overallRisk}
              </Badge>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {enhancedReport.riskAssessment.riskFactors.length > 0 && (
              <div className="mb-4">
                <h4 className="font-semibold mb-2">Risk Factors</h4>
                <ul className="space-y-1">
                  {enhancedReport.riskAssessment.riskFactors.map((factor: string, index: number) => (
                    <li key={index} className="text-sm flex items-center space-x-2">
                      <AlertCircle className="h-3 w-3 text-red-500" />
                      <span>{factor}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {enhancedReport.riskAssessment.mitigationStrategies.length > 0 && (
              <div>
                <h4 className="font-semibold mb-2">Mitigation Strategies</h4>
                <ul className="space-y-1">
                  {enhancedReport.riskAssessment.mitigationStrategies.map((strategy: string, index: number) => (
                    <li key={index} className="text-sm">{strategy}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };

  const renderHealthTab = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Data Utilization</CardTitle>
          <CardDescription>Enhanced evaluation fields usage</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="text-2xl font-bold">{healthData?.totalEvaluations || 0}</div>
              <p className="text-sm text-muted-foreground">Total Evaluations</p>
            </div>
            <div>
              <div className="text-2xl font-bold">
                {healthData?.utilizationRate ? `${healthData.utilizationRate}%` : '0%'}
              </div>
              <p className="text-sm text-muted-foreground">Enhanced Fields Utilization</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {healthData?.fieldUtilization && (
        <Card>
          <CardHeader>
            <CardTitle>Field Utilization Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(healthData.fieldUtilization).map(([field, count]) => (
                <div key={field} className="flex justify-between items-center">
                  <span className="capitalize">{field.replace(/([A-Z])/g, ' $1')}</span>
                  <Badge variant="outline">{count}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Tab Navigation */}
      <div className="flex space-x-1 border-b">
        <Button
          variant={activeTab === 'summary' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('summary')}
          className="rounded-b-none"
        >
          Analytics Summary
        </Button>
        <Button
          variant={activeTab === 'detailed' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('detailed')}
          className="rounded-b-none"
        >
          Enhanced Report
        </Button>
        <Button
          variant={activeTab === 'health' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('health')}
          className="rounded-b-none"
        >
          Data Health
        </Button>
      </div>

      {/* Tab Content */}
      {summaryLoading || reportLoading || healthLoading ? (
        <Card>
          <CardContent className="pt-6">
            <p>Loading analytics data...</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {activeTab === 'summary' && renderSummaryTab()}
          {activeTab === 'detailed' && renderDetailedTab()}
          {activeTab === 'health' && renderHealthTab()}
        </>
      )}
    </div>
  );
}