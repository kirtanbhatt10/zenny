# Conversation Storage & Summarization

## Overview

This module provides conversation summarization and storage functionality using Cohere AI. Conversations are automatically summarized to save storage space (typically 70-90% compression).

## Features

- **Automatic Summarization**: Uses Cohere API to summarize conversations
- **Storage Efficiency**: Reduces conversation size by 70-90%
- **Emotion Tracking**: Captures emotion trends throughout the conversation
- **Topic Extraction**: Automatically extracts key topics discussed
- **JSON File Storage**: Simple file-based storage (easy to migrate to database)

## API Endpoints

### Save Conversation
```http
POST /api/conversations/save
Content-Type: application/json

{
  "conversationHistory": [
    { "role": "user", "text": "I'm feeling anxious", "timestamp": "2025-01-15T10:00:00Z" },
    { "role": "assistant", "text": "I understand...", "timestamp": "2025-01-15T10:00:05Z" }
  ],
  "sessionId": "session_123",
  "userId": "user_456" // optional
}
```

**Response:**
```json
{
  "success": true,
  "conversation": {
    "sessionId": "session_123",
    "summary": "User discussed anxiety about...",
    "keyTopics": ["anxiety", "stress"],
    "emotionTrend": {
      "start": -0.6,
      "end": -0.2,
      "average": -0.4
    },
    "messageCount": 24,
    "sessionDuration": 15,
    "originalSize": 6144,
    "summarizedSize": 1228,
    "compressionRatio": 80.0
  }
}
```

### Get Conversation
```http
GET /api/conversations/:sessionId
```

### Get User Conversations
```http
GET /api/conversations/user/:userId
```

### Get All Conversations
```http
GET /api/conversations?limit=10&offset=0
```

### Get Storage Statistics
```http
GET /api/conversations/stats
```

**Response:**
```json
{
  "stats": {
    "totalConversations": 150,
    "totalOriginalSize": 921600,
    "totalSummarizedSize": 184320,
    "averageCompression": 80.0,
    "totalOriginalSizeMB": "0.88",
    "totalSummarizedSizeMB": "0.18",
    "spaceSavedMB": "0.70",
    "spaceSavedPercentage": "80.0"
  }
}
```

### Delete Conversation
```http
DELETE /api/conversations/:sessionId
```

## Usage Example

```typescript
import { ConversationSummarizer } from "./fusion-engine/conversationSummarizer.js";
import { getConversationStorage } from "./storage/conversationStorage.js";

// Summarize conversation
const summarizer = new ConversationSummarizer();
const summary = await summarizer.summarizeConversation(
  conversationHistory,
  "session_123",
  "user_456"
);

// Save to storage
const storage = getConversationStorage();
const saved = await storage.saveConversation(summary);

console.log(`Saved with ${saved.compressionRatio}% compression`);
```

## Storage Location

Conversations are stored in: `server/data/conversations/conversations.json`

This directory is automatically created on first use and is excluded from git.

## Compression Example

- **Original**: 6KB conversation
- **Summarized**: ~1.2KB (80% compression)
- **Savings**: 4.8KB per conversation

For 1000 conversations:
- Original: 6MB
- Summarized: 1.2MB
- **Total Savings: 4.8MB**

## Notes

- Summarization uses Cohere's `summarize` endpoint with fallback to `chat` endpoint
- Emotion analysis samples first, middle, and last messages for efficiency
- Key topics are extracted using keyword matching
- Storage is file-based but can be easily migrated to a database

