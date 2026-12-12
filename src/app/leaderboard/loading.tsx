export default function LeaderboardLoading() {
  return (
    <div aria-busy="true" className="pb-4">
      <div className="bg-surface-2 h-4 w-32 animate-pulse rounded" />
      <div className="bg-surface-2 mt-3 h-12 w-64 max-w-full animate-pulse rounded" />
      <div className="border-hairline bg-surface mt-6 space-y-3 rounded-lg border px-4 py-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-surface-2 h-9 animate-pulse rounded" />
        ))}
      </div>
      <span className="sr-only">Loading leaderboard</span>
    </div>
  );
}
