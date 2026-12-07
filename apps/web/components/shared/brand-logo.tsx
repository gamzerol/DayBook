import Link from "next/link";
import { BookOpen } from "lucide-react";

export function BrandLogo() {
  return (
    <Link
      href="/overview"
      aria-label="DayBook home"
      className="flex items-center gap-3"
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <BookOpen className="size-5" />
      </div>

      <span className="font-display text-xl font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
        DayBook
      </span>
    </Link>
  );
}
