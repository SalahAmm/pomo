"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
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
import { playSound } from "@/lib/chime";
import type { Settings, SoundId } from "@/lib/domain";
import { SETTINGS_LIMITS, SOUND_IDS, SOUND_LABELS } from "@/lib/domain";
import { formatMinutes, formatPercent } from "@/lib/format";
import { updateSettingsAction } from "./actions";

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

export function SettingsForm({ settings, timeZones }: { settings: Settings; timeZones: string[] }) {
  const router = useRouter();
  const [values, setValues] = useState<Settings>(settings);
  const [pending, startTransition] = useTransition();

  const dirty = JSON.stringify(values) !== JSON.stringify(settings);

  function patch(next: Partial<Settings>) {
    setValues((current) => ({ ...current, ...next }));
  }

  function save() {
    startTransition(async () => {
      const result = await updateSettingsAction(values);
      if (result.ok) {
        setValues(result.data);
        toast.success("Settings saved");
        router.refresh();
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
    </div>
  );
}
