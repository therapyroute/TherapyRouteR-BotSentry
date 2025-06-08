import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2, TestTube } from "lucide-react";
import type { Endpoint } from "@shared/schema";

const endpointSchema = z.object({
  name: z.string().min(1, "Name is required"),
  url: z.string().url("Must be a valid URL"),
  apiKey: z.string().optional(),
  description: z.string().optional(),
  type: z.enum(['primary', 'secondary', 'evaluator']),
  isActive: z.boolean().default(true),
  starterMessage: z.string().optional()
});

type EndpointFormData = z.infer<typeof endpointSchema>;

interface EndpointFormProps {
  endpoint?: Endpoint | null;
  onClose: () => void;
}

export function EndpointForm({ endpoint, onClose }: EndpointFormProps) {
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const { toast } = useToast();

  const form = useForm<EndpointFormData>({
    resolver: zodResolver(endpointSchema),
    defaultValues: {
      name: endpoint?.name || "",
      url: endpoint?.url || "",
      apiKey: endpoint?.apiKey || "",
      description: endpoint?.description || "",
      type: (endpoint?.type as "primary" | "secondary" | "evaluator") || "primary",
      isActive: endpoint?.isActive ?? true,
      starterMessage: endpoint?.starterMessage || ""
    }
  });

  const createEndpointMutation = useMutation({
    mutationFn: async (data: EndpointFormData) => {
      const response = await apiRequest('POST', '/api/endpoints', data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/endpoints'] });
      toast({
        title: "Success",
        description: "Endpoint created successfully"
      });
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create endpoint",
        variant: "destructive"
      });
    }
  });

  const updateEndpointMutation = useMutation({
    mutationFn: async (data: EndpointFormData) => {
      const response = await apiRequest('PUT', `/api/endpoints/${endpoint!.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/endpoints'] });
      toast({
        title: "Success",
        description: "Endpoint updated successfully"
      });
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update endpoint",
        variant: "destructive"
      });
    }
  });

  const testConnectionMutation = useMutation({
    mutationFn: async (endpointId: string) => {
      const response = await apiRequest('POST', `/api/endpoints/${endpointId}/test`);
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Connection Test Successful",
        description: `Response time: ${data.responseTime}ms`
      });
    },
    onError: (error) => {
      toast({
        title: "Connection Test Failed",
        description: error instanceof Error ? error.message : "Failed to connect to endpoint",
        variant: "destructive"
      });
    }
  });

  const onSubmit = (data: EndpointFormData) => {
    if (endpoint) {
      updateEndpointMutation.mutate(data);
    } else {
      createEndpointMutation.mutate(data);
    }
  };

  const handleTestConnection = async () => {
    if (!endpoint) {
      // For new endpoints, we can't test until they're created
      toast({
        title: "Save endpoint first",
        description: "Please save the endpoint before testing the connection",
        variant: "destructive"
      });
      return;
    }

    setIsTestingConnection(true);
    try {
      await testConnectionMutation.mutateAsync(endpoint.id);
    } finally {
      setIsTestingConnection(false);
    }
  };

  const isLoading = createEndpointMutation.isPending || updateEndpointMutation.isPending;

  return (
    <div className="flex flex-col h-full">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col h-full">
          <div className="flex-1 overflow-y-auto space-y-4 pr-2 pb-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Customer Support Bot" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>URL</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="https://your-flowise-instance.com/api/v1/prediction/your-chatflow-id" 
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="apiKey"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>API Key (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      type="password" 
                      placeholder="Enter API key if required" 
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <FormControl>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select endpoint type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="primary">Primary (Bot being tested)</SelectItem>
                        <SelectItem value="secondary">Red Team (Adversarial bot)</SelectItem>
                        <SelectItem value="evaluator">Evaluator (Judges responses)</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Brief description of this endpoint's purpose" 
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="starterMessage"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Starter Message (for Red Team bots)</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Initial message to begin conversation (only used for secondary/red team endpoints)" 
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between">
                  <FormLabel>Active</FormLabel>
                  <FormControl>
                    <Switch 
                      checked={field.value} 
                      onCheckedChange={field.onChange} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          
          <div className="flex-shrink-0 flex flex-col space-y-2 pt-4 mt-4 border-t border-gray-200 bg-white">
            {endpoint && (
              <Button
                type="button"
                variant="outline"
                onClick={handleTestConnection}
                disabled={isTestingConnection}
                className="w-full"
              >
                {isTestingConnection ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <TestTube className="w-4 h-4 mr-2" />
                )}
                Test Connection
              </Button>
            )}

            <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="w-full sm:flex-1"
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full sm:flex-1"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                {endpoint ? 'Update' : 'Create'} Endpoint
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
