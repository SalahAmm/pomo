import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { GroupShell } from "@/features/leaderboard/group-shell";
import { getGroupData } from "@/features/leaderboard/service";

export const metadata: Metadata = {
  title: "Squad",
};

export default async function GroupPage(props: PageProps<"/leaderboard/groups/[slug]">) {
  const params = await props.params;
  const data = await getGroupData(params.slug);

  if ("notFound" in data) {
    notFound();
  }
  if (data.enabled === false) {
    return (
      <div className="pb-4">
        <h1 className="text-ink font-serif text-[32px] leading-none">Squad off.</h1>
        <p className="text-muted mt-3 max-w-sm text-[13px] leading-relaxed">
          The leaderboard is turned off in Settings, so squads are resting too.
        </p>
        <Button asChild variant="secondary" size="sm" className="mt-4">
          <Link href="/settings">Open settings</Link>
        </Button>
      </div>
    );
  }

  return <GroupShell data={data} />;
}
