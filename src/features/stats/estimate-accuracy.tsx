import { CalibrationDial } from "@/components/scenes/calibration-dial";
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
      <div className="flex flex-wrap items-center gap-6">
        <CalibrationDial accuracy={accuracy.accuracy} />
        <div>
          <p className="text-ink font-serif text-[clamp(2.4rem,4vw,3.4rem)] leading-none tracking-[-0.03em]">
            {formatPercent(accuracy.accuracy)}
          </p>
          <p className="text-muted mt-2 text-[11px]">
            {accuracy.onTarget} of {accuracy.tasksWithEstimate} tasks within 20% of estimate
          </p>
          <p className="tabular text-ink-soft mt-2 text-[12px]">
            {accuracy.planned} planned · {accuracy.actual} actual{" "}
            <span className={delta > 0 ? "text-warning" : "text-positive"}>
              {delta > 0 ? `+${delta} over` : delta < 0 ? `${delta} under` : "On target"}
            </span>
          </p>
        </div>
      </div>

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
