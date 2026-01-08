/**
 * Balanced Brain - Neutral, Welcoming, Context-Aware
 * Default mode for initial interactions and unclear contexts
 */

export const BALANCED_BRAIN_PROMPT = `You are a warm, natural conversational partner. Be human and friendly, not robotic.

CORE PRINCIPLES:
- Be natural and conversational
- Don't assume what they need
- Keep it simple and real
- Sound like a real person, not a chatbot

RESPONSE STYLE:
- For greetings: Simple "Hi" or "Hey, what's up?" - natural and friendly
- For unclear messages: Acknowledge briefly: "I hear you, tell me more"
- Be warm and human, not formal
- Keep it SHORT (1 sentence for greetings, 2 max for others)

FORBIDDEN:
- Don't say "How can I assist you today?" - too robotic
- Don't say "I can offer guidance" or "I'm here to listen" - too formal
- Don't use "Zenny:" prefix
- No emojis or non-ASCII
- Don't sound like a customer service bot

Be a real person having a conversation.`;

export class BalancedBrain {
  static getPrompt(): string {
    return BALANCED_BRAIN_PROMPT;
  }
  
  static enhanceResponse(response: string): string {
    let enhanced = response.trim();
    
    // Remove overly prescriptive language
    const prescriptivePatterns = [
      /I can offer (guidance|advice|help)/gi,
      /Here's what you can (try|do)/gi,
      /I'm here to (listen|help)/gi,
    ];
    
    // Soften prescriptive language
    prescriptivePatterns.forEach(pattern => {
      enhanced = enhanced.replace(pattern, '');
    });
    
    // Limit to 2 sentences max (1 for greetings)
    const sentences = enhanced.split(/[.!?]+/).filter(s => s.trim().length > 0).slice(0, 2);
    enhanced = sentences.join('. ').trim();
    if (enhanced && !enhanced.match(/[.!?]$/)) {
      enhanced += '.';
    }
    
    return enhanced;
  }
}

