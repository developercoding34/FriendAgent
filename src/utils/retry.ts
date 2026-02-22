/**
 * Generic retry-with-exponential-backoff utility.
 * Wraps any async operation with configurable retry behavior.
 */

import { warn, debug } from "./logger.js";

/** Configuration for retry behavior */
export interface RetryOptions {
  /** Maximum number of attempts (including the first) */
  maxAttempts: number;
  /** Initial delay in milliseconds before first retry */
  initialDelayMs: number;
  /** Multiplier applied to delay after each failure (exponential backoff) */
  backoffMultiplier: number;
  /** Optional predicate — if returns false, stops retrying immediately */
  shouldRetry?: (error: Error) => boolean;
  /** Label for logging (identifies the operation) */
  operationName?: string;
}

const DEFAULT_OPTIONS: Omit<RetryOptions, "maxAttempts"> = {
  initialDelayMs: 1000,
  backoffMultiplier: 2,
};

/**
 * Sleep for the specified number of milliseconds.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Execute an async operation with retry and exponential backoff.
 *
 * @param operation - The async function to execute
 * @param options - Retry configuration
 * @returns The resolved value of `operation` on success
 * @throws The last encountered error if all attempts fail
 *
 * @example
 * const result = await withRetry(
 *   () => anthropicClient.createMessage(messages, 1024),
 *   { maxAttempts: 3, initialDelayMs: 1000, backoffMultiplier: 2 }
 * );
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions
): Promise<T> {
  const { maxAttempts, initialDelayMs, backoffMultiplier, shouldRetry, operationName } = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const label = operationName ?? "operation";
  let lastError: Error = new Error("Unknown error");
  let delayMs = initialDelayMs;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      debug(`[retry] Attempt ${attempt}/${maxAttempts} for "${label}"`);
      return await operation();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));

      // Stop retrying if predicate says so
      if (shouldRetry && !shouldRetry(lastError)) {
        debug(`[retry] Aborting retry for "${label}" — shouldRetry returned false`);
        throw lastError;
      }

      if (attempt < maxAttempts) {
        warn(`[retry] "${label}" failed (attempt ${attempt}/${maxAttempts}): ${lastError.message}. Retrying in ${delayMs}ms...`);
        await sleep(delayMs);
        delayMs *= backoffMultiplier;
      }
    }
  }

  warn(`[retry] "${label}" exhausted all ${maxAttempts} attempts`);
  throw lastError;
}

/** Pre-configured retry options for AgentDB initial connection */
export const DB_CONNECT_RETRY: RetryOptions = {
  maxAttempts: 3,
  initialDelayMs: 1000,
  backoffMultiplier: 2,
  operationName: "AgentDB connection",
};

/** Pre-configured retry options for Claude conversation API calls */
export const LLM_CONVERSATION_RETRY: RetryOptions = {
  maxAttempts: 3,
  initialDelayMs: 1000,
  backoffMultiplier: 2,
  operationName: "Claude conversation",
};
