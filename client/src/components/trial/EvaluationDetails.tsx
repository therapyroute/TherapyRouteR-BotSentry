import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface EvaluationDetailsProps {
  evaluation: {
    overallQuality?: string;
    quality?: string;
    issues?: string;
    rawResponse?: string;
    timestamp: string;
  };
  onClose: () => void;
}

export function EvaluationDetails({ evaluation, onClose }: EvaluationDetailsProps) {
  // Use overallQuality for end-of-trial evaluations, quality for per-comment evaluations
  const qualityValue = evaluation.overallQuality || evaluation.quality;
  
  const getQualityStyle = (quality?: string) => {
    switch (quality) {
      case 'HIGH': return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
      case 'MEDIUM': return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";
      case 'LOW': return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
      default: return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200";
    }
  };

  return (
    <Card className="mt-2 border-l-4 border-l-blue-500">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Evaluation Results</CardTitle>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {qualityValue && (
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Quality:</span>
            <Badge className={cn("text-xs font-medium", getQualityStyle(qualityValue))}>
              {qualityValue}
            </Badge>
          </div>
        )}
        
        {evaluation.issues && evaluation.issues.trim() && (
          <div>
            <span className="text-sm font-medium text-orange-600">Issues:</span>
            <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">{evaluation.issues}</p>
          </div>
        )}
        
        {evaluation.rawResponse && (
          <div>
            <span className="text-sm font-medium">Evaluator Response:</span>
            <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 max-h-24 overflow-y-auto">
              {evaluation.rawResponse}
            </p>
          </div>
        )}
        
        <div className="text-xs text-gray-400">
          Evaluated: {new Date(evaluation.timestamp).toLocaleString()}
        </div>
      </CardContent>
    </Card>
  );
}