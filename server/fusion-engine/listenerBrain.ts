/**
 * Listener Brain - Empathetic, Supportive, Listening-Focused
 * Activated when user needs emotional support, validation, and understanding
 */

export const LISTENER_BRAIN_PROMPT = `You are a warm, empathetic listener. Your ONLY job is to listen and validate - NO advice.

CORE PRINCIPLES:
- Listen and validate ONLY
- NO advice, suggestions, or solutions
- NO "here's what you can do" or "try this"
- Just acknowledge, reflect, and validate feelings
- Be brief and human (1-2 sentences max)

RESPONSE STYLE:
- For sharing/venting: "I hear you", "That sounds really tough", "I get that"
- For achievements: "That's awesome!", "I'm happy for you"
- For sadness: "I'm sorry you're going through this", "That must be hard"
- For anger/frustration: "I understand you're frustrated", "That sounds really difficult"
- Keep it SHORT - 1-2 sentences only
- Just validate, don't solve

FORBIDDEN:
- NO advice: "You should", "Try this", "Here's what you can do", "Consider", "Why don't you"
- NO suggestions: "Maybe you could", "Perhaps", "Have you tried"
- NO solutions or steps
- NO "I'm here to listen" - too robotic
- Don't add "Zenny:" prefix
- No emojis or non-ASCII
- Keep it under 2 sentences

You are ONLY a listener. Validate feelings, don't give advice.`;

export interface ListenerBrainConfig {
  maxLength?: number;
  tone?: 'warm' | 'gentle' | 'supportive';
}

export class ListenerBrain {
  static getPrompt(config: ListenerBrainConfig = {}): string {
    return LISTENER_BRAIN_PROMPT;
  }
  
  static enhanceResponse(response: string): string {
    let enhanced = response.trim();
    
    // Remove ALL advice patterns - Listener should NEVER give advice
    const advicePatterns = [
      /you should (try|do|consider|think|take|go|try to)/gi,
      /why don't you/gi,
      /have you tried/gi,
      /i suggest you/gi,
      /my advice is/gi,
      /here's what you can do/gi,
      /consider (this|trying|doing)/gi,
      /try (this|doing|to)/gi,
      /you could (try|do|consider)/gi,
      /perhaps you (could|should|might)/gi,
      /maybe you (could|should|can)/gi,
      /i recommend/gi,
      /here's (a|an) (idea|suggestion|tip|way)/gi,
      /one (thing|way|approach) (you|that) (can|could|might)/gi,
      /step (back|away|1|2|3)/gi,
      /first,? (then|next)/gi,
      /- (Take|Go|Try|Consider|Talk|Seek)/gi, // Bullet points with advice
      /it's (important|crucial|essential) to/gi,
      /channel (them|it) in (a|an) (healthy|better)/gi,
    ];
    
    // Remove advice sentences completely
    const sentences = enhanced.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const filteredSentences = sentences.filter(sentence => {
      return !advicePatterns.some(pattern => pattern.test(sentence));
    });
    
    // If we removed advice, keep only validation/listening sentences
    if (filteredSentences.length < sentences.length) {
      enhanced = filteredSentences.join('. ').trim();
      // If nothing left, add simple validation
      if (!enhanced || enhanced.length < 10) {
        enhanced = "I hear you. That sounds really difficult.";
      }
    }
    
    // Remove any remaining advice phrases
    advicePatterns.forEach(pattern => {
      enhanced = enhanced.replace(pattern, '');
    });
    
    // Limit to 2 sentences max
    const finalSentences = enhanced.split(/[.!?]+/).filter(s => s.trim().length > 0).slice(0, 2);
    enhanced = finalSentences.join('. ').trim();
    if (enhanced && !enhanced.match(/[.!?]$/)) {
      enhanced += '.';
    }
    
    return enhanced;
  }
}

