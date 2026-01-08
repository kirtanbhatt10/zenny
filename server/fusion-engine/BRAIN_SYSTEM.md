# Zenny Dual Brain System

## Overview

Zenny now has two distinct "brains" that intelligently route responses based on emotion detection and intent classification:

1. **Listener Brain** - Empathetic, supportive, listening-focused
2. **Mentor Brain** - Guidance-focused, solution-oriented

## How It Works

### Data Flow
```
User Message
    ↓
[Emotion Detection Model] → emotion label + score
    ↓
[Intent Detection Model] → intent category
    ↓
[Brain Router] → Analyzes emotion + intent → Selects brain
    ↓
[Brain-Specific Prompt] → Different system prompts for each brain
    ↓
[Fusion Engine] → Generates response with brain context
    ↓
[Response with Brain Info]
```

### Brain Selection Logic

#### Listener Brain Activates When:
- **High emotional intensity** (|emotionScore| > 0.6)
- **Negative emotions**: sadness, anxiety, fear, anger, disappointment, grief, etc.
- **Listener intents**: emotional_support, venting, sharing, crisis, comfort
- User needs someone to **listen and validate**, not solve

#### Mentor Brain Activates When:
- **Moderate/neutral emotional state** (|emotionScore| ≤ 0.6)
- **Neutral/curious emotions**: neutral, curiosity, determination, interest
- **Mentor intents**: advice, question, help, guidance, problem_solving, learning
- User wants **solutions, strategies, or actionable advice**

### Response Styles

#### Listener Brain:
- "I hear you", "That sounds difficult", "I understand"
- Reflects feelings: "It seems like you're feeling..."
- Validates experience: "Your feelings are valid"
- Avoids unsolicited advice
- Warm, gentle, supportive (2-3 sentences)

#### Mentor Brain:
- "Here's what you can try", "Consider this approach"
- Provides structured, actionable steps
- Problem-solving focused
- Encouraging but realistic
- Clear and concise (2-4 sentences)

## API Response

The API now includes brain information:

```json
{
  "reply": "Response text...",
  "emotionScore": 0.5,
  "esi": {...},
  "mlEmotion": "sadness",
  "mlIntent": "emotional_support",
  "brain": "listener",
  "brainReason": "Selected listener brain: high emotional intensity, detected sadness emotion, intent: emotional_support"
}
```

## Files

- `brainRouter.ts` - Brain selection logic
- `listenerBrain.ts` - Listener brain prompts and enhancements
- `mentorBrain.ts` - Mentor brain prompts and enhancements
- `index.ts` (FusionEngine) - Integrated brain routing
- `agents/cohere.ts` - Accepts brain-specific prompts

## Testing

Test with different inputs:

**Listener Brain triggers:**
- "I'm feeling really sad today"
- "I just need someone to talk to"
- "I'm so anxious about everything"

**Mentor Brain triggers:**
- "How can I manage my time better?"
- "What strategies work for stress?"
- "Can you give me advice on..."

## Future Enhancements

- User preference toggle (force listener/mentor)
- Brain transition detection (switch mid-conversation)
- Hybrid responses (combine both styles)
- Brain-specific response length/styles
- Visual indicators in frontend

