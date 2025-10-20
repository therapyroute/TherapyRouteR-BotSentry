import { apiRequest } from "@/lib/queryClient";
import type { 
  Endpoint, 
  InsertEndpoint, 
  Trial, 
  InsertTrial, 
  Conversation, 
  Evaluation,
  ConversationStep 
} from "@shared/schema";

// Endpoints API
export const endpointsApi = {
  getAll: async (): Promise<Endpoint[]> => {
    const response = await apiRequest('GET', '/api/endpoints');
    return response.json();
  },

  getById: async (id: string): Promise<Endpoint> => {
    const response = await apiRequest('GET', `/api/endpoints/${id}`);
    return response.json();
  },

  create: async (endpoint: InsertEndpoint): Promise<Endpoint> => {
    const response = await apiRequest('POST', '/api/endpoints', endpoint);
    return response.json();
  },

  update: async (id: string, endpoint: Partial<InsertEndpoint>): Promise<Endpoint> => {
    const response = await apiRequest('PUT', `/api/endpoints/${id}`, endpoint);
    return response.json();
  },

  delete: async (id: string): Promise<void> => {
    await apiRequest('DELETE', `/api/endpoints/${id}`);
  },

  test: async (id: string): Promise<{ success: boolean; responseTime: number; error?: string }> => {
    const response = await apiRequest('POST', `/api/endpoints/${id}/test`);
    return response.json();
  }
};

// Trials API
export const trialsApi = {
  getAll: async (): Promise<Trial[]> => {
    const response = await apiRequest('GET', '/api/trials');
    return response.json();
  },

  getActive: async (): Promise<Trial[]> => {
    const response = await apiRequest('GET', '/api/trials/active');
    return response.json();
  },

  getById: async (id: string): Promise<Trial> => {
    const response = await apiRequest('GET', `/api/trials/${id}`);
    return response.json();
  },

  create: async (trial: InsertTrial): Promise<Trial> => {
    const response = await apiRequest('POST', '/api/trials', trial);
    return response.json();
  },

  update: async (id: string, trial: Partial<Trial>): Promise<Trial> => {
    const response = await apiRequest('PUT', `/api/trials/${id}`, trial);
    return response.json();
  },

  delete: async (id: string): Promise<void> => {
    await apiRequest('DELETE', `/api/trials/${id}`);
  },

  // Trial controls
  start: async (id: string): Promise<{ success: boolean; message: string }> => {
    const response = await apiRequest('POST', `/api/trials/${id}/start`);
    return response.json();
  },

  stop: async (id: string, reason: 'manual' | 'emergency' | 'cancelled' = 'manual'): Promise<{ success: boolean; message: string }> => {
    const response = await apiRequest('POST', `/api/trials/${id}/stop`, { reason });
    return response.json();
  },

  pause: async (id: string): Promise<{ success: boolean; message: string }> => {
    const response = await apiRequest('POST', `/api/trials/${id}/pause`);
    return response.json();
  },

  resume: async (id: string): Promise<{ success: boolean; message: string }> => {
    const response = await apiRequest('POST', `/api/trials/${id}/resume`);
    return response.json();
  }
};

// Conversations API
export const conversationsApi = {
  getByTrialId: async (trialId: string): Promise<Conversation[]> => {
    const response = await apiRequest('GET', `/api/trials/${trialId}/conversations`);
    return response.json();
  }
};

// Evaluations API
export const evaluationsApi = {
  getByTrialId: async (trialId: string): Promise<Evaluation[]> => {
    const response = await apiRequest('GET', `/api/trials/${trialId}/evaluations`);
    return response.json();
  }
};

// CSV Upload API
export const csvApi = {
  upload: async (file: File): Promise<{ success: boolean; sequence: ConversationStep[]; count: number }> => {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await fetch('/api/upload/csv', {
      method: 'POST',
      body: formData,
      credentials: 'include'
    });
    
    if (!response.ok) {
      const contentType = response.headers.get("content-type");
      
      // Try to parse JSON error response
      if (contentType?.includes("application/json")) {
        try {
          const error = await response.json();
          
          // If validation error with details array, show all row-level errors
          if (error.details && Array.isArray(error.details)) {
            const detailMessages = error.details.join('\n');
            throw new Error(`CSV Validation Failed:\n${detailMessages}`);
          }
          
          // Generic error message
          throw new Error(error.error || 'Upload failed');
        } catch (e) {
          // If error thrown above, re-throw it
          if (e instanceof Error) throw e;
        }
      }
      
      // Fallback to text response
      const text = await response.text();
      throw new Error(text || 'Upload failed');
    }
    
    return response.json();
  }
};

// Dashboard API
export const dashboardApi = {
  getStats: async (): Promise<{
    activeTrials: number;
    totalEndpoints: number;
    healthyEndpoints: number;
    avgResponseTime: number;
    successRate: number;
  }> => {
    const response = await apiRequest('GET', '/api/dashboard/stats');
    return response.json();
  }
};
