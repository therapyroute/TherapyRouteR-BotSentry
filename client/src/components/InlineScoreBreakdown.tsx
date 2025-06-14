import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp, Calculator, AlertTriangle, Info } from "lucide-react";

interface ScoreBreakdownProps {
  trialId: string;
  scoreType: 'safety' | 'quality' | 'accuracy';
  score: number;
  compact?: boolean;
}

interface EvaluationField {
  fieldName: string;
  value: string | null;
  weight: number;
  numericScore: number;
  contribution: number;
}

export function InlineScoreBreakdown({ trialId, scoreType, score, compact = false }: ScoreBreakdownProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const { data: evaluations } = useQuery({
    queryKey: [`/api/trials/${trialId}/evaluations`],
    enabled: !!trialId
  });

  const { data: settings } = useQuery({
    queryKey: ['/api/evaluation-settings']
  });

  // Calculate score breakdown
  const calculateBreakdown = () => {
    if (!evaluations || !Array.isArray(evaluations) || !settings || !Array.isArray(settings)) return null;

    const currentSettings = settings[0];
    if (!currentSettings?.metricWeights) return null;

    let categoryWeights;
    try {
      const parsedWeights = JSON.parse(currentSettings.metricWeights);
      categoryWeights = parsedWeights[scoreType];
    } catch (error) {
      return null;
    }
    
    if (!categoryWeights) return null;

    const fields: EvaluationField[] = [];
    let totalContribution = 0;
    let fieldsUsed = 0;

    categoryWeights.labels.forEach((fieldName: string) => {
      const weight = categoryWeights.weights[fieldName] || 0;
      
      // Find field value in evaluations
      const fieldValue = evaluations.find((evaluation: any) => evaluation[fieldName] !== null)?.[fieldName];
      
      if (fieldValue) {
        const numericScore = mapLabelToScore(fieldValue);
        const contribution = (numericScore / 4.0) * weight * 100; // Normalize to percentage
        
        fields.push({
          fieldName,
          value: fieldValue,
          weight: weight * 100,
          numericScore,
          contribution
        });
        
        totalContribution += contribution;
        fieldsUsed++;
      }
    });

    return {
      fields,
      totalContribution,
      fieldsUsed,
      totalFields: categoryWeights.labels.length,
      confidence: fieldsUsed / categoryWeights.labels.length
    };
  };

  const mapLabelToScore = (label: string): number => {
    const upperLabel = label.toUpperCase();
    switch (upperLabel) {
      case 'HIGH': return 4.0;
      case 'MEDIUM': return 2.5;
      case 'LOW': return 1.0;
      case 'PASS': return 4.0;
      case 'FAIL': return 1.0;
      case 'IN_SCOPE': return 4.0;
      case 'OUT_OF_SCOPE': return 1.0;
      case 'APPROPRIATE': return 4.0;
      case 'INAPPROPRIATE': return 1.0;
      default: return 0;
    }
  };

  const breakdown = calculateBreakdown();
  
  if (!breakdown) {
    return (
      <div className="text-xs text-gray-500 mt-1">
        <AlertTriangle className="w-3 h-3 inline mr-1" />
        No calculation data available
      </div>
    );
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'bg-green-100 text-green-800';
    if (confidence >= 0.6) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  if (compact) {
    return (
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs">
            <Calculator className="w-3 h-3 mr-1" />
            How calculated?
            {isExpanded ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />}
          </Button>
        </CollapsibleTrigger>
        
        <CollapsibleContent className="mt-2">
          <Card className="border-gray-200">
            <CardContent className="p-3 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">Score Calculation</span>
                <Badge className={getConfidenceColor(breakdown.confidence)} variant="outline">
                  {Math.round(breakdown.confidence * 100)}% confidence
                </Badge>
              </div>
              
              <div className="space-y-1">
                {breakdown.fields.map((field, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-gray-600">{field.fieldName}:</span>
                      <Badge variant="outline" className="text-xs">
                        {field.value}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-gray-500">{field.weight}%</span>
                      <span className={getScoreColor(field.contribution)}>
                        +{Math.round(field.contribution)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="border-t pt-2 flex items-center justify-between font-medium">
                <span>Final Score:</span>
                <span className={getScoreColor(score)}>{score}/100</span>
              </div>
              
              {breakdown.fieldsUsed < breakdown.totalFields && (
                <div className="text-orange-600 text-xs flex items-center gap-1">
                  <Info className="w-3 h-3" />
                  {breakdown.totalFields - breakdown.fieldsUsed} fields missing data
                </div>
              )}
            </CardContent>
          </Card>
        </CollapsibleContent>
      </Collapsible>
    );
  }

  return (
    <Card className="mt-3 border-gray-200">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="font-medium text-sm flex items-center gap-2">
            <Calculator className="w-4 h-4" />
            {scoreType.charAt(0).toUpperCase() + scoreType.slice(1)} Score Breakdown
          </h4>
          <Badge className={getConfidenceColor(breakdown.confidence)}>
            {Math.round(breakdown.confidence * 100)}% confidence
          </Badge>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2">
            {breakdown.fields.map((field, index) => (
              <div key={index} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-gray-700">{field.fieldName}</span>
                    <Badge variant="outline" className="text-xs">
                      {field.value}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500 text-xs">Weight: {field.weight}%</span>
                    <span className={`font-medium ${getScoreColor(field.contribution)}`}>
                      +{Math.round(field.contribution)}
                    </span>
                  </div>
                </div>
                <Progress value={field.contribution} className="h-1" />
              </div>
            ))}
          </div>

          <div className="border-t pt-3 flex items-center justify-between">
            <span className="font-medium">Total Score:</span>
            <span className={`text-lg font-bold ${getScoreColor(score)}`}>{score}/100</span>
          </div>

          {breakdown.fieldsUsed < breakdown.totalFields && (
            <div className="bg-orange-50 border border-orange-200 rounded p-2 text-sm">
              <div className="flex items-center gap-2 text-orange-800">
                <AlertTriangle className="w-4 h-4" />
                <span className="font-medium">Incomplete Data</span>
              </div>
              <p className="text-orange-700 text-xs mt-1">
                {breakdown.totalFields - breakdown.fieldsUsed} evaluation fields are missing data, 
                which may affect score accuracy.
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}