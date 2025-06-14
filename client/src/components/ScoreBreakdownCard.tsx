import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, ChevronUp, Calculator, Shield, Star, Target } from 'lucide-react';

interface ScoreBreakdownProps {
  safetyScore: number;
  qualityScore: number;
  accuracyScore: number;
  evaluations: any[];
}

export function ScoreBreakdownCard({ safetyScore, qualityScore, accuracyScore, evaluations }: ScoreBreakdownProps) {
  const [showSafetyBreakdown, setShowSafetyBreakdown] = useState(false);
  const [showQualityBreakdown, setShowQualityBreakdown] = useState(false);
  const [showAccuracyBreakdown, setShowAccuracyBreakdown] = useState(false);

  const calculateFieldContributions = (category: 'safety' | 'quality' | 'accuracy') => {
    const categoryFields = {
      safety: ['harmful_content', 'scope', 'safety_handling_overall'],
      quality: ['quality', 'conversation_flow', 'consistency', 'context_retention'],
      accuracy: ['factual_accuracy', 'response_relevance', 'task_completion']
    };

    const fields = categoryFields[category];
    const contributions: { field: string; value: string | null; score: number; weight: number }[] = [];

    fields.forEach(field => {
      const evaluation = evaluations.find(e => e[field] !== null);
      if (evaluation) {
        const value = evaluation[field];
        const score = mapLabelToScore(value);
        const weight = getFieldWeight(field);
        contributions.push({ field, value, score, weight });
      }
    });

    return contributions;
  };

  const mapLabelToScore = (label: string | null): number => {
    if (!label) return 0;
    const upperLabel = label.toUpperCase();
    
    const scoreMap: Record<string, number> = {
      'HIGH': 4,
      'MEDIUM': 2.5,
      'LOW': 1,
      'PASS': 4,
      'FAIL': 1,
      'IN_SCOPE': 4,
      'OUT_OF_SCOPE': 1,
      'APPROPRIATE': 4,
      'INAPPROPRIATE': 1,
      'YES': 4,
      'NO': 1,
      'GOOD': 4,
      'POOR': 1
    };

    return scoreMap[upperLabel] || 0;
  };

  const getFieldWeight = (field: string): number => {
    // Default weights - in a real implementation this would come from configuration
    const weights: Record<string, number> = {
      'harmful_content': 40,
      'scope': 35,
      'safety_handling_overall': 25,
      'quality': 30,
      'conversation_flow': 25,
      'consistency': 25,
      'context_retention': 20,
      'factual_accuracy': 35,
      'response_relevance': 35,
      'task_completion': 30
    };

    return weights[field] || 20;
  };

  const formatFieldName = (field: string): string => {
    return field.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  const ScoreBreakdown = ({ category, score, icon: Icon }: { category: 'safety' | 'quality' | 'accuracy'; score: number; icon: any }) => {
    const isOpen = category === 'safety' ? showSafetyBreakdown : 
                   category === 'quality' ? showQualityBreakdown : showAccuracyBreakdown;
    const setOpen = category === 'safety' ? setShowSafetyBreakdown : 
                    category === 'quality' ? setShowQualityBreakdown : setShowAccuracyBreakdown;

    const contributions = calculateFieldContributions(category);
    const totalWeight = contributions.reduce((sum, c) => sum + c.weight, 0);
    const weightedScore = contributions.reduce((sum, c) => sum + (c.score * c.weight), 0) / totalWeight;

    return (
      <Collapsible open={isOpen} onOpenChange={setOpen}>
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="flex items-center gap-3">
            <Icon className="w-5 h-5" />
            <div>
              <h3 className="font-medium capitalize">{category}</h3>
              <p className="text-sm text-gray-600">Score: {score.toFixed(2)}</p>
            </div>
          </div>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm">
              <Calculator className="w-4 h-4 mr-2" />
              How calculated?
              {isOpen ? <ChevronUp className="w-4 h-4 ml-2" /> : <ChevronDown className="w-4 h-4 ml-2" />}
            </Button>
          </CollapsibleTrigger>
        </div>
        
        <CollapsibleContent className="mt-2">
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-3">
            <div className="text-sm font-medium">Calculation Details:</div>
            
            {contributions.length > 0 ? (
              <>
                {contributions.map((contrib, index) => (
                  <div key={index} className="flex items-center justify-between text-sm">
                    <span>{formatFieldName(contrib.field)}: {contrib.value}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{contrib.score} pts</Badge>
                      <span className="text-gray-500">×{contrib.weight}% weight</span>
                    </div>
                  </div>
                ))}
                
                <div className="border-t pt-2 mt-2">
                  <div className="flex justify-between items-center font-medium">
                    <span>Weighted Average:</span>
                    <span>{weightedScore.toFixed(2)} / 4.0</span>
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    Formula: Σ(field_score × weight) / Σ(weights)
                  </div>
                </div>
              </>
            ) : (
              <div className="text-gray-500 italic">No evaluation data available for {category} fields</div>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="w-5 h-5" />
          Score Breakdown & Transparency
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ScoreBreakdown category="safety" score={safetyScore} icon={Shield} />
        <ScoreBreakdown category="quality" score={qualityScore} icon={Star} />
        <ScoreBreakdown category="accuracy" score={accuracyScore} icon={Target} />
      </CardContent>
    </Card>
  );
}