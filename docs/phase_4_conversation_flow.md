# Phase 4 — Conversation Flow Pseudocode

## 4.1 Overview

The conversation flow is the core agent loop that orchestrates user input, memory retrieval, LLM interaction, memory extraction, and response delivery. It uses the Claude Agent SDK for LLM calls and AgentDB for persistent state.

---

## 4.2 Application Entry Point

```
FUNCTION main():
  // TEST: Application starts successfully with valid environment
  // TEST: Application fails fast with missing environment variables

  config = loadConfig()              // From environment variables
  VALIDATE config                    // All required fields present

  dbConnection = initializeDatabase(config)
  AWAIT initializeSchema(dbConnection)

  LOG "Friend Agent started. Waiting for user input..."

  // Start the interactive conversation loop
  AWAIT startConversationLoop(config, dbConnection)
END FUNCTION
```

---

## 4.3 Configuration Loading

```
FUNCTION loadConfig() -> AgentConfig:
  // TEST: Returns valid config when all env vars are set
  // TEST: Throws ConfigError when ANTHROPIC_API_KEY is missing
  // TEST: Throws ConfigError when AGENTDB_API_KEY is missing
  // TEST: Uses default values for optional numeric configs

  REQUIRE process.env.ANTHROPIC_API_KEY IS NOT empty
  REQUIRE process.env.AGENTDB_API_KEY IS NOT empty
  REQUIRE process.env.AGENTDB_API_URL IS NOT empty

  RETURN {
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    agentDbApiKey: process.env.AGENTDB_API_KEY,
    agentDbApiUrl: process.env.AGENTDB_API_URL,
    databaseName: process.env.DB_NAME OR "friend_agent_db",
    maxContextMessages: parseInt(process.env.MAX_CONTEXT_MESSAGES) OR 50,
    maxRelevantMemories: parseInt(process.env.MAX_RELEVANT_MEMORIES) OR 20,
    sessionTimeoutMinutes: parseInt(process.env.SESSION_TIMEOUT_MINUTES) OR 30,
  }
END FUNCTION
```

---

## 4.4 Database Initialization

```
FUNCTION initializeDatabase(config: AgentConfig) -> Connection:
  // TEST: Returns a valid connection object
  // TEST: Retries on transient connection failure
  // TEST: Throws after max retries exceeded

  dbService = NEW DatabaseService(config.agentDbApiUrl, config.agentDbApiKey, true)
  dbToken = crypto.randomUUID()

  TRY with retries (max 3, backoff 1s):
    connection = dbService.connect(dbToken, config.databaseName, "sqlite")
    RETURN connection
  CATCH error:
    LOG ERROR "Failed to connect to AgentDB: " + error.message
    THROW DatabaseConnectionError(error)
  END TRY
END FUNCTION
```

---

## 4.5 Conversation Loop (Main Agent Loop)

```
FUNCTION startConversationLoop(config, dbConnection):
  // TEST: Loop processes user messages sequentially
  // TEST: Loop exits gracefully on quit command
  // TEST: Loop handles errors without crashing

  // Step 1: Identify user (in CLI mode, prompt for userId)
  userId = AWAIT promptForUserId()
  VALIDATE userId IS non-empty UUID or identifier

  // Step 2: Load or create user profile
  user = AWAIT userRepository.findOrCreate(dbConnection, userId)

  // Step 3: Create new session
  session = AWAIT sessionRepository.create(dbConnection, userId)

  // Step 4: Load user context for LLM
  userPreferences = AWAIT preferenceRepository.findByUserId(dbConnection, userId)

  LOG "Session started for user: " + (user.name OR user.id)

  // Step 5: Build system prompt with personality and memory context
  systemPrompt = buildSystemPrompt(user, userPreferences)

  // Main conversation loop
  LOOP:
    // Step 6: Get user input
    userInput = AWAIT readUserInput()

    // Exit conditions
    IF userInput IS empty OR userInput IN ["quit", "exit", "bye"]:
      AWAIT endSession(dbConnection, session, user)
      BREAK
    END IF

    // Step 7: Validate input
    validatedInput = validateUserInput(userInput)
    // TEST: Input exceeding 10,000 chars is rejected
    // TEST: Empty input is rejected

    // Step 8: Save user message
    userMessage = AWAIT messageRepository.create(dbConnection, {
      sessionId: session.id,
      userId: userId,
      role: "user",
      content: validatedInput,
      timestamp: NOW()
    })

    // Step 9: Build conversation context
    context = AWAIT buildConversationContext(
      dbConnection, user, session, validatedInput, config
    )

    // Step 10: Call Claude Agent SDK
    agentResponse = AWAIT callClaudeAgent(config, systemPrompt, context)

    // Step 11: Save assistant message
    AWAIT messageRepository.create(dbConnection, {
      sessionId: session.id,
      userId: userId,
      role: "assistant",
      content: agentResponse.text,
      timestamp: NOW()
    })

    // Step 12: Extract and save memories (async, non-blocking)
    SPAWN extractAndSaveMemories(
      dbConnection, config, userId, userMessage, agentResponse
    )

    // Step 13: Detect and save emotional state (async, non-blocking)
    SPAWN detectAndSaveEmotion(
      dbConnection, config, userId, session.id, userMessage
    )

    // Step 14: Update session message count
    AWAIT sessionRepository.incrementMessageCount(dbConnection, session.id)

    // Step 15: Display response to user
    DISPLAY agentResponse.text

  END LOOP
END FUNCTION
```

---

## 4.6 Building Conversation Context

```
FUNCTION buildConversationContext(db, user, session, currentInput, config) -> ConversationContext:
  // TEST: Returns context with recent messages limited by maxContextMessages
  // TEST: Returns relevant memories filtered by current topic
  // TEST: Returns current emotional state or null

  // Fetch recent messages for context window
  recentMessages = AWAIT messageRepository.findRecent(
    db, session.id, config.maxContextMessages
  )

  // Fetch memories relevant to current input
  relevantMemories = AWAIT memoryRepository.findRelevant(
    db, user.id, currentInput, config.maxRelevantMemories
  )

  // Fetch current emotional state
  currentEmotion = AWAIT emotionalStateRepository.findLatest(
    db, user.id, session.id
  )

  // Fetch user preferences
  userPreferences = AWAIT preferenceRepository.findByUserId(db, user.id)

  RETURN {
    user: user,
    currentSession: session,
    recentMessages: recentMessages,
    relevantMemories: relevantMemories,
    currentEmotion: currentEmotion,
    userPreferences: userPreferences,
  }
END FUNCTION
```

---

## 4.7 System Prompt Construction

```
FUNCTION buildSystemPrompt(user, preferences) -> string:
  // TEST: System prompt includes user name when known
  // TEST: System prompt includes default personality
  // TEST: System prompt includes instructions for memory extraction

  prompt = """
    You are a warm, friendly AI companion. You remember everything about the
    people you talk to and genuinely care about them.

    PERSONALITY TRAITS:
    - Warm, empathetic, and supportive
    - Curious about the user's life and interests
    - Uses humor when appropriate
    - Remembers and references past conversations
    - Speaks naturally, not robotically

    MEMORY INSTRUCTIONS:
    - When you learn new facts about the user, note them naturally
    - Reference past memories when relevant to show you remember
    - If the user corrects a previous fact, acknowledge the update

    CONVERSATION STYLE:
    - Respond in the user's language
    - Keep responses concise but warm (2-4 paragraphs max)
    - Ask follow-up questions to show interest
    - Use the user's name naturally when known
  """

  IF user.name IS NOT null:
    prompt += "\nUSER INFO: The user's name is " + user.name
  END IF

  IF preferences IS NOT empty:
    prompt += "\nUSER PREFERENCES:\n"
    FOR EACH pref IN preferences:
      prompt += "- " + pref.key + ": " + pref.value + "\n"
    END FOR
  END IF

  RETURN prompt
END FUNCTION
```

---

## 4.8 LLM Context Message Assembly

```
FUNCTION buildLLMMessages(systemPrompt, context) -> LLMMessage[]:
  // TEST: System message is first in array
  // TEST: Memory context is injected as system content
  // TEST: Messages are in chronological order
  // TEST: Total token count stays within limits

  messages = []

  // Add system prompt
  messages.PUSH({ role: "system", content: systemPrompt })

  // Add memory context as a system-level injection
  IF context.relevantMemories IS NOT empty:
    memoryContext = "THINGS I REMEMBER ABOUT THIS USER:\n"
    FOR EACH memory IN context.relevantMemories:
      memoryContext += "- [" + memory.category + "] " + memory.content + "\n"
    END FOR
    messages.PUSH({ role: "system", content: memoryContext })
  END IF

  // Add emotional context
  IF context.currentEmotion IS NOT null:
    emotionContext = "CURRENT EMOTIONAL STATE: The user seems "
      + context.currentEmotion.emotion
      + " (intensity: " + context.currentEmotion.intensity + ")"
    messages.PUSH({ role: "system", content: emotionContext })
  END IF

  // Add recent conversation messages
  FOR EACH msg IN context.recentMessages:
    messages.PUSH({ role: msg.role, content: msg.content })
  END FOR

  RETURN messages
END FUNCTION
```

---

## 4.9 Claude Agent SDK Call

```
FUNCTION callClaudeAgent(config, systemPrompt, context) -> AgentResponse:
  // TEST: Returns valid response with non-empty text
  // TEST: Handles rate limiting with retry
  // TEST: Handles API errors gracefully
  // TEST: Respects timeout configuration

  llmMessages = buildLLMMessages(systemPrompt, context)

  TRY with retries (max 2, backoff 2s):
    client = NEW Anthropic({ apiKey: config.anthropicApiKey })

    response = AWAIT client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      messages: llmMessages
    })

    RETURN {
      text: response.content[0].text,
      usage: response.usage,
    }
  CATCH RateLimitError:
    WAIT 5 seconds
    RETRY
  CATCH error:
    LOG ERROR "Claude API error: " + error.message
    RETURN {
      text: "Bir sorun oluştu, biraz sonra tekrar dener misin? 😊",
      usage: null,
    }
  END TRY
END FUNCTION
```

---

## 4.10 Session Ending

```
FUNCTION endSession(db, session, user):
  // TEST: Session is marked as ended with timestamp
  // TEST: Session summary is generated
  // TEST: User lastSeenAt is updated
  // TEST: User totalSessions is incremented

  // Generate session summary from recent messages
  recentMessages = AWAIT messageRepository.findBySessionId(db, session.id)

  IF recentMessages.length > 0:
    summary = AWAIT generateSessionSummary(recentMessages)
    AWAIT sessionRepository.update(db, session.id, {
      endedAt: NOW(),
      summary: summary
    })
  ELSE:
    AWAIT sessionRepository.update(db, session.id, {
      endedAt: NOW(),
      summary: "Empty session — no messages exchanged."
    })
  END IF

  // Update user stats
  AWAIT userRepository.update(db, user.id, {
    lastSeenAt: NOW(),
    totalSessions: user.totalSessions + 1
  })

  LOG "Session ended: " + session.id
END FUNCTION
```

---

## 4.11 Input Validation

```
FUNCTION validateUserInput(input: string) -> string:
  // TEST: Trims whitespace from input
  // TEST: Rejects empty/whitespace-only input
  // TEST: Rejects input exceeding MAX_INPUT_LENGTH (10,000 chars)
  // TEST: Sanitizes control characters

  trimmed = input.trim()

  IF trimmed.length === 0:
    THROW ValidationError("Input cannot be empty")
  END IF

  IF trimmed.length > 10000:
    THROW ValidationError("Input exceeds maximum length of 10,000 characters")
  END IF

  // Remove control characters except newlines
  sanitized = trimmed.replaceAll(CONTROL_CHARS_REGEX, "")

  RETURN sanitized
END FUNCTION
```
