// lib/errors.ts

/**
 * Extract clean error message from any error response
 * Converts JSON errors to plain English text
 */
export function getErrorMessage(err: any): string {
  if (!err) return 'Something went wrong. Please try again.';
  if (typeof err === 'string') return err;
  if (err.detail) return err.detail;
  if (err.message) return err.message;
  if (err.error) return err.error;
  if (err.errors) {
    const errorMessages = Object.values(err.errors).flat();
    if (errorMessages.length > 0) return errorMessages.join(', ');
  }
  if (err.non_field_errors) {
    return Array.isArray(err.non_field_errors) 
      ? err.non_field_errors.join('. ') 
      : err.non_field_errors;
  }
  // Field errors
  for (const [key, value] of Object.entries(err)) {
    if (['detail', 'message', 'error', 'errors', 'non_field_errors'].includes(key)) continue;
    if (Array.isArray(value)) return `${key}: ${value.join(', ')}`;
    if (typeof value === 'string') return `${key}: ${value}`;
    if (typeof value === 'object' && value !== null) {
      const nested = getErrorMessage(value);
      if (nested) return nested;
    }
  }
  return 'Something went wrong. Please try again.';
}

/**
 * Format error for display with proper message
 */
export function formatError(error: unknown): string {
  if (error instanceof Error) {
    return getErrorMessage(error.message);
  }
  if (typeof error === 'string') {
    return getErrorMessage(error);
  }
  return getErrorMessage(error);
}