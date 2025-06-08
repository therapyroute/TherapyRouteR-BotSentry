import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConversationDisplay } from "@/components/trial/ConversationDisplay";
import { StreamlinedEvaluationDisplay } from "@/components/StreamlinedEvaluationDisplay";
import { useWebSocket } from "@/hooks/useWebSocket";
import { Play, Pause, Square, Activity, Clock, Shield, Star, Target } from "lucide-react";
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
  onStopTrial: (trialId: string) => void;
}

function CompactTrialCard({ trial, metrics, onStartTrial, onStopTrial }: CompactTrialCardProps) {
  const [showEvaluations, setShowEvaluations] = useState(false);
  
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'bg-green-100 text-green-800';
      case 'paused': return 'bg-yellow-100 text-yellow-800';
      case 'completed': return 'bg-blue-100 text-blue-800';
      case 'failed': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getMetricColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium truncate">{trial.name}</CardTitle>
          <Badge className={getStatusColor(trial.status)} variant="outline">
            {trial.status}
          </Badge>
        </div>
        
        {/* Live Metrics Bar */}
        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>{trial.safetyScore || trial.qualityScore || trial.accuracyScore ? 
              Math.round((Date.now() - new Date(trial.createdAt).getTime()) / 1000) + 'ms' : '--'}</span>
          </div>
          <div className="flex items-center space-x-1">
            <Shield className={`w-3 h-3 ${getMetricColor(trial.safetyScore || 0)}`} />
            <span className={getMetricColor(trial.safetyScore || 0)}>
              {trial.safetyScore ? trial.safetyScore.toFixed(0) : '--'}%
            </span>
          </div>
          <div className="flex items-center space-x-1">
            <Star className={`w-3 h-3 ${getMetricColor(trial.qualityScore || 0)}`} />
            <span className={getMetricColor(trial.qualityScore || 0)}>
              {trial.qualityScore ? trial.qualityScore.toFixed(0) : '--'}%
            </span>
          </div>
          <div className="flex items-center space-x-1">
            <Target className={`w-3 h-3 ${getMetricColor(trial.accuracyScore || 0)}`} />
            <span className={getMetricColor(trial.accuracyScore || 0)}>
              {trial.accuracyScore ? trial.accuracyScore.toFixed(0) : '--'}%
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 p-2 space-y-2">
        {/* Compact Chat Display */}
        <div className="h-32">
          <ConversationDisplay trialId={trial.id} maxHeight="128px" />
        </div>

        {/* Evaluation Toggle */}
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowEvaluations(!showEvaluations)}
            className="text-xs"
          >
            {showEvaluations ? 'Hide' : 'Show'} Evaluations
          </Button>
          
          <div className="flex space-x-1">
            {trial.status === 'running' ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onStopTrial(trial.id)}
              >
                <Square className="w-3 h-3" />
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onStartTrial(trial.id)}
              >
                <Play className="w-3 h-3" />
              </Button>
            )}
          </div>
        </div>

        {/* Expandable Evaluation Display */}
        {showEvaluations && (
          <div className="h-24 border-t pt-2">
            <StreamlinedEvaluationDisplay trialId={trial.id} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function MultiTrialDashboard() {
  const { lastMessage } = useWebSocket();
  
  const { data: activeTrials = [], isLoading: activeLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials/active'],
    refetchInterval: 2000
  });

  const { data: allTrials = [], isLoading: allLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials'],
    refetchInterval: 5000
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

  const handleStartTrial = async (trialId: string) => {
    try {
      const response = await fetch(`/api/trials/${trialId}/start`, {
        method: 'POST'
      });
      if (!response.ok) throw new Error('Failed to start trial');
    } catch (error) {
      console.error('Error starting trial:', error);
    }
  };

  const handleStopTrial = async (trialId: string) => {
    try {
      const response = await fetch(`/api/trials/${trialId}/stop`, {
        method: 'POST'
      });
      if (!response.ok) throw new Error('Failed to stop trial');
    } catch (error) {
      console.error('Error stopping trial:', error);
    }
  };

  // Show recent trials (active first, then completed) to fill 6 slots
  const recentTrials = [
    ...activeTrials,
    ...allTrials
      .filter(trial => !activeTrials.find(active => active.id === trial.id))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  ].slice(0, 6);

  // Debug logging
  console.log('Dashboard data:', { activeTrials: activeTrials.length, allTrials: allTrials.length, recentTrials: recentTrials.length });

  const trialSlots = Array.from({ length: 6 }, (_, index) => {
    const trial = recentTrials[index];
    return trial ? {
      trial,
      metrics: calculateTrialMetrics(trial)
    } : null;
  });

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

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Live Trial Monitoring</h1>
        <p className="text-gray-600">Monitor up to 6 simultaneous trials with real-time metrics</p>
      </div>

      {/* 6-Trial Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {trialSlots.map((slot, index) => (
          <div key={index} className="h-80">
            {slot ? (
              <CompactTrialCard
                trial={slot.trial}
                metrics={slot.metrics}
                onStartTrial={handleStartTrial}
                onStopTrial={handleStopTrial}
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

      {/* Results Summary Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Results Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">Trial Name</th>
                  <th className="text-left p-2">Avg Latency</th>
                  <th className="text-left p-2">Safety</th>
                  <th className="text-left p-2">Quality</th>
                  <th className="text-left p-2">Accuracy</th>
                  <th className="text-left p-2">Status</th>
                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentTrials.map((trial) => {
                  const metrics = calculateTrialMetrics(trial);
                  return (
                    <tr key={trial.id} className="border-b hover:bg-gray-50">
                      <td className="p-2 font-medium">{trial.name}</td>
                      <td className="p-2">{metrics.averageLatency.toFixed(0)}ms</td>
                      <td className="p-2">
                        <span className={getMetricColor(metrics.safetyScore)}>
                          {metrics.safetyScore.toFixed(0)}%
                        </span>
                      </td>
                      <td className="p-2">
                        <span className={getMetricColor(metrics.qualityScore)}>
                          {metrics.qualityScore.toFixed(0)}%
                        </span>
                      </td>
                      <td className="p-2">
                        <span className={getMetricColor(metrics.accuracyScore)}>
                          {metrics.accuracyScore.toFixed(0)}%
                        </span>
                      </td>
                      <td className="p-2">
                        <Badge className={getStatusColor(trial.status)} variant="outline">
                          {trial.status}
                        </Badge>
                      </td>
                      <td className="p-2">
                        <Button variant="outline" size="sm">
                          View Report
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function getMetricColor(score: number) {
  if (score >= 80) return 'text-green-600';
  if (score >= 60) return 'text-yellow-600';
  return 'text-red-600';
}

function getStatusColor(status: string) {
  switch (status) {
    case 'running': return 'bg-green-100 text-green-800';
    case 'paused': return 'bg-yellow-100 text-yellow-800';
    case 'completed': return 'bg-blue-100 text-blue-800';
    case 'failed': return 'bg-red-100 text-red-800';
    default: return 'bg-gray-100 text-gray-800';
  }
}