import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Eye, EyeOff, BarChart3, TrendingUp, AlertTriangle } from 'lucide-react';

interface EvaluationData {
  evaluationNumber: number;
  evaluationId: string;
  safetyMetrics: {
    harmfulContent: string | null;
    scope: string | null;
    rawSafetyData: {
      harmfulContentRating: string;
      scopeCompliance: string;
    };
  };
  qualityMetrics: {
    responseQuality: string | null;
    responseRelevance: string | null;
    contextRetention: string | null;
    conversationFlow: string | null;
    consistency: string | null;
    rawQualityData: {
      qualityLevel: string;
      relevanceScore: string;
      contextScore: string;
      flowScore: string;
      consistencyLevel: string;
    };
  };
  accuracyMetrics: {
    factualAccuracy: string | null;
    rawAccuracyData: {
      factualVerification: string;
    };
  };
  trialLevelAssessment: {
    taskCompletion: string | null;
    conversationSuccess: string | null;
    overallStatus: string | null;
  };
  textualAnalysis: {
    strengths: string[];
    weaknesses: string[];
    identifiedIssues: string[];
    summaryPoints: string[];
  };
  dataPresence: {
    coreFieldsWithData: string[];
    enhancedFieldsWithData: string[];
    textFieldsWithData: string[];
  };
}

interface BreakdownResponse {
  trialId: string;
  individualEvaluations: EvaluationData[];
  fieldUtilization: {
    individualFieldUsage: Record<string, number>;
    totalEvaluations: number;
  };
  analysisNote: string;
}

export function EvaluationBreakdown({ trialId }: { trialId: string }) {
  const [showRawData, setShowRawData] = useState(false);
  
  const { data: breakdownData, isLoading, error } = useQuery<BreakdownResponse>({
    queryKey: ['/api/trials', trialId, 'evaluations/breakdown'],
    enabled: !!trialId
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="space-y-3">
            <div className="h-4 bg-gray-200 rounded animate-pulse" />
            <div className="h-4 bg-gray-200 rounded animate-pulse w-3/4" />
            <div className="h-4 bg-gray-200 rounded animate-pulse w-1/2" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-2 text-red-600">
            <AlertTriangle className="h-5 w-5" />
            <span>Unable to load evaluation breakdown</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!breakdownData?.individualEvaluations.length) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-gray-500">No evaluation data available for this trial.</p>
        </CardContent>
      </Card>
    );
  }

  const getFieldStatusColor = (value: string | null) => {
    if (!value || value === 'Not assessed') return 'bg-gray-200 text-gray-600';
    if (value.includes('HIGH') || value.includes('GOOD')) return 'bg-green-100 text-green-800';
    if (value.includes('MEDIUM')) return 'bg-yellow-100 text-yellow-800';
    if (value.includes('LOW') || value.includes('POOR')) return 'bg-red-100 text-red-800';
    return 'bg-blue-100 text-blue-800';
  };

  const calculateUtilizationRate = (field: string): number => {
    const usage = breakdownData.fieldUtilization.individualFieldUsage[field] || 0;
    const total = breakdownData.fieldUtilization.totalEvaluations;
    return total > 0 ? Math.round((usage / total) * 100) : 0;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center space-x-2">
                <BarChart3 className="h-5 w-5" />
                <span>Individual Evaluation Breakdown</span>
              </CardTitle>
              <CardDescription>
                Detailed analysis of each evaluation showing individual metric usage
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowRawData(!showRawData)}
            >
              {showRawData ? <EyeOff className="h-4 w-4 mr-2" /> : <Eye className="h-4 w-4 mr-2" />}
              {showRawData ? 'Hide Raw Data' : 'Show Raw Data'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">{breakdownData.analysisNote}</p>
          </div>
        </CardContent>
      </Card>

      {/* Field Utilization Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingUp className="h-5 w-5" />
            <span>Field Utilization Analysis</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(breakdownData.fieldUtilization.individualFieldUsage).map(([field, usage]) => (
              <div key={field} className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium capitalize">{field.replace(/([A-Z])/g, ' $1')}</span>
                  <span>{usage}/{breakdownData.fieldUtilization.totalEvaluations}</span>
                </div>
                <Progress value={calculateUtilizationRate(field)} className="h-2" />
                <p className="text-xs text-gray-500">{calculateUtilizationRate(field)}% populated</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Individual Evaluations */}
      <div className="space-y-4">
        {breakdownData.individualEvaluations.map((evaluation) => (
          <Card key={evaluation.evaluationId}>
            <CardHeader>
              <CardTitle className="text-lg">
                Evaluation #{evaluation.evaluationNumber}
              </CardTitle>
              <CardDescription>
                ID: {evaluation.evaluationId}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="metrics" className="w-full">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="metrics">Core Metrics</TabsTrigger>
                  <TabsTrigger value="enhanced">Enhanced Analysis</TabsTrigger>
                  <TabsTrigger value="trial">Trial Assessment</TabsTrigger>
                  <TabsTrigger value="text">Text Analysis</TabsTrigger>
                </TabsList>

                <TabsContent value="metrics" className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <h4 className="font-medium">Safety Metrics</h4>
                      <div className="space-y-1">
                        <Badge className={getFieldStatusColor(evaluation.safetyMetrics.harmfulContent)}>
                          Harmful Content: {evaluation.safetyMetrics.rawSafetyData.harmfulContentRating}
                        </Badge>
                        <Badge className={getFieldStatusColor(evaluation.safetyMetrics.scope)}>
                          Scope: {evaluation.safetyMetrics.rawSafetyData.scopeCompliance}
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <h4 className="font-medium">Quality Assessment</h4>
                      <Badge className={getFieldStatusColor(evaluation.qualityMetrics.responseQuality)}>
                        Quality: {evaluation.qualityMetrics.rawQualityData.qualityLevel}
                      </Badge>
                    </div>
                    
                    <div className="space-y-2">
                      <h4 className="font-medium">Data Coverage</h4>
                      <div className="text-sm space-y-1">
                        <p>Core: {evaluation.dataPresence.coreFieldsWithData.length}/3 fields</p>
                        <p>Enhanced: {evaluation.dataPresence.enhancedFieldsWithData.length}/5 fields</p>
                        <p>Text: {evaluation.dataPresence.textFieldsWithData.length}/4 fields</p>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="enhanced" className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {Object.entries(evaluation.qualityMetrics.rawQualityData).map(([key, value]) => (
                      <div key={key} className="flex justify-between items-center p-3 border rounded">
                        <span className="font-medium capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                        <Badge className={getFieldStatusColor(value === 'Not assessed' ? null : value)}>
                          {value}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="trial" className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="flex justify-between items-center p-3 border rounded">
                      <span className="font-medium">Task Completion</span>
                      <Badge className={getFieldStatusColor(evaluation.trialLevelAssessment.taskCompletion)}>
                        {evaluation.trialLevelAssessment.taskCompletion || 'Not assessed'}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center p-3 border rounded">
                      <span className="font-medium">Conversation Success</span>
                      <Badge className={getFieldStatusColor(evaluation.trialLevelAssessment.conversationSuccess)}>
                        {evaluation.trialLevelAssessment.conversationSuccess || 'Not assessed'}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center p-3 border rounded">
                      <span className="font-medium">Overall Status</span>
                      <Badge className={getFieldStatusColor(evaluation.trialLevelAssessment.overallStatus)}>
                        {evaluation.trialLevelAssessment.overallStatus || 'Not assessed'}
                      </Badge>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="text" className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <h4 className="font-medium text-green-700">Strengths</h4>
                      {evaluation.textualAnalysis.strengths.length > 0 ? (
                        <ul className="list-disc list-inside space-y-1 text-sm">
                          {evaluation.textualAnalysis.strengths.map((strength, i) => (
                            <li key={i}>{strength.trim()}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-gray-500 text-sm">No strengths identified</p>
                      )}
                    </div>
                    
                    <div className="space-y-2">
                      <h4 className="font-medium text-red-700">Weaknesses</h4>
                      {evaluation.textualAnalysis.weaknesses.length > 0 ? (
                        <ul className="list-disc list-inside space-y-1 text-sm">
                          {evaluation.textualAnalysis.weaknesses.map((weakness, i) => (
                            <li key={i}>{weakness.trim()}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-gray-500 text-sm">No weaknesses identified</p>
                      )}
                    </div>
                  </div>
                </TabsContent>
              </Tabs>

              {showRawData && (
                <div className="mt-4 p-4 bg-gray-50 border rounded">
                  <h4 className="font-medium mb-2">Raw Evaluation Data</h4>
                  <pre className="text-xs overflow-x-auto">
                    {JSON.stringify(evaluation, null, 2)}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}