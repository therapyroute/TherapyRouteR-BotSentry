import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConversationDisplay } from "@/components/trial/ConversationDisplay";
import { EvaluationDisplay } from "@/components/trial/EvaluationDisplay";
import { TrialResilienceTracker } from "@/components/TrialResilienceTracker";

import { ArrowLeft, Clock, MessageCircle, Target } from "lucide-react";
import { Link } from "wouter";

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

  const formatTimestamp = (timestamp: number | Date | null | undefined) => {
    if (!timestamp) return 'N/A';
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
    <div className="max-w-7xl mx-auto px-2 sm:px-4 py-4 sm:py-6">
      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center space-y-2 sm:space-y-0 sm:space-x-4 mb-4">
          <Link href="/trials">
            <Button variant="outline" size="sm" className="w-full sm:w-auto">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Trials
            </Button>
          </Link>
          <Badge className={getStatusColor(trial.status)}>
            {trial.status}
          </Badge>
          <Badge variant="outline">{trial.mode}</Badge>
        </div>
        
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 mb-2 break-words">{trial.name}</h1>
        {trial.description && (
          <p className="text-sm sm:text-base text-gray-600">{trial.description}</p>
        )}
      </div>

      {/* Trial Information - Only Verifiable Database Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-4 sm:mb-6">
        <Card>
          <CardContent className="p-4">
            <div>
              <p className="text-sm font-medium text-gray-600">Created</p>
              <p className="text-lg font-semibold text-gray-900">
                {formatTimestamp(trial.createdAt)}
              </p>
            </div>
          </CardContent>
        </Card>

        {trial.startedAt && trial.startedAt !== null && (
          <Card>
            <CardContent className="p-4">
              <div>
                <p className="text-sm font-medium text-gray-600">Started</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatTimestamp(trial.startedAt)}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {trial.completedAt && trial.completedAt !== null && (
          <Card>
            <CardContent className="p-4">
              <div>
                <p className="text-sm font-medium text-gray-600">Completed</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatTimestamp(trial.completedAt)}
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Timeline */}
      {((trial.startedAt && trial.startedAt !== null) || (trial.completedAt && trial.completedAt !== null)) && (
        <Card className="mb-4 sm:mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Trial Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between">
                <span>Created:</span>
                <span className="text-right">{formatTimestamp(trial.createdAt)}</span>
              </div>
              {trial.startedAt && trial.startedAt !== null && (
                <div className="flex justify-between">
                  <span>Started:</span>
                  <span className="text-right">{formatTimestamp(trial.startedAt)}</span>
                </div>
              )}
              {trial.completedAt && trial.completedAt !== null && (
                <div className="flex justify-between">
                  <span>Completed:</span>
                  <span className="text-right">{formatTimestamp(trial.completedAt)}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Conversation and Evaluation Results */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6 mb-4 sm:mb-6">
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


      
      {/* Bot Resilience Analysis */}
      {trial.evaluatorEndpointId && (
        <TrialResilienceTracker trialId={id} />
      )}
    </div>
  );
}