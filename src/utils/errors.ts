/**
 * Custom error class hierarchy for the Friend Agent.
 * All application errors extend AppError for consistent handling.
 *
 * Hierarchy:
 *   AppError
 *     ├── ConfigError
 *     ├── ValidationError
 *     ├── SessionError
 *     ├── DatabaseError
 *     │     ├── ConnectionError
 *     │     ├── QueryError
 *     │     └── SchemaError
 *     └── LLMError
 *           ├── RateLimitError
 *           ├── APITimeoutError
 *           └── ParseError
 */

/** Base application error — all custom errors extend this */
export class AppError extends Error {
  /** Machine-readable error code */
  public readonly code: string;
  /** Original cause (if wrapping another error) */
  public readonly cause: Error | undefined;

  constructor(message: string, code: string, cause?: Error) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.cause = cause;
    // Maintain proper prototype chain in compiled JS
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** Thrown when a required environment variable is missing or invalid */
export class ConfigError extends AppError {
  /** The environment variable key that was missing */
  public readonly missingKey: string;

  constructor(message: string, missingKey: string) {
    super(message, "CONFIG_ERROR");
    this.missingKey = missingKey;
  }
}

/** Thrown when input fails validation constraints */
export class ValidationError extends AppError {
  /** The field that failed validation */
  public readonly field: string;
  /** Human-readable constraint description */
  public readonly constraint: string;

  constructor(message: string, field: string, constraint: string) {
    super(message, "VALIDATION_ERROR");
    this.field = field;
    this.constraint = constraint;
  }
}

/** Thrown for session lifecycle errors */
export class SessionError extends AppError {
  public readonly sessionId: string;

  constructor(message: string, sessionId: string, cause?: Error) {
    super(message, "SESSION_ERROR", cause);
    this.sessionId = sessionId;
  }
}

/** Base class for all database-related errors */
export class DatabaseError extends AppError {
  /**
   * SEC-005: query is protected — prevents SQL schema leakage when errors are
   * serialized by external monitoring tools (Sentry, Datadog, etc.).
   * Internal code that genuinely needs the SQL can still access it via subclasses.
   */
  protected readonly query: string | undefined;

  constructor(message: string, code: string, query?: string, cause?: Error) {
    super(message, code, cause);
    this.query = query;
  }

  /**
   * Returns a safe, external-facing error message that OMITS the raw SQL.
   * Use this when surfacing database errors to API responses or external logs.
   */
  getSafeMessage(): string {
    return this.message;
  }
}

/** Thrown when initial DB connection fails after all retries */
export class ConnectionError extends DatabaseError {
  /** Number of connection attempts made before giving up */
  public readonly retryCount: number;

  constructor(message: string, retryCount: number, cause?: Error) {
    super(message, "CONNECTION_ERROR", undefined, cause);
    this.retryCount = retryCount;
  }
}

/** Thrown when a SQL query execution fails */
export class QueryError extends DatabaseError {
  constructor(message: string, sql: string, cause?: Error) {
    super(message, "QUERY_ERROR", sql, cause);
  }
}

/** Thrown when schema initialization fails */
export class SchemaError extends DatabaseError {
  /** The table DDL that caused the failure */
  public readonly table: string;

  constructor(message: string, table: string, cause?: Error) {
    super(message, "SCHEMA_ERROR", undefined, cause);
    this.table = table;
  }
}

/** Base class for LLM/Claude API errors */
export class LLMError extends AppError {
  /** HTTP status code from the API response (if available) */
  public readonly statusCode: number | undefined;

  constructor(message: string, code: string, statusCode?: number, cause?: Error) {
    super(message, code, cause);
    this.statusCode = statusCode;
  }
}

/** Thrown when Claude API returns a rate limit response */
export class RateLimitError extends LLMError {
  /** Seconds to wait before retrying */
  public readonly retryAfter: number;

  constructor(message: string, retryAfter: number) {
    super(message, "RATE_LIMIT_ERROR", 429);
    this.retryAfter = retryAfter;
  }
}

/** Thrown when a Claude API call times out */
export class APITimeoutError extends LLMError {
  /** Timeout duration in milliseconds */
  public readonly timeoutMs: number;

  constructor(message: string, timeoutMs: number, cause?: Error) {
    super(message, "API_TIMEOUT_ERROR", 408, cause);
    this.timeoutMs = timeoutMs;
  }
}

/** Thrown when the LLM response cannot be parsed (e.g., invalid JSON) */
export class ParseError extends LLMError {
  /**
   * SEC-006: Truncated to 200 chars to prevent PII/memory content leakage
   * if this error is serialized by external observability tooling.
   */
  public readonly rawResponse: string;

  constructor(message: string, rawResponse: string) {
    super(message, "PARSE_ERROR");
    // Truncate to avoid storing full LLM response (may contain user PII)
    this.rawResponse = rawResponse.length > 200
      ? `${rawResponse.slice(0, 200)}…[truncated]`
      : rawResponse;
  }
}

/** Thrown for top-level agent lifecycle errors (init, shutdown) */
export class AgentError extends AppError {
  constructor(message: string, cause?: Error) {
    super(message, "AGENT_ERROR", cause);
  }
}
