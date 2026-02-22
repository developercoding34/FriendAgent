/**
 * Tests for src/agent/agent.ts — FriendAgent
 * Red-Green-Refactor: London School TDD
 * All dependencies are mocked — no DB, no API calls.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { FriendAgent } from "../../src/agent/agent.js";
import { ValidationError, AgentError } from "../../src/utils/errors.js";
import type { ClaudeClient } from "../../src/clients/claude-client.js";
import type { AgentDbClient } from "../../src/clients/agentdb-client.js";
import type { AgentConfig } from "../../src/types/index.js";

// ─── Module Mocks ─────────────────────────────────────────────────────────────

vi.mock("../../src/repositories/schema.js", () => ({
  initializeSchema: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../src/repositories/message-repository.js", () => ({
  saveMessage: vi.fn().mockResolvedValue({
    id: "msg-001",
    sessionId: "session-abc",
    userId: "user-123",
    role: "user",
    content: "test",
    timestamp: "2024-01-01T10:00:00Z",
    createdAt: "2024-01-01T10:00:00Z",
  }),
}));

vi.mock("../../src/services/user-service.js", () => ({
  getOrCreateUser: vi.fn().mockResolvedValue({
    id: "user-123",
    name: "Alice",
    language: "en",
    firstSeenAt: "2024-01-01T00:00:00Z",
    lastSeenAt: "2024-06-01T00:00:00Z",
    totalSessions: 3,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-06-01T00:00:00Z",
  }),
}));

vi.mock("../../src/services/session-service.js", () => ({
  startSession: vi.fn().mockResolvedValue({
    id: "session-abc",
    userId: "user-123",
    startedAt: "2024-01-01T10:00:00Z",
    endedAt: null,
    summary: null,
    messageCount: 0,
    createdAt: "2024-01-01T10:00:00Z",
  }),
  endSession: vi.fn().mockResolvedValue(undefined),
  buildConversationContext: vi.fn().mockResolvedValue({
    user: {
      id: "user-123",
      name: "Alice",
      language: "en",
      firstSeenAt: "2024-01-01T00:00:00Z",
      lastSeenAt: "2024-06-01T00:00:00Z",
      totalSessions: 3,
      createdAt: "2024-01-01T00:00:00Z",
      updatedAt: "2024-06-01T00:00:00Z",
    },
    currentSession: {
      id: "session-abc",
      userId: "user-123",
      startedAt: "2024-01-01T10:00:00Z",
      endedAt: null,
      summary: null,
      messageCount: 0,
      createdAt: "2024-01-01T10:00:00Z",
    },
    recentMessages: [],
    relevantMemories: [],
    userPreferences: [],
    currentEmotion: null,
  }),
}));

vi.mock("../../src/services/memory-service.js", () => ({
  buildMemoryContext: vi.fn().mockResolvedValue(""),
  extractAndSaveMemories: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../src/services/conversation-service.js", () => ({
  buildLLMMessages: vi.fn().mockReturnValue([{ role: "user", content: "Hello" }]),
  sendMessage: vi.fn().mockResolvedValue("Hello! How are you?"),
  buildEmotionContext: vi.fn().mockReturnValue(""),
}));

import { initializeSchema } from "../../src/repositories/schema.js";
import { saveMessage } from "../../src/repositories/message-repository.js";
import { getOrCreateUser } from "../../src/services/user-service.js";
import { startSession, endSession } from "../../src/services/session-service.js";
import { extractAndSaveMemories } from "../../src/services/memory-service.js";
import { sendMessage } from "../../src/services/conversation-service.js";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeConfig(): AgentConfig {
  return {
    anthropicApiKey: "test-key",
    agentDbApiKey: "db-key",
    agentDbApiUrl: "https://api.agentdb.test",
    databaseName: "test_db",
    maxContextMessages: 50,
    maxRelevantMemories: 20,
    sessionTimeoutMinutes: 30,
    logLevel: "error",
  };
}

function makeClaudeClient(): ClaudeClient {
  return {
    createMessage: vi.fn().mockResolvedValue("Test response"),
    createExtraction: vi.fn().mockResolvedValue("[]"),
  } as unknown as ClaudeClient;
}

function makeDbClient(): AgentDbClient {
  return { execute: vi.fn() } as unknown as AgentDbClient;
}

// ─── initialize() ─────────────────────────────────────────────────────────────

describe("FriendAgent.initialize()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Re-apply default mock implementations
    vi.mocked(initializeSchema).mockResolvedValue(undefined as any);
    vi.mocked(getOrCreateUser).mockResolvedValue({
      id: "user-123", name: "Alice", language: "en",
      firstSeenAt: "", lastSeenAt: "", totalSessions: 0,
      createdAt: "", updatedAt: "",
    });
    vi.mocked(startSession).mockResolvedValue({
      id: "session-abc", userId: "user-123", startedAt: "",
      endedAt: null, summary: null, messageCount: 0, createdAt: "",
    });
  });

  it("calls initializeSchema during initialization", async () => {
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await agent.initialize("Alice");
    expect(initializeSchema).toHaveBeenCalledTimes(1);
  });

  it("calls getOrCreateUser with provided name", async () => {
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await agent.initialize("Bob");
    expect(getOrCreateUser).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(String),
      "Bob"
    );
  });

  it("calls startSession after user creation", async () => {
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await agent.initialize("Alice");
    expect(startSession).toHaveBeenCalledTimes(1);
  });

  it("sets isReady to true after successful initialization", async () => {
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    expect(agent.isReady).toBe(false);
    await agent.initialize("Alice");
    expect(agent.isReady).toBe(true);
  });

  it("sets userName after initialization", async () => {
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await agent.initialize("Alice");
    expect(agent.userName).toBe("Alice");
  });

  it("throws AgentError when initializeSchema fails", async () => {
    vi.mocked(initializeSchema).mockRejectedValue(new Error("Schema error"));
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await expect(agent.initialize("Alice")).rejects.toThrow(AgentError);
  });

  it("throws AgentError when getOrCreateUser fails", async () => {
    vi.mocked(getOrCreateUser).mockRejectedValue(new Error("User error"));
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await expect(agent.initialize("Alice")).rejects.toThrow(AgentError);
  });
});

// ─── chat() ───────────────────────────────────────────────────────────────────

describe("FriendAgent.chat()", () => {
  let agent: FriendAgent;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.mocked(initializeSchema).mockResolvedValue(undefined as any);
    vi.mocked(getOrCreateUser).mockResolvedValue({
      id: "user-123", name: "Alice", language: "en",
      firstSeenAt: "", lastSeenAt: "", totalSessions: 0,
      createdAt: "", updatedAt: "",
    });
    vi.mocked(startSession).mockResolvedValue({
      id: "session-abc", userId: "user-123", startedAt: "",
      endedAt: null, summary: null, messageCount: 0, createdAt: "",
    });
    vi.mocked(saveMessage).mockResolvedValue({
      id: "msg-001", sessionId: "session-abc", userId: "user-123",
      role: "user", content: "test", timestamp: "", createdAt: "",
    });
    vi.mocked(sendMessage).mockResolvedValue("Hello! How are you?");

    agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await agent.initialize("Alice");
  });

  it("throws AgentError if chat() called before initialize()", async () => {
    const uninitAgent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await expect(uninitAgent.chat("Hello!")).rejects.toThrow(AgentError);
  });

  it("throws ValidationError for empty input", async () => {
    await expect(agent.chat("")).rejects.toThrow(ValidationError);
  });

  it("throws ValidationError for whitespace-only input", async () => {
    await expect(agent.chat("   ")).rejects.toThrow(ValidationError);
  });

  it("returns assistant response string", async () => {
    const reply = await agent.chat("Hello there!");
    expect(typeof reply).toBe("string");
    expect(reply.length).toBeGreaterThan(0);
  });

  it("calls saveMessage for user message before LLM call", async () => {
    await agent.chat("Hello!");
    expect(saveMessage).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ role: "user", content: "Hello!" })
    );
  });

  it("calls saveMessage for assistant response after LLM call", async () => {
    await agent.chat("Hello!");
    // Should be called twice: once for user msg, once for assistant
    expect(saveMessage).toHaveBeenCalledTimes(2);
    const calls = vi.mocked(saveMessage).mock.calls;
    expect(calls[1][1]).toMatchObject({ role: "assistant" });
  });

  it("calls sendMessage (LLM) with built messages", async () => {
    await agent.chat("What's up?");
    expect(sendMessage).toHaveBeenCalledTimes(1);
  });

  it("fires extractAndSaveMemories as fire-and-forget", async () => {
    await agent.chat("I am a software engineer from Istanbul");
    // extractAndSaveMemories is called but not awaited for response
    expect(extractAndSaveMemories).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "user-123",
      "I am a software engineer from Istanbul"
    );
  });

  it("trims whitespace from user input before processing", async () => {
    await agent.chat("  Hello!  ");
    expect(saveMessage).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ content: "Hello!" })
    );
  });
});

// ─── shutdown() ───────────────────────────────────────────────────────────────

describe("FriendAgent.shutdown()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(initializeSchema).mockResolvedValue(undefined as any);
    vi.mocked(getOrCreateUser).mockResolvedValue({
      id: "user-123", name: "Alice", language: "en",
      firstSeenAt: "", lastSeenAt: "", totalSessions: 0,
      createdAt: "", updatedAt: "",
    });
    vi.mocked(startSession).mockResolvedValue({
      id: "session-abc", userId: "user-123", startedAt: "",
      endedAt: null, summary: null, messageCount: 0, createdAt: "",
    });
    vi.mocked(endSession).mockResolvedValue(undefined);
  });

  it("is a no-op when called before initialize()", async () => {
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await expect(agent.shutdown()).resolves.toBeUndefined();
    expect(endSession).not.toHaveBeenCalled();
  });

  it("calls endSession with session id when initialized", async () => {
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await agent.initialize("Alice");
    await agent.shutdown();
    expect(endSession).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      "session-abc",
      expect.anything()
    );
  });

  it("sets isReady to false after shutdown", async () => {
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await agent.initialize("Alice");
    expect(agent.isReady).toBe(true);
    await agent.shutdown();
    expect(agent.isReady).toBe(false);
  });

  it("does not throw when endSession fails", async () => {
    vi.mocked(endSession).mockRejectedValue(new Error("shutdown error"));
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    await agent.initialize("Alice");
    await expect(agent.shutdown()).resolves.toBeUndefined();
  });
});

// ─── Accessors ────────────────────────────────────────────────────────────────

describe("FriendAgent accessors", () => {
  it("userName returns null before initialization", () => {
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    expect(agent.userName).toBeNull();
  });

  it("isReady returns false before initialization", () => {
    const agent = new FriendAgent(makeClaudeClient(), makeDbClient(), makeConfig());
    expect(agent.isReady).toBe(false);
  });
});
