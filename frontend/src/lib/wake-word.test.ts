import { describe, expect, it } from 'vitest';
import { parseWakeCommand } from './wake-word';

describe('parseWakeCommand', () => {
  it.each([
    'Jarvis, open settings',
    'Hey Jarvis, open settings',
    'Hello Jarvis open settings',
    'Hello Hello Jarvis open settings',
    'Hi Jarvis open settings',
    'Okay Jarvis open settings',
    'Wake up Jarvis open settings',
  ])('recognizes wake phrase: %s', (transcript) => {
    const result = parseWakeCommand(transcript);
    expect(result.activated).toBe(true);
    expect(result.command).toBe('open settings');
    expect(result.armed).toBe(false);
  });

  it('arms the next utterance when only the wake phrase is spoken', () => {
    const wake = parseWakeCommand('Hey Jarvis');
    expect(wake).toEqual({ activated: true, command: '', armed: true });
    expect(parseWakeCommand('open settings', wake.armed)).toEqual({
      activated: true,
      command: 'open settings',
      armed: false,
    });
  });

  it('ignores ordinary speech until a wake phrase is heard', () => {
    expect(parseWakeCommand('open settings')).toEqual({
      activated: false,
      command: '',
      armed: false,
    });
  });

  it('does not send the wake word as a command', () => {
    expect(parseWakeCommand('Jarvis')).toEqual({
      activated: true,
      command: '',
      armed: true,
    });
  });
});
