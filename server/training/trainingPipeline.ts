// Training Pipeline for Ollama
import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import { TrainingDataCollector } from "./dataCollector.js";
import { TrainingConfig, TrainingJob, ModelInfo } from "./types.js";

const execAsync = promisify(exec);

export class TrainingPipeline {
  private collector: TrainingDataCollector;
  private ollamaBaseUrl: string;
  private jobs: Map<string, TrainingJob> = new Map();

  constructor(ollamaBaseUrl: string = "http://localhost:11434") {
    this.collector = new TrainingDataCollector();
    this.ollamaBaseUrl = ollamaBaseUrl;
  }

  async createTrainingJob(
    config: TrainingConfig,
    datasetName: string
  ): Promise<TrainingJob> {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    const job: TrainingJob = {
      id: jobId,
      status: "pending",
      config,
      dataset: datasetName,
      progress: {
        currentEpoch: 0,
        totalEpochs: config.epochs,
        currentBatch: 0,
        totalBatches: 0,
      },
    };

    this.jobs.set(jobId, job);
    return job;
  }

  async startTraining(jobId: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    job.status = "running";
    job.startedAt = new Date().toISOString();

    try {
      // Get dataset
      const dataset = await this.collector.getDataset(job.dataset);
      if (!dataset) {
        throw new Error(`Dataset ${job.dataset} not found`);
      }

      // Export to Ollama format
      const modelfilePath = await this.collector.exportToOllamaFormat(
        job.dataset,
        path.join("./training-data", `${job.dataset}-${jobId}.modelfile`)
      );

      // Create model using Ollama
      const modelName = job.config.model || `zenny-${job.dataset}-${Date.now()}`;
      
      // Read modelfile content
      const modelfileContent = await fs.readFile(modelfilePath, "utf-8");
      
      // Create model using Ollama API
      await this.createOllamaModel(modelName, modelfileContent);

      // Update job status
      job.status = "completed";
      job.completedAt = new Date().toISOString();
      job.outputModel = modelName;
      job.progress.currentEpoch = job.config.epochs;
      job.progress.totalBatches = Math.ceil(dataset.examples.length / job.config.batchSize);

      // Save model info
      await this.saveModelInfo(modelName, job, dataset.examples.length);

    } catch (error: any) {
      job.status = "failed";
      job.error = error.message;
      throw error;
    }
  }

  private async createOllamaModel(modelName: string, modelfileContent: string): Promise<void> {
    // Create a temporary modelfile
    const tempModelfile = path.join("./training-data", `temp-${Date.now()}.modelfile`);
    await fs.writeFile(tempModelfile, modelfileContent);

    try {
      // Use Ollama CLI to create model
      // Note: This requires Ollama to be installed and accessible
      const { stdout, stderr } = await execAsync(
        `ollama create ${modelName} -f ${tempModelfile}`
      );

      if (stderr && !stderr.includes("success")) {
        throw new Error(`Ollama model creation failed: ${stderr}`);
      }

      console.log(`Model ${modelName} created successfully`);
    } finally {
      // Clean up temp file
      try {
        await fs.unlink(tempModelfile);
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  private async saveModelInfo(
    modelName: string,
    job: TrainingJob,
    trainingExamples: number
  ): Promise<void> {
    const modelInfo: ModelInfo = {
      name: modelName,
      baseModel: job.config.baseModel || process.env.OLLAMA_BASE_MODEL || "llama3.2",
      version: "1.0.0",
      trainedAt: job.completedAt || new Date().toISOString(),
      trainingExamples,
      performance: {
        loss: job.progress.loss || 0,
        accuracy: job.progress.accuracy,
      },
      metadata: {
        config: job.config,
        dataset: job.dataset,
      },
    };

    const infoPath = path.join("./training-data", `models`, `${modelName}.json`);
    await fs.mkdir(path.dirname(infoPath), { recursive: true });
    await fs.writeFile(infoPath, JSON.stringify(modelInfo, null, 2));
  }

  async getJob(jobId: string): Promise<TrainingJob | undefined> {
    return this.jobs.get(jobId);
  }

  async listJobs(): Promise<TrainingJob[]> {
    return Array.from(this.jobs.values());
  }

  async listModels(): Promise<ModelInfo[]> {
    const modelsDir = path.join("./training-data", "models");
    try {
      const files = await fs.readdir(modelsDir);
      const modelInfos: ModelInfo[] = [];

      for (const file of files) {
        if (file.endsWith(".json")) {
          const content = await fs.readFile(path.join(modelsDir, file), "utf-8");
          modelInfos.push(JSON.parse(content));
        }
      }

      return modelInfos;
    } catch {
      return [];
    }
  }

  async validateDataset(datasetName: string): Promise<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  }> {
    const dataset = await this.collector.getDataset(datasetName);
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!dataset) {
      errors.push(`Dataset ${datasetName} not found`);
      return { valid: false, errors, warnings };
    }

    if (dataset.examples.length === 0) {
      errors.push("Dataset is empty");
    }

    if (dataset.examples.length < 10) {
      warnings.push("Dataset has fewer than 10 examples. Consider adding more for better training.");
    }

    // Check example quality
    const lowQualityExamples = dataset.examples.filter(
      e => e.quality !== undefined && e.quality < 0.3
    );
    if (lowQualityExamples.length > 0) {
      warnings.push(`${lowQualityExamples.length} examples have low quality scores`);
    }

    // Check for duplicates
    const inputs = dataset.examples.map(e => e.input.toLowerCase().trim());
    const uniqueInputs = new Set(inputs);
    if (inputs.length !== uniqueInputs.size) {
      warnings.push("Dataset contains duplicate examples");
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
}

