/**
 * FriendAgent — top-level orchestrator for the AI companion.
 * Wires together clients, services, and repositories into a cohesive chat loop.
 *
 * Responsibilities:
 *  - User get-or-create on initialization
 *  - DB schema bootstrap
 *  - Session lifecycle (start / end)
 *  - Per-message pipeline: validate → save → context → LLM → save → memory
 *
 * TEST: initialize creates user and starts session
 * TEST: chat validates input before any DB call
 * TEST: chat saves user message before calling Claude
 * TEST: chat saves assistant response after Claude call
 * TEST: chat fires memory extraction as fire-and-forget
 * TEST: shutdown ends active session gracefully
 */

import { randomUUID } from "crypto";
import type { ClaudeClient } from "../clients/claude-client.js";
import type { AgentDbClient } from "../clients/agentdb-client.js";
import { initializeSchema } from "../repositories/schema.js";
import { saveMessage } from "../repositories/message-repository.js";
import { getOrCreateUser } from "../services/user-service.js";
import { startSession, endSession, buildConversationContext } from "../services/session-service.js";
import { buildMemoryContext, extractAndSaveMemories } from "../services/memory-service.js";
import { buildLLMMessages, sendMessage, buildEmotionContext } from "../services/conversation-service.js";
import { validateUserInput } from "../utils/validators.js";
import { info, warn, error as logError, debug } from "../utils/logger.js";
import { AgentError } from "../utils/errors.js";
import type { AgentConfig, User, Session } from "../types/index.js";

// ─── Types ─────────────────────────────────────────────────────────────────────

interface AgentState {
  user: User;
  session: Session;
  userId: string;
}

// ─── FriendAgent ──────────────────────────────────────────────────────────────

/**
 * Primary agent class. One instance per CLI session.
 * Must call `initialize()` before `chat()`.
 * Call `shutdown()` to persist session end state.
 */
export class FriendAgent {
  private state: AgentState | null = null;

  constructor(
    private readonly claudeClient: ClaudeClient,
    private readonly agentDbClient: AgentDbClient,
    private readonly config: AgentConfig
  ) {}

  // ─── Initialization ────────────────────────────────────────────────────────

  /**
   * Bootstrap the agent for a named user.
   * Creates the DB schema (idempotent), finds/creates the user, and starts a session.
   *
   * @param userName - Display name for the user (will be stored in DB)
   * @throws {AgentError} if initialization fails critically
   */
  async initialize(userName: string): Promise<void> {
    info("Initializing FriendAgent", { userName });

    // 1. Bootstrap DB schema (idempotent CREATE IF NOT EXISTS)
    try {
      await initializeSchema(this.agentDbClient);
      debug("Schema initialized");
    } catch (err) {
      const cause = err instanceof Error ? err : new Error(String(err));
      throw new AgentError(`Schema initialization failed: ${cause.message}`, cause);
    }

    // 2. Get or create user — use a stable UUID derived from the session
    //    In CLI mode we generate a fresh UUID per run (stateless).
    //    For a persistent user, the caller would supply a stored userId.
    const userId = randomUUID();

    let user: User;
    try {
      user = await getOrCreateUser(this.agentDbClient, userId, userName);
      info("User ready", { userId: user.id, name: user.name });
    } catch (err) {
      const cause = err instanceof Error ? err : new Error(String(err));
      throw new AgentError(`User initialization failed: ${cause.message}`, cause);
    }

    // 3. Start a new session
    let session: Session;
    try {
      session = await startSession(this.agentDbClient, user.id);
      info("Session started", { sessionId: session.id });
    } catch (err) {
      const cause = err instanceof Error ? err : new Error(String(err));
      throw new AgentError(`Session start failed: ${cause.message}`, cause);
    }

    this.state = { user, session, userId: user.id };
  }

  // ─── Chat ──────────────────────────────────────────────────────────────────

  /**
   * Process a single user message and return the assistant's reply.
   * Pipeline: validate → save user msg → build context → LLM → save response → extract memories.
   *
   * @param userMessage - Raw user input from stdin
   * @returns Assistant response text (never throws user-visible errors)
   * @throws {ValidationError} if input fails validation (caller should handle)
   * @throws {AgentError} if agent is not initialized
   */
  async chat(userMessage: string): Promise<string> {
    if (!this.state) {
      throw new AgentError("Agent not initialized. Call initialize() first.");
    }

    const { user, session, userId } = this.state;

    // 1. Validate user input — let ValidationError propagate to CLI for display
    const validatedMessage = validateUserInput(userMessage);

    // 2. Save user message to DB
    let savedUserMsg;
    try {
      savedUserMsg = await saveMessage(this.agentDbClient, {
        sessionId: session.id,
        userId,
        role: "user",
        content: validatedMessage,
      });
      debug("User message saved", { messageId: savedUserMsg.id });
    } catch (err) {
      warn("Failed to save user message, continuing without persistence", {
        error: err instanceof Error ? err.message : String(err),
      });
    }

    // 3. Build full conversation context
    const context = await buildConversationContext(
      this.agentDbClient,
      user,
      session,
      validatedMessage,
      this.config.maxContextMessages
    );

    // 4. Build memory context string for system prompt
    const memoryContext = await buildMemoryContext(
      this.agentDbClient,
      userId,
      validatedMessage,
      this.config.maxRelevantMemories
    );

    // 5. Build emotion context string
    const emotionContext = buildEmotionContext(context.currentEmotion);

    // 6. Build LLM message array and call Claude
    const llmMessages = buildLLMMessages(context, validatedMessage, memoryContext, emotionContext);
    const assistantReply = await sendMessage(this.claudeClient, llmMessages);

    // 7. Save assistant response to DB
    try {
      await saveMessage(this.agentDbClient, {
        sessionId: session.id,
        userId,
        role: "assistant",
        content: assistantReply,
      });
      debug("Assistant message saved");
    } catch (err) {
      warn("Failed to save assistant message", {
        error: err instanceof Error ? err.message : String(err),
      });
    }

    // 8. Fire-and-forget memory extraction (non-blocking)
    extractAndSaveMemories(
      this.claudeClient,
      this.agentDbClient,
      userId,
      validatedMessage
    ).catch((err) => {
      warn("Memory extraction failed silently", {
        error: err instanceof Error ? err.message : String(err),
      });
    });

    return assistantReply;
  }

  // ─── Shutdown ──────────────────────────────────────────────────────────────

  /**
   * Gracefully close the active session and generate a session summary.
   * Safe to call even if `initialize()` was never called or failed.
   */
  async shutdown(): Promise<void> {
    if (!this.state) {
      debug("Shutdown called on uninitialized agent — no-op");
      return;
    }

    const { user, session } = this.state;
    info("Shutting down FriendAgent", { sessionId: session.id, userId: user.id });

    try {
      await endSession(this.agentDbClient, this.claudeClient, session.id, user);
      info("Session closed successfully", { sessionId: session.id });
    } catch (err) {
      logError(
        "Error during session shutdown",
        err instanceof Error ? err : new Error(String(err)),
        { sessionId: session.id }
      );
    } finally {
      this.state = null;
    }
  }

  // ─── Accessors ─────────────────────────────────────────────────────────────

  /** Returns the current user's display name or null if not initialized */
  get userName(): string | null {
    return this.state?.user.name ?? null;
  }

  /** Returns true if the agent has been initialized and is ready to chat */
  get isReady(): boolean {
    return this.state !== null;
  }
}
