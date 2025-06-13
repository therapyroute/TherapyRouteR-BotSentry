import { useState } from 'react';
import { useQuery } from "@tanstack/react-query";
import { UnifiedTransparencySystem } from '@/components/UnifiedTransparencySystem';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Target, Clock } from "lucide-react";

export default function TransparencyPage() {
  const [selectedTrialId, setSelectedTrialId] = useState<string | null>(null);
  const [selectedEvaluationId, setSelectedEvaluationId] = useState<string | null>(null);

  // Fetch all trials for selection
  const { data: trials = [], isLoading: trialsLoading } = useQuery({
    queryKey: ['/api/trials']
  });

  // Fetch evaluations for selected trial
  const { data: evaluations = [], isLoading: evaluationsLoading } = useQuery({
    queryKey: ['/api/trials', selectedTrialId, 'evaluations'],
    enabled: !!selectedTrialId
  });

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Trial Selection Header */}
      <div className="mb-6 space-y-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Complete Transparency System
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            End-to-end visibility from raw evaluation text to final scores with full configurability
          </p>
        </div>

        {/* Trial and Evaluation Selection */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-2">Select Trial</label>
            <Select value={selectedTrialId || ""} onValueChange={setSelectedTrialId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a trial to analyze" />
              </SelectTrigger>
              <SelectContent>
                {trials.map((trial: any) => (
                  <SelectItem key={trial.id} value={trial.id}>
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4" />
                      {trial.name}
                      <Badge variant="secondary" className="ml-2">
                        {trial.status || 'active'}
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedTrialId && (
            <div className="flex-1">
              <label className="block text-sm font-medium mb-2">Select Evaluation (Optional)</label>
              <Select value={selectedEvaluationId || ""} onValueChange={setSelectedEvaluationId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose specific evaluation or use latest" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Use Latest Evaluation</SelectItem>
                  {evaluations.map((evaluation: any) => (
                    <SelectItem key={evaluation.id} value={evaluation.id}>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        {new Date(evaluation.timestamp).toLocaleString()}
                        <Badge variant="outline" className="ml-2">
                          {evaluation.evaluationType || 'standard'}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {selectedTrialId && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Trial Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="font-medium">Total Evaluations:</span>
                  <span className="ml-2">{evaluations.length}</span>
                </div>
                <div>
                  <span className="font-medium">Latest Activity:</span>
                  <span className="ml-2">
                    {evaluations.length > 0 
                      ? new Date(evaluations[0]?.timestamp).toLocaleDateString()
                      : 'No evaluations'
                    }
                  </span>
                </div>
                <div>
                  <span className="font-medium">Data Quality:</span>
                  <Badge variant="default" className="ml-2">
                    {evaluations.length > 0 ? 'Good' : 'No Data'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Main Transparency System */}
      <UnifiedTransparencySystem 
        trialId={selectedTrialId} 
        evaluationId={selectedEvaluationId}
      />
    </div>
  );
}