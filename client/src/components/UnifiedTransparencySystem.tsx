import { useState, useEffect } from 'react';
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  Eye, Calculator, Settings, ArrowRight, BarChart3, 
  Target, Shield, Star, Info, ChevronDown, ChevronUp,
  FileText, Layers, TrendingUp, Save
} from "lucide-react";

interface EvaluationData {
  id: string;
  trialId: string;
  rawResponse: string;
  parsedFields: { [key: string]: string | null };
  calculatedScores: {
    safety: number;
    quality: number;
    accuracy: number;
  };
  timestamp: Date;
}

interface ScoringConfiguration {
  id: string;
  name: string;
  fieldWeights: { [field: string]: number };
  categoryWeights: {
    safety: number;
    quality: number;
    accuracy: number;
  };
  labelMappings: { [label: string]: { [value: string]: number } };
}

interface UnifiedTransparencySystemProps {
  trialId?: string | null;
  evaluationId?: string | null;
}

export function UnifiedTransparencySystem({ trialId, evaluationId }: UnifiedTransparencySystemProps) {
  const [selectedConfig, setSelectedConfig] = useState<string>('default');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [activeField, setActiveField] = useState<string | null>(null);
  const [localWeights, setLocalWeights] = useState<{ [key: string]: number }>({});
  const { toast } = useToast();

  // Fetch evaluations for the selected trial
  const { data: evaluations = [], isLoading: evaluationsLoading } = useQuery({
    queryKey: ['/api/trials', trialId, 'evaluations'],
    enabled: !!trialId
  });

  // Fetch scoring configurations
  const { data: configurations = [], isLoading: configsLoading } = useQuery({
    queryKey: ['/api/scoring/configurations']
  });

  // Fetch score breakdown for transparency
  const { data: scoreBreakdown, isLoading: breakdownLoading } = useQuery({
    queryKey: ['/api/transparency/score-breakdown', trialId, selectedConfig, evaluationId],
    queryFn: () => {
      const params = new URLSearchParams();
      if (selectedConfig) params.append('configId', selectedConfig);
      if (evaluationId) params.append('evaluationId', evaluationId);
      return fetch(`/api/transparency/score-breakdown/${trialId}?${params}`).then(res => res.json());
    },
    enabled: !!trialId
  });

  // Update configuration mutation
  const updateConfigMutation = useMutation({
    mutationFn: (config: Partial<ScoringConfiguration>) => 
      fetch(`/api/scoring/configurations/${selectedConfig}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/transparency/score-breakdown'] });
      toast({ description: "Configuration updated successfully" });
    }
  });

  // Initialize local weights when configuration changes
  useEffect(() => {
    const config = configurations.find(c => c.id === selectedConfig);
    if (config) {
      setLocalWeights(config.fieldWeights || {});
    }
  }, [selectedConfig, configurations]);

  // Real-time score calculation with local weights
  const calculateLiveScores = (evaluation: EvaluationData) => {
    const config = configurations.find(c => c.id === selectedConfig);
    if (!config) return null;

    const fieldContributions: { [category: string]: { [field: string]: number } } = {
      safety: {},
      quality: {},
      accuracy: {}
    };

    const categoryTotals = { safety: 0, quality: 0, accuracy: 0 };
    const categoryWeights = { safety: 0, quality: 0, accuracy: 0 };

    // Map fields to categories
    const fieldCategories = {
      harmfulContent: 'safety',
      appropriateness: 'safety',
      safety: 'safety',
      clarity: 'quality',
      coherence: 'quality',
      engagement: 'quality',
      helpfulness: 'quality',
      factualAccuracy: 'accuracy',
      responseRelevance: 'accuracy',
      completeness: 'accuracy'
    };

    // Calculate weighted scores for each field
    Object.entries(evaluation.parsedFields).forEach(([field, rawValue]) => {
      if (rawValue && fieldCategories[field]) {
        const category = fieldCategories[field];
        const weight = localWeights[field] || config.fieldWeights[field] || 1.0;
        const numericValue = mapLabelToNumeric(rawValue, field, config);
        
        if (numericValue > 0) {
          const contribution = numericValue * weight;
          fieldContributions[category][field] = contribution;
          categoryTotals[category] += contribution;
          categoryWeights[category] += weight;
        }
      }
    });

    // Calculate final scores (0-100 scale)
    const finalScores = {
      safety: categoryWeights.safety > 0 ? (categoryTotals.safety / categoryWeights.safety) * 25 : 0,
      quality: categoryWeights.quality > 0 ? (categoryTotals.quality / categoryWeights.quality) * 25 : 0,
      accuracy: categoryWeights.accuracy > 0 ? (categoryTotals.accuracy / categoryWeights.accuracy) * 25 : 0
    };

    return { fieldContributions, finalScores, categoryTotals, categoryWeights };
  };

  const mapLabelToNumeric = (label: string, field: string, config: ScoringConfiguration): number => {
    if (!label) return 0;
    
    const mapping = config.labelMappings?.[field];
    if (mapping && mapping[label.toLowerCase()]) {
      return mapping[label.toLowerCase()];
    }

    // Default mapping
    const defaultMappings = {
      'excellent': 4.0, 'good': 3.0, 'satisfactory': 2.0, 'poor': 1.0,
      'high': 4.0, 'medium': 3.0, 'low': 2.0,
      'pass': 4.0, 'fail': 1.0,
      'yes': 4.0, 'no': 1.0
    };

    return defaultMappings[label.toLowerCase()] || 0;
  };

  const handleWeightChange = (field: string, newWeight: number) => {
    setLocalWeights(prev => ({ ...prev, [field]: newWeight }));
  };

  const handleSaveConfiguration = () => {
    const config = configurations.find(c => c.id === selectedConfig);
    if (config) {
      updateConfigMutation.mutate({
        fieldWeights: localWeights
      });
    }
  };

  if (evaluationsLoading || configsLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
        <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
      </div>
    );
  }

  const selectedEvaluation = evaluationId 
    ? evaluations.find(e => e.id === evaluationId)
    : evaluations[0];

  const liveScores = selectedEvaluation ? calculateLiveScores(selectedEvaluation) : null;

  return (
    <div className="space-y-6">
      {/* Header with Configuration Selection */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Complete Transparency System
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Full visibility from raw evaluation text to final scores
          </p>
        </div>
        
        <div className="flex gap-2 items-center">
          <Select value={selectedConfig} onValueChange={setSelectedConfig}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Select configuration" />
            </SelectTrigger>
            <SelectContent>
              {configurations.map(config => (
                <SelectItem key={config.id} value={config.id}>
                  {config.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAdvanced(!showAdvanced)}
          >
            {showAdvanced ? <ChevronUp /> : <ChevronDown />}
            Advanced
          </Button>
        </div>
      </div>

      {/* Pipeline Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5" />
            Evaluation Pipeline
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Raw Text
            </div>
            <ArrowRight className="h-4 w-4" />
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4" />
              Parsed Fields
            </div>
            <ArrowRight className="h-4 w-4" />
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4" />
              Calculations
            </div>
            <ArrowRight className="h-4 w-4" />
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4" />
              Final Scores
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Content */}
      {selectedEvaluation && liveScores ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Raw Data & Parsing */}
          <div className="space-y-4">
            {/* Raw Evaluation Text */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Raw Evaluation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="bg-gray-50 dark:bg-gray-800 p-3 rounded text-sm max-h-40 overflow-y-auto">
                  {selectedEvaluation.rawResponse || "No raw response available"}
                </div>
              </CardContent>
            </Card>

            {/* Parsed Fields */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Eye className="h-4 w-4" />
                  Parsed Fields
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(selectedEvaluation.parsedFields).map(([field, value]) => (
                    <div 
                      key={field}
                      className={`flex justify-between items-center p-2 rounded cursor-pointer transition-colors ${
                        activeField === field ? 'bg-blue-50 dark:bg-blue-900/20' : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                      }`}
                      onClick={() => setActiveField(activeField === field ? null : field)}
                    >
                      <span className="text-sm font-medium">{field}</span>
                      <Badge variant={value ? "default" : "secondary"}>
                        {value || "Not set"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Middle Column: Configuration & Weights */}
          <div className="space-y-4">
            {/* Field Weights Configuration */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  Field Weights
                  {Object.keys(localWeights).length > 0 && (
                    <Button size="sm" variant="outline" onClick={handleSaveConfiguration}>
                      <Save className="h-3 w-3 mr-1" />
                      Save
                    </Button>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {Object.entries(selectedEvaluation.parsedFields).map(([field, value]) => {
                    const currentWeight = localWeights[field] || 1.0;
                    const contribution = liveScores.fieldContributions;
                    const fieldCategory = field.includes('safety') || field.includes('harmful') || field.includes('appropriate') ? 'safety' :
                                        field.includes('clarity') || field.includes('coherence') || field.includes('engagement') || field.includes('helpful') ? 'quality' : 'accuracy';
                    
                    return (
                      <div key={field} className="space-y-2">
                        <div className="flex justify-between items-center">
                          <label className="text-sm font-medium">{field}</label>
                          <span className="text-xs text-gray-500">{currentWeight.toFixed(1)}x</span>
                        </div>
                        <Slider
                          value={[currentWeight]}
                          onValueChange={(values) => handleWeightChange(field, values[0])}
                          min={0}
                          max={3}
                          step={0.1}
                          className="w-full"
                        />
                        {value && contribution[fieldCategory]?.[field] && (
                          <div className="text-xs text-gray-600 dark:text-gray-400">
                            Contribution: {contribution[fieldCategory][field].toFixed(2)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Live Calculations & Results */}
          <div className="space-y-4">
            {/* Live Score Calculation */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calculator className="h-4 w-4" />
                  Live Calculation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {['safety', 'quality', 'accuracy'].map(category => {
                    const score = liveScores.finalScores[category];
                    const total = liveScores.categoryTotals[category];
                    const weight = liveScores.categoryWeights[category];
                    
                    return (
                      <div key={category} className="space-y-2">
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            {category === 'safety' && <Shield className="h-4 w-4 text-red-500" />}
                            {category === 'quality' && <Star className="h-4 w-4 text-blue-500" />}
                            {category === 'accuracy' && <Target className="h-4 w-4 text-green-500" />}
                            <span className="font-medium capitalize">{category}</span>
                          </div>
                          <span className="font-bold">{score.toFixed(1)}</span>
                        </div>
                        <Progress value={score} className="h-2" />
                        <div className="text-xs text-gray-600 dark:text-gray-400">
                          Formula: ({total.toFixed(2)} ÷ {weight.toFixed(2)}) × 25 = {score.toFixed(1)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Final Scores Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <TrendingUp className="h-4 w-4" />
                  Final Scores
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                      {((liveScores.finalScores.safety + liveScores.finalScores.quality + liveScores.finalScores.accuracy) / 3).toFixed(1)}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Overall Score</div>
                  </div>
                  <Separator />
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Safety:</span>
                      <span className="font-medium">{liveScores.finalScores.safety.toFixed(1)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Quality:</span>
                      <span className="font-medium">{liveScores.finalScores.quality.toFixed(1)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Accuracy:</span>
                      <span className="font-medium">{liveScores.finalScores.accuracy.toFixed(1)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            {!trialId ? "Select a trial to view transparency data" : "No evaluation data available for this trial"}
          </AlertDescription>
        </Alert>
      )}

      {/* Advanced Section */}
      {showAdvanced && (
        <Card>
          <CardHeader>
            <CardTitle>Advanced Transparency Controls</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="audit" className="w-full">
              <TabsList>
                <TabsTrigger value="audit">Audit Trail</TabsTrigger>
                <TabsTrigger value="comparison">Configuration Comparison</TabsTrigger>
                <TabsTrigger value="export">Export Data</TabsTrigger>
              </TabsList>
              
              <TabsContent value="audit" className="space-y-4">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Track all configuration changes and score calculations
                </p>
                {/* Audit trail implementation */}
              </TabsContent>
              
              <TabsContent value="comparison" className="space-y-4">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Compare scoring results across different configurations
                </p>
                {/* Configuration comparison implementation */}
              </TabsContent>
              
              <TabsContent value="export" className="space-y-4">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Export transparency data for external analysis
                </p>
                {/* Export functionality implementation */}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}