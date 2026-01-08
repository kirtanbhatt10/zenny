import { WeightedResponse } from "./weighting.js";

export interface MergedResponse {
  text: string;
  confidence: number;
  sources: string[];
}

export class ConflictResolver {

  private removeFillers(text: string): string {
    const fillers = [
      /^yeah[, ]*/i,
      /^yep[, ]*/i,
      /^well[, ]*/i,
      /^actually[, ]*/i,
      /^basically[, ]*/i,
      /^honestly[, ]*/i,
      /^oh[, ]*/i,
      /^so[, ]*/i,
      /sounds like/gi,
      /that's fantastic/gi,
      /that's great/gi,
      /handled like a boss/gi,
    ];

    let cleaned = text.trim();
    fillers.forEach(f => {
      cleaned = cleaned.replace(f, "").trim();
    });

    return cleaned;
  }

  merge(responses: WeightedResponse[]): MergedResponse {
    if (responses.length === 0) {
      return {
        text: "I apologize, but I couldn't generate a response.",
        confidence: 0,
        sources: [],
      };
    }

    // CLEAN ALL RAW RESPONSES BEFORE PROCESSING
    responses.forEach(r => {
      r.text = this.removeFillers(r.text);
    });

    const valid = responses.filter(r => r.confidence > 0.3 && r.weight > 0.1);

    if (valid.length === 0) {
      const best = responses.reduce((a, b) => a.weight > b.weight ? a : b);
      return {
        text: this.removeFillers(best.text),
        confidence: best.confidence,
        sources: [best.agentName],
      };
    }

    valid.sort((a, b) => b.weight - a.weight);
    const top = valid[0];

    if (top.weight > 0.7 && valid.length === 1) {
      return {
        text: this.removeFillers(top.text),
        confidence: top.confidence,
        sources: [top.agentName],
      };
    }

    const topN = valid.slice(0, Math.min(3, valid.length));
    const totalWeight = topN.reduce((sum, r) => sum + r.weight, 0);

    const sentences: Array<{ text: string; weight: number; source: string }> = [];
    
    topN.forEach(response => {
      const sents = response.text
        .split(/[.!?]+/)
        .map(s => this.removeFillers(s.trim()))
        .filter(s => s.length > 10);

      sents.forEach(sent => {
        sentences.push({
          text: sent,
          weight: response.weight / totalWeight,
          source: response.agentName,
        });
      });
    });

    const unique: Array<{ text: string; weight: number; sources: Set<string> }> = [];

    sentences.forEach(sent => {
      const similar = unique.find(s => this.similarity(s.text, sent.text) > 0.8);

      if (similar) {
        similar.weight = Math.max(similar.weight, sent.weight);
        similar.sources.add(sent.source);
      } else {
        unique.push({
          text: sent.text,
          weight: sent.weight,
          sources: new Set([sent.source]),
        });
      }
    });

    unique.sort((a, b) => b.weight - a.weight);

    const selected = unique.slice(0, 5);
    const mergedText =
      selected
        .map(s => this.removeFillers(s.text))
        .filter(x => x.length > 0)
        .join(". ") + ".";

    const allSources = new Set<string>();
    selected.forEach(s => s.sources.forEach(src => allSources.add(src)));

    const avgConf = topN.reduce((sum, r) => sum + r.confidence, 0) / topN.length;

    return {
      text: mergedText.trim(),
      confidence: avgConf,
      sources: Array.from(allSources),
    };
  }

  private similarity(text1: string, text2: string): number {
    const words1 = new Set(text1.toLowerCase().split(/\s+/));
    const words2 = new Set(text2.toLowerCase().split(/\s+/));
    const intersection = new Set([...words1].filter(w => words2.has(w)));
    const union = new Set([...words1, ...words2]);
    return union.size > 0 ? intersection.size / union.size : 0;
  }
}

 