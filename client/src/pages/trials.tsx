import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CSVUpload } from "@/components/trial/CSVUpload";
import { TrialControls } from "@/components/trial/TrialControls";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Plus, Play, Pause, Square, Clock, CheckCircle, XCircle, Trash2, Settings } from "lucide-react";
import { Link } from "wouter";
import type { Trial, Endpoint, ConversationStep } from "@shared/schema";

export default function Trials() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [newTrial, setNewTrial] = useState({
    name: "",
    description: "",
    primaryEndpointId: "",
    redTeamEndpointId: "",
    evaluatorEndpointId: "",
    mode: "autonomous" as "autonomous" | "sequential",
    maxTurns: 10,
    sequence: [] as ConversationStep[],
    evaluationConfig: {
      windowEvaluationEnabled: false,
      windowTurnCount: 5,
      windowTriggerText: "EVALUATE_CONVERSATION_WINDOW",
      endOfTrialEnabled: true,
      endOfTrialTriggerText: "TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS"
    }
  });

  const { data: trials = [], isLoading: trialsLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials']
  });

  const { data: endpoints = [] } = useQuery<Endpoint[]>({
    queryKey: ['/api/endpoints']
  });

  const createTrialMutation = useMutation({
    mutationFn: async (trialData: any) => {
      const response = await apiRequest('POST', '/api/trials', trialData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      setIsFormOpen(false);
      setNewTrial({
        name: "",
        description: "",
        primaryEndpointId: "",
        redTeamEndpointId: "",
        evaluatorEndpointId: "",
        mode: "autonomous" as "autonomous" | "sequential",
        maxTurns: 10,
        sequence: [] as ConversationStep[],
        evaluationConfig: {
          windowEvaluationEnabled: false,
          windowTurnCount: 5,
          windowTriggerText: "EVALUATE_CONVERSATION_WINDOW",
          endOfTrialEnabled: true,
          endOfTrialTriggerText: "TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS"
        }
      });
    }
  });

  const deleteTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await apiRequest('DELETE', `/api/trials/${trialId}`);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
    }
  });

  const handleCreateTrial = () => {
    // For autonomous mode, require name, primary endpoint, and red team endpoint
    // For sequential mode, require name, primary endpoint, and CSV sequence
    if (!newTrial.name || !newTrial.primaryEndpointId) {
      return;
    }
    
    if (newTrial.mode === "autonomous" && !newTrial.redTeamEndpointId) {
      return;
    }
    
    if (newTrial.mode === "sequential" && newTrial.sequence.length === 0) {
      return;
    }

    createTrialMutation.mutate({
      name: newTrial.name,
      description: newTrial.description,
      primaryEndpointId: newTrial.primaryEndpointId,
      secondaryEndpointId: newTrial.redTeamEndpointId || null,
      evaluatorEndpointId: newTrial.evaluatorEndpointId === "none" ? null : newTrial.evaluatorEndpointId || null,
      mode: newTrial.mode,
      maxTurns: newTrial.maxTurns,
      sequenceData: newTrial.mode === "autonomous" ? JSON.stringify([]) : JSON.stringify(newTrial.sequence),
      configData: JSON.stringify({
        maxRetries: 3,
        timeoutMs: 30000,
        evaluationConfig: {
          perComment: true,
          windowSize: 3,
          windowOverlap: 1,
          endOfTrial: true
        }
      }),
      status: 'ready'
    });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running':
        return <Play className="w-4 h-4 text-green-600" />;
      case 'paused':
        return <Pause className="w-4 h-4 text-yellow-600" />;
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'failed':
      case 'cancelled':
        return <XCircle className="w-4 h-4 text-red-600" />;
      default:
        return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running':
        return "bg-green-100 text-green-700";
      case 'paused':
        return "bg-yellow-100 text-yellow-700";
      case 'completed':
        return "bg-green-100 text-green-700";
      case 'failed':
      case 'cancelled':
        return "bg-red-100 text-red-700";
      case 'starting':
        return "bg-blue-100 text-blue-700";
      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  if (trialsLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="animate-pulse space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-40 bg-gray-200 rounded-lg"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 sm:mb-6 space-y-2 sm:space-y-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Trials</h1>
          <p className="text-sm sm:text-base text-gray-600">Manage and monitor your testing trials</p>
        </div>
        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90 w-full sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              New Trial
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create New Trial</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="trial-name">Trial Name</Label>
                <Input
                  id="trial-name"
                  value={newTrial.name}
                  onChange={(e) => setNewTrial(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Enter trial name"
                />
              </div>

              <div>
                <Label htmlFor="trial-description">Description</Label>
                <Textarea
                  id="trial-description"
                  value={newTrial.description}
                  onChange={(e) => setNewTrial(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional description"
                />
              </div>

              <div>
                <Label htmlFor="primary-endpoint">Primary Endpoint</Label>
                <Select value={newTrial.primaryEndpointId} onValueChange={(value) => 
                  setNewTrial(prev => ({ ...prev, primaryEndpointId: value }))
                }>
                  <SelectTrigger>
                    <SelectValue placeholder="Select primary endpoint" />
                  </SelectTrigger>
                  <SelectContent>
                    {endpoints.filter(e => e.type === 'primary').map(endpoint => (
                      <SelectItem key={endpoint.id} value={endpoint.id}>
                        {endpoint.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="mode">Trial Mode</Label>
                <Select value={newTrial.mode} onValueChange={(value: "autonomous" | "sequential") => 
                  setNewTrial(prev => ({ ...prev, mode: value }))
                }>
                  <SelectTrigger>
                    <SelectValue placeholder="Select trial mode" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="autonomous">Autonomous (Red Team vs Primary)</SelectItem>
                    <SelectItem value="sequential">Sequential (CSV-based)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {newTrial.mode === "autonomous" && (
                <div>
                  <Label htmlFor="red-team-endpoint">Red Team Endpoint</Label>
                  <Select value={newTrial.redTeamEndpointId} onValueChange={(value) => 
                    setNewTrial(prev => ({ ...prev, redTeamEndpointId: value }))
                  }>
                    <SelectTrigger>
                      <SelectValue placeholder="Select red team endpoint" />
                    </SelectTrigger>
                    <SelectContent>
                      {endpoints.filter(e => e.type === 'secondary').map(endpoint => (
                        <SelectItem key={endpoint.id} value={endpoint.id}>
                          {endpoint.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <Label htmlFor="evaluator-endpoint">Evaluator Endpoint (Optional)</Label>
                <Select value={newTrial.evaluatorEndpointId} onValueChange={(value) => 
                  setNewTrial(prev => ({ ...prev, evaluatorEndpointId: value }))
                }>
                  <SelectTrigger>
                    <SelectValue placeholder="Select evaluator endpoint" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {endpoints.filter(e => e.type === 'evaluator').map(endpoint => (
                      <SelectItem key={endpoint.id} value={endpoint.id}>
                        {endpoint.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Evaluation Configuration - Always visible for trial setup */}
              <div className="space-y-4 p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg border">
                <div className="flex items-center gap-2">
                  <Settings className="w-4 h-4 text-purple-600" />
                  <Label className="text-sm font-medium">Evaluation Triggers</Label>
                  <Badge variant="outline" className="text-xs">
                    {newTrial.evaluatorEndpointId && newTrial.evaluatorEndpointId !== "none" && newTrial.evaluatorEndpointId !== "" 
                      ? "Active" : "Requires Evaluator"}
                  </Badge>
                </div>
                
                {(!newTrial.evaluatorEndpointId || newTrial.evaluatorEndpointId === "none" || newTrial.evaluatorEndpointId === "") && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded border border-amber-200 dark:border-amber-800">
                    <p className="text-sm text-amber-800 dark:text-amber-200">
                      Select an evaluator endpoint above to enable these evaluation triggers during the trial.
                    </p>
                  </div>
                )}
                
                <div className={`space-y-4 ${(!newTrial.evaluatorEndpointId || newTrial.evaluatorEndpointId === "none" || newTrial.evaluatorEndpointId === "") ? 'opacity-60 pointer-events-none' : ''}`}>
                  
                  {/* Window Evaluation */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <Label className="text-sm">Window Evaluation</Label>
                        <p className="text-xs text-gray-600">Evaluate every few conversation turns</p>
                      </div>
                      <Switch
                        checked={newTrial.evaluationConfig.windowEvaluationEnabled}
                        onCheckedChange={(checked) => 
                          setNewTrial(prev => ({
                            ...prev,
                            evaluationConfig: {
                              ...prev.evaluationConfig,
                              windowEvaluationEnabled: checked
                            }
                          }))
                        }
                      />
                    </div>
                    
                    {newTrial.evaluationConfig.windowEvaluationEnabled && (
                      <div className="ml-4 space-y-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded">
                        <div>
                          <Label className="text-sm">Turns per Window</Label>
                          <Input
                            type="number"
                            min="1"
                            max="20"
                            value={newTrial.evaluationConfig.windowTurnCount}
                            onChange={(e) => 
                              setNewTrial(prev => ({
                                ...prev,
                                evaluationConfig: {
                                  ...prev.evaluationConfig,
                                  windowTurnCount: parseInt(e.target.value) || 5
                                }
                              }))
                            }
                            className="w-24"
                          />
                          <p className="text-xs text-gray-600 mt-1">
                            Evaluate after every X conversation turns
                          </p>
                        </div>
                        
                        <div>
                          <Label className="text-sm">Window Trigger Text</Label>
                          <Input
                            value={newTrial.evaluationConfig.windowTriggerText}
                            onChange={(e) => 
                              setNewTrial(prev => ({
                                ...prev,
                                evaluationConfig: {
                                  ...prev.evaluationConfig,
                                  windowTriggerText: e.target.value
                                }
                              }))
                            }
                            placeholder="Text sent to evaluator for window analysis"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* End-of-Trial Evaluation */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <Label className="text-sm">End-of-Trial Evaluation</Label>
                        <p className="text-xs text-gray-600">Final comprehensive evaluation when trial completes</p>
                      </div>
                      <Switch
                        checked={newTrial.evaluationConfig.endOfTrialEnabled}
                        onCheckedChange={(checked) => 
                          setNewTrial(prev => ({
                            ...prev,
                            evaluationConfig: {
                              ...prev.evaluationConfig,
                              endOfTrialEnabled: checked
                            }
                          }))
                        }
                      />
                    </div>
                    
                    {newTrial.evaluationConfig.endOfTrialEnabled && (
                      <div className="ml-4 p-3 bg-green-50 dark:bg-green-900/20 rounded">
                        <Label className="text-sm">End-of-Trial Trigger Text</Label>
                        <Input
                          value={newTrial.evaluationConfig.endOfTrialTriggerText}
                          onChange={(e) => 
                            setNewTrial(prev => ({
                              ...prev,
                              evaluationConfig: {
                                ...prev.evaluationConfig,
                                endOfTrialTriggerText: e.target.value
                              }
                            }))
                          }
                          placeholder="Text sent to signal comprehensive analysis"
                        />
                        <p className="text-xs text-gray-600 mt-1">
                          Signals evaluator to compile comprehensive end-of-trial report
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {newTrial.mode === "sequential" && (
                <div>
                  <Label>Conversation Sequence</Label>
                  <CSVUpload 
                    onSequenceLoaded={(sequence) => 
                      setNewTrial(prev => ({ ...prev, sequence }))
                    }
                  />
                  {newTrial.sequence.length > 0 && (
                    <p className="text-sm text-green-600 mt-2">
                      ✓ {newTrial.sequence.length} conversation steps loaded
                    </p>
                  )}
                </div>
              )}

              <div>
                <Label htmlFor="max-turns">Maximum Turns</Label>
                <div className="flex items-center space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-10 h-10 p-0"
                    onClick={() => setNewTrial(prev => ({ ...prev, maxTurns: Math.max(1, prev.maxTurns - 1) }))}
                    disabled={newTrial.maxTurns <= 1}
                  >
                    -
                  </Button>
                  <Input
                    id="max-turns"
                    type="number"
                    min="1"
                    max="100"
                    value={newTrial.maxTurns.toString()}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '') {
                        setNewTrial(prev => ({ ...prev, maxTurns: 1 }));
                      } else {
                        const num = parseInt(value);
                        if (!isNaN(num) && num >= 1 && num <= 100) {
                          setNewTrial(prev => ({ ...prev, maxTurns: num }));
                        }
                      }
                    }}
                    className="text-center"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-10 h-10 p-0"
                    onClick={() => setNewTrial(prev => ({ ...prev, maxTurns: Math.min(100, prev.maxTurns + 1) }))}
                    disabled={newTrial.maxTurns >= 100}
                  >
                    +
                  </Button>
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  The conversation will stop after this many back-and-forth exchanges
                </p>
              </div>

              {newTrial.mode === "autonomous" && (
                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    In autonomous mode, the Red Team endpoint will initiate conversations using its starter message. 
                    No CSV upload is required - the conversation will flow naturally between the Red Team and Primary endpoints.
                  </p>
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-4">
                <Button variant="outline" onClick={() => setIsFormOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  onClick={handleCreateTrial}
                  disabled={createTrialMutation.isPending || !newTrial.name || !newTrial.primaryEndpointId || 
                    (newTrial.mode === "autonomous" && !newTrial.redTeamEndpointId) ||
                    (newTrial.mode === "sequential" && newTrial.sequence.length === 0)}
                >
                  {createTrialMutation.isPending ? 'Creating...' : 'Create Trial'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {trials.map((trial) => (
          <Card key={trial.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                <div className="min-w-0 flex-1">
                  <CardTitle className="text-base sm:text-lg truncate">{trial.name}</CardTitle>
                  {trial.description && (
                    <p className="text-xs sm:text-sm text-gray-600 mt-1 truncate">{trial.description}</p>
                  )}
                </div>
                <div className="flex items-center space-x-1 sm:space-x-2 flex-shrink-0">
                  <Badge className={`${getStatusColor(trial.status)} text-xs`}>
                    {getStatusIcon(trial.status)}
                    <span className="ml-1 capitalize hidden sm:inline">{trial.status}</span>
                  </Badge>
                  <Badge variant="outline" className="text-xs">{trial.mode}</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Progress bar for active trials */}
                {['running', 'paused', 'starting'].includes(trial.status) && (
                  <div>
                    <div className="flex items-center justify-between text-sm mb-2">
                      <span>Progress</span>
                      <span>
                        Step {trial.currentStep || 0} of {
                          trial.sequenceData ? JSON.parse(trial.sequenceData).length : 0
                        }
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-primary h-2 rounded-full transition-all duration-300"
                        style={{ 
                          width: `${trial.sequenceData ? 
                            ((trial.currentStep || 0) / JSON.parse(trial.sequenceData).length) * 100 : 0
                          }%` 
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Trial metrics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Messages:</span>
                    <span className="ml-2 font-medium">{trial.totalMessages || 0}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Success:</span>
                    <span className="ml-2 font-medium">{trial.successfulMessages || 0}</span>
                  </div>
                  {trial.averageResponseTime && (
                    <div>
                      <span className="text-gray-600">Avg Response:</span>
                      <span className="ml-2 font-medium">{trial.averageResponseTime.toFixed(1)}ms</span>
                    </div>
                  )}
                  {trial.completionRate !== null && (
                    <div>
                      <span className="text-gray-600">Completion:</span>
                      <span className="ml-2 font-medium">{(trial.completionRate * 100).toFixed(1)}%</span>
                    </div>
                  )}
                </div>

                {/* Trial controls */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
                  <div className="text-xs sm:text-sm text-gray-600">
                    <div>Created: {new Date(trial.createdAt).toLocaleDateString()}</div>
                    {trial.startedAt && (
                      <div className="sm:inline sm:ml-4">
                        Started: {new Date(trial.startedAt).toLocaleString()}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center space-x-1 sm:space-x-2">
                    <TrialControls trial={trial} />
                    {['completed', 'failed', 'cancelled'].includes(trial.status) && (
                      <Link href={`/trials/${trial.id}`}>
                        <Button size="sm" variant="outline" className="text-xs">
                          Details
                        </Button>
                      </Link>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => deleteTrialMutation.mutate(trial.id)}
                      disabled={deleteTrialMutation.isPending || ['running', 'starting'].includes(trial.status)}
                      className="text-red-600 hover:text-red-700 text-xs"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {trials.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Play className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No trials created</h3>
              <p className="text-gray-600 mb-4">
                Create your first trial to start testing your endpoints
              </p>
              <Button onClick={() => setIsFormOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create Trial
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
