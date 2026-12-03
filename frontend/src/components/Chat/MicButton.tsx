import { useState } from 'react';
import type { SpeechState } from '../../hooks/useSpeech';

interface MicButtonProps {
  state: SpeechState;
  onClick: () => void;
  disabled?: boolean;
  reason?: 'not-enabled' | 'no-backend' | 'streaming';
  size?: 'normal' | 'large';
}

export function MicButton({
  state,
  onClick,
  disabled,
  reason,
  size = 'normal',
}: MicButtonProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const isOn = state === 'recording';

  const tooltipText =
    reason === 'not-enabled'
      ? 'Enable microphone in Settings'
      : reason === 'no-backend'
        ? 'Speech backend not configured'
        : disabled
          ? 'Microphone unavailable'
          : isOn
            ? 'Mute microphone'
            : 'Unmute microphone';

  return (
    <div
      className="relative"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <button
        onClick={onClick}
        disabled={disabled}
        className={`${size === 'large' ? 'w-14 h-14 p-0 rounded-full inline-flex items-center justify-center' : 'p-2 rounded-xl'} transition-all shrink-0`}
        aria-label={isOn ? 'Mute microphone' : 'Unmute microphone'}
        aria-pressed={isOn}
        title={tooltipText}
        style={{
          background: isOn
            ? 'var(--color-error)'
            : size === 'large'
              ? 'var(--color-accent-subtle)'
              : 'transparent',
          color: isOn
            ? 'white'
            : 'var(--color-text-secondary)',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.35 : 1,
          animation: isOn ? 'pulse 1.5s ease-in-out infinite' : 'none',
        }}
      >
        <svg
          width={size === 'large' ? 24 : 16}
          height={size === 'large' ? 24 : 16}
          viewBox="0 0 16 16"
          fill="currentColor"
          className="block shrink-0"
        >
          <path d="M5 3a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0V3z" />
          <path d="M3.5 6.5A.5.5 0 0 1 4 7v1a4 4 0 0 0 8 0V7a.5.5 0 0 1 1 0v1a5 5 0 0 1-4.5 4.975V15h3a.5.5 0 0 1 0 1h-7a.5.5 0 0 1 0-1h3v-2.025A5 5 0 0 1 3 8V7a.5.5 0 0 1 .5-.5z" />
        </svg>
      </button>

      {showTooltip && (
        <div
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap pointer-events-none"
          style={{
            background: 'var(--color-text)',
            color: 'var(--color-bg)',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          }}
        >
          {tooltipText}
        </div>
      )}
    </div>
  );
}
