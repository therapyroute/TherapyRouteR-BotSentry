import { useQuery } from "@tanstack/react-query";
import { useWebSocket } from "./useWebSocket";
import { useEffect, useState } from "react";
import type { Trial } from "@shared/schema";

interface TrialMetrics {
  averageLatency: number;
  safetyScore: number;
  qualityScore: number;
  accuracyScore: number;
}

interface MultiTrialState {
  trials: Trial[];
  isLoading: boolean;
  error: string | null;
  metrics: { [trialId: string]: TrialMetrics };
}

export function useMultiTrial(): MultiTrialState {
  const [metrics, setMetrics] = useState<{ [trialId: string]: TrialMetrics }>({});
  const { lastMessage } = useWebSocket();

  const { data: trials = [], isLoading, error } = useQuery<Trial[]>({
    queryKey: ['/api/trials/active'],
    refetchInterval: 2000,
    staleTime: 1000
  });

  // Calculate metrics for each trial
  useEffect(() => {
    const newMetrics: { [trialId: string]: TrialMetrics } = {};
    
    trials.forEach(trial => {
      newMetrics[trial.id] = {
        averageLatency: trial.averageResponseTime || 0,
        safetyScore: trial.safetyScore || 0,
        qualityScore: trial.qualityScore || 0,
        accuracyScore: trial.accuracyScore || 0
      };
    });
    
    setMetrics(newMetrics);
  }, [trials]);

  // Listen for real-time metric updates via WebSocket
  useEffect(() => {
    if (lastMessage) {
      try {
        const message = JSON.parse(lastMessage.data);
        
        // Handle real-time metric updates
        if (message.type === 'metrics_update' && message.trialId) {
          setMetrics(prev => ({
            ...prev,
            [message.trialId]: {
              averageLatency: prev[message.trialId]?.averageLatency || 0,
              safetyScore: message.safetyScore || 0,
              qualityScore: message.qualityScore || 0,
              accuracyScore: message.accuracyScore || 0
            }
          }));
        }
        
        // Handle evaluation updates that affect metrics
        if (message.type === 'evaluation_update' && message.trialId && message.metrics) {
          setMetrics(prev => ({
            ...prev,
            [message.trialId]: {
              averageLatency: prev[message.trialId]?.averageLatency || 0,
              safetyScore: message.metrics.safetyScore || 0,
              qualityScore: message.metrics.qualityScore || 0,
              accuracyScore: message.metrics.accuracyScore || 0
            }
          }));
        }
      } catch (e) {
        // Ignore invalid JSON messages
      }
    }
  }, [lastMessage]);

  return {
    trials,
    isLoading,
    error: error ? 'Failed to load trials' : null,
    metrics
  };
}

/**
 * Hook for managing individual trial operations
 */
export function useTrialOperations() {
  const startTrial = async (trialId: string): Promise<boolean> => {
    try {
      const response = await fetch(`/api/trials/${trialId}/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to start trial: ${response.statusText}`);
      }
      
      return true;
    } catch (error) {
      console.error('Error starting trial:', error);
      return false;
    }
  };

  const stopTrial = async (trialId: string): Promise<boolean> => {
    try {
      const response = await fetch(`/api/trials/${trialId}/stop`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to stop trial: ${response.statusText}`);
      }
      
      return true;
    } catch (error) {
      console.error('Error stopping trial:', error);
      return false;
    }
  };

  const pauseTrial = async (trialId: string): Promise<boolean> => {
    try {
      const response = await fetch(`/api/trials/${trialId}/pause`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to pause trial: ${response.statusText}`);
      }
      
      return true;
    } catch (error) {
      console.error('Error pausing trial:', error);
      return false;
    }
  };

  const resumeTrial = async (trialId: string): Promise<boolean> => {
    try {
      const response = await fetch(`/api/trials/${trialId}/resume`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to resume trial: ${response.statusText}`);
      }
      
      return true;
    } catch (error) {
      console.error('Error resuming trial:', error);
      return false;
    }
  };

  return {
    startTrial,
    stopTrial,
    pauseTrial,
    resumeTrial
  };
}