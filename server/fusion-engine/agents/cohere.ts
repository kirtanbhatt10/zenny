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

export class CohereAgent {
  private apiKey: string | null = null;

  constructor() {
    this.apiKey = process.env.COHERE_API_KEY || null;
  }

  async generate(
    message: string, 
    history: Array<{ role: string; text: string }>,
    customPrompt?: string
  ): Promise<AgentResponse> {
    const startTime = Date.now();
    if (!this.apiKey) {
      return { text: "Cohere API key not configured.", confidence: 0, responseTime: Date.now() - startTime, model: "command-r-plus-08-2024" };
    }

    // Use custom prompt if provided (for brain-specific prompts), otherwise use default
    const preamble = customPrompt || ZENNY_PROMPT;

    try {
      const chatHistory: Array<{ role: "USER" | "CHATBOT"; message: string }> = [];
      for (const h of history) {
        const cleanText = h.text.replace(/[^\x00-\x7F]/g, "").trim();
        if (cleanText) chatHistory.push({ role: h.role === "user" ? "USER" : "CHATBOT", message: cleanText });
      }

      // Try best model first (fastest - only one API call)
      // Only fallback if first model fails
      const primaryModel = "command-r-plus-08-2024";
      const fallbackModels = ["command-r-08-2024", "command-a-03-2025"];
      let finalText = "";
      
      // Try primary model first (most common case - fastest)
      try {
        const res = await fetch("https://api.cohere.com/v1/chat", {
          method: "POST",
          headers: { "Authorization": `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: primaryModel,
            message,
            chat_history: chatHistory.length ? chatHistory : undefined,
            temperature: 0.2,
            max_tokens: 200,
            preamble: preamble,
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as { text?: string };
          finalText = (data?.text || "").replace(/[^\x00-\x7F]/g, "").trim();
        }
      } catch {
        // Continue to fallback
      }
      
      // Only try fallback models if primary failed (saves time in most cases)
      if (!finalText) {
        for (const model of fallbackModels) {
          try {
            const res = await fetch("https://api.cohere.com/v1/chat", {
              method: "POST",
              headers: { "Authorization": `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
              body: JSON.stringify({
                model,
                message,
                chat_history: chatHistory.length ? chatHistory : undefined,
                temperature: 0.2,
                max_tokens: 200,
                preamble: preamble,
              }),
            });

            if (!res.ok) continue;
            const data = (await res.json()) as { text?: string };
            finalText = (data?.text || "").replace(/[^\x00-\x7F]/g, "").trim();
            if (finalText) break;
          } catch {
            continue;
          }
        }
      }

      if (!finalText) throw new Error("No model returned text");

      // Comprehensive cleaning
      finalText = cleanText(finalText);

      return { text: finalText, confidence: 0.89, responseTime: Date.now() - startTime, model: "command-r-plus-08-2024" };
    } catch (error: any) {
      console.error("Cohere error:", error?.message || error);
      return { text: "I'm having some trouble right now. Could you try again?", confidence: 0.3, responseTime: Date.now() - startTime, model: "command-r-plus-08-2024" };
    }
  }

  async analyzeSentiment(text: string): Promise<{ score: number; intensity: number; primaryEmotion: 'positive' | 'negative' | 'neutral' }> {
    if (!this.apiKey) {
      return { score: 0, intensity: 0.5, primaryEmotion: 'neutral' };
    }

    try {
      // Use Cohere Classify API for sentiment analysis
      const res = await fetch("https://api.cohere.com/v1/classify", {
        method: "POST",
        headers: { 
          "Authorization": `Bearer ${this.apiKey}`, 
          "Content-Type": "application/json" 
        },
        body: JSON.stringify({
          model: "embed-english-v3.0",
          inputs: [text],
          examples: [
            { text: "I am so happy today!", label: "positive" },
            { text: "This is amazing and wonderful!", label: "positive" },
            { text: "I feel great and excited!", label: "positive" },
            { text: "I'm feeling good and content", label: "positive" },
            { text: "I'm sad and depressed", label: "negative" },
            { text: "This is terrible and awful", label: "negative" },
            { text: "I feel anxious and worried", label: "negative" },
            { text: "I'm feeling down and upset", label: "negative" },
            { text: "The weather is okay", label: "neutral" },
            { text: "I went to the store", label: "neutral" },
            { text: "It's a normal day", label: "neutral" },
          ],
        }),
      });

      if (!res.ok) {
        // Fallback to keyword-based analysis
        return this.analyzeSentimentFallback(text);
      }

      const data = await res.json() as { 
        classifications?: Array<{ 
          prediction: string; 
          confidence: number;
        }> 
      };
      
      const classification = data.classifications?.[0];
      if (!classification) {
        return this.analyzeSentimentFallback(text);
      }

      // Convert prediction to score: positive = 0.3 to 1, negative = -1 to -0.3, neutral = -0.2 to 0.2
      let score = 0;
      const confidence = classification.confidence;
      
      if (classification.prediction === 'positive') {
        score = 0.3 + (confidence * 0.7); // 0.3 to 1.0
      } else if (classification.prediction === 'negative') {
        score = -0.3 - (confidence * 0.7); // -1.0 to -0.3
      } else {
        score = (confidence - 0.5) * 0.4; // -0.2 to 0.2
      }

      return {
        score: Math.max(-1, Math.min(1, score)),
        intensity: confidence,
        primaryEmotion: classification.prediction as 'positive' | 'negative' | 'neutral',
      };
    } catch (error: any) {
      console.error("Cohere sentiment error:", error?.message || error);
      return this.analyzeSentimentFallback(text);
    }
  }

  private analyzeSentimentFallback(text: string): { score: number; intensity: number; primaryEmotion: 'positive' | 'negative' | 'neutral' } {
    const lower = text.toLowerCase();
    
    // Crisis words - should get very negative score
    const crisisWords = [
      'suicide', 'kill myself', 'want to die', 'end my life', 'hurt myself',
      'self harm', 'self-harm', 'cutting', 'overdose', 'jump off', 'hang myself'
    ];
    
    const hasCrisis = crisisWords.some(word => lower.includes(word));
    if (hasCrisis) {
      return {
        score: -0.95, // Very negative for crisis
        intensity: 0.95,
        primaryEmotion: 'negative',
      };
    }
    
    // Comprehensive keyword lists
    const positiveWords = [
      'happy', 'great', 'good', 'amazing', 'wonderful', 'excited', 'love', 'joy', 
      'fantastic', 'excellent', 'perfect', 'grateful', 'blessed', 'content', 'peaceful',
      'hopeful', 'optimistic', 'confident', 'proud', 'relieved', 'calm', 'relaxed',
      'energetic', 'motivated', 'inspired', 'appreciate', 'thankful', 'glad', 'pleased',
      'delighted', 'thrilled', 'ecstatic', 'blissful', 'cheerful', 'joyful', 'success',
      'achieved', 'accomplished', 'won', 'victory', 'progress', 'improved', 'better',
      'smile', 'laugh', 'fun', 'enjoy', 'celebrate', 'celebration'
    ];
    
    const negativeWords = [
      'sad', 'bad', 'terrible', 'awful', 'hate', 'angry', 'depressed', 'anxious',
      'worried', 'stressed', 'tired', 'exhausted', 'lonely', 'hurt', 'disappointed',
      'upset', 'fear', 'scared', 'nervous', 'overwhelmed', 'hopeless', 'helpless',
      'guilty', 'ashamed', 'embarrassed', 'jealous', 'envious', 'bitter', 'unhappy',
      'miserable', 'sorrow', 'grief', 'pain', 'suffering', 'crying', 'tears', 'broken',
      'lost', 'empty', 'numb', 'wrong', 'failed', 'failure', 'mistake', 'regret',
      'difficult', 'hard', 'tough', 'struggle', 'problem', 'issue', 'trouble', 'worry'
    ];
    
    const positiveCount = positiveWords.filter(w => lower.includes(w)).length;
    const negativeCount = negativeWords.filter(w => lower.includes(w)).length;
    
    // Calculate score based on word matches
    let score = 0;
    let primaryEmotion: 'positive' | 'negative' | 'neutral' = 'neutral';
    let intensity = 0.5;
    
    if (positiveCount > negativeCount) {
      const ratio = positiveCount / (positiveCount + negativeCount + 1);
      score = 0.3 + (ratio * 0.7); // 0.3 to 1.0
      intensity = Math.min(0.9, 0.5 + (positiveCount * 0.1));
      primaryEmotion = 'positive';
    } else if (negativeCount > positiveCount) {
      const ratio = negativeCount / (positiveCount + negativeCount + 1);
      score = -0.3 - (ratio * 0.7); // -1.0 to -0.3
      intensity = Math.min(0.9, 0.5 + (negativeCount * 0.1));
      primaryEmotion = 'negative';
    } else {
      score = 0;
      intensity = 0.3;
      primaryEmotion = 'neutral';
    }
    
    return {
      score: Math.max(-1, Math.min(1, score)),
      intensity,
      primaryEmotion,
    };
  }

  getReliability(): number {
    return 0.87;
  }
}
