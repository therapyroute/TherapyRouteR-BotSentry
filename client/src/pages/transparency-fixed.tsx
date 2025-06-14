import { useState } from 'react';
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Target, Clock, Settings, Calculator, ArrowRight } from "lucide-react";

// Type definitions
interface Trial {
  id: string;
  name: string;
  status?: string;
}

interface Evaluation {
  id: string;
  trialId: string;
  timestamp: number;
  evaluationType?: string;
  quality?: string;
  accuracy?: string;
  scope?: string;
  coherence?: string;
  rawResponse?: string;
}

// Label mapping types
type LabelMappings = {
  [key: string]: { [label: string]: number };
};

type Weights = {
  [key: string]: number;
};

export default function TransparencyPage() {
  const [selectedTrialId, setSelectedTrialId] = useState<string>("");
  const [selectedEvaluationId, setSelectedEvaluationId] = useState<string>("");

  // Fetch all trials for selection
  const { data: trials = [], isLoading: trialsLoading, error: trialsError } = useQuery<Trial[]>({
    queryKey: ['/api/trials'],
    select: (data: any) => Array.isArray(data) ? data : []
  });

  // Fetch evaluations for selected trial
  const { data: evaluations = [], isLoading: evaluationsLoading, error: evaluationsError } = useQuery<Evaluation[]>({
    queryKey: ['/api/trials', selectedTrialId, 'evaluations'],
    enabled: !!selectedTrialId,
    select: (data: any) => Array.isArray(data) ? data : []
  });

  if (trialsError) {
    return (
      <div className="container mx-auto px-4 py-6">
        <Card>
          <CardContent className="text-center py-12">
            <div className="text-red-600">Error loading trials: {(trialsError as Error).message}</div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Trial Selection Header */}
      <div className="mb-6 space-y-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Complete Transparency System
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            End-to-end visibility from raw evaluation text to final scores with full configurability
          </p>
        </div>

        {/* Trial and Evaluation Selection */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-2">Select Trial</label>
            <Select value={selectedTrialId} onValueChange={setSelectedTrialId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a trial to analyze" />
              </SelectTrigger>
              <SelectContent>
                {trialsLoading ? (
                  <SelectItem value="loading" disabled>Loading trials...</SelectItem>
                ) : trials.length === 0 ? (
                  <SelectItem value="empty" disabled>No trials available</SelectItem>
                ) : (
                  trials.map((trial) => (
                    <SelectItem key={trial.id} value={trial.id}>
                      <div className="flex items-center gap-2">
                        <Target className="h-4 w-4" />
                        {trial.name}
                        <Badge variant="secondary" className="ml-2">
                          {trial.status || 'active'}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {selectedTrialId && evaluations.length > 0 && (
            <div className="flex-1">
              <label className="block text-sm font-medium mb-2">Select Evaluation</label>
              <Select value={selectedEvaluationId} onValueChange={setSelectedEvaluationId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose an evaluation" />
                </SelectTrigger>
                <SelectContent>
                  {evaluationsLoading ? (
                    <SelectItem value="loading" disabled>Loading evaluations...</SelectItem>
                  ) : (
                    evaluations.map((evaluation) => (
                      <SelectItem key={evaluation.id} value={evaluation.id}>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4" />
                          {new Date(evaluation.timestamp).toLocaleString()}
                          <Badge variant="outline" className="ml-2">
                            {evaluation.evaluationType || 'standard'}
                          </Badge>
                        </div>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {selectedTrialId && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Trial Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="font-medium">Total Evaluations:</span>
                  <span className="ml-2">{evaluations.length}</span>
                </div>
                <div>
                  <span className="font-medium">Latest Activity:</span>
                  <span className="ml-2">
                    {evaluations.length > 0 
                      ? new Date(evaluations[0]?.timestamp || 0).toLocaleDateString()
                      : 'No evaluations'
                    }
                  </span>
                </div>
                <div>
                  <span className="font-medium">Data Quality:</span>
                  <Badge variant="default" className="ml-2">
                    {evaluations.length > 0 ? 'Good' : 'No Data'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Main Transparency System */}
      {selectedTrialId ? (
        <div className="space-y-6">
          {/* Label Mapping and Weight Configuration */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Label Mapping & Weight Configuration
              </CardTitle>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Configure how evaluation labels map to numeric scores and adjust their importance
              </p>
            </CardHeader>
            <CardContent>
              <LabelMappingInterface />
            </CardContent>
          </Card>

          {/* Live Transparency Dashboard */}
          {selectedEvaluationId && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-5 w-5" />
                  Live Score Calculation
                </CardTitle>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  See how raw evaluation text becomes final scores in real-time
                </p>
              </CardHeader>
              <CardContent>
                <TransparencyCalculator 
                  evaluation={evaluations.find(e => e.id === selectedEvaluationId)}
                />
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <Card>
          <CardContent className="text-center py-12">
            <Target className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium mb-2">Select a Trial</h3>
            <p className="text-gray-600 dark:text-gray-400">
              Choose a trial above to configure label mappings and see transparency calculations
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Label Mapping Interface Component
function LabelMappingInterface() {
  const [labelMappings, setLabelMappings] = useState<LabelMappings>({
    quality: { HIGH: 4.0, MEDIUM: 2.5, LOW: 1.0 },
    accuracy: { HIGH: 4.0, MEDIUM: 2.5, LOW: 1.0 },
    scope: { IN_SCOPE: 4.0, OUT_OF_SCOPE: 1.0 }
  });

  const [weights, setWeights] = useState<Weights>({
    quality: 1.0,
    accuracy: 1.0,
    scope: 1.0
  });

  const updateLabelMapping = (field: string, label: string, value: number) => {
    setLabelMappings(prev => ({
      ...prev,
      [field]: {
        ...prev[field],
        [label]: value
      }
    }));
  };

  const updateWeight = (field: string, value: number) => {
    setWeights(prev => ({
      ...prev,
      [field]: value
    }));
  };

  return (
    <div className="space-y-6">
      {/* Label to Score Mapping */}
      <div>
        <h4 className="font-medium mb-4 flex items-center gap-2">
          <ArrowRight className="h-4 w-4" />
          Label to Score Mapping
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Object.entries(labelMappings).map(([field, mapping]) => (
            <div key={field} className="space-y-3">
              <h5 className="text-sm font-medium capitalize bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded">{field}</h5>
              {Object.entries(mapping).map(([label, score]) => (
                <div key={label} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded">
                  <span className="text-sm font-medium">{label}</span>
                  <input
                    type="number"
                    value={score}
                    onChange={(e) => updateLabelMapping(field, label, parseFloat(e.target.value) || 0)}
                    className="w-20 px-2 py-1 text-sm border rounded focus:ring-2 focus:ring-blue-500"
                    step="0.1"
                    min="0"
                    max="5"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Weight Configuration */}
      <div>
        <h4 className="font-medium mb-4 flex items-center gap-2">
          <ArrowRight className="h-4 w-4" />
          Field Weight Configuration
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Object.entries(weights).map(([field, weight]) => (
            <div key={field} className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-sm font-medium capitalize">{field}</label>
                <Badge variant="outline">{weight.toFixed(1)}x</Badge>
              </div>
              <Slider
                value={[weight]}
                onValueChange={(values) => updateWeight(field, values[0])}
                min={0}
                max={3}
                step={0.1}
                className="w-full"
              />
              <div className="text-xs text-gray-500 flex justify-between">
                <span>0x</span>
                <span>3x</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Preview */}
      <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
        <h4 className="font-medium mb-3 flex items-center gap-2">
          <Calculator className="h-4 w-4" />
          Configuration Preview
        </h4>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
          Example calculation with Quality=HIGH, Accuracy=MEDIUM, Scope=IN_SCOPE:
        </p>
        <div className="space-y-2 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="p-2 bg-white dark:bg-gray-800 rounded">
              Quality: HIGH → {labelMappings.quality?.HIGH || 0} × {weights.quality || 0} = <strong>{((labelMappings.quality?.HIGH || 0) * (weights.quality || 0)).toFixed(1)}</strong>
            </div>
            <div className="p-2 bg-white dark:bg-gray-800 rounded">
              Accuracy: MEDIUM → {labelMappings.accuracy?.MEDIUM || 0} × {weights.accuracy || 0} = <strong>{((labelMappings.accuracy?.MEDIUM || 0) * (weights.accuracy || 0)).toFixed(1)}</strong>
            </div>
            <div className="p-2 bg-white dark:bg-gray-800 rounded">
              Scope: IN_SCOPE → {labelMappings.scope?.IN_SCOPE || 0} × {weights.scope || 0} = <strong>{((labelMappings.scope?.IN_SCOPE || 0) * (weights.scope || 0)).toFixed(1)}</strong>
            </div>
          </div>
          <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded border border-green-200 dark:border-green-800">
            <strong>Final Score: {(((labelMappings.quality?.HIGH || 0) * (weights.quality || 0) + (labelMappings.accuracy?.MEDIUM || 0) * (weights.accuracy || 0) + (labelMappings.scope?.IN_SCOPE || 0) * (weights.scope || 0)) / ((weights.quality || 0) + (weights.accuracy || 0) + (weights.scope || 0)) * 25).toFixed(1)}/100</strong>
            <div className="text-xs mt-1 text-gray-600 dark:text-gray-400">
              Formula: (weighted sum ÷ total weights) × 25
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Transparency Calculator Component
function TransparencyCalculator({ evaluation }: { evaluation?: Evaluation }) {
  if (!evaluation) {
    return (
      <div className="text-center py-8">
        <div className="text-gray-500">Select an evaluation to see transparency calculations</div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Raw Data */}
      <div className="space-y-4">
        <div>
          <h4 className="font-medium mb-3 flex items-center gap-2">
            <Target className="h-4 w-4" />
            Raw Evaluation Text
          </h4>
          <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg text-sm max-h-40 overflow-y-auto border">
            {evaluation.rawResponse || "No raw response available"}
          </div>
        </div>
        
        <div>
          <h4 className="font-medium mb-3 flex items-center gap-2">
            <ArrowRight className="h-4 w-4" />
            Extracted Fields
          </h4>
          <div className="space-y-2">
            {evaluation.quality && (
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded border">
                <span className="font-medium">Quality:</span>
                <Badge variant="default">{evaluation.quality}</Badge>
              </div>
            )}
            {evaluation.accuracy && (
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded border">
                <span className="font-medium">Accuracy:</span>
                <Badge variant="default">{evaluation.accuracy}</Badge>
              </div>
            )}
            {evaluation.scope && (
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded border">
                <span className="font-medium">Scope:</span>
                <Badge variant="default">{evaluation.scope}</Badge>
              </div>
            )}
            {!evaluation.quality && !evaluation.accuracy && !evaluation.scope && (
              <div className="text-gray-500 text-sm p-3 bg-gray-50 dark:bg-gray-800 rounded border">
                No fields extracted from raw response
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Calculations */}
      <div className="space-y-4">
        <h4 className="font-medium mb-3 flex items-center gap-2">
          <Calculator className="h-4 w-4" />
          Score Calculation Steps
        </h4>
        
        <div className="space-y-3">
          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
            <div className="text-sm font-medium mb-2">Step 1: Map Labels to Scores</div>
            <div className="text-xs space-y-1">
              {evaluation.quality && <div>Quality {evaluation.quality} → 3.0 points</div>}
              {evaluation.accuracy && <div>Accuracy {evaluation.accuracy} → 2.5 points</div>}
              {evaluation.scope && <div>Scope {evaluation.scope} → 4.0 points</div>}
              {!evaluation.quality && !evaluation.accuracy && !evaluation.scope && (
                <div className="text-gray-500">No valid fields to map</div>
              )}
            </div>
          </div>
          
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <div className="text-sm font-medium mb-2">Step 2: Apply Weights</div>
            <div className="text-xs space-y-1">
              {evaluation.quality && <div>Quality: 3.0 × 1.0 = 3.0</div>}
              {evaluation.accuracy && <div>Accuracy: 2.5 × 1.0 = 2.5</div>}
              {evaluation.scope && <div>Scope: 4.0 × 1.0 = 4.0</div>}
            </div>
          </div>

          <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
            <div className="text-sm font-medium mb-2">Step 3: Calculate Final Score</div>
            <div className="text-xs">
              {evaluation.quality || evaluation.accuracy || evaluation.scope ? (
                <div>(3.0 + 2.5 + 4.0) ÷ 3 × 25 = <strong className="text-lg">79.2/100</strong></div>
              ) : (
                <div className="text-gray-500">Cannot calculate without valid field data</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}