/**
 * Voice utilities for TTS and STT functionality
 */

/**
 * Record audio from microphone
 */
export async function startRecording(): Promise<MediaRecorder> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mediaRecorder = new MediaRecorder(stream, {
      mimeType: 'audio/webm;codecs=opus'
    });
    return mediaRecorder;
  } catch (error) {
    console.error('Error accessing microphone:', error);
    throw new Error('Microphone access denied or not available');
  }
}

/**
 * Stop recording and get audio blob
 */
export function stopRecording(mediaRecorder: MediaRecorder, stream: MediaStream): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const audioChunks: Blob[] = [];

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        audioChunks.push(event.data);
      }
    };

    mediaRecorder.onstop = () => {
      const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
      // Stop all tracks to release microphone
      stream.getTracks().forEach(track => track.stop());
      resolve(audioBlob);
    };

    mediaRecorder.onerror = (error) => {
      stream.getTracks().forEach(track => track.stop());
      reject(error);
    };

    if (mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    } else {
      stream.getTracks().forEach(track => track.stop());
      reject(new Error('Recorder already stopped'));
    }
  });
}

/**
 * Convert audio blob to base64 string
 */
export function audioBlobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      // Remove data URL prefix
      const base64 = base64String.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}


/**
 * Get text-to-speech audio from backend
 */
export async function getTTSAudio(text: string, voiceId?: string): Promise<string> {
  try {
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    console.log('TTS: Sending request to:', `${apiUrl}/api/tts`);
    
    const response = await fetch(`${apiUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice_id: voiceId }),
    });

    console.log('TTS: Response status:', response.status, response.statusText);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('TTS: API error response:', errorText);
      throw new Error(`TTS API error: ${response.statusText} - ${errorText}`);
    }

    // Check if response is actually audio
    const contentType = response.headers.get('content-type');
    console.log('TTS: Response content type:', contentType);
    
    // Some servers might not set content-type correctly, so check blob type instead
    const audioBlob = await response.blob();
    console.log('TTS: Audio blob created, size:', audioBlob.size, 'type:', audioBlob.type);
    
    // Validate blob
    if (audioBlob.size === 0) {
      throw new Error('Received empty audio file from server');
    }
    
    // Check if it's actually audio (even if content-type is wrong)
    if (!audioBlob.type.includes('audio') && !audioBlob.type.includes('mpeg') && !audioBlob.type.includes('mp3')) {
      // Try to read as text to see error message
      const text = await audioBlob.text();
      console.error('TTS: Unexpected response type, content:', text.substring(0, 200));
      throw new Error(`Expected audio response, got: ${audioBlob.type}. Server response: ${text.substring(0, 100)}`);
    }
    
    const audioUrl = URL.createObjectURL(audioBlob);
    console.log('TTS: Audio URL created successfully');
    return audioUrl;
  } catch (error: any) {
    console.error('TTS error:', error);
    console.error('TTS error details:', error.message, error.stack);
    throw error;
  }
}

/**
 * Play audio from URL
 */
export function playAudio(audioUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(audioUrl);
    
    audio.onended = () => {
      URL.revokeObjectURL(audioUrl); // Clean up blob URL
      resolve();
    };
    
    audio.onerror = (error) => {
      URL.revokeObjectURL(audioUrl);
      reject(error);
    };
    
    audio.play().catch(reject);
  });
}

/**
 * Stop audio playback
 */
export function stopAudio(audio: HTMLAudioElement | null): void {
  if (audio) {
    audio.pause();
    audio.currentTime = 0;
  }
}

