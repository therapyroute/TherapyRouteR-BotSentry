import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MessageCircle, Clock, Target, ArrowRight, Play, Pause, Square } from "lucide-react";
import { Link } from "wouter";
import { calculateTrialMetrics, formatResponseTime } from "@/lib/calculations";
import { EvaluationDisplay } from "@/components/trial/EvaluationDisplay";
import { ConversationDisplay } from "@/components/trial/ConversationDisplay";
import type { Trial } from "@shared/schema";

export function RecentTrialActivity() {
  const { data: trials = [], isLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials'],
    refetchInterval: 5000
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Trial Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-32 bg-gray-200 rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (trials.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Trial Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <MessageCircle className="w-12 h-12 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-500">No trials yet</p>
            <Link href="/trials">
              <Button className="mt-4">
                <Play className="w-4 h-4 mr-2" />
                Start Your First Trial
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Get the most recent trial
  const recentTrial = trials[0];
  const trialData = Array.isArray(recentTrial) ? recentTrial[0] : recentTrial;
  const metrics = calculateTrialMetrics(trialData);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running':
        return <Play className="w-4 h-4 text-green-600" />;
      case 'paused':
        return <Pause className="w-4 h-4 text-yellow-600" />;
      case 'completed':
        return <Square className="w-4 h-4 text-blue-600" />;
      default:
        return <Square className="w-4 h-4 text-gray-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running':
        return 'bg-green-100 text-green-800';
      case 'paused':
        return 'bg-yellow-100 text-yellow-800';
      case 'completed':
        return 'bg-blue-100 text-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Recent Trial Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Latest Trial: {trialData.name}</CardTitle>
            <div className="flex items-center space-x-2">
              {getStatusIcon(trialData.status)}
              <Badge className={getStatusColor(trialData.status)}>
                {trialData.status}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Quick Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center">
              <div className="flex items-center justify-center mb-1">
                <MessageCircle className="w-4 h-4 text-blue-600 mr-1" />
                <span className="text-2xl font-bold">{metrics.totalMessages}</span>
              </div>
              <p className="text-xs text-gray-600">Messages</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center mb-1">
                <Target className="w-4 h-4 text-green-600 mr-1" />
                <span className="text-2xl font-bold">{metrics.successRate}%</span>
              </div>
              <p className="text-xs text-gray-600">Success Rate</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center mb-1">
                <Clock className="w-4 h-4 text-orange-600 mr-1" />
                <span className="text-2xl font-bold">{formatResponseTime(metrics.averageResponseTime)}</span>
              </div>
              <p className="text-xs text-gray-600">Avg Response</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center mb-1">
                <Clock className="w-4 h-4 text-purple-600 mr-1" />
                <span className="text-2xl font-bold">{metrics.duration > 0 ? `${metrics.duration}s` : 'N/A'}</span>
              </div>
              <p className="text-xs text-gray-600">Duration</p>
            </div>
          </div>

          <div className="flex justify-end">
            <Link href={`/trials/${trialData.id}`}>
              <Button variant="outline" size="sm">
                View Details
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Live Conversation & Evaluations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ConversationDisplay trialId={trialData.id} maxHeight="400px" />
        <EvaluationDisplay trialId={trialData.id} maxHeight="400px" />
      </div>

      {/* All Trials Quick Access */}
      {trials.length > 1 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">All Trials</CardTitle>
              <Link href="/trials">
                <Button variant="outline" size="sm">
                  View All
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {trials.slice(0, 3).map((trial) => {
                const data = Array.isArray(trial) ? trial[0] : trial;
                const trialMetrics = calculateTrialMetrics(data);
                
                return (
                  <Link key={data.id} href={`/trials/${data.id}`}>
                    <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                      <div className="flex items-center space-x-3">
                        {getStatusIcon(data.status)}
                        <div>
                          <p className="font-medium text-sm">{data.name}</p>
                          <p className="text-xs text-gray-500">
                            {trialMetrics.totalMessages} messages • {trialMetrics.successRate}% success
                          </p>
                        </div>
                      </div>
                      <Badge className={`text-xs ${getStatusColor(data.status)}`}>
                        {data.status}
                      </Badge>
                    </div>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}