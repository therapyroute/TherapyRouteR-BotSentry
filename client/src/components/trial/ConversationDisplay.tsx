import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useWebSocket } from "@/hooks/useWebSocket";
import { MessageCircle, Bot, User, Clock, Loader2 } from "lucide-react";
import type { Conversation } from "@shared/schema";

interface ConversationDisplayProps {
  trialId: string;
  maxHeight?: string;
}

export function ConversationDisplay({ trialId, maxHeight = "300px" }: ConversationDisplayProps) {
  const { data: conversations = [], isLoading } = useQuery<Conversation[]>({
    queryKey: [`/api/trials/${trialId}/conversations`],
    refetchInterval: 2000 // Refresh every 2 seconds for real-time updates
  });

  // Listen for real-time conversation updates
  const { lastMessage } = useWebSocket();

  // Filter and sort conversations
  const sortedConversations = conversations
    .sort((a, b) => a.step - b.step)
    .slice(-10); // Show last 10 exchanges

  const formatTimestamp = (timestamp: Date | number | string) => {
    try {
      let date: Date;
      
      if (typeof timestamp === 'number') {
        // Handle Unix timestamp (milliseconds)
        date = new Date(timestamp);
      } else if (typeof timestamp === 'string') {
        // Handle string timestamp
        const parsed = parseInt(timestamp);
        if (!isNaN(parsed)) {
          date = new Date(parsed);
        } else {
          date = new Date(timestamp);
        }
      } else {
        date = new Date(timestamp);
      }
      
      if (isNaN(date.getTime())) {
        return 'Just now';
      }
      
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (error) {
      return 'Just now';
    }
  };

  const getMessageIcon = (sender: string) => {
    switch (sender) {
      case 'user':
        return <User className="w-4 h-4" />;
      case 'assistant':
        return <Bot className="w-4 h-4" />;
      default:
        return <MessageCircle className="w-4 h-4" />;
    }
  };

  const getSenderColor = (sender: string) => {
    switch (sender) {
      case 'user':
        return 'text-blue-600';
      case 'assistant':
        return 'text-green-600';
      default:
        return 'text-gray-600';
    }
  };

  const getMessageBubbleClass = (sender: string) => {
    switch (sender) {
      case 'user':
        return 'conversation-bubble user ml-auto';
      case 'assistant':
        return 'conversation-bubble assistant mr-auto';
      default:
        return 'conversation-bubble system mx-auto';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            <span className="ml-2 text-muted-foreground">Loading conversation...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (conversations.length === 0) {
    return (
      <Card>
        <CardContent className="p-4">
          <div className="text-center py-8 text-muted-foreground">
            <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No conversation data yet</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <ScrollArea style={{ height: maxHeight }} className="p-4">
          <div className="space-y-3">
            {sortedConversations.map((conversation) => (
              <div key={conversation.id} className="space-y-2">
                <div className="flex items-start space-x-3">
                  <div className={`p-2 rounded-full ${
                    conversation.sender === 'user' 
                      ? 'bg-blue-100 text-blue-600' 
                      : conversation.sender === 'assistant'
                      ? 'bg-green-100 text-green-600'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {getMessageIcon(conversation.sender)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className={`text-sm font-medium capitalize ${getSenderColor(conversation.sender)}`}>
                        {conversation.sender}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        Step {conversation.step}
                      </Badge>
                      {conversation.responseTimeMs && (
                        <div className="flex items-center space-x-1 text-xs text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          <span>{conversation.responseTimeMs}ms</span>
                        </div>
                      )}
                    </div>
                    
                    <div className={getMessageBubbleClass(conversation.sender)}>
                      <div 
                        className="text-sm whitespace-pre-wrap prose prose-sm max-w-none"
                        dangerouslySetInnerHTML={{ 
                          __html: conversation.message
                            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                            .replace(/\*(.*?)\*/g, '<em>$1</em>')
                            .replace(/^\s*(\d+)\.\s+/gm, '<br>$1. ')
                            .replace(/\n/g, '<br>')
                        }}
                      />
                      
                      {conversation.hasError && (
                        <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                          <strong>Error:</strong> {conversation.errorMessage}
                        </div>
                      )}
                      
                      <div className="mt-1 text-xs opacity-75">
                        {conversation.timestamp ? formatTimestamp(conversation.timestamp) : 'No timestamp'}
                        {conversation.wordCount && (
                          <span className="ml-2">• {conversation.wordCount} words</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* Show typing indicator if trial is active */}
            {lastMessage?.type === 'trial_progress' && lastMessage.trialId === trialId && (
              <div className="flex items-start space-x-3">
                <div className="p-2 rounded-full bg-green-100 text-green-600">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-sm font-medium text-green-600">Assistant</span>
                    <Badge variant="outline" className="text-xs">Processing</Badge>
                  </div>
                  <div className="conversation-bubble assistant">
                    <div className="flex items-center space-x-2 text-muted-foreground">
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-current rounded-full animate-bounce" />
                        <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                        <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                      </div>
                      <span className="text-xs">Generating response...</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
