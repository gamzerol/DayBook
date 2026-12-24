"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DateTime } from "luxon";
import {
  CalendarDays,
  Check,
  ArrowUpRight,
  Plus,
  Sparkles,
} from "lucide-react";
import { useUser } from "@/features/auth/auth-gate";
import { apiClient } from "@/lib/api/api-client";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  Empty,
  Loading,
  Notice,
  Panel,
  PriorityBadge,
  QueryError,
  Stat,
  useAction,
} from "./common";
import type { Overview } from "../types";

export function OverviewScreen() {
  const user = useUser();
  const now = DateTime.now().setZone(user.timezone);
  const q = useQuery({
    queryKey: ["overview"],
    queryFn: () => apiClient<Overview>("/overview"),
  });
  const action = useAction();
  const greeting =
    now.hour < 12
      ? "Good morning"
      : now.hour < 18
        ? "Good afternoon"
        : "Good evening";
  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={now.toFormat("EEEE, MMMM d, yyyy")}
        actions={
          <Button asChild>
            <Link href="/tasks">
              <Plus /> Add task
            </Link>
          </Button>
        }
      />
      <section className="relative overflow-hidden rounded-2xl bg-primary px-7 py-8 text-hero-foreground md:p-10">
        <div className="relative z-10 max-w-[570px] space-y-3">
          <h2 className="font-display text-3xl font-semibold md:text-4xl">
            {greeting}, {user.firstName}.
          </h2>
          <p className="text-sm leading-relaxed opacity-90">
            {q.data
              ? q.data.openTasks
                ? `You have ${q.data.openTasks} open tasks. Make room for one important thing today.`
                : "A fresh start. Plan what matters to you."
              : "Plan intentionally. Live mindfully."}
          </p>
          <Button asChild variant="secondary">
            <Link href="/ai-planner">
              <Sparkles /> Plan my day
            </Link>
          </Button>
        </div>
        <CalendarDays
          aria-hidden="true"
          className="absolute -right-5 -bottom-10 size-48 rotate-12 opacity-10 md:right-6 md:size-60"
        />
      </section>
      <Notice error={action.error} />
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <QueryError error={q.error} retry={() => q.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            <Stat label="Open tasks" value={q.data.openTasks} />
            <Stat
              label="Completed tasks"
              value={q.data.completedTasks}
              note="All currently completed"
            />
            <Stat
              label="Today's habits"
              value={`${q.data.habits.completed}/${q.data.habits.scheduled}`}
              note="Scheduled today"
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel
              title="Today's focus"
              actions={
                <Button asChild variant="ghost" size="sm">
                  <Link href="/tasks">
                    All tasks <ArrowUpRight />
                  </Link>
                </Button>
              }
            >
              {q.data.tasks.length === 0 ? (
                <Empty>
                  You&apos;re all caught up. Add a task when you&apos;re ready.
                </Empty>
              ) : (
                q.data.tasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-3 border-b py-3 last:border-0"
                  >
                    <Button
                      variant="outline"
                      size="icon"
                      disabled={action.pending}
                      aria-label={"Complete " + t.title}
                      onClick={() =>
                        action.run(() =>
                          apiClient("/tasks/" + t.id + "/status", {
                            method: "PATCH",
                            body: { status: "DONE" },
                          }),
                        )
                      }
                    >
                      <Check className="size-4" />
                    </Button>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{t.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.dueDate
                          ? "Due " + t.dueDate.slice(0, 10)
                          : "No due date"}
                      </p>
                    </div>
                    <PriorityBadge priority={t.priority} />
                  </div>
                ))
              )}
            </Panel>
            <Panel
              title="Upcoming events"
              actions={
                <Button asChild variant="ghost" size="sm">
                  <Link href="/calendar">
                    Calendar <ArrowUpRight />
                  </Link>
                </Button>
              }
            >
              {q.data.events.length === 0 ? (
                <Empty>No upcoming events in the next seven days.</Empty>
              ) : (
                q.data.events.map((e) => (
                  <div
                    key={e.id}
                    className="flex gap-3 border-b py-3 last:border-0"
                  >
                    <div
                      className="w-1 shrink-0 rounded-full"
                      style={{ background: e.calendar.color }}
                    />
                    <div>
                      <p className="font-medium">{e.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {e.allDay
                          ? e.startsAt.slice(0, 10) + " · All day"
                          : DateTime.fromISO(e.startsAt)
                              .setZone(user.timezone)
                              .toFormat("EEE, MMM d · HH:mm")}{" "}
                        · {e.calendar.name}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </Panel>
            <Panel
              title="Your daily routine"
              className="lg:col-span-2"
              actions={
                <Button asChild variant="ghost">
                  <Link href="/habits">
                    Track habits <ArrowUpRight />
                  </Link>
                </Button>
              }
            >
              {q.data.habits.scheduled === 0 ? (
                <Empty>No routines scheduled for today.</Empty>
              ) : (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>
                      {q.data.habits.completed} of {q.data.habits.scheduled}{" "}
                      complete
                    </span>
                    <span>
                      {Math.round(
                        (q.data.habits.completed / q.data.habits.scheduled) *
                          100,
                      )}
                      %
                    </span>
                  </div>
                  <progress
                    className="h-2 w-full overflow-hidden rounded-full accent-primary"
                    max={q.data.habits.scheduled}
                    value={q.data.habits.completed}
                  />
                </div>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
