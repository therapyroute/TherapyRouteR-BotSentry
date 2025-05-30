import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Activity, Server, Clock, CheckCircle, TrendingUp, TrendingDown } from "lucide-react";

interface DashboardStats {
  activeTrials: number;
  totalEndpoints: number;
  healthyEndpoints: number;
  avgResponseTime: number;
  successRate: number;
}

export function DashboardOverview() {
  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ['/api/dashboard/stats'],
    refetchInterval: 30000 // Refresh every 30 seconds
  });

  if (isLoading) {
    return (
      <section className="mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-surface rounded-lg shadow-sm p-4 border border-gray-200 animate-pulse">
              <div className="h-16 bg-gray-200 rounded"></div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  const metrics = [
    {
      title: "Active Trials",
      value: stats?.activeTrials || 0,
      icon: Activity,
      color: "bg-blue-50 text-primary",
      change: "+2",
      changeText: "from yesterday",
      changePositive: true
    },
    {
      title: "Endpoints",
      value: stats?.totalEndpoints || 0,
      icon: Server,
      color: "bg-green-50 text-green-600",
      change: `${stats?.healthyEndpoints || 0} healthy`,
      changeText: `• ${(stats?.totalEndpoints || 0) - (stats?.healthyEndpoints || 0)} testing`,
      changePositive: true
    },
    {
      title: "Avg Response",
      value: `${stats?.avgResponseTime || 0}ms`,
      icon: Clock,
      color: "bg-yellow-50 text-yellow-600",
      change: "-300ms",
      changeText: "improvement",
      changePositive: true
    },
    {
      title: "Success Rate",
      value: `${stats?.successRate || 0}%`,
      icon: CheckCircle,
      color: "bg-green-50 text-green-600",
      change: "+1.2%",
      changeText: "this week",
      changePositive: true
    }
  ];

  return (
    <section className="mb-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric, index) => (
          <Card key={index} className="border border-gray-200 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{metric.title}</p>
                  <p className="text-2xl font-bold text-gray-900">{metric.value}</p>
                </div>
                <div className={`p-3 rounded-full ${metric.color}`}>
                  <metric.icon className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2 flex items-center text-sm">
                <div className="flex items-center">
                  {metric.changePositive ? (
                    <TrendingUp className="w-3 h-3 text-green-600 mr-1" />
                  ) : (
                    <TrendingDown className="w-3 h-3 text-red-600 mr-1" />
                  )}
                  <span className={metric.changePositive ? "text-green-600" : "text-red-600"}>
                    {metric.change}
                  </span>
                </div>
                <span className="text-gray-600 ml-1">{metric.changeText}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
