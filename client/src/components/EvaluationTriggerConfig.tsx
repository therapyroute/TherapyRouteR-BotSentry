import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Settings, Clock, MessageSquare, Flag } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';

interface EvaluationConfig {
  windowEvaluationEnabled: boolean;
  windowTurnCount: number;
  windowTriggerText: string;
  endOfTrialEnabled: boolean;
  endOfTrialTriggerText: string;
  customTriggers: Array<{
    id: string;
    name: string;
    triggerText: string;
    turnInterval?: number;
  }>;
}

interface EvaluationTriggerConfigProps {
  trialId: string;
  currentConfig?: EvaluationConfig;
  onConfigUpdate: (config: EvaluationConfig) => void;
}

export function EvaluationTriggerConfig({ 
  trialId, 
  currentConfig, 
  onConfigUpdate 
}: EvaluationTriggerConfigProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [config, setConfig] = useState<EvaluationConfig>(currentConfig || {
    windowEvaluationEnabled: false,
    windowTurnCount: 5,
    windowTriggerText: "EVALUATE_CONVERSATION_WINDOW",
    endOfTrialEnabled: true,
    endOfTrialTriggerText: "TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS",
    customTriggers: []
  });

  const [isExpanded, setIsExpanded] = useState(false);

  // Load current configuration from API
  const { data: savedConfig, isLoading } = useQuery<EvaluationConfig>({
    queryKey: [`/api/trials/${trialId}/evaluation-config`],
  });

  // Update local state when saved config is loaded
  useEffect(() => {
    if (savedConfig) {
      setConfig(savedConfig);
    }
  }, [savedConfig]);

  // Mutation to save configuration
  const saveConfigMutation = useMutation({
    mutationFn: async (newConfig: EvaluationConfig) => {
      const response = await fetch(`/api/trials/${trialId}/evaluation-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newConfig)
      });
      
      if (!response.ok) {
        throw new Error('Failed to save configuration');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Configuration Saved",
        description: "Evaluation trigger configuration has been updated successfully.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/trials/${trialId}/evaluation-config`] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save evaluation configuration. Please try again.",
        variant: "destructive",
      });
    }
  });

  const handleConfigChange = (updates: Partial<EvaluationConfig>) => {
    const newConfig = { ...config, ...updates };
    setConfig(newConfig);
    onConfigUpdate(newConfig);
    
    // Auto-save configuration
    saveConfigMutation.mutate(newConfig);
  };

  const addCustomTrigger = () => {
    const newTrigger = {
      id: Date.now().toString(),
      name: `Custom Trigger ${config.customTriggers.length + 1}`,
      triggerText: "CUSTOM_EVALUATION_TRIGGER",
      turnInterval: 10
    };
    
    handleConfigChange({
      customTriggers: [...config.customTriggers, newTrigger]
    });
  };

  const removeCustomTrigger = (id: string) => {
    handleConfigChange({
      customTriggers: config.customTriggers.filter(trigger => trigger.id !== id)
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            Evaluation Triggers
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? 'Collapse' : 'Configure'}
          </Button>
        </div>
      </CardHeader>
      
      {isExpanded && (
        <CardContent className="space-y-6">
          {/* Window Evaluation Configuration */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" />
                <Label htmlFor="window-eval">Window Evaluation</Label>
              </div>
              <Switch
                id="window-eval"
                checked={config.windowEvaluationEnabled}
                onCheckedChange={(checked) => 
                  handleConfigChange({ windowEvaluationEnabled: checked })
                }
              />
            </div>
            
            {config.windowEvaluationEnabled && (
              <div className="ml-6 space-y-3 bg-blue-50 rounded-lg p-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="turn-count" className="text-sm">
                      Turns per Window
                    </Label>
                    <Input
                      id="turn-count"
                      type="number"
                      min="1"
                      max="20"
                      value={config.windowTurnCount}
                      onChange={(e) => 
                        handleConfigChange({ windowTurnCount: parseInt(e.target.value) || 5 })
                      }
                    />
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="window-trigger" className="text-sm">
                    Window Trigger Text
                  </Label>
                  <Input
                    id="window-trigger"
                    value={config.windowTriggerText}
                    onChange={(e) => 
                      handleConfigChange({ windowTriggerText: e.target.value })
                    }
                    placeholder="Text sent to evaluator for window analysis"
                  />
                  <p className="text-xs text-gray-600 mt-1">
                    This text signals the evaluator to perform window-based analysis
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* End-of-Trial Configuration */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-green-600" />
                <Label htmlFor="end-trial-eval">End-of-Trial Evaluation</Label>
              </div>
              <Switch
                id="end-trial-eval"
                checked={config.endOfTrialEnabled}
                onCheckedChange={(checked) => 
                  handleConfigChange({ endOfTrialEnabled: checked })
                }
              />
            </div>
            
            {config.endOfTrialEnabled && (
              <div className="ml-6 bg-green-50 rounded-lg p-4">
                <div>
                  <Label htmlFor="end-trigger" className="text-sm">
                    End-of-Trial Trigger Text
                  </Label>
                  <Input
                    id="end-trigger"
                    value={config.endOfTrialTriggerText}
                    onChange={(e) => 
                      handleConfigChange({ endOfTrialTriggerText: e.target.value })
                    }
                    placeholder="Text sent to signal comprehensive analysis"
                  />
                  <p className="text-xs text-gray-600 mt-1">
                    Signals evaluator to compile comprehensive end-of-trial report
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Custom Triggers */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-purple-600" />
                <Label>Custom Triggers</Label>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={addCustomTrigger}
              >
                Add Custom
              </Button>
            </div>
            
            {config.customTriggers.map((trigger) => (
              <div key={trigger.id} className="ml-6 bg-purple-50 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-purple-700">
                    {trigger.name}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeCustomTrigger(trigger.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    Remove
                  </Button>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm">Trigger Name</Label>
                    <Input
                      value={trigger.name}
                      onChange={(e) => {
                        const updatedTriggers = config.customTriggers.map(t => 
                          t.id === trigger.id ? { ...t, name: e.target.value } : t
                        );
                        handleConfigChange({ customTriggers: updatedTriggers });
                      }}
                    />
                  </div>
                  
                  <div>
                    <Label className="text-sm">Turn Interval (optional)</Label>
                    <Input
                      type="number"
                      value={trigger.turnInterval || ''}
                      onChange={(e) => {
                        const updatedTriggers = config.customTriggers.map(t => 
                          t.id === trigger.id 
                            ? { ...t, turnInterval: parseInt(e.target.value) || undefined } 
                            : t
                        );
                        handleConfigChange({ customTriggers: updatedTriggers });
                      }}
                    />
                  </div>
                </div>
                
                <div>
                  <Label className="text-sm">Trigger Text</Label>
                  <Input
                    value={trigger.triggerText}
                    onChange={(e) => {
                      const updatedTriggers = config.customTriggers.map(t => 
                        t.id === trigger.id ? { ...t, triggerText: e.target.value } : t
                      );
                      handleConfigChange({ customTriggers: updatedTriggers });
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-sm font-medium mb-2">Configuration Summary</h4>
            <div className="space-y-1 text-xs text-gray-600">
              {config.windowEvaluationEnabled && (
                <div>• Window analysis every {config.windowTurnCount} turns</div>
              )}
              {config.endOfTrialEnabled && (
                <div>• Comprehensive analysis at trial completion</div>
              )}
              {config.customTriggers.length > 0 && (
                <div>• {config.customTriggers.length} custom trigger(s) configured</div>
              )}
              {!config.windowEvaluationEnabled && !config.endOfTrialEnabled && config.customTriggers.length === 0 && (
                <div className="text-amber-600">• Only per-comment evaluation active</div>
              )}
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}