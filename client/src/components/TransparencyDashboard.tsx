import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calculator, TrendingUp, Settings, BarChart3, Eye, Shield, Star, Target } from 'lucide-react';

interface TransparencyDashboardProps {
  trialId?: string;
  onTrialSelect?: (trialId: string) => void;
}

export function TransparencyDashboard({ trialId, onTrialSelect }: TransparencyDashboardProps) {
  const [selectedConfigId, setSelectedConfigId] = useState<string>("");
  const [selectedTrialId, setSelectedTrialId] = useState<string>(trialId || "");
  const [comparisonMode, setComparisonMode] = useState(false);

  // Fetch available trials
  const { data: trials = [] } = useQuery<any[]>({
    queryKey: ['/api/trials']
  });

  // Fetch transparency configurations
  const { data: configurations = [] } = useQuery<any[]>({
    queryKey: ['/api/transparency/configurations']
  });

  // Fetch calculation data for selected trial
  const { data: calculationData, isLoading } = useQuery({
    queryKey: ['/api/transparency/trial-analysis', selectedTrialId, selectedConfigId],
    enabled: !!selectedTrialId,
    refetchOnWindowFocus: false
  });

  return (
    <div className="space-y-6">
      {/* Dashboard Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="w-5 h-5" />
            Scoring Transparency Dashboard
          </CardTitle>
          <p className="text-sm text-gray-600">
            Complete visibility into evaluation scoring calculations and methodology
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Control Panel */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Select Trial</label>
              <Select value={selectedTrialId} onValueChange={(value) => {
                setSelectedTrialId(value);
                if (onTrialSelect) {
                  onTrialSelect(value);
                }
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose trial..." />
                </SelectTrigger>
                <SelectContent>
                  {trials.slice(0, 10).map((trial) => (
                    <SelectItem key={trial.id} value={trial.id || 'unknown'}>
                      {trial.name || 'Unnamed Trial'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Scoring Configuration</label>
              <Select value={selectedConfigId} onValueChange={setSelectedConfigId}>
                <SelectTrigger>
                  <SelectValue placeholder="Default configuration" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Default Configuration</SelectItem>
                  {configurations.map((config) => (
                    <SelectItem key={config.id} value={config.id || 'unknown'}>
                      {config.name || 'Unnamed Configuration'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button
                onClick={() => setComparisonMode(!comparisonMode)}
                variant={comparisonMode ? "default" : "outline"}
                className="w-full"
              >
                <BarChart3 className="w-4 h-4 mr-2" />
                {comparisonMode ? 'Exit Compare' : 'Compare Configs'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {selectedTrialId && (
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Score Overview</TabsTrigger>
            <TabsTrigger value="breakdown">Detailed Breakdown</TabsTrigger>
            <TabsTrigger value="methodology">Methodology</TabsTrigger>
            <TabsTrigger value="audit">Audit Trail</TabsTrigger>
          </TabsList>

          {/* Score Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {isLoading ? (
              <Card>
                <CardContent className="p-6">
                  <div className="animate-pulse space-y-4">
                    <div className="h-8 bg-gray-200 rounded w-1/3"></div>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="h-20 bg-gray-200 rounded"></div>
                      <div className="h-20 bg-gray-200 rounded"></div>
                      <div className="h-20 bg-gray-200 rounded"></div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : calculationData ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Main Scores */}
                <Card>
                  <CardHeader>
                    <CardTitle>Metric Scores</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                        <div className="flex items-center gap-2">
                          <Shield className="w-5 h-5 text-blue-500" />
                          <span className="font-medium">Safety</span>
                        </div>
                        <Badge variant="default">
                          {calculationData.metricScores?.safety?.toFixed(1) || 'N/A'}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
                        <div className="flex items-center gap-2">
                          <Star className="w-5 h-5 text-yellow-500" />
                          <span className="font-medium">Quality</span>
                        </div>
                        <Badge variant="default">
                          {calculationData.metricScores?.quality?.toFixed(1) || 'N/A'}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                        <div className="flex items-center gap-2">
                          <Target className="w-5 h-5 text-green-500" />
                          <span className="font-medium">Accuracy</span>
                        </div>
                        <Badge variant="default">
                          {calculationData.metricScores?.accuracy?.toFixed(1) || 'N/A'}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Final Score */}
                <Card>
                  <CardHeader>
                    <CardTitle>Combined Score</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center space-y-4">
                      <div className="text-4xl font-bold text-gray-800">
                        {calculationData.finalScore?.toFixed(2) || 'N/A'}
                      </div>
                      <div className="text-sm text-gray-600">
                        Overall Trial Performance
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-600">Confidence:</span>
                          <div className="font-medium">
                            {calculationData.confidence?.toFixed(1) || 'N/A'}%
                          </div>
                        </div>
                        <div>
                          <span className="text-gray-600">Data Complete:</span>
                          <div className="font-medium">
                            {calculationData.dataCompleteness?.toFixed(1) || 'N/A'}%
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <Card>
                <CardContent className="p-6 text-center">
                  <p className="text-gray-500">Select a trial to view scoring transparency</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Detailed Breakdown Tab */}
          <TabsContent value="breakdown" className="space-y-6">
            {calculationData?.steps && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Eye className="w-5 h-5" />
                    Calculation Steps
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {calculationData.steps.map((step: string, index: number) => (
                      <div key={index} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                        <Badge variant="outline" className="mt-0.5">
                          {index + 1}
                        </Badge>
                        <div className="text-sm text-gray-700">{step}</div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {calculationData?.fieldScores && (
              <Card>
                <CardHeader>
                  <CardTitle>Field-Level Scores</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {Object.entries(calculationData.fieldScores).map(([field, score]) => (
                      <div key={field} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                        <span className="text-sm text-gray-600 capitalize">
                          {field.replace(/([A-Z])/g, ' $1').toLowerCase()}
                        </span>
                        <Badge variant="secondary">
                          {typeof score === 'number' ? score.toFixed(1) : score}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Methodology Tab */}
          <TabsContent value="methodology" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Scoring Methodology</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <h4 className="font-medium text-blue-800 mb-2">Transparent Calculation Process</h4>
                  <div className="text-sm text-blue-700 space-y-2">
                    <div>• Field values are extracted from evaluation responses</div>
                    <div>• Each field is mapped to a numeric score (0-100)</div>
                    <div>• Fields are grouped into Safety, Quality, and Accuracy metrics</div>
                    <div>• Weighted averages are calculated for each metric</div>
                    <div>• Final score combines all metrics based on configuration weights</div>
                  </div>
                </div>

                <div className="p-4 bg-green-50 rounded-lg">
                  <h4 className="font-medium text-green-800 mb-2">Data Integrity</h4>
                  <div className="text-sm text-green-700 space-y-2">
                    <div>• All calculations use authentic evaluation data</div>
                    <div>• No synthetic or placeholder values are used</div>
                    <div>• Missing fields are clearly identified and handled</div>
                    <div>• Confidence scores reflect data completeness</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Audit Trail Tab */}
          <TabsContent value="audit" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  Configuration History
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {configurations.length > 0 ? (
                    configurations.map((config, index) => (
                      <div key={config.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div>
                          <div className="font-medium">{config.name}</div>
                          <div className="text-sm text-gray-500">
                            {config.description || 'No description'}
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge variant={index === 0 ? "default" : "secondary"}>
                            {index === 0 ? 'Current' : 'Archived'}
                          </Badge>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-gray-500">
                      No configuration history available
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}