// DeepSeek Agent
import OpenAI from "openai";

export interface AgentResponse {
  text: string;
  confidence: number;
  responseTime: number;
  model: string;
}

export class DeepSeekAgent {
  private client: OpenAI | null = null;
  private reliability: number = 0.78;

  constructor() {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (apiKey) {
      this.client = new OpenAI({
        apiKey,
        baseURL: "https://api.deepseek.com",
      });
    }
  }

  async generate(message: string, history: Array<{ role: string; text: string }>): Promise<AgentResponse> {
    const startTime = Date.now();

    if (!this.client) {
      return {
        text: "DeepSeek agent not configured. Please set DEEPSEEK_API_KEY.",
        confidence: 0,
        responseTime: Date.now() - startTime,
        model: "deepseek-chat",
      };
    }

    try {
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        {
          role: "system",
          content: "You are a helpful, empathetic assistant.",
        },
      ];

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
        model: "deepseek-chat",
        messages,
        temperature: 0.7,
        max_tokens: 500,
      });

      const text = completion.choices[0]?.message?.content || "";
      const responseTime = Date.now() - startTime;

      this.reliability = Math.min(0.95, this.reliability + 0.01);

      return {
        text,
        confidence: 0.8,
        responseTime,
        model: "deepseek-chat",
      };
    } catch (error: any) {
      console.error("DeepSeek agent error:", error);
      this.reliability = Math.max(0.5, this.reliability - 0.1);
      return {
        text: "I'm having trouble processing that. Could you rephrase?",
        confidence: 0.3,
        responseTime: Date.now() - startTime,
        model: "deepseek-chat",
      };
    }
  }

  getReliability(): number {
    return this.reliability;
  }
}

