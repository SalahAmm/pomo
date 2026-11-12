import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="micro-label text-signal-strong">404</p>
      <h1 className="text-ink mt-3 font-serif text-[clamp(2.4rem,5vw,3.6rem)] leading-[0.95] tracking-[-0.04em]">
        Nothing here.
      </h1>
      <p className="text-muted mt-3 max-w-md text-[13px] leading-relaxed">
        That page doesn’t exist. The work you’ve logged is still safe.
      </p>
      <div className="mt-6">
        <Button asChild variant="primary">
          <Link href="/">Back to Today</Link>
        </Button>
      </div>
    </div>
  );
}
