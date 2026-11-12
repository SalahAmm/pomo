import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FocusStage } from "@/features/focus/focus-stage";
import { getFocusPageData } from "@/features/focus/service";

export const metadata: Metadata = {
  title: "Focus",
};

export default async function FocusPage() {
  const data = await getFocusPageData();
  const openCount = data.tasks.length;

  return (
    <div className="pb-4">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="micro-label text-signal-strong">Focus</p>
          <h1 className="text-ink mt-2.5 font-serif text-[clamp(2.6rem,6vw,4rem)] leading-[0.92] tracking-[-0.04em]">
            One thing at a time.
          </h1>
          <p className="text-muted mt-3 max-w-xl text-[13px] leading-relaxed">
            {openCount > 0
              ? `${openCount} open ${openCount === 1 ? "task" : "tasks"} ready when you are.`
              : "Start a free focus block, or add a task to link the session."}
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link href="/tasks">
            Plan tasks
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </header>

      <div className="mt-8">
        <FocusStage
          tasks={data.tasks}
          recent={data.recent}
          streak={data.streak}
          today={data.today}
          timeZone={data.settings.timeZone}
        />
      </div>
    </div>
  );
}
