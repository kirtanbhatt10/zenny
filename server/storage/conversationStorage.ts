import * as fs from "fs/promises";
import * as path from "path";
import { ConversationSummary } from "../fusion-engine/conversationSummarizer.js";

const STORAGE_DIR = path.join(process.cwd(), "data", "conversations");
const STORAGE_FILE = path.join(STORAGE_DIR, "conversations.json");

export interface StoredConversation extends ConversationSummary {
  id: string;
  createdAt: string;
}

export class ConversationStorage {
  private conversations: Map<string, StoredConversation> = new Map();

  constructor() {
    this.initializeStorage();
  }

  /**
   * Initialize storage directory and load existing conversations
   */
  private async initializeStorage(): Promise<void> {
    try {
      // Create data directory if it doesn't exist
      await fs.mkdir(STORAGE_DIR, { recursive: true });

      // Load existing conversations
      try {
        const data = await fs.readFile(STORAGE_FILE, "utf-8");
        const conversations: StoredConversation[] = JSON.parse(data);
        
        for (const conv of conversations) {
          this.conversations.set(conv.sessionId, conv);
        }
        
        console.log(`Loaded ${conversations.length} conversations from storage`);
      } catch (error: any) {
        // File doesn't exist yet, that's okay
        if (error.code !== "ENOENT") {
          console.error("Error loading conversations:", error);
        }
      }
    } catch (error: any) {
      console.error("Error initializing storage:", error);
    }
  }

  /**
   * Save a conversation summary
   */
  async saveConversation(summary: ConversationSummary): Promise<StoredConversation> {
    const stored: StoredConversation = {
      ...summary,
      id: summary.sessionId,
      createdAt: summary.timestamp.toISOString(),
    };

    this.conversations.set(summary.sessionId, stored);
    await this.persistToFile();

    console.log(`Saved conversation ${summary.sessionId} (${summary.compressionRatio.toFixed(1)}% compression)`);
    return stored;
  }

  /**
   * Get a conversation by session ID
   */
  async getConversation(sessionId: string): Promise<StoredConversation | null> {
    return this.conversations.get(sessionId) || null;
  }

  /**
   * Get all conversations for a user
   */
  async getUserConversations(userId: string): Promise<StoredConversation[]> {
    return Array.from(this.conversations.values())
      .filter(conv => conv.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Get all conversations (with pagination)
   */
  async getAllConversations(limit?: number, offset?: number): Promise<StoredConversation[]> {
    const all = Array.from(this.conversations.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    if (limit !== undefined) {
      const start = offset || 0;
      return all.slice(start, start + limit);
    }

    return all;
  }

  /**
   * Delete a conversation
   */
  async deleteConversation(sessionId: string): Promise<boolean> {
    const deleted = this.conversations.delete(sessionId);
    if (deleted) {
      await this.persistToFile();
    }
    return deleted;
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(): Promise<{
    totalConversations: number;
    totalOriginalSize: number;
    totalSummarizedSize: number;
    averageCompression: number;
  }> {
    const conversations = Array.from(this.conversations.values());
    
    const totalOriginalSize = conversations.reduce((sum, conv) => sum + conv.originalSize, 0);
    const totalSummarizedSize = conversations.reduce((sum, conv) => sum + conv.summarizedSize, 0);
    const averageCompression = conversations.length > 0
      ? conversations.reduce((sum, conv) => sum + conv.compressionRatio, 0) / conversations.length
      : 0;

    return {
      totalConversations: conversations.length,
      totalOriginalSize,
      totalSummarizedSize,
      averageCompression: Math.round(averageCompression * 100) / 100,
    };
  }

  /**
   * Persist conversations to file
   */
  private async persistToFile(): Promise<void> {
    try {
      const conversations = Array.from(this.conversations.values());
      await fs.writeFile(STORAGE_FILE, JSON.stringify(conversations, null, 2), "utf-8");
    } catch (error: any) {
      console.error("Error persisting conversations to file:", error);
      throw error;
    }
  }
}

// Singleton instance
let storageInstance: ConversationStorage | null = null;

export function getConversationStorage(): ConversationStorage {
  if (!storageInstance) {
    storageInstance = new ConversationStorage();
  }
  return storageInstance;
}

