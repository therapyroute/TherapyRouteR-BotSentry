import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Play, Square, Pause, RefreshCw, Trash2, Plus, FileText, MessageSquare, Edit, RotateCcw, X } from 'lucide-react';
import { CSVUpload } from '@/components/trial/CSVUpload';
import { Link } from 'wouter';
import { apiRequest } from '@/lib/queryClient';
import type { Trial, Endpoint, ConversationStep } from '../../../shared/schema';

interface NewTrial {
  name: string;
  description: string;
  primaryEndpointId: string;
  secondaryEndpointId: string;
  evaluatorEndpointId: string;
  maxTurns: number;
  mode: 'endpoint-to-endpoint' | 'csv-to-endpoint';
  sequence: ConversationStep[];
}

export default function TrialsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingTrial, setEditingTrial] = useState<Trial | null>(null);
  const [newTrial, setNewTrial] = useState<NewTrial>({
    name: '',
    description: '',
    primaryEndpointId: '',
    secondaryEndpointId: '',
    evaluatorEndpointId: '',
    maxTurns: 5,
    mode: 'endpoint-to-endpoint',
    sequence: []
  });

  // Fetch trials and endpoints
  const { data: trials = [], isLoading: trialsLoading } = useQuery({
    queryKey: ['/api/trials'],
    refetchInterval: 15000 // Reduced from 3s to 15s to avoid rate limiting
  });

  const { data: endpoints = [] } = useQuery({
    queryKey: ['/api/endpoints']
  });

  const resetForm = () => {
    setIsCreateDialogOpen(false);
    setEditingTrial(null);
    setNewTrial({
      name: '',
      description: '',
      primaryEndpointId: '',
      secondaryEndpointId: '',
      evaluatorEndpointId: '',
      maxTurns: 5,
      mode: 'endpoint-to-endpoint',
      sequence: []
    });
  };

  // Mutations
  const createTrialMutation = useMutation({
    mutationFn: async (trial: Partial<NewTrial>) => {
      const trialData = {
        ...trial,
        isAutonomous: trial.mode === 'endpoint-to-endpoint',
        conversationSequence: (trial.sequence?.length || 0) > 0 ? trial.sequence : undefined
      };
      
      const response = await apiRequest('POST', '/api/trials', trialData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      resetForm();
      toast({ title: "Trial created successfully" });
    },
    onError: (error) => {
      toast({
        title: "Failed to create trial",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  const updateTrialMutation = useMutation({
    mutationFn: async (trial: Partial<NewTrial>) => {
      if (!editingTrial) throw new Error('No trial selected for editing');
      
      const trialData = {
        ...trial,
        isAutonomous: trial.mode === 'endpoint-to-endpoint',
        conversationSequence: (trial.sequence?.length || 0) > 0 ? trial.sequence : undefined
      };
      
      const response = await apiRequest('PUT', `/api/trials/${editingTrial.id}`, trialData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      resetForm();
      toast({ title: "Trial updated successfully" });
    },
    onError: (error) => {
      toast({
        title: "Failed to update trial",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  const startTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await apiRequest('POST', `/api/trials/${trialId}/start`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      toast({ title: "Trial started successfully" });
    },
    onError: (error) => {
      toast({
        title: "Failed to start trial",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  const pauseTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await apiRequest('POST', `/api/trials/${trialId}/pause`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      toast({ title: "Trial paused successfully" });
    },
    onError: (error) => {
      toast({
        title: "Failed to pause trial",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  const resumeTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await apiRequest('POST', `/api/trials/${trialId}/resume`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      toast({ title: "Trial resumed successfully" });
    },
    onError: (error) => {
      toast({
        title: "Failed to resume trial",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  const stopTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await apiRequest('POST', `/api/trials/${trialId}/stop`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      toast({ title: "Trial cancelled successfully" });
    },
    onError: (error) => {
      toast({
        title: "Failed to cancel trial",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  const resetTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      console.log('Starting reset for trial:', trialId);
      
      // First clear conversations and evaluations
      await apiRequest('POST', `/api/trials/${trialId}/clear`);
      console.log('Clear successful, now resetting trial...');
      
      // Then reset trial status and metrics
      const resetResponse = await apiRequest('PUT', `/api/trials/${trialId}`, {
        status: 'ready',
        currentStep: 0,
        currentTurn: 0,
        startedAt: null,
        completedAt: null,
        completionRate: null,
        totalMessages: 0,
        successfulMessages: 0,
        averageResponseTime: null,
        totalWords: 0,
        safetyScore: 0,
        qualityScore: 0,
        accuracyScore: 0
      });
      
      console.log('Reset successful');
      return resetResponse.json();
    },
    onSuccess: () => {
      console.log('Reset mutation successful, invalidating queries');
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials', undefined, 'conversations'] });
      toast({ title: "Trial reset successfully" });
    },
    onError: (error) => {
      console.error('Reset mutation onError:', error);
      toast({
        title: "Failed to reset trial",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  const deleteTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await apiRequest('DELETE', `/api/trials/${trialId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      toast({ title: "Trial deleted successfully" });
    },
    onError: (error) => {
      toast({
        title: "Failed to delete trial",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  const handleDeleteTrial = (trial: Trial) => {
    if (confirm(`Are you sure you want to delete "${trial.name}"? This action cannot be undone.`)) {
      deleteTrialMutation.mutate(trial.id);
    }
  };

  const handleEditTrial = (trial: Trial) => {
    setEditingTrial(trial);
    setNewTrial({
      name: trial.name,
      description: trial.description || '',
      primaryEndpointId: trial.primaryEndpointId || '',
      secondaryEndpointId: trial.secondaryEndpointId || '',
      evaluatorEndpointId: trial.evaluatorEndpointId || '',
      maxTurns: trial.maxTurns || 5,
      mode: (trial.mode === 'endpoint-to-endpoint' || trial.mode === 'csv-to-endpoint') ? trial.mode : 'endpoint-to-endpoint',
      sequence: []
    });
    setIsCreateDialogOpen(true);
  };

  const handleSubmitTrial = () => {
    if (editingTrial) {
      updateTrialMutation.mutate(newTrial);
    } else {
      createTrialMutation.mutate(newTrial);
    }
  };

  const getEndpointName = (endpointId: string | null) => {
    if (!endpointId) return 'None';
    const endpoint = (endpoints as Endpoint[]).find((e: Endpoint) => e.id === endpointId);
    return endpoint?.name || 'Unknown';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'bg-green-500';
      case 'completed': return 'bg-blue-500';
      case 'failed': return 'bg-red-500';
      case 'cancelled': return 'bg-yellow-500';
      default: return 'bg-gray-500';
    }
  };

  const isFormValid = () => {
    return newTrial.name.trim() && 
           newTrial.primaryEndpointId && 
           (newTrial.mode === 'endpoint-to-endpoint' ? newTrial.secondaryEndpointId : (newTrial.sequence?.length || 0) > 0) &&
           newTrial.maxTurns > 0;
  };

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-6 lg:py-8">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-6 sm:mb-8 space-y-4 sm:space-y-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold">AI Endpoint Trials</h1>
          <p className="text-sm sm:text-base text-muted-foreground mt-1 sm:mt-2">
            Create and manage conversation tests between AI endpoints
          </p>
        </div>
        
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="w-full sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              New Trial
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl w-[95vw] max-h-[85vh] flex flex-col">
            <DialogHeader className="flex-shrink-0">
              <DialogTitle>{editingTrial ? 'Edit Trial' : 'Create New Trial'}</DialogTitle>
              <DialogDescription className="text-sm">
                {editingTrial ? 'Update the trial configuration' : 'Set up a conversation test between AI endpoints'}
              </DialogDescription>
            </DialogHeader>
            
            <ScrollArea className="flex-1 overflow-y-auto pr-2">
              <div className="space-y-6">
                {/* Basic Information */}
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="name">Trial Name</Label>
                    <Input
                      id="name"
                      value={newTrial.name}
                      onChange={(e) => setNewTrial(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter trial name"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={newTrial.description}
                      onChange={(e) => setNewTrial(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Describe the purpose of this trial"
                      rows={3}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="turns">Number of Turns</Label>
                    <div className="relative">
                      <Input
                        id="turns"
                        type="number"
                        min="1"
                        max="20"
                        value={newTrial.maxTurns}
                        onChange={(e) => setNewTrial(prev => ({ ...prev, maxTurns: parseInt(e.target.value) || 5 }))}
                        className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none pr-12"
                      />
                      <div className="absolute right-1 top-1/2 -translate-y-1/2 flex flex-col">
                        <button
                          type="button"
                          onClick={() => setNewTrial(prev => ({ ...prev, maxTurns: Math.min(20, prev.maxTurns + 1) }))}
                          className="h-4 w-8 flex items-center justify-center text-xs text-gray-500 hover:text-gray-700 border border-gray-300 rounded-t bg-white"
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewTrial(prev => ({ ...prev, maxTurns: Math.max(1, prev.maxTurns - 1) }))}
                          className="h-4 w-8 flex items-center justify-center text-xs text-gray-500 hover:text-gray-700 border border-gray-300 rounded-b bg-white border-t-0"
                        >
                          ▼
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Endpoint Selection */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Endpoint Configuration</h3>
                  
                  <div>
                    <Label>Primary Endpoint (AI being tested)</Label>
                    <Select
                      value={newTrial.primaryEndpointId}
                      onValueChange={(value) => setNewTrial(prev => ({ ...prev, primaryEndpointId: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select primary endpoint" />
                      </SelectTrigger>
                      <SelectContent>
                        {(endpoints as Endpoint[]).filter((e: Endpoint) => e.type === 'primary').map((endpoint: Endpoint) => (
                          <SelectItem key={endpoint.id} value={endpoint.id}>
                            {endpoint.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {newTrial.mode === 'endpoint-to-endpoint' && (
                    <div>
                      <Label>Secondary Endpoint (Conversation partner)</Label>
                      <Select
                        value={newTrial.secondaryEndpointId}
                        onValueChange={(value) => setNewTrial(prev => ({ ...prev, secondaryEndpointId: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select secondary endpoint" />
                        </SelectTrigger>
                        <SelectContent>
                          {(endpoints as Endpoint[]).filter((e: Endpoint) => e.type === 'secondary').map((endpoint: Endpoint) => (
                            <SelectItem key={endpoint.id} value={endpoint.id}>
                              {endpoint.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div>
                    <Label>Evaluator Endpoint (Optional)</Label>
                    <Select
                      value={newTrial.evaluatorEndpointId}
                      onValueChange={(value) => setNewTrial(prev => ({ ...prev, evaluatorEndpointId: value === 'none' ? '' : value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select evaluator endpoint" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {(endpoints as Endpoint[]).filter((e: Endpoint) => e.type === 'evaluator').map((endpoint: Endpoint) => (
                          <SelectItem key={endpoint.id} value={endpoint.id}>
                            {endpoint.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Mode Selection */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Conversation Mode</h3>
                  <Tabs value={newTrial.mode} onValueChange={(value) => setNewTrial(prev => ({ ...prev, mode: value as 'endpoint-to-endpoint' | 'csv-to-endpoint' }))}>
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="endpoint-to-endpoint">Endpoint-to-Endpoint</TabsTrigger>
                      <TabsTrigger value="csv-to-endpoint">CSV-to-Endpoint</TabsTrigger>
                    </TabsList>
                    
                    <TabsContent value="endpoint-to-endpoint" className="space-y-3">
                      <div className="p-3 bg-blue-50 rounded-lg">
                        <h4 className="font-medium text-blue-900">Endpoint-to-Endpoint Mode</h4>
                        <p className="text-sm text-blue-700 mt-1">
                          Real AI endpoints converse with each other dynamically. Both endpoints use actual API calls.
                        </p>
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="csv-to-endpoint" className="space-y-3">
                      <div className="p-3 bg-green-50 rounded-lg">
                        <h4 className="font-medium text-green-900">CSV-to-Endpoint Mode</h4>
                        <p className="text-sm text-green-700 mt-1">
                          Predefined conversation sequence sent to primary endpoint from CSV data.
                        </p>
                      </div>
                      
                      <CSVUpload 
                        onSequenceLoaded={(sequence) => 
                          setNewTrial(prev => ({ ...prev, sequence }))
                        }
                      />
                      
                      {(newTrial.sequence?.length || 0) > 0 && (
                        <div className="text-sm text-green-600">
                          ✓ {newTrial.sequence?.length || 0} conversation steps loaded
                        </div>
                      )}
                    </TabsContent>
                  </Tabs>
                </div>
              </div>
            </ScrollArea>

            <div className="flex-shrink-0 flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3 pt-4 border-t bg-white">
              <Button variant="outline" onClick={resetForm} className="w-full sm:w-auto">
                Cancel
              </Button>
              <Button 
                onClick={handleSubmitTrial}
                disabled={!isFormValid() || createTrialMutation.isPending || updateTrialMutation.isPending}
                className="w-full sm:w-auto"
              >
                {(createTrialMutation.isPending || updateTrialMutation.isPending) ? 
                  (editingTrial ? 'Updating...' : 'Creating...') : 
                  (editingTrial ? 'Update Trial' : 'Create Trial')
                }
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Trials List */}
      <div className="grid gap-4">
        {trialsLoading ? (
          <div className="text-center py-8">Loading trials...</div>
        ) : (trials as Trial[]).length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No trials yet</h3>
              <p className="text-muted-foreground mb-4">
                Create your first trial to start testing AI endpoint conversations
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create First Trial
              </Button>
            </CardContent>
          </Card>
        ) : (
          (trials as Trial[]).map((trial: Trial) => (
            <Card key={trial.id} className="hover:shadow-md transition-shadow">
              <Link href={`/trials/${trial.id}`} className="block">
                <CardHeader className="pb-3 cursor-pointer">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start space-y-2 sm:space-y-0">
                    <div className="space-y-1 min-w-0 flex-1">
                      <CardTitle className="text-base sm:text-lg break-words">{trial.name}</CardTitle>
                      {trial.description && (
                        <CardDescription className="text-sm break-words">{trial.description}</CardDescription>
                      )}
                    </div>
                    <Badge className={`${getStatusColor(trial.status)} text-white text-xs flex-shrink-0`}>
                      {trial.status}
                    </Badge>
                  </div>
                </CardHeader>
              </Link>
              
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium text-xs sm:text-sm">Primary:</span>
                    <div className="text-xs sm:text-sm text-muted-foreground truncate">
                      {getEndpointName(trial.primaryEndpointId)}
                    </div>
                  </div>
                  {trial.secondaryEndpointId && (
                    <div className="min-w-0">
                      <span className="font-medium text-xs sm:text-sm">Secondary:</span>
                      <div className="text-xs sm:text-sm text-muted-foreground truncate">
                        {getEndpointName(trial.secondaryEndpointId)}
                      </div>
                    </div>
                  )}
                  {trial.evaluatorEndpointId && (
                    <div className="min-w-0">
                      <span className="font-medium text-xs sm:text-sm">Evaluator:</span>
                      <div className="text-xs sm:text-sm text-muted-foreground truncate">
                        {getEndpointName(trial.evaluatorEndpointId)}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center pt-2 space-y-3 sm:space-y-0">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-sm text-muted-foreground">
                    <span className="whitespace-nowrap">Mode: {trial.mode}</span>
                    <span className="whitespace-nowrap">Turns: {trial.currentTurn || 0}/{trial.maxTurns}</span>
                    <span className="whitespace-nowrap">Messages: {trial.totalMessages || 0}</span>
                  </div>
                  
                  <div className="flex flex-wrap gap-2">
                    {trial.status === 'running' ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => pauseTrialMutation.mutate(trial.id)}
                          disabled={pauseTrialMutation.isPending}
                          className="flex-shrink-0"
                          data-testid="button-pause-trial"
                        >
                          <Pause className="w-4 h-4 mr-1" />
                          Pause
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => stopTrialMutation.mutate(trial.id)}
                          disabled={stopTrialMutation.isPending}
                          className="flex-shrink-0"
                          data-testid="button-cancel-trial"
                        >
                          <X className="w-4 h-4 mr-1" />
                          Cancel
                        </Button>
                      </>
                    ) : trial.status === 'paused' ? (
                      <>
                        <Button
                          size="sm"
                          onClick={() => resumeTrialMutation.mutate(trial.id)}
                          disabled={resumeTrialMutation.isPending}
                          className="flex-shrink-0"
                          data-testid="button-resume-trial"
                        >
                          <Play className="w-4 h-4 mr-1" />
                          Resume
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => stopTrialMutation.mutate(trial.id)}
                          disabled={stopTrialMutation.isPending}
                          className="flex-shrink-0"
                          data-testid="button-cancel-trial"
                        >
                          <X className="w-4 h-4 mr-1" />
                          Cancel
                        </Button>
                      </>
                    ) : trial.status === 'ready' ? (
                      <Button
                        size="sm"
                        onClick={() => startTrialMutation.mutate(trial.id)}
                        disabled={startTrialMutation.isPending}
                        className="flex-shrink-0"
                        data-testid="button-start-trial"
                      >
                        <Play className="w-4 h-4 mr-1" />
                        Start
                      </Button>
                    ) : null}

                    {['completed', 'failed', 'cancelled', 'paused'].includes(trial.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          console.log('Reset button clicked for trial:', trial.id);
                          resetTrialMutation.mutate(trial.id);
                        }}
                        disabled={resetTrialMutation.isPending}
                        title="Reset Trial"
                        className="flex-shrink-0"
                      >
                        <RotateCcw className="w-4 h-4 mr-1" />
                        Reset
                      </Button>
                    )}
                    
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEditTrial(trial)}
                      disabled={trial.status === 'running'}
                      title="Edit Trial"
                      className="flex-shrink-0"
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDeleteTrial(trial)}
                      disabled={trial.status === 'running' || deleteTrialMutation.isPending}
                      title="Delete Trial"
                      className="flex-shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}