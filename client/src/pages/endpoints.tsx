import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { EndpointForm } from "@/components/endpoint/EndpointForm";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Plus, Server, CheckCircle, XCircle, Clock } from "lucide-react";
import type { Endpoint } from "@shared/schema";

export default function Endpoints() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEndpoint, setEditingEndpoint] = useState<Endpoint | null>(null);
  const { toast } = useToast();

  const { data: endpoints = [], isLoading } = useQuery<Endpoint[]>({
    queryKey: ['/api/endpoints']
  });

  const testEndpointMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('POST', `/api/endpoints/${id}/test`);
      return response.json();
    },
    onSuccess: (data, endpointId) => {
      queryClient.invalidateQueries({ queryKey: ['/api/endpoints'] });
      const endpoint = endpoints.find(e => e.id === endpointId);
      toast({
        title: "Test successful",
        description: data.responseTime 
          ? `${endpoint?.name || 'Endpoint'} responded in ${data.responseTime}ms`
          : `${endpoint?.name || 'Endpoint'} responded successfully`
      });
    },
    onError: (error, endpointId) => {
      const endpoint = endpoints.find(e => e.id === endpointId);
      toast({
        title: "Test failed",
        description: `${endpoint?.name || 'Endpoint'} is not responding properly`,
        variant: "destructive"
      });
    }
  });

  const deleteEndpointMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/endpoints/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/endpoints'] });
    }
  });

  const getStatusColor = (endpoint: Endpoint) => {
    if (!endpoint.isActive) return "bg-gray-100 text-gray-600";
    if (endpoint.lastTested) {
      const timeSinceTest = Date.now() - new Date(endpoint.lastTested).getTime();
      if (timeSinceTest < 5 * 60 * 1000) return "bg-green-100 text-green-700"; // < 5 min
      if (timeSinceTest < 30 * 60 * 1000) return "bg-yellow-100 text-yellow-700"; // < 30 min
    }
    return "bg-red-100 text-red-700";
  };

  const getStatusIcon = (endpoint: Endpoint) => {
    if (!endpoint.isActive) return <XCircle className="w-4 h-4" />;
    if (endpoint.lastTested) {
      const timeSinceTest = Date.now() - new Date(endpoint.lastTested).getTime();
      if (timeSinceTest < 5 * 60 * 1000) return <CheckCircle className="w-4 h-4" />;
      if (timeSinceTest < 30 * 60 * 1000) return <Clock className="w-4 h-4" />;
    }
    return <XCircle className="w-4 h-4" />;
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="animate-pulse space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-gray-200 rounded-lg"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 sm:mb-6 space-y-2 sm:space-y-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Endpoints</h1>
          <p className="text-sm sm:text-base text-gray-600">Manage your Flowise endpoints</p>
        </div>
        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90 w-full sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              Add Endpoint
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl w-[95vw] h-[50vh] max-h-[350px] flex flex-col overflow-hidden">
            <DialogHeader className="flex-shrink-0 pb-2">
              <DialogTitle>
                {editingEndpoint ? 'Edit Endpoint' : 'Add New Endpoint'}
              </DialogTitle>
              <DialogDescription>
                {editingEndpoint ? 'Update the configuration for this AI endpoint' : 'Configure a new AI endpoint for testing'}
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 min-h-0 overflow-hidden">
              <EndpointForm 
                endpoint={editingEndpoint}
                onClose={() => {
                  setIsFormOpen(false);
                  setEditingEndpoint(null);
                }}
              />
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {endpoints.map((endpoint) => (
          <Card key={endpoint.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between space-y-3 sm:space-y-0">
                <div className="flex items-center space-x-2 sm:space-x-3">
                  <div className="p-1.5 sm:p-2 bg-blue-50 rounded-full">
                    <Server className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-base sm:text-lg truncate">{endpoint.name}</CardTitle>
                    {endpoint.description && (
                      <div className="max-w-xs sm:max-w-sm">
                        <p className="text-xs sm:text-sm text-gray-600 max-h-12 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100 break-words">
                          {endpoint.description}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center space-x-1 sm:space-x-2">
                  <Badge variant="outline" className={`${getStatusColor(endpoint)} text-xs`}>
                    {getStatusIcon(endpoint)}
                    <span className="ml-1 hidden sm:inline">
                      {endpoint.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </Badge>
                  <Badge variant="secondary" className="text-xs">
                    {endpoint.type}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 sm:space-y-3">
                {/* Hide URL on mobile to prevent overflow */}
                <div className="hidden sm:flex sm:items-center sm:justify-between gap-1 text-sm">
                  <span className="text-gray-600 font-medium">URL:</span>
                  <span className="font-mono text-gray-900 truncate text-xs">
                    {endpoint.url}
                  </span>
                </div>
                
                {endpoint.averageResponseTime && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Avg Response:</span>
                    <span className="font-medium text-gray-900">
                      {endpoint.averageResponseTime}ms
                    </span>
                  </div>
                )}
                
                {endpoint.lastTested && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Last Tested:</span>
                    <span className="text-gray-900">
                      {new Date(endpoint.lastTested).toLocaleString()}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 pt-2">
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => testEndpointMutation.mutate(endpoint.id)}
                    disabled={testEndpointMutation.isPending}
                    className="text-xs"
                  >
                    {testEndpointMutation.isPending ? 'Testing...' : 'Test'}
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => {
                      setEditingEndpoint(endpoint);
                      setIsFormOpen(true);
                    }}
                    className="text-xs"
                  >
                    Edit
                  </Button>
                  <Button 
                    size="sm" 
                    variant="destructive"
                    onClick={() => deleteEndpointMutation.mutate(endpoint.id)}
                    disabled={deleteEndpointMutation.isPending}
                    className="text-xs"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {endpoints.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Server className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No endpoints configured</h3>
              <p className="text-gray-600 mb-4">
                Add your first Flowise endpoint to start testing
              </p>
              <Button onClick={() => setIsFormOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Endpoint
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
