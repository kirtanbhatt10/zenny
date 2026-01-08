import Anthropic from "@anthropic-ai/sdk";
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

export class ClaudeAgent {
  private client: Anthropic | null = null;
  private reliability: number = 0.88;

  constructor() {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (apiKey) this.client = new Anthropic({ apiKey });
  }

  async generate(message: string, history: Array<{ role: string; text: string }>): Promise<AgentResponse> {
    const startTime = Date.now();
    if (!this.client) {
      return { text: "Claude agent not configured. Please set ANTHROPIC_API_KEY.", confidence: 0, responseTime: Date.now() - startTime, model: "claude-3-5-sonnet-20241022" };
    }

    try {
      const messages: Anthropic.MessageParam[] = [];
      for (const h of history) {
        messages.push({ role: h.role === "user" ? "user" : "assistant", content: h.text.replace(/[^\x00-\x7F]/g, "").trim() });
      }
      messages.push({ role: "user", content: message.replace(/[^\x00-\x7F]/g, "").trim() });

      const response = await this.client.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 500,
        temperature: 0.2,
        system: ZENNY_PROMPT,
        messages,
      });

      let text = "";
      if (Array.isArray(response.content) && response.content[0]?.type === "text") {
        text = response.content[0].text || "";
      } else if (typeof response?.content === "string") {
        text = response.content;
      }

      // Comprehensive cleaning
      text = cleanText(text);

      this.reliability = Math.min(0.98, this.reliability + 0.01);
      return { text, confidence: 0.9, responseTime: Date.now() - startTime, model: "claude-3-5-sonnet-20241022" };
    } catch (error: any) {
      console.error("Claude agent error:", error);
      this.reliability = Math.max(0.5, this.reliability - 0.1);
      return { text: "I'm having some trouble right now. Could you try again?", confidence: 0.3, responseTime: Date.now() - startTime, model: "claude-3-5-sonnet-20241022" };
    }
  }

  getReliability(): number {
    return this.reliability;
  }
}
