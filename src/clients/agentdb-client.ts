/**
 * AgentDB client wrapper.
 * Manages connection lifecycle, parameterized query execution, and retry logic.
 * All database access flows through this module — repositories never import the SDK directly.
 *
 * AgentDB SDK usage:
 *   - new DatabaseService(baseUrl, apiKey) → service
 *   - service.connect(token, dbName, dbType?) → DatabaseConnection (sync)
 *   - connection.execute({ sql, params? }) → Promise<ExecuteResult>
 *   - ExecuteResult.results[0].rows — the returned row array
 */

import { DatabaseService, DatabaseConnection } from "@agentdb/sdk";
import { randomUUID } from "crypto";
import type { AgentConfig } from "../types/index.js";
import { ConnectionError, QueryError } from "../utils/errors.js";
import { info, debug, error as logError } from "../utils/logger.js";
import { withRetry, DB_CONNECT_RETRY } from "../utils/retry.js";

/** Normalized row returned from any query */
export type DbRow = Record<string, unknown>;

/** Result shape returned by AgentDbClient.execute() */
export interface QueryResult {
  rows: DbRow[];
}

/** Parameterized SQL query */
export interface SqlQuery {
  sql: string;
  params?: unknown[];
}

/**
 * Wraps the AgentDB DatabaseService SDK with:
 * - Connection retry on startup
 * - Parameterized query execution
 * - Health check capability
 * - Clean disconnect
 */
export class AgentDbClient {
  private connection: DatabaseConnection | null = null;
  private readonly config: AgentConfig;

  constructor(config: AgentConfig) {
    this.config = config;
  }

  /**
   * Establish a connection to AgentDB with exponential backoff retry.
   * Must be called before any query execution.
   *
   * @throws {ConnectionError} if all retry attempts fail
   */
  async connect(): Promise<void> {
    info("Connecting to AgentDB...", {
      url: this.config.agentDbApiUrl,
      db: this.config.databaseName,
    });

    await withRetry(
      async () => {
        const token = randomUUID();
        // DatabaseService takes positional args: (baseUrl, apiKey, debug?)
        const service = new DatabaseService(
          this.config.agentDbApiUrl,
          this.config.agentDbApiKey
        );
        // connect() is synchronous — returns a DatabaseConnection
        const conn = service.connect(token, this.config.databaseName, "sqlite");
        // Verify the connection works with a probe query
        await conn.execute({ sql: "SELECT 1" });
        this.connection = conn;
        info("AgentDB connected successfully");
      },
      {
        ...DB_CONNECT_RETRY,
        shouldRetry: (err) => {
          const msg = err.message.toLowerCase();
          return !msg.includes("unauthorized") && !msg.includes("authentication");
        },
      }
    ).catch((err: Error) => {
      throw new ConnectionError(
        `Failed to connect to AgentDB after ${DB_CONNECT_RETRY.maxAttempts} attempts: ${err.message}`,
        DB_CONNECT_RETRY.maxAttempts,
        err
      );
    });
  }

  /**
   * Execute a parameterized SQL query.
   * Returns the first result set's rows.
   *
   * @throws {QueryError} if the database is not connected or query fails
   */
  async execute(query: SqlQuery): Promise<QueryResult> {
    if (!this.connection) {
      throw new QueryError(
        "AgentDB is not connected. Call connect() first.",
        query.sql
      );
    }

    // SEC-003: Truncate SQL to avoid full schema disclosure in logs
    const sqlPreview = query.sql.length > 80
      ? `${query.sql.slice(0, 80)}…`
      : query.sql;
    debug("Executing SQL", { sql: sqlPreview });

    try {
      const result = await this.connection.execute({
        sql: query.sql,
        params: query.params as unknown[] | undefined,
      });

      // ExecuteResult.results is an array of statement results
      // Each result has rows?: any[]
      const firstResult = result.results?.[0];
      const rows: DbRow[] = (firstResult?.rows ?? []) as DbRow[];
      return { rows };
    } catch (err) {
      const cause = err instanceof Error ? err : new Error(String(err));
      // SEC-003: Do NOT log the full SQL at error level — avoids schema leakage
      logError("SQL query failed", cause);
      throw new QueryError(
        `Query execution failed: ${cause.message}`,
        query.sql,
        cause
      );
    }
  }

  /**
   * Check if the database connection is alive.
   * Returns false (never throws) — used for degraded mode detection.
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.execute({ sql: "SELECT 1" });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Nullify the connection reference (AgentDB SDK has no explicit disconnect).
   * Safe to call multiple times.
   */
  disconnect(): void {
    this.connection = null;
    info("AgentDB disconnected");
  }

  /** Returns true if the client has an established connection */
  get isConnected(): boolean {
    return this.connection !== null;
  }
}
