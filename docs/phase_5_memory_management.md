# Phase 5 — Memory Management Pseudocode

## 5.1 Overview

Memory management is the subsystem responsible for extracting, storing, querying, updating, and invalidating persistent memories. It includes the repository layer (CRUD operations on AgentDB) and the intelligence layer (LLM-powered extraction and relevance scoring).

---

## 5.2 Memory Extraction Pipeline

```
FUNCTION extractAndSaveMemories(db, config, userId, userMessage, agentResponse):
  // TEST: Extracts personal facts from user messages
  // TEST: Extracts preferences from user messages
  // TEST: Extracts relationship info from user messages
  // TEST: Skips extraction for trivial/short messages
  // TEST: Handles extraction failure gracefully (no crash)

  // Skip trivial messages (greetings, single words)
  IF userMessage.content.length < 10:
    RETURN
  END IF

  TRY:
    // Use LLM to extract structured memories from the message
    extractedMemories = AWAIT extractMemoriesWithLLM(
      config, userMessage.content, agentResponse.text
    )

    IF extractedMemories IS empty:
      RETURN
    END IF

    FOR EACH extracted IN extractedMemories:
      // Check for duplicates or contradictions
      existingMemory = AWAIT memoryRepository.findSimilar(
        db, userId, extracted.category, extracted.content
      )

      IF existingMemory IS NOT null:
        IF isContradiction(existingMemory, extracted):
          // Invalidate old memory, save new one
          AWAIT memoryRepository.invalidate(db, existingMemory.id)
          AWAIT memoryRepository.create(db, {
            userId: userId,
            category: extracted.category,
            content: extracted.content,
            sourceMessageId: userMessage.id,
            confidence: extracted.confidence,
            learnedAt: NOW()
          })
          LOG "Memory updated (contradiction): " + extracted.content
        ELSE:
          // Duplicate — boost confidence
          newConfidence = MIN(1.0, existingMemory.confidence + 0.1)
          AWAIT memoryRepository.updateConfidence(
            db, existingMemory.id, newConfidence
          )
          LOG "Memory reinforced: " + extracted.content
        END IF
      ELSE:
        // New memory — save it
        AWAIT memoryRepository.create(db, {
          userId: userId,
          category: extracted.category,
          content: extracted.content,
          sourceMessageId: userMessage.id,
          confidence: extracted.confidence,
          learnedAt: NOW()
        })
        LOG "New memory saved: " + extracted.content
      END IF
    END FOR

  CATCH error:
    LOG WARN "Memory extraction failed (non-fatal): " + error.message
    // Do not throw — memory extraction failure should not break conversation
  END TRY
END FUNCTION
```

---

## 5.3 LLM-Powered Memory Extraction

```
FUNCTION extractMemoriesWithLLM(config, userText, assistantText) -> ExtractedMemory[]:
  // TEST: Returns empty array for messages with no extractable info
  // TEST: Correctly categorizes personal facts
  // TEST: Correctly categorizes preferences
  // TEST: Correctly categorizes relationship info
  // TEST: Returns valid confidence scores
  // TEST: Handles LLM parsing errors gracefully

  extractionPrompt = """
    Analyze the following user message and extract any personal information,
    facts, preferences, or relationship details that should be remembered.

    Return a JSON array of extracted memories. Each item should have:
    - category: one of "personal_fact", "preference", "event", "relationship", "emotion"
    - content: a concise statement of the fact (in the user's language)
    - confidence: 0.0 to 1.0 (how certain you are this is factual)

    If no extractable information is found, return an empty array: []

    USER MESSAGE: {userText}
    ASSISTANT RESPONSE: {assistantText}

    RULES:
    - Only extract explicit information, not assumptions
    - Keep content concise (max 100 characters per fact)
    - confidence >= 0.8 for direct statements ("My name is Ali")
    - confidence >= 0.5 for implied information ("I think I prefer tea")
    - confidence < 0.5 for uncertain statements
  """

  TRY:
    client = NEW Anthropic({ apiKey: config.anthropicApiKey })

    response = AWAIT client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 512,
      messages: [{ role: "user", content: extractionPrompt }]
    })

    parsed = JSON.parse(response.content[0].text)

    // Validate parsed output
    IF NOT Array.isArray(parsed):
      RETURN []
    END IF

    validated = parsed.FILTER(item =>
      isValidMemoryCategory(item.category)
      AND typeof item.content === "string"
      AND item.content.length > 0
      AND typeof item.confidence === "number"
      AND item.confidence >= 0.0
      AND item.confidence <= 1.0
    )

    RETURN validated
  CATCH parseError:
    LOG WARN "Failed to parse extraction response: " + parseError.message
    RETURN []
  CATCH apiError:
    LOG WARN "Extraction LLM call failed: " + apiError.message
    RETURN []
  END TRY
END FUNCTION
```

---

## 5.4 Memory Relevance Search

```
FUNCTION findRelevantMemories(db, userId, currentInput, maxResults) -> Memory[]:
  // TEST: Returns memories matching keywords in current input
  // TEST: Returns empty array for users with no memories
  // TEST: Limits results to maxResults
  // TEST: Only returns active memories (isActive = true)
  // TEST: Orders by relevance score descending
  // TEST: Updates lastRecalledAt and recallCount for returned memories

  // Step 1: Extract keywords from current input
  keywords = extractKeywords(currentInput)

  // Step 2: Build search query
  // Use LIKE-based matching for SQLite (no full-text search)
  memories = []

  IF keywords IS NOT empty:
    FOR EACH keyword IN keywords:
      results = AWAIT db.execute({
        sql: """
          SELECT * FROM memories
          WHERE user_id = ?
            AND is_active = 1
            AND content LIKE ?
          ORDER BY recall_count DESC, learned_at DESC
        """,
        params: [userId, "%" + keyword + "%"]
      })
      memories = memories.CONCAT(results.rows)
    END FOR
  END IF

  // Step 3: Also fetch recent high-confidence memories
  recentMemories = AWAIT db.execute({
    sql: """
      SELECT * FROM memories
      WHERE user_id = ?
        AND is_active = 1
        AND confidence >= 0.7
      ORDER BY learned_at DESC
      LIMIT ?
    """,
    params: [userId, maxResults]
  })
  memories = memories.CONCAT(recentMemories.rows)

  // Step 4: Deduplicate by memory ID
  uniqueMemories = deduplicateById(memories)

  // Step 5: Score and rank
  scored = uniqueMemories.MAP(m => ({
    ...m,
    relevanceScore: calculateRelevanceScore(m, keywords)
  }))

  ranked = scored.SORT_BY(relevanceScore, DESC).SLICE(0, maxResults)

  // Step 6: Update recall stats for returned memories
  FOR EACH memory IN ranked:
    AWAIT memoryRepository.markRecalled(db, memory.id)
  END FOR

  RETURN ranked.MAP(mapDbRowToMemory)
END FUNCTION
```

---

## 5.5 Relevance Scoring

```
FUNCTION calculateRelevanceScore(memory, keywords) -> number:
  // TEST: Higher score for keyword matches
  // TEST: Higher score for recent memories
  // TEST: Higher score for high-confidence memories
  // TEST: Higher score for frequently recalled memories
  // TEST: Score is between 0.0 and 1.0

  score = 0.0

  // Keyword match weight (0.0 - 0.4)
  matchCount = keywords.FILTER(k => memory.content.toLowerCase().includes(k)).length
  keywordScore = MIN(0.4, matchCount * 0.1)
  score += keywordScore

  // Recency weight (0.0 - 0.3)
  daysSinceLearned = daysBetween(memory.learnedAt, NOW())
  recencyScore = MAX(0.0, 0.3 - (daysSinceLearned * 0.01))
  score += recencyScore

  // Confidence weight (0.0 - 0.2)
  score += memory.confidence * 0.2

  // Recall frequency weight (0.0 - 0.1)
  recallScore = MIN(0.1, memory.recallCount * 0.01)
  score += recallScore

  RETURN MIN(1.0, score)
END FUNCTION
```

---

## 5.6 Keyword Extraction

```
FUNCTION extractKeywords(text: string) -> string[]:
  // TEST: Extracts meaningful words (> 3 chars)
  // TEST: Removes stop words
  // TEST: Converts to lowercase
  // TEST: Returns empty array for very short text

  // Common Turkish and English stop words
  STOP_WORDS = ["bir", "ve", "ile", "için", "the", "and", "for", "is", "are", ...]

  words = text.toLowerCase()
    .split(WHITESPACE_REGEX)
    .FILTER(w => w.length > 3)
    .FILTER(w => NOT STOP_WORDS.includes(w))

  RETURN UNIQUE(words)
END FUNCTION
```

---

## 5.7 Memory Repository (CRUD Operations)

```
MODULE memoryRepository:

  FUNCTION create(db, memoryData) -> Memory:
    // TEST: Inserts a new memory row
    // TEST: Generated ID is a valid UUID
    // TEST: Timestamps are set correctly

    id = crypto.randomUUID()
    AWAIT db.execute({
      sql: """
        INSERT INTO memories (id, user_id, category, content, source_message_id,
          confidence, is_active, learned_at, recall_count, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?, 0, datetime('now'), datetime('now'))
      """,
      params: [id, memoryData.userId, memoryData.category, memoryData.content,
        memoryData.sourceMessageId, memoryData.confidence, memoryData.learnedAt]
    })

    RETURN findById(db, id)
  END FUNCTION

  FUNCTION findById(db, id) -> Memory | null:
    // TEST: Returns memory for valid ID
    // TEST: Returns null for non-existent ID
    result = AWAIT db.execute({
      sql: "SELECT * FROM memories WHERE id = ?",
      params: [id]
    })
    RETURN result.rows.length > 0 ? mapDbRowToMemory(result.rows[0]) : null
  END FUNCTION

  FUNCTION findByUserId(db, userId, activeOnly = true) -> Memory[]:
    // TEST: Returns all active memories for user
    // TEST: Returns empty array for user with no memories
    activeClause = activeOnly ? "AND is_active = 1" : ""
    result = AWAIT db.execute({
      sql: "SELECT * FROM memories WHERE user_id = ? " + activeClause
        + " ORDER BY learned_at DESC",
      params: [userId]
    })
    RETURN result.rows.MAP(mapDbRowToMemory)
  END FUNCTION

  FUNCTION findSimilar(db, userId, category, content) -> Memory | null:
    // TEST: Finds memory with matching category and similar content
    // TEST: Returns null when no similar memory exists
    result = AWAIT db.execute({
      sql: """
        SELECT * FROM memories
        WHERE user_id = ? AND category = ? AND is_active = 1
          AND content LIKE ?
        LIMIT 1
      """,
      params: [userId, category, "%" + content.substring(0, 30) + "%"]
    })
    RETURN result.rows.length > 0 ? mapDbRowToMemory(result.rows[0]) : null
  END FUNCTION

  FUNCTION invalidate(db, memoryId):
    // TEST: Sets is_active to 0
    // TEST: Updates updated_at timestamp
    AWAIT db.execute({
      sql: """
        UPDATE memories
        SET is_active = 0, updated_at = datetime('now')
        WHERE id = ?
      """,
      params: [memoryId]
    })
  END FUNCTION

  FUNCTION updateConfidence(db, memoryId, newConfidence):
    // TEST: Updates confidence value
    // TEST: Clamps confidence to [0.0, 1.0]
    clamped = MAX(0.0, MIN(1.0, newConfidence))
    AWAIT db.execute({
      sql: """
        UPDATE memories
        SET confidence = ?, updated_at = datetime('now')
        WHERE id = ?
      """,
      params: [clamped, memoryId]
    })
  END FUNCTION

  FUNCTION markRecalled(db, memoryId):
    // TEST: Increments recall_count
    // TEST: Updates last_recalled_at
    AWAIT db.execute({
      sql: """
        UPDATE memories
        SET recall_count = recall_count + 1,
            last_recalled_at = datetime('now'),
            updated_at = datetime('now')
        WHERE id = ?
      """,
      params: [memoryId]
    })
  END FUNCTION

END MODULE
```

---

## 5.8 Emotional State Detection

```
FUNCTION detectAndSaveEmotion(db, config, userId, sessionId, userMessage):
  // TEST: Detects emotion from user message
  // TEST: Saves emotional state to database
  // TEST: Handles detection failure gracefully

  TRY:
    detected = AWAIT detectEmotionWithLLM(config, userMessage.content)

    IF detected IS NOT null:
      AWAIT emotionalStateRepository.create(db, {
        userId: userId,
        sessionId: sessionId,
        emotion: detected.emotion,
        intensity: detected.intensity,
        detectedAt: NOW(),
        sourceMessageId: userMessage.id,
      })
    END IF
  CATCH error:
    LOG WARN "Emotion detection failed (non-fatal): " + error.message
  END TRY
END FUNCTION

FUNCTION detectEmotionWithLLM(config, userText) -> { emotion, intensity } | null:
  // TEST: Returns valid EmotionType and intensity
  // TEST: Returns null for neutral/unclear messages
  // TEST: Handles LLM parsing errors

  prompt = """
    Analyze the emotional tone of this message and return a JSON object:
    { "emotion": "happy|sad|angry|anxious|neutral|excited", "intensity": 0.0-1.0 }
    If the message is neutral or unclear, return: { "emotion": "neutral", "intensity": 0.1 }

    MESSAGE: {userText}
  """

  TRY:
    client = NEW Anthropic({ apiKey: config.anthropicApiKey })
    response = AWAIT client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 100,
      messages: [{ role: "user", content: prompt }]
    })

    parsed = JSON.parse(response.content[0].text)
    VALIDATE parsed.emotion IN VALID_EMOTIONS
    VALIDATE 0.0 <= parsed.intensity <= 1.0

    RETURN parsed
  CATCH:
    RETURN null
  END TRY
END FUNCTION
```

---

## 5.9 Contradiction Detection

```
FUNCTION isContradiction(existingMemory: Memory, newExtracted: ExtractedMemory) -> boolean:
  // TEST: Same category + different content = contradiction
  // TEST: Same category + similar content = not contradiction (reinforcement)
  // TEST: Different category = not contradiction

  IF existingMemory.category !== newExtracted.category:
    RETURN false
  END IF

  // Simple heuristic: if content shares < 50% words, likely contradiction
  existingWords = SET(existingMemory.content.toLowerCase().split(" "))
  newWords = SET(newExtracted.content.toLowerCase().split(" "))

  intersection = existingWords.INTERSECT(newWords)
  similarity = intersection.size / MAX(existingWords.size, newWords.size)

  RETURN similarity < 0.5
END FUNCTION
```

---

## 5.10 Session Summary Generation

```
FUNCTION generateSessionSummary(messages: Message[]) -> string:
  // TEST: Returns a concise summary of the conversation
  // TEST: Handles empty message array
  // TEST: Summary is under 200 characters

  IF messages.length === 0:
    RETURN "Empty session."
  END IF

  // Build a condensed transcript
  transcript = messages.MAP(m => m.role + ": " + m.content).JOIN("\n")

  // Use LLM to generate summary (lightweight call)
  prompt = """
    Summarize this conversation in 1-2 sentences (max 200 chars), in the
    conversation's language:
    {transcript}
  """

  TRY:
    // (LLM call with minimal tokens)
    response = AWAIT callLLM(prompt, maxTokens: 100)
    RETURN response.text.SLICE(0, 200)
  CATCH:
    RETURN "Session with " + messages.length + " messages."
  END TRY
END FUNCTION
```
