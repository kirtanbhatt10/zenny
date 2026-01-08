// Perplexity Agent
import OpenAI from "openai";

export interface AgentResponse {
  text: string;
  confidence: number;
  responseTime: number;
  model: string;
}

export class PerplexityAgent {
  private client: OpenAI | null = null;
  private reliability: number = 0.75;

  constructor() {
    const apiKey = process.env.PERPLEXITY_API_KEY;
    if (apiKey) {
      this.client = new OpenAI({
        apiKey,
        baseURL: "https://api.perplexity.ai",
      });
    }
  }

  async generate(message: string, history: Array<{ role: string; text: string }>): Promise<AgentResponse> {
    const startTime = Date.now();

    if (!this.client) {
      return {
        text: "Perplexity agent not configured. Please set PERPLEXITY_API_KEY.",
        confidence: 0,
        responseTime: Date.now() - startTime,
        model: "pplx-70b-online",
      };
    }

    try {
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];

      for (const h of history) {
        messages.push({
          role: h.role === "user" ? "user" : "assistant",
          content: h.text,
        });
      }

      messages.push({
        role: "user",
        content: message,
      });

      const completion = await this.client.chat.completions.create({
        model: "pplx-70b-online",
        messages,
        temperature: 0.7,
        max_tokens: 500,
      });

      const text = completion.choices[0]?.message?.content || "";
      const responseTime = Date.now() - startTime;

      this.reliability = Math.min(0.95, this.reliability + 0.01);

      return {
        text,
        confidence: 0.77,
        responseTime,
        model: "pplx-70b-online",
      };
    } catch (error: any) {
      console.error("Perplexity agent error:", error);
      this.reliability = Math.max(0.5, this.reliability - 0.1);
      return {
        text: "I'm having some technical difficulties. Please try again.",
        confidence: 0.3,
        responseTime: Date.now() - startTime,
        model: "pplx-70b-online",
      };
    }
  }

  getReliability(): number {
    return this.reliability;
  }
}

