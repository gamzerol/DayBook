"use client";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Plus, Pencil, Trash2 } from "lucide-react";
import { apiClient } from "@/lib/api/api-client";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Empty,
  fieldClass,
  labelClass,
  Loading,
  Notice,
  Panel,
  PriorityBadge,
  priorityLabels,
  QueryError,
  statusLabels,
  useAction,
} from "./common";
import type { Task, TaskPage, Priority, TaskStatus } from "../types";

type Form = {
  title: string;
  description: string;
  priority: Priority;
  status: TaskStatus;
  dueDate: string;
};
const blank: Form = {
  title: "",
  description: "",
  priority: "MEDIUM",
  status: "TODO",
  dueDate: "",
};
export function TasksScreen() {
  const [status, setStatus] = useState<"" | TaskStatus>("");
  const [priority, setPriority] = useState<"" | Priority>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [showForm, setShowForm] = useState(false);
  const action = useAction();
  const query = useQuery({
    queryKey: ["tasks", status, priority, search, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page) });
      if (status) params.set("status", status);
      if (priority) params.set("priority", priority);
      if (search) params.set("search", search);
      return apiClient<TaskPage>("/tasks?" + params);
    },
  });
  function start(task?: Task) {
    action.reset();
    setEditing(task?.id ?? null);
    setForm(
      task
        ? {
            title: task.title,
            description: task.description ?? "",
            priority: task.priority,
            status: task.status,
            dueDate: task.dueDate?.slice(0, 10) ?? "",
          }
        : blank,
    );
    setShowForm(true);
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (
      await action.run(() =>
        apiClient(editing ? "/tasks/" + editing : "/tasks", {
          method: editing ? "PUT" : "POST",
          body: {
            ...form,
            dueDate: form.dueDate || null,
            description: form.description || null,
          },
        }),
      )
    ) {
      setShowForm(false);
      setPage(1);
    }
  }
  async function remove(id: string) {
    if (window.confirm("Delete this task?"))
      await action.run(() => apiClient("/tasks/" + id, { method: "DELETE" }));
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Make space for what matters."
        actions={
          <Button onClick={() => start()}>
            <Plus /> New task
          </Button>
        }
      />
      <Notice error={action.error} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(260px,330px)]">
        <Panel
          title="My tasks"
          actions={
            <span className="text-xs text-muted-foreground">
              {query.data?.total ?? 0} tasks
            </span>
          }
        >
          <div className="mb-5 grid gap-2 sm:grid-cols-[1fr_145px_125px]">
            <Input
              aria-label="Search tasks"
              placeholder="Search tasks…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <select
              className={fieldClass}
              aria-label="Filter status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as "" | TaskStatus);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className={fieldClass}
              aria-label="Filter priority"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value as "" | Priority);
                setPage(1);
              }}
            >
              <option value="">All priorities</option>
              {Object.entries(priorityLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {query.isPending ? (
            <Loading />
          ) : query.isError ? (
            <QueryError error={query.error} retry={() => query.refetch()} />
          ) : query.data.items.length === 0 ? (
            <Empty>No tasks match. Create a task to get started.</Empty>
          ) : (
            <div className="divide-y">
              {query.data.items.map((task) => (
                <div key={task.id} className="flex items-start gap-3 py-4">
                  <Button
                    size="icon"
                    variant={task.status === "DONE" ? "secondary" : "outline"}
                    disabled={action.pending}
                    aria-label={
                      task.status === "DONE"
                        ? "Reopen " + task.title
                        : "Complete " + task.title
                    }
                    onClick={() =>
                      action.run(() =>
                        apiClient("/tasks/" + task.id + "/status", {
                          method: "PATCH",
                          body: {
                            status: task.status === "DONE" ? "TODO" : "DONE",
                          },
                        }),
                      )
                    }
                  >
                    {task.status === "DONE" ? (
                      <Check />
                    ) : (
                      <span className="size-3 rounded-full border border-ring" />
                    )}
                  </Button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={
                        "font-medium " +
                        (task.status === "DONE"
                          ? "line-through text-muted-foreground"
                          : "")
                      }
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {task.description}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <PriorityBadge priority={task.priority} />
                      <span className="text-xs text-muted-foreground">
                        {statusLabels[task.status]}
                      </span>
                      {task.dueDate && (
                        <span className="text-xs text-muted-foreground">
                          Due {task.dueDate.slice(0, 10)}
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={"Edit " + task.title}
                    onClick={() => start(task)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={action.pending}
                    aria-label={"Delete " + task.title}
                    onClick={() => remove(task.id)}
                  >
                    <Trash2 className="text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
          {query.data && query.data.total > query.data.pageSize && (
            <div className="mt-4 flex items-center justify-between">
              <Button
                variant="outline"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-sm">
                Page {page} /{" "}
                {Math.ceil(query.data.total / query.data.pageSize)}
              </span>
              <Button
                variant="outline"
                disabled={page * query.data.pageSize >= query.data.total}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </Panel>
        <Panel
          title={
            showForm
              ? editing
                ? "Edit task"
                : "New task"
              : "Plan your next task"
          }
          className="self-start"
        >
          {showForm ? (
            <form onSubmit={save} className="space-y-4">
              <label className={labelClass}>
                Title
                <Input
                  required
                  maxLength={150}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>
              <label className={labelClass}>
                Notes
                <textarea
                  className={fieldClass}
                  rows={3}
                  maxLength={2000}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </label>
              <label className={labelClass}>
                Due date
                <input
                  className={fieldClass}
                  type="date"
                  value={form.dueDate}
                  onChange={(e) =>
                    setForm({ ...form, dueDate: e.target.value })
                  }
                />
              </label>
              <label className={labelClass}>
                Priority
                <select
                  className={fieldClass}
                  value={form.priority}
                  onChange={(e) =>
                    setForm({ ...form, priority: e.target.value as Priority })
                  }
                >
                  {Object.entries(priorityLabels).map(([key, label]) => (
                    <option value={key} key={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                Status
                <select
                  className={fieldClass}
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as TaskStatus })
                  }
                >
                  {Object.entries(statusLabels).map(([key, label]) => (
                    <option value={key} key={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex gap-2">
                <Button className="flex-1" disabled={action.pending}>
                  {action.pending ? "Saving…" : "Save task"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-3 text-sm text-muted-foreground">
              <p>
                Capture an idea, set a priority and add a due date when you need
                one.
              </p>
              <Button variant="secondary" onClick={() => start()}>
                <Plus /> Add task
              </Button>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
