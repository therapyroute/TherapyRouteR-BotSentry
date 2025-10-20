import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Save, RotateCcw, Target, Trash2 } from "lucide-react";
import type { EvaluationSettings } from "@shared/schema";
import { FieldMappingInterface } from "@/components/FieldMappingInterface";

export default function Settings() {
  const { toast } = useToast();
  
  const { data: allSettings, isLoading } = useQuery<EvaluationSettings[]>({
    queryKey: ['/api/evaluation-settings']
  });

  const deleteSettingsMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('DELETE', `/api/evaluation-settings/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/evaluation-settings'] });
      toast({ title: "Configuration deleted successfully" });
    },
    onError: (error) => {
      toast({ 
        title: "Failed to delete configuration", 
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive" 
      });
    }
  });

  const handleLoadConfiguration = (setting: EvaluationSettings) => {
    try {
      // Parse the saved configuration (handle both string and object formats)
      const metricWeights = typeof setting.metricWeights === 'string' 
        ? JSON.parse(setting.metricWeights) 
        : setting.metricWeights;
      const labelMappings = typeof setting.labelMappings === 'string'
        ? JSON.parse(setting.labelMappings || '{}')
        : (setting.labelMappings || {});
      
      // Reconstruct the field mapping config format
      const config: any = {};
      
      // Process each category
      ['safety', 'quality', 'accuracy'].forEach(category => {
        const categoryData = metricWeights[category];
        if (categoryData?.labels) {
          categoryData.labels.forEach((fieldName: string) => {
            config[fieldName] = {
              enabled: true,
              weight: (categoryData.weights[fieldName] || 0.25) * 100, // Convert back to 0-100 scale
              category: category,
              labelMapping: labelMappings[fieldName] || {}
            };
          });
        }
      });
      
      // Save to localStorage for FieldMappingInterface to load
      localStorage.setItem('fieldMappingConfig', JSON.stringify(config));
      
      toast({ 
        title: "Configuration loaded successfully",
        description: "Refresh the page to see changes or switch to Evaluation Configuration tab"
      });
      
      // Refresh to apply changes
      setTimeout(() => window.location.reload(), 1500);
    } catch (error) {
      console.error('Failed to load configuration:', error);
      toast({ 
        title: "Failed to load configuration", 
        description: "Invalid configuration data",
        variant: "destructive" 
      });
    }
  };

  const handleReset = () => {
    if (confirm('Reset all configurations to defaults?')) {
      localStorage.removeItem('fieldMappingConfig');
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      <div className="max-w-full mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-6 h-screen flex flex-col">
        <div className="flex-shrink-0 flex flex-col sm:flex-row sm:items-center justify-between mb-6 space-y-2 sm:space-y-0">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 truncate">Evaluation Configuration</h1>
            <p className="text-sm sm:text-base text-gray-600 truncate">Configure which fields contribute to scores</p>
          </div>
          <Button
            variant="outline"
            onClick={handleReset}
            className="flex-shrink-0"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset to Defaults
          </Button>
        </div>

        <div className="flex-1 overflow-hidden">
          <Tabs defaultValue="field-mapping" className="h-full flex flex-col">
            <TabsList className="grid w-full grid-cols-2 flex-shrink-0">
              <TabsTrigger value="field-mapping">Evaluation Configuration</TabsTrigger>
              <TabsTrigger value="presets">Saved Configurations</TabsTrigger>
            </TabsList>

            <TabsContent value="field-mapping" className="flex-1 overflow-hidden mt-6">
              <div className="h-full overflow-y-auto">
                <FieldMappingInterface />
              </div>
            </TabsContent>

            <TabsContent value="presets" className="flex-1 overflow-hidden mt-6">
              <div className="h-full overflow-y-auto space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Target className="w-5 h-5" />
                      Saved Configurations
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {isLoading ? (
                      <div className="space-y-3">
                        {Array.from({ length: 3 }).map((_, i) => (
                          <div key={i} className="animate-pulse">
                            <div className="h-16 bg-gray-200 rounded"></div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {allSettings?.map((setting) => (
                          <div key={setting.id} className="flex items-center justify-between p-4 border rounded-lg">
                            <div className="space-y-1">
                              <div className="font-medium">{setting.name}</div>
                              <div className="text-sm text-gray-500">
                                {setting.isDefault ? 'System Default' : 'Custom Configuration'}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleLoadConfiguration(setting)}
                              >
                                Load
                              </Button>
                              {!setting.isDefault && (
                                <Button
                                  variant="outline"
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
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}