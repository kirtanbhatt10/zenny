// Training Data Types

export interface TrainingExample {
  id: string;
  input: string;
  output: string;
  context?: string;
  emotionScore?: number;
  tags?: string[];
  quality?: number; // 0-1 rating of example quality
  timestamp: string;
}

export interface TrainingDataset {
  name: string;
  version: string;
  description: string;
  examples: TrainingExample[];
  metadata: {
    createdAt: string;
    updatedAt: string;
    totalExamples: number;
    avgQuality?: number;
  };
}

export interface TrainingConfig {
  model: string;
  baseModel?: string;
  epochs: number;
  learningRate: number;
  batchSize: number;
  validationSplit: number;
  temperature: number;
  maxTokens: number;
  systemPrompt?: string;
}

export interface TrainingJob {
  id: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  config: TrainingConfig;
  dataset: string; // dataset name or path
  progress: {
    currentEpoch: number;
    totalEpochs: number;
    currentBatch: number;
    totalBatches: number;
    loss?: number;
    accuracy?: number;
  };
  startedAt?: string;
  completedAt?: string;
  error?: string;
  outputModel?: string;
}

export interface ModelInfo {
  name: string;
  baseModel: string;
  version: string;
  trainedAt: string;
  trainingExamples: number;
  performance: {
    loss: number;
    accuracy?: number;
    emotionScoreAccuracy?: number;
  };
  metadata: Record<string, any>;
}

