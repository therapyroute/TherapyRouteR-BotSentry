import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import type { Trial } from "@shared/schema";

export function RecentTrialsSection() {
  const { data: trials = [], isLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials']
  });

  // Get recent completed trials (last 10)
  const recentTrials = trials
    .filter(t => ['completed', 'failed', 'cancelled'].includes(t.status))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10);

  if (isLoading) {
    return (
      <section className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Recent Trials</h2>
        </div>
        <div className="bg-surface rounded-lg border border-gray-200 animate-pulse">
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </section>
    );
  }

  const getStatusBadge = (status: string) => {
    const variants = {
      completed: "bg-green-100 text-green-700",
      failed: "bg-red-100 text-red-700",
      cancelled: "bg-gray-100 text-gray-700"
    };
    return variants[status as keyof typeof variants] || "bg-gray-100 text-gray-700";
  };

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900">Recent Trials</h2>
        <Link href="/trials">
          <Button variant="ghost" className="text-primary hover:text-primary/90">
            View All
          </Button>
        </Link>
      </div>

      <Card>
        <CardContent className="p-0">
          {recentTrials.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500">No completed trials yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Trial
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Completion
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Messages
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Avg Response
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Created
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {recentTrials.map((trial) => (
                    <tr key={trial.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">
                        {trial.name}
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={getStatusBadge(trial.status)}>
                          {trial.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {trial.completionRate ? 
                          `${(trial.completionRate * 100).toFixed(1)}%` : 
                          'N/A'
                        }
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {trial.totalMessages || 0}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {trial.averageResponseTime ? 
                          `${trial.averageResponseTime.toFixed(0)}ms` : 
                          'N/A'
                        }
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {new Date(trial.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
