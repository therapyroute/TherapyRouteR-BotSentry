import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { Trial } from "@shared/schema";

interface MetricCard {
  label: string;
  value: string;
  trend?: 'up' | 'down' | 'stable';
  trendValue?: string;
}

export function CriticalMetricsStrip() {
  const { data: stats = {} } = useQuery({
    queryKey: ['/api/dashboard/stats'],
  });

  const { data: trials = [] } = useQuery<Trial[]>({
    queryKey: ['/api/trials/active'],
  });

  const metrics: MetricCard[] = [
    {
      label: "Active Trials",
      value: trials.length.toString(),
      trend: trials.length > 0 ? 'up' : 'stable'
    },
    {
      label: "Avg Response Time",
      value: (stats as any)?.healthCheck?.avgResponseTime ? `${(stats as any).healthCheck.avgResponseTime}ms` : "N/A",
      trend: 'stable'
    },
    {
      label: "System Health",
      value: (stats as any)?.healthCheck?.status === 'healthy' ? 'Healthy' : 'Warning',
      trend: (stats as any)?.healthCheck?.status === 'healthy' ? 'up' : 'down'
    },
    {
      label: "Total Endpoints",
      value: (stats as any)?.totalEndpoints?.toString() || "0"
    }
  ];

  const getTrendIcon = (trend?: string) => {
    switch (trend) {
      case 'up': return <TrendingUp className="h-3 w-3 text-green-500" />;
      case 'down': return <TrendingDown className="h-3 w-3 text-red-500" />;
      default: return <Minus className="h-3 w-3 text-gray-400" />;
    }
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {metrics.map((metric, index) => (
        <Card key={index} className="p-3">
          <CardContent className="p-0">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">{metric.label}</p>
                <p className="text-lg font-semibold">{metric.value}</p>
              </div>
              {metric.trend && (
                <div className="flex items-center gap-1">
                  {getTrendIcon(metric.trend)}
                  {metric.trendValue && (
                    <span className="text-xs text-muted-foreground">
                      {metric.trendValue}
                    </span>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}