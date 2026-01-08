import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { Send, Mic, Heart, Volume2, VolumeX, Loader2 } from 'lucide-react';
import { useApp, Message } from '@/contexts/AppContext';
import { 
  startRecording, 
  stopRecording,
  getTTSAudio, 
  playAudio,
  stopAudio 
} from '@/utils/voiceUtils';

const getBotReply = async (
  message: string,
  history: { role: string; text: string }[] = [],
  userId?: string,
  sessionId?: string
): Promise<{ reply: string; emotionScore?: number; esi?: any; brain?: 'listener' | 'mentor' | 'balanced'; suggestedTasks?: any[] }> => {
  try {
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    const res = await fetch(`${apiUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, userId, sessionId }),
    });

    if (!res.ok) {
      return { 
        reply: "Hmm, I'm having trouble replying right now." 
      };
    }
    
    const data = await res.json();
    return {
      reply: data.reply || "I'm having trouble responding right now.",
      emotionScore: data.emotionScore,
      esi: data.esi,
      brain: data.brain, // Include brain info
      suggestedTasks: data.suggestedTasks, // Include suggested tasks
    };
  } catch (err) {
    console.error('API call failed:', err);
    return { 
      reply: 'I encountered an error. Please try again.' 
    };
  }
};

export const ChatWidget: React.FC = () => {
  const { messages, addMessage, voiceEnabled, addTasks, userId } = useApp();
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [lastInputWasVoice, setLastInputWasVoice] = useState(false); // Track if last input was voice
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const pendingVoiceTextRef = useRef<string | null>(null); // Store voice text before state updates

  const handleSendMessage = async (inputMethod: 'text' | 'voice' = 'text') => {
    // Check for pending voice text first
    const textToSend = pendingVoiceTextRef.current || inputValue;
    if (!textToSend.trim() || isTyping) {
      pendingVoiceTextRef.current = null;
      return;
    }

    const msgText = textToSend;
    setInputValue('');
    pendingVoiceTextRef.current = null;
    setIsTyping(true);
    
    // Track input method for TTS decision
    setLastInputWasVoice(inputMethod === 'voice');

    const history = messages.map(m => ({
      role: m.isUser ? 'user' : 'assistant',
      text: m.content,
    }));

    // Generate session ID from first message timestamp
    const sessionId = messages.length === 0 
      ? `session_${Date.now()}`
      : `session_${messages[0].timestamp.getTime()}`;

    const botRes = await getBotReply(msgText, history, userId, sessionId);

    // Create user message with ESI data from backend
    const userMsg: Message = {
      id: Date.now().toString(),
      content: msgText,
      isUser: true,
      timestamp: new Date(),
    };

    // Add user message with ESI data if available
    if (botRes.esi) {
      addMessage(userMsg, {
        score: botRes.esi.score,
        intensity: botRes.esi.intensity,
        stability: botRes.esi.stability,
      });
    } else {
      addMessage(userMsg);
    }

    const botMsg: Message = {
      id: (Date.now() + 1).toString(),
      content: botRes.reply,
      isUser: false,
      timestamp: new Date(),
      brain: botRes.brain, // Include brain info
    };

    addMessage(botMsg);
    
    // Add suggested tasks to context if any
    if (botRes.suggestedTasks && botRes.suggestedTasks.length > 0) {
      console.log('ChatWidget: Received suggested tasks:', botRes.suggestedTasks);
      console.log('ChatWidget: Current userId:', userId);
      addTasks(botRes.suggestedTasks);
      console.log('ChatWidget: Tasks added to context');
    }
    
    setIsTyping(false);

    // Only play TTS if user gave voice input
    // If user typed text, reply should be text only (no TTS)
    if (botRes.reply && inputMethod === 'voice') {
      handlePlayTTS(botRes.reply);
    }
  };

  const handlePlayTTS = async (text: string) => {
    try {
      console.log('TTS: Starting playback for text:', text.substring(0, 50));
      setIsPlayingAudio(true);
      // Stop any currently playing audio
      if (audioRef.current) {
        stopAudio(audioRef.current);
        audioRef.current = null;
      }

      console.log('TTS: Fetching audio from backend...');
      const audioUrl = await getTTSAudio(text);
      console.log('TTS: Audio URL received:', audioUrl);
      
      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      // Set up event handlers before playing
      audio.onloadeddata = () => {
        console.log('TTS: Audio loaded, ready to play');
      };

      audio.oncanplaythrough = () => {
        console.log('TTS: Audio can play through');
      };

      audio.onended = () => {
        console.log('TTS: Playback ended');
        URL.revokeObjectURL(audioUrl);
        setIsPlayingAudio(false);
        audioRef.current = null;
      };

      audio.onerror = (e) => {
        console.error('TTS: Audio playback error:', e);
        console.error('TTS: Audio error details:', audio.error);
        URL.revokeObjectURL(audioUrl);
        setIsPlayingAudio(false);
        audioRef.current = null;
        throw new Error(`Audio playback failed: ${audio.error?.message || 'Unknown error'}`);
      };

      // Wait for audio to be ready
      await new Promise((resolve, reject) => {
        audio.oncanplay = () => {
          console.log('TTS: Audio can play');
          resolve(true);
        };
        audio.onerror = () => {
          reject(new Error('Audio failed to load'));
        };
        // Timeout after 10 seconds
        setTimeout(() => {
          if (audio.readyState < 2) {
            reject(new Error('Audio loading timeout'));
          }
        }, 10000);
      });

      console.log('TTS: Attempting to play audio...');
      try {
        await audio.play();
        console.log('TTS: Audio playing successfully');
      } catch (playError: any) {
        // Handle autoplay policy restrictions
        if (playError.name === 'NotAllowedError' || playError.name === 'NotSupportedError') {
          console.warn('TTS: Autoplay blocked, user interaction required');
          // Try to play after a small delay (sometimes helps)
          setTimeout(async () => {
            try {
              await audio.play();
              console.log('TTS: Audio playing after delay');
            } catch (retryError: any) {
              console.error('TTS: Retry failed:', retryError);
              setIsPlayingAudio(false);
              alert('Please click the speaker button to play audio (browser autoplay restriction).');
            }
          }, 100);
        } else {
          throw playError;
        }
      }
    } catch (error: any) {
      console.error('TTS playback error:', error);
      console.error('TTS error details:', error.message, error.stack);
      setIsPlayingAudio(false);
      if (audioRef.current) {
        audioRef.current = null;
      }
      
      // More specific error messages
      let errorMessage = 'Could not play audio. ';
      if (error.message?.includes('API error')) {
        errorMessage += 'Server error - check if ElevenLabs API key is valid.';
      } else if (error.message?.includes('timeout')) {
        errorMessage += 'Audio loading timeout - check your internet connection.';
      } else if (error.message?.includes('autoplay')) {
        errorMessage += 'Browser blocked autoplay - please click the speaker button.';
      } else {
        errorMessage += error.message || 'Unknown error occurred.';
      }
      
      console.error('TTS: Final error message:', errorMessage);
      // Don't show alert for autoplay issues, just log
      if (!error.message?.includes('autoplay') && !error.message?.includes('NotAllowedError')) {
        alert(errorMessage);
      }
    }
  };

  const handleStartRecording = async () => {
    try {
      // Check if browser supports Web Speech API
      if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        // Use Web Speech API for real-time transcription
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        recognitionRef.current = recognition;

        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        let finalTranscript = '';

        recognition.onresult = (event: any) => {
          let interimTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript + ' ';
            } else {
              interimTranscript += transcript;
            }
          }
          // Update input with interim results
          if (interimTranscript) {
            setInputValue(finalTranscript + interimTranscript);
          }
        };

        recognition.onend = () => {
          if (finalTranscript.trim()) {
            const voiceText = finalTranscript.trim();
            setInputValue(voiceText);
            setIsRecording(false);
            recognitionRef.current = null;
            
            // Store voice text in ref and auto-send
            pendingVoiceTextRef.current = voiceText;
            setTimeout(() => {
              handleSendMessage('voice');
            }, 100);
          } else {
            setIsRecording(false);
            recognitionRef.current = null;
          }
        };

        recognition.onerror = (event: any) => {
          console.error('Speech recognition error:', event.error);
          setIsRecording(false);
          recognitionRef.current = null;
        };

        recognition.start();
        setIsRecording(true);
      } else {
        // Fallback to MediaRecorder if Web Speech API not available
        const mediaRecorder = await startRecording();
        mediaRecorderRef.current = mediaRecorder;
        streamRef.current = mediaRecorder.stream;

        const audioChunks: Blob[] = [];
        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunks.push(event.data);
          }
        };

        mediaRecorder.onstop = async () => {
          try {
            setIsTranscribing(true);
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            
            // Note: Web Speech API doesn't work with audio blobs
            // For blob-based transcription, we'd need to send to backend STT endpoint
            // For now, show message that user needs to type
            console.log('Audio recorded, but transcription requires backend STT or Web Speech API');
            alert('Voice recording complete. For transcription, please use Web Speech API (available in Chrome/Edge) or type your message.');
            
            setIsTranscribing(false);
          } catch (error) {
            console.error('Error processing audio:', error);
            setIsTranscribing(false);
          } finally {
            if (streamRef.current) {
              streamRef.current.getTracks().forEach(track => track.stop());
              streamRef.current = null;
            }
          }
        };

        mediaRecorder.start();
        setIsRecording(true);
      }
    } catch (error: any) {
      console.error('Recording error:', error);
      alert(error.message || 'Failed to start recording. Please check microphone permissions.');
      setIsRecording(false);
    }
  };

  const handleStopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
    } else if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleMicClick = () => {
    if (isRecording) {
      handleStopRecording();
    } else {
      handleStartRecording();
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        stopAudio(audioRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage('text'); // Text input method
    }
  };

  useEffect(() => {
    if (scrollAreaRef.current) {
      const viewport = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (viewport) {
        viewport.scrollTop = viewport.scrollHeight;
      }
    }
  }, [messages, isTyping]);

  return (
    <div className="flex flex-col h-full bg-chat-bg">
      {/* Chat Messages */}
      <ScrollArea ref={scrollAreaRef} className="flex-1 p-6">
        <div className="space-y-4 max-w-4xl mx-auto">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-primary to-wellness-accent flex items-center justify-center shadow-glow">
                <Heart className="w-10 h-10 text-primary-foreground" />
              </div>
              <h2 className="text-2xl font-semibold text-foreground mb-3">
                Welcome to Zenny
              </h2>
              <p className="text-muted-foreground text-lg">
                Your AI wellness companion is here to support you.
              </p>
              <p className="text-muted-foreground text-sm mt-2">
                Share how you're feeling, and let's work together towards better
                wellbeing.
              </p>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.isUser ? 'justify-end' : 'justify-start'
                } animate-fade-in`}
              >
                <Card
                  className={`max-w-[75%] p-4 shadow-card transition-all duration-300 hover:shadow-soft ${
                    message.isUser
                      ? 'bg-user-bubble text-primary-foreground rounded-br-sm'
                      : 'bg-bot-bubble text-foreground rounded-bl-sm'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm leading-relaxed flex-1">{message.content}</p>
                    {!message.isUser && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handlePlayTTS(message.content)}
                        className="h-6 w-6 p-0 text-muted-foreground hover:text-primary shrink-0"
                        title="Play audio"
                      >
                        <Volume2 className="w-3 h-3" />
                      </Button>
                    )}
                  </div>
                  {/* Brain indicator for bot messages */}
                  {!message.isUser && message.brain && (
                    <p className="text-xs mt-2 text-muted-foreground/70 italic">
                      {message.brain === 'listener' ? '🎧 Listener Brain' : 
                       message.brain === 'mentor' ? '🧠 Mentor Brain' : 
                       '⚖️ Balanced Mode'}
                    </p>
                  )}
                  <p
                    className={`text-xs mt-1 ${
                      message.isUser
                        ? 'text-primary-foreground/70'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {message.timestamp.toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </Card>
              </div>
            ))
          )}

          {isTyping && (
            <div className="flex justify-start animate-fade-in">
              <Card className="bg-bot-bubble text-foreground p-4 shadow-card rounded-bl-sm">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce delay-100"></div>
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce delay-200"></div>
                  </div>
                  <span className="text-sm text-muted-foreground ml-2">
                    Zenny is thinking...
                  </span>
                </div>
              </Card>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div className="border-t border-border p-6 bg-input-bg">
        <div className="flex gap-3 max-w-4xl mx-auto">
          <div className="flex-1 relative">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Share what's on your mind..."
              className="pr-12 bg-background border-border focus:ring-primary rounded-full text-base py-3"
              disabled={isTyping}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={handleMicClick}
              disabled={isTyping || isTranscribing}
              className={`absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 p-0 rounded-full transition-all ${
                isRecording
                  ? 'text-red-500 bg-red-500/10 animate-pulse'
                  : 'text-muted-foreground hover:text-primary'
              }`}
              title={isRecording ? 'Stop recording' : 'Start voice input'}
            >
              {isTranscribing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </Button>
          </div>
          <div className="flex gap-2">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => {
                if (isPlayingAudio && audioRef.current) {
                  stopAudio(audioRef.current);
                  setIsPlayingAudio(false);
                } else if (messages.length > 0) {
                  // Play last bot message
                  const lastBotMessage = [...messages].reverse().find(m => !m.isUser);
                  if (lastBotMessage) {
                    handlePlayTTS(lastBotMessage.content);
                  }
                }
              }}
              disabled={isTyping || messages.length === 0}
              className={`rounded-full ${
                isPlayingAudio 
                  ? 'text-primary bg-primary/10' 
                  : 'text-muted-foreground hover:text-primary'
              }`}
              title={isPlayingAudio ? 'Stop audio' : 'Play last response'}
            >
              {isPlayingAudio ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </Button>
            <Button
              onClick={() => handleSendMessage('text')} // Text input method
              disabled={!inputValue.trim() || isTyping || isRecording}
              className="bg-primary hover:bg-primary/90 rounded-full px-6 shadow-glow transition-all duration-300"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
