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
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Save, RotateCcw, Target, Shield, Star, Cog } from "lucide-react";
import { DEFAULT_EVALUATION_SETTINGS } from "@shared/default-evaluation-config";
import type { EvaluationSettings } from "@shared/schema";

export default function Settings() {
  const { toast } = useToast();
  const [activeConfig, setActiveConfig] = useState(DEFAULT_EVALUATION_SETTINGS);
  const [configName, setConfigName] = useState("Default Configuration");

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
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="evaluation">Evaluation Metrics</TabsTrigger>
          <TabsTrigger value="weights">Metric Weights</TabsTrigger>
          <TabsTrigger value="presets">Saved Presets</TabsTrigger>
        </TabsList>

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
                {activeConfig.metricWeights[metricType].labels.map((labelName) => {
                  const weight = activeConfig.metricWeights[metricType].weights[labelName] || 0;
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
                })}
              </CardContent>
            </Card>
          ))}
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
                      </div>
                      <div className="flex items-center space-x-2">
                        {setting.isDefault && (
                          <Badge variant="default">Default</Badge>
                        )}
                        <Button variant="outline" size="sm">
                          Load
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}