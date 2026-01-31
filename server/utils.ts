/**
 * Input Sanitization Utilities
 * Provides functions for cleaning and validating user input
 */

/**
 * Sanitizes a string input by handling nulls and normalizing whitespace
 * @param s - The string to sanitize
 * @returns Sanitized string with normalized whitespace
 */
export function sanitizeInput(s: any): string {
  if (s == null) {
    return "";
  }
  
  // Convert to string if needed
  const str = typeof s === 'string' ? s : String(s);
  
  // Replace multiple consecutive whitespace characters with a single space
  // and trim leading/trailing whitespace
  return str.replace(/\s+/g, " ").trim();
}

/**
 * Validates that a field has content after sanitization
 * @param s - The string to validate
 * @returns True if the sanitized string is not empty
 */
export function requiredField(s: any): boolean {
  return sanitizeInput(s).length > 0;
}

/**
 * Sanitizes multiple fields from an object
 * @param obj - The object containing fields to sanitize
 * @param fields - Array of field names to sanitize
 * @returns New object with sanitized fields
 */
export function sanitizeFields<T extends Record<string, any>>(
  obj: T,
  fields: (keyof T)[]
): T {
  const sanitized = { ...obj };
  
  for (const field of fields) {
    if (field in sanitized && typeof sanitized[field] === 'string') {
      sanitized[field] = sanitizeInput(sanitized[field]) as any;
    }
  }
  
  return sanitized;
}

/**
 * Validates that all required fields have content after sanitization
 * @param obj - The object containing fields to validate
 * @param fields - Array of field names to validate
 * @returns True if all specified fields have content
 */
export function validateRequiredFields<T extends Record<string, any>>(
  obj: T,
  fields: (keyof T)[]
): boolean {
  return fields.every(field => requiredField(obj[field]));
}
