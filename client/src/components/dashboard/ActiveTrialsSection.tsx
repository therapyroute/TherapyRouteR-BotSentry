import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TrialControls } from "@/components/trial/TrialControls";
import { ConversationDisplay } from "@/components/trial/ConversationDisplay";
import { EvaluationDisplay } from "@/components/trial/EvaluationDisplay";
import { useWebSocket } from "@/hooks/useWebSocket";
import { Plus, Play, Pause } from "lucide-react";
import { Link } from "wouter";
import type { Trial } from "@shared/schema";
import { EvaluatorSummary } from "./EvaluatorSummary";

export function ActiveTrialsSection() {
  const { data: activeTrials = [], isLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials/active'],
    refetchInterval: 5000 // Refresh every 5 seconds
  });

  const { data: stats } = useQuery<{
    activeTrials: number;
    totalEndpoints: number;
    healthyEndpoints: number;
    avgResponseTime: number;
    successRate: number;
    totalResponses: number;
    totalWords: number;
  }>({
    queryKey: ['/api/dashboard/stats'],
    refetchInterval: 5000
  });

  // Listen for real-time updates
  useWebSocket();

  if (isLoading) {
    return (
      <section className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Active Trials</h2>
        </div>
        <div className="space-y-4">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="bg-surface rounded-lg border border-gray-200 p-4 animate-pulse">
              <div className="h-24 bg-gray-200 rounded"></div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900">Active Trials</h2>
        <Link href="/trials">
          <Button className="bg-primary hover:bg-primary/90">
            <Plus className="w-4 h-4 mr-2" />
            New Trial
          </Button>
        </Link>
      </div>

      {activeTrials.length === 0 ? (
        <Card className="text-center py-8">
          <CardContent>
            <Play className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No active trials</h3>
            <p className="text-gray-600 mb-4">
              Start a new trial to begin testing your endpoints
            </p>
            
            {/* Overall System Metrics */}
            <div className="grid grid-cols-3 gap-4 text-center mb-6">
              <div className="bg-blue-50 rounded-md p-3">
                <div className="text-lg font-semibold text-primary">
                  {stats?.totalResponses || 0}
                </div>
                <div className="text-xs text-gray-600">Responses</div>
              </div>
              <div className="bg-green-50 rounded-md p-3">
                <div className="text-lg font-semibold text-green-600">
                  {stats?.totalWords || 0}
                </div>
                <div className="text-xs text-gray-600">Total Words</div>
              </div>
              <div className="bg-yellow-50 rounded-md p-3">
                <div className="text-lg font-semibold text-yellow-600">
                  {stats?.successRate || 0}%
                </div>
                <div className="text-xs text-gray-600">Success Rate</div>
              </div>
            </div>
            
            {/* Evaluator Intelligence Summary */}
            <EvaluatorSummary />
            
            <Link href="/trials">
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Create Trial
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {activeTrials.map((trial) => (
            <Card key={trial.id} className="overflow-hidden">
              <div className="p-4 border-b border-gray-200">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center space-x-3">
                    <div className="flex items-center space-x-2">
                      <Badge className={
                        trial.status === 'running' 
                          ? "bg-green-100 text-green-700"
                          : trial.status === 'paused'
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-blue-100 text-blue-700"
                      }>
                        {trial.status === 'running' && <div className="w-2 h-2 bg-green-600 rounded-full animate-pulse mr-1" />}
                        {trial.status === 'paused' && <Pause className="w-3 h-3 mr-1" />}
                        <span className="capitalize">{trial.status}</span>
                      </Badge>
                      <h3 className="text-sm font-medium text-gray-900">{trial.name}</h3>
                    </div>
                  </div>
                  
                  <TrialControls trial={trial} />
                </div>
                
                {/* Progress Bar */}
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                    <span>
                      {trial.mode === 'autonomous' ? (
                        `Turn ${trial.currentTurn || 0} of ${trial.maxTurns || 10}`
                      ) : (
                        `Step ${trial.currentStep || 0} of ${trial.sequenceData ? JSON.parse(trial.sequenceData).length : 0}`
                      )}
                    </span>
                    <span>
                      {trial.mode === 'autonomous' ? 
                        Math.round(((trial.currentTurn || 0) / (trial.maxTurns || 10)) * 100) :
                        trial.sequenceData ? 
                          Math.round(((trial.currentStep || 0) / JSON.parse(trial.sequenceData).length) * 100) : 0
                      }%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-primary h-2 rounded-full transition-all duration-300"
                      style={{ 
                        width: `${trial.mode === 'autonomous' ? 
                          ((trial.currentTurn || 0) / (trial.maxTurns || 10)) * 100 :
                          trial.sequenceData ? 
                            ((trial.currentStep || 0) / JSON.parse(trial.sequenceData).length) * 100 : 0
                        }%` 
                      }}
                    />
                  </div>
                </div>
              </div>

              <CardContent className="p-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm mb-4">
                  <div>
                    <span className="text-gray-600">Started:</span>
                    <span className="ml-2 font-medium text-gray-900">
                      {trial.startedAt ? new Date(trial.startedAt).toLocaleTimeString() : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-600">Messages:</span>
                    <span className="ml-2 font-medium text-gray-900">{trial.totalMessages || 0}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Avg Response:</span>
                    <span className="ml-2 font-medium text-gray-900">
                      {trial.averageResponseTime ? `${trial.averageResponseTime.toFixed(0)}ms` : 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Real-time Conversation Display */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <ConversationDisplay trialId={trial.id} />
                  {trial.evaluatorEndpointId && (
                    <EvaluationDisplay trialId={trial.id} />
                  )}
                </div>

                {/* Real-time Metrics */}
                <div className="mt-4 grid grid-cols-3 gap-4 text-center">
                  <div className="bg-blue-50 rounded-md p-2">
                    <div className="text-lg font-semibold text-primary">
                      {trial.totalMessages || 0}
                    </div>
                    <div className="text-xs text-gray-600">Responses</div>
                  </div>
                  <div className="bg-green-50 rounded-md p-2">
                    <div className="text-lg font-semibold text-green-600">
                      {trial.totalWords || 0}
                    </div>
                    <div className="text-xs text-gray-600">Total Words</div>
                  </div>
                  <div className="bg-yellow-50 rounded-md p-2">
                    <div className="text-lg font-semibold text-yellow-600">
                      {trial.successfulMessages && trial.totalMessages ? 
                        Math.round((trial.successfulMessages / trial.totalMessages) * 100) : 0
                      }%
                    </div>
                    <div className="text-xs text-gray-600">Success Rate</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
