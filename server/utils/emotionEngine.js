/**
 * Zenny Emotional Stability Index (ESI) Formula - Server Implementation
 * JavaScript version for Node.js backend
 */

// Weight coefficients
const ALPHA = 0.4;
const BETA = 0.25;
const GAMMA = 0.25;
const DELTA = 0.1;
const EPSILON = 0.1;
const LAMBDA = 0.2;
const MAX_VOLATILITY = 2.0;

const POSITIVE_WORDS = {
  'happy': 0.8, 'joy': 0.9, 'excited': 0.7, 'great': 0.6, 'wonderful': 0.8,
  'amazing': 0.7, 'love': 1.0, 'good': 0.5, 'nice': 0.4, 'awesome': 0.7,
  'fantastic': 0.8, 'brilliant': 0.7, 'excellent': 0.8, 'perfect': 0.9,
  'grateful': 0.8, 'blessed': 0.9, 'content': 0.6, 'peaceful': 0.7,
  'hopeful': 0.7, 'optimistic': 0.7, 'confident': 0.6, 'proud': 0.7,
  'relieved': 0.6, 'calm': 0.5, 'relaxed': 0.5, 'energetic': 0.6,
  'motivated': 0.6, 'inspired': 0.7, 'appreciate': 0.6, 'thankful': 0.7,
};

const NEGATIVE_WORDS = {
  'sad': 0.8, 'angry': 0.7, 'frustrated': 0.7, 'terrible': 0.9, 'awful': 0.9,
  'hate': 1.0, 'bad': 0.5, 'horrible': 0.9, 'depressed': 0.9, 'anxious': 0.8,
  'worried': 0.7, 'stressed': 0.7, 'tired': 0.4, 'exhausted': 0.6,
  'lonely': 0.8, 'hurt': 0.7, 'disappointed': 0.6, 'upset': 0.7,
  'fear': 0.8, 'scared': 0.7, 'nervous': 0.6, 'overwhelmed': 0.8,
  'hopeless': 0.9, 'helpless': 0.8, 'guilty': 0.7, 'ashamed': 0.8,
  'embarrassed': 0.6, 'jealous': 0.6, 'envious': 0.5, 'bitter': 0.7,
};

const CONTEXT_PHRASES = {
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

function calculateLexicalSentiment(text) {
  const lowerText = text.toLowerCase();
  let positiveScore = 0;
  let negativeScore = 0;

  for (const [word, weight] of Object.entries(POSITIVE_WORDS)) {
    const regex = new RegExp(`\\b${word}\\w*\\b`, 'gi');
    const matches = lowerText.match(regex);
    if (matches) {
      positiveScore += matches.length * weight;
    }
  }

  for (const [word, weight] of Object.entries(NEGATIVE_WORDS)) {
    const regex = new RegExp(`\\b${word}\\w*\\b`, 'gi');
    const matches = lowerText.match(regex);
    if (matches) {
      negativeScore += matches.length * weight;
    }
  }

  const total = positiveScore + negativeScore;
  if (total === 0) return 0;
  
  return (positiveScore - negativeScore) / (total + EPSILON);
}

function calculateTemporalTrajectory(history) {
  if (!history || history.length < 2) return 0;

  let weightedSum = 0;
  let weightSum = 0;

  for (let i = 1; i < Math.min(history.length, 10); i++) {
    const weight = Math.exp(-LAMBDA * i);
    const diff = history[history.length - i].score - 
                 (history[history.length - i - 1]?.score || 0);
    weightedSum += weight * diff;
    weightSum += weight;
  }

  return weightSum > 0 ? weightedSum / weightSum : 0;
}

function calculateContextualWeighting(text) {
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

function calculateVolatility(history) {
  if (!history || history.length < 2) return 0.5;

  const recentScores = history.slice(-10).map(h => h.score);
  const mean = recentScores.reduce((a, b) => a + b, 0) / recentScores.length;
  const variance = recentScores.reduce((sum, score) => {
    return sum + Math.pow(score - mean, 2);
  }, 0) / recentScores.length;
  const stdDev = Math.sqrt(variance);

  const volatility = 1 - Math.min(stdDev / MAX_VOLATILITY, 1);
  return Math.max(0, Math.min(1, volatility));
}

function calculateIntensity(text, score) {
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

function calculateEmotionScore(text, history = []) {
  const L = calculateLexicalSentiment(text);
  const T = calculateTemporalTrajectory(history);
  const C = calculateContextualWeighting(text);
  const V = calculateVolatility(history);

  const rawScore = ALPHA * L + BETA * T + GAMMA * C + DELTA * V;
  const score = Math.max(-1, Math.min(1, rawScore));

  const scoreNormalized = (score + 1) / 2;
  const scorePercentage = scoreNormalized * 100;
  const stability = V;
  const intensity = calculateIntensity(text, score);

  let primaryEmotion = 'neutral';
  if (score > 0.2) {
    primaryEmotion = 'positive';
  } else if (score < -0.2) {
    primaryEmotion = 'negative';
  }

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

export { calculateEmotionScore };

