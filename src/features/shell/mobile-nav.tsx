"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CheckSquare, Settings, Sun, Timer, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Today", icon: Sun },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/focus", label: "Focus", icon: Timer },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function MobileNav({ leaderboardEnabled = true }: { leaderboardEnabled?: boolean }) {
  const pathname = usePathname();
  const items = leaderboardEnabled ? ITEMS : ITEMS.filter((item) => item.href !== "/leaderboard");

  return (
    <nav
      className="border-hairline bg-ground/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      aria-label="Primary"
    >
      <div className={`grid ${items.length === 7 ? "grid-cols-7" : "grid-cols-6"}`}>
        {items.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "after:bg-signal relative flex min-w-0 flex-col items-center gap-1 px-0.5 py-2 text-[10px] font-medium transition-colors after:absolute after:inset-x-4 after:top-0 after:h-px after:origin-center after:scale-x-0 after:transition-transform after:duration-200 after:content-['']",
                active ? "text-signal-strong after:scale-x-100" : "text-muted",
              )}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
