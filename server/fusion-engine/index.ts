import { CohereAgent } from "./agents/cohere.js";
import { EmotigraphEngine, EmotigraphResult } from "./emotigraph.js";
import { cleanText } from "./cleaner.js";
import { BrainRouter, BrainType } from "./brainRouter.js";
import { ListenerBrain } from "./listenerBrain.js";
import { MentorBrain } from "./mentorBrain.js";
import { BalancedBrain } from "./balancedBrain.js";

export interface FusionResult {
  response: string;
  emotionScore: number;
  esi: EmotigraphResult;
  sources: string[];
  confidence: number;
  brain?: BrainType;
  brainReason?: string;
}

export class FusionEngine {
  private static cohereAgent: CohereAgent | null = null;
  private static emotigraph: EmotigraphEngine | null = null;

  private static getCohereAgent(): CohereAgent {
    if (!FusionEngine.cohereAgent) {
      FusionEngine.cohereAgent = new CohereAgent();
    }
    return FusionEngine.cohereAgent;
  }

  private static getEmotigraph(): EmotigraphEngine {
    if (!FusionEngine.emotigraph) {
      FusionEngine.emotigraph = new EmotigraphEngine();
    }
    return FusionEngine.emotigraph;
  }

  private static cleanResponse(text: string): string {
    return cleanText(text);
  }

  static async run(
    message: string,
    history: Array<{ role: string; text: string }> = [],
    brainType?: BrainType,
    mlPredictions?: { emotion: string; emotionScore: number; intent: string }
  ): Promise<FusionResult> {
    const cohere = FusionEngine.getCohereAgent();

    // Determine brain type if not provided
    let selectedBrain: BrainType | undefined = brainType;
    let brainReason: string | undefined;
    
    if (!selectedBrain) {
      if (mlPredictions) {
        // Use brain router with ML predictions
        const brainSelection = BrainRouter.selectBrain({
          emotion: mlPredictions.emotion,
          emotionScore: mlPredictions.emotionScore,
          intent: mlPredictions.intent,
          messageText: message, // Pass original message for pattern detection
        });
        selectedBrain = brainSelection.brain;
        brainReason = brainSelection.reason;
        console.log(`Brain selected: ${selectedBrain} - ${brainReason}`);
      } else {
        // Fallback: Will use Cohere sentiment later (fetched for ESI anyway)
        // For now, default to mentor (can be overridden by sentiment analysis)
        selectedBrain = 'mentor';
        brainReason = 'Fallback: No ML predictions available, using default';
        console.log(`Brain selected (fallback): ${selectedBrain} - Will refine based on sentiment`);
      }
    }

    // Get brain-specific prompt
    let brainPrompt: string | undefined;
    if (selectedBrain === 'listener') {
      brainPrompt = ListenerBrain.getPrompt();
    } else if (selectedBrain === 'mentor') {
      brainPrompt = MentorBrain.getPrompt();
    } else if (selectedBrain === 'balanced') {
      brainPrompt = BalancedBrain.getPrompt();
    }

    // Get response from AI with brain-specific prompt
    const cohereResponse = await cohere.generate(message, history, brainPrompt);
    
    // Clean the response
    let response = FusionEngine.cleanResponse(cohereResponse.text);
    
    // Apply brain-specific enhancements
    if (selectedBrain === 'listener') {
      response = ListenerBrain.enhanceResponse(response);
    } else if (selectedBrain === 'mentor') {
      response = MentorBrain.enhanceResponse(response);
    } else if (selectedBrain === 'balanced') {
      response = BalancedBrain.enhanceResponse(response);
    }

    // Get sentiment from Cohere for current message
    const sentiment = await cohere.analyzeSentiment(message);
    
    // If brain was selected with fallback, refine based on actual sentiment and message patterns
    if (selectedBrain && brainReason?.includes('Fallback')) {
      const fallbackEmotion = sentiment.primaryEmotion || 'neutral';
      const fallbackScore = sentiment.score;
      const messageLower = message.toLowerCase();
      
      // Check for explicit requests again (in case ML didn't catch it)
      const explicitListener = [
        'want listener', 'need listener', 'someone to listen', 'listen to me', 
        'just listen', 'want to share', 'frustrated', 'i want someone to listen',
        'without judging', 'judging me', 'i can not share', 'want to vent'
      ].some(p => messageLower.includes(p));
      const explicitMentor = [
        'want mentor', 'need mentor', 'i need a mentor', 'i want a mentor',
        'guide me', 'want guidance', 'need guidance', 'want proper guidance', 'need proper guidance',
        'give advice', 'need advice', 'want advice', 'i need advice', 'i want advice',
        'i want ment', 'want ment', 'if possible guide', 'and guide', 'proper guidance',
        'how to', 'what should', 'how do i', 'how can i', 'what can i do',
        'suggest', 'recommend', 'tips', 'strategy', 'solution', 'i need help',
        'can you guide', 'please guide', 'guide me through', 'help me with', 'i dont know i need',
        'can you help', 'can you help me', 'help me as', 'as a mentor', 'help me with',
        'confusing situation', 'i am confused', 'i dont know what to do', 'what should i do'
      ].some(p => messageLower.includes(p));
      
      if (explicitMentor) {
        // Mentor requests have priority (user explicitly asking for guidance)
        selectedBrain = 'mentor';
        brainReason = 'Explicit request: Mentor mode';
      } else if (explicitListener) {
        selectedBrain = 'listener';
        brainReason = 'Explicit request: Listener mode';
      } else {
        // Check for initial greeting
        const greetingPatterns = ['hi', 'hello', 'hey', 'good morning', 'good evening', 'hii'];
        const isInitialGreeting = greetingPatterns.some(pattern => 
          messageLower.trim() === pattern || messageLower.trim().startsWith(pattern + ' ')
        );
        
        // Check for sharing patterns
        const sharingPatterns = [
          'wanted to share', 'just wanted to', 'wanted to tell', 'just wanted',
          'i am happy that', 'i achieved', 'i got', 'i would miss', 'i miss',
          'missing', 'nostalgic', 'tell you', 'share with you', 'frustrated', 'angry', 'sad'
        ];
        const hasSharingPattern = sharingPatterns.some(pattern => messageLower.includes(pattern));
        
        // Check for question/advice patterns (mentor)
        const mentorPatterns = [
          'how to', 'what should', 'how do i', 'how can i', 'what can i do',
          'suggest', 'recommend', 'tips', 'strategy', 'solution', 'help me with',
          'proper guidance', 'need guidance', 'want guidance', 'i need a mentor',
          'i dont know i need', 'can not escape', 'situation that', 'need help',
          'can you help', 'can you help me', 'help me as', 'as a mentor',
          'confusing situation', 'i am confused', 'i dont know what to do', 'very confusing'
        ];
        const hasMentorPattern = mentorPatterns.some(pattern => messageLower.includes(pattern));
        
        // Refine brain selection
        if (isInitialGreeting) {
          selectedBrain = 'balanced';
          brainReason = 'Initial greeting: Balanced mode';
        } else if (hasMentorPattern) {
          selectedBrain = 'mentor';
          brainReason = `Fallback: Question/advice pattern detected`;
        } else if (hasSharingPattern || Math.abs(fallbackScore) > 0.5 || sentiment.intensity > 0.7) {
          selectedBrain = 'listener';
          brainReason = `Fallback: ${hasSharingPattern ? 'Sharing pattern, ' : ''}High emotion (${fallbackEmotion})`;
        } else {
          selectedBrain = 'balanced'; // Default to balanced if unclear
          brainReason = `Fallback: Balanced mode (${fallbackEmotion})`;
        }
      }
    }

    // Build emotion history from previous messages (for stability calculation)
    // Limit to last 5 messages for faster processing (was 10)
    const userMessages = history.filter(h => h.role === 'user').slice(-5);
    const emotionHistory: Array<{ timestamp: Date; text: string; score: number; intensity: number }> = [];
    
    // Get sentiment for previous messages (in parallel for speed)
    // Only if we have messages (skip if empty to save time)
    const previousSentiments = userMessages.length > 0 
      ? await Promise.all(
          userMessages.map(msg => cohere.analyzeSentiment(msg.text))
        )
      : [];
    
    for (let i = 0; i < userMessages.length; i++) {
      emotionHistory.push({
        timestamp: new Date(Date.now() - (userMessages.length - i) * 60000),
        text: userMessages[i].text,
        score: previousSentiments[i].score,
        intensity: previousSentiments[i].intensity,
      });
    }

    // Calculate stability from history (volatility measure)
    let stability = 0.7; // default
    if (emotionHistory.length >= 2) {
      const scores = emotionHistory.map(h => h.score);
      const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
      const variance = scores.reduce((s, x) => s + Math.pow(x - mean, 2), 0) / scores.length;
      const stdDev = Math.sqrt(variance);
      // Lower stdDev = higher stability
      stability = Math.max(0, Math.min(1, 1 - (stdDev / 2)));
    }

    // Create EmotigraphResult compatible object using Cohere sentiment
    const emotionResult: EmotigraphResult = {
      score: sentiment.score,
      sentimentScore: sentiment.score,
      intensity: sentiment.intensity,
      linguisticEntropy: 1 - stability, // Inverse of stability
      scoreNormalized: (sentiment.score + 1) / 2,
      scorePercentage: ((sentiment.score + 1) / 2) * 100,
      stability: stability,
      primaryEmotion: sentiment.primaryEmotion,
      confidence: sentiment.intensity,
    };

    return {
      response: response,
      emotionScore: sentiment.score,
      esi: emotionResult,
      sources: ["cohere"],
      confidence: cohereResponse.confidence,
      brain: selectedBrain,
      brainReason: brainReason,
    };
  }
}
