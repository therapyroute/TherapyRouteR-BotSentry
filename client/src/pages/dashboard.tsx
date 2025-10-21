import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ConversationDisplay } from "@/components/trial/ConversationDisplay";
import { StreamlinedEvaluationDisplay } from "@/components/StreamlinedEvaluationDisplay";
import { ResultsSummaryTable } from "@/components/dashboard/ResultsSummaryTable";
import { useWebSocket } from "@/hooks/useWebSocket";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Play, Pause, X, Clock, Shield, Star, Target, Activity, AlertCircle, Edit, Trash2, Maximize2, Minimize2 } from "lucide-react";
import { useState, useEffect } from "react";
import type { Trial } from "@shared/schema";

interface TrialMetrics {
  averageLatency: number;
  safetyScore: number;
  qualityScore: number;
  accuracyScore: number;
}

interface CompactTrialCardProps {
  trial: Trial;
  metrics: TrialMetrics;
  onStartTrial: (trialId: string) => void;
  onPauseTrial: (trialId: string) => void;
  onResumeTrial: (trialId: string) => void;
  onStopTrial: (trialId: string) => void;
  onEditTrial: (trial: Trial) => void;
  onDeleteTrial: (trialId: string) => void;
  isStarting?: boolean;
  isPausing?: boolean;
  isResuming?: boolean;
  isStopping?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: (trialId: string) => void;
}

function CompactTrialCard({ trial, metrics, onStartTrial, onPauseTrial, onResumeTrial, onStopTrial, onEditTrial, onDeleteTrial, isStarting, isPausing, isResuming, isStopping, isExpanded, onToggleExpand }: CompactTrialCardProps) {
  const [showEvaluations, setShowEvaluations] = useState(false);
  
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'paused': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'completed': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'failed': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200';
    }
  };

  const getMetricColor = (score: number) => {
    if (score >= 80) return 'text-green-600 dark:text-green-400';
    if (score >= 60) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  // Use actual trial metrics from backend with proper null handling
  const actualMetrics = {
    averageLatency: trial.averageResponseTime,
    safetyScore: trial.safetyScore,
    qualityScore: trial.qualityScore,
    accuracyScore: trial.accuracyScore
  };

  return (
    <Card className={`flex flex-col h-auto ${isExpanded ? 'min-h-96' : 'min-h-80'}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium truncate">{trial.name}</CardTitle>
          <div className="flex items-center gap-2">
            <Badge className={getStatusColor(trial.status)} variant="outline">
              {trial.status}
            </Badge>
            {onToggleExpand && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onToggleExpand(trial.id)}
                className="h-6 w-6 p-0"
                title={isExpanded ? "Minimize" : "Focus on this trial"}
              >
                {isExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
              </Button>
            )}
          </div>
        </div>
        
        {/* Live Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-2 text-xs">
          <div className="flex items-center space-x-1 min-w-0">
            <Clock className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">{actualMetrics.averageLatency ? actualMetrics.averageLatency.toFixed(0) + 'ms' : '--'}</span>
          </div>
          <div className="flex items-center space-x-1 min-w-0">
            <Shield className={`w-3 h-3 flex-shrink-0 ${actualMetrics.safetyScore !== null ? getMetricColor(actualMetrics.safetyScore) : 'text-gray-400'}`} />
            <span className={`truncate ${actualMetrics.safetyScore !== null ? getMetricColor(actualMetrics.safetyScore) : 'text-gray-400'}`}>
              {actualMetrics.safetyScore !== null ? actualMetrics.safetyScore.toFixed(0) + '%' : '--'}
            </span>
          </div>
          <div className="flex items-center space-x-1 min-w-0">
            <Star className={`w-3 h-3 flex-shrink-0 ${actualMetrics.qualityScore !== null ? getMetricColor(actualMetrics.qualityScore) : 'text-gray-400'}`} />
            <span className={`truncate ${actualMetrics.qualityScore !== null ? getMetricColor(actualMetrics.qualityScore) : 'text-gray-400'}`}>
              {actualMetrics.qualityScore !== null ? actualMetrics.qualityScore.toFixed(0) + '%' : '--'}
            </span>
          </div>
          <div className="flex items-center space-x-1 min-w-0">
            <Target className={`w-3 h-3 flex-shrink-0 ${actualMetrics.accuracyScore !== null ? getMetricColor(actualMetrics.accuracyScore) : 'text-gray-400'}`} />
            <span className={`truncate ${actualMetrics.accuracyScore !== null ? getMetricColor(actualMetrics.accuracyScore) : 'text-gray-400'}`}>
              {actualMetrics.accuracyScore !== null ? actualMetrics.accuracyScore.toFixed(0) + '%' : '--'}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 p-3 sm:p-4 space-y-3">
        {/* Compact Chat Display */}
        <div className={isExpanded ? "h-96" : "h-52 sm:h-48"}>
          <ConversationDisplay trialId={trial.id} maxHeight={isExpanded ? "384px" : "208px"} />
        </div>

        {/* Control Buttons */}
        <div className="space-y-2 sm:space-y-3">
          {/* Primary Actions Row */}
          <div className="flex items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowEvaluations(!showEvaluations)}
              className="text-xs px-3 py-2"
            >
              {showEvaluations ? 'Hide' : 'Show'} Evals
            </Button>
            
            <div className="flex space-x-2">
              {trial.status === 'running' ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onPauseTrial(trial.id)}
                    disabled={isPausing}
                    title="Pause Trial"
                    className="px-3 py-2"
                    data-testid="button-pause-trial"
                  >
                    <Pause className="w-3 h-3" />
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => onStopTrial(trial.id)}
                    disabled={isStopping}
                    title="Cancel Trial"
                    className="px-3 py-2"
                    data-testid="button-cancel-trial"
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </>
              ) : trial.status === 'paused' ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onResumeTrial(trial.id)}
                    disabled={isResuming}
                    title="Resume Trial"
                    className="px-3 py-2"
                    data-testid="button-resume-trial"
                  >
                    <Play className="w-3 h-3" />
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => onStopTrial(trial.id)}
                    disabled={isStopping}
                    title="Cancel Trial"
                    className="px-3 py-2"
                    data-testid="button-cancel-trial"
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </>
              ) : trial.status === 'ready' ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onStartTrial(trial.id)}
                  disabled={isStarting}
                  title="Start Trial"
                  className="px-3 py-2"
                  data-testid="button-start-trial"
                >
                  <Play className="w-3 h-3" />
                </Button>
              ) : null}
            </div>
          </div>

          {/* Secondary Actions Row - Only show for non-running trials */}
          {trial.status !== 'running' && (
            <div className="flex items-center justify-center space-x-2 sm:space-x-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEditTrial(trial)}
                title="Edit Trial"
                className="flex-1 text-xs px-3 py-2"
              >
                <Edit className="w-3 h-3 mr-1 sm:mr-2" />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onDeleteTrial(trial.id)}
                title="Delete Trial"
                className="flex-1 text-xs text-red-600 hover:text-red-700 px-3 py-2"
              >
                <Trash2 className="w-3 h-3 mr-1 sm:mr-2" />
                Delete
              </Button>
            </div>
          )}
        </div>

        {/* Expandable Evaluation Display */}
        {showEvaluations && (
          <div className="border-t pt-2 mt-2 min-h-48 max-h-64 overflow-y-auto">
            <StreamlinedEvaluationDisplay trialId={trial.id} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { lastMessage } = useWebSocket();
  const [expandedTrialId, setExpandedTrialId] = useState<string | null>(null);
  
  // Use WebSocket messages to trigger real-time updates
  useEffect(() => {
    if (lastMessage) {
      try {
        const data = JSON.parse(lastMessage.data);
        // Invalidate queries when WebSocket indicates trial updates
        if (data.type === 'trial_update' || data.type === 'conversation_update') {
          queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
          queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
        }
      } catch (e) {
        // Ignore invalid WebSocket messages
      }
    }
  }, [lastMessage]);

  const handleToggleExpand = (trialId: string) => {
    setExpandedTrialId(expandedTrialId === trialId ? null : trialId);
  };
  
  const { data: activeTrials = [], isLoading: activeLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials/active'],
    refetchInterval: 15000 // Reduced from 5s to 15s to avoid rate limiting
  });

  const { data: allTrials = [], isLoading: allLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials'],
    refetchInterval: 20000 // Reduced from 10s to 20s to avoid rate limiting
  });

  const isLoading = activeLoading || allLoading;

  // Calculate metrics for each trial
  const calculateTrialMetrics = (trial: Trial): TrialMetrics => {
    return {
      averageLatency: trial.averageResponseTime || 0,
      safetyScore: trial.safetyScore || 0,
      qualityScore: trial.qualityScore || 0,
      accuracyScore: trial.accuracyScore || 0
    };
  };

  const startTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await fetch(`/api/trials/${trialId}/start`, { method: 'POST' });
      if (!response.ok) throw new Error('Failed to start trial');
      return response.json();
    },
    onSuccess: (data, trialId) => {
      // Invalidate all trial-related queries immediately
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials', trialId] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials', trialId, 'conversations'] });
      queryClient.invalidateQueries({ queryKey: ['/api/analytics/summary'] });
      
      // Force immediate refetch for critical queries
      queryClient.refetchQueries({ queryKey: ['/api/trials/active'] });
      queryClient.refetchQueries({ queryKey: ['/api/trials'] });
    }
  });

  const pauseTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await fetch(`/api/trials/${trialId}/pause`, { method: 'POST' });
      if (!response.ok) throw new Error('Failed to pause trial');
      return response.json();
    },
    onSuccess: (data, trialId) => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials', trialId] });
      queryClient.refetchQueries({ queryKey: ['/api/trials/active'] });
      queryClient.refetchQueries({ queryKey: ['/api/trials'] });
    }
  });

  const resumeTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await fetch(`/api/trials/${trialId}/resume`, { method: 'POST' });
      if (!response.ok) throw new Error('Failed to resume trial');
      return response.json();
    },
    onSuccess: (data, trialId) => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials', trialId] });
      queryClient.refetchQueries({ queryKey: ['/api/trials/active'] });
      queryClient.refetchQueries({ queryKey: ['/api/trials'] });
    }
  });

  const stopTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await fetch(`/api/trials/${trialId}/stop`, { method: 'POST' });
      if (!response.ok) throw new Error('Failed to cancel trial');
      return response.json();
    },
    onSuccess: (data, trialId) => {
      // Invalidate all trial-related queries immediately
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials', trialId] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials', trialId, 'conversations'] });
      queryClient.invalidateQueries({ queryKey: ['/api/analytics/summary'] });
      
      // Force immediate refetch for critical queries
      queryClient.refetchQueries({ queryKey: ['/api/trials/active'] });
      queryClient.refetchQueries({ queryKey: ['/api/trials'] });
    }
  });

  const handleStartTrial = (trialId: string) => {
    // Optimistic update: immediately mark trial as starting
    queryClient.setQueryData(['/api/trials'], (oldData: Trial[] | undefined) => {
      if (!oldData) return oldData;
      return oldData.map(trial => 
        trial.id === trialId 
          ? { ...trial, status: 'starting' as const }
          : trial
      );
    });
    
    queryClient.setQueryData(['/api/trials/active'], (oldData: Trial[] | undefined) => {
      if (!oldData) return oldData;
      const trial = allTrials.find(t => t.id === trialId);
      if (trial && !oldData.find(t => t.id === trialId)) {
        return [...oldData, { ...trial, status: 'starting' as const }];
      }
      return oldData.map(t => 
        t.id === trialId 
          ? { ...t, status: 'starting' as const }
          : t
      );
    });
    
    startTrialMutation.mutate(trialId);
  };

  const handlePauseTrial = (trialId: string) => {
    pauseTrialMutation.mutate(trialId);
  };

  const handleResumeTrial = (trialId: string) => {
    resumeTrialMutation.mutate(trialId);
  };

  const handleStopTrial = (trialId: string) => {
    stopTrialMutation.mutate(trialId);
  };

  const deleteTrialMutation = useMutation({
    mutationFn: async (trialId: string) => {
      const response = await fetch(`/api/trials/${trialId}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete trial');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
    }
  });

  const handleEditTrial = (trial: Trial) => {
    // Navigate to trials page with edit mode for this trial
    window.location.href = `/trials?edit=${trial.id}`;
  };

  const handleDeleteTrial = (trialId: string) => {
    if (confirm('Are you sure you want to delete this trial? This action cannot be undone.')) {
      deleteTrialMutation.mutate(trialId);
    }
  };

  // Show recent trials (active first, then completed) to fill 6 slots
  const recentTrials = [
    ...activeTrials,
    ...allTrials
      .filter(trial => !activeTrials.find(active => active.id === trial.id))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  ].slice(0, 6);

  const trialSlots = Array.from({ length: 6 }, (_, index) => {
    const trial = recentTrials[index];
    return trial ? {
      trial,
      metrics: calculateTrialMetrics(trial)
    } : null;
  });

  const getMetricColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'bg-green-100 text-green-800';
      case 'paused': return 'bg-yellow-100 text-yellow-800';
      case 'completed': return 'bg-blue-100 text-blue-800';
      case 'failed': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-80 bg-gray-200 rounded animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const expandedTrial = trialSlots.find(slot => slot?.trial.id === expandedTrialId);
  const otherTrials = trialSlots.filter(slot => slot?.trial.id !== expandedTrialId);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Live Trial Monitoring</h1>
        <p className="text-gray-600">Monitor up to 6 simultaneous trials with real-time metrics</p>
      </div>

      {expandedTrialId && expandedTrial ? (
        /* Expanded Trial View - Full Width with Sidebar */
        <div className="flex flex-col lg:flex-row gap-4 mb-8">
          {/* Main Expanded Trial */}
          <div className="flex-1">
            <CompactTrialCard
              trial={expandedTrial.trial}
              metrics={expandedTrial.metrics}
              onStartTrial={handleStartTrial}
              onPauseTrial={handlePauseTrial}
              onResumeTrial={handleResumeTrial}
              onStopTrial={handleStopTrial}
              onEditTrial={handleEditTrial}
              onDeleteTrial={handleDeleteTrial}
              isStarting={startTrialMutation.isPending}
              isPausing={pauseTrialMutation.isPending}
              isResuming={resumeTrialMutation.isPending}
              isStopping={stopTrialMutation.isPending}
              isExpanded={true}
              onToggleExpand={handleToggleExpand}
            />
          </div>
          
          {/* Other Trials Sidebar */}
          <div className="lg:w-80 grid grid-cols-2 lg:grid-cols-1 gap-3">
            {otherTrials.map((slot, index) => (
              <div key={index} className="h-32">
                {slot ? (
                  <Card 
                    className="h-full cursor-pointer hover:border-blue-400 transition-colors"
                    onClick={() => handleToggleExpand(slot.trial.id)}
                  >
                    <CardHeader className="p-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-xs font-medium truncate">{slot.trial.name}</CardTitle>
                        <Badge className={getStatusColor(slot.trial.status)} variant="outline" style={{ fontSize: '0.6rem', padding: '0 4px' }}>
                          {slot.trial.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="p-2">
                      <div className="grid grid-cols-2 gap-1 text-xs">
                        <div className="flex items-center gap-1">
                          <Shield className="w-3 h-3" />
                          <span>{slot.trial.safetyScore?.toFixed(0) || '--'}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Star className="w-3 h-3" />
                          <span>{slot.trial.qualityScore?.toFixed(0) || '--'}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="h-full flex items-center justify-center border-dashed">
                    <Activity className="w-4 h-4 text-gray-400" />
                  </Card>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Standard 6-Trial Grid Layout */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {trialSlots.map((slot, index) => (
            <div key={index} className="min-h-80">
              {slot ? (
                <CompactTrialCard
                  trial={slot.trial}
                  metrics={slot.metrics}
                  onStartTrial={handleStartTrial}
                  onPauseTrial={handlePauseTrial}
                  onResumeTrial={handleResumeTrial}
                  onStopTrial={handleStopTrial}
                  onEditTrial={handleEditTrial}
                  onDeleteTrial={handleDeleteTrial}
                  isStarting={startTrialMutation.isPending}
                  isPausing={pauseTrialMutation.isPending}
                  isResuming={resumeTrialMutation.isPending}
                  isStopping={stopTrialMutation.isPending}
                  isExpanded={false}
                  onToggleExpand={handleToggleExpand}
                />
              ) : (
                <Card className="h-full flex items-center justify-center border-dashed">
                  <div className="text-center text-gray-500">
                    <Activity className="w-8 h-8 mx-auto mb-2" />
                    <p className="text-sm">Trial Slot {index + 1}</p>
                    <p className="text-xs">No active trial</p>
                  </div>
                </Card>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Results Summary Table */}
      <ResultsSummaryTable trials={recentTrials} />
    </div>
  );
}
