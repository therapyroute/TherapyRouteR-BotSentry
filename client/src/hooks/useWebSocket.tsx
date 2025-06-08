import { useEffect, useState, useRef } from "react";
import { queryClient } from "@/lib/queryClient";

interface WebSocketMessage {
  type: string;
  trialId?: string;
  [key: string]: any;
}

export function useWebSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const [pollingFallback, setPollingFallback] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 5;

  const connect = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    try {
      // Use dynamic host detection for development environment
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.hostname;
      const port = window.location.port || '5000';
      const wsUrl = `${protocol}//${host}:${port}/ws`;
      
      console.log('Attempting WebSocket connection to:', wsUrl);
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        console.log('WebSocket connected');
        setIsConnected(true);
        reconnectAttempts.current = 0;
        
        // Clear any pending reconnection attempts
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
      };

      wsRef.current.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          setLastMessage(message);
          
          // Handle different message types
          switch (message.type) {
            case 'trial_started':
            case 'trial_stopped':
            case 'trial_paused':
            case 'trial_resumed':
            case 'trial_completed':
            case 'trial_failed':
            case 'trial_update':
              // Invalidate trials queries to refresh data
              queryClient.invalidateQueries({ queryKey: ['/api/trials'] });
              queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
              queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
              // Invalidate endpoints to show updated test results
              queryClient.invalidateQueries({ queryKey: ['/api/endpoints'] });
              break;
              
            case 'trial_progress':
              // Invalidate specific trial data and active trials list
              if (message.trialId) {
                queryClient.invalidateQueries({ queryKey: ['/api/trials', message.trialId] });
                queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
                queryClient.invalidateQueries({ queryKey: ['/api/trials', message.trialId, 'conversations'] });
              }
              break;
              
            case 'conversation_update':
              // Update conversation data
              if (message.trialId) {
                queryClient.invalidateQueries({ queryKey: ['/api/trials', message.trialId, 'conversations'] });
                queryClient.invalidateQueries({ queryKey: ['/api/trials/active'] });
              }
              break;
              
            case 'evaluation_update':
              // Update evaluation data
              if (message.trialId) {
                queryClient.invalidateQueries({ queryKey: [`/api/trials/${message.trialId}/evaluations`] });
              }
              break;
              
            case 'connected':
              console.log('WebSocket connection confirmed');
              break;
              
            default:
              console.log('Unknown WebSocket message type:', message.type);
          }
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      wsRef.current.onclose = (event) => {
        console.log('WebSocket disconnected', event.code, event.reason);
        setIsConnected(false);
        
        // Only attempt to reconnect if it wasn't a clean close
        if (event.code !== 1000 && reconnectAttempts.current < maxReconnectAttempts) {
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
          console.log(`Attempting to reconnect in ${delay}ms (attempt ${reconnectAttempts.current + 1}/${maxReconnectAttempts})`);
          
          reconnectTimeoutRef.current = setTimeout(() => {
            reconnectAttempts.current++;
            connect();
          }, delay);
        }
      };

      wsRef.current.onerror = (error) => {
        console.error('WebSocket error:', error);
        setIsConnected(false);
      };

    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      setIsConnected(false);
    }
  };

  const disconnect = () => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    if (wsRef.current) {
      wsRef.current.close(1000, 'Component unmounting');
      wsRef.current = null;
    }
    
    setIsConnected(false);
  };

  const sendMessage = (message: WebSocketMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket is not connected. Cannot send message:', message);
    }
  };

  useEffect(() => {
    connect();

    // Cleanup on unmount
    return () => {
      disconnect();
    };
  }, []);

  // Expose connection status and methods
  return {
    isConnected,
    lastMessage,
    sendMessage,
    reconnect: connect,
    disconnect
  };
}
