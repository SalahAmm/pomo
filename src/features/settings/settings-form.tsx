"use client";

import { useEffect, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldHint, Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { startAmbient, stopAmbient } from "@/lib/ambient";
import { playSound, primeAudio } from "@/lib/chime";
import type { AmbientPreset, Settings, SoundId } from "@/lib/domain";
import {
  AMBIENT_IDS,
  AMBIENT_LABELS,
  MINI_SIZE_LABELS,
  MINI_SIZES,
  SETTINGS_LIMITS,
  SOUND_IDS,
  SOUND_LABELS,
} from "@/lib/domain";
import { formatMinutes, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePalette } from "@/features/shell/theme-provider";
import { PALETTES } from "@/features/shell/theme-palettes";
import {
  deleteAiModelAction,
  downloadAiModelAction,
  forgetMyMemoriesAction,
  getAiModelStatusAction,
  type AiModelStatus,
} from "@/features/leaderboard/actions";
import { updateSettingsAction } from "./actions";
import { broadcastCurrentTimer } from "./broadcast";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="border-hairline bg-surface rounded-lg border">
      <header className="border-hairline border-b px-5 py-4">
        <h2 className="text-ink text-[14px] font-medium">{title}</h2>
        <p className="text-muted mt-1 text-[11px] leading-relaxed">{description}</p>
      </header>
      <div className="space-y-5 px-5 py-5">{children}</div>
    </section>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  suffix,
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max?: number;
  suffix: string;
  hint?: string;
  onChange: (value: number) => void;
}) {
  const id = `settings-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="tabular pr-11"
        />
        <span className="text-muted-2 pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[10px]">
          {suffix}
        </span>
      </div>
      {hint ? <FieldHint>{hint}</FieldHint> : null}
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onCheckedChange,
  disabled,
}: {
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-ink text-[12px] font-medium">{title}</p>
        <p className="text-muted mt-0.5 text-[11px] leading-relaxed">{description}</p>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-label={title}
        className="mt-0.5"
      />
    </div>
  );
}

function SoundPicker({
  label,
  value,
  hint,
  volume,
  disabled,
  onChange,
}: {
  label: string;
  value: SoundId;
  hint: string;
  volume: number;
  disabled: boolean;
  onChange: (value: SoundId) => void;
}) {
  const id = `settings-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          const sound = next as SoundId;
          onChange(sound);
          playSound(sound, volume);
        }}
      >
        <SelectTrigger id={id}>
          <SelectValue>{SOUND_LABELS[value]}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {SOUND_IDS.map((sound) => (
            <SelectItem key={sound} value={sound}>
              {SOUND_LABELS[sound]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldHint>{hint}</FieldHint>
    </div>
  );
}

const emptySubscribe = () => () => undefined;

function formatModelMb(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(0, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
}

/** False on the server and first client render, true after hydration. */
function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

const SCHEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const;

export function SettingsForm({ settings, timeZones }: { settings: Settings; timeZones: string[] }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { palette, setPalette } = usePalette();
  const mounted = useMounted();
  const [values, setValues] = useState<Settings>(settings);
  const [pending, startTransition] = useTransition();
  const [previewingAmbient, setPreviewingAmbient] = useState(false);

  function toggleAmbientPreview() {
    if (previewingAmbient || values.ambientPreset === "none") {
      stopAmbient();
      setPreviewingAmbient(false);
      return;
    }
    primeAudio();
    setPreviewingAmbient(startAmbient(values.ambientPreset, values.ambientVolume));
  }

  const dirty = JSON.stringify(values) !== JSON.stringify(settings);

  function patch(next: Partial<Settings>) {
    setValues((current) => ({ ...current, ...next }));
  }

  const [aiStatus, setAiStatus] = useState<AiModelStatus | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      const result = await getAiModelStatusAction(values.aiModelId);
      if (!cancelled && result.ok) {
        setAiStatus(result.data);
      }
    }
    void poll();
    const id = window.setInterval(() => {
      void poll();
    }, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
    // Poll only while a download is in flight; re-check when the model changes.
  }, [values.aiModelId, aiStatus?.downloading]);

  function downloadModel() {
    setAiBusy(true);
    startTransition(async () => {
      const result = await downloadAiModelAction(values.aiModelId);
      setAiBusy(false);
      if (result.ok) {
        setAiStatus(result.data);
        toast.success("Download started");
      } else {
        toast.error(result.error);
      }
    });
  }

  function deleteModel() {
    if (
      !window.confirm("Delete the downloaded bot model? Chat keeps working with template voices.")
    ) {
      return;
    }
    setAiBusy(true);
    startTransition(async () => {
      const result = await deleteAiModelAction(values.aiModelId);
      setAiBusy(false);
      if (result.ok) {
        setAiStatus(result.data);
        toast.success("Model deleted");
      } else {
        toast.error(result.error);
      }
    });
  }

  function forgetMemories() {
    if (
      !window.confirm(
        "Forget everything the bots remember about you? Their memories of each other stay. This cannot be undone.",
      )
    ) {
      return;
    }
    startTransition(async () => {
      const result = await forgetMyMemoriesAction();
      if (result.ok) {
        toast.success("Forgotten");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function save() {
    startTransition(async () => {
      const result = await updateSettingsAction(values);
      if (result.ok) {
        setValues(result.data);
        toast.success("Settings saved");
        router.refresh();
        // Push the fresh settings to the mini window / other tabs now.
        void broadcastCurrentTimer();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="border-hairline bg-surface flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
        <p className="text-muted text-[11px]">
          {dirty ? "Unsaved changes" : "Everything is saved to this device"}
        </p>
        <div className="flex items-center gap-2">
          {dirty ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setValues(settings)}
              disabled={pending}
            >
              Discard
            </Button>
          ) : null}
          <Button variant="primary" size="sm" onClick={save} disabled={!dirty || pending}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>

      <Section
        title="Appearance"
        description="Six themes: three palettes, each in a light and a dark form. Applies immediately on this device."
      >
        {mounted ? (
          <>
            <div>
              <p className="text-ink text-[12px] font-medium">Color scheme</p>
              <div
                role="group"
                aria-label="Color scheme"
                className="border-hairline bg-ground/60 mt-2 inline-flex rounded-sm border p-1"
              >
                {SCHEMES.map((scheme) => (
                  <button
                    key={scheme.value}
                    type="button"
                    aria-pressed={theme === scheme.value}
                    onClick={() => setTheme(scheme.value)}
                    className={cn(
                      "h-7 rounded-xs px-3 text-[11px] font-medium transition-colors",
                      theme === scheme.value ? "bg-ink text-ground" : "text-muted hover:text-ink",
                    )}
                  >
                    {scheme.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-ink text-[12px] font-medium">Palette</p>
              <div
                role="group"
                aria-label="Theme palette"
                className="mt-2 grid gap-2 sm:grid-cols-3"
              >
                {PALETTES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={palette === item.id}
                    aria-label={`${item.label} palette: ${item.lightName} and ${item.darkName}`}
                    onClick={() => setPalette(item.id)}
                    className={cn(
                      "border-hairline bg-ground/60 hover:border-hairline-strong rounded-md border px-3 py-2.5 text-left transition-colors",
                      palette === item.id && "border-signal",
                    )}
                  >
                    <svg
                      viewBox="0 0 120 28"
                      preserveAspectRatio="none"
                      className="mb-2 h-7 w-full overflow-hidden rounded-[3px]"
                      aria-hidden="true"
                    >
                      <path
                        d="M0,16 L24,8 L48,14 L72,6 L96,13 L120,9 L120,28 L0,28 Z"
                        fill={item.swatch.light}
                        opacity="0.45"
                      />
                      <path
                        d="M0,21 L30,15 L58,20 L86,13 L120,18 L120,28 L0,28 Z"
                        fill={item.swatch.dark}
                        opacity="0.85"
                      />
                    </svg>
                    <span className="flex items-center gap-1.5" aria-hidden="true">
                      <span
                        className="border-hairline-strong h-3.5 w-3.5 rounded-full border"
                        style={{ backgroundColor: item.swatch.light }}
                      />
                      <span
                        className="border-hairline-strong h-3.5 w-3.5 rounded-full border"
                        style={{ backgroundColor: item.swatch.dark }}
                      />
                    </span>
                    <span className="text-ink mt-1.5 block text-[12px] font-medium">
                      {item.label}
                    </span>
                    <span className="text-muted block text-[10px]">
                      {item.lightName} / {item.darkName}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <p className="text-muted text-[11px]">Loading appearance…</p>
        )}
      </Section>

      <Section
        title="Timer"
        description="Lengths apply to the next session. The current timer keeps its duration."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Focus"
            value={values.focusMinutes}
            min={SETTINGS_LIMITS.focusMinutes.min}
            max={SETTINGS_LIMITS.focusMinutes.max}
            suffix="min"
            onChange={(focusMinutes) => patch({ focusMinutes })}
          />
          <NumberField
            label="Short break"
            value={values.shortBreakMinutes}
            min={SETTINGS_LIMITS.shortBreakMinutes.min}
            max={SETTINGS_LIMITS.shortBreakMinutes.max}
            suffix="min"
            onChange={(shortBreakMinutes) => patch({ shortBreakMinutes })}
          />
          <NumberField
            label="Long break"
            value={values.longBreakMinutes}
            min={SETTINGS_LIMITS.longBreakMinutes.min}
            max={SETTINGS_LIMITS.longBreakMinutes.max}
            suffix="min"
            onChange={(longBreakMinutes) => patch({ longBreakMinutes })}
          />
          <NumberField
            label="Long break every"
            value={values.longBreakInterval}
            min={SETTINGS_LIMITS.longBreakInterval.min}
            suffix="focus"
            hint={`${values.longBreakInterval} focus sessions, then ${formatMinutes(values.longBreakMinutes)} off.`}
            onChange={(longBreakInterval) => patch({ longBreakInterval })}
          />
        </div>

        <div className="border-hairline space-y-4 border-t pt-5">
          <ToggleRow
            title="Auto-start breaks"
            description="Begin a break as soon as a focus session is completed."
            checked={values.autoStartBreaks}
            onCheckedChange={(autoStartBreaks) => patch({ autoStartBreaks })}
          />
          <ToggleRow
            title="Auto-start focus"
            description="Begin the next focus session when a break ends."
            checked={values.autoStartFocus}
            onCheckedChange={(autoStartFocus) => patch({ autoStartFocus })}
          />
          <ToggleRow
            title="Pop-out mini timer"
            description="In the desktop app, float a mini timer over other apps when a session starts. Has no effect in a browser window."
            checked={values.popOutOnStart}
            onCheckedChange={(popOutOnStart) => patch({ popOutOnStart })}
          />
          <div>
            <p className="text-ink text-[12px] font-medium">Mini window size</p>
            <p className="text-muted mt-0.5 text-[11px] leading-relaxed">
              Compact hides the estimate pips to fit.
            </p>
            <div className="border-hairline bg-ground/60 mt-2 flex items-center gap-1 rounded-sm border p-1 sm:max-w-xs">
              {MINI_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => patch({ miniSize: size })}
                  aria-pressed={values.miniSize === size}
                  className={cn(
                    "h-7 flex-1 rounded-xs text-[11px] font-medium transition-colors",
                    values.miniSize === size ? "bg-ink text-ground" : "text-muted hover:text-ink",
                  )}
                >
                  {MINI_SIZE_LABELS[size]}
                </button>
              ))}
            </div>
          </div>
          <ToggleRow
            title="Show task name"
            description="Show the linked task in the mini window."
            checked={values.miniShowTask}
            onCheckedChange={(miniShowTask) => patch({ miniShowTask })}
          />
          <ToggleRow
            title="Show estimate pips"
            description="Show estimate progress in the mini window (standard and large sizes)."
            checked={values.miniShowPips}
            onCheckedChange={(miniShowPips) => patch({ miniShowPips })}
          />
          <ToggleRow
            title="Click-through mini window"
            description="The mini window ignores mouse clicks (display only). Desktop app only — press Ctrl+Alt+M anywhere to toggle it back."
            checked={values.miniClickThrough}
            onCheckedChange={(miniClickThrough) => patch({ miniClickThrough })}
          />
        </div>
      </Section>

      <Section
        title="Sound"
        description="Choose what plays when a focus session or a break finishes. Nothing else makes noise."
      >
        <ToggleRow
          title="Completion sounds"
          description="Play a sound for three seconds when the timer reaches zero."
          checked={values.soundEnabled}
          onCheckedChange={(soundEnabled) => patch({ soundEnabled })}
        />
        <div className={values.soundEnabled ? "space-y-5" : "space-y-5 opacity-50"}>
          <div className="grid gap-4 sm:grid-cols-2">
            <SoundPicker
              label="Focus end sound"
              value={values.focusEndSound}
              hint="Plays when a focus session ends."
              volume={values.soundVolume}
              disabled={!values.soundEnabled}
              onChange={(focusEndSound) => patch({ focusEndSound })}
            />
            <SoundPicker
              label="Break end sound"
              value={values.breakEndSound}
              hint="Plays when a short or long break ends."
              volume={values.soundVolume}
              disabled={!values.soundEnabled}
              onChange={(breakEndSound) => patch({ breakEndSound })}
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <Label className="mb-0">Volume</Label>
              <span className="tabular text-muted text-[11px]">
                {formatPercent(values.soundVolume)}
              </span>
            </div>
            <Slider
              value={[Math.round(values.soundVolume * 100)]}
              min={0}
              max={100}
              step={1}
              disabled={!values.soundEnabled}
              onValueChange={([value]) => patch({ soundVolume: (value ?? 0) / 100 })}
              className="mt-3"
              aria-label="Sound volume"
            />
          </div>
        </div>
        <ToggleRow
          title="Ticking"
          description="A quiet tick while the timer runs. Off by default."
          checked={values.tickingSound}
          onCheckedChange={(tickingSound) => patch({ tickingSound })}
          disabled={!values.soundEnabled}
        />
        <div className="border-hairline space-y-4 border-t pt-5">
          <div>
            <p className="text-ink text-[12px] font-medium">Ambience</p>
            <p className="text-muted mt-0.5 text-[11px] leading-relaxed">
              Synthesized rain and fire sounds that play while a session runs.
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Select
                value={values.ambientPreset}
                onValueChange={(value) => {
                  stopAmbient();
                  setPreviewingAmbient(false);
                  patch({ ambientPreset: value as AmbientPreset });
                }}
                disabled={!values.soundEnabled}
              >
                <SelectTrigger aria-label="Ambience preset" className="w-44">
                  <SelectValue>{AMBIENT_LABELS[values.ambientPreset]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{AMBIENT_LABELS.none}</SelectItem>
                  {AMBIENT_IDS.map((preset) => (
                    <SelectItem key={preset} value={preset}>
                      {AMBIENT_LABELS[preset]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="secondary"
                size="sm"
                onClick={toggleAmbientPreview}
                disabled={!values.soundEnabled || values.ambientPreset === "none"}
              >
                {previewingAmbient ? "Stop preview" : "Preview"}
              </Button>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <Label>Ambience volume</Label>
              <span className="tabular text-muted text-[11px]">
                {formatPercent(values.ambientVolume)}
              </span>
            </div>
            <Slider
              value={[Math.round(values.ambientVolume * 100)]}
              min={0}
              max={100}
              step={1}
              disabled={!values.soundEnabled || values.ambientPreset === "none"}
              onValueChange={([value]) => patch({ ambientVolume: (value ?? 0) / 100 })}
              className="mt-3"
              aria-label="Ambience volume"
            />
          </div>
          <ToggleRow
            title="Play ambience during breaks"
            description="Let the chosen ambience continue through short and long breaks."
            checked={values.ambientDuringBreaks}
            onCheckedChange={(ambientDuringBreaks) => patch({ ambientDuringBreaks })}
            disabled={!values.soundEnabled}
          />
        </div>
      </Section>

      <Section
        title="Goals & locale"
        description="Used for your daily target, week boundaries, and date display."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Daily focus goal"
            value={values.dailyGoalMinutes}
            min={SETTINGS_LIMITS.dailyGoalMinutes.min}
            max={SETTINGS_LIMITS.dailyGoalMinutes.max}
            suffix="min"
            hint={
              values.dailyGoalMinutes === 0
                ? "Set to 0 to turn the daily goal off."
                : `Aim for ${formatMinutes(values.dailyGoalMinutes)} of focus each day.`
            }
            onChange={(dailyGoalMinutes) => patch({ dailyGoalMinutes })}
          />
          <div>
            <Label htmlFor="settings-week-starts-on">Week starts on</Label>
            <Select
              value={String(values.weekStartsOn)}
              onValueChange={(value) => patch({ weekStartsOn: value === "0" ? 0 : 1 })}
            >
              <SelectTrigger id="settings-week-starts-on">
                <SelectValue>{values.weekStartsOn === 0 ? "Sunday" : "Monday"}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Monday</SelectItem>
                <SelectItem value="0">Sunday</SelectItem>
              </SelectContent>
            </Select>
            <FieldHint>Used by weekly stats and date grouping.</FieldHint>
          </div>
        </div>

        <div>
          <Label htmlFor="settings-time-zone">Time zone</Label>
          <Select value={values.timeZone} onValueChange={(timeZone) => patch({ timeZone })}>
            <SelectTrigger id="settings-time-zone">
              <SelectValue>{values.timeZone}</SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {timeZones.map((zone) => (
                <SelectItem key={zone} value={zone}>
                  {zone}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldHint>Sessions and due dates are grouped using this zone.</FieldHint>
        </div>

        <div className="border-hairline border-t pt-5">
          <ToggleRow
            title="Reduce motion"
            description="Turn off fades, sweeps, and other non-essential animation."
            checked={values.reduceMotion}
            onCheckedChange={(reduceMotion) => patch({ reduceMotion })}
          />
        </div>
      </Section>

      <Section
        title="Leaderboard"
        description="A live daily race against 30 simulated study partners, generated on this device. Nothing leaves the app."
      >
        <ToggleRow
          title="Daily leaderboard"
          description="Show the leaderboard page and the Today's race card. Your rank uses today's completed focus time, capped at 12 hours like everyone else."
          checked={values.leaderboardEnabled}
          onCheckedChange={(leaderboardEnabled) => patch({ leaderboardEnabled })}
        />
      </Section>

      <Section
        title="Bot minds (AI)"
        description="Optional local model that lets the bots improvise in character. Downloads once (~1.3 GB) to this device; template voices keep working without it."
      >
        <ToggleRow
          title="Local AI chat"
          description="Generate bot chat (and replies to you) with the on-device model instead of template lines. Needs the model downloaded below."
          checked={values.aiChatEnabled}
          onCheckedChange={(aiChatEnabled) => patch({ aiChatEnabled })}
        />
        <div>
          <Label htmlFor="settings-ai-model">Model</Label>
          <Select
            value={values.aiModelId}
            onValueChange={(value) => patch({ aiModelId: value as "qwen3.5-2b" | "qwen3-1.7b" })}
          >
            <SelectTrigger id="settings-ai-model">
              <SelectValue>
                {values.aiModelId === "qwen3.5-2b"
                  ? "Qwen3.5-2B · Q4_K_M (~1.3 GB)"
                  : "Qwen3-1.7B · Q4_K_M (~1.1 GB)"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="qwen3.5-2b">Qwen3.5-2B · Q4_K_M (~1.3 GB)</SelectItem>
              <SelectItem value="qwen3-1.7b">Qwen3-1.7B · Q4_K_M (~1.1 GB)</SelectItem>
            </SelectContent>
          </Select>
          <FieldHint>
            Same CPU class either way; 3.5-2B is newer and smarter, 1.7B is the battle-tested
            fallback.
          </FieldHint>
        </div>
        <div className="space-y-2">
          <p className="text-muted text-[11px]" role="status">
            {aiStatus === null
              ? "Checking model status…"
              : aiStatus.downloading
                ? `Downloading… ${formatModelMb(aiStatus.progressBytes)} of ${aiStatus.totalBytes ? formatModelMb(aiStatus.totalBytes) : "…"}${
                    aiStatus.totalBytes
                      ? ` (${Math.min(100, Math.round((aiStatus.progressBytes / aiStatus.totalBytes) * 100))}%)`
                      : ""
                  }`
                : aiStatus.downloaded
                  ? `Downloaded (${formatModelMb(aiStatus.sizeBytes)}). Stored on this device.`
                  : aiStatus.error
                    ? `Last download failed: ${aiStatus.error}`
                    : "Not downloaded yet."}
          </p>
          {aiStatus?.downloading ? (
            <div
              className="bg-surface-3 h-1.5 overflow-hidden rounded-full"
              role="progressbar"
              aria-label="Model download progress"
              aria-valuemin={0}
              aria-valuemax={aiStatus.totalBytes ?? 100}
              aria-valuenow={Math.min(
                aiStatus.progressBytes,
                aiStatus.totalBytes ?? aiStatus.progressBytes,
              )}
            >
              <div
                className="bg-signal h-full transition-[width] duration-500"
                style={{
                  width: `${aiStatus.totalBytes ? Math.min(100, (aiStatus.progressBytes / aiStatus.totalBytes) * 100) : 5}%`,
                }}
              />
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {!aiStatus?.downloaded && !aiStatus?.downloading ? (
              <Button variant="secondary" size="sm" onClick={downloadModel} disabled={aiBusy}>
                {aiBusy ? "Starting…" : "Download model"}
              </Button>
            ) : null}
            {aiStatus?.downloaded && !aiStatus.downloading ? (
              <Button variant="secondary" size="sm" onClick={deleteModel} disabled={aiBusy}>
                Delete model
              </Button>
            ) : null}
          </div>
          <p className="text-muted-2 text-[10px] leading-relaxed">
            Runs fully on-device (ONNX). If the model is missing or fails to load, template voices
            take over automatically — chat never breaks.
          </p>
        </div>
        <div className="border-hairline space-y-4 border-t pt-5">
          <ToggleRow
            title="Bots remember me"
            description="Let bots keep long-term memories about your habits, goals, and conversations. They build from install until you forget them."
            checked={values.botsRememberMe}
            onCheckedChange={(botsRememberMe) => patch({ botsRememberMe })}
          />
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-ink text-[12px] font-medium">Forget my memories</p>
              <p className="text-muted mt-0.5 text-[11px] leading-relaxed">
                Deletes everything bots have filed about you. Their memories of each other stay.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={forgetMemories} disabled={pending}>
              Forget me
            </Button>
          </div>
        </div>
      </Section>
    </div>
  );
}
