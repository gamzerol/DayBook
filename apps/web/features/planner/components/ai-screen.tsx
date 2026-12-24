"use client";
import { useState, type FormEvent } from "react";
import { DateTime } from "luxon";
import { Sparkles, Check, Clock } from "lucide-react";
import { useUser } from "@/features/auth/auth-gate";
import { apiClient } from "@/lib/api/api-client";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Panel,
  Notice,
  Empty,
  fieldClass,
  labelClass,
  useAction,
} from "./common";
import type { Draft } from "../types";
export function AiScreen() {
  const user = useUser();
  const [date, setDate] = useState(() =>
    DateTime.now().setZone(user.timezone).plus({ days: 1 }).toISODate()!,
  );
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("18:00");
  const [prompt, setPrompt] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [windowUsed, setWindowUsed] = useState<{
    start: string;
    end: string;
  } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [created, setCreated] = useState<number | null>(null);
  const action = useAction();
  async function generate(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setDraft(null);
    setCreated(null);
    action.reset();
    const window = {
      start: DateTime.fromISO(date + "T" + start, { zone: user.timezone })
        .toUTC()
        .toISO()!,
      end: DateTime.fromISO(date + "T" + end, { zone: user.timezone })
        .toUTC()
        .toISO()!,
    };
    try {
      const result = await apiClient<Draft>("/ai-planner/draft", {
        method: "POST",
        body: { ...window, prompt },
      });
      setDraft(result);
      setWindowUsed(window);
      setSelected(result.blocks.map((b) => b.taskId));
    } catch (error) {
      setError(error);
    } finally {
      setLoading(false);
    }
  }
  async function apply() {
    if (!draft || !windowUsed || !selected.length) return;
    const blocks = draft.blocks
      .filter((b) => selected.includes(b.taskId))
      .map(({ taskId, startsAt, endsAt }) => ({ taskId, startsAt, endsAt }));
    if (
      await action.run(() =>
        apiClient("/ai-planner/apply", {
          method: "POST",
          body: { ...windowUsed, blocks },
        }),
      )
    ) {
      setCreated(blocks.length);
      setDraft(null);
    }
  }
  const showDate = (s: string) =>
    DateTime.fromISO(s).setZone(user.timezone).toFormat("HH:mm");
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI planning assistant"
        description="Turn your open tasks into an intentional plan."
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(260px,360px)_1fr]">
        <Panel title="Plan a day" className="self-start">
          <form className="space-y-4" onSubmit={generate}>
            <label className={labelClass}>
              Date
              <Input
                type="date"
                required
                min={DateTime.now().setZone(user.timezone).toISODate()!}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={labelClass}>
                From
                <Input
                  type="time"
                  required
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </label>
              <label className={labelClass}>
                Until
                <Input
                  type="time"
                  required
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </label>
            </div>
            <label className={labelClass}>
              What matters most?
              <textarea
                className={fieldClass}
                rows={5}
                maxLength={1000}
                required
                placeholder="Prioritize the report, leave time for breaks, and make progress on smaller tasks…"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
            </label>
            <p className="text-xs leading-relaxed text-muted-foreground">
              For suggestions, DayBook sends up to 30 of your open task titles,
              due dates, priorities, your note, and busy time intervals (not
              calendar event titles) to the configured AI provider. Never share
              sensitive information in your note. Nothing is saved without your
              approval.
            </p>
            <Button
              className="w-full"
              disabled={loading || action.pending || !prompt.trim()}
            >
              <Sparkles />
              {loading ? "Generating plan…" : "Generate draft"}
            </Button>
          </form>
        </Panel>
        <Panel title="Your suggested schedule">
          <Notice error={error ?? action.error} />
          {loading ? (
            <div className="space-y-3 py-5" role="status">
              <div className="h-8 animate-pulse rounded bg-muted" />
              <div className="h-20 animate-pulse rounded bg-muted" />
              <p className="text-sm text-muted-foreground">
                Checking your tasks and calendar availability…
              </p>
            </div>
          ) : created !== null ? (
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-secondary p-5 text-secondary-foreground">
              <Check />
              <p>{created} time blocks added to your personal calendar.</p>
            </div>
          ) : draft ? (
            <div className="mt-3 space-y-4">
              <p className="text-sm leading-relaxed text-muted-foreground">
                {draft.summary}
              </p>
              {draft.blocks.length === 0 ? (
                <Empty>
                  No suitable blocks. Try a longer or different time window.
                </Empty>
              ) : (
                <>
                  <div className="space-y-3">
                    {draft.blocks.map((b) => (
                      <label
                        key={b.taskId}
                        className="flex cursor-pointer items-start gap-3 rounded-xl border bg-background p-4"
                      >
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={selected.includes(b.taskId)}
                          onChange={(e) =>
                            setSelected((s) =>
                              e.target.checked
                                ? [...s, b.taskId]
                                : s.filter((x) => x !== b.taskId),
                            )
                          }
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="size-3" />
                            {showDate(b.startsAt)} – {showDate(b.endsAt)}
                          </div>
                          <p className="mt-1 font-medium">{b.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {b.reason}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                  <Button
                    disabled={!selected.length || action.pending}
                    onClick={apply}
                  >
                    <Check /> Add {selected.length} selected blocks
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    DayBook checks availability again before saving.
                  </p>
                </>
              )}
            </div>
          ) : (
            <Empty>
              Choose a time window and describe your priorities to generate a
              draft.
            </Empty>
          )}
        </Panel>
      </div>
    </div>
  );
}
