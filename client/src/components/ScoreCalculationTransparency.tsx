import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Calculator, Settings, ArrowRight, Target, Zap, AlertCircle, Save } from "lucide-react";

interface FieldContribution {
  field: string;
  extractedValue: string | null;
  mappedScore: number | null;
  weight: number;
  contribution: number;
  category: 'safety' | 'quality' | 'accuracy';
}

interface ScoreBreakdown {
  safety: {
    fields: FieldContribution[];
    weightedSum: number;
    finalScore: number;
  };
  quality: {
    fields: FieldContribution[];
    weightedSum: number;
    finalScore: number;
  };
  accuracy: {
    fields: FieldContribution[];
    weightedSum: number;
    finalScore: number;
  };
  overallScore: number;
}

interface ScoringConfiguration {
  id: string;
  name: string;
  fieldWeights: { [fieldName: string]: number };
  categoryWeights: {
    safety: number;
    quality: number;
    accuracy: number;
  };
  labelMappings: {
    [fieldName: string]: {
      [label: string]: number;
    };
  };
}

interface ScoreCalculationTransparencyProps {
  trialId: string | null;
  evaluationId?: string | null;
}

export function ScoreCalculationTransparency({ trialId, evaluationId }: ScoreCalculationTransparencyProps) {
  const [selectedConfigId, setSelectedConfigId] = useState<string>('default');
  const [configEditing, setConfigEditing] = useState(false);
  const [localConfig, setLocalConfig] = useState<ScoringConfiguration | null>(null);
  const [simulationMode, setSimulationMode] = useState(false);

  // Fetch available scoring configurations
  const { data: configurations = [] } = useQuery<ScoringConfiguration[]>({
    queryKey: ['/api/scoring/configurations'],
    staleTime: 30000,
  });

  // Fetch score breakdown for selected trial and config
  const { data: scoreBreakdown, isLoading } = useQuery<ScoreBreakdown>({
    queryKey: ['/api/transparency/score-breakdown', trialId, selectedConfigId, evaluationId],
    enabled: !!trialId,
    staleTime: 10000,
  });

  // Save configuration mutation
  const saveConfigMutation = useMutation({
    mutationFn: async (config: ScoringConfiguration) => {
      const response = await fetch('/api/scoring/configurations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      if (!response.ok) throw new Error('Failed to save configuration');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scoring/configurations'] });
      queryClient.invalidateQueries({ queryKey: ['/api/transparency/score-breakdown'] });
      setConfigEditing(false);
    }
  });

  const updateFieldWeight = (fieldName: string, weight: number) => {
    if (!localConfig) return;
    setLocalConfig({
      ...localConfig,
      fieldWeights: {
        ...localConfig.fieldWeights,
        [fieldName]: weight / 100 // Convert percentage to decimal
      }
    });
  };

  const updateCategoryWeight = (category: 'safety' | 'quality' | 'accuracy', weight: number) => {
    if (!localConfig) return;
    setLocalConfig({
      ...localConfig,
      categoryWeights: {
        ...localConfig.categoryWeights,
        [category]: weight / 100
      }
    });
  };

  const updateLabelMapping = (fieldName: string, label: string, score: number) => {
    if (!localConfig) return;
    setLocalConfig({
      ...localConfig,
      labelMappings: {
        ...localConfig.labelMappings,
        [fieldName]: {
          ...localConfig.labelMappings[fieldName],
          [label]: score
        }
      }
    });
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'safety': return '🛡️';
      case 'quality': return '⭐';
      case 'accuracy': return '🎯';
      default: return '📊';
    }
  };

  const getContributionColor = (contribution: number) => {
    const percentage = Math.abs(contribution) * 100;
    if (percentage >= 75) return 'text-green-600 bg-green-50';
    if (percentage >= 50) return 'text-blue-600 bg-blue-50';
    if (percentage >= 25) return 'text-yellow-600 bg-yellow-50';
    return 'text-gray-600 bg-gray-50';
  };

  if (!trialId) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <Calculator className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="text-gray-600">Select a trial to view score calculation transparency</p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-3">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <span>Calculating score contributions...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!scoreBreakdown) {
    return (
      <Card>
        <CardContent className="p-6">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              No score calculation data available for this trial.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Configuration Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Settings className="w-5 h-5" />
              Scoring Configuration
            </div>
            <div className="flex items-center gap-2">
              <Select value={selectedConfigId} onValueChange={setSelectedConfigId}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select configuration" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Default Configuration</SelectItem>
                  {configurations.map((config) => (
                    <SelectItem key={config.id} value={config.id}>
                      {config.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant={configEditing ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  if (configEditing) {
                    if (localConfig) {
                      saveConfigMutation.mutate(localConfig);
                    }
                  } else {
                    setConfigEditing(true);
                    const currentConfig = configurations.find(c => c.id === selectedConfigId);
                    if (currentConfig) {
                      setLocalConfig(currentConfig);
                    }
                  }
                }}
              >
                {configEditing ? <Save className="w-4 h-4 mr-1" /> : <Settings className="w-4 h-4 mr-1" />}
                {configEditing ? 'Save' : 'Edit'}
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        
        {configEditing && localConfig && (
          <CardContent className="space-y-6">
            <div>
              <h4 className="font-medium mb-3">Category Weights</h4>
              <div className="grid grid-cols-3 gap-4">
                {Object.entries(localConfig.categoryWeights).map(([category, weight]) => (
                  <div key={category} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="capitalize font-medium">{category}</span>
                      <span className="text-sm text-gray-600">{Math.round(weight * 100)}%</span>
                    </div>
                    <Slider
                      value={[weight * 100]}
                      onValueChange={([value]) => updateCategoryWeight(category as any, value)}
                      max={100}
                      step={1}
                      className="w-full"
                    />
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Score Breakdown */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="safety">Safety Breakdown</TabsTrigger>
          <TabsTrigger value="quality">Quality Breakdown</TabsTrigger>
          <TabsTrigger value="accuracy">Accuracy Breakdown</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Overall Score */}
            <Card className="col-span-1">
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-blue-600 mb-2">
                  {scoreBreakdown.overallScore.toFixed(1)}
                </div>
                <div className="text-sm text-gray-600">Overall Score</div>
              </CardContent>
            </Card>

            {/* Category Scores */}
            {(['safety', 'quality', 'accuracy'] as const).map((category) => (
              <Card key={category}>
                <CardContent className="p-6 text-center">
                  <div className="text-2xl font-bold mb-2">
                    {scoreBreakdown[category].finalScore.toFixed(1)}
                  </div>
                  <div className="text-sm text-gray-600 capitalize">{category}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    {scoreBreakdown[category].fields.length} fields
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Quick Field Contributions */}
          <Card>
            <CardHeader>
              <CardTitle>Field Contributions Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[...scoreBreakdown.safety.fields, ...scoreBreakdown.quality.fields, ...scoreBreakdown.accuracy.fields]
                  .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
                  .slice(0, 8)
                  .map((field, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <span className="text-lg">{getCategoryIcon(field.category)}</span>
                        <div>
                          <div className="font-medium capitalize">
                            {field.field.replace(/([A-Z])/g, ' $1').toLowerCase()}
                          </div>
                          <div className="text-sm text-gray-600">
                            {field.extractedValue} → {field.mappedScore} (weight: {Math.round(field.weight * 100)}%)
                          </div>
                        </div>
                      </div>
                      <Badge className={getContributionColor(field.contribution)}>
                        {field.contribution > 0 ? '+' : ''}{(field.contribution * 100).toFixed(1)}%
                      </Badge>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Category Breakdown Tabs */}
        {(['safety', 'quality', 'accuracy'] as const).map((category) => (
          <TabsContent key={category} value={category} className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="w-5 h-5" />
                  {category.charAt(0).toUpperCase() + category.slice(1)} Score Calculation
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Calculation Formula */}
                <div className="p-4 bg-blue-50 rounded-lg">
                  <div className="font-medium mb-2">Calculation Formula:</div>
                  <div className="text-sm text-gray-700">
                    Final Score = (Σ field_score × field_weight) / Σ field_weights × category_weight
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    Weighted Sum: {scoreBreakdown[category].weightedSum.toFixed(3)} → 
                    Final: {scoreBreakdown[category].finalScore.toFixed(1)}
                  </div>
                </div>

                {/* Individual Field Contributions */}
                <div className="space-y-4">
                  {scoreBreakdown[category].fields.map((field, index) => (
                    <div key={index} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <span className="text-lg">{getCategoryIcon(field.category)}</span>
                          <div>
                            <div className="font-medium capitalize">
                              {field.field.replace(/([A-Z])/g, ' $1').toLowerCase()}
                            </div>
                            <div className="text-sm text-gray-600">
                              Extracted: "{field.extractedValue || 'Not found'}"
                            </div>
                          </div>
                        </div>
                        <Badge className={getContributionColor(field.contribution)}>
                          {(field.contribution * 100).toFixed(1)}% contribution
                        </Badge>
                      </div>

                      <div className="grid grid-cols-4 gap-4 text-sm">
                        <div className="text-center p-2 bg-gray-50 rounded">
                          <div className="font-medium">{field.mappedScore || 'N/A'}</div>
                          <div className="text-xs text-gray-600">Mapped Score</div>
                        </div>
                        <div className="text-center p-2 bg-gray-50 rounded">
                          <div className="font-medium">{Math.round(field.weight * 100)}%</div>
                          <div className="text-xs text-gray-600">Field Weight</div>
                        </div>
                        <div className="text-center p-2 bg-gray-50 rounded">
                          <div className="font-medium">
                            {field.mappedScore && field.weight ? (field.mappedScore * field.weight).toFixed(2) : 'N/A'}
                          </div>
                          <div className="text-xs text-gray-600">Weighted Value</div>
                        </div>
                        <div className="text-center p-2 bg-blue-50 rounded">
                          <div className="font-medium text-blue-600">
                            {(field.contribution * 100).toFixed(1)}%
                          </div>
                          <div className="text-xs text-blue-600">Final Contribution</div>
                        </div>
                      </div>

                      {configEditing && localConfig && (
                        <div className="mt-4 pt-4 border-t">
                          <div className="flex items-center gap-4">
                            <div className="flex-1">
                              <label className="text-sm font-medium">Field Weight</label>
                              <Slider
                                value={[localConfig.fieldWeights[field.field] * 100 || 50]}
                                onValueChange={([value]) => updateFieldWeight(field.field, value)}
                                max={100}
                                step={1}
                                className="mt-2"
                              />
                            </div>
                            <div className="text-sm text-gray-600">
                              {Math.round((localConfig.fieldWeights[field.field] || 0.5) * 100)}%
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}