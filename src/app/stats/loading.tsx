export default function StatsLoading() {
  return (
    <div aria-busy="true" className="pb-4">
      <span className="sr-only" role="status">
        Loading stats
      </span>
      <div className="animate-pulse-soft bg-surface-2 h-3 w-16 rounded-xs" aria-hidden="true" />
      <div
        className="animate-pulse-soft bg-surface-2 mt-3 h-14 w-64 max-w-full rounded-md"
        aria-hidden="true"
      />
      <div className="border-hairline bg-surface mt-6 rounded-xl border p-5" aria-hidden="true">
        <div className="animate-pulse-soft bg-surface-2 h-3 w-32 rounded-xs" />
        <div className="animate-pulse-soft bg-surface-3 mt-4 h-[130px] w-full rounded-md" />
      </div>
      <div className="border-hairline bg-surface mt-5 rounded-lg border p-5" aria-hidden="true">
        <div className="animate-pulse-soft bg-surface-2 h-16 w-full rounded-md" />
      </div>
    </div>
  );
}
