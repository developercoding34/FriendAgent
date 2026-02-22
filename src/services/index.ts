/**
 * Service layer barrel export.
 * Import all service functions from this single entry point.
 */

export {
  extractAndSaveMemories,
  buildMemoryContext,
} from "./memory-service.js";

export {
  buildSystemPrompt,
  buildConversationHistory,
  buildLLMMessages,
  sendMessage,
  buildEmotionContext,
} from "./conversation-service.js";

export {
  getOrCreateUser,
  incrementSessionCount,
  upsertPreference,
  getUserPreferences,
  updateUserName,
} from "./user-service.js";

export {
  startSession,
  endSession,
  buildConversationContext,
} from "./session-service.js";
