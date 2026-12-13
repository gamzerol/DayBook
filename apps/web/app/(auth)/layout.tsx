import type { ReactNode } from "react";

import { AuthBrandPanel } from "@/features/auth/components/auth-brand-panel";
import { AuthLogo } from "@/features/auth/components/auth-logo";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="grid min-h-dvh lg:h-dvh bg-background lg:grid-cols-2 lg:overflow-hidden">
      {/* Desktop brand panel */}
      <div className="hidden min-h-0 p-4 lg:block">
        <AuthBrandPanel />
      </div>

      {/* Authentication content */}
      <section className="flex min-h-0 flex-col px-6 py-8 sm:px-12 lg:px-16 lg:overflow-auto">
        {/* Mobile logo */}
        <AuthLogo className="text-foreground lg:hidden" />

        <div className="flex flex-1 items-center justify-center py-6">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>

        <footer className="text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} DayBook. All rights reserved.
        </footer>
      </section>
    </main>
  );
}
