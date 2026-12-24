"use client";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { DateTime } from "luxon";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  Pencil,
  Archive,
} from "lucide-react";
import { useUser } from "@/features/auth/auth-gate";
import { apiClient } from "@/lib/api/api-client";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Panel,
  Empty,
  Loading,
  Notice,
  QueryError,
  labelClass,
  fieldClass,
  useAction,
  Stat,
} from "./common";
import type { Habit } from "../types";
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const colors = ["#7c8f6a", "#3f5233", "#b56b50", "#6f8da6", "#a88956"];
export function HabitsScreen() {
  const user = useUser();
  const today = DateTime.now().setZone(user.timezone).startOf("day");
  const [offset, setOffset] = useState(0);
  const start = today.startOf("week").plus({ weeks: offset });
  const days = Array.from({ length: 7 }, (_, i) => start.plus({ days: i }));
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(colors[0]);
  const [schedule, setSchedule] = useState([0, 1, 2, 3, 4, 5, 6]);
  const action = useAction();
  const query = useQuery({
    queryKey: ["habits", start.toISODate(), days[6].toISODate()],
    queryFn: () =>
      apiClient<Habit[]>(
        `/habits?start=${start.toISODate()}&end=${days[6].toISODate()}`,
      ),
  });
  const habits = query.data ?? [];
  const eligible = habits.filter(
    (h) =>
      h.startDate <= today.toISODate()! &&
      h.weekdays.includes(today.weekday % 7),
  );
  const complete = eligible.filter((h) =>
    h.logs.includes(today.toISODate()!),
  ).length;
  function edit(h?: Habit) {
    action.reset();
    setEditing(h?.id ?? null);
    setName(h?.name ?? "");
    setColor(h?.color ?? colors[0]);
    setSchedule(h?.weekdays ?? [0, 1, 2, 3, 4, 5, 6]);
    setShow(true);
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    const body = editing
      ? { name, color }
      : { name, color, weekdays: schedule };
    if (
      await action.run(() =>
        apiClient(editing ? "/habits/" + editing : "/habits", {
          method: editing ? "PUT" : "POST",
          body,
        }),
      )
    )
      setShow(false);
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Habits & routines"
        description="Small actions, meaningful progress."
        actions={
          <Button onClick={() => edit()}>
            <Plus /> New habit
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat
          label="Active habits"
          value={query.isPending ? "—" : habits.length}
        />
        <Stat
          label={
            offset === 0
              ? "Today completed"
              : "Today completed (current week only)"
          }
          value={
            offset === 0 && !query.isPending
              ? `${complete}/${eligible.length}`
              : "—"
          }
        />
        <Stat
          label="Longest current streak"
          value={
            query.isPending ? "—" : Math.max(0, ...habits.map((h) => h.streak))
          }
          note="Scheduled days"
        />
      </div>
      <Notice error={action.error} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Panel
          title="Weekly tracker"
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous week"
                onClick={() => setOffset((o) => o - 1)}
              >
                <ChevronLeft />
              </Button>
              <span className="text-xs font-medium">
                {start.toFormat("MMM d")} – {days[6].toFormat("MMM d")}
              </span>
              <Button
                variant="outline"
                size="icon"
                disabled={offset >= 0}
                aria-label="Next week"
                onClick={() => setOffset((o) => o + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          }
        >
          {query.isPending ? (
            <Loading />
          ) : query.isError ? (
            <QueryError error={query.error} retry={() => query.refetch()} />
          ) : habits.length === 0 ? (
            <Empty>No habits yet. Start with something achievable.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[530px] border-collapse text-sm">
                <thead>
                  <tr className="border-b">
                    <th
                      scope="col"
                      className="pb-3 text-left font-medium text-muted-foreground"
                    >
                      Habit
                    </th>
                    {days.map((day) => (
                      <th
                        key={day.toISODate()}
                        scope="col"
                        className="px-1 pb-3 text-center text-xs font-medium text-muted-foreground"
                      >
                        {day.toFormat("ccc")}
                        <br />
                        {day.day}
                      </th>
                    ))}
                    <th scope="col" className="pb-3 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {habits.map((h) => (
                    <tr className="border-b last:border-0" key={h.id}>
                      <th
                        scope="row"
                        className="min-w-[125px] py-4 pr-3 text-left font-medium"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ background: h.color }}
                          />
                          {h.name}
                        </div>
                        <span className="mt-1 flex items-center gap-1 text-xs font-normal text-muted-foreground">
                          <Flame className="size-3 text-terracotta" />
                          {h.streak} day streak
                        </span>
                      </th>
                      {days.map((day) => {
                        const key = day.toISODate()!;
                        const done = h.logs.includes(key);
                        const available =
                          key >= h.startDate &&
                          day <= today &&
                          h.weekdays.includes(day.weekday % 7);
                        return (
                          <td key={key} className="px-1 text-center">
                            <button
                              type="button"
                              disabled={!available || action.pending}
                              aria-label={
                                h.name +
                                " " +
                                key +
                                (done ? " completed" : " not completed")
                              }
                              aria-pressed={done}
                              className={`mx-auto flex size-8 items-center justify-center rounded-md border ${done ? "border-transparent bg-primary text-primary-foreground" : available ? "bg-background hover:bg-secondary" : "border-transparent bg-muted/50 text-muted-foreground"} disabled:opacity-60`}
                              onClick={() =>
                                action.run(() =>
                                  apiClient("/habits/" + h.id + "/logs", {
                                    method: "PUT",
                                    body: { date: key, completed: !done },
                                  }),
                                )
                              }
                            >
                              {done ? (
                                <Check className="size-4" />
                              ) : available ? (
                                ""
                              ) : (
                                "–"
                              )}
                            </button>
                          </td>
                        );
                      })}
                      <td>
                        <div className="flex justify-end">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={"Edit " + h.name}
                            onClick={() => edit(h)}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={"Archive " + h.name}
                            disabled={action.pending}
                            onClick={() => {
                              if (
                                window.confirm(
                                  "Archive this habit? Past logs will remain in Insights.",
                                )
                              )
                                void action.run(() =>
                                  apiClient("/habits/" + h.id, {
                                    method: "DELETE",
                                  }),
                                );
                            }}
                          >
                            <Archive />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel
          title={
            show ? (editing ? "Edit habit" : "New habit") : "Build a routine"
          }
          className="self-start"
        >
          {show ? (
            <form className="space-y-4" onSubmit={save}>
              <label className={labelClass}>
                Habit name
                <Input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className={labelClass}>
                Color
                <select
                  className={fieldClass}
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                >
                  {colors.map((c, i) => (
                    <option value={c} key={c}>
                      {["Sage", "Olive", "Terracotta", "Blue", "Sand"][i]}
                    </option>
                  ))}
                </select>
              </label>
              {!editing ? (
                <fieldset>
                  <legend className="mb-2 text-sm font-medium">
                    Scheduled days
                  </legend>
                  <div className="flex flex-wrap gap-1.5">
                    {weekdays.map((w, i) => (
                      <label
                        key={w}
                        className="flex cursor-pointer items-center gap-1 rounded border bg-background px-2 py-1 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={schedule.includes(i)}
                          onChange={(e) =>
                            setSchedule((s) =>
                              e.target.checked
                                ? [...s, i]
                                : s.filter((x) => x !== i),
                            )
                          }
                        />
                        {w}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : (
                <p className="text-xs text-muted-foreground">
                  To change the schedule, archive this routine and create a new
                  one. Past reporting stays accurate.
                </p>
              )}
              <div className="flex gap-2">
                <Button
                  disabled={action.pending || !schedule.length}
                  className="flex-1"
                >
                  Save habit
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShow(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Choose the days you want to show up, then check them off as you
                go.
              </p>
              <Button variant="secondary" onClick={() => edit()}>
                <Plus /> Add habit
              </Button>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
