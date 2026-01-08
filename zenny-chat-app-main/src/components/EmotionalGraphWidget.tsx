import React, { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, TrendingUp, Heart, BarChart3, Sparkles } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { useApp } from '@/contexts/AppContext';
import { calculateEmotionTrend, detectEmotionPatterns } from '@/utils/trendAnalysis';
import { getESI } from '@/utils/zennyAI';
import { EmotionHistory } from '@/utils/emotionEngine';

interface EmotionalGraphWidgetProps {
  onBack: () => void;
}

// Generate sample mood data for demonstration
const generateSampleData = () => {
  const now = new Date();
  const sampleData = [];
  
  for (let i = 12; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 10 * 60 * 1000); // Every 10 minutes
    const mood = Math.sin(i * 0.3) * 0.6 + Math.random() * 0.4 - 0.2; // Realistic mood variation
    sampleData.push({
      time: time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      mood: Math.max(-1, Math.min(1, mood)), // Clamp between -1 and 1
      timestamp: time
    });
  }
  
  return sampleData;
};

export const EmotionalGraphWidget: React.FC<EmotionalGraphWidgetProps> = ({ onBack }) => {
  const { moodData, messages } = useApp();
  
  // Build complete emotion history from messages for ESI-based analysis
  // This ensures we have text content for proper ESI calculation
  const emotionHistory: EmotionHistory[] = useMemo(() => {
    return messages
      .filter(m => m.isUser && m.emotionScore !== undefined)
      .map(m => {
        // Find corresponding mood data for intensity and stability
        const moodEntry = moodData.find(md => 
          Math.abs(md.timestamp.getTime() - m.timestamp.getTime()) < 1000
        );
        return {
          timestamp: m.timestamp,
          text: m.content, // Essential for ESI contextual analysis
          score: m.emotionScore || 0, // ESI raw score from calculateEmotionScore
          intensity: moodEntry?.intensity || 0,
        };
      });
  }, [messages, moodData]);
  
  // Use actual mood data from Cohere sentiment analysis, sorted by timestamp
  const chartData = useMemo(() => {
    if (moodData.length > 0) {
      // Sort by timestamp to ensure correct chronological order
      const sorted = [...moodData].sort((a, b) => 
        a.timestamp.getTime() - b.timestamp.getTime()
      );
      return sorted.map(md => ({
        time: md.time,
        mood: Math.max(-1, Math.min(1, md.mood)), // Cohere sentiment score [-1, 1], clamped
        timestamp: md.timestamp
      }));
    }
    return [];
  }, [moodData]);
  
  // Calculate advanced metrics using emotion history
  const trend = useMemo(() => {
    if (emotionHistory.length >= 2) {
      return calculateEmotionTrend(emotionHistory);
    }
    return { direction: 'stable' as const, velocity: 0, magnitude: 0 };
  }, [emotionHistory]);
  
  const patterns = useMemo(() => {
    if (emotionHistory.length >= 3) {
      return detectEmotionPatterns(emotionHistory);
    }
    return { cycles: 0, period: null };
  }, [emotionHistory]);
  
  // Get sentiment score from the most recent emotion calculation
  const lastUserMessage = messages.filter(m => m.isUser).slice(-1)[0];
  const lastMoodEntry = moodData.length > 0 ? moodData[moodData.length - 1] : null;
  let esi = null;
  
  if (lastUserMessage && lastUserMessage.emotionScore !== undefined && lastMoodEntry) {
    // Reconstruct EmotionResult from stored Cohere sentiment data
    const emotionResult = {
      score: lastUserMessage.emotionScore, // Cohere sentiment score [-1, 1]
      scoreNormalized: (lastUserMessage.emotionScore + 1) / 2, // [0, 1]
      scorePercentage: ((lastUserMessage.emotionScore + 1) / 2) * 100, // [0, 100]
      stability: lastMoodEntry.stability || 0.5,
      intensity: lastMoodEntry.intensity || 0.5,
      primaryEmotion: lastUserMessage.emotionScore > 0.2 ? 'positive' : 
                     lastUserMessage.emotionScore < -0.2 ? 'negative' : 'neutral',
      confidence: Math.min(
        (Math.abs(lastUserMessage.emotionScore) * 0.7 + (lastMoodEntry.intensity || 0) * 0.3),
        1.0
      ),
    };
    esi = getESI(emotionResult);
  }
  
  // Calculate average mood from sentiment scores
  const averageMood = chartData.length > 0 
    ? chartData.reduce((sum, data) => sum + data.mood, 0) / chartData.length 
    : 0;
  const moodTrend = trend.velocity || 0;
  const currentMood = chartData.length > 0 ? chartData[chartData.length - 1]?.mood || 0 : 0;

  const getMoodLabel = (mood: number) => {
    if (mood > 0.3) return 'Positive';
    if (mood < -0.3) return 'Challenging';
    return 'Neutral';
  };

  const getMoodColor = (mood: number) => {
    if (mood > 0.3) return 'hsl(var(--mood-positive))';
    if (mood < -0.3) return 'hsl(var(--mood-negative))';
    return 'hsl(var(--mood-neutral))';
  };

  return (
    <div className="h-full bg-chat-bg p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="p-2 h-auto rounded-full hover:bg-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Emotional Journey</h1>
            <p className="text-muted-foreground">Track your mood patterns over time</p>
          </div>
        </div>

        {/* Mood Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="shadow-card border-border">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-primary/10">
                  <Heart className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Current Mood</p>
                  <p className="text-lg font-semibold" style={{ color: getMoodColor(currentMood) }}>
                    {getMoodLabel(currentMood)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card border-border">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-wellness-accent/10">
                  <BarChart3 className="w-5 h-5 text-wellness-accent" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Average Mood</p>
                  <p className="text-lg font-semibold" style={{ color: getMoodColor(averageMood) }}>
                    {getMoodLabel(averageMood)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card border-border">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-secondary/10">
                  <TrendingUp className={`w-5 h-5 ${moodTrend >= 0 ? 'text-mood-positive' : 'text-mood-negative'}`} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Trend</p>
                  <p className={`text-lg font-semibold ${moodTrend >= 0 ? 'text-mood-positive' : 'text-mood-negative'}`}>
                    {moodTrend >= 0 ? 'Improving' : 'Needs Care'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Mood Chart */}
        <Card className="shadow-card border-border">
          <CardHeader>
            <CardTitle>Mood Over Time</CardTitle>
            <CardDescription>
              Your emotional journey analyzed using Cohere sentiment analysis
              {chartData.length === 0 && " - Send messages to see your mood graph"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <div className="h-80 w-full flex items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <Heart className="w-16 h-16 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-semibold mb-2">No mood data yet</p>
                  <p className="text-sm">Send a message to start tracking your emotions</p>
                </div>
              </div>
            ) : (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis 
                      dataKey="time" 
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                    />
                    <YAxis 
                      domain={[-1, 1]}
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                      tickFormatter={(value) => {
                        if (value > 0.3) return 'Positive';
                        if (value < -0.3) return 'Challenging';
                        return 'Neutral';
                      }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                        color: 'hsl(var(--card-foreground))'
                      }}
                      formatter={(value: number) => [getMoodLabel(value), 'Mood']}
                      labelFormatter={(label) => `Time: ${label}`}
                    />
                    <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" strokeDasharray="2 2" />
                    <Line 
                      type="monotone" 
                      dataKey="mood" 
                      stroke="hsl(var(--primary))" 
                      strokeWidth={3}
                      dot={{ fill: 'hsl(var(--primary))', strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6, fill: 'hsl(var(--primary))' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ESI Score Card */}
        {esi && (
          <Card className="shadow-card border-border bg-gradient-to-r from-primary/5 to-wellness-accent/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-primary">
                <Sparkles className="w-5 h-5" />
                Emotional Stability Index (ESI)
              </CardTitle>
              <CardDescription>
                Your current emotional stability score
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <div className="text-4xl font-bold" style={{ color: esi.color }}>
                  {esi.value}
                </div>
                <div>
                  <p className="text-lg font-semibold" style={{ color: esi.color }}>
                    {esi.label}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Based on Cohere sentiment analysis
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Insights */}
        <Card className="shadow-card border-border bg-gradient-to-r from-primary/5 to-wellness-accent/5">
          <CardHeader>
            <CardTitle className="text-primary">Wellness Insights</CardTitle>
            <CardDescription>
              Based on your mood patterns and Zenny AI analysis
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {averageMood > 0.2 ? (
                <p className="text-mood-positive">
                  You're maintaining a positive outlook! Keep nurturing what brings you joy.
                </p>
              ) : averageMood < -0.2 ? (
                <p className="text-mood-negative">
                  It looks like things have been challenging. Remember, it's okay to feel this way, and support is available.
                </p>
              ) : (
                <p className="text-mood-neutral">
                  You're experiencing a balanced emotional state. This stability is valuable.
                </p>
              )}
              
              {trend.direction === 'improving' && trend.magnitude > 0.3 && (
                <p className="text-mood-positive">
                  Your mood is trending upward - you're making progress! (Velocity: {trend.velocity.toFixed(3)})
                </p>
              )}
              
              {trend.direction === 'declining' && trend.magnitude > 0.3 && (
                <p className="text-mood-negative">
                  Your mood has been declining. Consider reaching out for support. (Velocity: {trend.velocity.toFixed(3)})
                </p>
              )}
              
              {patterns.cycles > 0 && (
                <p className="text-mood-neutral">
                  Detected {patterns.cycles} emotional cycle{patterns.cycles > 1 ? 's' : ''} in your pattern.
                  {patterns.period && ` Average period: ${patterns.period.toFixed(1)} minutes`}
                </p>
              )}
              
              <p className="text-sm text-muted-foreground mt-4">
                <strong>Powered by Cohere Sentiment Analysis:</strong> All mood calculations use Cohere's 
                advanced sentiment classification API to analyze your messages.
                <br />
                Each mood point represents a sentiment score [-1, 1] where positive values indicate 
                happy/positive emotions and negative values indicate sad/challenging emotions.
                <br />
                The graph updates in real-time as you send messages, showing your emotional journey over time.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};