import type { SoundId } from "./domain";

let context: AudioContext | null = null;

export function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  if (context) {
    return context;
  }
  const AudioCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) {
    return null;
  }
  context = new AudioCtor();
  return context;
}

export function primeAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume();
  }
}

const SOUND_LEVEL = 0.22;
const REPEAT_SECONDS = 3;
const REPEAT_INTERVAL_SECONDS = 1;

interface ToneOptions {
  frequency: number;
  start: number;
  duration: number;
  type?: OscillatorType;
  peak?: number;
  attack?: number;
  slideTo?: number;
}

function tone(ctx: AudioContext, options: ToneOptions): void {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  const attack = options.attack ?? 0.015;
  const peak = options.peak ?? 1;

  oscillator.type = options.type ?? "sine";
  oscillator.frequency.setValueAtTime(options.frequency, options.start);
  if (options.slideTo) {
    oscillator.frequency.exponentialRampToValueAtTime(
      options.slideTo,
      options.start + options.duration,
    );
  }

  gain.gain.setValueAtTime(0.0001, options.start);
  gain.gain.linearRampToValueAtTime(peak, options.start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, options.start + options.duration);

  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(options.start);
  oscillator.stop(options.start + options.duration + 0.05);
}

function playPattern(ctx: AudioContext, sound: SoundId, start: number, level: number): void {
  switch (sound) {
    case "bell":
      tone(ctx, { frequency: 1046.5, start, duration: 1.9, peak: level * 0.9 });
      tone(ctx, { frequency: 2093, start, duration: 1.2, peak: level * 0.3 });
      tone(ctx, { frequency: 3136, start, duration: 0.7, peak: level * 0.14 });
      break;
    case "digital":
      [0, 0.16, 0.32].forEach((offset) => {
        tone(ctx, {
          frequency: 1318.5,
          start: start + offset,
          duration: 0.1,
          type: "square",
          peak: level * 0.4,
          attack: 0.005,
        });
      });
      break;
    case "woodblock":
      [0, 0.12].forEach((offset) => {
        tone(ctx, {
          frequency: 820,
          slideTo: 440,
          start: start + offset,
          duration: 0.09,
          type: "triangle",
          peak: level * 0.9,
          attack: 0.002,
        });
      });
      break;
    case "bowl":
      tone(ctx, { frequency: 528, start, duration: 2.6, peak: level * 0.85, attack: 0.04 });
      tone(ctx, { frequency: 1056, start, duration: 1.9, peak: level * 0.22, attack: 0.05 });
      tone(ctx, { frequency: 1457, start, duration: 1.4, peak: level * 0.1, attack: 0.06 });
      break;
    case "chime":
    default:
      tone(ctx, { frequency: 880, start, duration: 0.65, peak: level });
      tone(ctx, {
        frequency: 1174.66,
        start: start + 0.14,
        duration: 0.65,
        peak: level * 0.9,
      });
      break;
  }
}

export function playSound(sound: SoundId, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  if (ctx.state === "suspended") {
    void ctx.resume();
  }

  const level = Math.min(1, Math.max(0, volume)) * SOUND_LEVEL;
  if (level <= 0) {
    return;
  }
  const now = ctx.currentTime + 0.01;

  for (let offset = 0; offset < REPEAT_SECONDS; offset += REPEAT_INTERVAL_SECONDS) {
    playPattern(ctx, sound, now + offset, level);
  }
}
