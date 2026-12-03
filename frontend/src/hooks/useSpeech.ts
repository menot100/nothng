import { useState, useCallback, useRef, useEffect } from 'react';
import { transcribeAudio, fetchSpeechHealth } from '../lib/api';

export type SpeechState = 'idle' | 'recording' | 'transcribing';


function recordUtterance(
  stream: MediaStream,
  mimeType: string,
  recorderRef: React.MutableRefObject<MediaRecorder | null>,
): Promise<{ blob: Blob; hasSpeech: boolean }> {
  return new Promise((resolve, reject) => {
    let recorder: MediaRecorder;
    let audioContext: AudioContext;
    let interval: number | undefined;
    let speechDetected = false;
    let speechStartedAt = 0;
    let lastVoiceAt = 0;
    const startedAt = Date.now();

    try {
      recorder = new MediaRecorder(stream, { mimeType });
      audioContext = new AudioContext();

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const samples = new Uint8Array(analyser.fftSize);
      const chunks: Blob[] = [];
      recorderRef.current = recorder;

      const cleanup = () => {
        if (interval !== undefined) window.clearInterval(interval);
        source.disconnect();
        analyser.disconnect();
        void audioContext.close().catch(() => undefined);
      };

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };

      recorder.onerror = () => {
        cleanup();
        if (recorderRef.current === recorder) recorderRef.current = null;
        reject(new Error("Microphone recording failed"));
      };

      recorder.onstop = () => {
        cleanup();
        if (recorderRef.current === recorder) recorderRef.current = null;
        resolve({
          blob: new Blob(chunks, { type: recorder.mimeType || mimeType }),
          hasSpeech: speechDetected,
        });
      };

      recorder.start();

      interval = window.setInterval(() => {
        if (recorder.state !== "recording") return;

        analyser.getByteTimeDomainData(samples);
        let sumSquares = 0;

        for (let i = 0; i < samples.length; i += 1) {
          const sample = (samples[i] - 128) / 128;
          sumSquares += sample * sample;
        }

        const rms = Math.sqrt(sumSquares / samples.length);
        const now = Date.now();

        if (rms > 0.025) {
          if (!speechDetected) {
            speechDetected = true;
            speechStartedAt = now;
          }
          lastVoiceAt = now;
        }

        // End an utterance after approximately one second of silence.
        if (
          (speechDetected &&
            now - lastVoiceAt >= 500 &&
            now - speechStartedAt >= 600) ||
          now - startedAt >= 12000
        ) {
          recorder.stop();
        }

        // Restart listening if no speech was detected for ten seconds.
        if (!speechDetected && now - startedAt >= 10000) {
          recorder.stop();
        }
      }, 60);
    } catch (error) {
      if (interval !== undefined) window.clearInterval(interval);
      reject(
        error instanceof Error
          ? error
          : new Error("Unable to start microphone recording"),
      );
    }
  });
}


export function useSpeech() {
  const [state, setState] = useState<SpeechState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [available, setAvailable] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stoppingRef = useRef(false);
  const callbackRef = useRef<((text: string) => void) | undefined>(undefined);

  useEffect(() => {
    fetchSpeechHealth()
      .then((health) => setAvailable(health.available))
      .catch(() => setAvailable(false));
  }, []);


  const startRecording = useCallback(async (
    onTranscript?: (text: string) => void,
  ): Promise<void> => {
    if (streamRef.current || mediaRecorderRef.current?.state === "recording") return;

    setError(null);
    stoppingRef.current = false;
    callbackRef.current = onTranscript;

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microphone not supported in this browser");
      return;
    }

    let localStream: MediaStream | null = null;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStream = stream;

      if (stoppingRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";

      setState("recording");

      // Keep capturing utterances while the previous audio is transcribed.
      const pendingAudio: Blob[] = [];
      let processingQueue = false;

      const processPendingAudio = async () => {
        if (processingQueue) return;
        processingQueue = true;

        try {
          while (pendingAudio.length > 0 && !stoppingRef.current) {
            const audio = pendingAudio.shift();
            if (!audio) continue;

            setIsTranscribing(true);

            try {
              const result = await transcribeAudio(audio, "recording.webm", {
                language: "en",
                hotwords: "Jarvis, Hey Jarvis, Hello Jarvis, Hello Hello Jarvis, Hi Jarvis, Okay Jarvis, Wake up Jarvis",
              });

              if (!stoppingRef.current && result.text?.trim()) {
                callbackRef.current?.(result.text.trim());
              }
            } catch (err) {
              if (!stoppingRef.current) {
                setError(
                  err instanceof Error ? err.message : "Transcription failed",
                );
              }
            } finally {
              setIsTranscribing(false);
            }
          }
        } finally {
          processingQueue = false;

          if (pendingAudio.length > 0 && !stoppingRef.current) {
            void processPendingAudio();
          }
        }
      };

      while (!stoppingRef.current) {
        try {
          const utterance = await recordUtterance(
            stream,
            mimeType,
            mediaRecorderRef,
          );

          if (stoppingRef.current) break;
          if (!utterance.hasSpeech || !utterance.blob.size) continue;

          pendingAudio.push(utterance.blob);
          void processPendingAudio();
        } catch (err) {
          if (!stoppingRef.current) {
            setError(
              err instanceof Error
                ? err.message
                : "Microphone recording failed",
            );
          }
          break;
        }
      }
    } catch {
      setError("Microphone access denied");
    } finally {
      if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());

        if (streamRef.current === localStream) {
          streamRef.current = null;
        }
      }

      mediaRecorderRef.current = null;
      setIsTranscribing(false);
      setState("idle");
    }
  }, []);

  const stopRecording = useCallback(async (): Promise<string> => {
    stoppingRef.current = true;
    callbackRef.current = undefined;

    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    setState('idle');
    setIsTranscribing(false);

    return '';
  }, []);

  useEffect(() => {
    return () => {
      stoppingRef.current = true;
      callbackRef.current = undefined;

      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }

      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  return {
    state,
    error,
    available,
    startRecording,
    stopRecording,
    isRecording: state === 'recording',
    isTranscribing,
  };
}
