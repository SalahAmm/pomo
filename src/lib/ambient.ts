import { getAudioContext } from "./chime";
import type { AmbientId, AmbientPreset } from "./domain";

/**
 * Procedural ambience: rain and fire synthesized live with WebAudio, the
 * same philosophy as the completion chimes — no audio files, works offline,
 * loops forever. Only the main window runs this (see TimerProvider).
 */

const AMBIENT_LEVEL = 0.6;
const FADE_IN_SECONDS = 1.4;
const FADE_OUT_SECONDS = 0.8;

type TimerHandle = ReturnType<typeof setTimeout>;

interface ActiveAmbient {
  preset: AmbientId;
  master: GainNode;
  timers: TimerHandle[];
  sources: AudioBufferSourceNode[];
  teardown: TimerHandle | null;
}

let active: ActiveAmbient | null = null;

function clampVolume(volume: number): number {
  return Math.min(1, Math.max(0, volume)) * AMBIENT_LEVEL;
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

// --- Noise buffers -------------------------------------------------------

function makeNoiseBuffer(
  ctx: AudioContext,
  seconds: number,
  kind: "white" | "pink" | "brown",
): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let brown = 0;
  let pinkA = 0;
  let pinkB = 0;
  let pinkC = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    if (kind === "white") {
      data[i] = white;
    } else if (kind === "brown") {
      brown = (brown + 0.02 * white) / 1.02;
      data[i] = brown * 3.5;
    } else {
      pinkA = 0.997 * pinkA + 0.029 * white;
      pinkB = 0.985 * pinkB + 0.032 * white;
      pinkC = 0.95 * pinkC + 0.048 * white;
      data[i] = (pinkA + pinkB + pinkC + 0.05 * white) * 2.2;
    }
  }
  return buffer;
}

// --- Layer helpers -------------------------------------------------------

interface NoiseLayerOptions {
  buffer: AudioBuffer;
  type: BiquadFilterType;
  frequency: number;
  q?: number;
  gain: number;
}

function noiseLayer(
  ctx: AudioContext,
  rec: ActiveAmbient,
  dest: AudioNode,
  options: NoiseLayerOptions,
): GainNode {
  const source = ctx.createBufferSource();
  source.buffer = options.buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = options.type;
  filter.frequency.value = options.frequency;
  filter.Q.value = options.q ?? 0.7;
  const gain = ctx.createGain();
  gain.gain.value = options.gain;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  source.start();
  rec.sources.push(source);
  return gain;
}

/** Slowly wander a gain around its base value so loops never feel static. */
function scheduleSwells(
  ctx: AudioContext,
  rec: ActiveAmbient,
  param: AudioParam,
  base: number,
  variance: number,
  minMs: number,
  maxMs: number,
): void {
  const tick = () => {
    param.setTargetAtTime(
      Math.max(0.001, base + (Math.random() * 2 - 1) * variance),
      ctx.currentTime,
      0.9,
    );
    rec.timers.push(setTimeout(tick, randomBetween(minMs, maxMs)));
  };
  rec.timers.push(setTimeout(tick, randomBetween(minMs, maxMs)));
}

interface CrackleOptions {
  buffer: AudioBuffer;
  minDelayMs: number;
  maxDelayMs: number;
  gainMin: number;
  gainMax: number;
  popChance: number;
}

function scheduleCrackles(
  ctx: AudioContext,
  rec: ActiveAmbient,
  dest: AudioNode,
  options: CrackleOptions,
): void {
  const tick = () => {
    const isPop = Math.random() < options.popChance;
    const duration = isPop ? randomBetween(0.08, 0.2) : randomBetween(0.012, 0.07);
    const peak = isPop ? randomBetween(0.8, 1.2) : randomBetween(options.gainMin, options.gainMax);

    const source = ctx.createBufferSource();
    source.buffer = options.buffer;
    source.playbackRate.value = randomBetween(0.7, 1.6);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = isPop ? randomBetween(400, 900) : randomBetween(900, 3200);
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    const start = ctx.currentTime;
    gain.gain.setValueAtTime(Math.max(0.001, peak), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    source.start(start, randomBetween(0, Math.max(0.1, options.buffer.duration - duration)));
    source.stop(start + duration + 0.05);

    rec.timers.push(setTimeout(tick, randomBetween(options.minDelayMs, options.maxDelayMs)));
  };
  rec.timers.push(setTimeout(tick, randomBetween(options.minDelayMs, options.maxDelayMs)));
}

function scheduleDroplets(
  ctx: AudioContext,
  rec: ActiveAmbient,
  dest: AudioNode,
  level: number,
): void {
  const tick = () => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = randomBetween(1300, 2600);
    const gain = ctx.createGain();
    const start = ctx.currentTime;
    const peak = level * randomBetween(0.4, 1);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.09);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + 0.12);
    rec.timers.push(setTimeout(tick, randomBetween(250, 2200)));
  };
  rec.timers.push(setTimeout(tick, randomBetween(250, 2200)));
}

function scheduleThunder(
  ctx: AudioContext,
  rec: ActiveAmbient,
  brown: AudioBuffer,
  dest: AudioNode,
): void {
  const source = ctx.createBufferSource();
  source.buffer = brown;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 130;
  const gain = ctx.createGain();
  gain.gain.value = 0.0001;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  source.start();
  rec.sources.push(source);

  const tick = () => {
    const now = ctx.currentTime;
    const attack = randomBetween(0.4, 1.4);
    const peak = randomBetween(0.35, 0.8);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + randomBetween(2.5, 4.5));
    rec.timers.push(setTimeout(tick, randomBetween(18_000, 55_000)));
  };
  rec.timers.push(setTimeout(tick, randomBetween(6_000, 20_000)));
}

// --- Preset graphs -------------------------------------------------------

function rainLayers(
  ctx: AudioContext,
  rec: ActiveAmbient,
  dest: AudioNode,
  buffers: { pink: AudioBuffer; white: AudioBuffer },
  scale: number,
  heavy: boolean,
): void {
  const body = noiseLayer(ctx, rec, dest, {
    buffer: buffers.pink,
    type: "lowpass",
    frequency: heavy ? 700 : 1000,
    gain: (heavy ? 0.8 : 0.5) * scale,
  });
  scheduleSwells(
    ctx,
    rec,
    body.gain,
    (heavy ? 0.8 : 0.5) * scale,
    (heavy ? 0.25 : 0.15) * scale,
    1200,
    3500,
  );

  const patter = noiseLayer(ctx, rec, dest, {
    buffer: buffers.white,
    type: "bandpass",
    frequency: heavy ? 2500 : 3200,
    q: 0.6,
    gain: (heavy ? 0.25 : 0.12) * scale,
  });
  scheduleSwells(ctx, rec, patter.gain, (heavy ? 0.25 : 0.12) * scale, 0.05 * scale, 900, 2600);
  scheduleDroplets(ctx, rec, dest, (heavy ? 0.07 : 0.045) * scale);
}

function fireLayers(
  ctx: AudioContext,
  rec: ActiveAmbient,
  dest: AudioNode,
  buffers: { brown: AudioBuffer; white: AudioBuffer },
  density: "dense" | "sparse",
): void {
  const rumbleGain = density === "dense" ? 0.5 : 0.3;
  const rumble = noiseLayer(ctx, rec, dest, {
    buffer: buffers.brown,
    type: "lowpass",
    frequency: density === "dense" ? 320 : 240,
    gain: rumbleGain,
  });
  scheduleSwells(ctx, rec, rumble.gain, rumbleGain, 0.12, 1500, 4000);
  scheduleCrackles(ctx, rec, dest, {
    buffer: buffers.white,
    minDelayMs: density === "dense" ? 30 : 150,
    maxDelayMs: density === "dense" ? 700 : 1600,
    gainMin: density === "dense" ? 0.2 : 0.15,
    gainMax: density === "dense" ? 0.9 : 0.6,
    popChance: density === "dense" ? 0.04 : 0.03,
  });
}

function buildPreset(
  ctx: AudioContext,
  rec: ActiveAmbient,
  dest: AudioNode,
  preset: AmbientId,
): void {
  const white = makeNoiseBuffer(ctx, 2, "white");
  const pink = makeNoiseBuffer(ctx, 3, "pink");
  const brown = makeNoiseBuffer(ctx, 3, "brown");

  switch (preset) {
    case "gentleRain":
      rainLayers(ctx, rec, dest, { pink, white }, 1, false);
      break;
    case "storm":
      rainLayers(ctx, rec, dest, { pink, white }, 1, true);
      scheduleThunder(ctx, rec, brown, dest);
      break;
    case "fireplace":
      fireLayers(ctx, rec, dest, { brown, white }, "dense");
      break;
    case "campfire": {
      fireLayers(ctx, rec, dest, { brown, white }, "sparse");
      const air = noiseLayer(ctx, rec, dest, {
        buffer: pink,
        type: "highpass",
        frequency: 400,
        gain: 0.06,
      });
      scheduleSwells(ctx, rec, air.gain, 0.06, 0.04, 3000, 7000);
      break;
    }
    case "rainFire":
      rainLayers(ctx, rec, dest, { pink, white }, 0.75, false);
      fireLayers(ctx, rec, dest, { brown, white }, "dense");
      break;
  }
}

// --- Lifecycle -----------------------------------------------------------

function teardown(rec: ActiveAmbient): void {
  for (const timer of rec.timers) {
    clearTimeout(timer);
  }
  rec.timers.length = 0;
  for (const source of rec.sources) {
    try {
      source.stop();
    } catch {
      // Already stopped.
    }
    try {
      source.disconnect();
    } catch {
      // Already disconnected.
    }
  }
  rec.sources.length = 0;
  try {
    rec.master.disconnect();
  } catch {
    // Already disconnected.
  }
}

function fadeOut(rec: ActiveAmbient): void {
  const ctx = getAudioContext();
  if (ctx) {
    rec.master.gain.cancelScheduledValues(ctx.currentTime);
    rec.master.gain.setTargetAtTime(0.0001, ctx.currentTime, FADE_OUT_SECONDS / 3);
  }
  if (rec.teardown) {
    clearTimeout(rec.teardown);
  }
  rec.teardown = setTimeout(() => teardown(rec), FADE_OUT_SECONDS * 1000 + 300);
}

export function startAmbient(preset: AmbientPreset, volume: number): boolean {
  if (preset === "none") {
    stopAmbient();
    return false;
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return false;
  }
  if (ctx.state === "suspended") {
    void ctx.resume();
  }
  if (active?.preset === preset) {
    setAmbientVolume(volume);
    return true;
  }
  if (active) {
    fadeOut(active);
  }

  const master = ctx.createGain();
  master.gain.value = 0.0001;
  master.connect(ctx.destination);

  const rec: ActiveAmbient = {
    preset,
    master,
    timers: [],
    sources: [],
    teardown: null,
  };
  buildPreset(ctx, rec, master, preset);
  master.gain.setTargetAtTime(
    Math.max(0.0001, clampVolume(volume)),
    ctx.currentTime,
    FADE_IN_SECONDS / 3,
  );
  active = rec;
  return true;
}

export function stopAmbient(): void {
  if (!active) {
    return;
  }
  const rec = active;
  active = null;
  fadeOut(rec);
}

export function setAmbientVolume(volume: number): void {
  const ctx = getAudioContext();
  if (!active || !ctx) {
    return;
  }
  active.master.gain.setTargetAtTime(Math.max(0.0001, clampVolume(volume)), ctx.currentTime, 0.12);
}

export function activeAmbientPreset(): AmbientPreset {
  return active?.preset ?? "none";
}

export function isAmbientPlaying(): boolean {
  return active !== null;
}
