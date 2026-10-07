# Zenny

**An AI wellness companion that reads the emotional tone of a conversation and adapts how it responds. Smart India Hackathon 2025 national finalist.**

Zenny was built to make emotional support easier to reach: no appointment, a low barrier to
starting, and less of the stigma that stops people asking for help. A person chats with Zenny,
the backend scores the emotional state of each message, and a routing layer decides whether to
listen and validate or to offer practical guidance.

> **Zenny is not a medical device and is not a substitute for professional care.** It does not
> diagnose or treat any condition. If you or someone you know is in crisis, contact local emergency
> services or a crisis helpline.

## How it fits together

```text
Person
  → API pipelines           Express routes: chat, emotion analysis, voice, conversation storage
  → Emotion and intent      ESI score, plus optional DistilBERT emotion and intent models
  → Brain router            Listener brain, Mentor brain or Balanced brain
  → Fusion engine           builds the prompt, calls the LLM, cleans and scores the reply
  → Response                reply text, emotion score, crisis flag
```

## Features

| | |
| --- | --- |
| **Emotion-aware chat** | Every message is scored before a reply is generated, and the score shapes the prompt. |
| **Dual-brain routing** | High emotional intensity or venting routes to the **Listener** brain (validate, do not advise). Questions and requests for help route to the **Mentor** brain (clear, actionable steps). |
| **Emotional Stability Index** | A weighted score combining lexical sentiment, trajectory over time, context and volatility. |
| **Trends and patterns** | Emotion graph, velocity and acceleration of mood, and detection of triggers and cycles. |
| **Crisis detection** | Crisis language is flagged in the API response so the interface can respond appropriately. |
| **Voice** | Text to speech and speech to text through ElevenLabs. |
| **Conversation storage** | Save, list, summarise and delete sessions. |

### Emotional Stability Index

```text
ESI(t) = α·L(t) + β·T(t) + γ·C(t) + δ·V(t)
```

| Term | Meaning | Weight |
| --- | --- | --- |
| L(t) | Lexical sentiment | 40% |
| T(t) | Temporal trajectory | 25% |
| C(t) | Contextual weighting | 25% |
| V(t) | Volatility and stability | 10% |

## What I built

I led the six-member team through Smart India Hackathon 2025 to the national finals, and owned:

- **The backend** (`server/`): the Express and TypeScript API.
- **The AI fusion engine** (`server/fusion-engine/`): brain router, Listener, Mentor and Balanced brains, emotion graph, response cleaning, weighting and conflict resolution.
- **The API pipelines:** chat, emotion analysis, voice and conversation storage, plus the bridge to the Python ML service.
- **Architecture and integration** between the frontend, backend and models.

## Repository layout

```text
server/                    Backend API (Node.js, Express, TypeScript)
├── index.ts               Routes
├── fusion-engine/         Brain router, brains, emotion graph, LLM agents
├── ml-service/            Python FastAPI service for emotion and intent models
├── storage/               Conversation storage and summarisation
└── training/              Data collection and training pipeline
zenny-chat-app-main/       Frontend (React, Vite, Tailwind, shadcn/ui)
```

## Install and run

**Requirements:** Node.js 18 or later, npm, and a [Cohere API key](https://dashboard.cohere.com/api-keys).

**1. Backend**

```bash
git clone https://github.com/kirtanbhatt10/zenny.git
cd zenny/server
npm install
cp env.template .env      # then fill in COHERE_API_KEY
npm run dev               # http://localhost:5000
```

**2. Frontend** (in a second terminal)

```bash
cd zenny/zenny-chat-app-main
npm install
npm run dev               # http://localhost:5173
```

| Variable (`server/.env`) | Purpose |
| --- | --- |
| `PORT` | API port, default `5000` |
| `FRONTEND_URL` | Allowed origin for CORS |
| `COHERE_API_KEY` | Required. Used for chat generation |
| `ELEVENLABS_API_KEY` | Needed only for voice features |
| `ML_SERVICE_URL` | Optional. URL of the Python emotion and intent service |

The Python ML service is optional and its model files are not in this repository; see
[`server/ml-service/README.md`](server/ml-service/README.md).

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/generate` | Chat reply with emotion score and crisis flag |
| `POST` | `/api/analyze-emotion` | Emotion score for a piece of text |
| `POST` | `/api/tts` | Text to speech |
| `POST` | `/api/stt` | Speech to text |
| `POST` | `/api/conversations/save` | Save a session |
| `GET` | `/api/conversations`, `/api/conversations/:sessionId`, `/api/conversations/user/:userId` | Read sessions |
| `GET` | `/api/conversations/stats` | Storage statistics |
| `DELETE` | `/api/conversations/:sessionId` | Delete a session |

```json
// POST /api/generate
{ "message": "I'm feeling stressed today", "history": [] }

// response
{ "reply": "...", "emotionScore": 0.3, "crisisDetected": false }
```

## Tech stack

| Layer | Used |
| --- | --- |
| Backend | Node.js, Express, TypeScript |
| LLM | Cohere |
| ML service | Python, FastAPI, DistilBERT emotion model, intent classifier |
| Voice | ElevenLabs |
| Frontend | React 18, Vite, Tailwind CSS, shadcn/ui, Recharts, TanStack Query |

## Limitations

- The fusion engine currently dispatches to Cohere only. Adapters for Claude, Gemini, GPT, DeepSeek, Perplexity and Ollama exist in `server/fusion-engine/agents/` but are not wired in.
- The trained emotion and intent model files are not included, so the ML service will not start from a clean clone.
- No authentication, and conversations are stored without encryption. Do not use it with real personal data as it stands.
- The Emotional Stability Index is a heuristic. It has not been clinically validated.

More detail: [dual-brain system](server/fusion-engine/BRAIN_SYSTEM.md) · [conversation storage](server/storage/README.md) · [frontend notes](zenny-chat-app-main/README.md)
