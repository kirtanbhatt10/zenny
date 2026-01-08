# Zenny - AI-Powered Emotional Wellness Chat System

Zenny is an advanced emotional chat system with an AI-powered insight engine that helps users track, understand, and improve their emotional wellbeing through intelligent conversation and data analysis.

## 🌟 Features

- **AI-Powered Chat**: Conversational AI wellness companion powered by Cohere
- **Emotional Stability Index (ESI)**: Proprietary mathematical formula for emotional analysis
- **Real-time Emotion Tracking**: Track emotional patterns over time
- **Trend Analysis**: Predict emotional trajectories and detect patterns
- **Pattern Detection**: Identify triggers, cycles, and behavioral insights
- **Beautiful UI**: Modern, responsive design with light/dark theme support
- **Crisis Detection**: Automatic detection and response to crisis situations

## 🧠 Zenny Emotional Stability Index (ESI) Formula

Zenny uses a proprietary mathematical formula to calculate emotional states:

```
ESI(t) = α·L(t) + β·T(t) + γ·C(t) + δ·V(t)
```

Where:
- **L(t)** = Lexical Sentiment Component (40% weight)
- **T(t)** = Temporal Trajectory Component (25% weight)
- **C(t)** = Contextual Weighting Component (25% weight)
- **V(t)** = Volatility/Stability Component (10% weight)

The formula analyzes:
- Word-level sentiment with weighted dictionaries
- Temporal patterns and trends
- Contextual phrases and importance
- Emotional volatility and stability

See `src/utils/emotionEngine.ts` for the complete implementation.

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- Cohere API key ([Get one here](https://dashboard.cohere.com/api-keys))

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd zenny-chat-app-main
   ```

2. **Install frontend dependencies**
   ```bash
   cd zenny-chat-app-main
   npm install
   ```

3. **Install backend dependencies**
   ```bash
   cd ../server
   npm install
   ```

4. **Set up environment variables**

   Create `server/.env`:
   ```env
   PORT=5000
   FRONTEND_URL=http://localhost:5173
   COHERE_API_KEY=your_cohere_api_key_here
   ```

   Create `zenny-chat-app-main/.env` (optional):
   ```env
   VITE_API_URL=http://localhost:5000
   ```

### Running the Application

1. **Start the backend server**
   ```bash
   cd server
   npm run dev
   ```
   The server will start on `http://localhost:5000`

2. **Start the frontend**
   ```bash
   cd zenny-chat-app-main
   npm run dev
   ```
   The app will open at `http://localhost:5173`

## 📁 Project Structure

```
zenny-chat-app-main/
├── src/
│   ├── components/          # React components
│   │   ├── ChatWidget.tsx   # Main chat interface
│   │   ├── EmotionalGraphWidget.tsx  # Emotion visualization
│   │   ├── MainWindow.tsx   # Main layout
│   │   ├── SettingsWidget.tsx
│   │   └── Sidebar.tsx
│   ├── contexts/            # React contexts
│   │   ├── AppContext.tsx   # App state management
│   │   └── ThemeContext.tsx # Theme management
│   ├── utils/               # Utility functions
│   │   ├── emotionEngine.ts      # ESI formula implementation
│   │   ├── trendAnalysis.ts      # Trend calculation
│   │   ├── patternDetection.ts   # Pattern detection
│   │   └── zennyAI.ts            # Main AI integration
│   └── ...
├── server/
│   ├── index.js             # Express server
│   └── utils/
│       └── emotionEngine.js # Server-side emotion engine
└── ...
```

## 🔧 Technology Stack

### Frontend
- **React 18** with TypeScript
- **Vite** for build tooling
- **Tailwind CSS** for styling
- **shadcn/ui** for UI components
- **Recharts** for data visualization
- **React Router** for routing
- **TanStack Query** for data fetching

### Backend
- **Node.js** with Express
- **Cohere AI** for conversational AI
- **CORS** enabled for cross-origin requests

## 📊 API Endpoints

### `POST /api/generate`
Generate a chat response from Zenny.

**Request:**
```json
{
  "message": "I'm feeling stressed today",
  "history": [
    { "role": "user", "text": "Hello" },
    { "role": "assistant", "text": "Hi! How are you?" }
  ]
}
```

**Response:**
```json
{
  "reply": "Zenny's response...",
  "emotionScore": 0.3,
  "crisisDetected": false
}
```

### `POST /api/analyze-emotion`
Analyze emotion from text.

**Request:**
```json
{
  "text": "I'm feeling great today!",
  "history": []
}
```

**Response:**
```json
{
  "emotionScore": 0.7,
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

### `GET /api/health`
Health check endpoint.

## 🎨 Features in Detail

### Emotional Analysis
- Real-time emotion scoring using ESI formula
- Multi-dimensional analysis (lexical, temporal, contextual, volatility)
- Confidence scoring for predictions

### Trend Analysis
- Velocity calculation (rate of change)
- Acceleration detection (change in velocity)
- Pattern recognition (cycles, spikes, declines)

### Pattern Detection
- Trigger identification
- Cycle detection
- Recovery pattern recognition
- Behavioral insights

## 🔒 Security & Privacy

- All data is processed locally in the browser
- No permanent storage of conversations
- Crisis detection with automatic helpline information
- CORS protection on backend

## 🛠️ Development

### Building for Production

**Frontend:**
```bash
cd zenny-chat-app-main
npm run build
```

**Backend:**
The backend runs directly with Node.js - no build step required.

### Code Quality

- TypeScript for type safety
- ESLint for code linting
- Consistent code formatting

## 📝 License

Copyright (c) 2025 Zenny - All Rights Reserved

The Emotional Stability Index (ESI) formula is proprietary and original intellectual property.

## 👥 Credits

Created by Kirtan Bhatt and Team Serenity Squad 😎

## 🤝 Contributing

This is a proprietary project. For contributions or inquiries, please contact the development team.

## 📞 Support

For crisis situations, please contact:
- 🇮🇳 India Helpline: 9152987821
- 🌍 International: 988 (Suicide & Crisis Lifeline)

---

**Note**: Zenny is designed to be a supportive wellness companion. It does not provide medical advice. For serious mental health concerns, please consult with a licensed mental health professional.
