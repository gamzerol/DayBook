"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiClient } from "@/lib/api/api-client";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  Loading,
  Panel,
  QueryError,
  Stat,
  Empty,
  statusLabels,
} from "./common";
import type { Insights } from "../types";
const tooltipStyle = {
  background: "var(--card)",
  borderColor: "var(--border)",
  borderRadius: 10,
  color: "var(--foreground)",
};
export function InsightsScreen() {
  const [days, setDays] = useState(7);
  const q = useQuery({
    queryKey: ["insights", days],
    queryFn: () => apiClient<Insights>("/insights?days=" + days),
  });
  const stats = q.data;
  const series =
    stats?.series.map((d) => ({
      ...d,
      label: d.date.slice(5),
      plannedHours: Math.round((d.plannedMinutes / 60) * 100) / 100,
      habitRate: d.scheduled
        ? Math.round((d.completed / d.scheduled) * 100)
        : null,
    })) ?? [];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Productivity insights"
        description="Understand how you spend your planned time."
        actions={
          <div className="flex rounded-lg border bg-card p-1">
            {[7, 30].map((n) => (
              <Button
                key={n}
                size="sm"
                variant={days === n ? "default" : "ghost"}
                onClick={() => setDays(n)}
              >
                {n} days
              </Button>
            ))}
          </div>
        }
      />
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <QueryError error={q.error} retry={() => q.refetch()} />
      ) : (
        stats && (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              <Stat
                label="Tasks completed"
                value={stats.totals.tasks}
                note={`Last ${days} calendar days`}
              />
              <Stat
                label="Planned hours"
                value={(stats.totals.plannedMinutes / 60).toFixed(1) + " h"}
                note="Own calendars, timed events only"
              />
              <Stat
                label="Routine adherence"
                value={
                  stats.totals.habitRate === null
                    ? "—"
                    : stats.totals.habitRate + "%"
                }
                note={`${stats.totals.completed} / ${stats.totals.scheduled} scheduled check-ins`}
              />
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <Panel title="Completed tasks">
                <div className="h-64 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={series} margin={{ left: -20, right: 8 }}>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        minTickGap={16}
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar
                        dataKey="tasks"
                        name="Tasks completed"
                        fill="var(--chart-1)"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
              <Panel title="Planned calendar hours">
                <div className="h-64 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={series} margin={{ left: -15, right: 8 }}>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        minTickGap={16}
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar
                        dataKey="plannedHours"
                        name="Planned hours"
                        fill="var(--chart-4)"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-xs text-muted-foreground">
                  Scheduled duration, not measured focus time. Overlapping
                  events are summed.
                </p>
              </Panel>
              <Panel title="Habit check-ins">
                <div className="h-64 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={series} margin={{ left: -20, right: 8 }}>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        minTickGap={16}
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="scheduled"
                        name="Scheduled"
                        stroke="var(--chart-5)"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="completed"
                        name="Completed"
                        stroke="var(--chart-1)"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
              <Panel title="Current task breakdown">
                {stats.taskStatus.length === 0 ? (
                  <Empty>No tasks yet.</Empty>
                ) : (
                  stats.taskStatus.map((s) => {
                    const total = stats.taskStatus.reduce(
                      (n, x) => n + x.count,
                      0,
                    );
                    return (
                      <div key={s.status} className="mb-5">
                        <div className="mb-1 flex justify-between text-sm">
                          <span>{statusLabels[s.status]}</span>
                          <span>{s.count}</span>
                        </div>
                        <progress
                          className="h-2 w-full rounded-full accent-primary"
                          max={total}
                          value={s.count}
                        />
                      </div>
                    );
                  })
                )}
              </Panel>
            </div>
            <p className="text-xs text-muted-foreground">
              Range: {stats.start} – {stats.end}, in your profile time zone.
              Today is included and may be incomplete.
            </p>
          </>
        )
      )}
    </div>
  );
}
