/**
 * Zenny AI Engine
 * Main integration point for all emotion analysis and AI features
 */

import { calculateEmotionScore, EmotionResult, EmotionHistory } from './emotionEngine';
import { calculateEmotionTrend, detectEmotionPatterns, TrendResult } from './trendAnalysis';
import { detectPatterns, identifyTriggers, predictNextEmotion, Pattern, Trigger } from './patternDetection';

export interface ZennyAnalysis {
  emotion: EmotionResult;
  trend: TrendResult;
  patterns: Pattern[];
  triggers: Trigger[];
  prediction: {
    predictedScore: number;
    confidence: number;
    likelyPattern: string;
  };
  insights: string[];
  recommendations: string[];
}

/**
 * Main function: Analyze text and generate comprehensive insights
 */
export function analyzeText(
  text: string,
  history: EmotionHistory[] = []
): ZennyAnalysis {
  // Calculate emotion score
  const emotion = calculateEmotionScore(text, history);

  // Calculate trend
  const trend = calculateEmotionTrend(history);

  // Detect patterns
  const patterns = detectPatterns(history);

  // Identify triggers
  const triggers = identifyTriggers(history);

  // Predict next emotion
  const prediction = predictNextEmotion(history);

  // Generate insights
  const insights = generateInsights(emotion, trend, patterns, triggers);

  // Generate recommendations
  const recommendations = generateRecommendations(emotion, trend, patterns);

  return {
    emotion,
    trend,
    patterns,
    triggers,
    prediction,
    insights,
    recommendations,
  };
}

/**
 * Generate human-readable insights
 */
function generateInsights(
  emotion: EmotionResult,
  trend: TrendResult,
  patterns: Pattern[],
  triggers: Trigger[]
): string[] {
  const insights: string[] = [];

  // Emotion-based insights
  if (emotion.score > 0.5) {
    insights.push('You\'re expressing strong positive emotions! Keep nurturing what brings you joy.');
  } else if (emotion.score < -0.5) {
    insights.push('You seem to be going through a challenging time. Remember, it\'s okay to feel this way.');
  } else if (emotion.intensity > 0.7) {
    insights.push('Your emotions are quite intense right now. Consider taking a moment to breathe.');
  }

  // Stability insights
  if (emotion.stability > 0.7) {
    insights.push('Your emotional state has been quite stable recently. This consistency is valuable.');
  } else if (emotion.stability < 0.3) {
    insights.push('You\'re experiencing emotional volatility. This might be a good time for self-care.');
  }

  // Trend insights
  if (trend.direction === 'improving' && trend.magnitude > 0.5) {
    insights.push('Your mood is trending upward! You\'re making positive progress.');
  } else if (trend.direction === 'declining' && trend.magnitude > 0.5) {
    insights.push('Your mood has been declining. Consider reaching out for support.');
  }

  // Pattern insights
  const recentPatterns = patterns.slice(-3);
  if (recentPatterns.some(p => p.type === 'recovery')) {
    insights.push('You\'ve shown resilience by recovering from emotional dips.');
  }
  if (recentPatterns.some(p => p.type === 'spike' && p.severity === 'high')) {
    insights.push('You\'ve experienced significant positive emotional spikes recently!');
  }

  // Trigger insights
  if (triggers.length > 0) {
    const topTrigger = triggers[0];
    if (Math.abs(topTrigger.averageImpact) > 0.3) {
      if (topTrigger.averageImpact > 0) {
        insights.push(`"${topTrigger.word}" seems to have a positive impact on your mood.`);
      } else {
        insights.push(`"${topTrigger.word}" appears to be a stressor for you.`);
      }
    }
  }

  return insights;
}

/**
 * Generate actionable recommendations
 */
function generateRecommendations(
  emotion: EmotionResult,
  trend: TrendResult,
  patterns: Pattern[]
): string[] {
  const recommendations: string[] = [];

  // Recommendations based on current emotion
  if (emotion.score < -0.3) {
    recommendations.push('Consider practicing deep breathing or meditation');
    recommendations.push('Try engaging in a favorite hobby or activity');
    recommendations.push('Reach out to a friend or loved one for support');
  } else if (emotion.score > 0.3) {
    recommendations.push('Keep doing what makes you feel good!');
    recommendations.push('Consider journaling about what\'s working well');
  }

  // Recommendations based on stability
  if (emotion.stability < 0.4) {
    recommendations.push('Establish a daily routine to help stabilize your mood');
    recommendations.push('Practice mindfulness to better understand your emotional patterns');
  }

  // Recommendations based on trends
  if (trend.direction === 'declining' && trend.magnitude > 0.3) {
    recommendations.push('Consider speaking with a mental health professional');
    recommendations.push('Focus on self-care activities that bring you comfort');
  }

  // Recommendations based on patterns
  const highSeverityDeclines = patterns.filter(
    p => p.type === 'decline' && p.severity === 'high'
  );
  if (highSeverityDeclines.length > 2) {
    recommendations.push('You\'ve had several significant emotional declines. Consider tracking triggers more closely');
  }

  // General wellness recommendations
  if (recommendations.length === 0) {
    recommendations.push('Continue monitoring your emotional patterns');
    recommendations.push('Stay connected with your support network');
    recommendations.push('Practice gratitude and self-compassion');
  }

  return recommendations.slice(0, 5); // Limit to 5 recommendations
}

/**
 * Calculate Emotional Stability Index (ESI) for display
 */
export function getESI(emotion: EmotionResult): {
  value: number; // 0-100
  label: string;
  color: string;
} {
  // ESI combines score and stability
  const esi = (emotion.scorePercentage * 0.6 + emotion.stability * 100 * 0.4);
  
  let label: string;
  let color: string;

  if (esi >= 70) {
    label = 'Excellent';
    color = 'hsl(var(--mood-positive))';
  } else if (esi >= 50) {
    label = 'Good';
    color = 'hsl(var(--mood-neutral))';
  } else if (esi >= 30) {
    label = 'Fair';
    color = 'hsl(var(--mood-neutral))';
  } else {
    label = 'Needs Attention';
    color = 'hsl(var(--mood-negative))';
  }

  return {
    value: Math.round(esi),
    label,
    color,
  };
}

