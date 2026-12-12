import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GroupsIndexShell } from "@/features/leaderboard/groups-index-shell";
import { getGroupsData } from "@/features/leaderboard/service";

export const metadata: Metadata = {
  title: "Groups",
};

export default async function GroupsPage() {
  const data = await getGroupsData();

  if (!data.enabled) {
    return (
      <div className="pb-4">
        <p className="micro-label text-signal-strong">Groups</p>
        <h1 className="text-ink mt-2.5 font-serif text-[32px] leading-none">Groups are off.</h1>
        <p className="text-muted mt-3 max-w-sm text-[13px] leading-relaxed">
          Groups live inside the leaderboard. Turn it on in Settings to see your tier ladder and
          friends.
        </p>
        <Button asChild variant="secondary" size="sm" className="mt-4">
          <Link href="/settings">Open settings</Link>
        </Button>
      </div>
    );
  }

  return <GroupsIndexShell data={data} />;
}
