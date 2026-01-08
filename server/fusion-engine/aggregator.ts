import { Dispatcher } from "./dispatcher.js";
import { WeightingEngine } from "./weighting.js";
import { ConflictResolver } from "./conflictResolver.js";
import { EmotigraphEngine } from "./emotigraph.js";
import { cleanText } from "./cleaner.js";

export interface FusionResult {
  response: string;
  emotionScore: number;
  sources: string[];
  confidence: number;
}

export class Aggregator {
  private dispatcher: Dispatcher;
  private weighting: WeightingEngine;
  private resolver: ConflictResolver;
  private emotigraph: EmotigraphEngine;

  constructor() {
    this.dispatcher = new Dispatcher();
    this.weighting = new WeightingEngine();
    this.resolver = new ConflictResolver();
    this.emotigraph = new EmotigraphEngine();
  }

  async aggregate(
    message: string,
    history: Array<{ role: string; text: string }>
  ): Promise<FusionResult> {
    const responses = await this.dispatcher.dispatch(message, history);

    if (responses.length === 0) {
      return {
        response: "I'm having trouble connecting to my AI models right now. Please try again in a moment.",
        emotionScore: 0,
        sources: [],
        confidence: 0,
      };
    }

    const reliabilities = this.dispatcher.getAgentReliabilities();
    this.weighting.updateReliabilities(reliabilities);

    const weighted = this.weighting.calculateWeights(responses, message);
    const merged = this.resolver.merge(weighted);
    
    // Calculate emotion score using ESI
    const emotionResult = this.emotigraph.calculate(message, []);
    
    // Clean response using comprehensive cleaner
    const response = cleanText(merged.text);

    return {
      response: response,
      emotionScore: emotionResult.score,
      sources: merged.sources,
      confidence: merged.confidence,
    };
  }
}
