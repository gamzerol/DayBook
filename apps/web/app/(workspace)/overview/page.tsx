import { PageHeader } from "@/components/shared/page-header";

export default function OverviewPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Overview" description="Your day at a glance." />

      <section className="rounded-xl bg-primary p-6 text-hero-foreground md:p-8">
        <p className="mb-3 text-xs font-medium uppercase tracking-widest">
          Your daily space
        </p>

        <h2 className="font-display text-3xl font-semibold">
          Good morning, Gamze.
        </h2>

        <p className="mt-2 text-sm opacity-90">
          Plan intentionally. Live mindfully.
        </p>
      </section>
    </div>
  );
}
