// Script to import sample training data
import { TrainingDataCollector } from "../dataCollector.js";
import { readFile } from "fs/promises";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function importSampleData() {
  const collector = new TrainingDataCollector();
  
  console.log("Importing sample training data...");
  
  // Read sample data file
  const sampleDataPath = join(__dirname, "../sample-data.json");
  const sampleDataContent = await readFile(sampleDataPath, "utf-8");
  const sampleData = JSON.parse(sampleDataContent);
  
  for (const example of sampleData.examples) {
    await collector.saveExample(example, "sample-wellness");
    console.log(`Imported example: ${example.id}`);
  }
  
  console.log(`Successfully imported ${sampleData.examples.length} examples`);
  console.log(`Dataset: ${sampleData.name}`);
}

importSampleData().catch(console.error);

