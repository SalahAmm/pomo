"use client";

import { useMemo } from "react";
import { Crown } from "lucide-react";
import { Avatar, Style } from "@dicebear/core";
import adventurerStyle from "@dicebear/styles/adventurer.json" with { type: "json" };
import { formatSecondsAsMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";

const avatarStyle = new Style(adventurerStyle as never);

const pictureCache = new Map<string, string | null>();

/** Deterministic illustrated portrait for a bot (seeded by slug, generated locally). */
export function botPictureSvg(seed: string): string | null {
  if (pictureCache.has(seed)) {
    return pictureCache.get(seed) ?? null;
  }
  let svg: string | null;
  try {
    svg = new Avatar(avatarStyle, { seed }).toString();
  } catch {
    svg = null;
  }
  pictureCache.set(seed, svg);
  return svg;
}

export function botInitials(name: string): string {
  const parts = name
    .replace(/[^A-Za-zÀ-ÿ -]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

export function BotAvatar({
  name,
  color,
  seed,
  size = "md",
}: {
  name: string;
  color: string;
  seed?: string;
  size?: "sm" | "md" | "lg";
}) {
  const picture = useMemo(() => botPictureSvg(seed ?? name), [seed, name]);
  const sizeClass =
    size === "sm"
      ? "h-7 w-7 text-[10px]"
      : size === "lg"
        ? "h-12 w-12 text-[15px]"
        : "h-9 w-9 text-[11px]";

  if (picture) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full [&>svg]:block [&>svg]:h-full [&>svg]:w-full",
          sizeClass,
        )}
        style={{ backgroundColor: color }}
        dangerouslySetInnerHTML={{ __html: picture }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "text-signal-on inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        sizeClass,
      )}
      style={{ backgroundColor: color }}
    >
      {botInitials(name)}
    </span>
  );
}

interface RowProps {
  rank: number;
  /** Positive = climbed since the previous tick (drives the arrow). */
  rankDelta?: number | null;
  /** 0–1 progress through the current focus block, when studying now. */
  blockProgress?: number | null;
  name: string;
  slug?: string;
  detail: string;
  color: string;
  seconds: number;
  maxSeconds: number;
  statusLabel: string;
  statusKind: "live" | "break" | "idle";
  isYou?: boolean;
  onSelect?: () => void;
}

export function LeaderboardRow({
  rank,
  rankDelta,
  blockProgress,
  name,
  slug,
  detail,
  color,
  seconds,
  maxSeconds,
  statusLabel,
  statusKind,
  isYou = false,
  onSelect,
}: RowProps) {
  const percent = Math.min(100, Math.max(0, (seconds / maxSeconds) * 100));
  const blockPercent =
    blockProgress !== null && blockProgress !== undefined
      ? Math.min(100, Math.max(0, blockProgress * 100))
      : null;
  const content = (
    <>
      <span className="text-muted tabular w-9 shrink-0 text-right font-serif text-[15px]">
        {rank}
        {rankDelta !== null && rankDelta !== undefined && rankDelta !== 0 ? (
          <span
            aria-hidden="true"
            className={cn(
              "ml-0.5 align-middle font-sans text-[9px]",
              rankDelta > 0 ? "text-positive" : "text-signal-strong",
            )}
          >
            {rankDelta > 0 ? "▲" : "▼"}
          </span>
        ) : null}
        {rankDelta !== null && rankDelta !== undefined && rankDelta !== 0 ? (
          <span className="sr-only">
            {rankDelta > 0 ? `up ${rankDelta}` : `down ${-rankDelta}`}
          </span>
        ) : null}
      </span>
      {isYou ? (
        <span
          aria-hidden="true"
          className="bg-signal-strong text-signal-on inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
        >
          You
        </span>
      ) : (
        <BotAvatar name={name} color={color} seed={slug ?? name} />
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span
            className={cn(
              "truncate text-[13px]",
              isYou ? "text-ink font-semibold" : "text-ink font-medium",
            )}
          >
            {name}
          </span>
          <span className="text-muted hidden truncate text-[11px] sm:inline">{detail}</span>
        </span>
        <span
          className="bg-surface-3 mt-1.5 block h-1.5 overflow-hidden rounded-full"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={maxSeconds}
          aria-valuenow={Math.round(seconds)}
          aria-label={`${name} studied ${formatSecondsAsMinutes(seconds)} today`}
        >
          <span
            className="block h-full rounded-full transition-[width] duration-700"
            style={{
              width: `${percent}%`,
              backgroundColor: isYou ? "var(--signal)" : color,
            }}
          />
        </span>
        {blockPercent !== null ? (
          <span
            aria-hidden="true"
            className="bg-surface-3 mt-1 block h-0.5 overflow-hidden rounded-full"
          >
            <span
              className="block h-full rounded-full transition-[width] duration-700"
              style={{
                width: `${blockPercent}%`,
                backgroundColor: isYou ? "var(--signal)" : color,
              }}
            />
          </span>
        ) : null}
      </span>
      <span className="hidden w-40 shrink-0 text-right text-[11px] md:block">
        <span
          className={cn(
            "inline-flex items-center gap-1.5",
            statusKind === "live" ? "text-positive" : "text-muted",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              statusKind === "live" ? "bg-positive animate-pulse-soft" : "bg-muted-2",
            )}
          />
          {statusLabel}
        </span>
      </span>
      <span className="tabular text-ink w-16 shrink-0 text-right text-[13px] font-medium">
        {formatSecondsAsMinutes(seconds)}
      </span>
    </>
  );

  // "You" row highlight: inset signal bar instead of a surface-2 wash, so
  // muted secondary text on it keeps AA contrast.
  const className = cn(
    "flex w-full items-center gap-3 px-4 py-3 text-left",
    isYou ? "bg-surface shadow-[inset_3px_0_0_0_var(--signal)]" : "hover:bg-surface-2/60",
  );

  if (onSelect) {
    // No aria-label: the row's visible content is the accessible name (axe
    // label-content-name-mismatch), and it reads coherently top to bottom.
    return (
      <button type="button" onClick={onSelect} className={cn(className, "transition-colors")}>
        {content}
      </button>
    );
  }
  return <div className={className}>{content}</div>;
}

/**
 * Medal-style rank badge for the top 3. On-brand treatment: #1 is a filled
 * signal badge, #2/#3 are neutral — the number is always rendered as text,
 * and callers add sr-only rank wording where the badge is the only cue.
 */
export function RankBadge({ rank, className }: { rank: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "tabular inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
        rank === 1 && "bg-signal-strong text-signal-on",
        rank === 2 && "bg-surface-3 text-ink",
        rank === 3 && "border-hairline bg-surface-2 text-ink-soft border",
        className,
      )}
    >
      {rank}
    </span>
  );
}

export interface PodiumItem {
  key: string;
  /** Displayed rank within the current filter/view (1-3). */
  rank: number;
  name: string;
  detail: string;
  statusLabel?: string;
  statusKind?: "live" | "break" | "idle";
  color: string;
  slug?: string;
  isYou?: boolean;
  seconds: number;
  /** Seconds behind the #1 total (0 for #1). */
  gapSeconds: number;
  onSelect?: () => void;
}

/**
 * Top-3 podium shared by the main and group boards. DOM order is 1-2-3 for
 * assistive tech; on sm+ screens the visual order is the classic 2-1-3 with
 * #1 raised in the center. On mobile #1 spans full width on top, #2/#3 sit
 * side by side below it.
 */
export function PodiumStrip({ items, maxSeconds }: { items: PodiumItem[]; maxSeconds: number }) {
  const ordered = [...items].sort((a, b) => a.rank - b.rank);
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {ordered.map((item) => {
        const percent =
          maxSeconds > 0 ? Math.min(100, Math.max(0, (item.seconds / maxSeconds) * 100)) : 0;
        const cardClass = cn(
          "border-hairline bg-surface relative flex flex-col items-center rounded-lg border px-4 py-5 text-center",
          item.rank === 1 &&
            "border-signal/40 col-span-2 shadow-sm sm:order-2 sm:col-span-1 sm:-translate-y-2",
          item.rank === 2 && "sm:order-1",
          item.rank === 3 && "sm:order-3",
          item.isYou && "shadow-[inset_3px_0_0_0_var(--signal)]",
        );
        const content = (
          <>
            <span className="sr-only">
              Rank {item.rank}
              {item.rank === 1
                ? ", the leader. "
                : `, ${formatSecondsAsMinutes(item.gapSeconds)} behind the leader. `}
            </span>
            <span className="relative inline-flex">
              {item.isYou ? (
                <span
                  aria-hidden="true"
                  className="bg-signal-strong text-signal-on inline-flex h-12 w-12 items-center justify-center rounded-full text-[13px] font-semibold"
                >
                  You
                </span>
              ) : (
                <BotAvatar
                  name={item.name}
                  color={item.color}
                  seed={item.slug ?? item.name}
                  size="lg"
                />
              )}
              <span className="ring-surface absolute -right-2 -bottom-2 rounded-full ring-2">
                <RankBadge rank={item.rank} className="h-6 w-6 text-[11px]" />
              </span>
            </span>
            {item.rank === 1 ? (
              <span className="bg-signal-soft text-signal-ink mt-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold tracking-wide uppercase">
                <Crown className="h-3 w-3" aria-hidden="true" />
                Leader
              </span>
            ) : null}
            <span
              className={cn(
                "text-ink mt-2 max-w-full truncate",
                item.rank === 1 ? "text-[15px] font-semibold" : "text-[14px] font-medium",
              )}
            >
              {item.name}
            </span>
            <span className="text-muted mt-0.5 max-w-full truncate text-[11px]">{item.detail}</span>
            {item.statusLabel ? (
              <span
                className={cn(
                  "mt-1.5 inline-flex items-center gap-1.5 text-[11px]",
                  item.statusKind === "live" ? "text-positive" : "text-muted",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    item.statusKind === "live" ? "bg-positive animate-pulse-soft" : "bg-muted-2",
                  )}
                />
                {item.statusLabel}
              </span>
            ) : null}
            <span
              className={cn(
                "tabular text-ink mt-3 font-semibold",
                item.rank === 1 ? "text-[20px]" : "text-[17px]",
              )}
            >
              {formatSecondsAsMinutes(item.seconds)}
            </span>
            {item.rank > 1 ? (
              <span className="text-muted text-[11px]">
                −{formatSecondsAsMinutes(item.gapSeconds)} behind
              </span>
            ) : null}
            <span
              aria-hidden="true"
              className="bg-surface-3 mt-3 block h-2 w-full overflow-hidden rounded-full"
            >
              <span
                className="block h-full rounded-full transition-[width] duration-700"
                style={{
                  width: `${percent}%`,
                  backgroundColor: item.isYou ? "var(--signal)" : item.color,
                }}
              />
            </span>
          </>
        );
        return item.onSelect && !item.isYou ? (
          <button
            key={item.key}
            type="button"
            onClick={item.onSelect}
            className={cn(cardClass, "hover:bg-surface-2/60 transition-colors")}
          >
            {content}
          </button>
        ) : (
          <div key={item.key} className={cardClass}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
