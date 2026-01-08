/**
 * Trend Analysis Utilities
 * Analyzes emotional trends over time and predicts future states
 */

import { EmotionHistory } from './emotionEngine';

export interface TrendResult {
  direction: 'improving' | 'declining' | 'stable';
  magnitude: number; // 0 to 1
  velocity: number; // Rate of change
  acceleration: number; // Rate of change of velocity
  prediction: number; // Predicted next score
  confidence: number; // 0 to 1
}

/**
 * Calculate emotional trend from history
 */
export function calculateEmotionTrend(history: EmotionHistory[]): TrendResult {
  if (history.length < 2) {
    return {
      direction: 'stable',
      magnitude: 0,
      velocity: 0,
      acceleration: 0,
      prediction: history[0]?.score || 0,
      confidence: 0,
    };
  }

  // Use recent history (last 20 points or all if less)
  const recent = history.slice(-20);
  const scores = recent.map(h => h.score);
  const timestamps = recent.map(h => h.timestamp.getTime());

  // Calculate velocity (first derivative) using linear regression
  const n = scores.length;
  const sumX = timestamps.reduce((a, b) => a + b, 0);
  const sumY = scores.reduce((a, b) => a + b, 0);
  const sumXY = timestamps.reduce((sum, x, i) => sum + x * scores[i], 0);
  const sumX2 = timestamps.reduce((sum, x) => sum + x * x, 0);

  // Normalize timestamps to prevent overflow
  const baseTime = timestamps[0];
  const normalizedX = timestamps.map(t => (t - baseTime) / 1000); // Convert to seconds
  const sumXN = normalizedX.reduce((a, b) => a + b, 0);
  const sumXYN = normalizedX.reduce((sum, x, i) => sum + x * scores[i], 0);
  const sumX2N = normalizedX.reduce((sum, x) => sum + x * x, 0);

  // Linear regression: y = mx + b
  const denominator = n * sumX2N - sumXN * sumXN;
  const velocity = denominator !== 0 
    ? (n * sumXYN - sumXN * sumY) / denominator
    : 0;

  // Calculate acceleration (second derivative) using second-order differences
  let acceleration = 0;
  if (scores.length >= 3) {
    const velocities: number[] = [];
    for (let i = 1; i < scores.length; i++) {
      const dt = (timestamps[i] - timestamps[i - 1]) / 1000; // seconds
      if (dt > 0) {
        velocities.push((scores[i] - scores[i - 1]) / dt);
      }
    }
    
    if (velocities.length >= 2) {
      const avgAccel = velocities.slice(1).map((v, i) => {
        const dt = (timestamps[i + 2] - timestamps[i + 1]) / 1000;
        return dt > 0 ? (v - velocities[i]) / dt : 0;
      });
      acceleration = avgAccel.reduce((a, b) => a + b, 0) / avgAccel.length;
    }
  }

  // Determine direction
  let direction: 'improving' | 'declining' | 'stable';
  if (velocity > 0.01) {
    direction = 'improving';
  } else if (velocity < -0.01) {
    direction = 'declining';
  } else {
    direction = 'stable';
  }

  // Calculate magnitude (normalized velocity)
  const magnitude = Math.min(Math.abs(velocity) * 10, 1);

  // Predict next score using linear extrapolation with acceleration
  const lastScore = scores[scores.length - 1];
  const avgTimeDelta = (timestamps[timestamps.length - 1] - timestamps[0]) / (n - 1) / 1000;
  const prediction = lastScore + velocity * avgTimeDelta + 0.5 * acceleration * avgTimeDelta * avgTimeDelta;
  const clampedPrediction = Math.max(-1, Math.min(1, prediction));

  // Calculate confidence based on data quality
  const scoreVariance = scores.reduce((sum, score) => {
    const mean = sumY / n;
    return sum + Math.pow(score - mean, 2);
  }, 0) / n;
  const confidence = Math.min(1 - Math.sqrt(scoreVariance) / 2, 1);

  return {
    direction,
    magnitude,
    velocity,
    acceleration,
    prediction: clampedPrediction,
    confidence: Math.max(0, confidence),
  };
}

/**
 * Detect patterns in emotional history
 */
export function detectEmotionPatterns(history: EmotionHistory[]): {
  cycles: number; // Number of emotional cycles detected
  period: number | null; // Average period in minutes
  amplitude: number; // Average amplitude of cycles
} {
  if (history.length < 6) {
    return { cycles: 0, period: null, amplitude: 0 };
  }

  const scores = history.map(h => h.score);
  const timestamps = history.map(h => h.timestamp.getTime());

  // Simple peak detection
  const peaks: number[] = [];
  const valleys: number[] = [];

  for (let i = 1; i < scores.length - 1; i++) {
    if (scores[i] > scores[i - 1] && scores[i] > scores[i + 1] && scores[i] > 0.1) {
      peaks.push(i);
    }
    if (scores[i] < scores[i - 1] && scores[i] < scores[i + 1] && scores[i] < -0.1) {
      valleys.push(i);
    }
  }

  const cycles = Math.min(peaks.length, valleys.length);
  
  // Calculate average period
  let period: number | null = null;
  if (cycles > 1) {
    const peakIntervals: number[] = [];
    for (let i = 1; i < peaks.length; i++) {
      const interval = (timestamps[peaks[i]] - timestamps[peaks[i - 1]]) / (1000 * 60); // minutes
      peakIntervals.push(interval);
    }
    period = peakIntervals.reduce((a, b) => a + b, 0) / peakIntervals.length;
  }

  // Calculate average amplitude
  let amplitude = 0;
  if (cycles > 0) {
    const amplitudes: number[] = [];
    for (let i = 0; i < Math.min(peaks.length, valleys.length); i++) {
      amplitudes.push(Math.abs(scores[peaks[i]] - scores[valleys[i]]));
    }
    amplitude = amplitudes.reduce((a, b) => a + b, 0) / amplitudes.length;
  }

  return {
    cycles,
    period,
    amplitude,
  };
}

