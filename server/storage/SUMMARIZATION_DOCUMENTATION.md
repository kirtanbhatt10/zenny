# Conversation Summarization - Complete Documentation

## Overview

Zenny uses Cohere AI to automatically summarize conversations, reducing storage space by 70-90% while preserving key insights, emotional trends, and important information. This document explains the complete summarization system.

## Table of Contents

1. [Architecture](#architecture)
2. [Files Required](#files-required)
3. [Core Logic](#core-logic)
4. [Complete Flow](#complete-flow)
5. [API Integration](#api-integration)
6. [Storage Structure](#storage-structure)
7. [Compression Details](#compression-details)
8. [Error Handling](#error-handling)
9. [Usage Examples](#usage-examples)

---

## Architecture

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                    SUMMARIZATION SYSTEM                       │
└─────────────────────────────────────────────────────────────┘

┌──────────────────┐      ┌──────────────────────┐      ┌──────────────┐
│  API Endpoint    │─────▶│ Conversation         │─────▶│   Cohere     │
│  /api/conversations/save││ Summarizer          │      │   API        │
└──────────────────┘      └──────────────────────┘      └──────────────┘
         │                           │                            │
         │                           │                            │
         ▼                           ▼                            ▼
┌──────────────────┐      ┌──────────────────────┐      ┌──────────────┐
│ Conversation     │      │ Emotion Analysis     │      │ Summary      │
│ Storage          │      │ & Topic Extraction   │      │ Generation   │
└──────────────────┘      └──────────────────────┘      └──────────────┘
         │
         ▼
┌──────────────────┐
│ JSON File Storage│
│ conversations.json│
└──────────────────┘
```

---

## Files Required

### 1. Core Summarization Logic

**File:** `server/fusion-engine/conversationSummarizer.ts`

**Purpose:** Main summarization engine that handles all summarization logic.

**Key Components:**
- `ConversationSummarizer` class
- `summarizeConversation()` - Main method
- `generateSummary()` - Cohere API integration
- `generateSummaryViaChat()` - Fallback method
- `createSimpleSummary()` - Last resort fallback
- `extractKeyTopics()` - Topic extraction
- `createSummaryPrompt()` - Prompt building

**Dependencies:**
- `CohereAgent` from `./agents/cohere.js`
- Cohere API key from environment variables

### 2. Storage Management

**File:** `server/storage/conversationStorage.ts`

**Purpose:** Handles storage, retrieval, and management of summarized conversations.

**Key Components:**
- `ConversationStorage` class
- `saveConversation()` - Save summary
- `getConversation()` - Get by session ID
- `getUserConversations()` - Get user's conversations
- `getAllConversations()` - Get all with pagination
- `getStorageStats()` - Storage statistics
- `deleteConversation()` - Delete conversation

**Storage Location:**
- Directory: `server/data/conversations/`
- File: `conversations.json`
- Auto-created on first use

### 3. API Endpoints

**File:** `server/index.ts`

**Purpose:** Exposes REST API endpoints for summarization.

**Endpoints:**
- `POST /api/conversations/save` - Save summarized conversation
- `GET /api/conversations/:sessionId` - Get conversation by ID
- `GET /api/conversations/user/:userId` - Get user's conversations
- `GET /api/conversations` - Get all conversations (pagination)
- `GET /api/conversations/stats` - Storage statistics
- `DELETE /api/conversations/:sessionId` - Delete conversation

**Dependencies:**
- `ConversationSummarizer` from `./fusion-engine/conversationSummarizer.js`
- `getConversationStorage` from `./storage/conversationStorage.js`

### 4. Supporting Files

**File:** `server/fusion-engine/agents/cohere.ts`

**Purpose:** Cohere agent used for sentiment analysis during summarization.

**Used For:**
- Emotion trend analysis (analyzeSentiment method)
- Sentiment scoring for first, middle, last messages

---

## Core Logic

### 1. Summarization Process

```typescript
async summarizeConversation(
  conversationHistory: ConversationMessage[],
  sessionId: string,
  userId?: string
): Promise<ConversationSummary>
```

**Steps:**

1. **Validation**
   - Check if conversation history is not empty
   - Validate session ID

2. **Size Calculation**
   ```typescript
   const originalText = JSON.stringify(conversationHistory);
   const originalSize = Buffer.byteLength(originalText, 'utf8');
   ```

3. **Duration Calculation**
   ```typescript
   const startTime = firstMessage.timestamp;
   const endTime = lastMessage.timestamp;
   const sessionDuration = (endTime - startTime) / 60000; // minutes
   ```

4. **Text Building**
   ```typescript
   const conversationText = conversationHistory
     .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.text}`)
     .join('\n\n');
   ```

5. **Emotion Trend Analysis**
   ```typescript
   // Sample first, middle, last messages
   const sampleMessages = [
     userMessages[0],
     userMessages[Math.floor(userMessages.length / 2)],
     userMessages[userMessages.length - 1]
   ];
   
   // Get sentiment for each
   for (const msg of sampleMessages) {
     const sentiment = await cohere.analyzeSentiment(msg.text);
     emotionScores.push(sentiment.score);
   }
   
   // Calculate trend
   const startEmotion = emotionScores[0];
   const endEmotion = emotionScores[2];
   const averageEmotion = average(emotionScores);
   ```

6. **Topic Extraction**
   ```typescript
   const keyTopics = extractKeyTopics(conversationText);
   // Returns top 5 topics from predefined list
   ```

7. **Summary Generation**
   ```typescript
   const summaryPrompt = createSummaryPrompt(conversationText, emotionScores);
   const summary = await generateSummary(summaryPrompt);
   ```

8. **Compression Calculation**
   ```typescript
   const summarizedSize = Buffer.byteLength(summary, 'utf8');
   const compressionRatio = ((originalSize - summarizedSize) / originalSize) * 100;
   ```

### 2. Summary Generation Methods

#### Primary Method: Cohere Summarize API

```typescript
POST https://api.cohere.com/v1/summarize
{
  "text": summaryPrompt,
  "model": "command",
  "length": "medium",        // short, medium, long
  "format": "paragraph",
  "extractiveness": "medium", // low, medium, high
  "temperature": 0.3
}
```

**Parameters:**
- `text`: Full conversation with emotional context
- `model`: "command" (Cohere's summarization model)
- `length`: "medium" (2-3 sentences)
- `format`: "paragraph" (continuous text)
- `extractiveness`: "medium" (balance between extraction and generation)
- `temperature`: 0.3 (low for consistent summaries)

#### Fallback Method 1: Cohere Chat API

If summarize endpoint fails:

```typescript
POST https://api.cohere.com/v1/chat
{
  "model": "command-r-plus-08-2024",
  "message": "Summarize the following conversation in 2-3 concise sentences...",
  "temperature": 0.3,
  "max_tokens": 200
}
```

#### Fallback Method 2: Simple Extraction

If all APIs fail:

```typescript
// Extract first 3 sentences from conversation
const sentences = text.split(/[.!?]\s+/).filter(s => s.length > 20);
const keySentences = sentences.slice(0, 3).join(". ");
```

### 3. Topic Extraction Logic

```typescript
private extractKeyTopics(text: string): string[]
```

**Process:**
1. Convert text to lowercase
2. Check against predefined topic list:
   - Emotions: anxiety, stress, depression, happiness, sadness, anger, fear, worry
   - Life areas: work, job, career, school, study, exam, presentation
   - Relationships: relationship, family, friend, love, breakup, conflict
   - Health: health, sleep, exercise, diet, meditation, therapy
   - General: goal, plan, future, past, memory, decision
3. Return top 5 matching topics

### 4. Prompt Building

```typescript
private createSummaryPrompt(conversationText: string, emotionScores: number[]): string
```

**Structure:**
```
The following is a conversation between a user and a wellness AI assistant. 

Emotional context: The user's overall emotional state during this conversation was [positive/negative/neutral] (score: [score]).

Conversation:
[Full conversation text - limited to 10000 characters]
```

**Purpose:**
- Provides context to Cohere about emotional state
- Helps generate more accurate summaries
- Limits text to 10000 chars for API constraints

---

## Complete Flow

### Step-by-Step Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    SUMMARIZATION FLOW                        │
└─────────────────────────────────────────────────────────────┘

[1] API Request
    │
    │ POST /api/conversations/save
    │ {
    │   conversationHistory: [...],
    │   sessionId: "session_123",
    │   userId: "user_456"
    │ }
    │
    ▼
[2] Validation
    │
    │ ✓ Check conversationHistory not empty
    │ ✓ Check sessionId provided
    │
    ▼
[3] Initialize Summarizer
    │
    │ new ConversationSummarizer()
    │ → Creates CohereAgent instance
    │
    ▼
[4] Calculate Original Size
    │
    │ originalText = JSON.stringify(conversationHistory)
    │ originalSize = Buffer.byteLength(originalText)
    │ Example: 6144 bytes (6KB)
    │
    ▼
[5] Calculate Session Duration
    │
    │ startTime = firstMessage.timestamp
    │ endTime = lastMessage.timestamp
    │ duration = (endTime - startTime) / 60000
    │ Example: 15 minutes
    │
    ▼
[6] Build Conversation Text
    │
    │ conversationText = messages.map(msg => 
    │   `${role}: ${text}`
    │ ).join('\n\n')
    │
    │ Example:
    │ "User: I'm feeling anxious...
    │ Assistant: I understand...
    │ User: What can I do?
    │ Assistant: Here are some strategies..."
    │
    ▼
[7] Analyze Emotion Trend
    │
    │ userMessages = filter(user messages)
    │ sampleMessages = [first, middle, last]
    │
    │ For each sample:
    │   sentiment = await cohere.analyzeSentiment(text)
    │   emotionScores.push(sentiment.score)
    │
    │ startEmotion = emotionScores[0]    // -0.6
    │ endEmotion = emotionScores[2]     // -0.2
    │ averageEmotion = average(scores)  // -0.4
    │
    ▼
[8] Extract Key Topics
    │
    │ topics = extractKeyTopics(conversationText)
    │ → Checks against predefined topic list
    │ → Returns top 5 matches
    │ Example: ["anxiety", "presentation", "stress"]
    │
    ▼
[9] Create Summary Prompt
    │
    │ prompt = `
    │ The following is a conversation...
    │ 
    │ Emotional context: The user's overall emotional state 
    │ was negative (score: -0.40).
    │ 
    │ Conversation:
    │ ${conversationText.substring(0, 10000)}
    │ `
    │
    ▼
[10] Generate Summary (Primary Method)
     │
     │ Try: Cohere Summarize API
     │ POST https://api.cohere.com/v1/summarize
     │ {
     │   text: prompt,
     │   model: "command",
     │   length: "medium",
     │   format: "paragraph",
     │   extractiveness: "medium",
     │   temperature: 0.3
     │ }
     │
     │ Response: {
     │   summary: "User discussed anxiety about upcoming 
     │            presentation. Explored breathing techniques 
     │            and preparation strategies. Emotion improved 
     │            from -0.6 to -0.2 during session."
     │ }
     │
     │ If fails → [11] Fallback Method 1
     │
     ▼
[11] Fallback Method 1 (If Primary Fails)
     │
     │ Try: Cohere Chat API
     │ POST https://api.cohere.com/v1/chat
     │ {
     │   model: "command-r-plus-08-2024",
     │   message: "Summarize the following conversation...",
     │   temperature: 0.3,
     │   max_tokens: 200
     │ }
     │
     │ If fails → [12] Fallback Method 2
     │
     ▼
[12] Fallback Method 2 (If All APIs Fail)
     │
     │ Simple extraction:
     │ sentences = text.split(/[.!?]\s+/)
     │ summary = sentences.slice(0, 3).join(". ")
     │
     ▼
[13] Calculate Compression
     │
     │ summarizedSize = Buffer.byteLength(summary)
     │ compressionRatio = ((originalSize - summarizedSize) / originalSize) * 100
     │
     │ Example:
     │ originalSize: 6144 bytes
     │ summarizedSize: 1228 bytes
     │ compressionRatio: 80.0%
     │
     ▼
[14] Create Summary Object
     │
     │ {
     │   sessionId: "session_123",
     │   userId: "user_456",
     │   summary: "User discussed anxiety...",
     │   keyTopics: ["anxiety", "presentation", "stress"],
     │   emotionTrend: {
     │     start: -0.6,
     │     end: -0.2,
     │     average: -0.4
     │   },
     │   messageCount: 24,
     │   sessionDuration: 15,
     │   originalSize: 6144,
     │   summarizedSize: 1228,
     │   compressionRatio: 80.0,
     │   timestamp: "2025-01-15T10:30:00Z"
     │ }
     │
     ▼
[15] Save to Storage
     │
     │ storage.saveConversation(summary)
     │ → Adds to in-memory Map
     │ → Persists to conversations.json
     │
     ▼
[16] Return Response
     │
     │ {
     │   success: true,
     │   conversation: { ...summary },
     │   message: "Conversation saved successfully. Compression: 80.0%"
     │ }
```

---

## API Integration

### Request Format

```http
POST /api/conversations/save
Content-Type: application/json

{
  "conversationHistory": [
    {
      "role": "user",
      "text": "I'm feeling anxious about my presentation tomorrow",
      "timestamp": "2025-01-15T10:00:00Z"
    },
    {
      "role": "assistant",
      "text": "I understand that feeling anxious...",
      "timestamp": "2025-01-15T10:00:05Z"
    }
    // ... more messages
  ],
  "sessionId": "session_1234567890",
  "userId": "user_abc123"  // optional
}
```

### Response Format

```json
{
  "success": true,
  "conversation": {
    "sessionId": "session_1234567890",
    "userId": "user_abc123",
    "summary": "User discussed anxiety about upcoming presentation. Explored breathing techniques and preparation strategies. Emotion improved from -0.6 to -0.2 during session.",
    "keyTopics": ["anxiety", "presentation", "stress"],
    "emotionTrend": {
      "start": -0.6,
      "end": -0.2,
      "average": -0.4
    },
    "messageCount": 24,
    "sessionDuration": 15,
    "originalSize": 6144,
    "summarizedSize": 1228,
    "compressionRatio": 80.0,
    "timestamp": "2025-01-15T10:30:00Z",
    "id": "session_1234567890",
    "createdAt": "2025-01-15T10:30:00Z"
  },
  "message": "Conversation saved successfully. Compression: 80.0%"
}
```

### Error Response

```json
{
  "error": "Could not save conversation",
  "message": "Conversation history is required and must not be empty"
}
```

---

## Storage Structure

### File Location

```
server/
└── data/
    └── conversations/
        └── conversations.json
```

### JSON Structure

```json
[
  {
    "sessionId": "session_123",
    "userId": "user_456",
    "summary": "User discussed...",
    "keyTopics": ["anxiety", "presentation"],
    "emotionTrend": {
      "start": -0.6,
      "end": -0.2,
      "average": -0.4
    },
    "messageCount": 24,
    "sessionDuration": 15,
    "originalSize": 6144,
    "summarizedSize": 1228,
    "compressionRatio": 80.0,
    "timestamp": "2025-01-15T10:30:00Z",
    "id": "session_123",
    "createdAt": "2025-01-15T10:30:00Z"
  },
  // ... more conversations
]
```

### Storage Operations

**Save:**
```typescript
await storage.saveConversation(summary);
// → Adds to Map
// → Writes to conversations.json
```

**Retrieve:**
```typescript
// By session ID
const conversation = await storage.getConversation("session_123");

// By user ID
const conversations = await storage.getUserConversations("user_456");

// All conversations
const all = await storage.getAllConversations(limit, offset);
```

**Statistics:**
```typescript
const stats = await storage.getStorageStats();
// Returns: totalConversations, totalOriginalSize, 
//          totalSummarizedSize, averageCompression
```

---

## Compression Details

### Compression Calculation

```typescript
const originalSize = Buffer.byteLength(JSON.stringify(conversationHistory), 'utf8');
const summarizedSize = Buffer.byteLength(summary, 'utf8');
const compressionRatio = ((originalSize - summarizedSize) / originalSize) * 100;
```

### Typical Compression Rates

| Original Size | Summarized Size | Compression | Savings |
|--------------|-----------------|-------------|---------|
| 6 KB         | ~1.2 KB         | 80%         | 4.8 KB  |
| 10 KB        | ~2 KB           | 80%         | 8 KB    |
| 3 KB         | ~0.6 KB         | 80%         | 2.4 KB  |

**Range:** 70-90% compression typically achieved

### Example Calculation

```
Original Conversation:
- 24 messages
- Average 256 bytes per message
- Total: 6144 bytes (6 KB)

Summarized:
- 2-3 sentences
- ~400 bytes per sentence
- Total: 1228 bytes (1.2 KB)

Compression: ((6144 - 1228) / 6144) * 100 = 80.0%
Savings: 4916 bytes (4.8 KB)
```

---

## Error Handling

### Error Scenarios

1. **Empty Conversation History**
   ```typescript
   if (!conversationHistory || conversationHistory.length === 0) {
     throw new Error("Conversation history is empty");
   }
   ```

2. **Missing Session ID**
   ```typescript
   if (!sessionId || typeof sessionId !== "string") {
     return res.status(400).json({ error: "Session ID is required" });
   }
   ```

3. **Cohere API Failure**
   - Primary method fails → Try Chat API
   - Chat API fails → Use simple extraction
   - All fail → Return error

4. **Storage Failure**
   ```typescript
   try {
     await storage.saveConversation(summary);
   } catch (error) {
     console.error("Error saving conversation:", error);
     return res.status(500).json({ error: "Could not save conversation" });
   }
   ```

### Fallback Chain

```
Primary (Summarize API)
    ↓ (fails)
Fallback 1 (Chat API)
    ↓ (fails)
Fallback 2 (Simple Extraction)
    ↓ (fails)
Error Response
```

---

## Usage Examples

### Example 1: Basic Usage

```typescript
import { ConversationSummarizer } from "./fusion-engine/conversationSummarizer.js";
import { getConversationStorage } from "./storage/conversationStorage.js";

const summarizer = new ConversationSummarizer();
const storage = getConversationStorage();

const conversationHistory = [
  { role: "user", text: "I'm feeling anxious", timestamp: new Date() },
  { role: "assistant", text: "I understand...", timestamp: new Date() }
];

const summary = await summarizer.summarizeConversation(
  conversationHistory,
  "session_123",
  "user_456"
);

await storage.saveConversation(summary);
console.log(`Saved with ${summary.compressionRatio}% compression`);
```

### Example 2: API Call

```javascript
const response = await fetch('http://localhost:5000/api/conversations/save', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    conversationHistory: [
      { role: 'user', text: 'I feel anxious', timestamp: new Date() },
      { role: 'assistant', text: 'I understand...', timestamp: new Date() }
    ],
    sessionId: 'session_123',
    userId: 'user_456'
  })
});

const data = await response.json();
console.log(data.message); // "Conversation saved successfully. Compression: 80.0%"
```

### Example 3: Retrieve Conversations

```javascript
// Get user's conversations
const response = await fetch('http://localhost:5000/api/conversations/user/user_456');
const { conversations } = await response.json();

// Get specific conversation
const conv = await fetch('http://localhost:5000/api/conversations/session_123');
const { conversation } = await conv.json();

// Get storage statistics
const stats = await fetch('http://localhost:5000/api/conversations/stats');
const { stats: storageStats } = await stats.json();
```

---

## Key Features

### 1. Automatic Summarization
- Uses Cohere AI for intelligent summarization
- Preserves key insights and emotional context
- Reduces storage by 70-90%

### 2. Emotion Trend Tracking
- Analyzes first, middle, last messages
- Tracks emotional progression
- Provides start, end, and average emotion scores

### 3. Topic Extraction
- Automatically identifies key topics
- Uses predefined wellness-related topics
- Returns top 5 most relevant topics

### 4. Robust Error Handling
- Multiple fallback methods
- Graceful degradation
- Never fails completely

### 5. Efficient Storage
- JSON file-based storage
- Easy to migrate to database
- Automatic directory creation

### 6. Compression Tracking
- Calculates original and summarized sizes
- Tracks compression ratio
- Provides storage statistics

---

## Environment Variables

```env
# Required
COHERE_API_KEY=your_cohere_api_key_here

# Optional (for custom storage location)
# Storage defaults to: server/data/conversations/
```

---

## Dependencies

### External
- **Cohere API**: For summarization and sentiment analysis
- **Node.js fs/promises**: For file system operations

### Internal
- `server/fusion-engine/agents/cohere.ts`: Cohere agent for sentiment analysis

---

## Performance Considerations

### Optimization Strategies

1. **Efficient Sampling**: Only analyzes first, middle, last messages for emotion trend
2. **Text Limiting**: Limits conversation text to 10000 characters for API
3. **Timeout Handling**: Cohere API calls have built-in error handling
4. **In-Memory Caching**: Uses Map for fast lookups before file I/O

### Typical Performance

- **Summarization Time**: 2-5 seconds (depending on conversation length)
- **Storage Write**: <100ms
- **Compression**: 70-90% reduction
- **API Calls**: 1-3 calls (primary + fallbacks if needed)

---

## Future Enhancements

### Potential Improvements

1. **Automatic Triggering**: Auto-summarize after inactivity period
2. **Database Migration**: Move from JSON to database (PostgreSQL, MongoDB)
3. **Incremental Summarization**: Summarize old messages periodically
4. **Custom Topics**: Allow custom topic extraction based on user preferences
5. **Multi-language Support**: Summarize conversations in different languages
6. **Summary Quality Scoring**: Rate summary quality and improve if needed

---

## Troubleshooting

### Common Issues

**Issue:** Summarization fails with API error
- **Solution**: Check COHERE_API_KEY is set correctly
- **Fallback**: System automatically uses Chat API or simple extraction

**Issue:** Storage directory not created
- **Solution**: System auto-creates on first use
- **Check**: Verify write permissions in server directory

**Issue:** Low compression ratio
- **Cause**: Very short conversations or already concise text
- **Solution**: Normal for short conversations (<5 messages)

**Issue:** Missing emotion trends
- **Cause**: Less than 3 user messages
- **Solution**: System uses available messages, fills missing with 0

---

## License

Copyright (c) 2025 Zenny - All Rights Reserved

---

**Last Updated:** January 2025
**Version:** 1.0.0

