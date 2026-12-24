"use client";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import luxonPlugin from "@fullcalendar/luxon3";
import type {
  DateSelectArg,
  EventClickArg,
  EventDropArg,
  EventInput,
} from "@fullcalendar/core";
import { DateTime } from "luxon";
import { Plus, Users, Trash2, CalendarDays } from "lucide-react";
import { useUser } from "@/features/auth/auth-gate";
import { apiClient } from "@/lib/api/api-client";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Panel,
  Notice,
  Empty,
  Loading,
  QueryError,
  fieldClass,
  labelClass,
  useAction,
} from "./common";
import type { Calendar, EventItem, Member, Invitation } from "../types";
type EventForm = {
  id?: string;
  calendarId: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  readOnly?: boolean;
};
const colors = ["#3f5233", "#7c8f6a", "#b56b50", "#6f8da6", "#a88956"];
export function CalendarScreen() {
  const user = useUser();
  const zone = user.timezone;
  const [range, setRange] = useState<{ start: string; end: string } | null>(
    null,
  );
  const [hidden, setHidden] = useState<string[]>([]);
  const [form, setForm] = useState<EventForm | null>(null);
  const [shared, setShared] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState(colors[0]);
  const [manage, setManage] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"VIEWER" | "EDITOR">("VIEWER");
  const [calendarEdit, setCalendarEdit] = useState(false);
  const action = useAction();
  const cq = useQuery({
    queryKey: ["calendars"],
    queryFn: () => apiClient<Calendar[]>("/calendars"),
  });
  const iq = useQuery({
    queryKey: ["invitations"],
    queryFn: () => apiClient<Invitation[]>("/calendars/invitations"),
  });
  const eq = useQuery({
    queryKey: ["events", range],
    enabled: !!range,
    queryFn: () =>
      apiClient<EventItem[]>("/events?" + new URLSearchParams(range!)),
  });
  const calendars = cq.data ?? [];
  const writable = calendars.filter((c) => c.role !== "VIEWER");
  const active = calendars.find((c) => c.id === manage);
  const members = useQuery({
    queryKey: ["members", manage],
    enabled: !!manage && active?.role === "OWNER",
    queryFn: () => apiClient<Member[]>("/calendars/" + manage + "/members"),
  });
  function newEvent(range?: DateSelectArg) {
    if (!writable.length) return;
    action.reset();
    const now = DateTime.now().setZone(zone).plus({ hours: 1 }).startOf("hour");
    const allDay = range?.allDay ?? false;
    setForm({
      calendarId: writable.find((c) => c.isPersonal)?.id ?? writable[0].id,
      title: "",
      description: "",
      startsAt: range
        ? allDay
          ? range.startStr.slice(0, 10)
          : DateTime.fromISO(range.startStr)
              .setZone(zone)
              .toFormat("yyyy-MM-dd'T'HH:mm")
        : now.toFormat("yyyy-MM-dd'T'HH:mm"),
      endsAt: range
        ? allDay
          ? range.endStr.slice(0, 10)
          : DateTime.fromISO(range.endStr)
              .setZone(zone)
              .toFormat("yyyy-MM-dd'T'HH:mm")
        : now.plus({ hours: 1 }).toFormat("yyyy-MM-dd'T'HH:mm"),
      allDay,
    });
  }
  function openEvent(arg: EventClickArg) {
    const e = eq.data?.find((x) => x.id === arg.event.id);
    if (!e) return;
    action.reset();
    setForm({
      id: e.id,
      calendarId: e.calendarId,
      title: e.title,
      description: e.description ?? "",
      startsAt: e.allDay
        ? e.startsAt.slice(0, 10)
        : DateTime.fromISO(e.startsAt)
            .setZone(zone)
            .toFormat("yyyy-MM-dd'T'HH:mm"),
      endsAt: e.allDay
        ? e.endsAt.slice(0, 10)
        : DateTime.fromISO(e.endsAt)
            .setZone(zone)
            .toFormat("yyyy-MM-dd'T'HH:mm"),
      allDay: e.allDay,
      readOnly: calendars.find((c) => c.id === e.calendarId)?.role === "VIEWER",
    });
  }
  function toggleAllDay(value: boolean) {
    if (!form) return;
    const start = form.startsAt.slice(0, 10);
    setForm({
      ...form,
      allDay: value,
      startsAt: value ? start : start + "T09:00",
      endsAt: value
        ? DateTime.fromISO(start).plus({ days: 1 }).toISODate()!
        : start + "T10:00",
    });
  }
  function serialize(f: EventForm) {
    return {
      title: f.title,
      description: f.description || null,
      allDay: f.allDay,
      startsAt: f.allDay
        ? f.startsAt + "T00:00:00Z"
        : DateTime.fromISO(f.startsAt, { zone }).toUTC().toISO(),
      endsAt: f.allDay
        ? f.endsAt + "T00:00:00Z"
        : DateTime.fromISO(f.endsAt, { zone }).toUTC().toISO(),
    };
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form || form.readOnly) return;
    if (
      await action.run(() =>
        apiClient(
          form.id
            ? "/events/" + form.id
            : "/calendars/" + form.calendarId + "/events",
          { method: form.id ? "PUT" : "POST", body: serialize(form) },
        ),
      )
    )
      setForm(null);
  }
  async function move(arg: EventDropArg) {
    const item = eq.data?.find((x) => x.id === arg.event.id);
    if (!item || !arg.event.start || !arg.event.end) {
      arg.revert();
      return;
    }
    const startsAt = arg.event.allDay
      ? arg.event.startStr.slice(0, 10) + "T00:00:00Z"
      : arg.event.start.toISOString();
    const endsAt = arg.event.allDay
      ? arg.event.endStr.slice(0, 10) + "T00:00:00Z"
      : arg.event.end.toISOString();
    if (
      !(await action.run(() =>
        apiClient("/events/" + item.id, {
          method: "PUT",
          body: {
            title: item.title,
            description: item.description,
            allDay: arg.event.allDay,
            startsAt,
            endsAt,
          },
        }),
      ))
    )
      arg.revert();
  }
  const events: EventInput[] = (eq.data ?? [])
    .filter((e) => !hidden.includes(e.calendarId))
    .map((e) => {
      const cal = calendars.find((c) => c.id === e.calendarId);
      return {
        id: e.id,
        title: e.title,
        start: e.allDay ? e.startsAt.slice(0, 10) : e.startsAt,
        end: e.allDay ? e.endsAt.slice(0, 10) : e.endsAt,
        allDay: e.allDay,
        backgroundColor: cal?.color,
        borderColor: cal?.color,
        editable: cal?.role !== "VIEWER",
        durationEditable: false,
      };
    });
  async function createShared(e: FormEvent) {
    e.preventDefault();
    if (
      await action.run(() =>
        apiClient(
          calendarEdit && manage ? "/calendars/" + manage : "/calendars",
          { method: calendarEdit ? "PUT" : "POST", body: { name, color } },
        ),
      )
    ) {
      setShared(false);
      setCalendarEdit(false);
      setName("");
    }
  }
  async function invite(e: FormEvent) {
    e.preventDefault();
    if (
      await action.run(() =>
        apiClient("/calendars/" + manage + "/members", {
          method: "POST",
          body: { email, role },
        }),
      )
    )
      setEmail("");
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        description={`Your time, your way · ${zone}`}
        actions={
          <Button disabled={!writable.length} onClick={() => newEvent()}>
            <Plus /> New event
          </Button>
        }
      />
      <Notice error={action.error} />
      {cq.isError && <QueryError error={cq.error} retry={() => cq.refetch()} />}
      {eq.isError && <QueryError error={eq.error} retry={() => eq.refetch()} />}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Panel className="min-w-0">
          <div className="daybook-calendar overflow-x-auto">
            <FullCalendar
              plugins={[
                dayGridPlugin,
                timeGridPlugin,
                interactionPlugin,
                luxonPlugin,
              ]}
              timeZone={zone}
              initialView="dayGridMonth"
              headerToolbar={{
                left: "prev,next today",
                center: "title",
                right: "dayGridMonth,timeGridWeek,timeGridDay",
              }}
              height="auto"
              dayMaxEvents={3}
              nowIndicator
              selectable={writable.length > 0}
              selectMirror
              editable={false}
              datesSet={(info) =>
                setRange({ start: info.startStr, end: info.endStr })
              }
              select={newEvent}
              eventClick={openEvent}
              eventDrop={move}
              events={events}
            />
          </div>
          {eq.isFetching && (
            <p className="mt-2 text-xs text-muted-foreground" role="status">
              Loading events…
            </p>
          )}
        </Panel>
        <div className="space-y-4">
          {form && (
            <Panel
              title={
                form.readOnly
                  ? "Event details"
                  : form.id
                    ? "Edit event"
                    : "New event"
              }
            >
              <form onSubmit={save} className="space-y-3">
                <label className={labelClass}>
                  Calendar
                  <select
                    className={fieldClass}
                    disabled={!!form.id}
                    value={form.calendarId}
                    onChange={(e) =>
                      setForm({ ...form, calendarId: e.target.value })
                    }
                  >
                    {(form.id ? calendars : writable).map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  Title
                  <Input
                    required
                    disabled={form.readOnly}
                    maxLength={150}
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                  />
                </label>
                <label className={labelClass}>
                  Notes
                  <textarea
                    className={fieldClass}
                    rows={2}
                    disabled={form.readOnly}
                    maxLength={2000}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    disabled={form.readOnly}
                    checked={form.allDay}
                    onChange={(e) => toggleAllDay(e.target.checked)}
                  />
                  All-day event
                </label>
                <label className={labelClass}>
                  Start
                  <input
                    className={fieldClass}
                    required
                    disabled={form.readOnly}
                    type={form.allDay ? "date" : "datetime-local"}
                    value={form.startsAt}
                    onChange={(e) =>
                      setForm({ ...form, startsAt: e.target.value })
                    }
                  />
                </label>
                <label className={labelClass}>
                  {form.allDay ? "End (exclusive)" : "End"}
                  <input
                    className={fieldClass}
                    required
                    disabled={form.readOnly}
                    type={form.allDay ? "date" : "datetime-local"}
                    value={form.endsAt}
                    onChange={(e) =>
                      setForm({ ...form, endsAt: e.target.value })
                    }
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {!form.readOnly && (
                    <Button disabled={action.pending} className="flex-1">
                      Save
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setForm(null)}
                  >
                    Close
                  </Button>
                  {form.id && !form.readOnly && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      aria-label="Delete event"
                      disabled={action.pending}
                      onClick={async () => {
                        if (
                          window.confirm("Delete this event?") &&
                          (await action.run(() =>
                            apiClient("/events/" + form.id, {
                              method: "DELETE",
                            }),
                          ))
                        )
                          setForm(null);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              </form>
            </Panel>
          )}
          <Panel
            title="My calendars"
            actions={
              <Button
                size="icon"
                variant="ghost"
                aria-label="Create shared calendar"
                onClick={() => {
                  setShared(true);
                  setCalendarEdit(false);
                  setName("");
                }}
              >
                <Plus />
              </Button>
            }
          >
            {cq.isPending ? (
              <Loading />
            ) : (
              calendars.map((c) => (
                <div key={c.id} className="flex items-center gap-2 py-2">
                  <input
                    type="checkbox"
                    aria-label={"Show " + c.name}
                    checked={!hidden.includes(c.id)}
                    onChange={(e) =>
                      setHidden((x) =>
                        e.target.checked
                          ? x.filter((i) => i !== c.id)
                          : [...x, c.id],
                      )
                    }
                  />
                  <span
                    className="size-3 rounded-full"
                    style={{ background: c.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.isPersonal ? "Private" : c.role.toLowerCase()}
                    </p>
                  </div>
                  {c.isPersonal ? (
                    <CalendarDays className="size-4 text-muted-foreground" />
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={"Manage " + c.name}
                      onClick={() => {
                        setManage(manage === c.id ? null : c.id);
                        setShared(false);
                      }}
                    >
                      <Users />
                    </Button>
                  )}
                </div>
              ))
            )}
            <Button
              className="mt-3 w-full"
              variant="secondary"
              onClick={() => {
                setShared(true);
                setCalendarEdit(false);
                setName("");
              }}
            >
              Create shared calendar
            </Button>
            {shared && (
              <form
                className="mt-4 space-y-3 border-t pt-4"
                onSubmit={createShared}
              >
                <label className={labelClass}>
                  Name
                  <Input
                    required
                    value={name}
                    maxLength={80}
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
                      <option key={c} value={c}>
                        {["Olive", "Sage", "Terracotta", "Blue", "Sand"][i]}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex gap-2">
                  <Button disabled={action.pending}>
                    {calendarEdit ? "Save" : "Create"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShared(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </Panel>
          {active && (
            <Panel title={active.name}>
              {active.role === "OWNER" ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setShared(true);
                        setCalendarEdit(true);
                        setName(active.name);
                        setColor(active.color);
                      }}
                    >
                      Rename / color
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={action.pending}
                      onClick={async () => {
                        if (
                          window.confirm(
                            "Delete this shared calendar and all its events?",
                          ) &&
                          (await action.run(() =>
                            apiClient("/calendars/" + active.id, {
                              method: "DELETE",
                            }),
                          ))
                        )
                          setManage(null);
                      }}
                    >
                      Delete calendar
                    </Button>
                  </div>
                  <form onSubmit={invite} className="space-y-2">
                    <label className={labelClass}>
                      Invite existing member
                      <Input
                        type="email"
                        required
                        placeholder="name@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </label>
                    <label className={labelClass}>
                      Access
                      <select
                        className={fieldClass}
                        value={role}
                        onChange={(e) =>
                          setRole(e.target.value as "VIEWER" | "EDITOR")
                        }
                      >
                        <option value="VIEWER">Can view</option>
                        <option value="EDITOR">Can edit events</option>
                      </select>
                    </label>
                    <Button disabled={action.pending} className="w-full">
                      Send in-app invitation
                    </Button>
                  </form>
                  {members.isPending ? (
                    <Loading />
                  ) : members.isError ? (
                    <QueryError
                      error={members.error}
                      retry={() => members.refetch()}
                    />
                  ) : members.data?.length ? (
                    members.data.map((m) => (
                      <div className="space-y-2 border-t pt-3" key={m.userId}>
                        <p className="truncate text-sm font-medium">
                          {m.user.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {m.status === "INVITED"
                            ? "Invite pending"
                            : "Accepted"}
                        </p>
                        <div className="flex gap-1">
                          <select
                            className={fieldClass}
                            aria-label={"Role for " + m.user.email}
                            disabled={action.pending}
                            value={m.role}
                            onChange={(e) =>
                              action.run(() =>
                                apiClient(
                                  `/calendars/${active.id}/members/${m.userId}`,
                                  {
                                    method: "PATCH",
                                    body: { role: e.target.value },
                                  },
                                ),
                              )
                            }
                          >
                            <option value="VIEWER">Viewer</option>
                            <option value="EDITOR">Editor</option>
                          </select>
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={action.pending}
                            aria-label={"Remove " + m.user.email}
                            onClick={() =>
                              action.run(() =>
                                apiClient(
                                  `/calendars/${active.id}/members/${m.userId}`,
                                  { method: "DELETE" },
                                ),
                              )
                            }
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No members yet.
                    </p>
                  )}
                </div>
              ) : (
                <Button
                  variant="outline"
                  disabled={action.pending}
                  onClick={async () => {
                    if (
                      await action.run(() =>
                        apiClient(
                          `/calendars/${active.id}/members/${user.id}`,
                          { method: "DELETE" },
                        ),
                      )
                    )
                      setManage(null);
                  }}
                >
                  Leave calendar
                </Button>
              )}
            </Panel>
          )}
          <Panel title="Invitations">
            {iq.isPending ? (
              <Loading />
            ) : iq.isError ? (
              <QueryError error={iq.error} retry={() => iq.refetch()} />
            ) : iq.data.length === 0 ? (
              <Empty>No pending invitations.</Empty>
            ) : (
              iq.data.map((i) => (
                <div
                  key={i.calendarId}
                  className="space-y-2 border-b py-3 last:border-0"
                >
                  <p className="text-sm font-medium">{i.calendar.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {i.calendar.owner.firstName} {i.calendar.owner.lastName} ·{" "}
                    {i.role.toLowerCase()}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      disabled={action.pending}
                      size="sm"
                      onClick={() =>
                        action.run(() =>
                          apiClient("/calendars/" + i.calendarId + "/accept", {
                            method: "POST",
                          }),
                        )
                      }
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={action.pending}
                      onClick={() =>
                        action.run(() =>
                          apiClient(
                            `/calendars/${i.calendarId}/members/${user.id}`,
                            { method: "DELETE" },
                          ),
                        )
                      }
                    >
                      Decline
                    </Button>
                  </div>
                </div>
              ))
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
