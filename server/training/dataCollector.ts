// Training Data Collector
import fs from "fs/promises";
import path from "path";
import { TrainingExample, TrainingDataset } from "./types.js";

export class TrainingDataCollector {
  private dataDir: string;

  constructor(dataDir: string = "./training-data") {
    this.dataDir = dataDir;
  }

  async ensureDataDir(): Promise<void> {
    try {
      await fs.mkdir(this.dataDir, { recursive: true });
    } catch (error) {
      console.error("Error creating data directory:", error);
    }
  }

  async saveExample(example: TrainingExample, datasetName: string = "default"): Promise<void> {
    await this.ensureDataDir();
    
    const datasetPath = path.join(this.dataDir, `${datasetName}.json`);
    let dataset: TrainingDataset;

    try {
      const data = await fs.readFile(datasetPath, "utf-8");
      dataset = JSON.parse(data);
    } catch {
      // Create new dataset if it doesn't exist
      dataset = {
        name: datasetName,
        version: "1.0.0",
        description: `Training dataset for ${datasetName}`,
        examples: [],
        metadata: {
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          totalExamples: 0,
        },
      };
    }

    // Add example if it doesn't already exist
    const exists = dataset.examples.some(e => e.id === example.id);
    if (!exists) {
      dataset.examples.push(example);
      dataset.metadata.totalExamples = dataset.examples.length;
      dataset.metadata.updatedAt = new Date().toISOString();
      
      // Calculate average quality
      const qualities = dataset.examples
        .map(e => e.quality)
        .filter((q): q is number => q !== undefined);
      if (qualities.length > 0) {
        dataset.metadata.avgQuality = 
          qualities.reduce((a, b) => a + b, 0) / qualities.length;
      }

      await fs.writeFile(datasetPath, JSON.stringify(dataset, null, 2));
    }
  }

  async collectFromConversation(
    userMessage: string,
    assistantResponse: string,
    emotionScore?: number,
    context?: string
  ): Promise<TrainingExample> {
    const example: TrainingExample = {
      id: `example-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      input: userMessage,
      output: assistantResponse,
      context,
      emotionScore,
      timestamp: new Date().toISOString(),
      quality: this.estimateQuality(userMessage, assistantResponse),
    };

    return example;
  }

  private estimateQuality(input: string, output: string): number {
    let quality = 0.5; // Base quality

    // Check input quality
    if (input.length > 10 && input.length < 500) quality += 0.1;
    if (input.trim().split(/\s+/).length > 3) quality += 0.1;

    // Check output quality
    if (output.length > 20 && output.length < 1000) quality += 0.1;
    if (output.trim().split(/\s+/).length > 5) quality += 0.1;

    // Check for meaningful content
    const meaningfulWords = ["feel", "emotion", "help", "support", "understand", "wellbeing"];
    const hasMeaningfulContent = meaningfulWords.some(word => 
      input.toLowerCase().includes(word) || output.toLowerCase().includes(word)
    );
    if (hasMeaningfulContent) quality += 0.1;

    return Math.min(1.0, quality);
  }

  async getDataset(datasetName: string): Promise<TrainingDataset | null> {
    const datasetPath = path.join(this.dataDir, `${datasetName}.json`);
    try {
      const data = await fs.readFile(datasetPath, "utf-8");
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  async listDatasets(): Promise<string[]> {
    await this.ensureDataDir();
    try {
      const files = await fs.readdir(this.dataDir);
      return files
        .filter(f => f.endsWith(".json"))
        .map(f => f.replace(".json", ""));
    } catch {
      return [];
    }
  }

  async exportToJSONL(datasetName: string, outputPath?: string): Promise<string> {
    const dataset = await this.getDataset(datasetName);
    if (!dataset) {
      throw new Error(`Dataset ${datasetName} not found`);
    }

    const jsonlPath = outputPath || path.join(this.dataDir, `${datasetName}.jsonl`);
    const lines = dataset.examples.map(example => 
      JSON.stringify({
        input: example.input,
        output: example.output,
        context: example.context,
      })
    );

    await fs.writeFile(jsonlPath, lines.join("\n"));
    return jsonlPath;
  }

  async exportToOllamaFormat(datasetName: string, outputPath?: string): Promise<string> {
    const dataset = await this.getDataset(datasetName);
    if (!dataset) {
      throw new Error(`Dataset ${datasetName} not found`);
    }

    const modelfilePath = outputPath || path.join(this.dataDir, `${datasetName}.modelfile`);
    
    let modelfile = `FROM ${process.env.OLLAMA_BASE_MODEL || "llama3.2"}\n\n`;
    modelfile += `SYSTEM """\n`;
    modelfile += dataset.examples[0]?.context || "You are Zenny, a warm, empathetic AI wellness companion.\n";
    modelfile += `"""\n\n`;

    // Add training examples as few-shot examples
    for (const example of dataset.examples.slice(0, 50)) { // Limit to 50 examples for modelfile
      modelfile += `MESSAGE user """\n${example.input}\n"""\n`;
      modelfile += `MESSAGE assistant """\n${example.output}\n"""\n\n`;
    }

    await fs.writeFile(modelfilePath, modelfile);
    return modelfilePath;
  }
}

