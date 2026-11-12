import { AnimatedBar } from "@/components/motion/animated-bar";
import { formatPercent } from "@/lib/format";
import type { EstimateAccuracy, TaskStat } from "./aggregate";

export function EstimateAccuracyPanel({
  accuracy,
  overruns,
}: {
  accuracy: EstimateAccuracy | null;
  overruns: TaskStat[];
}) {
  if (!accuracy) {
    return (
      <div>
        <p className="text-muted text-[12px] leading-relaxed">
          Finish a task that has a pomodoro estimate to see how close your planning was.
        </p>
      </div>
    );
  }

  const delta = accuracy.actual - accuracy.planned;

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-ink font-serif text-[clamp(2.4rem,4vw,3.4rem)] leading-none tracking-[-0.03em]">
            {formatPercent(accuracy.accuracy)}
          </p>
          <p className="text-muted mt-2 text-[11px]">
            {accuracy.onTarget} of {accuracy.tasksWithEstimate} tasks within 20% of estimate
          </p>
        </div>
        <div className="text-right">
          <p className="tabular text-ink-soft text-[12px]">{accuracy.planned} planned</p>
          <p className="tabular text-ink-soft mt-1 text-[12px]">{accuracy.actual} actual</p>
          <p
            className={
              delta > 0
                ? "tabular text-warning mt-1 text-[10px]"
                : "tabular text-positive mt-1 text-[10px]"
            }
          >
            {delta > 0 ? `+${delta} over` : delta < 0 ? `${delta} under` : "On target"}
          </p>
        </div>
      </div>

      <AnimatedBar
        value={Math.min(1, accuracy.accuracy)}
        label={`${formatPercent(accuracy.accuracy)} estimate accuracy`}
        trackClassName="bg-hairline/70 mt-4 h-1.5 overflow-hidden rounded-full"
        className="bg-signal rounded-full"
      />

      {overruns.length > 0 ? (
        <div className="border-hairline mt-5 border-t pt-4">
          <p className="micro-label text-muted">Overruns</p>
          <ul className="mt-2 space-y-1.5">
            {overruns.slice(0, 3).map((task) => (
              <li key={task.taskId} className="flex items-center justify-between gap-3 text-[11px]">
                <span className="text-ink-soft truncate">{task.title}</span>
                <span className="tabular text-warning shrink-0">
                  {task.actualPomodoros}/{task.estimatedPomodoros} · +{task.overrun}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
