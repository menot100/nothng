import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AudioLines,
  Cpu,
  MessageSquare,
  Mic,
  Volume2,
} from 'lucide-react';
import { HolographicFace, type HologramMode } from '../components/Chat/HolographicFace';
import { InputArea } from '../components/Chat/InputArea';
import { useAppStore } from '../lib/store';
import { shouldAutoplayFinishedReply, useTtsStore } from '../lib/tts';
import { stripThinkTags } from '../lib/message-text';

export function VoiceAssistantPage() {
  const activeId = useAppStore((s) => s.activeId);
  const messages = useAppStore((s) => s.messages);
  const streamState = useAppStore((s) => s.streamState);
  const voiceOutputEnabled = useAppStore((s) => s.settings.voiceOutputEnabled);
  const voiceAutoplay = useAppStore((s) => s.settings.voiceAutoplay);
  const ttsState = useTtsStore((s) => s.state);
  const [speechMode, setSpeechMode] = useState<HologramMode>('idle');
  const [visualMode, setVisualMode] = useState<'human' | 'orb'>('human');
  const [micActive, setMicActive] = useState(false);
  const [latestTranscript, setLatestTranscript] = useState('');
  const [transcriptionActive, setTranscriptionActive] = useState(false);
  const streamingConversationRef = useRef<string | null>(null);

  const isCurrentChatStreaming =
    streamState.isStreaming && streamState.conversationId === activeId;

  const hologramMode: HologramMode =
    speechMode === 'listening' || speechMode === 'processing'
      ? speechMode
      : isCurrentChatStreaming
        ? 'thinking'
        : ttsState === 'speaking'
          ? 'speaking'
          : ttsState === 'loading'
            ? 'processing'
            : 'idle';

  useEffect(() => {
    if (voiceOutputEnabled) {
      void useTtsStore.getState().ensureHealth();
    }
  }, [voiceOutputEnabled]);

  useEffect(() => {
    const last = messages[messages.length - 1];
    const tts = useTtsStore.getState();

    const justFinished = shouldAutoplayFinishedReply(
      streamingConversationRef.current,
      activeId,
      streamState.isStreaming,
      last,
      tts.autoSpokenId,
    );

    streamingConversationRef.current = isCurrentChatStreaming ? activeId : null;

    if (!justFinished || !voiceOutputEnabled || !voiceAutoplay) return;
    if (!last || last.role !== 'assistant' || activeId === null) return;

    const completedConversationId = activeId;
    const completedMessageId = last.id;

    void tts.ensureHealth().then(() => {
      const app = useAppStore.getState();
      const currentTts = useTtsStore.getState();
      const currentLast = app.messages[app.messages.length - 1];

      if (app.activeId !== completedConversationId || app.streamState.isStreaming) return;
      if (!app.settings.voiceOutputEnabled || !app.settings.voiceAutoplay) return;
      if (currentLast?.id !== completedMessageId || currentTts.available !== true) return;
      if (currentTts.autoSpokenId === completedMessageId) return;

      const text = stripThinkTags(currentLast.content);
      if (!text) return;

      currentTts.markAutoSpoken(completedMessageId);
      void currentTts.speak(completedMessageId, text);
    });
  }, [
    activeId,
    messages,
    streamState.isStreaming,
    isCurrentChatStreaming,
    voiceOutputEnabled,
    voiceAutoplay,
  ]);

  const status =
    hologramMode === 'listening' ? 'LISTENING'
      : hologramMode === 'processing' ? 'PROCESSING'
        : hologramMode === 'thinking' ? 'THINKING'
          : hologramMode === 'speaking' ? 'SPEAKING'
            : 'READY';

  return (
    <div className="jarvis-spatial-page flex flex-col h-full min-h-0 overflow-hidden">
      <header className="jarvis-spatial-topbar shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="jarvis-spatial-title-mark">
            <AudioLines size={18} />
          </span>
          <div className="min-w-0">
            <h1>JARVIS</h1>
            <p>SPATIAL VOICE INTERFACE</p>
          </div>
        </div>
        <div className="jarvis-spatial-live">
          <span />
          {status}
        </div>
      </header>

      <main className="jarvis-spatial-stage">
        <aside className="jarvis-spatial-panel jarvis-spatial-panel-left">
          <div className="jarvis-spatial-panel-heading">
            <Cpu size={15} />
            <span>NEURAL CORE</span>
          </div>

          <div className="jarvis-spatial-readout">
            <span>PROCESS STATE</span>
            <strong>{status}</strong>
          </div>

          <div className="jarvis-spatial-readout">
            <span>VOICE OUTPUT</span>
            <strong>{voiceOutputEnabled ? 'ENABLED' : 'DISABLED'}</strong>
          </div>

          <div className="jarvis-spatial-readout">
            <span>AUTO RESPONSE</span>
            <strong>{voiceAutoplay ? 'ACTIVE' : 'MANUAL'}</strong>
          </div>

          <div className="jarvis-spatial-readout">
            <span>WAKE PHRASES</span>
            <strong>HEY / HELLO / OKAY JARVIS</strong>
          </div>

          <div className="jarvis-spatial-panel-foot">
            <Activity size={13} />
            <span>LIVE INTERACTION STATE</span>
          </div>
        </aside>

        <section className="jarvis-spatial-center">
          <div className="jarvis-spatial-center-label">
            <span>01 / CENTRAL INTERFACE</span>
            <span>{visualMode === 'orb' ? 'ORB PROJECTION' : 'HUMANOID PROJECTION'}</span>
          </div>

          <div className="jarvis-spatial-face-stage">
            <div className="jarvis-spatial-face-ring" aria-hidden="true" />
            {visualMode === 'orb' ? (
              <div
                className={`jarvis-visual-orb jarvis-visual-orb--${hologramMode}`}
                role="img"
                aria-label={`JARVIS glowing orb: ${hologramMode}`}
              >
                <div className="jarvis-visual-orb__ring" />
                <div className="jarvis-visual-orb__core" />
                <div className="jarvis-visual-orb__glint" />
              </div>
            ) : (
              <HolographicFace mode={hologramMode} />
            )}
          </div>

          <div className="jarvis-spatial-center-status">
            <span className="jarvis-spatial-status-dot" />
            <span>
              {hologramMode === 'listening' ? 'I AM LISTENING'
                : hologramMode === 'thinking' || hologramMode === 'processing'
                  ? 'PROCESSING YOUR REQUEST'
                  : hologramMode === 'speaking'
                    ? 'JARVIS IS SPEAKING'
                    : ''}
            </span>
          </div>
        </section>

        <aside className="jarvis-spatial-panel jarvis-spatial-panel-right">
          <div className="jarvis-spatial-panel-heading">
            <MessageSquare size={15} />
            <span>SESSION DATA</span>
          </div>

          <div className="jarvis-spatial-readout">
            <span>CONVERSATION</span>
            <strong>{activeId ? 'ACTIVE SESSION' : 'NEW SESSION'}</strong>
          </div>

          <div className="jarvis-spatial-readout">
            <span>MIC STATUS</span>
            <strong>{micActive ? 'ACTIVE' : 'OFF'}</strong>
          </div>

          <div className="jarvis-spatial-readout">
            <span>TRANSCRIPTION STATUS</span>
            <strong>{transcriptionActive ? 'TRANSCRIBING' : micActive ? 'LISTENING' : 'STANDBY'}</strong>
          </div>

          <div className="jarvis-spatial-readout">
            <span>LATEST TRANSCRIPTION</span>
            <strong title={latestTranscript || 'No transcript yet'}>
              {latestTranscript ? latestTranscript.slice(-72) : 'NO INPUT YET'}
            </strong>
          </div>

          <div className="jarvis-spatial-readout">
            <span>RESPONSE PIPELINE</span>
            <strong>{isCurrentChatStreaming ? 'PROCESSING' : 'STANDBY'}</strong>
          </div>

        </aside>
      </main>

      <footer className="jarvis-spatial-bottom shrink-0">
        <InputArea
          mode="voice"
          onHologramModeChange={setSpeechMode}
          onVisualCommand={setVisualMode}
          onTranscriptChange={setLatestTranscript}
          onMicStateChange={setMicActive}
          onTranscriptionStateChange={setTranscriptionActive}
        />
      </footer>
    </div>
  );
}
