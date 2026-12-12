"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/dates";
import { formatSecondsAsMinutes } from "@/lib/format";
import { joinGroupAction } from "./actions";
import { ChatPanel } from "./chat-panel";
import { BotAvatar } from "./leaderboard-row";
import type { GroupsData } from "./types";

export function GroupsIndexShell({ data }: { data: GroupsData }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selectedFriendSlug, setSelectedFriendSlug] = useState<string | null>(
    data.friends[0]?.bot.slug ?? null,
  );

  const lifetime = Math.floor(data.yourLifetimeHours);
  const yourSquad = data.squads.find((s) => s.slug === data.yourGroupSlug);
  const nextProgress = data.nextTier
    ? Math.min(100, Math.round((data.yourLifetimeHours / data.nextTier.requiredHours) * 100))
    : 100;

  function join(slug: string, name: string) {
    startTransition(async () => {
      const result = await joinGroupAction(slug);
      if (result.ok) {
        toast.success(`You joined ${name}`);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const selectedFriend = data.friends.find((f) => f.bot.slug === selectedFriendSlug) ?? null;

  return (
    <div className="pb-4">
      <header>
        <p className="micro-label text-signal-strong flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          Groups · lifetime tiers
        </p>
        <h1 className="text-ink mt-2.5 font-serif text-[clamp(2.6rem,6vw,4rem)] leading-[0.92] tracking-[-0.04em]">
          Your people, your tier.
        </h1>
        <p className="text-muted mt-3 max-w-xl text-[13px] leading-relaxed">
          Six groups ranked by lifetime focus hours. You belong to the highest tier you’ve unlocked
          — currently <span className="text-ink font-medium">{yourSquad?.name ?? "Bronze"}</span> at{" "}
          {lifetime}h total.
        </p>
        {data.nextTier ? (
          <div className="mt-4 max-w-md">
            <div className="flex items-baseline justify-between text-[11px]">
              <span className="text-muted">
                Next: {data.nextTier.name} ({data.nextTier.requiredHours}h)
              </span>
              <span className="tabular text-ink font-medium">{data.nextTier.hoursToGo}h to go</span>
            </div>
            <div
              className="bg-surface-3 mt-1.5 h-1.5 overflow-hidden rounded-full"
              role="progressbar"
              aria-label={`Progress to ${data.nextTier.name}: ${lifetime} of ${data.nextTier.requiredHours} lifetime hours`}
              aria-valuemin={0}
              aria-valuemax={data.nextTier.requiredHours}
              aria-valuenow={Math.min(lifetime, data.nextTier.requiredHours)}
            >
              <div
                className="bg-signal h-full rounded-full transition-[width] duration-700"
                style={{ width: `${nextProgress}%` }}
              />
            </div>
          </div>
        ) : (
          <p className="text-muted mt-4 text-[12px]">Top tier reached — Legend Club is yours.</p>
        )}
      </header>

      <section aria-label="All groups" className="mt-8">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.squads.map((squad) => {
            const members = data.entries.filter((e) => e.bot.squadSlug === squad.slug);
            const unlocked = data.yourLifetimeHours >= squad.requiredHours;
            const isYours = squad.slug === data.yourGroupSlug;
            const hoursToGo = Math.ceil(squad.requiredHours - data.yourLifetimeHours);
            return (
              <article
                key={squad.slug}
                className={`border-hairline bg-surface rounded-lg border px-4 py-3 ${isYours ? "shadow-[inset_3px_0_0_0_var(--signal)]" : ""}`}
              >
                <div className="flex items-center gap-2">
                  <h2 className="text-ink font-serif text-[19px] leading-none">{squad.name}</h2>
                  {isYours ? (
                    <span className="bg-signal-soft text-signal-ink rounded-full px-2 py-0.5 text-[9px] font-semibold tracking-wide uppercase">
                      Your group
                    </span>
                  ) : null}
                  {!unlocked ? (
                    <span className="text-muted inline-flex items-center gap-1 text-[10px]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Locked
                    </span>
                  ) : null}
                </div>
                <p className="text-muted mt-1 text-[11px]">{squad.motto}</p>
                <p className="text-ink-soft tabular mt-1.5 text-[11px]">
                  Requires {squad.requiredHours}h lifetime focus
                  {!unlocked ? ` · ${hoursToGo}h to go` : ""}
                </p>
                <ul className="mt-3 space-y-1.5">
                  {members.map((entry) => (
                    <li key={entry.bot.slug} className="flex items-center gap-2.5 text-[12px]">
                      <BotAvatar
                        name={entry.bot.name}
                        color={entry.bot.color}
                        seed={entry.bot.slug}
                        size="sm"
                      />
                      <span className="text-ink min-w-0 flex-1 truncate font-medium">
                        {entry.bot.name}
                      </span>
                      <span className="text-muted tabular">{entry.bot.lifetimeHours}h</span>
                      <span className="tabular text-muted">
                        {formatSecondsAsMinutes(entry.profile.avg7Seconds)}/day
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex items-center gap-2">
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/leaderboard/groups/${squad.slug}`}>
                      Open group
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                  {unlocked && !isYours ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => join(squad.slug, squad.name)}
                      disabled={pending}
                    >
                      Join
                    </Button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-label="Friends" className="mt-10">
        <h2 className="micro-label text-signal-strong">Friends</h2>
        <p className="text-muted mt-1.5 max-w-xl text-[12px] leading-relaxed">
          Add any bot from its profile. Friends get a private DM thread — and they remember you.
        </p>
        {data.friends.length === 0 ? (
          <p className="border-hairline bg-surface text-muted mt-3 rounded-lg border border-dashed px-4 py-6 text-center text-[12px]">
            No friends yet. Open any rival’s profile from the leaderboard and tap “Add friend”.
          </p>
        ) : (
          <div className="mt-3 grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
            <ul className="space-y-1.5" aria-label="Friends list">
              {data.friends.map((friend) => (
                <li key={friend.bot.slug}>
                  <button
                    type="button"
                    onClick={() => setSelectedFriendSlug(friend.bot.slug)}
                    aria-pressed={selectedFriendSlug === friend.bot.slug}
                    className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      selectedFriendSlug === friend.bot.slug
                        ? "border-hairline-strong bg-surface-2"
                        : "border-hairline bg-surface hover:border-hairline-strong"
                    }`}
                  >
                    <BotAvatar
                      name={friend.bot.name}
                      color={friend.bot.color}
                      seed={friend.bot.slug}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="text-ink block truncate text-[13px] font-medium">
                        {friend.bot.name}
                      </span>
                      <span className="text-muted block truncate text-[11px]">
                        {friend.lastMessageBody ?? friend.bot.subject}
                      </span>
                    </span>
                    {friend.lastMessageAt ? (
                      <span className="text-muted-2 shrink-0 text-[10px]">
                        {formatTime(new Date(friend.lastMessageAt), data.timeZone)}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
            {selectedFriend ? (
              <ChatPanel
                key={selectedFriend.bot.slug}
                scope="dm"
                dmBotSlug={selectedFriend.bot.slug}
                title={selectedFriend.bot.name}
                subtitle="Direct messages — just the two of you. They remember everything."
                initialMessages={data.dmInitialBySlug[selectedFriend.bot.slug] ?? []}
                timeZone={data.timeZone}
              />
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
