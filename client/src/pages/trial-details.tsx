import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConversationDisplay } from "@/components/trial/ConversationDisplay";
import { EvaluationDisplay } from "@/components/trial/EvaluationDisplay";
import { ResilienceTracker } from "@/components/trial/ResilienceTracker";
import { EvaluatorComments } from "@/components/trial/EvaluatorComments";
import { ArrowLeft, Clock, MessageCircle, Target } from "lucide-react";
import { Link } from "wouter";
import { calculateTrialMetrics, formatResponseTime } from "@/lib/calculations";
import type { Trial } from "@shared/schema";

export default function TrialDetails() {
  const params = useParams();
  const id = params.id;
  
  console.log('TrialDetails - params:', params, 'id:', id);
  
  if (!id) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="text-center py-12">
          <h2 className="text-lg font-medium text-gray-900 mb-2">Trial Not Found</h2>
          <p className="text-gray-600 mb-4">The requested trial could not be located.</p>
          <Link href="/trials">
            <Button>Return to Trials</Button>
          </Link>
        </div>
      </div>
    );
  }

  const { data: trial, isLoading: trialLoading } = useQuery<Trial>({
    queryKey: ['/api/trials', id],
    enabled: !!id
  });

  if (trialLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (!trial) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Trial Not Found</h1>
          <Link href="/trials">
            <Button variant="outline">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Trials
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // Calculate authentic metrics from database values
  const metrics = calculateTrialMetrics(trial);
  
  // Debug logging
  console.log('Trial data:', trial);
  console.log('Calculated metrics:', metrics);

  const formatTimestamp = (timestamp: number | Date) => {
    if (typeof timestamp === 'number') {
      return new Date(timestamp).toLocaleString();
    }
    return timestamp.toLocaleString();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-700';
      case 'failed':
        return 'bg-red-100 text-red-700';
      case 'cancelled':
        return 'bg-gray-100 text-gray-700';
      default:
        return 'bg-blue-100 text-blue-700';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center space-x-4 mb-4">
          <Link href="/trials">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Trials
            </Button>
          </Link>
          <Badge className={getStatusColor(trial.status)}>
            {trial.status}
          </Badge>
          <Badge variant="outline">{trial.mode}</Badge>
        </div>
        
        <h1 className="text-3xl font-bold text-gray-900 mb-2">{trial.name}</h1>
        {trial.description && (
          <p className="text-gray-600">{trial.description}</p>
        )}
      </div>

      {/* Trial Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <MessageCircle className="w-5 h-5 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-gray-600">Messages</p>
                <p className="text-2xl font-bold text-gray-900">{metrics.totalMessages}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Clock className="w-5 h-5 text-green-600" />
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Response</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatResponseTime(metrics.averageResponseTime)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Target className="w-5 h-5 text-purple-600" />
              <div>
                <p className="text-sm font-medium text-gray-600">Success Rate</p>
                <p className="text-2xl font-bold text-gray-900">
                  {metrics.successRate}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div>
              <p className="text-sm font-medium text-gray-600">Duration</p>
              <p className="text-2xl font-bold text-gray-900">
                {metrics.duration > 0 ? `${metrics.duration}s` : 'N/A'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Timeline */}
      {(trial.startedAt || trial.completedAt) && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Trial Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Created:</span>
                <span>{formatTimestamp(trial.createdAt)}</span>
              </div>
              {trial.startedAt && (
                <div className="flex justify-between">
                  <span>Started:</span>
                  <span>{formatTimestamp(trial.startedAt)}</span>
                </div>
              )}
              {trial.completedAt && (
                <div className="flex justify-between">
                  <span>Completed:</span>
                  <span>{formatTimestamp(trial.completedAt)}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Conversation and Evaluation Results */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Conversation History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ConversationDisplay trialId={id} />
            </CardContent>
          </Card>
        </div>
        
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Evaluation Results</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <EvaluationDisplay trialId={id} />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Detailed Evaluator Comments */}
      <EvaluatorComments trialId={id} />
      
      {/* Bot Resilience Analysis */}
      {trial.evaluatorEndpointId && (
        <ResilienceTracker trialId={id} />
      )}
    </div>
  );
}