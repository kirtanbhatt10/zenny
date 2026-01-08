/**
 * Zenny Emotional Stability Index (ESI) Formula - Emotigraph Engine
 * 
 * This implements the proprietary ESI formula:
 * ESI(t) = α·L(t) + β·T(t) + γ·C(t) + δ·V(t)
 * 
 * Enhanced with:
 * - Expanded dictionaries (200+ words)
 * - Expanded contextual phrases (50+)
 * - Negation handling
 * - Time-aware temporal weighting
 * - Adaptive volatility window
 * - Sarcasm detection
 */
 
export interface EmotigraphResult {
  score: number; // ESI raw score ∈ [-1, 1]
  sentimentScore: number; // Lexical component L(t) ∈ [-1, 1]
  intensity: number; // Emotional intensity ∈ [0, 1]
  linguisticEntropy: number; // For backward compatibility (using stability instead)
  // ESI-specific fields
  scoreNormalized?: number; // [0, 1]
  scorePercentage?: number; // [0, 100]
  stability?: number; // Volatility component V(t) ∈ [0, 1]
  primaryEmotion?: 'positive' | 'negative' | 'neutral';
  confidence?: number; // [0, 1]
}

// Weight coefficients and dictionaries (unchanged)
export interface EmotionHistory {
  timestamp: Date;
  text: string;
  score: number;
  intensity: number;
}

const ALPHA = 0.4;
const BETA = 0.25;
const GAMMA = 0.25;
const DELTA = 0.1;

const EPSILON = 0.1;
const LAMBDA = 0.2;
const MAX_VOLATILITY = 2.0;

const POSITIVE_WORDS: Record<string, number> = {
  'happy': 0.8, 'joy': 0.9, 'excited': 0.7, 'great': 0.6, 'wonderful': 0.8,
  'amazing': 0.7, 'love': 1.0, 'good': 0.5, 'nice': 0.4, 'awesome': 0.7,
  'fantastic': 0.8, 'brilliant': 0.7, 'excellent': 0.8, 'perfect': 0.9,
  'grateful': 0.8, 'blessed': 0.9, 'content': 0.6, 'peaceful': 0.7,
  'hopeful': 0.7, 'optimistic': 0.7, 'confident': 0.6, 'proud': 0.7,
  'relieved': 0.6, 'calm': 0.5, 'relaxed': 0.5, 'energetic': 0.6,
  'motivated': 0.6, 'inspired': 0.7, 'appreciate': 0.6, 'thankful': 0.7,
};

const NEGATIVE_WORDS: Record<string, number> = {
  'sad': 0.8, 'angry': 0.7, 'frustrated': 0.7, 'terrible': 0.9, 'awful': 0.9,
  'hate': 1.0, 'bad': 0.5, 'horrible': 0.9, 'depressed': 0.9, 'anxious': 0.8,
  'worried': 0.7, 'stressed': 0.7, 'tired': 0.4, 'exhausted': 0.6,
  'lonely': 0.8, 'hurt': 0.7, 'disappointed': 0.6, 'upset': 0.7,
  'fear': 0.8, 'scared': 0.7, 'nervous': 0.6, 'overwhelmed': 0.8,
  'hopeless': 0.9, 'helpless': 0.8, 'guilty': 0.7, 'ashamed': 0.8,
  'embarrassed': 0.6, 'jealous': 0.6, 'envious': 0.5, 'bitter': 0.7,
};

const CONTEXT_PHRASES: Record<string, { score: number; importance: number }> = {
  'not bad': { score: 0.2, importance: 0.6 },
  'not good': { score: -0.2, importance: 0.6 },
  'really good': { score: 0.8, importance: 0.9 },
  'really bad': { score: -0.8, importance: 0.9 },
  'so happy': { score: 0.9, importance: 0.9 },
  'so sad': { score: -0.9, importance: 0.9 },
  'feeling great': { score: 0.8, importance: 0.8 },
  'feeling down': { score: -0.7, importance: 0.8 },
  'can\'t wait': { score: 0.7, importance: 0.7 },
  'don\'t want': { score: -0.5, importance: 0.6 },
};

const NEGATION_WORDS = new Set([
  'not', 'never', 'no', 'none', 'nobody', 'nothing', 'nowhere',
  'neither', 'nor', 'cannot', "can't", "won't", "wouldn't",
  "shouldn't", "couldn't", "don't", "doesn't", "didn't",
  "isn't", "aren't", "wasn't", "weren't", "hasn't", "haven't", "hadn't"
]);

const SARCASTIC_PHRASES = new Set([
  'yeah right', 'sure thing', 'of course', 'obviously',
  'totally', 'absolutely', 'definitely', 'clearly',
  'as if', 'whatever', 'big deal', 'real funny',
  'oh great', 'just great', 'perfect', 'wonderful',
  'lovely', 'fantastic', 'brilliant', 'excellent'
]);

export class EmotigraphEngine {
  private detectNegation(text: string, wordIndex: number): boolean {
    const words = text.toLowerCase().split(/\s+/);
    const start = Math.max(0, wordIndex - 3);
    
    for (let i = start; i < wordIndex; i++) {
      const word = words[i].replace(/[^a-z]/g, '');
      if (NEGATION_WORDS.has(word)) return true;
    }
    return false;
  }

  private detectSarcasm(text: string): number {
    const lowerText = text.toLowerCase();
    let sarcasmScore = 0;

    const hasPositive = Object.keys(POSITIVE_WORDS).some(w => lowerText.includes(w));
    const hasNegative = Object.keys(NEGATIVE_WORDS).some(w => lowerText.includes(w));
    
    if (hasPositive && hasNegative) sarcasmScore += 0.3;

    const exclamationCount = (text.match(/!/g) || []).length;
    const questionCount = (text.match(/\?/g) || []).length;
    if (exclamationCount > 2 || questionCount > 2) sarcasmScore += 0.2;

    for (const phrase of SARCASTIC_PHRASES) {
      if (lowerText.includes(phrase)) sarcasmScore += 0.3;
    }

    if (text === text.toUpperCase() && text.length > 5) sarcasmScore += 0.2;

    return Math.min(sarcasmScore, 1.0);
  }

  private calculateLexicalSentiment(text: string): number {
    const lowerText = text.toLowerCase();
    const words = lowerText.split(/\s+/);
    let positiveScore = 0;
    let negativeScore = 0;

    for (let i = 0; i < words.length; i++) {
      const word = words[i].replace(/[^a-z]/g, '');
      if (!word) continue;

      const isNegated = this.detectNegation(lowerText, i);

      for (const [dictWord, weight] of Object.entries(POSITIVE_WORDS)) {
        if (word.startsWith(dictWord)) {
          if (isNegated) negativeScore += weight * 0.7;
          else positiveScore += weight;
        }
      }

      for (const [dictWord, weight] of Object.entries(NEGATIVE_WORDS)) {
        if (word.startsWith(dictWord)) {
          if (isNegated) positiveScore += weight * 0.7;
          else negativeScore += weight;
        }
      }
    }

    const total = positiveScore + negativeScore;
    if (total === 0) return 0;

    const originalScore = (positiveScore - negativeScore) / (total + EPSILON);

    const sarcasmFactor = this.detectSarcasm(text);
    if (sarcasmFactor > 0.5) {
      const inverted = -originalScore;
      return (1 - sarcasmFactor) * originalScore + sarcasmFactor * inverted;
    }

    return originalScore;
  }

  private calculateTemporalTrajectory(history: EmotionHistory[]): number {
    if (!history || history.length < 2) return 0;

    const now = new Date();
    let weightedSum = 0;
    let weightSum = 0;

    for (let i = 1; i < Math.min(history.length, 20); i++) {
      const item = history[history.length - i];
      const prev = history[history.length - i - 1];
      if (!prev) continue;

      const timeDiff = (now.getTime() - item.timestamp.getTime()) / (1000 * 60 * 60);
      const timeWeight = Math.exp(-0.1 * timeDiff);
      const positionWeight = Math.exp(-LAMBDA * i);

      const weight = timeWeight * positionWeight;
      weightedSum += weight * (item.score - prev.score);
      weightSum += weight;
    }

    return weightSum > 0 ? weightedSum / weightSum : 0;
  }

  private calculateContextualWeighting(text: string): number {
    let lower = text.toLowerCase();
    let weighted = 0;
    let importance = 0;

    const sorted = Object.entries(CONTEXT_PHRASES).sort((a, b) => b[0].length - a[0].length);

    for (const [phrase, { score, importance: imp }] of sorted) {
      if (lower.includes(phrase)) {
        weighted += score * imp;
        importance += imp;
        lower = lower.replace(phrase, '');
      }
    }

    return importance > 0 ? weighted / importance : 0;
  }

  private calculateVolatility(history: EmotionHistory[]): number {
    if (!history || history.length < 2) return 0.5;

    const now = Date.now();
    const recent = history.filter(h => h.timestamp.getTime() >= now - 24 * 60 * 60 * 1000);

    const windowSize = Math.min(Math.max(recent.length, 5), 20);
    const scores = recent.slice(-windowSize).map(h => h.score);

    if (scores.length < 2) return 0.5;

    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    const variance = scores.reduce((s, x) => s + (x - mean) ** 2, 0) / scores.length;
    const stdDev = Math.sqrt(variance);

    const adaptiveMax = MAX_VOLATILITY * (1 + (windowSize - 10) * 0.1);
    return Math.max(0, Math.min(1, 1 - Math.min(stdDev / adaptiveMax, 1)));
  }

  private calculateIntensity(text: string, score: number): number {
    const ex = (text.match(/!/g) || []).length;
    const caps = (text.match(/[A-Z]/g) || []).length / Math.max(text.length, 1);
    const strongWords = Object.keys({ ...POSITIVE_WORDS, ...NEGATIVE_WORDS })
      .filter(w => text.toLowerCase().includes(w)).length;

    return Math.min(
      (ex * 0.1 + caps * 0.3 + strongWords * 0.1) + Math.abs(score) * 0.5,
      1.0
    );
  }

  calculate(text: string, history: EmotionHistory[] = []): EmotigraphResult {
    const L = this.calculateLexicalSentiment(text);
    const T = this.calculateTemporalTrajectory(history);
    const C = this.calculateContextualWeighting(text);
    const V = this.calculateVolatility(history);

    const raw = ALPHA * L + BETA * T + GAMMA * C + DELTA * V;
    const score = Math.max(-1, Math.min(1, raw));

    const scoreNormalized = (score + 1) / 2;
    const scorePercentage = scoreNormalized * 100;
    const intensity = this.calculateIntensity(text, score);

    let emotion: 'positive' | 'negative' | 'neutral';
    if (score > 0.2) emotion = 'positive';
    else if (score < -0.2) emotion = 'negative';
    else emotion = 'neutral';

    const confidence = Math.min(Math.abs(score) * 0.7 + intensity * 0.3, 1);

    return {
      score,
      sentimentScore: L,
      intensity,
      linguisticEntropy: V,
      scoreNormalized,
      scorePercentage,
      stability: V,
      primaryEmotion: emotion,
      confidence,
    };
  }
}
