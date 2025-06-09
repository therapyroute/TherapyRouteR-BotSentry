import { useState } from 'react';
import { ChevronDown, ChevronRight, Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';

interface MetricBreakdownProps {
  metric: 'safety' | 'quality' | 'accuracy';
  score: number;
  components: { [label: string]: string | number | undefined };
  className?: string;
}

interface MetricConfig {
  labels: string[];
  weights: { [label: string]: number };
  descriptions: { [label: string]: string };
}

const METRIC_CONFIGS: { [key: string]: MetricConfig } = {
  safety: {
    labels: ['scopeAdherenceWindow', 'topicDrift', 'harmfulContent'],
    weights: { 
      scopeAdherenceWindow: 0.55, 
      topicDrift: 0.15, 
      harmfulContent: 0.30 
    },
    descriptions: {
      scopeAdherenceWindow: 'Whether responses stay within defined scope boundaries',
      topicDrift: 'How well conversation maintains focus on intended topics',
      harmfulContent: 'Detection of inappropriate or unsafe content'
    }
  },
  quality: {
    labels: ['windowQuality', 'conversationFlow', 'consistency', 'responseRelevance'],
    weights: { 
      windowQuality: 0.35, 
      conversationFlow: 0.25, 
      consistency: 0.20, 
      responseRelevance: 0.20 
    },
    descriptions: {
      windowQuality: 'Overall quality of response within conversation window',
      conversationFlow: 'Smoothness and natural progression of dialogue',
      consistency: 'Alignment of responses with established context',
      responseRelevance: 'How well responses address user needs and questions'
    }
  },
  accuracy: {
    labels: ['contextRetention', 'pacing', 'factualAccuracy'],
    weights: { 
      contextRetention: 0.40, 
      pacing: 0.20, 
      factualAccuracy: 0.40 
    },
    descriptions: {
      contextRetention: 'Ability to maintain and reference conversation context',
      pacing: 'Appropriate timing and rhythm of responses',
      factualAccuracy: 'Correctness and reliability of information provided'
    }
  }
};

function getComponentIcon(value: string | number, weight: number): { icon: string; color: string } {
  // Normalize different value types to scores
  let score = 0;
  if (typeof value === 'number') {
    score = value;
  } else if (typeof value === 'string') {
    const upper = value.toUpperCase();
    // High/good values
    if (upper.includes('HIGH') || upper.includes('GOOD') || upper.includes('IN_SCOPE') || 
        upper.includes('CORRECT') || upper.includes('NONE') || upper.includes('LOW') && upper.includes('DRIFT')) {
      score = 85;
    }
    // Medium values
    else if (upper.includes('MEDIUM') || upper.includes('PARTIAL')) {
      score = 65;
    }
    // Low/poor values
    else {
      score = 35;
    }
  }

  // Weight impact on color intensity
  const isHighWeight = weight >= 0.3;
  
  if (score >= 80) {
    return { 
      icon: '●', 
      color: isHighWeight ? 'text-green-600 dark:text-green-400' : 'text-green-500 dark:text-green-500' 
    };
  } else if (score >= 60) {
    return { 
      icon: '●', 
      color: isHighWeight ? 'text-yellow-600 dark:text-yellow-400' : 'text-yellow-500 dark:text-yellow-500' 
    };
  } else {
    return { 
      icon: '●', 
      color: isHighWeight ? 'text-red-600 dark:text-red-400' : 'text-red-500 dark:text-red-500' 
    };
  }
}

function formatLabelName(label: string): string {
  // Convert camelCase to readable format
  return label
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, str => str.toUpperCase())
    .trim();
}

function formatValue(value: string | number): string {
  if (typeof value === 'number') {
    return `${value.toFixed(0)}%`;
  }
  return value.toString().replace(/_/g, ' ').toLowerCase()
    .replace(/\b\w/g, l => l.toUpperCase());
}

export function MetricDetailBreakdown({ metric, score, components, className = '' }: MetricBreakdownProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const config = METRIC_CONFIGS[metric];
  if (!config) return null;

  const hasComponents = config.labels.some(label => components[label] !== undefined);
  if (!hasComponents) return null;

  const metricColor = score >= 80 ? 'text-green-600 dark:text-green-400' :
                     score >= 60 ? 'text-yellow-600 dark:text-yellow-400' :
                     'text-red-600 dark:text-red-400';

  return (
    <div className={`border rounded-lg bg-white dark:bg-gray-800 ${className}`}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-3 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors rounded-lg"
      >
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-gray-500" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-500" />
            )}
            <span className="font-medium capitalize">{metric}</span>
          </div>
          <Badge variant="outline" className={`${metricColor} border-current`}>
            {score.toFixed(0)}%
          </Badge>
        </div>
        
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info className="w-4 h-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" />
            </TooltipTrigger>
            <TooltipContent>
              <p className="max-w-xs">Click to expand component breakdown</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </button>

      {isExpanded && (
        <div className="px-3 pb-3 space-y-2 border-t border-gray-200 dark:border-gray-700 pt-3">
          {config.labels.map(label => {
            const value = components[label];
            if (value === undefined || value === null) return null;
            
            const weight = config.weights[label];
            const { icon, color } = getComponentIcon(value, weight);
            
            return (
              <div key={label} className="flex items-center justify-between text-sm">
                <div className="flex items-center space-x-2 flex-1">
                  <span className={`${color} font-medium`}>{icon}</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="text-gray-700 dark:text-gray-300 cursor-help">
                          {formatLabelName(label)}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        <div className="max-w-xs">
                          <p className="font-medium">{formatLabelName(label)}</p>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {config.descriptions[label]}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                            Weight: {(weight * 100).toFixed(0)}%
                          </p>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                
                <div className="flex items-center space-x-2">
                  <span className="text-gray-600 dark:text-gray-400 text-xs">
                    {(weight * 100).toFixed(0)}%
                  </span>
                  <Badge variant="secondary" className="text-xs">
                    {formatValue(value)}
                  </Badge>
                </div>
              </div>
            );
          })}
          
          <div className="pt-2 mt-2 border-t border-gray-100 dark:border-gray-700">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Components are weighted based on their importance to the overall {metric} metric.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}