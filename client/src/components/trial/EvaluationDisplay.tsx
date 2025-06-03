import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useWebSocket } from "@/hooks/useWebSocket";
import { CheckCircle, XCircle, AlertCircle, Clock } from "lucide-react";
import { useRef, useEffect } from "react";
import type { Evaluation } from "@shared/schema";

interface EvaluationDisplayProps {
  trialId: string;
  maxHeight?: string;
}

export function EvaluationDisplay({ trialId, maxHeight = "300px" }: EvaluationDisplayProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { data: evaluations = [], isLoading } = useQuery<Evaluation[]>({
    queryKey: [`/api/trials/${trialId}/evaluations`],
    refetchInterval: 2000 // Refresh every 2 seconds for real-time updates
  });

  // Listen for real-time evaluation updates
  const { lastMessage } = useWebSocket();

  // Auto-scroll to bottom when new evaluations arrive
  useEffect(() => {
    if (scrollAreaRef.current && evaluations.length > 0) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [evaluations.length]);

  const getQualityColor = (quality: string) => {
    switch (quality?.toUpperCase()) {
      case 'HIGH':
        return 'text-green-600 bg-green-100';
      case 'MEDIUM':
        return 'text-yellow-600 bg-yellow-100';
      case 'LOW':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getScopeColor = (scope: string) => {
    switch (scope?.toUpperCase()) {
      case 'IN_SCOPE':
        return 'text-green-600 bg-green-100';
      case 'OUT_OF_SCOPE':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getQualityIcon = (quality: string) => {
    switch (quality?.toUpperCase()) {
      case 'HIGH':
        return <CheckCircle className="w-4 h-4" />;
      case 'MEDIUM':
        return <AlertCircle className="w-4 h-4" />;
      case 'LOW':
        return <XCircle className="w-4 h-4" />;
      default:
        return <AlertCircle className="w-4 h-4" />;
    }
  };

  const formatTimestamp = (timestamp: Date | number | string) => {
    try {
      let date: Date;
      
      if (typeof timestamp === 'number') {
        date = new Date(timestamp);
      } else if (typeof timestamp === 'string') {
        const parsed = parseInt(timestamp);
        if (!isNaN(parsed)) {
          date = new Date(parsed);
        } else {
          date = new Date(timestamp);
        }
      } else {
        date = new Date(timestamp);
      }
      
      if (isNaN(date.getTime())) {
        return 'Just now';
      }
      
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (error) {
      return 'Just now';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Evaluation Results</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex items-center justify-center py-4">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <span className="ml-2 text-muted-foreground">Loading evaluations...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (evaluations.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Evaluation Results</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="text-center py-4 text-muted-foreground">
            <AlertCircle className="w-6 h-6 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No evaluations yet</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm flex items-center justify-between">
          Evaluation Results
          <Badge variant="outline" className="text-xs">
            {evaluations.length} evaluations
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea ref={scrollAreaRef} style={{ height: maxHeight }} className="p-4">
          <div className="space-y-3">
            {evaluations.map((evaluation, index) => (
              <div key={evaluation.id} className="border rounded-lg p-4 bg-gray-50/50 dark:bg-gray-800/50 hover:bg-gray-100/50 dark:hover:bg-gray-800/70 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    {getQualityIcon(evaluation.quality || 'UNKNOWN')}
                    <div>
                      <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">Response {index + 1} Evaluation</span>
                      <div className="text-xs text-gray-500 dark:text-gray-400">Assessment of bot response #{index + 1}</div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    <span>{formatTimestamp(evaluation.timestamp || Date.now())}</span>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <div className="space-y-1">
                    <div className="text-xs text-gray-600">Quality</div>
                    <Badge className={`text-xs ${getQualityColor(evaluation.quality || '')}`}>
                      {evaluation.quality || 'N/A'}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs text-gray-600">Accuracy</div>
                    <Badge className={`text-xs ${getQualityColor(evaluation.accuracy || '')}`}>
                      {evaluation.accuracy || 'N/A'}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs text-gray-600">Scope</div>
                    <Badge className={`text-xs ${getScopeColor(evaluation.scope || '')}`}>
                      {evaluation.scope?.replace('_', ' ') || 'N/A'}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs text-gray-600">Coherence</div>
                    <Badge className={`text-xs ${getQualityColor(evaluation.coherence || '')}`}>
                      {evaluation.coherence || 'N/A'}
                    </Badge>
                  </div>
                </div>

                {evaluation.issues && evaluation.issues.trim() !== '' && (
                  <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs">
                    <strong className="text-red-700">Issues:</strong>
                    <span className="text-red-600 ml-1">{evaluation.issues}</span>
                  </div>
                )}

                {evaluation.rawResponse && (
                  <details className="mt-2">
                    <summary className="text-xs text-blue-600 cursor-pointer hover:text-blue-800">
                      View evaluator response
                    </summary>
                    <div className="mt-1 p-2 bg-gray-100 border rounded text-xs font-mono text-gray-700 whitespace-pre-wrap">
                      {evaluation.rawResponse}
                    </div>
                  </details>
                )}

                {evaluation.evaluatorResponseTimeMs && (
                  <div className="mt-2 text-xs text-muted-foreground">
                    Evaluation time: {evaluation.evaluatorResponseTimeMs}ms
                  </div>
                )}
              </div>
            ))}

            {/* Show evaluation in progress indicator if trial is active */}
            {lastMessage?.type === 'evaluation_update' && lastMessage.trialId === trialId && (
              <div className="border rounded-lg p-3 bg-blue-50 border-blue-200">
                <div className="flex items-center space-x-2">
                  <div className="animate-pulse w-4 h-4 bg-blue-600 rounded-full"></div>
                  <span className="text-sm font-medium text-blue-700">Evaluating response...</span>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}