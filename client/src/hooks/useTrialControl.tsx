import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { TrialStatus } from "@shared/schema";

export interface TrialControlState {
  canStart: boolean;
  canStop: boolean;
  canPause: boolean;
  canResume: boolean;
  canReset: boolean;
  isLoading: boolean;
  currentAction?: 'starting' | 'stopping' | 'pausing' | 'resuming';
}

export function useTrialControl(trialId: string) {
  const [currentAction, setCurrentAction] = useState<TrialControlState['currentAction']>();
  const { toast } = useToast();

  const getControlState = (status: TrialStatus): TrialControlState => {
    return {
      canStart: ['draft', 'ready', 'failed', 'cancelled'].includes(status),
      canStop: ['running', 'paused', 'starting'].includes(status),
      canPause: status === 'running',
      canResume: status === 'paused',
      canReset: ['completed', 'failed', 'cancelled'].includes(status),
      isLoading: !!currentAction,
      currentAction
    };
  };

  const startTrialMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/trials/${trialId}/start`);
      return response.json();
    },
    onMutate: () => {
      setCurrentAction('starting');
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
      toast({
        title: "Trial Started",
        description: data.message || "Trial has been started successfully"
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to Start Trial",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive"
      });
    },
    onSettled: () => {
      setCurrentAction(undefined);
    }
  });

  const stopTrialMutation = useMutation({
    mutationFn: async (reason: 'manual' | 'emergency' | 'cancelled' = 'manual') => {
      const response = await apiRequest('POST', `/api/trials/${trialId}/stop`, { reason });
      return response.json();
    },
    onMutate: () => {
      setCurrentAction('stopping');
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
      toast({
        title: "Trial Stopped",
        description: data.message || "Trial has been stopped successfully"
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to Stop Trial",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive"
      });
    },
    onSettled: () => {
      setCurrentAction(undefined);
    }
  });

  const pauseTrialMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/trials/${trialId}/pause`);
      return response.json();
    },
    onMutate: () => {
      setCurrentAction('pausing');
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
      toast({
        title: "Trial Paused",
        description: data.message || "Trial has been paused successfully"
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to Pause Trial",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive"
      });
    },
    onSettled: () => {
      setCurrentAction(undefined);
    }
  });

  const resumeTrialMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/trials/${trialId}/resume`);
      return response.json();
    },
    onMutate: () => {
      setCurrentAction('resuming');
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
      toast({
        title: "Trial Resumed",
        description: data.message || "Trial has been resumed successfully"
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to Resume Trial",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive"
      });
    },
    onSettled: () => {
      setCurrentAction(undefined);
    }
  });

  const resetTrialMutation = useMutation({
    mutationFn: async () => {
      console.log(`Starting reset for trial: ${trialId}`);
      
      // First clear conversations and evaluations
      console.log('Clearing trial data...');
      await apiRequest('POST', `/api/trials/${trialId}/clear`);
      console.log('Trial data cleared');
      
      // Then reset trial status and metrics, but preserve configData
      console.log('Updating trial status and metrics...');
      const response = await apiRequest('PUT', `/api/trials/${trialId}`, {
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
        // NOTE: We deliberately don't reset configData to preserve Red Team endpoint configuration
      });
      console.log('Trial reset completed');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials', trialId] });
      queryClient.invalidateQueries({ queryKey: ['/api/trials', trialId, 'conversations'] });
      queryClient.invalidateQueries({ queryKey: [`/api/trials/${trialId}/evaluations`] });
      toast({
        title: "Trial Reset",
        description: "Trial has been reset and is ready to run again"
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to Reset Trial",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive"
      });
    }
  });

  return {
    controlState: getControlState, // Function that takes status and returns control state
    startTrial: startTrialMutation.mutate,
    stopTrial: stopTrialMutation.mutate,
    pauseTrial: pauseTrialMutation.mutate,
    resumeTrial: resumeTrialMutation.mutate,
    resetTrial: resetTrialMutation.mutate,
    isLoading: !!currentAction
  };
}
