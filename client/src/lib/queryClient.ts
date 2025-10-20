import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const contentType = res.headers.get("content-type");
    
    // Try to parse JSON error responses (from our validation layer)
    if (contentType?.includes("application/json")) {
      try {
        const errorData = await res.json();
        
        // If validation error with details, create detailed message
        if (errorData.error && errorData.details) {
          const detailMessages = errorData.details.map((d: any) => 
            d.path ? `${d.path.join('.')}: ${d.message}` : d.message
          ).join('; ');
          const error: any = new Error(detailMessages || errorData.error);
          error.details = errorData.details;
          error.statusCode = res.status;
          throw error;
        }
        
        // Generic JSON error
        throw new Error(errorData.error || errorData.message || res.statusText);
      } catch (e) {
        // If JSON parse fails, fall through to text handling
        if (e instanceof Error && e.message !== 'Unexpected end of JSON input') {
          throw e;
        }
      }
    }
    
    // Fallback to text response
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: 1000, // Refresh every 1 second for live data
      refetchOnWindowFocus: true,
      staleTime: 0, // Always consider data stale for immediate updates
      gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes
      retry: 1,
    },
    mutations: {
      retry: false,
    },
  },
});
