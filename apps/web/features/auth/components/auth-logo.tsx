import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

interface AuthLogoProps {
  className?: string;
}

export function AuthLogo({ className }: AuthLogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="flex size-10 items-center justify-center rounded-xl bg-[#E3E8D6] text-[#3F5233]">
        <CalendarDays className="size-5" aria-hidden="true" />
      </div>

      <span className="text-xl font-semibold tracking-tight">DayBook</span>
    </div>
  );
}
