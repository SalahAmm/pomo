interface Rgb {
  r: number;
  g: number;
  b: number;
}

function parseColor(value: string): Rgb | null {
  const hex = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(hex)) {
    return {
      r: Number.parseInt(hex.slice(1, 3), 16) / 255,
      g: Number.parseInt(hex.slice(3, 5), 16) / 255,
      b: Number.parseInt(hex.slice(5, 7), 16) / 255,
    };
  }
  const rgb = hex.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (rgb) {
    return {
      r: Number(rgb[1]) / 255,
      g: Number(rgb[2]) / 255,
      b: Number(rgb[3]) / 255,
    };
  }
  return null;
}

function resolveToken(styles: CSSStyleDeclaration, token: string): Rgb | null {
  return parseColor(styles.getPropertyValue(token));
}

function matches(color: number[], rgb: Rgb): boolean {
  return (
    Math.abs(color[0] - rgb.r) < 0.01 &&
    Math.abs(color[1] - rgb.g) < 0.01 &&
    Math.abs(color[2] - rgb.b) < 0.01
  );
}

export function recolorLottie(animation: object, styles: CSSStyleDeclaration): object {
  const signal = resolveToken(styles, "--signal");
  const signalSoft = resolveToken(styles, "--signal-soft");
  if (!signal && !signalSoft) return animation;

  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== "object") return;

    const record = value as Record<string, unknown>;
    const color = record.c as { a?: number; k?: unknown } | undefined;
    if (color && color.a === 0 && Array.isArray(color.k)) {
      const channels = color.k as number[];
      if (channels.length >= 3) {
        if (signal && matches(channels, signal)) {
          color.k = [signal.r, signal.g, signal.b, channels[3] ?? 1];
        } else if (signalSoft && matches(channels, signalSoft)) {
          color.k = [signalSoft.r, signalSoft.g, signalSoft.b, channels[3] ?? 1];
        }
      }
    }

    Object.values(record).forEach(visit);
  };

  const copy = structuredClone(animation);
  visit(copy);
  return copy;
}
