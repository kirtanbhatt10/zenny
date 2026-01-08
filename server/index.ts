// coderabbit test change
import express, { Request, Response } from "express";
import cors from "cors";
import * as dotenv from "dotenv";
import multer from "multer";
import { FusionEngine } from "./fusion-engine/index.js";
import { cleanText } from "./fusion-engine/cleaner.js";
import { ConversationSummarizer } from "./fusion-engine/conversationSummarizer.js";
import { getConversationStorage } from "./storage/conversationStorage.js";

dotenv.config();

const upload = multer({ storage: multer.memoryStorage() });

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors({ 
  origin: process.env.FRONTEND_URL || "http://localhost:5173",
  credentials: true 
}));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

function detectCrisis(text: string): boolean {
  const patterns = [
    /(suicide|self[- ]?harm|end my life|kill myself|hurt myself|want to die)/i,
    /(cutting|self[- ]?injury|overdose|jump off|hang myself)/i,
  ];
  return patterns.some(p => p.test(text));
}

app.get("/api/health", (req: Request, res: Response) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ML Service helper function with timeout
async function getMLPredictions(text: string): Promise<{ emotion: string; emotionScore: number; intent: string } | null> {
  try {
    const mlServiceUrl = process.env.ML_SERVICE_URL || "http://localhost:5001";
    
    // Use timeout to avoid blocking (max 1 second wait)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1000); // 1 second timeout
    
    try {
      const response = await fetch(`${mlServiceUrl}/predict/combined`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return null; // Fail silently, don't log
      }

      const data = await response.json() as {
        emotion?: string;
        emotion_score?: number;
        intent?: string;
      };
      
      // Convert emotion_score (0-1 from ML model) to ESI scale (-1 to 1)
      let emotionScore = data.emotion_score || 0.5;
      if (emotionScore >= 0 && emotionScore <= 1) {
        emotionScore = (emotionScore - 0.5) * 2;
      }
      
      return {
        emotion: data.emotion || "neutral",
        emotionScore: emotionScore,
        intent: data.intent || "unknown",
      };
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      if (fetchError.name === 'AbortError') {
        // Timeout - fail silently
        return null;
      }
      throw fetchError;
    }
  } catch (error: any) {
    // Fail silently to avoid latency from error handling
    return null;
  }
}

app.post("/api/generate", async (req: Request, res: Response) => {
  try {
    const { message, history } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Missing or invalid message" });
    }

    // Step 1: Get ML predictions (emotion detection + intent) - non-blocking with timeout
    // Start ML prediction but don't wait if it's slow (max 500ms)
    const mlPredictionsPromise = getMLPredictions(message);
    
    // Wait for ML predictions with short timeout
    let mlPredictions = null;
    try {
      mlPredictions = await Promise.race([
        mlPredictionsPromise,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 500)) // 500ms max wait
      ]);
    } catch {
      // Ignore errors, proceed without ML
    }

    if (detectCrisis(message)) {
      // Crisis messages should show very negative emotion on graph
      const crisisScore = -0.95; // Very negative score
      const crisisESI = {
        score: crisisScore,
        scoreNormalized: (crisisScore + 1) / 2,
        scorePercentage: ((crisisScore + 1) / 2) * 100,
        stability: 0.3, // Low stability for crisis
        intensity: 0.95, // High intensity
        primaryEmotion: mlPredictions?.emotion || 'negative' as const,
        confidence: 0.95,
      };
      
      return res.json({
        reply: "I'm really sorry you feel like this. Please reach out right away:\n\nIndia Helpline: 9152987821\nInternational: 988 (Suicide & Crisis Lifeline)",
        emotionScore: crisisScore,
        esi: crisisESI,
        crisisDetected: true,
        mlEmotion: mlPredictions?.emotion,
        mlIntent: mlPredictions?.intent,
      });
    }

    // Step 2: Run Fusion Engine with brain routing (which calculates ESI)
    // Pass ML predictions to FusionEngine for brain selection
    const result = await FusionEngine.run(
      message, 
      history || [],
      undefined, // Let FusionEngine select brain
      mlPredictions ? {
        emotion: mlPredictions.emotion,
        emotionScore: mlPredictions.emotionScore,
        intent: mlPredictions.intent,
      } : undefined
    );

    // Step 3: Final comprehensive cleanup pass
    const finalResponse = cleanText(result.response);

    // Step 4: Combine ML predictions with ESI results
    res.json({ 
      reply: finalResponse,
      emotionScore: result.emotionScore,
      esi: {
        ...result.esi,
        // Enhance ESI with ML emotion if available
        primaryEmotion: mlPredictions?.emotion || result.esi.primaryEmotion,
      },
      crisisDetected: false,
      // Include ML predictions in response
      mlEmotion: mlPredictions?.emotion,
      mlEmotionScore: mlPredictions?.emotionScore,
      mlIntent: mlPredictions?.intent,
      // Include brain information
      brain: result.brain,
      brainReason: result.brainReason,
    });
  } catch (err: any) {
    console.error("Error:", err);
    res.status(500).json({ 
      error: "Could not generate reply",
      message: err.message || "Internal server error"
    });
  }
});

app.post("/api/analyze-emotion", async (req: Request, res: Response) => {
  try {
    const { text, history } = req.body;

    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: "Missing or invalid text" });
    }

    const { CohereAgent } = await import("./fusion-engine/agents/cohere.js");
    const cohere = new CohereAgent();
    
    // Get sentiment from Cohere for current message
    const sentiment = await cohere.analyzeSentiment(text);
    
    // Build emotion history from previous messages
    const userMessages = (history || []).filter((h: any) => h.role === 'user').slice(-5);
    const emotionHistory: Array<{ timestamp: Date; text: string; score: number; intensity: number }> = [];
    
    // Get sentiment for previous messages
    const previousSentiments = await Promise.all(
      userMessages.map((msg: any) => cohere.analyzeSentiment(msg.text))
    );
    
    for (let i = 0; i < userMessages.length; i++) {
      emotionHistory.push({
        timestamp: new Date(Date.now() - (userMessages.length - i) * 60000),
        text: userMessages[i].text,
        score: previousSentiments[i].score,
        intensity: previousSentiments[i].intensity,
      });
    }
    
    // Calculate stability from history
    let stability = 0.7;
    if (emotionHistory.length >= 2) {
      const scores = emotionHistory.map(h => h.score);
      const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
      const variance = scores.reduce((s, x) => s + Math.pow(x - mean, 2), 0) / scores.length;
      const stdDev = Math.sqrt(variance);
      stability = Math.max(0, Math.min(1, 1 - (stdDev / 2)));
    }
    
    res.json({
      emotionScore: sentiment.score,
      esi: {
        score: sentiment.score,
        scoreNormalized: (sentiment.score + 1) / 2,
        scorePercentage: ((sentiment.score + 1) / 2) * 100,
        stability: stability,
        intensity: sentiment.intensity,
        primaryEmotion: sentiment.primaryEmotion,
        confidence: sentiment.intensity,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error("Emotion error:", err);
    res.status(500).json({ 
      error: "Could not analyze emotion",
      message: err.message || "Internal server error"
    });
  }
});

// Text-to-Speech endpoint using ElevenLabs
app.post("/api/tts", async (req: Request, res: Response) => {
  try {
    const { text, voice_id } = req.body;
    console.log("TTS request received:", { text: text?.substring(0, 50), voice_id });

    if (!text || typeof text !== "string") {
      console.error("TTS: Missing or invalid text");
      return res.status(400).json({ error: "Missing or invalid text" });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      console.error("TTS: API key not configured");
      return res.status(500).json({ error: "ElevenLabs API key not configured" });
    }

    // Use default voice or specified voice_id
    const voiceId = voice_id || "21m00Tcm4TlvDq8ikWAM"; // Default: Rachel
    console.log("TTS: Using voice ID:", voiceId);
    
    // Use direct REST API call (more reliable than SDK)
    const elevenLabsUrl = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`;
    
    // Try newer models for free tier (in order of preference)
    const models = ["eleven_turbo_v2_5", "eleven_turbo_v2", "eleven_flash_v2"];
    let apiResponse: globalThis.Response | null = null;
    let lastError: string = "";
    
    for (const modelId of models) {
      try {
        console.log(`TTS: Trying model: ${modelId}...`);
        const fetchResponse = await fetch(elevenLabsUrl, {
          method: 'POST',
          headers: {
            'Accept': 'audio/mpeg',
            'Content-Type': 'application/json',
            'xi-api-key': apiKey,
          },
          body: JSON.stringify({
            text: text,
            model_id: modelId,
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.75,
            },
          }),
        });

        if (fetchResponse.ok) {
          console.log(`TTS: Success with model: ${modelId}`);
          apiResponse = fetchResponse;
          break;
        } else {
          const errorText = await fetchResponse.text();
          lastError = errorText;
          console.warn(`TTS: Model ${modelId} failed:`, fetchResponse.status, errorText);
        }
      } catch (fetchError: any) {
        console.warn(`TTS: Model ${modelId} fetch error:`, fetchError.message);
        lastError = fetchError.message;
      }
    }

    if (!apiResponse || !apiResponse.ok) {
      console.error("TTS: All models failed. Last error:", lastError);
      throw new Error(`ElevenLabs API error: All models failed - ${lastError}`);
    }

    const audioBuffer = Buffer.from(await apiResponse.arrayBuffer());
    console.log("TTS: Audio buffer created, size:", audioBuffer.length);

    if (audioBuffer.length === 0) {
      console.error("TTS: Empty audio buffer received from ElevenLabs");
      return res.status(500).json({ 
        error: "Empty audio response from ElevenLabs",
        message: "The API returned an empty audio file"
      });
    }

    // Set headers for audio response
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Length", audioBuffer.length);
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Access-Control-Allow-Origin", process.env.FRONTEND_URL || "*");
    res.send(audioBuffer);
    console.log("TTS: Response sent successfully, size:", audioBuffer.length);
  } catch (err: any) {
    console.error("TTS error:", err);
    console.error("TTS error stack:", err.stack);
    res.status(500).json({ 
      error: "Could not generate speech",
      message: err.message || "Internal server error",
      details: err.toString()
    });
  }
});

// Speech-to-Text endpoint using ElevenLabs
// Note: We'll primarily use Web Speech API on frontend for STT (faster, no server round-trip)
// This endpoint serves as a fallback option
app.post("/api/stt", upload.single("audio"), async (req: Request, res: Response) => {
  try {
    // Accept both file upload and base64 audio
    let audioBuffer: Buffer;
    
    if (req.file) {
      audioBuffer = req.file.buffer;
    } else if (req.body.audio) {
      // Handle base64 audio from frontend
      audioBuffer = Buffer.from(req.body.audio, "base64");
    } else {
      return res.status(400).json({ error: "No audio provided. Send as file or base64 string." });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "ElevenLabs API key not configured" });
    }

    // ElevenLabs STT API - using direct REST call
    // Note: ElevenLabs STT might not be available on free tier, so we'll return an error
    // Frontend should use Web Speech API instead
    try {
      // For now, return error suggesting Web Speech API
      // If you have paid tier, you can implement STT here
      res.status(501).json({ 
        error: "ElevenLabs STT not available on free tier. Use Web Speech API on frontend instead.",
        message: "Please use the microphone button which uses browser's Web Speech API"
      });
    } catch (sttError: any) {
      console.error("STT error:", sttError);
      res.status(500).json({ 
        error: "STT processing failed",
        message: sttError.message || "STT API error"
      });
    }
  } catch (err: any) {
    console.error("STT error:", err);
    res.status(500).json({ 
      error: "Could not transcribe audio",
      message: err.message || "Internal server error"
    });
  }
});

// ==================== CONVERSATION STORAGE ENDPOINTS ====================

// Save summarized conversation
app.post("/api/conversations/save", async (req: Request, res: Response) => {
  try {
    const { conversationHistory, sessionId, userId } = req.body;

    if (!conversationHistory || !Array.isArray(conversationHistory) || conversationHistory.length === 0) {
      return res.status(400).json({ error: "Conversation history is required and must not be empty" });
    }

    if (!sessionId || typeof sessionId !== "string") {
      return res.status(400).json({ error: "Session ID is required" });
    }

    const summarizer = new ConversationSummarizer();
    const storage = getConversationStorage();

    // Summarize the conversation
    const summary = await summarizer.summarizeConversation(
      conversationHistory,
      sessionId,
      userId
    );

    // Save to storage
    const saved = await storage.saveConversation(summary);

    res.json({
      success: true,
      conversation: saved,
      message: `Conversation saved successfully. Compression: ${saved.compressionRatio.toFixed(1)}%`,
    });
  } catch (err: any) {
    console.error("Error saving conversation:", err);
    res.status(500).json({
      error: "Could not save conversation",
      message: err.message || "Internal server error",
    });
  }
});

// Get conversation by session ID
app.get("/api/conversations/:sessionId", async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const storage = getConversationStorage();

    const conversation = await storage.getConversation(sessionId);

    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    res.json({ conversation });
  } catch (err: any) {
    console.error("Error getting conversation:", err);
    res.status(500).json({
      error: "Could not retrieve conversation",
      message: err.message || "Internal server error",
    });
  }
});

// Get all conversations for a user
app.get("/api/conversations/user/:userId", async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const storage = getConversationStorage();

    const conversations = await storage.getUserConversations(userId);

    res.json({
      conversations,
      count: conversations.length,
    });
  } catch (err: any) {
    console.error("Error getting user conversations:", err);
    res.status(500).json({
      error: "Could not retrieve conversations",
      message: err.message || "Internal server error",
    });
  }
});

// Get all conversations with pagination
app.get("/api/conversations", async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : undefined;

    const storage = getConversationStorage();
    const conversations = await storage.getAllConversations(limit, offset);

    res.json({
      conversations,
      count: conversations.length,
      limit,
      offset,
    });
  } catch (err: any) {
    console.error("Error getting conversations:", err);
    res.status(500).json({
      error: "Could not retrieve conversations",
      message: err.message || "Internal server error",
    });
  }
});

// Get storage statistics
app.get("/api/conversations/stats", async (req: Request, res: Response) => {
  try {
    const storage = getConversationStorage();
    const stats = await storage.getStorageStats();

    res.json({
      stats: {
        ...stats,
        totalOriginalSizeMB: (stats.totalOriginalSize / (1024 * 1024)).toFixed(2),
        totalSummarizedSizeMB: (stats.totalSummarizedSize / (1024 * 1024)).toFixed(2),
        spaceSavedMB: ((stats.totalOriginalSize - stats.totalSummarizedSize) / (1024 * 1024)).toFixed(2),
        spaceSavedPercentage: stats.averageCompression.toFixed(1),
      },
    });
  } catch (err: any) {
    console.error("Error getting storage stats:", err);
    res.status(500).json({
      error: "Could not retrieve storage statistics",
      message: err.message || "Internal server error",
    });
  }
});

// Delete conversation
app.delete("/api/conversations/:sessionId", async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const storage = getConversationStorage();

    const deleted = await storage.deleteConversation(sessionId);

    if (!deleted) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    res.json({ success: true, message: "Conversation deleted successfully" });
  } catch (err: any) {
    console.error("Error deleting conversation:", err);
    res.status(500).json({
      error: "Could not delete conversation",
      message: err.message || "Internal server error",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/health`);
  console.log(`TTS endpoint: http://localhost:${PORT}/api/tts`);
  console.log(`STT endpoint: http://localhost:${PORT}/api/stt`);
  console.log(`Conversation storage: http://localhost:${PORT}/api/conversations`);
});
