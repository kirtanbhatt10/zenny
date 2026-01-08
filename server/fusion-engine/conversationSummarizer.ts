import { CohereAgent } from "./agents/cohere.js";

export interface ConversationMessage {
  role: string;
  text: string;
  timestamp?: Date;
}

export interface ConversationSummary {
  sessionId: string;
  userId?: string;
  summary: string;
  keyTopics: string[];
  emotionTrend: {
    start: number;
    end: number;
    average: number;
  };
  messageCount: number;
  sessionDuration: number; // in minutes
  timestamp: Date;
  originalSize: number; // in bytes
  summarizedSize: number; // in bytes
  compressionRatio: number; // percentage
}

export class ConversationSummarizer {
  private cohere: CohereAgent;

  constructor() {
    this.cohere = new CohereAgent();
  }

  /**
   * Summarize a conversation using Cohere
   * @param conversationHistory Array of conversation messages
   * @param sessionId Unique session identifier
   * @param userId Optional user identifier
   * @returns ConversationSummary object
   */
  async summarizeConversation(
    conversationHistory: ConversationMessage[],
    sessionId: string,
    userId?: string
  ): Promise<ConversationSummary> {
    if (!conversationHistory || conversationHistory.length === 0) {
      throw new Error("Conversation history is empty");
    }

    // Calculate original size
    const originalText = JSON.stringify(conversationHistory);
    const originalSize = Buffer.byteLength(originalText, 'utf8');

    // Get timestamps for duration calculation
    const firstMessage = conversationHistory[0];
    const lastMessage = conversationHistory[conversationHistory.length - 1];
    const startTime = firstMessage.timestamp ? new Date(firstMessage.timestamp) : new Date(Date.now() - conversationHistory.length * 60000);
    const endTime = lastMessage.timestamp ? new Date(lastMessage.timestamp) : new Date();
    const sessionDuration = Math.round((endTime.getTime() - startTime.getTime()) / 60000); // minutes

    // Build conversation text for summarization
    const conversationText = conversationHistory
      .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.text}`)
      .join('\n\n');

    // Analyze emotions for trend
    const userMessages = conversationHistory.filter(msg => msg.role === 'user');
    const emotionScores: number[] = [];

    // Get sentiment for user messages (sample first, middle, last for efficiency)
    const sampleMessages = [
      userMessages[0],
      userMessages[Math.floor(userMessages.length / 2)],
      userMessages[userMessages.length - 1]
    ].filter(Boolean);

    for (const msg of sampleMessages) {
      const sentiment = await this.cohere.analyzeSentiment(msg.text);
      emotionScores.push(sentiment.score);
    }

    const startEmotion = emotionScores[0] || 0;
    const endEmotion = emotionScores[emotionScores.length - 1] || 0;
    const averageEmotion = emotionScores.reduce((a, b) => a + b, 0) / emotionScores.length || 0;

    // Extract key topics (simple keyword extraction)
    const keyTopics = this.extractKeyTopics(conversationText);

    // Create summarization prompt
    const summaryPrompt = this.createSummaryPrompt(conversationText, emotionScores);

    // Use Cohere to generate summary
    const summary = await this.generateSummary(summaryPrompt);

    // Calculate summarized size
    const summarizedSize = Buffer.byteLength(summary, 'utf8');
    const compressionRatio = originalSize > 0 ? ((originalSize - summarizedSize) / originalSize) * 100 : 0;

    return {
      sessionId,
      userId,
      summary,
      keyTopics,
      emotionTrend: {
        start: startEmotion,
        end: endEmotion,
        average: averageEmotion,
      },
      messageCount: conversationHistory.length,
      sessionDuration,
      timestamp: new Date(),
      originalSize,
      summarizedSize,
      compressionRatio: Math.round(compressionRatio * 100) / 100, // Round to 2 decimal places
    };
  }

  /**
   * Generate summary using Cohere API
   */
  private async generateSummary(prompt: string): Promise<string> {
    const apiKey = process.env.COHERE_API_KEY;
    if (!apiKey) {
      throw new Error("Cohere API key not configured");
    }

    try {
      // Use Cohere's summarize endpoint or chat endpoint
      const res = await fetch("https://api.cohere.com/v1/summarize", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: prompt,
          model: "command",
          length: "medium", // short, medium, long
          format: "paragraph",
          extractiveness: "medium", // low, medium, high
          temperature: 0.3,
        }),
      });

      if (!res.ok) {
        // Fallback to chat API if summarize endpoint fails
        return await this.generateSummaryViaChat(prompt);
      }

      const data = await res.json() as { summary?: string };
      return data.summary || await this.generateSummaryViaChat(prompt);
    } catch (error: any) {
      console.error("Cohere summarize error:", error?.message || error);
      // Fallback to chat API
      return await this.generateSummaryViaChat(prompt);
    }
  }

  /**
   * Fallback: Generate summary using Cohere Chat API
   */
  private async generateSummaryViaChat(text: string): Promise<string> {
    const apiKey = process.env.COHERE_API_KEY;
    if (!apiKey) {
      throw new Error("Cohere API key not configured");
    }

    const summaryInstruction = `Summarize the following conversation in 2-3 concise sentences. Focus on:
1. Main topics discussed
2. User's emotional state and concerns
3. Key advice or insights shared
4. Overall outcome or resolution

Conversation:
${text.substring(0, 8000)}`; // Limit to 8000 chars for API

    try {
      const res = await fetch("https://api.cohere.com/v1/chat", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "command-r-plus-08-2024",
          message: summaryInstruction,
          temperature: 0.3,
          max_tokens: 200,
        }),
      });

      if (!res.ok) {
        throw new Error(`Cohere API error: ${res.status}`);
      }

      const data = await res.json() as { text?: string };
      return data.text || "Summary unavailable";
    } catch (error: any) {
      console.error("Cohere chat summarization error:", error?.message || error);
      // Final fallback: simple extraction
      return this.createSimpleSummary(text);
    }
  }

  /**
   * Create a simple summary as final fallback
   */
  private createSimpleSummary(text: string): string {
    const sentences = text.split(/[.!?]\s+/).filter(s => s.length > 20);
    const keySentences = sentences.slice(0, 3).join(". ");
    return keySentences + (keySentences ? "." : "Conversation summary unavailable.");
  }

  /**
   * Extract key topics from conversation
   */
  private extractKeyTopics(text: string): string[] {
    const lowerText = text.toLowerCase();
    const commonTopics = [
      'anxiety', 'stress', 'depression', 'happiness', 'sadness', 'anger',
      'fear', 'worry', 'excitement', 'calm', 'peaceful', 'overwhelmed',
      'work', 'job', 'career', 'school', 'study', 'exam', 'presentation',
      'relationship', 'family', 'friend', 'love', 'breakup', 'conflict',
      'health', 'sleep', 'exercise', 'diet', 'meditation', 'therapy',
      'goal', 'plan', 'future', 'past', 'memory', 'decision'
    ];

    const foundTopics: string[] = [];
    for (const topic of commonTopics) {
      if (lowerText.includes(topic) && !foundTopics.includes(topic)) {
        foundTopics.push(topic);
      }
    }

    return foundTopics.slice(0, 5); // Return top 5 topics
  }

  /**
   * Create summary prompt with context
   */
  private createSummaryPrompt(conversationText: string, emotionScores: number[]): string {
    const avgEmotion = emotionScores.reduce((a, b) => a + b, 0) / emotionScores.length || 0;
    const emotionLabel = avgEmotion > 0.3 ? 'positive' : avgEmotion < -0.3 ? 'negative' : 'neutral';

    return `The following is a conversation between a user and a wellness AI assistant. 

Emotional context: The user's overall emotional state during this conversation was ${emotionLabel} (score: ${avgEmotion.toFixed(2)}).

Conversation:
${conversationText.substring(0, 10000)}`; // Limit to 10000 chars
  }
}

