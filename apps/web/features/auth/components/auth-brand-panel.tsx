import { CalendarDays, ListTodo, Sprout } from "lucide-react";

import { AuthLogo } from "./auth-logo";

const features = [
  {
    icon: CalendarDays,
    title: "Plan with clarity",
    description: "Keep your schedule organized in one place.",
  },
  {
    icon: ListTodo,
    title: "Focus on what matters",
    description: "Turn your priorities into meaningful actions.",
  },
  {
    icon: Sprout,
    title: "Grow at your own pace",
    description: "Build routines that fit your everyday life.",
  },
];

export function AuthBrandPanel() {
  return (
    <aside className="relative flex h-full min-h-0 flex-col justify-between overflow-y-auto overflow-x-hidden rounded-3xl bg-[#3F5233] p-8 text-[#FAF7F2] xl:p-10">
      {/* Decorative background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-10 size-[420px] rounded-full border border-white/10"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-28 top-24 size-[340px] rounded-full border border-white/10"
      />

      <div className="relative z-10">
        <AuthLogo />
      </div>

      <div className="relative z-10 my-6 max-w-lg">
        <p className="mb-5 text-xs font-medium uppercase tracking-[0.2em] text-[#C9D3B8]">
          A little better every day
        </p>

        <h2 className="font-serif text-4xl leading-tight tracking-tight xl:text-5xl">
          Make time for
          <br />
          what matters.
        </h2>

        <p className="mt-4 max-w-sm text-base leading-relaxed text-[#E3E8D6]">
          Plan your days, build better habits, and find balance in everyday
          life.
        </p>

        <div className="mt-8 space-y-4">
          {features.map((feature) => (
            <div key={feature.title} className="flex items-start gap-4">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <feature.icon
                  className="size-5 text-[#E3E8D6]"
                  aria-hidden="true"
                />
              </div>

              <div>
                <h3 className="text-sm font-medium">{feature.title}</h3>

                <p className="mt-1 text-sm leading-relaxed text-[#C9D3B8]">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <footer className="relative z-10 shrink-0 text-xs text-[#C9D3B8]">
        A space for your everyday life.
      </footer>
    </aside>
  );
}
