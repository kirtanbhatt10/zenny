import { MergedResponse } from "./conflictResolver.js";
import { EmotigraphResult, EmotigraphEngine } from "./emotigraph.js";

export interface ZennyResponse {
  response: string;
  emotionScore: number;
}

export class ZennyPersonalityLayer {
  private emotigraph = new EmotigraphEngine();

  async apply(
    merged: MergedResponse,
    userMsg: string
  ): Promise<ZennyResponse> {
    const emotion = this.emotigraph.calculate(userMsg);

    // DO NOT ADD ANY EXTRA PERSONALITY LINES
    let text = merged.text;

    // Cleanup only
    text = this.cleanPrefix(text);
    text = this.matureTone(text);
    text = this.removeMedicalAdvice(text);

    return {
      response: text.trim(),
      emotionScore: emotion.score,
    };
  }

  // Removes "Zenny:" prefix if present
  private cleanPrefix(text: string): string {
    return text.replace(/^(Zenny\s*:\s*)/i, "").trim();
  }

  // Convert casual slang → mature without adding filler
  private matureTone(text: string): string {
    const replacements: Record<string, string> = {
      "lol": "haha",
      "omg": "oh my",
      "tbh": "to be honest",
      "fr": "for real",
      "ngl": "not gonna lie",
    };

    let result = text;
    Object.entries(replacements).forEach(([casual, mature]) => {
      result = result.replace(new RegExp(`\\b${casual}\\b`, "gi"), mature);
    });

    return result;
  }

  // Only replace unsafe content, no filler messages
  private removeMedicalAdvice(text: string): string {
    const patterns = [
      /(you should|you need to|you must) (take|use|try) (medication|medicine|drug|pill)/gi,
      /(diagnose|diagnosis|symptom|treatment|prescription)/gi,
      /(see a doctor|consult a physician|medical professional)/gi,
    ];

    let cleaned = text;
    let modified = false;

    patterns.forEach(pattern => {
      if (pattern.test(cleaned)) {
        cleaned = cleaned.replace(
          pattern,
          "I'm not a medical professional, so I can't provide medical advice"
        );
        modified = true;
      }
    });

    if (modified) {
      cleaned += ". Please consult a healthcare provider for accurate guidance.";
    }

    return cleaned;
  }
}
