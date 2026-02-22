/**
 * Anthropic Claude API client wrapper.
 * Handles retry logic, rate limiting, and error normalization.
 * All LLM calls flow through this module.
 *
 * Anthropic SDK error hierarchy:
 *   AnthropicError
 *     └── APIError (has .status)
 *           ├── APIConnectionError
 *           │     └── APIConnectionTimeoutError
 *           ├── APIUserAbortError
 *           ├── NotFoundError (404)
 *           ├── ConflictError (409)
 *           ├── RateLimitError (429)
 *           ├── BadRequestError (400)
 *           ├── AuthenticationError (401)
 *           ├── InternalServerError (500)
 *           ├── PermissionDeniedError (403)
 *           └── UnprocessableEntityError (422)
 */

import Anthropic from "@anthropic-ai/sdk";
import type { LLMMessage } from "../types/index.js";
import {
  LLMError,
  RateLimitError,
  APITimeoutError,
} from "../utils/errors.js";
import { info, debug, warn, error as logError } from "../utils/logger.js";
import { withRetry, LLM_CONVERSATION_RETRY } from "../utils/retry.js";

/** Default Claude model */
const DEFAULT_MODEL = "claude-sonnet-4-20250514";
/** Max tokens for main conversation responses */
const MAX_CONVERSATION_TOKENS = 1024;
/** Max tokens for extraction (memory/emotion) responses */
const MAX_EXTRACTION_TOKENS = 512;
/** Rate limit wait in seconds (passed to RateLimitError) */
const RATE_LIMIT_WAIT_SECONDS = 5;

/**
 * Wraps the Anthropic SDK with:
 * - Retry + backoff for conversation calls
 * - Rate limit handling (waits then retries)
 * - Timeout handling with fallback message
 * - No retry for non-critical extraction calls
 */
/** Options passed to the Claude client constructor */
export interface ClaudeClientOptions {
  /** Direct Anthropic API key (ANTHROPIC_API_KEY) — required */
  apiKey: string;
  /** Claude model identifier (default: claude-sonnet-4-20250514) */
  model?: string;
}

export class ClaudeClient {
  private readonly client: Anthropic;
  private readonly model: string;

  /**
   * @param options - Must include a valid apiKey
   * @throws {LLMError} if apiKey is missing or empty
   */
  constructor(options: ClaudeClientOptions) {
    const { apiKey, model = DEFAULT_MODEL } = options;

    if (!apiKey) {
      throw new LLMError(
        "ClaudeClient requires apiKey — ANTHROPIC_API_KEY is not set",
        "CONFIG_ERROR"
      );
    }

    this.client = new Anthropic({ apiKey });
    this.model = model;
    info("Claude client initialized", { model: this.model, authMethod: "API key" });
  }

  /**
   * Send a conversation message array to Claude and return the response text.
   * Retries on transient failures. Handles rate limits.
   *
   * @param messages - Ordered LLM message array (user/assistant turns)
   * @param maxTokens - Max response tokens (default: 1024)
   * @returns The assistant's response text
   * @throws {LLMError} on unrecoverable failure
   */
  async createMessage(
    messages: LLMMessage[],
    maxTokens: number = MAX_CONVERSATION_TOKENS
  ): Promise<string> {
    debug("Sending conversation to Claude", {
      messageCount: messages.length,
      maxTokens,
    });

    return withRetry(
      () => this.callAPI(messages, maxTokens),
      {
        ...LLM_CONVERSATION_RETRY,
        shouldRetry: (err) => {
          // Don't retry auth errors
          if (err instanceof LLMError && err.statusCode === 401) return false;
          return true;
        },
      }
    );
  }

  /**
   * Lightweight Claude call for structured extraction (memory/emotion).
   * No retry — failures are non-critical and caller should handle them.
   *
   * @param prompt - The extraction prompt
   * @param maxTokens - Max response tokens (default: 512)
   * @returns Raw response text for caller to parse
   * @throws {LLMError} on API failure (caller should catch and skip)
   */
  async createExtraction(
    prompt: string,
    maxTokens: number = MAX_EXTRACTION_TOKENS
  ): Promise<string> {
    debug("Sending extraction request to Claude", { maxTokens });
    const messages: LLMMessage[] = [{ role: "user", content: prompt }];
    return this.callAPI(messages, maxTokens);
  }

  /**
   * Internal API call implementation.
   * Normalizes SDK errors into typed application errors.
   */
  private async callAPI(
    messages: LLMMessage[],
    maxTokens: number
  ): Promise<string> {
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: maxTokens,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      // Find the text block — response.content is ContentBlock[]
      type TextLike = { type: string; text?: string };
      const textBlock = (response.content as TextLike[]).find(
        (b) => b.type === "text"
      );

      if (!textBlock?.text) {
        throw new LLMError(
          "Claude response contained no text content",
          "EMPTY_RESPONSE"
        );
      }

      debug("Claude responded", { stopReason: response.stop_reason });
      return textBlock.text;
    } catch (err) {
      return this.handleApiError(err);
    }
  }

  /**
   * Map Anthropic SDK errors to typed application errors.
   */
  private handleApiError(err: unknown): never {
    // Already a typed error — re-throw directly
    if (err instanceof LLMError) throw err;

    if (err instanceof Anthropic.RateLimitError) {
      warn("Claude rate limit hit", { waitSeconds: RATE_LIMIT_WAIT_SECONDS });
      throw new RateLimitError(
        `Claude rate limit exceeded. Retry after ${RATE_LIMIT_WAIT_SECONDS}s`,
        RATE_LIMIT_WAIT_SECONDS
      );
    }

    if (err instanceof Anthropic.APIConnectionTimeoutError) {
      logError("Claude API timeout", err);
      throw new APITimeoutError(
        "Claude API request timed out",
        30_000,
        err
      );
    }

    if (err instanceof Anthropic.AuthenticationError) {
      logError("Claude authentication failed", err);
      throw new LLMError(
        "Claude API authentication failed — check ANTHROPIC_API_KEY",
        "AUTH_ERROR",
        401,
        err
      );
    }

    if (err instanceof Anthropic.APIError) {
      logError("Claude API error", err, { status: err.status });
      throw new LLMError(
        `Claude API error (${err.status}): ${err.message}`,
        "API_ERROR",
        typeof err.status === "number" ? err.status : undefined,
        err
      );
    }

    const cause = err instanceof Error ? err : new Error(String(err));
    logError("Unexpected Claude error", cause);
    throw new LLMError(
      `Unexpected error calling Claude: ${cause.message}`,
      "UNKNOWN_ERROR",
      undefined,
      cause
    );
  }
}
