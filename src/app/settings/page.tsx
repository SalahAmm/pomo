import type { Metadata } from "next";
import { Kbd } from "@/components/ui/kbd";
import { DataSection } from "@/features/settings/data-section";
import { getSettingsPageData } from "@/features/settings/service";
import { SettingsForm } from "@/features/settings/settings-form";

export const metadata: Metadata = {
  title: "Settings",
};

const SHORTCUTS = [
  { keys: ["Space"], label: "Start or pause" },
  { keys: ["C"], label: "Complete session" },
  { keys: ["S"], label: "Skip session" },
  { keys: ["R"], label: "Reset session" },
  { keys: ["T"], label: "Pick task" },
  { keys: ["F"], label: "Fullscreen focus" },
  { keys: ["⌘", "K"], label: "Command palette" },
];

export default async function SettingsPage() {
  const data = await getSettingsPageData();

  return (
    <div className="pb-4">
      <header>
        <p className="micro-label text-signal-strong">Settings</p>
        <h1 className="text-ink mt-2.5 font-serif text-[clamp(2.6rem,6vw,4rem)] leading-[0.92] tracking-[-0.04em]">
          Make it yours.
        </h1>
        <p className="text-muted mt-3 max-w-xl text-[13px] leading-relaxed">
          Timer lengths, sound, goals, and the local data that keeps Pomo yours.
        </p>
      </header>

      <div className="mt-8 max-w-3xl space-y-5">
        <SettingsForm
          key={JSON.stringify(data.settings)}
          settings={data.settings}
          timeZones={data.timeZones}
        />

        <DataSection counts={data.counts} />

        <section className="border-hairline bg-surface rounded-lg border px-5 py-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="micro-label text-muted">About</p>
              <h2 className="text-ink mt-1 font-serif text-[1.5rem] leading-none tracking-[-0.02em]">
                Pomo {data.version}
              </h2>
              <p className="text-muted mt-2 max-w-md text-[11px] leading-relaxed">
                A local-first focus timer. No accounts, no telemetry, no network calls with your
                data. The database lives in this app’s data folder.
              </p>
            </div>
            <p className="text-muted-2 text-[10px]">
              {data.counts.sessions} sessions · {data.counts.tasks} tasks
            </p>
          </div>

          <div className="border-hairline mt-5 border-t pt-4">
            <p className="micro-label text-muted">Keyboard</p>
            <ul className="mt-2.5 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {SHORTCUTS.map((shortcut) => (
                <li
                  key={shortcut.label}
                  className="text-ink-soft flex items-center justify-between gap-3 text-[11px]"
                >
                  <span>{shortcut.label}</span>
                  <span className="flex items-center gap-1">
                    {shortcut.keys.map((key) => (
                      <Kbd key={key}>{key}</Kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
