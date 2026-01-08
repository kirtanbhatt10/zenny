# Zenny ML Service

Python FastAPI service for emotion detection and intent classification models.

## Setup

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Make sure model files are in the correct location:
   - `models/distilbert_emotion/` - Emotion detection model
   - `models/intent_merged_hash_sgd.pkl` - Intent classifier
   - `models/intent_merged_labelencoder.pkl` - Intent label encoder
   - `models/intent_merged_hash_meta.pkl` - Intent model metadata

3. Update the `ROOT` path in `app_models.py` to point to your models directory

4. Run the service:
```bash
python app.py
```

Or with uvicorn:
```bash
uvicorn app:app --host 0.0.0.0 --port 5001
```

## API Endpoints

- `GET /health` - Health check
- `POST /predict/emotion` - Predict emotion from text
- `POST /predict/intent` - Predict intent from text
- `POST /predict/combined` - Get both emotion and intent

## Example Request

```bash
curl -X POST http://localhost:5001/predict/combined \
  -H "Content-Type: application/json" \
  -d '{"text": "I am feeling sad today"}'
```

## Response Format

```json
{
  "emotion": "sadness",
  "emotion_score": 0.95,
  "intent": "emotional_support"
}
```

