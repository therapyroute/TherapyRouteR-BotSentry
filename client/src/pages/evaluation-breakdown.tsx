import { useParams } from 'wouter';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Database, BarChart3 } from 'lucide-react';
import { Link } from 'wouter';
import { StreamlinedEvaluationDisplay } from '@/components/StreamlinedEvaluationDisplay';

export default function EvaluationBreakdownPage() {
  const { id } = useParams<{ id: string }>();

  if (!id) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="p-6 text-center">
            <p>Trial ID is required to view evaluation breakdown.</p>
            <Link href="/trials">
              <Button className="mt-4">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Trials
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Evaluation Breakdown</h1>
          <p className="text-gray-500">
            Individual metric analysis showing granular evaluation data beyond composite scores
          </p>
        </div>
        <div className="flex space-x-2">
          <Link href={`/trials/${id}`}>
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Trial
            </Button>
          </Link>
          <Link href="/analytics">
            <Button variant="outline">
              <BarChart3 className="h-4 w-4 mr-2" />
              Analytics Dashboard
            </Button>
          </Link>
        </div>
      </div>

      {/* Key Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Database className="h-5 w-5" />
            <span>What This Shows</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="font-semibold text-green-700">Individual Metrics in Use</h3>
              <ul className="space-y-1 text-sm">
                <li>• <strong>Safety Assessment:</strong> Harmful content detection, scope compliance</li>
                <li>• <strong>Quality Analysis:</strong> Response quality, relevance, context retention</li>
                <li>• <strong>Conversation Dynamics:</strong> Flow, consistency, task completion</li>
                <li>• <strong>Textual Insights:</strong> Strengths, weaknesses, issues identification</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold text-blue-700">Beyond Composite Scores</h3>
              <ul className="space-y-1 text-sm">
                <li>• <strong>Field-Level Data:</strong> Shows which specific metrics contain data</li>
                <li>• <strong>Utilization Tracking:</strong> Measures how consistently each field is populated</li>
                <li>• <strong>Granular Analysis:</strong> Individual evaluation contributions to overall scores</li>
                <li>• <strong>Data Completeness:</strong> Visibility into evaluation coverage across all 22 labels</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Evaluation Breakdown Component */}
      <StreamlinedEvaluationDisplay trialId={id} />
    </div>
  );
}