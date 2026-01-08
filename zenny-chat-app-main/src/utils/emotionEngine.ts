/**
 * Zenny Emotional Stability Index (ESI) Formula
 * 
 * Original mathematical formula for emotional analysis
 * Copyright (c) 2025 Zenny - All Rights Reserved
 * 
 * This formula calculates emotional tone, trajectory, and stability
 * using a multi-dimensional approach combining lexical analysis,
 * temporal patterns, and contextual weighting.
 */

export interface EmotionResult {
  score: number; // -1 to 1 scale
  scoreNormalized: number; // 0 to 1 scale
  scorePercentage: number; // 0 to 100 scale
  stability: number; // 0 to 1 (higher = more stable)
  intensity: number; // 0 to 1 (emotional intensity)
  primaryEmotion: 'positive' | 'negative' | 'neutral';
  confidence: number; // 0 to 1
}

export interface EmotionHistory {
  timestamp: Date;
  text: string;
  score: number;
  intensity: number;
}

/**
 * ZENNY EMOTIONAL STABILITY INDEX (ESI) FORMULA
 * 
 * ESI(t) = α·L(t) + β·T(t) + γ·C(t) + δ·V(t)
 * 
 * Where:
 * - ESI(t) = Emotional Stability Index at time t
 * - L(t) = Lexical Sentiment Component
 * - T(t) = Temporal Trajectory Component  
 * - C(t) = Contextual Weighting Component
 * - V(t) = Volatility/Stability Component
 * - α, β, γ, δ = Weight coefficients (α + β + γ + δ = 1)
 * 
 * COMPONENT FORMULAS:
 * 
 * 1. LEXICAL SENTIMENT (L):
 *    L(t) = (P(t) - N(t)) / (P(t) + N(t) + ε)
 *    - P(t) = weighted positive word count
 *    - N(t) = weighted negative word count
 *    - ε = smoothing factor (0.1)
 * 
 * 2. TEMPORAL TRAJECTORY (T):
 *    T(t) = Σ[w(i) · (E(t-i) - E(t-i-1))] / Σ[w(i)]
 *    - E(t-i) = emotion score at time t-i
 *    - w(i) = exponential decay weight: w(i) = e^(-λ·i)
 *    - λ = decay rate (0.2)
 * 
 * 3. CONTEXTUAL WEIGHTING (C):
 *    C(t) = Σ[c(j) · I(j)] / Σ[I(j)]
 *    - c(j) = context score for phrase j
 *    - I(j) = importance weight for phrase j
 * 
 * 4. VOLATILITY/STABILITY (V):
 *    V(t) = 1 - (σ(E[t-n:t]) / max_volatility)
 *    - σ = standard deviation of recent emotions
 *    - max_volatility = normalization constant (2.0)
 * 
 * FINAL SCORES:
 * - Raw Score: ESI(t) ∈ [-1, 1]
 * - Normalized: (ESI(t) + 1) / 2 ∈ [0, 1]
 * - Percentage: ((ESI(t) + 1) / 2) * 100 ∈ [0, 100]
 */

// Weight coefficients (sum to 1.0)
const ALPHA = 0.4; // Lexical weight
const BETA = 0.25; // Temporal weight
const GAMMA = 0.25; // Contextual weight
const DELTA = 0.1; // Volatility weight

// Constants
const EPSILON = 0.1; // Smoothing factor
const LAMBDA = 0.2; // Temporal decay rate
const MAX_VOLATILITY = 2.0; // Max volatility for normalization

// Emotion word dictionaries with weights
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

// Contextual phrases with importance weights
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

/**
 * Calculate Lexical Sentiment Component (L)
 */
function calculateLexicalSentiment(text: string): number {
  const lowerText = text.toLowerCase();
  let positiveScore = 0;
  let negativeScore = 0;

  // Count positive words
  for (const [word, weight] of Object.entries(POSITIVE_WORDS)) {
    const regex = new RegExp(`\\b${word}\\w*\\b`, 'gi');
    const matches = lowerText.match(regex);
    if (matches) {
      positiveScore += matches.length * weight;
    }
  }

  // Count negative words
  for (const [word, weight] of Object.entries(NEGATIVE_WORDS)) {
    const regex = new RegExp(`\\b${word}\\w*\\b`, 'gi');
    const matches = lowerText.match(regex);
    if (matches) {
      negativeScore += matches.length * weight;
    }
  }

  // Apply formula: L = (P - N) / (P + N + ε)
  const total = positiveScore + negativeScore;
  if (total === 0) return 0;
  
  return (positiveScore - negativeScore) / (total + EPSILON);
}

/**
 * Calculate Temporal Trajectory Component (T)
 */
function calculateTemporalTrajectory(history: EmotionHistory[]): number {
  if (history.length < 2) return 0;

  let weightedSum = 0;
  let weightSum = 0;

  // Calculate weighted differences with exponential decay
  for (let i = 1; i < Math.min(history.length, 10); i++) {
    const weight = Math.exp(-LAMBDA * i);
    const diff = history[history.length - i].score - 
                 (history[history.length - i - 1]?.score || 0);
    weightedSum += weight * diff;
    weightSum += weight;
  }

  return weightSum > 0 ? weightedSum / weightSum : 0;
}

/**
 * Calculate Contextual Weighting Component (C)
 */
function calculateContextualWeighting(text: string): number {
  const lowerText = text.toLowerCase();
  let weightedSum = 0;
  let importanceSum = 0;

  for (const [phrase, { score, importance }] of Object.entries(CONTEXT_PHRASES)) {
    if (lowerText.includes(phrase)) {
      weightedSum += score * importance;
      importanceSum += importance;
    }
  }

  return importanceSum > 0 ? weightedSum / importanceSum : 0;
}

/**
 * Calculate Volatility/Stability Component (V)
 */
function calculateVolatility(history: EmotionHistory[]): number {
  if (history.length < 2) return 0.5; // Neutral stability for new users

  const recentScores = history.slice(-10).map(h => h.score);
  const mean = recentScores.reduce((a, b) => a + b, 0) / recentScores.length;
  const variance = recentScores.reduce((sum, score) => {
    return sum + Math.pow(score - mean, 2);
  }, 0) / recentScores.length;
  const stdDev = Math.sqrt(variance);

  // V = 1 - (σ / max_volatility), clamped to [0, 1]
  const volatility = 1 - Math.min(stdDev / MAX_VOLATILITY, 1);
  return Math.max(0, Math.min(1, volatility));
}

/**
 * Calculate Emotional Intensity
 */
function calculateIntensity(text: string, score: number): number {
  // Intensity based on exclamation marks, caps, and word strength
  const exclamations = (text.match(/!/g) || []).length;
  const capsRatio = (text.match(/[A-Z]/g) || []).length / Math.max(text.length, 1);
  const strongWords = Object.keys({ ...POSITIVE_WORDS, ...NEGATIVE_WORDS })
    .filter(word => text.toLowerCase().includes(word))
    .length;

  const intensity = Math.min(
    (exclamations * 0.1 + capsRatio * 0.3 + strongWords * 0.1) + Math.abs(score) * 0.5,
    1.0
  );

  return Math.max(0, Math.min(1, intensity));
}

/**
 * Main function: Calculate Emotional Stability Index (ESI)
 */
export function calculateEmotionScore(
  text: string,
  history: EmotionHistory[] = []
): EmotionResult {
  // Calculate components
  const L = calculateLexicalSentiment(text);
  const T = calculateTemporalTrajectory(history);
  const C = calculateContextualWeighting(text);
  const V = calculateVolatility(history);

  // Calculate ESI: ESI = α·L + β·T + γ·C + δ·V
  const rawScore = ALPHA * L + BETA * T + GAMMA * C + DELTA * V;

  // Clamp to [-1, 1]
  const score = Math.max(-1, Math.min(1, rawScore));

  // Calculate derived metrics
  const scoreNormalized = (score + 1) / 2; // [0, 1]
  const scorePercentage = scoreNormalized * 100; // [0, 100]
  const stability = V; // Volatility component is stability
  const intensity = calculateIntensity(text, score);

  // Determine primary emotion
  let primaryEmotion: 'positive' | 'negative' | 'neutral';
  if (score > 0.2) {
    primaryEmotion = 'positive';
  } else if (score < -0.2) {
    primaryEmotion = 'negative';
  } else {
    primaryEmotion = 'neutral';
  }

  // Calculate confidence based on signal strength
  const confidence = Math.min(
    (Math.abs(score) * 0.7 + intensity * 0.3),
    1.0
  );

  return {
    score,
    scoreNormalized,
    scorePercentage,
    stability,
    intensity,
    primaryEmotion,
    confidence,
  };
}

