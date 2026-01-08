# FastAPI service for ML models
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from app_models import predict_emotion, predict_intent

app = FastAPI(title="Zenny ML Service")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class TextRequest(BaseModel):
    text: str

class EmotionResponse(BaseModel):
    emotion: str
    score: float

class IntentResponse(BaseModel):
    intent: str

class CombinedResponse(BaseModel):
    emotion: str
    emotion_score: float
    intent: str

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/predict/emotion", response_model=EmotionResponse)
def api_emotion(req: TextRequest):
    emotion, score = predict_emotion(req.text)
    return {"emotion": emotion, "score": score}

@app.post("/predict/intent", response_model=IntentResponse)
def api_intent(req: TextRequest):
    intent = predict_intent(req.text)
    return {"intent": intent}

@app.post("/predict/combined", response_model=CombinedResponse)
def api_combined(req: TextRequest):
    emotion, score = predict_emotion(req.text)
    intent = predict_intent(req.text)
    return {
        "emotion": emotion,
        "emotion_score": score,
        "intent": intent
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5001)

