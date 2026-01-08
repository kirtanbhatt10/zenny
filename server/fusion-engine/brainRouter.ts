/**
 * Brain Router - Selects between Listener Brain and Mentor Brain
 * Based on emotion detection and intent classification
 */

export type BrainType = 'listener' | 'mentor' | 'balanced';

export interface BrainSelectionInput {
  emotion: string; // Emotion label (e.g., "sadness", "joy", "anxiety")
  emotionScore: number; // Emotion score (-1 to 1) or confidence (0 to 1)
  intent: string; // Intent category
  messageText?: string; // Original message text for pattern detection
}

export interface BrainSelectionResult {
  brain: BrainType;
  confidence: number;
  reason: string;
}

export class BrainRouter {
  /**
   * Select appropriate brain based on emotion and intent
   */
  static selectBrain(input: BrainSelectionInput): BrainSelectionResult {
    const { emotion, emotionScore, intent, messageText } = input;
    
    // Normalize emotion to lowercase for comparison
    const emotionLower = emotion.toLowerCase();
    const intentLower = intent.toLowerCase();
    const messageLower = (messageText || '').toLowerCase();
    
    // Listener Brain triggers
    const listenerTriggers = {
      // High emotional intensity (positive or negative)
      highEmotion: Math.abs(emotionScore) > 0.6,
      
      // Negative emotions
      negativeEmotions: [
        'sadness', 'sad', 'anxiety', 'anxious', 'fear', 'afraid', 'scared',
        'anger', 'angry', 'disappointment', 'disappointed', 'grief', 'grieving',
        'depression', 'depressed', 'lonely', 'loneliness', 'hurt', 'pain',
        'stress', 'stressed', 'overwhelmed', 'hopeless', 'helpless'
      ],
      
      // Listener-focused intents
      listenerIntents: [
        'emotional_support', 'venting', 'sharing', 'crisis', 'comfort',
        'emotional', 'support', 'feelings', 'feeling', 'share', 'talk',
        'listening', 'heard', 'understood', 'wanted to share', 'just wanted',
        'miss', 'missing', 'nostalgic', 'nostalgia'
      ],
      
      // Positive emotions when sharing (achievements, happy moments)
      positiveSharingEmotions: [
        'joy', 'happy', 'happiness', 'excitement', 'excited', 'gratitude',
        'grateful', 'love', 'pride', 'proud', 'relief', 'relieved',
        'accomplishment', 'achievement', 'celebrate', 'celebration'
      ]
    };
    
    // Mentor Brain triggers
    const mentorTriggers = {
      // Moderate/neutral emotional state
      moderateEmotion: Math.abs(emotionScore) <= 0.6 && Math.abs(emotionScore) >= -0.3,
      
      // Neutral/curious emotions
      neutralEmotions: [
        'neutral', 'curiosity', 'curious', 'determination', 'determined',
        'interested', 'interest', 'calm', 'peaceful', 'content'
      ],
      
      // Mentor-focused intents
      mentorIntents: [
        'advice', 'question', 'help', 'guidance', 'problem_solving',
        'learning', 'solution', 'strategy', 'how', 'what', 'why',
        'suggest', 'recommend', 'tip', 'tips', 'guide'
      ]
    };
    
    // Normalize emotionScore to -1 to 1 range if it's in 0-1 range (confidence score)
    let normalizedEmotionScore = emotionScore;
    if (emotionScore >= 0 && emotionScore <= 1 && emotionScore !== -1 && emotionScore !== 1) {
      // Likely a confidence score, map to emotion valence based on emotion label
      // Negative emotions get negative score, positive get positive
      const isNegative = listenerTriggers.negativeEmotions.some(e => emotionLower.includes(e));
      const isPositive = ['joy', 'happy', 'excitement', 'gratitude', 'love', 'pride', 'relief'].some(e => emotionLower.includes(e));
      
      if (isNegative) {
        normalizedEmotionScore = -emotionScore; // High confidence in negative = more negative
      } else if (isPositive) {
        normalizedEmotionScore = emotionScore; // High confidence in positive = more positive
      } else {
        normalizedEmotionScore = (emotionScore - 0.5) * 2; // Neutral mapping
      }
    }
    
    // Check for Listener Brain
    const isNegativeEmotion = listenerTriggers.negativeEmotions.some(e => 
      emotionLower.includes(e)
    );
    const isPositiveSharingEmotion = listenerTriggers.positiveSharingEmotions.some(e =>
      emotionLower.includes(e)
    );
    const isListenerIntent = listenerTriggers.listenerIntents.some(i => 
      intentLower.includes(i)
    );
    const hasHighEmotion = Math.abs(normalizedEmotionScore) > 0.6;
    
    // Check for sharing language in message text directly
    const sharingPatterns = [
      'wanted to share', 'just wanted to', 'wanted to tell', 'just wanted',
      'i am happy that', 'i achieved', 'i got', 'i feel', 'i would miss',
      'i miss', 'missing', 'nostalgic', 'nostalgia', 'remember', 'memories',
      'share with you', 'tell you', 'let you know', 'wanted you to know'
    ];
    
    const isSharingContext = intentLower.includes('share') || 
                             intentLower.includes('wanted') ||
                             intentLower.includes('tell') ||
                             intentLower.includes('express') ||
                             sharingPatterns.some(pattern => messageLower.includes(pattern));
    
    // Check for Mentor Brain
    const isNeutralEmotion = mentorTriggers.neutralEmotions.some(e => 
      emotionLower.includes(e)
    );
    const isMentorIntent = mentorTriggers.mentorIntents.some(i => 
      intentLower.includes(i)
    );
    const hasModerateEmotion = Math.abs(normalizedEmotionScore) <= 0.6 && normalizedEmotionScore >= -0.3;
    
    // Calculate scores
    let listenerScore = 0;
    let mentorScore = 0;
    
    // Listener scoring
    if (hasHighEmotion) listenerScore += 2;
    if (isNegativeEmotion) listenerScore += 2;
    if (isPositiveSharingEmotion) listenerScore += 2; // Positive emotions when sharing
    if (isListenerIntent) listenerScore += 3;
    if (isSharingContext) listenerScore += 2; // Sharing language detected
    if (emotionScore < -0.3) listenerScore += 1; // Negative emotion score
    if (emotionScore > 0.3 && isSharingContext) listenerScore += 1; // Positive sharing
    
    // Mentor scoring
    if (hasModerateEmotion) mentorScore += 2;
    if (isNeutralEmotion) mentorScore += 1;
    if (isMentorIntent) mentorScore += 3;
    if (Math.abs(emotionScore) < 0.3) mentorScore += 1; // Neutral emotion score
    
    // Decision logic
    let selectedBrain: BrainType;
    let confidence: number;
    let reason: string;
    
    // Check for initial greeting FIRST (should be balanced)
    const greetingPatterns = ['hi', 'hello', 'hey', 'good morning', 'good evening', 'good afternoon', 'hii', 'hiii'];
    const isInitialGreeting = greetingPatterns.some(pattern => 
      messageLower.trim() === pattern || messageLower.trim().startsWith(pattern + ' ')
    );
    
    // Check for explicit user requests (second priority)
    const explicitListenerRequests = [
      'want listener', 'need listener', 'be a listener', 'just listen',
      'listen to me', 'listen properly', 'someone to listen', 'want someone to listen',
      'i want you to listen', 'please listen', 'just want to share', 'want to share',
      'frustrated', 'i am frustrated', 'i want someone to listen', 'without judging',
      'judge', 'judging me', 'i can not share', 'cannot share', 'want to vent',
      'need to vent', 'just want to talk', 'want to talk'
    ];
    const explicitMentorRequests = [
      'want mentor', 'need mentor', 'be a mentor', 'i need a mentor', 'i want a mentor',
      'guide me', 'want guidance', 'need guidance', 'want proper guidance', 'need proper guidance',
      'give me advice', 'want advice', 'need advice', 'i need advice', 'i want advice',
      'help me', 'i want mentor', 'i need mentor', 'want you to guide', 'need you to guide',
      'i want ment', 'want ment', 'if possible guide', 'and guide', 'proper guidance',
      'how to', 'what should', 'what can i do', 'how do i', 'how can i',
      'suggest', 'recommend', 'tips', 'strategy', 'solution', 'i need help',
      'can you guide', 'please guide', 'guide me through', 'help me with', 'i dont know i need',
      'can you help', 'can you help me', 'help me as', 'as a mentor', 'help me with',
      'confusing situation', 'i am confused', 'i dont know what to do', 'what should i do'
    ];
    
    const hasExplicitListenerRequest = explicitListenerRequests.some(pattern => 
      messageLower.includes(pattern)
    );
    const hasExplicitMentorRequest = explicitMentorRequests.some(pattern => 
      messageLower.includes(pattern)
    );
    
    // Priority: Greeting > Explicit Request > Scoring
    if (isInitialGreeting) {
      selectedBrain = 'balanced';
      confidence = 0.9;
      reason = 'Initial greeting: Balanced mode';
    } else if (hasExplicitMentorRequest) {
      // Mentor requests have priority over listener (user explicitly asking for guidance)
      selectedBrain = 'mentor';
      confidence = 0.95;
      reason = 'Explicit user request: Mentor mode';
    } else if (hasExplicitListenerRequest) {
      selectedBrain = 'listener';
      confidence = 0.95;
      reason = 'Explicit user request: Listener mode';
    } else if (mentorScore > listenerScore && mentorScore >= 3) {
      // Mentor first if score is higher (for questions/advice)
      selectedBrain = 'mentor';
      confidence = Math.min(0.95, 0.5 + (mentorScore / 10));
      reason = this.generateReason('mentor', {
        hasModerateEmotion,
        isNeutralEmotion,
        isMentorIntent,
        emotion,
        intent
      });
    } else if (listenerScore > mentorScore && listenerScore >= 3) {
      selectedBrain = 'listener';
      confidence = Math.min(0.95, 0.5 + (listenerScore / 10));
      reason = this.generateReason('listener', {
        hasHighEmotion,
        isNegativeEmotion,
        isPositiveSharingEmotion,
        isListenerIntent,
        isSharingContext,
        emotion,
        intent
      });
    } else if (mentorScore > listenerScore && mentorScore >= 3) {
      selectedBrain = 'mentor';
      confidence = Math.min(0.95, 0.5 + (mentorScore / 10));
      reason = this.generateReason('mentor', {
        hasModerateEmotion,
        isNeutralEmotion,
        isMentorIntent,
        emotion,
        intent
      });
    } else {
      // Tie or unclear - use balanced mode
      selectedBrain = 'balanced';
      confidence = 0.6;
      reason = `Balanced mode: Unclear context (listener: ${listenerScore}, mentor: ${mentorScore})`;
    }
    
    return {
      brain: selectedBrain,
      confidence,
      reason
    };
  }
  
  private static generateReason(
    brain: BrainType,
    factors: {
      hasHighEmotion?: boolean;
      isNegativeEmotion?: boolean;
      isPositiveSharingEmotion?: boolean;
      isListenerIntent?: boolean;
      isSharingContext?: boolean;
      hasModerateEmotion?: boolean;
      isNeutralEmotion?: boolean;
      isMentorIntent?: boolean;
      emotion: string;
      intent: string;
    }
  ): string {
    const reasons: string[] = [];
    
    if (brain === 'listener') {
      if (factors.hasHighEmotion) reasons.push('high emotional intensity');
      if (factors.isNegativeEmotion) reasons.push(`detected ${factors.emotion} emotion`);
      if (factors.isPositiveSharingEmotion) reasons.push(`sharing ${factors.emotion}`);
      if (factors.isListenerIntent) reasons.push(`intent: ${factors.intent}`);
      if (factors.isSharingContext) reasons.push('sharing context detected');
    } else if (brain === 'mentor') {
      if (factors.hasModerateEmotion) reasons.push('moderate emotional state');
      if (factors.isNeutralEmotion) reasons.push(`neutral emotion: ${factors.emotion}`);
      if (factors.isMentorIntent) reasons.push(`intent: ${factors.intent}`);
    }
    
    return `Selected ${brain} brain: ${reasons.join(', ')}`;
  }
}

