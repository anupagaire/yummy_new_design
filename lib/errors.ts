// lib/errors.ts

export function getErrorMessage(err: any): string {
  if (!err) return 'Something went wrong. Please try again.';
  if (typeof err === 'string') return err;
  if (err.detail) return err.detail;
  if (err.message) return err.message;
  if (err.error) return err.error;
  
  // Handle errors object with nested fields
  if (err.errors) {
    // If errors is an object with field names
    if (typeof err.errors === 'object' && err.errors !== null) {
      // Loop through all fields in errors object
      for (const [field, value] of Object.entries(err.errors)) {
        // If value is a string (like "branches": "Your plan allows...")
        if (typeof value === 'string') {
          return value;
        }
        // If value is an array
        if (Array.isArray(value)) {
          const firstItem = value[0];
          if (typeof firstItem === 'string') return firstItem;
          // Nested: { branches: ["message"] } 
          if (typeof firstItem === 'object' && firstItem !== null) {
            const nestedValue = Object.values(firstItem)[0];
            if (typeof nestedValue === 'string') return nestedValue;
            if (Array.isArray(nestedValue) && nestedValue.length > 0) {
              return nestedValue[0];
            }
          }
        }
        // If value is an object with nested errors
       if (typeof value === 'object' && value !== null) {
  const nestedKey = Object.keys(value)[0];
  if (nestedKey) {
    const nestedValue = (value as Record<string, unknown>)[nestedKey];
            if (typeof nestedValue === 'string') return nestedValue;
            if (Array.isArray(nestedValue) && nestedValue.length > 0) {
              return nestedValue[0];
            }
          }
        }
      }
      
      // If no field found, try to get all error messages
      const allErrors = Object.values(err.errors)
        .flat()
        .filter(Boolean)
        .join('. ');
      if (allErrors) return allErrors;
    }
    // If errors is an array
    if (Array.isArray(err.errors)) {
      return err.errors.join('. ');
    }
  }
  
  // Handle non_field_errors
  if (err.non_field_errors) {
    return Array.isArray(err.non_field_errors) 
      ? err.non_field_errors.join('. ') 
      : err.non_field_errors;
  }
  
  // Field errors (flat structure)
  for (const [key, value] of Object.entries(err)) {
    if (['detail', 'message', 'error', 'errors', 'non_field_errors'].includes(key)) continue;
    if (Array.isArray(value)) {
      // Check if any value is an object with nested errors
      const nestedError = value.find(v => typeof v === 'object' && v !== null);
      if (nestedError) {
        const nestedMsg = getErrorMessage(nestedError);
        if (nestedMsg) return nestedMsg;
      }
      return `${key}: ${value.join(', ')}`;
    }
    if (typeof value === 'string') return value;  // Return just the string, not "${key}: ${value}"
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