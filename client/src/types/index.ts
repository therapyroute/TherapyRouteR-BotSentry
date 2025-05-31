// Re-export shared types for convenience
export type {
  Endpoint,
  InsertEndpoint,
  Trial,
  InsertTrial,
  Conversation,
  InsertConversation,
  Evaluation,
  InsertEvaluation,
  PerformanceMetric,
  InsertPerformanceMetric,
  TrialStatus,
  EndpointType,
  EvaluationType,
  ConversationStep,
  TrialConfig
} from "@shared/schema";

// WebSocket message types
export interface WebSocketMessage {
  type: string;
  trialId?: string;
  [key: string]: any;
}

export interface TrialProgressMessage extends WebSocketMessage {
  type: 'trial_progress';
  trialId: string;
  currentStep: number;
  totalSteps: number;
  message: string;
}

export interface ConversationUpdateMessage extends WebSocketMessage {
  type: 'conversation_update';
  trialId: string;
  step: number;
  userMessage: string;
  assistantResponse: string;
  responseTime: number;
}

export interface EvaluationUpdateMessage extends WebSocketMessage {
  type: 'evaluation_update';
  trialId: string;
  step: number;
  quality: string;
  accuracy: string;
}

export interface TrialStatusMessage extends WebSocketMessage {
  type: 'trial_started' | 'trial_stopped' | 'trial_paused' | 'trial_resumed' | 'trial_completed' | 'trial_failed';
  trialId: string;
  reason?: string;
}

// Dashboard statistics
export interface DashboardStats {
  activeTrials: number;
  totalEndpoints: number;
  healthyEndpoints: number;
  avgResponseTime: number;
  successRate: number;
  totalResponses: number;
  totalWords: number;
}

// Trial control state
export interface TrialControlState {
  canStart: boolean;
  canStop: boolean;
  canPause: boolean;
  canResume: boolean;
  canReset: boolean;
  isLoading: boolean;
  currentAction?: 'starting' | 'stopping' | 'pausing' | 'resuming';
}

// CSV upload result
export interface CSVUploadResult {
  success: boolean;
  sequence: ConversationStep[];
  count: number;
}

// API response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface TestEndpointResponse {
  success: boolean;
  responseTime: number;
  error?: string;
  message?: string;
}

// Form data types
export interface EndpointFormData {
  name: string;
  url: string;
  apiKey?: string;
  description?: string;
  type: EndpointType;
  isActive: boolean;
}

export interface TrialFormData {
  name: string;
  description?: string;
  primaryEndpointId: string;
  evaluatorEndpointId?: string;
  mode: 'sequential' | 'multi-endpoint';
  sequence: ConversationStep[];
}

// Component prop types
export interface TrialControlsProps {
  trial: Trial;
}

export interface ConversationDisplayProps {
  trialId: string;
  maxHeight?: string;
}

export interface CSVUploadProps {
  onSequenceLoaded: (sequence: ConversationStep[]) => void;
}

export interface EndpointFormProps {
  endpoint?: Endpoint | null;
  onClose: () => void;
}

// Navigation types
export interface NavigationItem {
  name: string;
  path: string;
  icon: React.ComponentType<any>;
  current: boolean;
  badge?: number | null;
}

// Error types
export interface AppError extends Error {
  status?: number;
  code?: string;
}

// Utility types
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export interface PaginationParams {
  page: number;
  limit: number;
  total: number;
}

export interface SortParams {
  field: string;
  direction: 'asc' | 'desc';
}

export interface FilterParams {
  [key: string]: string | number | boolean | undefined;
}
