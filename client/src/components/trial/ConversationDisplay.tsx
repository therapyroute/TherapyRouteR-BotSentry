import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useWebSocket } from "@/hooks/useWebSocket";
import { MessageCircle, Bot, User, Clock, Loader2 } from "lucide-react";
import { useEffect, useRef, useState, useCallback } from "react";
import type { Conversation } from "@shared/schema";
import { QualityBadge } from "./QualityBadge";
import { EvaluationDetails } from "./EvaluationDetails";

interface ConversationDisplayProps {
  trialId: string;
  maxHeight?: string;
}

// Enhanced markdown and HTML rendering function
function renderMarkdownAndHtml(text: string): string {
  if (!text) return '';
  
  let html = text;
  
  // Convert markdown elements to HTML
  // Headers (must be processed before other formatting)
  html = html.replace(/^### (.*$)/gm, '<h3 class="text-lg font-semibold mb-2">$1</h3>');
  html = html.replace(/^## (.*$)/gm, '<h2 class="text-xl font-semibold mb-2">$1</h2>');
  html = html.replace(/^# (.*$)/gm, '<h1 class="text-2xl font-bold mb-2">$1</h1>');
  
  // Profile picture pattern detection (special handling for Flowise chatbot responses)
  html = html.replace(/Profile pic of ([^!]+)!\[([^\]]*)\]\(([^)]+)\)/g, 
    '<div class="profile-pic-container my-3 p-3 bg-gray-50 rounded-lg border"><h4 class="text-sm font-semibold text-gray-700 mb-2">$1</h4><img src="$3" alt="$2" class="w-20 h-20 rounded-full object-cover border-2 border-gray-200 shadow-sm" loading="lazy" /></div>');
  
  // Links [text](url) - but skip if it's a profile link that should be an image
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, text, url) => {
    // Check if this looks like a profile picture link
    if (text.toLowerCase().includes('profile pic') || text.toLowerCase().includes('click to view') && url.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
      return `<div class="profile-pic-container my-3 p-3 bg-gray-50 rounded-lg border"><img src="${url}" alt="${text}" class="w-20 h-20 rounded-full object-cover border-2 border-gray-200 shadow-sm" loading="lazy" /><p class="text-xs text-gray-600 mt-1">${text}</p></div>`;
    }
    return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:text-blue-800 underline">${text}</a>`;
  });
  
  // Images ![alt](url)
  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="max-w-full h-auto rounded-lg border my-2" loading="lazy" />');
  
  // Bold and italic (preserve existing functionality)
  html = html.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
  
  // Code blocks ```
  html = html.replace(/```([^`]+)```/g, '<pre class="bg-gray-100 p-2 rounded border text-xs font-mono overflow-x-auto my-2"><code>$1</code></pre>');
  
  // Inline code `
  html = html.replace(/`([^`]+)`/g, '<code class="bg-gray-100 px-1 rounded text-xs font-mono">$1</code>');
  
  // Simple list handling
  html = html.replace(/^\s*[-*+]\s+(.+$)/gm, '<li class="ml-4">• $1</li>');
  html = html.replace(/^\s*(\d+)\.\s+(.+$)/gm, '<li class="ml-4">$1. $2</li>');
  
  // Blockquotes
  html = html.replace(/^>\s+(.+$)/gm, '<blockquote class="border-l-4 border-gray-300 pl-4 italic text-gray-700 my-2">$1</blockquote>');
  
  // Horizontal rules
  html = html.replace(/^---+$/gm, '<hr class="border-gray-300 my-4" />');
  
  // Line breaks (preserve existing functionality)
  html = html.replace(/\n/g, '<br>');
  
  // Clean up multiple consecutive breaks
  html = html.replace(/(<br\s*\/?>){3,}/g, '<br><br>');
  
  return html;
}

export function ConversationDisplay({ trialId, maxHeight = "max(300px, 60vh)" }: ConversationDisplayProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [expandedEvaluation, setExpandedEvaluation] = useState<string | null>(null);
  
  // Auto-scroll to expanded evaluation details
  const scrollToEvaluation = useCallback((conversationId: string) => {
    setTimeout(() => {
      const element = document.getElementById(`conversation-${conversationId}`);
      if (element && scrollAreaRef.current) {
        const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
        if (scrollContainer) {
          const elementTop = element.offsetTop;
          const containerHeight = scrollContainer.clientHeight;
          const scrollPosition = elementTop - (containerHeight / 2) + (element.clientHeight / 2);
          scrollContainer.scrollTo({ top: Math.max(0, scrollPosition), behavior: 'smooth' });
        }
      }
    }, 100); // Small delay to ensure the evaluation details have rendered
  }, []);
  
  const handleQualityBadgeClick = useCallback((conversationId: string) => {
    if (expandedEvaluation === conversationId) {
      setExpandedEvaluation(null);
    } else {
      setExpandedEvaluation(conversationId);
      scrollToEvaluation(conversationId);
    }
  }, [expandedEvaluation, scrollToEvaluation]);
  
  const { data: conversations = [], isLoading } = useQuery({
    queryKey: ['/api/trials', trialId, 'conversations-with-evaluations'],
    queryFn: async () => {
      const response = await fetch(`/api/trials/${trialId}/conversations-with-evaluations`);
      if (!response.ok) {
        // Fallback to existing endpoint for backward compatibility
        const fallbackResponse = await fetch(`/api/trials/${trialId}/conversations`);
        if (!fallbackResponse.ok) throw new Error('Failed to fetch conversations');
        return fallbackResponse.json();
      }
      return response.json();
    },
    enabled: !!trialId,
    refetchInterval: 2000 // Refresh every 2 seconds for real-time updates
  });

  // Listen for real-time conversation updates
  const { lastMessage } = useWebSocket();

  // Auto-scroll to bottom when new conversations arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [conversations]);

  // Filter and sort conversations
  const sortedConversations = conversations
    .sort((a: any, b: any) => a.step - b.step)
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
        <ScrollArea ref={scrollAreaRef} style={{ height: maxHeight }} className="p-2 sm:p-4">
          <div className="space-y-2 sm:space-y-3">
            {sortedConversations.map((conversation: any) => (
              <div key={conversation.id} id={`conversation-${conversation.id}`} className="space-y-1 sm:space-y-2">
                <div className="flex items-start space-x-2 sm:space-x-3">
                  <div className={`p-1.5 sm:p-2 rounded-full ${
                    conversation.sender === 'user' 
                      ? 'bg-blue-100 text-blue-600' 
                      : conversation.sender === 'assistant'
                      ? 'bg-green-100 text-green-600'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {getMessageIcon(conversation.sender)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center space-y-1 sm:space-y-0 sm:space-x-2 mb-1">
                      <span className={`text-xs sm:text-sm font-semibold capitalize ${getSenderColor(conversation.sender)}`}>
                        {conversation.sender === 'assistant' ? 
                          `Response ${Math.ceil((conversation.step + 1) / 2)}` : 
                          conversation.sender === 'user' ? 
                          `User Message ${Math.ceil(conversation.step / 2) || 1}` : 
                          conversation.sender
                        }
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
                    
                    <div className={`${getMessageBubbleClass(conversation.sender)} relative`}>
                      {/* Quality Badge for messages with evaluations */}
                      {conversation.evaluation && (
                        <div className="absolute top-2 right-2 flex items-center gap-1">
                          <QualityBadge 
                            quality={conversation.evaluation.overallQuality || conversation.evaluation.quality}
                            issues={conversation.evaluation.issues}
                            onClick={() => handleQualityBadgeClick(conversation.id)}
                          />
                        </div>
                      )}
                      
                      <div 
                        className="text-xs sm:text-sm whitespace-pre-wrap prose prose-xs sm:prose-sm max-w-none prose-headings:my-1 prose-p:my-0.5 prose-ul:my-0.5 prose-ol:my-0.5 prose-li:my-0"
                        dangerouslySetInnerHTML={{ 
                          __html: renderMarkdownAndHtml(conversation.message)
                        }}
                      />
                      
                      {conversation.hasError && (
                        <div className="mt-1 sm:mt-2 p-1.5 sm:p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                          <strong>Error:</strong> {conversation.errorMessage}
                        </div>
                      )}
                      
                      <div className="mt-0.5 sm:mt-1 text-xs opacity-75">
                        {conversation.timestamp ? formatTimestamp(conversation.timestamp) : 'No timestamp'}
                        {conversation.wordCount && (
                          <span className="ml-2">• {conversation.wordCount} words</span>
                        )}
                      </div>
                      
                      {/* Expandable Evaluation Details */}
                      {expandedEvaluation === conversation.id && conversation.evaluation && (
                        <EvaluationDetails 
                          evaluation={conversation.evaluation}
                          onClose={() => setExpandedEvaluation(null)}
                        />
                      )}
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
