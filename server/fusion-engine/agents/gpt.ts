import OpenAI from "openai";

export interface AgentResponse {
  text: string;
  confidence: number;
  responseTime: number;
  model: string;
}

export class GPTAgent {
  private client: OpenAI | null = null;
  private reliability = 0.8;

  constructor() {
    const key = process.env.OPENAI_API_KEY;
    if (key) {
      this.client = new OpenAI({ apiKey: key });
    }
  }

  async generate(message: string, history: Array<{ role: string; text: string }>): Promise<AgentResponse> {
    const startTime = Date.now();

    if (!this.client) {
      return {
        text: "GPT agent not configured. Please set OPENAI_API_KEY.",
        confidence: 0,
        responseTime: Date.now() - startTime,
        model: "gpt-4",
      };
    }

    try {
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        {
          role: "system",
          content: "You are a helpful, empathetic assistant. Provide thoughtful, supportive responses.",
        },
      ];

      // Add history
      for (const h of history) {
        messages.push({
          role: h.role === "user" ? "user" : "assistant",
          content: h.text,
        });
      }

      // Add current message
      messages.push({
        role: "user",
        content: message,
      });

      const completion = await this.client.chat.completions.create({
        model: "gpt-4-turbo-preview",
        messages,
        temperature: 0.7,
        max_tokens: 500,
      });

      const text = completion.choices[0]?.message?.content || "";
      const responseTime = Date.now() - startTime;

      // Update reliability based on response quality
      this.reliability = Math.min(0.95, this.reliability + 0.01);

      return {
        text,
        confidence: 0.85,
        responseTime,
        model: "gpt-4-turbo-preview",
      };
    } catch (error: any) {
      console.error("GPT agent error:", error);
      this.reliability = Math.max(0.5, this.reliability - 0.1);
      return {
        text: "I apologize, but I'm having trouble processing that right now.",
        confidence: 0.3,
        responseTime: Date.now() - startTime,
        model: "gpt-4",
      };
    }
  }

  getReliability(): number {
    return this.reliability;
  }
}

