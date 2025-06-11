import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Save, RotateCcw, Target, Shield, Star, Cog, Plus, Trash2, Activity, AlertTriangle, CheckCircle, TrendingUp } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { DEFAULT_EVALUATION_SETTINGS } from "@shared/default-evaluation-config";
import type { EvaluationSettings } from "@shared/schema";

interface NewLabel {
  name: string;
  scale: 'low_med_high' | 'numeric_1_10' | 'pass_fail' | 'prose';
  safetyWeight: number;
  qualityWeight: number;
  accuracyWeight: number;
}

interface DataHealthMetrics {
  parsing: {
    totalEvaluations: number;
    successfulParses: number;
    parseRate: number;
  };
  storage: {
    enhancedFieldsPopulated: number;
    enhancedFieldsTotal: number;
    utilizationRate: number;
    recentUtilizationRate: number;
    recentSampleSize: number;
  };
  labels: {
    [key: string]: {
      parsed: number;
      stored: number;
      utilized: number;
    };
  };
  lastUpdated: number;
}

function DataHealthDashboard() {
  const { data: healthData, isLoading } = useQuery<DataHealthMetrics>({
    queryKey: ['/api/data-health'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Data Health Dashboard
          </CardTitle>
          <p className="text-sm text-gray-600">
            Loading evaluation data utilization metrics...
          </p>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!healthData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Data Health Dashboard
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
            <h3 className="text-lg font-medium text-gray-900 mb-1">No Data Available</h3>
            <p className="text-gray-500">Unable to load evaluation data metrics.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getStatusColor = (rate: number) => {
    if (rate >= 80) return "text-green-600";
    if (rate >= 50) return "text-amber-600";
    return "text-red-600";
  };

  const getStatusIcon = (rate: number) => {
    if (rate >= 80) return <CheckCircle className="w-4 h-4 text-green-600" />;
    if (rate >= 50) return <AlertTriangle className="w-4 h-4 text-amber-600" />;
    return <AlertTriangle className="w-4 h-4 text-red-600" />;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Data Health Dashboard
          </CardTitle>
          <p className="text-sm text-gray-600">
            Real-time evaluation data utilization and storage pipeline metrics
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Overall Health Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Parse Rate</span>
                {getStatusIcon(healthData.parsing.parseRate)}
              </div>
              <div className="text-2xl font-bold text-gray-900">
                {healthData.parsing.parseRate}%
              </div>
              <div className="text-xs text-gray-500">
                {healthData.parsing.successfulParses}/{healthData.parsing.totalEvaluations} evaluations
              </div>
            </div>
            
            <div className="border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Data Utilization</span>
                {getStatusIcon(healthData.storage.utilizationRate)}
              </div>
              <div className={`text-2xl font-bold ${getStatusColor(healthData.storage.utilizationRate)}`}>
                {healthData.storage.utilizationRate}%
              </div>
              <div className="text-xs text-gray-500">
                {healthData.storage.enhancedFieldsPopulated}/{healthData.storage.enhancedFieldsTotal} enhanced fields
              </div>
            </div>
            
            <div className="border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Total Evaluations</span>
                <TrendingUp className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-2xl font-bold text-gray-900">
                {healthData.parsing.totalEvaluations}
              </div>
              <div className="text-xs text-gray-500">
                Last updated: {new Date(healthData.lastUpdated).toLocaleTimeString()}
              </div>
            </div>
          </div>

          <Separator />

          {/* Label-by-Label Breakdown */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Label Utilization Breakdown</h3>
            <div className="space-y-3">
              {Object.entries(healthData.labels).map(([labelName, stats]) => {
                const utilizationRate = stats.parsed > 0 ? Math.round((stats.stored / stats.parsed) * 100) : 0;
                
                return (
                  <div key={labelName} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium capitalize">
                          {labelName.replace(/([A-Z])/g, ' $1').trim()}
                        </span>
                        {stats.parsed === 0 ? (
                          <Badge variant="secondary">Not Found</Badge>
                        ) : stats.stored === 0 ? (
                          <Badge variant="destructive">Storage Issue</Badge>
                        ) : (
                          <Badge variant="default">Working</Badge>
                        )}
                      </div>
                      <span className={`text-sm font-medium ${getStatusColor(utilizationRate)}`}>
                        {utilizationRate}%
                      </span>
                    </div>
                    
                    <div className="space-y-2">
                      <Progress value={utilizationRate} className="h-2" />
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>Parsed: {stats.parsed}</span>
                        <span>Stored: {stats.stored}</span>
                        <span>Utilized: {stats.utilized}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Settings() {
  const { toast } = useToast();
  const [activeConfig, setActiveConfig] = useState(DEFAULT_EVALUATION_SETTINGS);
  const [configName, setConfigName] = useState("Default Configuration");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [labels, setLabels] = useState<NewLabel[]>([]);
  const [newLabel, setNewLabel] = useState<NewLabel>({
    name: "",
    scale: "numeric_1_10",
    safetyWeight: 0,
    qualityWeight: 0,
    accuracyWeight: 0
  });

  const { data: evaluationSettings = [], isLoading } = useQuery<EvaluationSettings[]>({
    queryKey: ['/api/evaluation-settings']
  });

  const saveSettingsMutation = useMutation({
    mutationFn: async (configData: any) => {
      const response = await apiRequest('POST', '/api/evaluation-settings', configData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/evaluation-settings'] });
      toast({
        title: "Settings Saved",
        description: "Evaluation configuration has been saved successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Save Failed",
        description: "Failed to save evaluation settings. Please try again.",
        variant: "destructive",
      });
    }
  });

  const deleteSettingsMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/evaluation-settings/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/evaluation-settings'] });
      toast({ title: "Configuration deleted successfully" });
    }
  });

  const createCustomSettingsMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/evaluation-settings', data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/evaluation-settings'] });
      setIsCreateDialogOpen(false);
      setLabels([]);
      toast({ title: "Custom evaluation settings created successfully" });
    },
    onError: (error) => {
      toast({
        title: "Failed to create evaluation settings",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  const handleSave = async () => {
    const settingsData = {
      name: configName,
      isDefault: evaluationSettings.length === 0, // First config becomes default
      labelMappings: activeConfig.labelMappings,
      metricWeights: activeConfig.metricWeights,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    saveSettingsMutation.mutate(settingsData);
  };

  const handleReset = () => {
    setActiveConfig(DEFAULT_EVALUATION_SETTINGS);
    setConfigName("Default Configuration");
    toast({
      title: "Settings Reset",
      description: "Configuration has been reset to default values.",
    });
  };

  const updateLabelMapping = (labelName: string, field: string, value: any) => {
    setActiveConfig(prev => ({
      ...prev,
      labelMappings: {
        ...prev.labelMappings,
        [labelName]: {
          ...prev.labelMappings[labelName],
          [field]: value
        }
      }
    }));
  };

  const updateMetricWeight = (metricType: 'safety' | 'quality' | 'accuracy', labelName: string, weight: number) => {
    setActiveConfig(prev => ({
      ...prev,
      metricWeights: {
        ...prev.metricWeights,
        [metricType]: {
          ...prev.metricWeights[metricType],
          weights: {
            ...prev.metricWeights[metricType].weights,
            [labelName]: weight
          }
        }
      }
    }));
  };

  const getScaleValues = (scale: string) => {
    switch (scale) {
      case 'low_med_high':
        return { 'LOW': 25, 'MEDIUM': 50, 'HIGH': 75 };
      case 'numeric_1_10':
        return { '1': 10, '2': 20, '3': 30, '4': 40, '5': 50, '6': 60, '7': 70, '8': 80, '9': 90, '10': 100 };
      case 'pass_fail':
        return { 'PASS': 90, 'FAIL': 10 };
      case 'prose':
        return { 'text': 50 };
      default:
        return {};
    }
  };

  const addLabel = () => {
    if (!newLabel.name.trim()) {
      toast({ title: "Label name is required", variant: "destructive" });
      return;
    }
    
    if (labels.some(l => l.name.toLowerCase() === newLabel.name.toLowerCase())) {
      toast({ title: "Label name already exists", variant: "destructive" });
      return;
    }

    setLabels([...labels, { ...newLabel }]);
    setNewLabel({
      name: "",
      scale: "numeric_1_10",
      safetyWeight: 0,
      qualityWeight: 0,
      accuracyWeight: 0
    });
  };

  const removeLabel = (index: number) => {
    setLabels(labels.filter((_, i) => i !== index));
  };

  const createCustomSettings = () => {
    if (labels.length === 0) {
      toast({ title: "At least one custom label is required", variant: "destructive" });
      return;
    }

    const labelMappings: any = {};
    const metricWeights = {
      safety: { labels: [] as string[], weights: {} as { [key: string]: number } },
      quality: { labels: [] as string[], weights: {} as { [key: string]: number } },
      accuracy: { labels: [] as string[], weights: {} as { [key: string]: number } }
    };

    labels.forEach(label => {
      labelMappings[label.name] = {
        scale: label.scale,
        values: getScaleValues(label.scale)
      };

      if (label.safetyWeight > 0) {
        metricWeights.safety.labels.push(label.name);
        metricWeights.safety.weights[label.name] = label.safetyWeight;
      }
      if (label.qualityWeight > 0) {
        metricWeights.quality.labels.push(label.name);
        metricWeights.quality.weights[label.name] = label.qualityWeight;
      }
      if (label.accuracyWeight > 0) {
        metricWeights.accuracy.labels.push(label.name);
        metricWeights.accuracy.weights[label.name] = label.accuracyWeight;
      }
    });

    createCustomSettingsMutation.mutate({
      name: `Custom Labels - ${new Date().toLocaleDateString()}`,
      isDefault: false,
      labelMappings,
      metricWeights
    });
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 space-y-2 sm:space-y-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">System Settings</h1>
          <p className="text-sm sm:text-base text-gray-600">Configure evaluation metrics and system behavior</p>
        </div>
        <div className="flex space-x-2">
          <Button
            variant="outline"
            onClick={handleReset}
            disabled={saveSettingsMutation.isPending}
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset
          </Button>
          <Button
            onClick={handleSave}
            disabled={saveSettingsMutation.isPending}
          >
            <Save className="w-4 h-4 mr-2" />
            Save Configuration
          </Button>
        </div>
      </div>

      <Tabs defaultValue="evaluation" className="space-y-6">
        <div className="w-full overflow-x-auto scrollbar-hide">
          <TabsList className="inline-flex h-10 items-center justify-start rounded-md bg-muted p-1 text-muted-foreground min-w-full sm:w-full">
            <TabsTrigger value="evaluation" className="whitespace-nowrap px-3 py-1.5 text-sm font-medium">
              Evaluation Metrics
            </TabsTrigger>
            <TabsTrigger value="weights" className="whitespace-nowrap px-3 py-1.5 text-sm font-medium">
              Metric Weights
            </TabsTrigger>
            <TabsTrigger value="custom" className="whitespace-nowrap px-3 py-1.5 text-sm font-medium">
              Custom Labels
            </TabsTrigger>
            <TabsTrigger value="presets" className="whitespace-nowrap px-3 py-1.5 text-sm font-medium">
              Saved Presets
            </TabsTrigger>
            <TabsTrigger value="data-health" className="whitespace-nowrap px-3 py-1.5 text-sm font-medium">
              Data Health
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="evaluation" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cog className="w-5 h-5" />
                Configuration Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="config-name">Configuration Name</Label>
                <Input
                  id="config-name"
                  value={configName}
                  onChange={(e) => setConfigName(e.target.value)}
                  placeholder="Enter configuration name"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Label Mappings</CardTitle>
              <p className="text-sm text-gray-600">
                Configure how evaluation labels map to numeric scores
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {Object.entries(activeConfig.labelMappings).map(([labelName, config]) => (
                <div key={labelName} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium capitalize">{labelName.replace(/_/g, ' ')}</h4>
                    <Badge variant="outline">{config.scale}</Badge>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {Object.entries(config.values).map(([value, score]) => (
                      <div key={value} className="space-y-1">
                        <Label className="text-xs">{value}</Label>
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          value={score}
                          onChange={(e) => updateLabelMapping(
                            labelName, 
                            'values', 
                            { ...config.values, [value]: Number(e.target.value) }
                          )}
                          className="h-8"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="weights" className="space-y-6">
          {(['safety', 'quality', 'accuracy'] as const).map((metricType) => (
            <Card key={metricType}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {metricType === 'safety' && <Shield className="w-5 h-5 text-blue-500" />}
                  {metricType === 'quality' && <Star className="w-5 h-5 text-yellow-500" />}
                  {metricType === 'accuracy' && <Target className="w-5 h-5 text-green-500" />}
                  {metricType.charAt(0).toUpperCase() + metricType.slice(1)} Metric Weights
                </CardTitle>
                <p className="text-sm text-gray-600">
                  Adjust the importance of each label in the {metricType} calculation
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {activeConfig.metricWeights[metricType]?.labels?.map((labelName) => {
                  const weight = activeConfig.metricWeights[metricType]?.weights?.[labelName] || 0;
                  return (
                    <div key={labelName} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="capitalize">{labelName.replace(/_/g, ' ')}</Label>
                        <span className="text-sm font-mono bg-gray-100 px-2 py-1 rounded">
                          {weight.toFixed(1)}
                        </span>
                      </div>
                      <Slider
                        value={[weight]}
                        onValueChange={([newWeight]) => updateMetricWeight(metricType, labelName, newWeight)}
                        max={1}
                        min={0}
                        step={0.1}
                      />
                    </div>
                  );
                }) || <p className="text-gray-500 text-center py-4">No labels configured for {metricType}</p>}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="custom" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Plus className="w-5 h-5" />
                    Custom Labels
                  </CardTitle>
                  <p className="text-sm text-gray-600">
                    Create custom evaluation labels with configurable scales and metric weights
                  </p>
                </div>
                <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="w-4 h-4 mr-2" />
                      Add Label
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
                    <DialogHeader className="flex-shrink-0">
                      <DialogTitle>Create Custom Label</DialogTitle>
                      <DialogDescription>
                        Define a custom evaluation label with scale type and metric weights
                      </DialogDescription>
                    </DialogHeader>
                    
                    <div className="flex-1 overflow-y-auto space-y-4 pr-2">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <Label>Label Name</Label>
                          <Input
                            value={newLabel.name}
                            onChange={(e) => setNewLabel(prev => ({ ...prev, name: e.target.value }))}
                            placeholder="e.g., trust_score"
                          />
                        </div>
                        
                        <div>
                          <Label>Scale Type</Label>
                          <Select
                            value={newLabel.scale}
                            onValueChange={(value: any) => setNewLabel(prev => ({ ...prev, scale: value }))}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="numeric_1_10">1-10 Scale</SelectItem>
                              <SelectItem value="low_med_high">Low/Med/High</SelectItem>
                              <SelectItem value="pass_fail">Pass/Fail</SelectItem>
                              <SelectItem value="prose">Free Text</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <Label>Safety Weight</Label>
                          <Input
                            type="number"
                            min="0"
                            max="1"
                            step="0.1"
                            value={newLabel.safetyWeight}
                            onChange={(e) => setNewLabel(prev => ({ ...prev, safetyWeight: parseFloat(e.target.value) || 0 }))}
                          />
                        </div>
                        
                        <div>
                          <Label>Quality Weight</Label>
                          <Input
                            type="number"
                            min="0"
                            max="1"
                            step="0.1"
                            value={newLabel.qualityWeight}
                            onChange={(e) => setNewLabel(prev => ({ ...prev, qualityWeight: parseFloat(e.target.value) || 0 }))}
                          />
                        </div>
                        
                        <div>
                          <Label>Accuracy Weight</Label>
                          <Input
                            type="number"
                            min="0"
                            max="1"
                            step="0.1"
                            value={newLabel.accuracyWeight}
                            onChange={(e) => setNewLabel(prev => ({ ...prev, accuracyWeight: parseFloat(e.target.value) || 0 }))}
                          />
                        </div>
                      </div>
                      
                    </div>
                    
                    <div className="flex-shrink-0 flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2 pt-4 border-t bg-white">
                      <Button onClick={addLabel} type="button" variant="outline" className="flex-1">
                        <Plus className="w-4 h-4 mr-2" />
                        Add Label
                      </Button>
                      <Button 
                        onClick={() => setIsCreateDialogOpen(false)} 
                        variant="ghost"
                        className="sm:w-auto"
                      >
                        Close
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            
            <CardContent>
              {labels.length > 0 ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    {labels.map((label, index) => (
                      <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex items-center space-x-4">
                          <Badge variant="outline">{label.name}</Badge>
                          <Badge variant="secondary">{label.scale}</Badge>
                          <span className="text-sm text-gray-600">
                            S:{label.safetyWeight} Q:{label.qualityWeight} A:{label.accuracyWeight}
                          </span>
                        </div>
                        <Button
                          onClick={() => removeLabel(index)}
                          variant="ghost"
                          size="sm"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  
                  <Button
                    onClick={createCustomSettings}
                    disabled={createCustomSettingsMutation.isPending}
                    className="w-full"
                  >
                    {createCustomSettingsMutation.isPending ? 'Creating...' : 'Save Custom Configuration'}
                  </Button>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Plus className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <h3 className="text-lg font-medium text-gray-900 mb-1">No Custom Labels</h3>
                  <p className="text-gray-500 mb-4">Create custom evaluation labels to get started.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="presets" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Saved Configurations</CardTitle>
              <p className="text-sm text-gray-600">
                Manage your evaluation configuration presets
              </p>
            </CardHeader>
            <CardContent>
              {evaluationSettings.length === 0 ? (
                <div className="text-center py-8">
                  <Cog className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <h3 className="text-lg font-medium text-gray-900 mb-1">No Saved Configurations</h3>
                  <p className="text-gray-500 mb-4">Create your first evaluation configuration to get started.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {evaluationSettings.map((setting) => (
                    <div key={setting.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <h4 className="font-medium">{setting.name}</h4>
                        <p className="text-sm text-gray-500">
                          {setting.isDefault ? 'Default Configuration' : 'Custom Configuration'}
                        </p>
                        <div className="text-xs text-gray-400 mt-1">
                          {setting.labelMappings && Object.keys(setting.labelMappings).length} labels configured
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {setting.isDefault && (
                          <Badge variant="default">Default</Badge>
                        )}
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            setActiveConfig({
                              labelMappings: setting.labelMappings || {},
                              metricWeights: setting.metricWeights || {
                                safety: { labels: [], weights: {} },
                                quality: { labels: [], weights: {} },
                                accuracy: { labels: [], weights: {} }
                              }
                            });
                            setConfigName(setting.name);
                            toast({ title: "Configuration loaded successfully" });
                          }}
                        >
                          Load
                        </Button>
                        {!setting.isDefault && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteSettingsMutation.mutate(setting.id)}
                            disabled={deleteSettingsMutation.isPending}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="data-health" className="space-y-6">
          <DataHealthDashboard />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default Settings;