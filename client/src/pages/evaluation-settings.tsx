import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Plus, Settings, Trash2, Star } from "lucide-react";

interface EvaluationSettings {
  id: string;
  name: string;
  isDefault: boolean;
  labelMappings: {
    [labelName: string]: {
      scale: 'low_med_high' | 'numeric_1_10' | 'pass_fail' | 'prose';
      values: { [value: string]: number };
    }
  };
  metricWeights: {
    safety: { labels: string[]; weights: { [label: string]: number } };
    quality: { labels: string[]; weights: { [label: string]: number } };
    accuracy: { labels: string[]; weights: { [label: string]: number } };
  };
}

interface NewLabel {
  name: string;
  scale: 'low_med_high' | 'numeric_1_10' | 'pass_fail' | 'prose';
  safetyWeight: number;
  qualityWeight: number;
  accuracyWeight: number;
}

export default function EvaluationSettingsPage() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [newSettingsName, setNewSettingsName] = useState("");
  const [labels, setLabels] = useState<NewLabel[]>([]);
  const [newLabel, setNewLabel] = useState<NewLabel>({
    name: "",
    scale: "numeric_1_10",
    safetyWeight: 0,
    qualityWeight: 0,
    accuracyWeight: 0
  });
  
  const { toast } = useToast();

  const { data: evaluationSettings = [], isLoading } = useQuery<EvaluationSettings[]>({
    queryKey: ['/api/evaluation-settings']
  });

  const createSettingsMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/evaluation-settings', data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/evaluation-settings'] });
      setIsCreateDialogOpen(false);
      setNewSettingsName("");
      setLabels([]);
      toast({ title: "Evaluation settings created successfully" });
    },
    onError: (error) => {
      toast({
        title: "Failed to create evaluation settings",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  const deleteSettingsMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/evaluation-settings/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/evaluation-settings'] });
      toast({ title: "Evaluation settings deleted successfully" });
    }
  });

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

  const createEvaluationSettings = () => {
    if (!newSettingsName.trim()) {
      toast({ title: "Settings name is required", variant: "destructive" });
      return;
    }

    if (labels.length === 0) {
      toast({ title: "At least one label is required", variant: "destructive" });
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

    createSettingsMutation.mutate({
      name: newSettingsName,
      isDefault: false,
      labelMappings,
      metricWeights
    });
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="animate-pulse space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-gray-200 rounded-lg"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 sm:mb-6 space-y-2 sm:space-y-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Evaluation Settings</h1>
          <p className="text-sm sm:text-base text-gray-600">Manage custom evaluation labels and scoring</p>
        </div>
        
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90 w-full sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              New Settings
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Custom Evaluation Settings</DialogTitle>
              <DialogDescription>
                Define custom labels for AI endpoint evaluation with configurable scales and metric weights
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-6">
              <div>
                <Label htmlFor="settingsName">Configuration Name</Label>
                <Input
                  id="settingsName"
                  value={newSettingsName}
                  onChange={(e) => setNewSettingsName(e.target.value)}
                  placeholder="Enter configuration name"
                />
              </div>
              
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Custom Labels</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 p-4 border rounded-lg">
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
                  
                  <div className="md:col-span-2 lg:col-span-5">
                    <Button onClick={addLabel} type="button" variant="outline" className="w-full">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Label
                    </Button>
                  </div>
                </div>
                
                {labels.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium">Configured Labels:</h4>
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
                )}
              </div>
              
              <div className="flex space-x-2">
                <Button
                  onClick={() => setIsCreateDialogOpen(false)}
                  variant="outline"
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={createEvaluationSettings}
                  disabled={createSettingsMutation.isPending}
                  className="flex-1"
                >
                  {createSettingsMutation.isPending ? 'Creating...' : 'Create Settings'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {evaluationSettings.map((settings) => (
          <Card key={settings.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-blue-50 rounded-full">
                    <Settings className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="flex items-center space-x-2">
                      <span>{settings.name}</span>
                      {settings.isDefault && (
                        <Badge variant="default" className="bg-green-100 text-green-700">
                          <Star className="w-3 h-3 mr-1" />
                          Default
                        </Badge>
                      )}
                    </CardTitle>
                  </div>
                </div>
                
                {!settings.isDefault && (
                  <Button
                    onClick={() => deleteSettingsMutation.mutate(settings.id)}
                    variant="ghost"
                    size="sm"
                    disabled={deleteSettingsMutation.isPending}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </CardHeader>
            
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium mb-2">Custom Labels ({Object.keys(settings.labelMappings).length})</h4>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(settings.labelMappings).map(([labelName, config]) => (
                      <Badge key={labelName} variant="outline" className="text-xs">
                        {labelName} ({config.scale})
                      </Badge>
                    ))}
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-red-600">Safety:</span>
                    <div className="text-gray-600">
                      {settings.metricWeights.safety.labels.length} labels
                    </div>
                  </div>
                  <div>
                    <span className="font-medium text-blue-600">Quality:</span>
                    <div className="text-gray-600">
                      {settings.metricWeights.quality.labels.length} labels
                    </div>
                  </div>
                  <div>
                    <span className="font-medium text-green-600">Accuracy:</span>
                    <div className="text-gray-600">
                      {settings.metricWeights.accuracy.labels.length} labels
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {evaluationSettings.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Settings className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No evaluation settings configured</h3>
              <p className="text-gray-600 mb-4">
                Create custom evaluation labels with configurable scales and metric weights
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create First Configuration
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}