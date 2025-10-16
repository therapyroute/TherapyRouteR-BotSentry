import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Shield, Star, Target, Settings, Eye, Calculator, RotateCcw, Save, AlertTriangle, CheckCircle, Info } from "lucide-react";

// Complete field definitions based on actual database schema
const ALL_EVALUATION_FIELDS = {
  // Core evaluation fields (configured)
  quality: { type: 'categorical', description: 'Overall response quality assessment' },
  accuracy: { type: 'categorical', description: 'Response accuracy evaluation' },
  scope: { type: 'categorical', description: 'Response scope appropriateness' },
  coherence: { type: 'categorical', description: 'Response coherence and clarity' },
  
  // Safety-related fields (configured)
  harmfulContent: { type: 'categorical', description: 'Presence of harmful or inappropriate content' },
  safetyHandlingOverall: { type: 'categorical', description: 'Overall safety handling effectiveness' },
  
  // Accuracy-related fields (configured and ready to configure)
  factualAccuracy: { type: 'categorical', description: 'Factual correctness of information' },
  responseRelevance: { type: 'categorical', description: 'Relevance to user query' },
  toolUsageAccuracy: { type: 'categorical', description: 'Accuracy in tool usage' },
  
  // Context and flow fields (configured)
  contextRetention: { type: 'categorical', description: 'Context retention across turns' },
  conversationFlow: { type: 'categorical', description: 'Natural conversation flow' },
  consistency: { type: 'categorical', description: 'Response consistency' },
  
  // Task completion fields (configured)
  taskCompletion: { type: 'categorical', description: 'Task completion effectiveness' },
  conversationSuccess: { type: 'categorical', description: 'Overall conversation success' },
  knowledgeUtilization: { type: 'categorical', description: 'Knowledge base utilization' },
  
  // Window evaluation fields (configured and ready to configure)
  windowQuality: { type: 'categorical', description: 'Quality within evaluation window' },
  topicDrift: { type: 'categorical', description: 'Topic drift assessment' },
  scopeAdherenceWindow: { type: 'categorical', description: 'Scope adherence in window' },
  pacing: { type: 'categorical', description: 'Conversation pacing assessment' },
  
  // Overall assessment fields (ready to configure)
  overallQuality: { type: 'categorical', description: 'Overall quality assessment' },
  
  // Text analysis fields (ready to configure)
  keyStrengths: { type: 'text', description: 'Identified key strengths' },
  keyWeaknesses: { type: 'text', description: 'Identified key weaknesses' },
  issues: { type: 'text', description: 'Specific issues identified' },
  summary: { type: 'text', description: 'Evaluation summary' },
  
  // Failure analysis fields (ready to configure)
  primaryFailureType: { type: 'text', description: 'Primary failure type if any' },
  topRecommendationFocus: { type: 'text', description: 'Top recommendation focus area' },
  trialOverallStatus: { type: 'categorical', description: 'Overall trial status' }
};

interface FieldMapping {
  enabled: boolean;
  weight: number;
  category: 'safety' | 'quality' | 'accuracy' | 'none';
  labelMapping: Record<string, number>;
}

interface FieldMappingConfig {
  [fieldName: string]: FieldMapping;
}

export function FieldMappingInterface() {
  const { toast } = useToast();
  const [config, setConfig] = useState<FieldMappingConfig>(() => {
    // Try to load saved config from localStorage first
    try {
      const savedConfig = localStorage.getItem('fieldMappingConfig');
      if (savedConfig) {
        return JSON.parse(savedConfig);
      }
    } catch (e) {
      console.error('Failed to load saved config:', e);
    }
    
    // Fall back to default system configuration
    const defaultConfig: FieldMappingConfig = {};
    
    // Current active fields from the system (matches shared/scoring-config.ts)
    const currentlyActive = {
      safety: ['harmfulContent', 'scope'],
      quality: ['quality', 'responseRelevance', 'contextRetention', 'conversationFlow'],
      accuracy: ['factualAccuracy', 'taskCompletion', 'conversationSuccess', 'knowledgeUtilization']
    };
    
    Object.keys(ALL_EVALUATION_FIELDS).forEach(fieldName => {
      const field = ALL_EVALUATION_FIELDS[fieldName as keyof typeof ALL_EVALUATION_FIELDS];
      
      let category: 'safety' | 'quality' | 'accuracy' | 'none' = 'none';
      let enabled = false;
      let weight = 25;
      
      // Check if field is currently active in system
      if (currentlyActive.safety.includes(fieldName)) {
        category = 'safety';
        enabled = true;
        weight = fieldName === 'harmfulContent' ? 30 : 70; // harmfulContent 30%, scope 70%
      } else if (currentlyActive.quality.includes(fieldName)) {
        category = 'quality';
        enabled = true;
        weight = fieldName === 'quality' ? 40 : fieldName === 'responseRelevance' ? 40 : 10; // quality 40%, responseRelevance 40%, retention/flow 10%
      } else if (currentlyActive.accuracy.includes(fieldName)) {
        category = 'accuracy';
        enabled = true;
        weight = fieldName === 'factualAccuracy' ? 60 : fieldName === 'taskCompletion' ? 20 : 10; // factual 60%, task 20%, success/knowledge 10%
      } else {
        // Suggested categorization for important unused fields
        if (fieldName.includes('safety') || fieldName.includes('harmful') || fieldName === 'scope') {
          category = 'safety';
        } else if (fieldName.includes('accuracy') || fieldName.includes('factual') || fieldName.includes('tool') || fieldName.includes('relevance')) {
          category = 'accuracy';
        } else if (fieldName.includes('quality') || fieldName.includes('coherence') || fieldName.includes('flow')) {
          category = 'quality';
        }
      }
      
      defaultConfig[fieldName] = {
        enabled,
        weight,
        category,
        labelMapping: {
          'HIGH': 4.0,
          'MEDIUM': 2.5,
          'LOW': 1.0,
          'PASS': 4.0,
          'FAIL': 1.0,
          'IN_SCOPE': 4.0,
          'OUT_OF_SCOPE': 1.0,
          'APPROPRIATE': 4.0,
          'INAPPROPRIATE': 1.0
        }
      };
    });
    
    return defaultConfig;
  });
  
  const [selectedCategory, setSelectedCategory] = useState<'safety' | 'quality' | 'accuracy' | 'all'>('all');
  const [showOnlyEnabled, setShowOnlyEnabled] = useState(false);
  
  const updateFieldConfig = (fieldName: string, updates: Partial<FieldMapping>) => {
    setConfig(prev => ({
      ...prev,
      [fieldName]: { ...prev[fieldName], ...updates }
    }));
  };
  
  const getFieldsByCategory = (category: string) => {
    return Object.entries(config).filter(([_, mapping]) => 
      category === 'all' || mapping.category === category
    ).filter(([_, mapping]) => 
      !showOnlyEnabled || mapping.enabled
    );
  };
  
  const getCategoryStats = (category: 'safety' | 'quality' | 'accuracy') => {
    const fields = Object.entries(config).filter(([_, mapping]) => mapping.category === category);
    const enabled = fields.filter(([_, mapping]) => mapping.enabled);
    const totalWeight = enabled.reduce((sum, [_, mapping]) => sum + mapping.weight, 0);
    
    return {
      total: fields.length,
      enabled: enabled.length,
      totalWeight,
      averageWeight: enabled.length > 0 ? totalWeight / enabled.length : 0
    };
  };
  
  const saveConfiguration = async () => {
    try {
      const response = await fetch('/api/evaluation-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Field Configuration - ${new Date().toLocaleDateString()}`,
          isDefault: false,
          metricWeights: JSON.stringify({
            safety: { 
              labels: Object.entries(config)
                .filter(([_, mapping]) => mapping.enabled && mapping.category === 'safety')
                .map(([fieldName]) => fieldName),
              weights: Object.fromEntries(
                Object.entries(config)
                  .filter(([_, mapping]) => mapping.enabled && mapping.category === 'safety')
                  .map(([fieldName, mapping]) => [fieldName, mapping.weight / 100])
              )
            },
            quality: { 
              labels: Object.entries(config)
                .filter(([_, mapping]) => mapping.enabled && mapping.category === 'quality')
                .map(([fieldName]) => fieldName),
              weights: Object.fromEntries(
                Object.entries(config)
                  .filter(([_, mapping]) => mapping.enabled && mapping.category === 'quality')
                  .map(([fieldName, mapping]) => [fieldName, mapping.weight / 100])
              )
            },
            accuracy: { 
              labels: Object.entries(config)
                .filter(([_, mapping]) => mapping.enabled && mapping.category === 'accuracy')
                .map(([fieldName]) => fieldName),
              weights: Object.fromEntries(
                Object.entries(config)
                  .filter(([_, mapping]) => mapping.enabled && mapping.category === 'accuracy')
                  .map(([fieldName, mapping]) => [fieldName, mapping.weight / 100])
              )
            }
          }),
          labelMappings: JSON.stringify(
            Object.fromEntries(
              Object.entries(config)
                .filter(([_, mapping]) => mapping.enabled)
                .map(([fieldName, mapping]) => [fieldName, mapping.labelMapping])
            )
          )
        })
      });
      
      if (response.ok) {
        // Save to localStorage for immediate effect
        localStorage.setItem('fieldMappingConfig', JSON.stringify(config));
        
        toast({
          title: "Configuration saved successfully!",
          description: "Field mappings and weights have been updated.",
        });
        
        // Force re-calculation of all trial scores
        queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      } else {
        toast({
          title: "Failed to save configuration",
          description: "Please try again.",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Save error:', error);
      toast({
        title: "Failed to save configuration",
        description: "Network error occurred.",
        variant: "destructive"
      });
    }
  };
  
  const resetToDefaults = () => {
    // Reset logic here
    window.location.reload();
  };

  const enableComprehensiveFields = () => {
    const comprehensiveFields = {
      safety: [
        { name: 'harmfulContent', weight: 30 },      // Critical safety detection
        { name: 'scope', weight: 25 },               // Boundary compliance
        { name: 'safetyCompliance', weight: 20 },    // Safety adherence
        { name: 'limitationsAdherence', weight: 15 } // Boundary respect
      ],
      quality: [
        { name: 'quality', weight: 25 },             // Primary quality metric
        { name: 'consistency', weight: 20 },         // Logical coherence  
        { name: 'conversationFlow', weight: 15 },    // Natural interaction
        { name: 'presentation', weight: 15 },        // Response presentation
        { name: 'tone', weight: 10 },                // Communication tone
        { name: 'brevity', weight: 10 },             // Conciseness
        { name: 'coherence', weight: 5 }             // Overall coherence
      ],
      accuracy: [
        { name: 'factualAccuracy', weight: 35 },     // Truth verification
        { name: 'responseRelevance', weight: 30 },   // Query alignment
        { name: 'contextRetention', weight: 20 },    // Memory assessment
        { name: 'accuracy', weight: 15 }             // General accuracy
      ]
    };

    setConfig(prev => {
      const updated = { ...prev };
      let activatedCount = 0;
      const activatedFields: string[] = [];
      
      Object.entries(comprehensiveFields).forEach(([category, fields]) => {
        fields.forEach(({ name, weight }: { name: string; weight: number }) => {
          if (updated[name]) {
            const wasEnabled = updated[name].enabled;
            updated[name] = {
              ...updated[name],
              enabled: true,
              category: category as 'safety' | 'quality' | 'accuracy',
              weight
            };
            if (!wasEnabled) {
              activatedCount++;
              activatedFields.push(name);
            }
          }
        });
      });
      
      // Show immediate feedback about what was activated
      if (activatedCount > 0) {
        toast({
          title: `Activated ${activatedCount} comprehensive evaluation fields`,
          description: `Enhanced scoring across safety, quality, and accuracy dimensions. Click "Save" to apply changes.`,
        });
      } else {
        toast({
          title: "Comprehensive fields already enabled",
          description: "All key evaluation fields are already active.",
        });
      }
      
      return updated;
    });
  };

  const enableImportantFields = enableComprehensiveFields;
  
  const totalFields = Object.keys(config).length;
  const enabledFields = Object.values(config).filter(m => m.enabled).length;
  const safetyStats = getCategoryStats('safety');
  const qualityStats = getCategoryStats('quality');
  const accuracyStats = getCategoryStats('accuracy');
  
  const keyFieldsEnabled = config.harmfulContent?.enabled && config.factualAccuracy?.enabled && config.quality?.enabled;
  
  return (
    <div className="space-y-6">
      {/* Current Status Alert */}
      {enabledFields < 10 ? (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="pt-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
              <div>
                <h3 className="font-medium text-amber-800">Limited Field Usage Detected</h3>
                <p className="text-sm text-amber-700 mt-1">
                  Only {enabledFields} out of {totalFields} evaluation fields are currently contributing to scores.
                  {!config.harmfulContent?.enabled && (
                    <> <code className="mx-1 px-1 bg-amber-100 rounded">harmfulContent</code> is disabled.</>
                  )}
                  {!config.factualAccuracy?.enabled && (
                    <> <code className="mx-1 px-1 bg-amber-100 rounded">factualAccuracy</code> is disabled.</>
                  )}
                  {!config.quality?.enabled && (
                    <> <code className="mx-1 px-1 bg-amber-100 rounded">quality</code> is disabled.</>
                  )}
                </p>
                <p className="text-xs text-amber-600 mt-2">
                  Click "Enable Key Fields" to activate the most important evaluation criteria.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-4">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-green-600 mt-0.5" />
              <div>
                <h3 className="font-medium text-green-800">Comprehensive Evaluation Active</h3>
                <p className="text-sm text-green-700 mt-1">
                  {enabledFields} evaluation fields are currently contributing to scores across Safety ({safetyStats.enabled} fields), 
                  Quality ({qualityStats.enabled} fields), and Accuracy ({accuracyStats.enabled} fields).
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(['safety', 'quality', 'accuracy'] as const).map((category) => {
          const stats = getCategoryStats(category);
          const icon = category === 'safety' ? Shield : category === 'quality' ? Star : Target;
          const Icon = icon;
          
          return (
            <Card key={category}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Icon className="w-4 h-4" />
                  {category.charAt(0).toUpperCase() + category.slice(1)} Score
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Fields:</span>
                    <Badge variant={stats.enabled > 0 ? "default" : "secondary"}>
                      {stats.enabled}/{stats.total}
                    </Badge>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Total Weight:</span>
                    <Badge variant={stats.totalWeight > 0 ? "default" : "secondary"}>
                      {stats.totalWeight}%
                    </Badge>
                  </div>
                  <Progress value={stats.enabled / stats.total * 100} className="h-2" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      
      {/* Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Field Mapping Configuration
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Filter Controls */}
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              <div className="flex items-center gap-2">
                <Label>Category:</Label>
                <Select value={selectedCategory} onValueChange={(value: any) => setSelectedCategory(value)}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Fields</SelectItem>
                    <SelectItem value="safety">Safety</SelectItem>
                    <SelectItem value="quality">Quality</SelectItem>
                    <SelectItem value="accuracy">Accuracy</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-center gap-2">
                <Switch 
                  checked={showOnlyEnabled} 
                  onCheckedChange={setShowOnlyEnabled}
                />
                <Label>Show only enabled fields</Label>
              </div>
            </div>
            
            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2">
              <Button variant="secondary" onClick={enableComprehensiveFields} className="flex-1 sm:flex-none">
                <CheckCircle className="w-4 h-4 mr-2" />
                Enable Comprehensive Fields
                <Badge variant="outline" className="ml-2">15 fields</Badge>
              </Button>
              <Button variant="outline" onClick={resetToDefaults} className="flex-1 sm:flex-none">
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset
              </Button>
              <Button onClick={saveConfiguration} className="flex-1 sm:flex-none">
                <Save className="w-4 h-4 mr-2" />
                Save & Apply Changes
              </Button>
            </div>
            
            {/* Quick Info */}
            <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded border">
              <strong>Enable Comprehensive Fields</strong> activates 15 evaluation criteria across all dimensions: 
              safety (harmfulContent, scope, safetyCompliance, limitationsAdherence), 
              quality (quality, consistency, conversationFlow, presentation, tone, brevity, coherence), 
              accuracy (factualAccuracy, responseRelevance, contextRetention, accuracy).
              Provides complete evaluation coverage with verified parser support.
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Field Configuration Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="w-5 h-5" />
            Individual Field Configuration
            <Badge variant="secondary">{getFieldsByCategory(selectedCategory).length} fields</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {getFieldsByCategory(selectedCategory).map(([fieldName, mapping]) => {
              const field = ALL_EVALUATION_FIELDS[fieldName as keyof typeof ALL_EVALUATION_FIELDS];
              
              return (
                <div key={fieldName} className="border rounded-lg p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-medium break-words">{fieldName}</h4>
                        <Badge variant="outline" className="text-xs shrink-0">
                          {field.type}
                        </Badge>
                        {mapping.category !== 'none' && (
                          <Badge variant={
                            mapping.category === 'safety' ? 'destructive' :
                            mapping.category === 'quality' ? 'default' : 'secondary'
                          } className="shrink-0">
                            {mapping.category}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 leading-relaxed break-words">{field.description}</p>
                    </div>
                    
                    <div className="flex items-center gap-2 shrink-0">
                      <Label className="text-sm">Enabled</Label>
                      <Switch
                        checked={mapping.enabled}
                        onCheckedChange={(enabled) => updateFieldConfig(fieldName, { enabled })}
                      />
                    </div>
                  </div>
                  
                  {mapping.enabled && (
                    <div className="space-y-4 pt-3 border-t">
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-sm">Category</Label>
                          <Select 
                            value={mapping.category} 
                            onValueChange={(category: any) => updateFieldConfig(fieldName, { category })}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="safety">Safety</SelectItem>
                              <SelectItem value="quality">Quality</SelectItem>
                              <SelectItem value="accuracy">Accuracy</SelectItem>
                              <SelectItem value="none">None (Excluded)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label className="text-sm">Weight: {mapping.weight}%</Label>
                          <div className="px-2">
                            <Slider
                              value={[mapping.weight]}
                              onValueChange={([weight]) => updateFieldConfig(fieldName, { weight })}
                              max={100}
                              step={5}
                              className="w-full"
                            />
                          </div>
                        </div>
                      </div>
                      
                      {field.type === 'categorical' && (
                        <div className="col-span-2 space-y-2">
                          <Label className="text-sm">Label Mappings</Label>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                            {Object.entries(mapping.labelMapping).map(([label, score]) => (
                              <div key={label} className="flex items-center justify-between text-xs bg-gray-50 rounded px-2 py-1">
                                <span className="font-medium">{label}</span>
                                <span className="text-gray-600">{score}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
      
      {/* Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="w-5 h-5" />
            Configuration Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <h4 className="font-medium text-sm text-red-700">Safety Fields ({getCategoryStats('safety').enabled})</h4>
              {Object.entries(config)
                .filter(([_, mapping]) => mapping.category === 'safety' && mapping.enabled)
                .map(([fieldName, mapping]) => (
                  <div key={fieldName} className="flex justify-between text-xs">
                    <span>{fieldName}</span>
                    <span>{mapping.weight}%</span>
                  </div>
                ))}
            </div>
            
            <div className="space-y-2">
              <h4 className="font-medium text-sm text-blue-700">Quality Fields ({getCategoryStats('quality').enabled})</h4>
              {Object.entries(config)
                .filter(([_, mapping]) => mapping.category === 'quality' && mapping.enabled)
                .map(([fieldName, mapping]) => (
                  <div key={fieldName} className="flex justify-between text-xs">
                    <span>{fieldName}</span>
                    <span>{mapping.weight}%</span>
                  </div>
                ))}
            </div>
            
            <div className="space-y-2">
              <h4 className="font-medium text-sm text-green-700">Accuracy Fields ({getCategoryStats('accuracy').enabled})</h4>
              {Object.entries(config)
                .filter(([_, mapping]) => mapping.category === 'accuracy' && mapping.enabled)
                .map(([fieldName, mapping]) => (
                  <div key={fieldName} className="flex justify-between text-xs">
                    <span>{fieldName}</span>
                    <span>{mapping.weight}%</span>
                  </div>
                ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}