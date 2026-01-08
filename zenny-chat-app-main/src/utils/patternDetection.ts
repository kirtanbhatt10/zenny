/**
 * Pattern Detection Utilities
 * Detects emotional patterns, triggers, and behavioral insights
 */

import { EmotionHistory } from './emotionEngine';

export interface Pattern {
  type: 'trigger' | 'cycle' | 'spike' | 'decline' | 'recovery';
  startTime: Date;
  endTime: Date;
  severity: 'low' | 'medium' | 'high';
  description: string;
}

export interface Trigger {
  word: string;
  frequency: number;
  averageImpact: number; // Average emotion change when this word appears
}

/**
 * Detect emotional patterns in history
 */
export function detectPatterns(history: EmotionHistory[]): Pattern[] {
  const patterns: Pattern[] = [];

  if (history.length < 3) return patterns;

  const scores = history.map(h => h.score);
  const timestamps = history.map(h => h.timestamp);

  // Detect spikes (sudden positive changes)
  for (let i = 1; i < scores.length - 1; i++) {
    const change = scores[i] - scores[i - 1];
    if (change > 0.4) {
      patterns.push({
        type: 'spike',
        startTime: timestamps[i - 1],
        endTime: timestamps[i],
        severity: change > 0.6 ? 'high' : change > 0.5 ? 'medium' : 'low',
        description: `Emotional spike detected (+${change.toFixed(2)})`,
      });
    }
  }

  // Detect declines (sudden negative changes)
  for (let i = 1; i < scores.length - 1; i++) {
    const change = scores[i] - scores[i - 1];
    if (change < -0.4) {
      patterns.push({
        type: 'decline',
        startTime: timestamps[i - 1],
        endTime: timestamps[i],
        severity: change < -0.6 ? 'high' : change < -0.5 ? 'medium' : 'low',
        description: `Emotional decline detected (${change.toFixed(2)})`,
      });
    }
  }

  // Detect recovery patterns (decline followed by improvement)
  for (let i = 2; i < scores.length; i++) {
    const decline = scores[i - 1] - scores[i - 2];
    const recovery = scores[i] - scores[i - 1];
    if (decline < -0.3 && recovery > 0.3) {
      patterns.push({
        type: 'recovery',
        startTime: timestamps[i - 2],
        endTime: timestamps[i],
        severity: Math.abs(decline) + recovery > 0.8 ? 'high' : 'medium',
        description: `Recovery pattern detected after decline`,
      });
    }
  }

  // Detect cycles (repeating patterns)
  const windowSize = Math.min(10, Math.floor(history.length / 2));
  if (windowSize >= 3) {
    for (let start = 0; start <= history.length - windowSize * 2; start++) {
      const firstWindow = scores.slice(start, start + windowSize);
      const secondWindow = scores.slice(start + windowSize, start + windowSize * 2);
      
      // Calculate correlation
      const mean1 = firstWindow.reduce((a, b) => a + b, 0) / firstWindow.length;
      const mean2 = secondWindow.reduce((a, b) => a + b, 0) / secondWindow.length;
      
      let covariance = 0;
      let variance1 = 0;
      let variance2 = 0;
      
      for (let i = 0; i < windowSize; i++) {
        const diff1 = firstWindow[i] - mean1;
        const diff2 = secondWindow[i] - mean2;
        covariance += diff1 * diff2;
        variance1 += diff1 * diff1;
        variance2 += diff2 * diff2;
      }
      
      const correlation = covariance / Math.sqrt(variance1 * variance2);
      
      if (correlation > 0.7) {
        patterns.push({
          type: 'cycle',
          startTime: timestamps[start],
          endTime: timestamps[start + windowSize * 2 - 1],
          severity: correlation > 0.85 ? 'high' : 'medium',
          description: `Cyclical pattern detected (correlation: ${correlation.toFixed(2)})`,
        });
      }
    }
  }

  return patterns;
}

/**
 * Identify emotional triggers from text history
 */
export function identifyTriggers(history: EmotionHistory[]): Trigger[] {
  const triggerMap = new Map<string, { count: number; totalImpact: number }>();

  // Common trigger words/phrases
  const triggerKeywords = [
    'work', 'job', 'boss', 'deadline', 'meeting',
    'family', 'friend', 'relationship', 'partner',
    'money', 'bills', 'payment', 'expense',
    'health', 'doctor', 'pain', 'sick',
    'sleep', 'tired', 'exhausted', 'rest',
    'exercise', 'gym', 'workout', 'fitness',
    'food', 'eat', 'meal', 'hungry',
    'weather', 'rain', 'sunny', 'cold',
  ];

  for (let i = 1; i < history.length; i++) {
    const current = history[i];
    const previous = history[i - 1];
    const impact = current.score - previous.score;
    const text = current.text.toLowerCase();

    for (const keyword of triggerKeywords) {
      if (text.includes(keyword)) {
        const existing = triggerMap.get(keyword) || { count: 0, totalImpact: 0 };
        triggerMap.set(keyword, {
          count: existing.count + 1,
          totalImpact: existing.totalImpact + impact,
        });
      }
    }
  }

  // Convert to array and calculate averages
  const triggers: Trigger[] = Array.from(triggerMap.entries())
    .map(([word, data]) => ({
      word,
      frequency: data.count,
      averageImpact: data.totalImpact / data.count,
    }))
    .sort((a, b) => Math.abs(b.averageImpact) - Math.abs(a.averageImpact))
    .slice(0, 10); // Top 10 triggers

  return triggers;
}

/**
 * Predict next emotional state based on patterns
 */
export function predictNextEmotion(history: EmotionHistory[]): {
  predictedScore: number;
  confidence: number;
  likelyPattern: string;
} {
  if (history.length < 3) {
    return {
      predictedScore: history[history.length - 1]?.score || 0,
      confidence: 0.3,
      likelyPattern: 'insufficient_data',
    };
  }

  const recent = history.slice(-10);
  const scores = recent.map(h => h.score);
  const lastScore = scores[scores.length - 1];

  // Simple moving average with trend
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const trend = (scores[scores.length - 1] - scores[0]) / scores.length;

  // Predict using exponential smoothing
  let predicted = lastScore;
  let alpha = 0.3; // Smoothing factor
  
  for (let i = scores.length - 2; i >= 0; i--) {
    predicted = alpha * scores[i] + (1 - alpha) * predicted;
    alpha *= 0.9; // Decay smoothing factor
  }

  // Add trend component
  predicted += trend * 0.5;

  // Clamp to valid range
  predicted = Math.max(-1, Math.min(1, predicted));

  // Calculate confidence based on data consistency
  const variance = scores.reduce((sum, score) => {
    return sum + Math.pow(score - avg, 2);
  }, 0) / scores.length;
  const confidence = Math.max(0.3, Math.min(0.9, 1 - Math.sqrt(variance)));

  // Determine likely pattern
  let likelyPattern = 'stable';
  if (trend > 0.1) {
    likelyPattern = 'improving';
  } else if (trend < -0.1) {
    likelyPattern = 'declining';
  } else if (Math.abs(lastScore - avg) > 0.3) {
    likelyPattern = 'volatile';
  }

  return {
    predictedScore: predicted,
    confidence,
    likelyPattern,
  };
}

