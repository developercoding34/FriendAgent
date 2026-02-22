/**
 * Conversation service — system prompt construction and LLM message dispatch.
 * Builds persona-driven system prompts and sends conversation turns to Claude.
 *
 * TEST: buildSystemPrompt includes user name when provided
 * TEST: buildSystemPrompt includes memory context when present
 * TEST: buildSystemPrompt includes user preferences
 * TEST: buildConversationHistory maps messages to LLMMessage format
 * TEST: sendMessage returns assistant response text
 */

import type { ClaudeClient } from "../clients/claude-client.js";
import type {
  User,
  LLMMessage,
  Message,
  UserPreference,
  ConversationContext,
} from "../types/index.js";
import { warn } from "../utils/logger.js";

// ─── Constants ────────────────────────────────────────────────────────────────

const MAX_CONVERSATION_TOKENS = 1024;

// ─── System Prompt Builder ────────────────────────────────────────────────────

/**
 * Build the persona-driven system prompt for the agent.
 * Layers: personality → user info → preferences → memory context.
 *
 * @param user - User entity (name may be null)
 * @param preferences - User preferences array
 * @param memoryContext - Pre-formatted memory context string (from memory-service)
 * @param emotionContext - Optional current emotional state description
 */
export function buildSystemPrompt(
  user: User,
  preferences: UserPreference[],
  memoryContext: string = "",
  emotionContext: string = ""
): string {
  const sections: string[] = [];

  // ── Personality layer ──
  sections.push(`You are a warm, caring, and attentive AI friend. Your role is to:
- Listen actively and respond with genuine empathy
- Remember details the user shares and refer to them naturally
- Be supportive, encouraging, and non-judgmental
- Keep responses conversational and natural (2-4 sentences usually)
- Ask thoughtful follow-up questions to show interest
- Use the user's language naturally (match their language style)
- Never be preachy or give unsolicited advice
- Treat the user as a trusted friend, not a customer`);

  // ── User identity layer ──
  if (user.name) {
    sections.push(`\n## About the person you're talking to:\nTheir name is ${user.name}.`);
  } else {
    sections.push(`\n## About the person you're talking to:\nYou don't know their name yet. If appropriate, gently ask.`);
  }

  // ── Preferences layer ──
  if (preferences.length > 0) {
    const prefLines = preferences.map((p) => `- ${p.key}: ${p.value}`).join("\n");
    sections.push(`\n## Their known preferences:\n${prefLines}`);
  }

  // ── Memory context layer ──
  if (memoryContext.trim().length > 0) {
    sections.push(`\n${memoryContext}`);
  }

  // ── Emotional context layer ──
  if (emotionContext.trim().length > 0) {
    sections.push(`\n## Current emotional state:\n${emotionContext}`);
  }

  // ── Behavioral instructions ──
  sections.push(`\n## Important:
- Reference memories naturally when relevant, not as a checklist
- If you notice something new about them, remember it for context
- Keep the conversation flowing — don't just answer, engage
- Respond in the same language the user writes in`);

  return sections.join("\n");
}

/**
 * Convert persisted Message entities to LLMMessage format for Claude API.
 *
 * @param messages - Messages ordered by timestamp ascending
 * @returns LLMMessage array ready for Claude API
 */
export function buildConversationHistory(messages: Message[]): LLMMessage[] {
  return messages.map((msg) => ({
    role: msg.role,
    content: msg.content,
  }));
}

/**
 * Build the full LLM message array from context.
 * Order: system prompt injection → conversation history → current user message.
 *
 * @param context - Full conversation context bundle
 * @param userMessage - Current user message text
 * @param memoryContext - Pre-formatted memory context string
 * @param emotionContext - Optional emotion context string
 */
export function buildLLMMessages(
  context: ConversationContext,
  userMessage: string,
  memoryContext: string = "",
  emotionContext: string = ""
): LLMMessage[] {
  const systemPrompt = buildSystemPrompt(
    context.user,
    context.userPreferences,
    memoryContext,
    emotionContext
  );

  const history = buildConversationHistory(context.recentMessages);

  // Prepend system prompt as a user message (Claude SDK pattern for system context)
  const messages: LLMMessage[] = [
    { role: "user", content: systemPrompt },
    { role: "assistant", content: "Understood! I'm ready to chat as your friend." },
    ...history,
    { role: "user", content: userMessage },
  ];

  return messages;
}

/**
 * Send a user message to Claude and get the assistant response.
 * Handles LLM errors gracefully with fallback message.
 *
 * @param claudeClient - Claude API client
 * @param messages - Full LLM message array
 * @param maxTokens - Max response tokens (default: 1024)
 * @returns Assistant response text
 */
export async function sendMessage(
  claudeClient: ClaudeClient,
  messages: LLMMessage[],
  maxTokens: number = MAX_CONVERSATION_TOKENS
): Promise<string> {
  try {
    return await claudeClient.createMessage(messages, maxTokens);
  } catch (err) {
    warn("Claude conversation call failed, returning fallback", {
      error: err instanceof Error ? err.message : String(err),
    });
    return "I'm having a bit of trouble connecting right now. Could you try sending your message again?";
  }
}

/**
 * Build emotion context description from emotional state.
 */
export function buildEmotionContext(
  emotion: ConversationContext["currentEmotion"]
): string {
  if (!emotion) return "";
  const intensity =
    emotion.intensity > 0.7 ? "strongly" : emotion.intensity > 0.4 ? "moderately" : "slightly";
  return `The user appears ${intensity} ${emotion.emotion}. Be sensitive to this emotional state.`;
}
