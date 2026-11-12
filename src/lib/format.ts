export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatOverrun(totalSeconds: number): string {
  return `+${formatClock(totalSeconds)}`;
}

export function formatMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  if (hours > 0 && rest > 0) {
    return `${hours}h ${rest}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${rest}m`;
}

export function formatSecondsAsMinutes(seconds: number): string {
  return formatMinutes(seconds / 60);
}

export function formatHoursShort(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  if (safe === 0) {
    return "0m";
  }
  if (safe < 60) {
    return "<1m";
  }
  const minutes = Math.round(safe / 60);
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.round((minutes / 60) * 10) / 10;
  return Number.isInteger(hours) ? `${hours.toFixed(0)}h` : `${hours.toFixed(1)}h`;
}

export function formatPomodoros(count: number): string {
  return count === 1 ? "1 pomodoro" : `${count} pomodoros`;
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en").format(value);
}

export function formatHoursMinutesFromSeconds(seconds: number): string {
  return formatMinutes(seconds / 60);
}

export function secondsUntil(endsAt: string | null, now: number): number {
  if (!endsAt) {
    return 0;
  }
  return Math.max(0, Math.round((new Date(endsAt).getTime() - now) / 1000));
}

export function overrunSince(endsAt: string | null, now: number): number {
  if (!endsAt) {
    return 0;
  }
  return Math.max(0, Math.round((now - new Date(endsAt).getTime()) / 1000));
}

export function estimateTimeLabel(pomodoros: number, focusMinutes: number): string {
  if (pomodoros <= 0) {
    return "No estimate";
  }
  return `${pomodoros} × ${focusMinutes}m ≈ ${formatMinutes(pomodoros * focusMinutes)} focus`;
}
