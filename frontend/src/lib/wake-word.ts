/**
 * Parse a JARVIS wake phrase from a voice transcript.
 *
 * Supported forms include "Jarvis", "Hey Jarvis", "Hello Jarvis",
 * "Hello Hello Jarvis", "Hi Jarvis", "Okay Jarvis", and "Wake up Jarvis".
 * A wake-only utterance arms the following utterance as the command.
 */
export interface WakeCommandResult {
  activated: boolean;
  command: string;
  armed: boolean;
}

const WAKE_PREFIX = /^(?:(?:hey|hello|hi|okay|ok|wake\s+up)\s+)*jarvis\b(?:[\s,.:;!—-]+|$)/i;

export function parseWakeCommand(
  transcript: string,
  alreadyArmed = false,
): WakeCommandResult {
  const cleaned = transcript.replace(/[.!?,;:]+$/g, '').trim();
  const match = cleaned.match(WAKE_PREFIX);

  if (match) {
    const command = cleaned.slice(match[0].length).trim();
    return {
      activated: true,
      command,
      armed: command.length === 0,
    };
  }

  if (alreadyArmed && cleaned) {
    return { activated: true, command: cleaned, armed: false };
  }

  return { activated: false, command: '', armed: alreadyArmed };
}
