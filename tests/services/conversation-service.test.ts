/**
 * Tests for src/services/conversation-service.ts
 * Red-Green-Refactor: London School TDD
 * All LLM calls are mocked — no external API calls.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  buildSystemPrompt,
  buildConversationHistory,
  buildLLMMessages,
  sendMessage,
  buildEmotionContext,
} from "../../src/services/conversation-service.js";
import type { User, Message, UserPreference, ConversationContext } from "../../src/types/index.js";
import type { ClaudeClient } from "../../src/clients/claude-client.js";

// ─── Test Fixtures ─────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-123",
    name: "Alice",
    language: "en",
    firstSeenAt: "2024-01-01T00:00:00Z",
    lastSeenAt: "2024-06-01T00:00:00Z",
    totalSessions: 3,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-06-01T00:00:00Z",
    ...overrides,
  };
}

function makeMessage(role: "user" | "assistant", content: string): Message {
  return {
    id: `msg-${Math.random()}`,
    sessionId: "session-abc",
    userId: "user-123",
    role,
    content,
    timestamp: "2024-01-01T10:00:00Z",
    createdAt: "2024-01-01T10:00:00Z",
  };
}

function makeConversationContext(overrides: Partial<ConversationContext> = {}): ConversationContext {
  return {
    user: makeUser(),
    currentSession: {
      id: "session-abc",
      userId: "user-123",
      startedAt: "2024-01-01T10:00:00Z",
      endedAt: null,
      summary: null,
      messageCount: 2,
      createdAt: "2024-01-01T10:00:00Z",
    },
    recentMessages: [],
    relevantMemories: [],
    userPreferences: [],
    currentEmotion: null,
    ...overrides,
  };
}

// ─── buildSystemPrompt ────────────────────────────────────────────────────────

describe("buildSystemPrompt()", () => {
  it("includes the user's name when provided", () => {
    const user = makeUser({ name: "Bob" });
    const prompt = buildSystemPrompt(user, []);
    expect(prompt).toContain("Bob");
  });

  it("mentions asking for name when user name is null", () => {
    const user = makeUser({ name: null });
    const prompt = buildSystemPrompt(user, []);
    expect(prompt).toContain("don't know their name");
  });

  it("includes memory context string when provided", () => {
    const user = makeUser();
    const memCtx = "## What I know about you:\n- Loves hiking";
    const prompt = buildSystemPrompt(user, [], memCtx);
    expect(prompt).toContain("Loves hiking");
  });

  it("does not add memory section when memoryContext is empty", () => {
    const user = makeUser();
    const prompt = buildSystemPrompt(user, [], "");
    expect(prompt).not.toContain("## What I know about you:");
  });

  it("includes user preferences when provided", () => {
    const user = makeUser();
    const prefs: UserPreference[] = [
      {
        id: "pref-1",
        userId: "user-123",
        key: "theme",
        value: "dark",
        learnedAt: "2024-01-01",
        updatedAt: "2024-01-01",
      },
    ];
    const prompt = buildSystemPrompt(user, prefs);
    expect(prompt).toContain("theme: dark");
  });

  it("does not include preferences section when array is empty", () => {
    const user = makeUser();
    const prompt = buildSystemPrompt(user, []);
    expect(prompt).not.toContain("known preferences");
  });

  it("includes emotion context when provided", () => {
    const user = makeUser();
    const prompt = buildSystemPrompt(user, [], "", "The user appears strongly happy.");
    expect(prompt).toContain("strongly happy");
  });

  it("includes warm personality base layer always", () => {
    const user = makeUser();
    const prompt = buildSystemPrompt(user, []);
    expect(prompt).toContain("warm, caring");
  });
});

// ─── buildConversationHistory ─────────────────────────────────────────────────

describe("buildConversationHistory()", () => {
  it("returns empty array for empty messages", () => {
    expect(buildConversationHistory([])).toEqual([]);
  });

  it("maps user message to LLMMessage with role='user'", () => {
    const messages = [makeMessage("user", "Hello!")];
    const result = buildConversationHistory(messages);
    expect(result[0].role).toBe("user");
    expect(result[0].content).toBe("Hello!");
  });

  it("maps assistant message to LLMMessage with role='assistant'", () => {
    const messages = [makeMessage("assistant", "Hi there!")];
    const result = buildConversationHistory(messages);
    expect(result[0].role).toBe("assistant");
    expect(result[0].content).toBe("Hi there!");
  });

  it("preserves message order", () => {
    const messages = [
      makeMessage("user", "First"),
      makeMessage("assistant", "Second"),
      makeMessage("user", "Third"),
    ];
    const result = buildConversationHistory(messages);
    expect(result[0].content).toBe("First");
    expect(result[1].content).toBe("Second");
    expect(result[2].content).toBe("Third");
  });

  it("maps all messages to objects with only role and content keys", () => {
    const messages = [makeMessage("user", "Test")];
    const result = buildConversationHistory(messages);
    expect(Object.keys(result[0])).toEqual(expect.arrayContaining(["role", "content"]));
  });
});

// ─── buildLLMMessages ─────────────────────────────────────────────────────────

describe("buildLLMMessages()", () => {
  it("returns array with at least 3 entries (system injection + ack + user msg)", () => {
    const context = makeConversationContext();
    const result = buildLLMMessages(context, "Hello!");
    expect(result.length).toBeGreaterThanOrEqual(3);
  });

  it("first message role is 'user' (system prompt injection)", () => {
    const context = makeConversationContext();
    const result = buildLLMMessages(context, "Hello!");
    expect(result[0].role).toBe("user");
  });

  it("second message role is 'assistant' (acknowledgment)", () => {
    const context = makeConversationContext();
    const result = buildLLMMessages(context, "Hello!");
    expect(result[1].role).toBe("assistant");
  });

  it("last message is the current user input", () => {
    const context = makeConversationContext();
    const result = buildLLMMessages(context, "My actual message");
    expect(result[result.length - 1].role).toBe("user");
    expect(result[result.length - 1].content).toBe("My actual message");
  });

  it("injects conversation history between system ack and user message", () => {
    const context = makeConversationContext({
      recentMessages: [
        makeMessage("user", "Earlier question"),
        makeMessage("assistant", "Earlier answer"),
      ],
    });
    const result = buildLLMMessages(context, "New message");
    // Should be: [system, ack, history[0], history[1], newMsg]
    expect(result.length).toBe(5);
    expect(result[2].content).toBe("Earlier question");
    expect(result[3].content).toBe("Earlier answer");
  });

  it("includes memory context in system prompt", () => {
    const context = makeConversationContext();
    const result = buildLLMMessages(context, "Hey", "## What I know:\n- Loves tea");
    expect(result[0].content).toContain("Loves tea");
  });
});

// ─── sendMessage ──────────────────────────────────────────────────────────────

describe("sendMessage()", () => {
  it("returns the text from ClaudeClient.createMessage()", async () => {
    const mockClient = {
      createMessage: vi.fn().mockResolvedValue("Great response!"),
      createExtraction: vi.fn(),
    } as unknown as ClaudeClient;

    const result = await sendMessage(mockClient, [{ role: "user", content: "Hi" }]);
    expect(result).toBe("Great response!");
  });

  it("calls createMessage with the provided messages array", async () => {
    const mockClient = {
      createMessage: vi.fn().mockResolvedValue("OK"),
      createExtraction: vi.fn(),
    } as unknown as ClaudeClient;

    const messages = [{ role: "user" as const, content: "Test" }];
    await sendMessage(mockClient, messages);
    expect(mockClient.createMessage).toHaveBeenCalledWith(messages, 1024);
  });

  it("returns fallback message when createMessage throws", async () => {
    const mockClient = {
      createMessage: vi.fn().mockRejectedValue(new Error("API error")),
      createExtraction: vi.fn(),
    } as unknown as ClaudeClient;

    const result = await sendMessage(mockClient, [{ role: "user", content: "Hi" }]);
    expect(result).toContain("trouble connecting");
  });
});

// ─── buildEmotionContext ──────────────────────────────────────────────────────

describe("buildEmotionContext()", () => {
  it("returns empty string when emotion is null", () => {
    expect(buildEmotionContext(null)).toBe("");
  });

  it("returns 'strongly' for intensity > 0.7", () => {
    const emotion = {
      id: "e1",
      userId: "u1",
      sessionId: "s1",
      emotion: "happy" as const,
      intensity: 0.9,
      detectedAt: "2024-01-01",
      sourceMessageId: null,
      createdAt: "2024-01-01",
    };
    const result = buildEmotionContext(emotion);
    expect(result).toContain("strongly");
    expect(result).toContain("happy");
  });

  it("returns 'moderately' for intensity between 0.4 and 0.7", () => {
    const emotion = {
      id: "e2",
      userId: "u1",
      sessionId: "s1",
      emotion: "sad" as const,
      intensity: 0.5,
      detectedAt: "2024-01-01",
      sourceMessageId: null,
      createdAt: "2024-01-01",
    };
    const result = buildEmotionContext(emotion);
    expect(result).toContain("moderately");
  });

  it("returns 'slightly' for intensity <= 0.4", () => {
    const emotion = {
      id: "e3",
      userId: "u1",
      sessionId: "s1",
      emotion: "anxious" as const,
      intensity: 0.2,
      detectedAt: "2024-01-01",
      sourceMessageId: null,
      createdAt: "2024-01-01",
    };
    const result = buildEmotionContext(emotion);
    expect(result).toContain("slightly");
  });
});
