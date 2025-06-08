/**
 * Shared utility functions for safe data processing
 */

/**
 * Safely parse JSON string with fallback value
 * @param jsonString - The JSON string to parse
 * @param fallback - The fallback value if parsing fails
 * @returns Parsed JSON or fallback value
 */
export function safeJsonParse<T>(jsonString: string, fallback: T): T {
  try {
    return JSON.parse(jsonString);
  } catch (error) {
    console.error('JSON parse error:', error, 'Input:', jsonString);
    return fallback;
  }
}

/**
 * Validate that a value is a valid JSON structure
 * @param value - The value to validate
 * @returns True if valid JSON structure
 */
export function isValidJsonStructure(value: any): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') {
    try {
      JSON.parse(value);
      return true;
    } catch {
      return false;
    }
  }
  return typeof value === 'object';
}

/**
 * Safely stringify JSON with error handling
 * @param value - The value to stringify
 * @param fallback - Fallback string if stringify fails
 * @returns JSON string or fallback
 */
export function safeJsonStringify(value: any, fallback: string = '{}'): string {
  try {
    return JSON.stringify(value);
  } catch (error) {
    console.error('JSON stringify error:', error, 'Input:', value);
    return fallback;
  }
}