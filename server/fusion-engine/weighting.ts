import { DispatchedResponse } from "./dispatcher.js";

const ALPHA = 0.4;
const BETA = 0.3;
const GAMMA = 0.2;
const DELTA = 0.1;

export interface WeightedResponse extends DispatchedResponse {
  weight: number;
  fusionScore: number;
}

export class WeightingEngine {
  private reliabilities: Record<string, number> = {};

  updateReliabilities(reliabilities: Record<string, number>) {
    this.reliabilities = reliabilities;
  }

  private cosineSimilarity(text1: string, text2: string): number {
    const words1 = text1.toLowerCase().split(/\s+/);
    const words2 = text2.toLowerCase().split(/\s+/);
    const allWords = new Set([...words1, ...words2]);
    
    const vec1: number[] = [];
    const vec2: number[] = [];

    allWords.forEach(word => {
      vec1.push(words1.filter(w => w === word).length);
      vec2.push(words2.filter(w => w === word).length);
    });

    let dot = 0, norm1 = 0, norm2 = 0;
    for (let i = 0; i < vec1.length; i++) {
      dot += vec1[i] * vec2[i];
      norm1 += vec1[i] * vec1[i];
      norm2 += vec2[i] * vec2[i];
    }

    if (norm1 === 0 || norm2 === 0) return 0;
    return dot / (Math.sqrt(norm1) * Math.sqrt(norm2));
  }

  calculateWeight(
    response: DispatchedResponse,
    userMsg: string,
    allResponses: DispatchedResponse[]
  ): number {
    const C = response.confidence;
    const S = this.cosineSimilarity(userMsg, response.text);
    const R = this.reliabilities[response.agentName] || 0.5;
    
    const maxTime = Math.max(...allResponses.map(r => r.responseTime), 1);
    const T = response.responseTime / 1000;
    const normalizedT = T / (maxTime / 1000);
    const timeComp = normalizedT > 0 ? 1 / (1 + normalizedT) : 0.5;
    
    const weight = ALPHA * C + BETA * S + GAMMA * R + DELTA * timeComp;
    return Math.max(0, Math.min(1, weight));
  }

  calculateWeights(
    responses: DispatchedResponse[],
    userMessage: string
  ): WeightedResponse[] {
    return responses.map(res => {
      const w = this.calculateWeight(res, userMessage, responses);
      return { ...res, weight: w, fusionScore: w };
    });
  }
}

