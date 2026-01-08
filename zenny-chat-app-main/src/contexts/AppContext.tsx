import React, { createContext, useContext, useState } from 'react';
import { calculateEmotionScore, EmotionHistory } from '@/utils/emotionEngine';
import { analyzeText } from '@/utils/zennyAI';
import { Task } from '@/utils/taskAPI';

export interface Message {
  id: string;
  content: string;
  isUser: boolean;
  timestamp: Date;
  mood?: 'positive' | 'negative' | 'neutral';
  emotionScore?: number;
  brain?: 'listener' | 'mentor' | 'balanced'; // Which brain generated this response
}

export interface MoodData {
  time: string;
  mood: number; // -1 to 1 scale
  timestamp: Date;
  intensity?: number;
  stability?: number;
}

interface AppContextType {
  messages: Message[];
  addMessage: (message: Message, esiData?: { score: number; intensity: number; stability: number }) => void;
  clearMessages: () => void;
  moodData: MoodData[];
  addMoodData: (mood: number) => void;
  voiceEnabled: boolean;
  toggleVoice: () => void;
  currentPage: 'chat' | 'settings' | 'emotional-graph' | 'tasks';
  setCurrentPage: (page: 'chat' | 'settings' | 'emotional-graph' | 'tasks') => void;
  tasks: Task[];
  addTasks: (tasks: Task[]) => void;
  userId: string;
  setUserId: (userId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [moodData, setMoodData] = useState<MoodData[]>([]);
  const [voiceEnabled, setVoiceEnabled] = useState(true); // Default to true so Zenny speaks by default
  const [currentPage, setCurrentPage] = useState<'chat' | 'settings' | 'emotional-graph' | 'tasks'>('chat');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [userId, setUserId] = useState<string>(() => {
    // Generate or retrieve user ID from localStorage
    const stored = localStorage.getItem('zenny_user_id');
    if (stored) return stored;
    const newId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('zenny_user_id', newId);
    return newId;
  });

  const addMessage = (message: Message, esiData?: { score: number; intensity: number; stability: number }) => {
    // For user messages, use ESI data from backend if provided, otherwise calculate locally
    if (message.isUser) {
      setMessages(prev => {
        let emotionScore: number;
        let intensity: number;
        let stability: number;
        
        if (esiData) {
          // Use ESI data from backend (more accurate)
          emotionScore = esiData.score;
          intensity = esiData.intensity;
          stability = esiData.stability;
        } else {
          // Fallback to local calculation
          const history: EmotionHistory[] = prev
            .filter(m => m.isUser && m.emotionScore !== undefined)
            .map(m => ({
              timestamp: m.timestamp,
              text: m.content,
              score: m.emotionScore || 0,
              intensity: 0,
            }));
          
          const emotionResult = calculateEmotionScore(message.content, history);
          emotionScore = emotionResult.score;
          intensity = emotionResult.intensity;
          stability = emotionResult.stability;
        }
        
        const messageWithEmotion: Message = {
          ...message,
          emotionScore,
        };
        
        // Add mood data with full emotion analysis from ESI algorithm
        const now = new Date();
        setMoodData(moodPrev => [...moodPrev, {
          time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          mood: emotionScore, // ESI raw score [-1, 1]
          timestamp: now,
          intensity,
          stability,
        }]);
        
        return [...prev, messageWithEmotion];
      });
    } else {
      setMessages(prev => [...prev, message]);
    }
  };

  const clearMessages = () => {
    setMessages([]);
    setMoodData([]);
  };

  const addMoodData = (mood: number, intensity?: number, stability?: number) => {
    const now = new Date();
    setMoodData(prev => [...prev, {
      time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      mood,
      timestamp: now,
      intensity,
      stability,
    }]);
  };

  const toggleVoice = () => {
    setVoiceEnabled(prev => !prev);
  };

  const addTasks = (newTasks: Task[]) => {
    setTasks(prev => {
      // Merge new tasks, avoiding duplicates
      const existingIds = new Set(prev.map(t => t.id));
      const uniqueNewTasks = newTasks.filter(t => !existingIds.has(t.id));
      return [...prev, ...uniqueNewTasks];
    });
  };

  return (
    <AppContext.Provider value={{
      messages,
      addMessage,
      clearMessages,
      moodData,
      addMoodData,
      voiceEnabled,
      toggleVoice,
      currentPage,
      setCurrentPage,
      tasks,
      addTasks,
      userId,
      setUserId
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};