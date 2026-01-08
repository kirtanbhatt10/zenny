// Gemini Agent
import { GoogleGenerativeAI } from "@google/generative-ai";

export interface AgentResponse {
  text: string;
  confidence: number;
  responseTime: number;
  model: string;
}

export class GeminiAgent {
  private client: GoogleGenerativeAI | null = null;
  private reliability: number = 0.82;

  constructor() {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (apiKey) {
      this.client = new GoogleGenerativeAI(apiKey);
    }
  }

  async generate(message: string, history: Array<{ role: string; text: string }>): Promise<AgentResponse> {
    const startTime = Date.now();

    if (!this.client) {
      return {
        text: "Gemini agent not configured. Please set GOOGLE_API_KEY.",
        confidence: 0,
        responseTime: Date.now() - startTime,
        model: "gemini-pro",
      };
    }

    try {
      const model = this.client.getGenerativeModel({ model: "gemini-pro" });

      // Build conversation history
      let conversationHistory = "";
      for (const h of history) {
        conversationHistory += `${h.role === "user" ? "User" : "Assistant"}: ${h.text}\n`;
      }

      const prompt = `${conversationHistory}User: ${message}\nAssistant:`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      const responseTime = Date.now() - startTime;

      this.reliability = Math.min(0.95, this.reliability + 0.01);

      return {
        text,
        confidence: 0.83,
        responseTime,
        model: "gemini-pro",
      };
    } catch (error: any) {
      console.error("Gemini agent error:", error);
      this.reliability = Math.max(0.5, this.reliability - 0.1);
      return {
        text: "I'm experiencing some issues. Please try again.",
        confidence: 0.3,
        responseTime: Date.now() - startTime,
        model: "gemini-pro",
      };
    }
  }

  getReliability(): number {
    return this.reliability;
  }
}

