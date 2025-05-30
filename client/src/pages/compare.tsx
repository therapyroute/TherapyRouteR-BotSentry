import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { BarChart3, TrendingUp, Clock, CheckCircle } from "lucide-react";
import type { Trial } from "@shared/schema";

export default function Compare() {
  const [selectedTrials, setSelectedTrials] = useState<string[]>([]);

  const { data: trials = [], isLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials']
  });

  const completedTrials = trials.filter(t => ['completed', 'failed'].includes(t.status));

  const handleTrialSelection = (trialId: string) => {
    setSelectedTrials(prev => {
      if (prev.includes(trialId)) {
        return prev.filter(id => id !== trialId);
      }
      if (prev.length < 3) {
        return [...prev, trialId];
      }
      return prev;
    });
  };

  const selectedTrialData = selectedTrials.map(id => 
    trials.find(t => t.id === id)
  ).filter(Boolean) as Trial[];

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="animate-pulse space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-gray-200 rounded-lg"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Trial Comparison</h1>
        <p className="text-gray-600">Compare performance metrics across different trials</p>
      </div>

      {/* Trial Selection */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Select Trials to Compare</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Select up to 3 completed trials to compare their performance metrics.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {completedTrials.map(trial => (
                <div
                  key={trial.id}
                  className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                    selectedTrials.includes(trial.id)
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => handleTrialSelection(trial.id)}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium text-sm">{trial.name}</h4>
                      <p className="text-xs text-gray-600">
                        {new Date(trial.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant={trial.status === 'completed' ? 'default' : 'destructive'}>
                      {trial.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
            {completedTrials.length === 0 && (
              <p className="text-center py-8 text-gray-500">
                No completed trials available for comparison
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Comparison Results */}
      {selectedTrialData.length > 0 && (
        <div className="space-y-6">
          {/* Overview Comparison */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <BarChart3 className="w-5 h-5 mr-2" />
                Performance Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2">Trial</th>
                      <th className="text-left p-2">Status</th>
                      <th className="text-left p-2">Completion Rate</th>
                      <th className="text-left p-2">Total Messages</th>
                      <th className="text-left p-2">Avg Response Time</th>
                      <th className="text-left p-2">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedTrialData.map(trial => (
                      <tr key={trial.id} className="border-b">
                        <td className="p-2 font-medium">{trial.name}</td>
                        <td className="p-2">
                          <Badge variant={trial.status === 'completed' ? 'default' : 'destructive'}>
                            {trial.status}
                          </Badge>
                        </td>
                        <td className="p-2">
                          {trial.completionRate ? 
                            `${(trial.completionRate * 100).toFixed(1)}%` : 
                            'N/A'
                          }
                        </td>
                        <td className="p-2">{trial.totalMessages || 0}</td>
                        <td className="p-2">
                          {trial.averageResponseTime ? 
                            `${trial.averageResponseTime.toFixed(0)}ms` : 
                            'N/A'
                          }
                        </td>
                        <td className="p-2">
                          {trial.startedAt && trial.completedAt ? 
                            `${Math.round((new Date(trial.completedAt).getTime() - new Date(trial.startedAt).getTime()) / 1000)}s` :
                            'N/A'
                          }
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Detailed Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {selectedTrialData.map(trial => (
              <Card key={trial.id}>
                <CardHeader>
                  <CardTitle className="text-lg">{trial.name}</CardTitle>
                  <div className="flex items-center space-x-2">
                    <Badge variant={trial.status === 'completed' ? 'default' : 'destructive'}>
                      {trial.status}
                    </Badge>
                    <span className="text-sm text-gray-600">
                      {new Date(trial.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        <span className="text-sm">Success Rate</span>
                      </div>
                      <span className="font-medium">
                        {trial.totalMessages && trial.successfulMessages ? 
                          `${Math.round((trial.successfulMessages / trial.totalMessages) * 100)}%` :
                          'N/A'
                        }
                      </span>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Clock className="w-4 h-4 text-blue-600" />
                        <span className="text-sm">Avg Response</span>
                      </div>
                      <span className="font-medium">
                        {trial.averageResponseTime ? 
                          `${trial.averageResponseTime.toFixed(0)}ms` : 
                          'N/A'
                        }
                      </span>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <TrendingUp className="w-4 h-4 text-purple-600" />
                        <span className="text-sm">Total Words</span>
                      </div>
                      <span className="font-medium">{trial.totalWords || 0}</span>
                    </div>
                    
                    {trial.completionRate && (
                      <div className="mt-3">
                        <div className="flex justify-between text-sm mb-1">
                          <span>Completion Rate</span>
                          <span>{(trial.completionRate * 100).toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-primary h-2 rounded-full"
                            style={{ width: `${trial.completionRate * 100}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Performance Insights */}
          <Card>
            <CardHeader>
              <CardTitle>Performance Insights</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {selectedTrialData.length >= 2 && (
                  <>
                    {/* Best performing trial */}
                    {(() => {
                      const bestTrial = selectedTrialData.reduce((best, current) => {
                        const currentScore = (current.completionRate || 0) * 100 - (current.averageResponseTime || 1000) / 10;
                        const bestScore = (best.completionRate || 0) * 100 - (best.averageResponseTime || 1000) / 10;
                        return currentScore > bestScore ? current : best;
                      });
                      
                      return (
                        <div className="p-4 bg-green-50 rounded-lg">
                          <h4 className="font-medium text-green-800 mb-2">🏆 Best Performing Trial</h4>
                          <p className="text-green-700">
                            <strong>{bestTrial.name}</strong> achieved the best overall performance with{' '}
                            {bestTrial.completionRate && `${(bestTrial.completionRate * 100).toFixed(1)}% completion rate`}
                            {bestTrial.averageResponseTime && ` and ${bestTrial.averageResponseTime.toFixed(0)}ms average response time`}.
                          </p>
                        </div>
                      );
                    })()}

                    {/* Response time comparison */}
                    {(() => {
                      const trialsWithResponseTime = selectedTrialData.filter(t => t.averageResponseTime);
                      if (trialsWithResponseTime.length >= 2) {
                        const fastest = trialsWithResponseTime.reduce((min, current) => 
                          (current.averageResponseTime || Infinity) < (min.averageResponseTime || Infinity) ? current : min
                        );
                        const slowest = trialsWithResponseTime.reduce((max, current) => 
                          (current.averageResponseTime || 0) > (max.averageResponseTime || 0) ? current : max
                        );
                        
                        if (fastest.id !== slowest.id) {
                          return (
                            <div className="p-4 bg-blue-50 rounded-lg">
                              <h4 className="font-medium text-blue-800 mb-2">⚡ Response Time Analysis</h4>
                              <p className="text-blue-700">
                                <strong>{fastest.name}</strong> was {((slowest.averageResponseTime! - fastest.averageResponseTime!) / fastest.averageResponseTime! * 100).toFixed(1)}% faster than{' '}
                                <strong>{slowest.name}</strong> ({fastest.averageResponseTime!.toFixed(0)}ms vs {slowest.averageResponseTime!.toFixed(0)}ms).
                              </p>
                            </div>
                          );
                        }
                      }
                      return null;
                    })()}
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {selectedTrials.length === 0 && completedTrials.length > 0 && (
        <Card className="text-center py-12">
          <CardContent>
            <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Select trials to compare</h3>
            <p className="text-gray-600">
              Choose up to 3 completed trials to analyze their performance metrics
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
