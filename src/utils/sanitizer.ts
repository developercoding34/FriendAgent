/**
 * Sensitive data detection and filtering.
 * Prevents persisting PII or secrets in memories.
 */

/** Patterns that indicate sensitive content not suitable for memory persistence */
const SENSITIVE_PATTERNS: readonly RegExp[] = [
  // Credit card numbers (basic pattern)
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  // Social security numbers (US format)
  /\b\d{3}-\d{2}-\d{4}\b/,
  // Passwords or API keys (common keywords)
  /\b(password|passwd|secret|api[_-]?key|token|credential)\s*[:=]\s*\S+/i,
  // Email addresses (intentional — avoid storing without consent)
  /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/,
  // Phone numbers (various formats)
  /\b(\+?\d{1,3}[\s.-])?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/,
  // IBAN-like numbers
  /\b[A-Z]{2}\d{2}[A-Z0-9]{4}\d{7}([A-Z0-9]?){0,16}\b/,
];

/**
 * Check whether the given text contains sensitive data patterns.
 * Returns true if any pattern matches — content should NOT be persisted.
 *
 * @param text - The text to scan
 * @returns true if sensitive data detected, false if safe to persist
 */
export function containsSensitiveData(text: string): boolean {
  return SENSITIVE_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Redact sensitive patterns in text for safe logging.
 * Replaces matched segments with [REDACTED].
 * Does NOT modify the original — returns a new string.
 *
 * @param text - The text to sanitize for logging
 * @returns A new string with sensitive segments replaced
 */
export function redactForLogging(text: string): string {
  let result = text;
  for (const pattern of SENSITIVE_PATTERNS) {
    // Use global flag variant for replace-all behavior
    const globalPattern = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
    result = result.replace(globalPattern, "[REDACTED]");
  }
  return result;
}

/**
 * Truncate a string to maxLength for safe display in logs.
 * Appends "..." if truncated.
 */
export function truncateForLog(text: string, maxLength = 100): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}
