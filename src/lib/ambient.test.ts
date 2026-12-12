import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class FakeParam {
  value = 0;
  setValueAtTime(value: number): void {
    this.value = value;
  }
  exponentialRampToValueAtTime(value: number): void {
    this.value = value;
  }
  setTargetAtTime(value: number): void {
    this.value = value;
  }
  cancelScheduledValues(): void {
    // No-op in the fake clock.
  }
}

class FakeNode {
  connect(): void {
    // No-op.
  }
  disconnect(): void {
    // No-op.
  }
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeFilter extends FakeNode {
  type = "";
  frequency = new FakeParam();
  Q = new FakeParam();
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  loop = false;
  playbackRate = new FakeParam();
  start(): void {
    FakeAudioContext.startedSources += 1;
  }
  stop(): void {
    FakeAudioContext.stoppedSources += 1;
  }
}

class FakeOscillator extends FakeNode {
  type = "";
  frequency = new FakeParam();
  start(): void {
    // No-op.
  }
  stop(): void {
    // No-op.
  }
}

class FakeAudioContext {
  static startedSources = 0;
  static stoppedSources = 0;

  currentTime = 0;
  sampleRate = 44100;
  destination = new FakeNode();
  state = "running";

  resume = vi.fn(async () => undefined);
  createGain(): FakeGain {
    return new FakeGain();
  }
  createBiquadFilter(): FakeFilter {
    return new FakeFilter();
  }
  createBufferSource(): FakeSource {
    return new FakeSource();
  }
  createOscillator(): FakeOscillator {
    return new FakeOscillator();
  }
  createBuffer(_channels: number, length: number, sampleRate: number) {
    return {
      duration: length / sampleRate,
      getChannelData: () => new Float32Array(length),
    };
  }
}

type AmbientModule = typeof import("./ambient");

let ambient: AmbientModule;

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  FakeAudioContext.startedSources = 0;
  FakeAudioContext.stoppedSources = 0;
  vi.stubGlobal("AudioContext", FakeAudioContext);
  ambient = await import("./ambient");
});

afterEach(() => {
  ambient.stopAmbient();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ambient engine", () => {
  it("starts a preset and reports it active", () => {
    expect(ambient.startAmbient("fireplace", 0.5)).toBe(true);
    expect(ambient.isAmbientPlaying()).toBe(true);
    expect(ambient.activeAmbientPreset()).toBe("fireplace");
    expect(FakeAudioContext.startedSources).toBeGreaterThan(0);
  });

  it("treats 'none' as a stop", () => {
    ambient.startAmbient("gentleRain", 0.5);
    expect(ambient.startAmbient("none", 0.5)).toBe(false);
    expect(ambient.isAmbientPlaying()).toBe(false);
  });

  it("keeps the same preset when restarted with a new volume", () => {
    ambient.startAmbient("storm", 0.4);
    const started = FakeAudioContext.startedSources;
    expect(ambient.startAmbient("storm", 0.9)).toBe(true);
    expect(FakeAudioContext.startedSources).toBe(started);
    ambient.setAmbientVolume(0.2);
  });

  it("tears sources down after a faded stop", () => {
    ambient.startAmbient("rainFire", 0.5);
    ambient.stopAmbient();
    expect(ambient.isAmbientPlaying()).toBe(false);
    vi.advanceTimersByTime(5000);
    expect(FakeAudioContext.stoppedSources).toBeGreaterThan(0);
  });
});
