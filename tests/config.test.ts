/**
 * Tests for src/config.ts — loadConfig()
 * Red-Green-Refactor: London School TDD
 * Uses vi.stubEnv() to isolate environment variables.
 * Static import avoids class identity mismatch with vi.resetModules().
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
// Static imports — no vi.resetModules() needed since loadConfig() reads process.env fresh each call
import { loadConfig } from "../src/config.js";
import { ConfigError } from "../src/utils/errors.js";

// ─── loadConfig ───────────────────────────────────────────────────────────────

describe("loadConfig()", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it("throws ConfigError when ANTHROPIC_API_KEY is missing", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");

    expect(() => loadConfig()).toThrow(ConfigError);
  });

  it("ConfigError references ANTHROPIC_API_KEY when it is not set", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");

    expect(() => loadConfig()).toThrowError(
      expect.objectContaining({ missingKey: "ANTHROPIC_API_KEY" })
    );
  });

  it("throws ConfigError when AGENTDB_API_KEY is missing", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");

    expect(() => loadConfig()).toThrow(ConfigError);
  });

  it("throws ConfigError when AGENTDB_API_URL is missing", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "");

    expect(() => loadConfig()).toThrow(ConfigError);
  });

  it("loads config successfully with ANTHROPIC_API_KEY", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test-key");
    vi.stubEnv("AGENTDB_API_KEY", "db-api-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");

    const config = loadConfig();

    expect(config.anthropicApiKey).toBe("sk-test-key");
    expect(config.agentDbApiKey).toBe("db-api-key");
    expect(config.agentDbApiUrl).toBe("https://api.agentdb.test");
  });

  it("uses default databaseName 'friend_agent_db' when DB_NAME not set", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");

    const config = loadConfig();
    expect(config.databaseName).toBe("friend_agent_db");
  });

  it("uses custom DB_NAME when provided", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");
    vi.stubEnv("DB_NAME", "my_custom_db");

    const config = loadConfig();
    expect(config.databaseName).toBe("my_custom_db");
  });

  it("uses default maxContextMessages of 50", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");

    const config = loadConfig();
    expect(config.maxContextMessages).toBe(50);
  });

  it("parses MAX_CONTEXT_MESSAGES from env", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");
    vi.stubEnv("MAX_CONTEXT_MESSAGES", "100");

    const config = loadConfig();
    expect(config.maxContextMessages).toBe(100);
  });

  it("falls back to default for non-positive MAX_CONTEXT_MESSAGES", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");
    vi.stubEnv("MAX_CONTEXT_MESSAGES", "-5");

    const config = loadConfig();
    expect(config.maxContextMessages).toBe(50);
  });

  it("uses default logLevel of 'info'", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");

    const config = loadConfig();
    expect(config.logLevel).toBe("info");
  });

  it("parses valid LOG_LEVEL from env", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");
    vi.stubEnv("LOG_LEVEL", "debug");

    const config = loadConfig();
    expect(config.logLevel).toBe("debug");
  });

  it("falls back to 'info' for invalid LOG_LEVEL", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");
    vi.stubEnv("LOG_LEVEL", "verbose");

    const config = loadConfig();
    expect(config.logLevel).toBe("info");
  });

  it("returns a frozen config object", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");

    const config = loadConfig();
    expect(Object.isFrozen(config)).toBe(true);
  });

  it("trims whitespace from env variable values", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "  sk-trimmed  ");
    vi.stubEnv("AGENTDB_API_KEY", "db-key");
    vi.stubEnv("AGENTDB_API_URL", "https://api.agentdb.test");

    const config = loadConfig();
    expect(config.anthropicApiKey).toBe("sk-trimmed");
  });
});
