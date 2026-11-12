"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="micro-label text-signal-strong">Something broke</p>
      <h1 className="text-ink mt-3 font-serif text-[clamp(2.4rem,5vw,3.6rem)] leading-[0.95] tracking-[-0.04em]">
        That wasn’t meant to happen.
      </h1>
      <p className="text-muted mt-3 max-w-md text-[13px] leading-relaxed">
        The page hit an unexpected error. Your local data is untouched. Try again, or head back to
        Today.
      </p>
      <div className="mt-6 flex items-center gap-2">
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">Back to Today</Link>
        </Button>
      </div>
    </div>
  );
}
