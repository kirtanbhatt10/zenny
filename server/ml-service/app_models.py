# ML Models for Emotion and Intent Detection
import joblib
from pathlib import Path
from sklearn.feature_extraction.text import HashingVectorizer
from transformers import AutoTokenizer, AutoModelForSequenceClassification, pipeline
import torch
import os

# Get models directory - adjust path as needed
# Try multiple possible paths
possible_paths = [
    Path(__file__).parent.parent.parent / "zennydrive" / "zenny",  # zennydrive/zenny
    Path(__file__).parent.parent.parent.parent / "zennydrive" / "zenny",  # Alternative
    Path.home() / "Desktop" / "zennydrive" / "zenny",  # Desktop path
    Path("C:/Users/kirtan ishankumar/Desktop/zennydrive/zenny"),  # Absolute path
]

ROOT = None
for path in possible_paths:
    if path.exists() and (path / "models").exists():
        ROOT = path
        break

if ROOT is None:
    # Fallback: use environment variable or current directory
    import os
    env_path = os.getenv("ZENNY_MODELS_PATH")
    if env_path:
        ROOT = Path(env_path)
    else:
        ROOT = Path(__file__).parent.parent.parent
        print(f"WARNING: Models directory not found. Using fallback: {ROOT}")

MODELS = ROOT / "models"
print(f"Using models directory: {MODELS}")

# DISTILBERT (emotion)
DISTIL_DIR = MODELS / "distilbert_emotion"
emotion_pipe = None
if DISTIL_DIR.exists():
    try:
        tokenizer = AutoTokenizer.from_pretrained(str(DISTIL_DIR))
        emotion_model = AutoModelForSequenceClassification.from_pretrained(str(DISTIL_DIR))
        if torch.cuda.is_available():
            emotion_model = emotion_model.to("cuda")
        emotion_pipe = pipeline(
            "text-classification",
            model=emotion_model,
            tokenizer=tokenizer,
            device=0 if torch.cuda.is_available() else -1,
            top_k=1
        )
        print("Emotion model loaded successfully")
    except Exception as e:
        print(f"Error loading emotion model: {e}")
else:
    print(f"Emotion model directory not found: {DISTIL_DIR}")

# INTENT Hashing+SGD
INTENT_CLF = MODELS / "intent_merged_hash_sgd.pkl"
INTENT_LE  = MODELS / "intent_merged_labelencoder.pkl"
INTENT_META= MODELS / "intent_merged_hash_meta.pkl"

intent_clf = None
intent_le = None
intent_hv = None

if INTENT_CLF.exists() and INTENT_LE.exists() and INTENT_META.exists():
    try:
        intent_clf = joblib.load(INTENT_CLF)
        intent_le  = joblib.load(INTENT_LE)
        meta = joblib.load(INTENT_META)
        n_feat = int(meta.get("n_features", 2**15))
        intent_hv = HashingVectorizer(n_features=n_feat, alternate_sign=False, norm='l2', ngram_range=(1,1))
        print("Intent model loaded successfully")
    except Exception as e:
        print(f"Error loading intent model: {e}")
else:
    print(f"Intent model files missing. Expected: {INTENT_CLF}, {INTENT_LE}, {INTENT_META}")

def predict_emotion(text):
    """Predict emotion from text. Returns (emotion_label, confidence_score)"""
    if emotion_pipe is None:
        return "neutral", 0.5
    
    try:
        text_clean = str(text)[:2000]  # Limit text length
        out = emotion_pipe(text_clean)
        
        # Handle different output formats
        if isinstance(out, list) and len(out) > 0:
            if isinstance(out[0], list):
                # Multiple results
                best = max(out[0], key=lambda x: x["score"])
            else:
                # Single result
                best = out[0]
        else:
            return "neutral", 0.5
        
        label = best["label"].lower()
        score = float(best["score"])
        
        # Map label_0 etc. to actual if needed
        try:
            if label.startswith("label_"):
                cfg = emotion_model.config
                label = cfg.id2label[int(label.split("_")[-1])].lower()
        except Exception:
            pass
        
        return label, score
    except Exception as e:
        print(f"Error predicting emotion: {e}")
        return "neutral", 0.5

def predict_intent(text):
    """Predict intent from text. Returns intent_label"""
    if intent_clf is None or intent_hv is None:
        return "unknown"
    
    try:
        text_clean = str(text)
        X = intent_hv.transform([text_clean])
        pred = intent_clf.predict(X)
        return intent_le.inverse_transform(pred)[0]
    except Exception as e:
        print(f"Error predicting intent: {e}")
        return "unknown"

