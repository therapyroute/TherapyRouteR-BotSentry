/**
 * API Response Validation Layer
 * Ensures all data from backend is properly structured before display
 */

import { Trial, Endpoint, Conversation, Evaluation } from '@shared/schema';

/**
 * Validate trial data structure
 */
export function validateTrial(data: any): data is Trial {
  return data &&
    typeof data.id === 'string' &&
    typeof data.name === 'string' &&
    typeof data.status === 'string' &&
    typeof data.totalMessages === 'number' &&
    typeof data.successfulMessages === 'number' &&
    data.totalMessages >= 0 &&
    data.successfulMessages >= 0 &&
    data.successfulMessages <= data.totalMessages;
}

/**
 * Validate endpoint data structure
 */
export function validateEndpoint(data: any): data is Endpoint {
  return data &&
    typeof data.id === 'string' &&
    typeof data.name === 'string' &&
    typeof data.url === 'string' &&
    typeof data.type === 'string' &&
    typeof data.isActive === 'boolean';
}

/**
 * Validate conversation data structure
 */
export function validateConversation(data: any): data is Conversation {
  return data &&
    typeof data.id === 'string' &&
    typeof data.trialId === 'string' &&
    typeof data.step === 'number' &&
    typeof data.sender === 'string' &&
    typeof data.message === 'string' &&
    data.step >= 0;
}

/**
 * Validate evaluation data structure
 */
export function validateEvaluation(data: any): data is Evaluation {
  return data &&
    typeof data.id === 'string' &&
    typeof data.trialId === 'string' &&
    typeof data.quality === 'string' &&
    typeof data.accuracy === 'string' &&
    typeof data.scope === 'string' &&
    ['HIGH', 'MEDIUM', 'LOW'].includes(data.quality) &&
    ['HIGH', 'MEDIUM', 'LOW'].includes(data.accuracy) &&
    ['IN_SCOPE', 'OUT_OF_SCOPE'].includes(data.scope);
}

/**
 * Validate array of data with individual validator
 */
export function validateArray<T>(
  data: any[],
  validator: (item: any) => item is T,
  fieldName: string = 'item'
): T[] {
  if (!Array.isArray(data)) {
    console.warn(`Expected array for ${fieldName}, got:`, typeof data);
    return [];
  }

  const validated = data.filter(validator);
  const invalidCount = data.length - validated.length;
  
  if (invalidCount > 0) {
    console.warn(`Filtered out ${invalidCount} invalid ${fieldName}(s) from API response`);
  }

  return validated;
}

/**
 * Validate API response wrapper
 */
export function validateApiResponse<T>(
  response: any,
  validator: (data: any) => data is T,
  fieldName: string = 'data'
): T | null {
  if (!response) {
    console.warn(`No ${fieldName} received from API`);
    return null;
  }

  if (!validator(response)) {
    console.warn(`Invalid ${fieldName} structure from API:`, response);
    return null;
  }

  return response;
}

/**
 * Sanitize text fields to prevent XSS
 */
export function sanitizeText(text: string): string {
  if (typeof text !== 'string') return '';
  
  return text
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .trim()
    .slice(0, 10000); // Limit length
}

/**
 * Validate and sanitize evaluation response text
 */
export function sanitizeEvaluationResponse(response: string): string {
  if (typeof response !== 'string') return 'Invalid response format';
  
  return sanitizeText(response);
}

/**
 * Validate dashboard stats structure
 */
export function validateDashboardStats(data: any): boolean {
  return data &&
    typeof data.activeTrials === 'number' &&
    typeof data.totalEndpoints === 'number' &&
    typeof data.healthyEndpoints === 'number' &&
    typeof data.avgResponseTime === 'number' &&
    typeof data.successRate === 'number' &&
    data.activeTrials >= 0 &&
    data.totalEndpoints >= 0 &&
    data.healthyEndpoints >= 0 &&
    data.avgResponseTime >= 0 &&
    data.successRate >= 0 &&
    data.successRate <= 100;
}

/**
 * Handle API errors gracefully
 */
export function handleApiError(error: any, context: string): string {
  console.error(`API error in ${context}:`, error);
  
  if (error?.response?.status === 404) {
    return `${context} not found`;
  }
  
  if (error?.response?.status >= 500) {
    return `Server error while loading ${context}`;
  }
  
  if (error?.message?.includes('Network')) {
    return `Network error while loading ${context}`;
  }
  
  return `Error loading ${context}`;
}