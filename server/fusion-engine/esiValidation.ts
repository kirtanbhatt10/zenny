/**
 * ESI Validation Framework
 * 
 * Provides validation and testing utilities for the ESI algorithm
 * Copyright (c) 2025 Zenny - All Rights Reserved
 */

import { EmotigraphEngine, EmotigraphResult } from './emotigraph';

export interface ValidationDataset {
  text: string;
  expectedScore: number; // -1 to 1
  expectedEmotion: 'positive' | 'negative' | 'neutral';
  description?: string;
}

export interface ValidationResult {
  accuracy: number; // 0 to 1
  mse: number; // Mean Squared Error
  mae: number; // Mean Absolute Error
  emotionAccuracy: number; // Emotion classification accuracy
  details: Array<{
    text: string;
    expected: number;
    actual: number;
    expectedEmotion: string;
    actualEmotion: string;
    error: number;
    emotionMatch: boolean;
  }>;
}

/**
 * Standard validation dataset with known sentiment examples
 */
export const VALIDATION_DATASET: ValidationDataset[] = [
  // Strong positive
  { text: "I'm feeling really great today!", expectedScore: 0.7, expectedEmotion: 'positive' },
  { text: "This is absolutely amazing! I love it!", expectedScore: 0.85, expectedEmotion: 'positive' },
  { text: "I'm so happy and excited!", expectedScore: 0.8, expectedEmotion: 'positive' },
  { text: "Wonderful! Fantastic! Perfect!", expectedScore: 0.9, expectedEmotion: 'positive' },
  
  // Moderate positive
  { text: "I'm feeling good today", expectedScore: 0.5, expectedEmotion: 'positive' },
  { text: "That's nice, I appreciate it", expectedScore: 0.4, expectedEmotion: 'positive' },
  { text: "Pretty good, not bad at all", expectedScore: 0.3, expectedEmotion: 'positive' },
  
  // Strong negative
  { text: "This is terrible, I hate it", expectedScore: -0.8, expectedEmotion: 'negative' },
  { text: "I'm so sad and depressed", expectedScore: -0.85, expectedEmotion: 'negative' },
  { text: "Absolutely awful, completely devastated", expectedScore: -0.9, expectedEmotion: 'negative' },
  { text: "I'm really frustrated and angry", expectedScore: -0.7, expectedEmotion: 'negative' },
  
  // Moderate negative
  { text: "I'm feeling a bit down", expectedScore: -0.4, expectedEmotion: 'negative' },
  { text: "That's not good at all", expectedScore: -0.5, expectedEmotion: 'negative' },
  { text: "I'm worried and anxious", expectedScore: -0.6, expectedEmotion: 'negative' },
  
  // Neutral
  { text: "The weather is okay", expectedScore: 0.0, expectedEmotion: 'neutral' },
  { text: "I don't have strong feelings about this", expectedScore: 0.0, expectedEmotion: 'neutral' },
  { text: "It's fine, nothing special", expectedScore: 0.0, expectedEmotion: 'neutral' },
  
  // Negation cases
  { text: "I'm not happy about this", expectedScore: -0.3, expectedEmotion: 'negative' },
  { text: "It's not bad, I guess", expectedScore: 0.2, expectedEmotion: 'neutral' },
  { text: "I'm not sad, just tired", expectedScore: -0.2, expectedEmotion: 'neutral' },
  { text: "Not great, but not terrible either", expectedScore: -0.1, expectedEmotion: 'neutral' },
  
  // Contextual phrases
  { text: "I can't wait for the weekend!", expectedScore: 0.6, expectedEmotion: 'positive' },
  { text: "I don't want to go there", expectedScore: -0.4, expectedEmotion: 'negative' },
  { text: "Really good job on that!", expectedScore: 0.7, expectedEmotion: 'positive' },
  { text: "Really bad situation we're in", expectedScore: -0.7, expectedEmotion: 'negative' },
  
  // Mixed sentiment
  { text: "I'm happy but also worried", expectedScore: 0.0, expectedEmotion: 'neutral' },
  { text: "Good news and bad news", expectedScore: 0.0, expectedEmotion: 'neutral' },
  
  // Intensity variations
  { text: "GREAT!!!", expectedScore: 0.7, expectedEmotion: 'positive' },
  { text: "terrible...", expectedScore: -0.7, expectedEmotion: 'negative' },
  
  // Sarcasm (should be detected and inverted)
  { text: "Oh great, just what I needed", expectedScore: -0.3, expectedEmotion: 'negative' },
  { text: "Yeah right, that's wonderful", expectedScore: -0.4, expectedEmotion: 'negative' },
];

/**
 * Validate ESI algorithm against validation dataset
 */
export function validateESI(engine: EmotigraphEngine): ValidationResult {
  const details: ValidationResult['details'] = [];
  let totalSquaredError = 0;
  let totalAbsoluteError = 0;
  let correctEmotions = 0;
  
  for (const item of VALIDATION_DATASET) {
    const result: EmotigraphResult = engine.calculate(item.text);
    const error = result.score - item.expectedScore;
    const absoluteError = Math.abs(error);
    const squaredError = error * error;
    
    totalSquaredError += squaredError;
    totalAbsoluteError += absoluteError;
    
    const actualEmotion = result.score > 0.2 ? 'positive' : 
                         result.score < -0.2 ? 'negative' : 'neutral';
    const emotionMatch = actualEmotion === item.expectedEmotion;
    
    if (emotionMatch) {
      correctEmotions++;
    }
    
    details.push({
      text: item.text,
      expected: item.expectedScore,
      actual: result.score,
      expectedEmotion: item.expectedEmotion,
      actualEmotion,
      error: absoluteError,
      emotionMatch,
    });
  }
  
  const mse = totalSquaredError / VALIDATION_DATASET.length;
  const mae = totalAbsoluteError / VALIDATION_DATASET.length;
  const emotionAccuracy = correctEmotions / VALIDATION_DATASET.length;
  
  // Calculate overall accuracy (1 - normalized MAE, where max error is 2.0)
  const maxPossibleError = 2.0; // Range is -1 to 1, so max error is 2
  const accuracy = Math.max(0, 1 - (mae / maxPossibleError));
  
  return {
    accuracy,
    mse,
    mae,
    emotionAccuracy,
    details,
  };
}

/**
 * Run validation and print results
 */
export function runValidation(engine: EmotigraphEngine = new EmotigraphEngine()): void {
  console.log('=== ESI Algorithm Validation ===\n');
  
  const result = validateESI(engine);
  
  console.log(`Overall Accuracy: ${(result.accuracy * 100).toFixed(2)}%`);
  console.log(`Mean Squared Error: ${result.mse.toFixed(4)}`);
  console.log(`Mean Absolute Error: ${result.mae.toFixed(4)}`);
  console.log(`Emotion Classification Accuracy: ${(result.emotionAccuracy * 100).toFixed(2)}%\n`);
  
  console.log('Detailed Results:');
  console.log('='.repeat(80));
  
  for (const detail of result.details) {
    const status = detail.emotionMatch ? '✓' : '✗';
    console.log(`${status} "${detail.text}"`);
    console.log(`  Expected: ${detail.expected.toFixed(2)} (${detail.expectedEmotion})`);
    console.log(`  Actual:   ${detail.actual.toFixed(2)} (${detail.actualEmotion})`);
    console.log(`  Error:    ${detail.error.toFixed(4)}`);
    console.log('');
  }
  
  console.log('='.repeat(80));
  console.log(`Total Test Cases: ${result.details.length}`);
  console.log(`Passed: ${result.details.filter(d => d.emotionMatch).length}`);
  console.log(`Failed: ${result.details.filter(d => !d.emotionMatch).length}`);
}

/**
 * Compare two ESI engines (useful for A/B testing)
 */
export function compareEngines(
  engine1: EmotigraphEngine,
  engine2: EmotigraphEngine,
  dataset: ValidationDataset[] = VALIDATION_DATASET
): {
  engine1Result: ValidationResult;
  engine2Result: ValidationResult;
  improvement: number;
} {
  const result1 = validateESI(engine1);
  const result2 = validateESI(engine2);
  
  // Calculate improvement (positive = engine2 is better)
  const improvement = result2.accuracy - result1.accuracy;
  
  return {
    engine1Result: result1,
    engine2Result: result2,
    improvement,
  };
}

