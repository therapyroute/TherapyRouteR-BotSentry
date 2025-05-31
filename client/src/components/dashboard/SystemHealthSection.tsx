import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Endpoint } from "@shared/schema";

export function SystemHealthSection() {
  const { data: endpoints = [], isLoading } = useQuery<Endpoint[]>({
    queryKey: ['/api/endpoints']
  });

  if (isLoading) {
    return (
      <section className="mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">System Health</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="bg-surface rounded-lg border border-gray-200 p-4 animate-pulse">
              <div className="h-32 bg-gray-200 rounded"></div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  const getEndpointStatusColor = (endpoint: Endpoint) => {
    if (!endpoint.isActive) return "bg-gray-400";
    if (endpoint.lastTested) {
      const timeSinceTest = Date.now() - new Date(endpoint.lastTested).getTime();
      const withinTimeWindow = timeSinceTest < 24 * 60 * 60 * 1000; // 24 hours
      const hasGoodPerformance = !endpoint.averageResponseTime || endpoint.averageResponseTime < 30000; // Under 30 seconds
      
      if (withinTimeWindow && hasGoodPerformance) {
        if (timeSinceTest < 1 * 60 * 60 * 1000) return "bg-green-500"; // < 1 hour - excellent
        if (timeSinceTest < 6 * 60 * 60 * 1000) return "bg-yellow-500"; // < 6 hours - good  
        return "bg-blue-500"; // < 24 hours - acceptable
      }
    }
    return "bg-red-500";
  };

  const getTimeSinceTest = (lastTested: Date | null) => {
    if (!lastTested) return "Never";
    const diff = Date.now() - new Date(lastTested).getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return "Just now";
  };

  // Calculate health metrics
  const activeEndpoints = endpoints.filter(e => e.isActive);
  const healthyEndpoints = activeEndpoints.filter(e => {
    if (!e.lastTested) return false;
    const timeSinceTest = Date.now() - new Date(e.lastTested).getTime();
    // Healthy if tested within 24 hours and has reasonable response time
    const withinTimeWindow = timeSinceTest < 24 * 60 * 60 * 1000; // 24 hours
    const hasGoodPerformance = !e.averageResponseTime || e.averageResponseTime < 30000; // Under 30 seconds
    return withinTimeWindow && hasGoodPerformance;
  });

  const avgResponseTime = activeEndpoints.reduce((sum, e) => 
    sum + (e.averageResponseTime || 0), 0) / Math.max(activeEndpoints.length, 1);

  const healthScore = activeEndpoints.length > 0 ? 
    (healthyEndpoints.length / activeEndpoints.length) * 100 : 0;

  return (
    <section className="mb-8">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">System Health</h2>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Endpoint Status */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Endpoint Status</CardTitle>
          </CardHeader>
          <CardContent>
            {endpoints.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No endpoints configured</p>
            ) : (
              <div className="space-y-3">
                {endpoints.map((endpoint) => (
                  <div key={endpoint.id} className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`w-3 h-3 rounded-full ${getEndpointStatusColor(endpoint)}`} />
                      <div>
                        <span className="text-sm text-gray-900">{endpoint.name}</span>
                        <div className="flex items-center space-x-2">
                          <Badge variant="outline" className="text-xs">
                            {endpoint.type}
                          </Badge>
                          {!endpoint.isActive && (
                            <Badge variant="secondary" className="text-xs">
                              Inactive
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-gray-600">
                        {endpoint.averageResponseTime ? 
                          `${endpoint.averageResponseTime}ms` : 
                          'No data'
                        }
                      </div>
                      <div className="text-xs text-gray-500">
                        {getTimeSinceTest(endpoint.lastTested)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Performance Trends */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Performance Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-gray-600">System Health</span>
                  <span className="text-gray-900 font-medium">{healthScore.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className={`h-2 rounded-full ${
                      healthScore >= 80 ? 'bg-green-500' :
                      healthScore >= 60 ? 'bg-yellow-500' :
                      'bg-red-500'
                    }`}
                    style={{ width: `${healthScore}%` }}
                  />
                </div>
              </div>
              
              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-gray-600">Avg Response Time</span>
                  <span className="text-gray-900 font-medium">
                    {avgResponseTime.toFixed(0)}ms
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className={`h-2 rounded-full ${
                      avgResponseTime <= 1000 ? 'bg-green-500' :
                      avgResponseTime <= 2000 ? 'bg-yellow-500' :
                      'bg-red-500'
                    }`}
                    style={{ width: `${Math.min(100, (3000 - avgResponseTime) / 3000 * 100)}%` }}
                  />
                </div>
              </div>
              
              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-gray-600">Active Endpoints</span>
                  <span className="text-gray-900 font-medium">
                    {activeEndpoints.length}/{endpoints.length}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-primary h-2 rounded-full"
                    style={{ 
                      width: `${endpoints.length > 0 ? (activeEndpoints.length / endpoints.length) * 100 : 0}%` 
                    }}
                  />
                </div>
              </div>

              <div className="pt-2 border-t">
                <div className="text-xs text-gray-600 space-y-1">
                  <div>Healthy: {healthyEndpoints.length} endpoints</div>
                  <div>Total: {endpoints.length} configured</div>
                  <div>Active: {activeEndpoints.length} running</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
