/**
 * Repository layer barrel export.
 * Import all repository functions from this single entry point.
 */

export { initializeSchema } from "./schema.js";

export {
  findById as findUserById,
  findByName as findUserByName,
  create as createUser,
  update as updateUser,
} from "./user-repository.js";

export type { CreateUserDto, UpdateUserDto } from "./user-repository.js";

export {
  createSession,
  findActiveSession,
  endSession,
  incrementMessageCount,
  findRecentSessions,
} from "./session-repository.js";

export {
  saveMessage,
  getSessionMessages,
  getRecentMessages,
} from "./message-repository.js";

export {
  saveMemory,
  findRelevantMemories,
  findByCategory,
  findSimilar,
  updateConfidence,
  markRecalled,
  deleteMemory,
} from "./memory-repository.js";
