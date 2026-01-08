import { cleanText } from "../cleaner.js";

export interface AgentResponse {
  text: string;
  confidence: number;
  responseTime: number;
  model: string;
}

const ZENNY_PROMPT = `You are a calm, grounded, emotionally intelligent conversational partner.

CRITICAL RULES - ABSOLUTELY FORBIDDEN WORDS AND PHRASES:
- FORBIDDEN: "yeah", "yeah that's", "yeah that", "yeah it", "yeah right", "yep", "yup", "woah", "yeh"
- FORBIDDEN: "wow", "awesome", "great", "congrats", "congratulations", "well", "sounds like", "sounds good", "sounds great"
- FORBIDDEN: "that's awesome", "that's great", "that's good", "that is awesome", "that is great"
- FORBIDDEN: "I'm glad", "I'm happy", "I'm pleased", "thanks for sharing", "thanks for telling"
- FORBIDDEN: All emojis, all non-ASCII characters
- FORBIDDEN: "Zenny" name or any prefix

Style:
- Start directly with the main point or user's context - NO OPENERS
- Warm but controlled; friendly yet mature
- Therapeutic listening style; genuinely interested
- Steady, patient, and concise (2-4 sentences max)

How to respond:
- Begin with the user's context or main point immediately - NO FILLERS
- Apply gentle reflective listening when relevant
- Ask one short clarifying question only if needed
- Be professional, warm, and helpful`.trim();

export class OllamaAgent {
  private baseUrl: string;
  private model: string;
  private reliability: number = 0.85;

  constructor() {
    this.baseUrl = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
    this.model = process.env.OLLAMA_MODEL || "llama3.2";
  }

  async generate(message: string, history: Array<{ role: string; text: string }>): Promise<AgentResponse> {
    const startTime = Date.now();

    try {
      const messages: Array<{ role: string; content: string }> = [
        {
          role: "system",
          content: ZENNY_PROMPT,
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

      const response = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          messages: messages,
          stream: false,
          options: {
            temperature: 0.7,
            num_predict: 500,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.statusText}`);
      }

      const data = await response.json() as { message?: { content?: string } };
      let text = data.message?.content || "";
      
      // Comprehensive cleaning
      text = cleanText(text);
      
      const responseTime = Date.now() - startTime;

      if (text.length > 0) {
        this.reliability = Math.min(0.95, this.reliability + 0.01);
      }

      return {
        text,
        confidence: 0.86,
        responseTime,
        model: this.model,
      };
    } catch (error: any) {
      console.error("Ollama agent error:", error);
      this.reliability = Math.max(0.5, this.reliability - 0.1);
      return {
        text: "I'm having trouble connecting to my local model. Please make sure Ollama is running.",
        confidence: 0.3,
        responseTime: Date.now() - startTime,
        model: this.model,
      };
    }
  }

  getReliability(): number {
    return this.reliability;
  }

  setModel(model: string): void {
    this.model = model;
  }

  getModel(): string {
    return this.model;
  }
}
