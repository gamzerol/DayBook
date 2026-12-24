"use client";
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { notifySessionChange } from "@/lib/auth/session-events";
import { useUser } from "@/features/auth/auth-gate";
import { apiClient, logout } from "@/lib/api/api-client";
import type { User } from "@/lib/auth/types";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Panel, Notice, labelClass } from "./common";
export function SettingsScreen() {
  const user = useUser();
  const client = useQueryClient();
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [timezone, setTimezone] = useState(user.timezone);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  async function update(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const result = await apiClient<User>("/profile", {
        method: "PUT",
        body: { firstName, lastName, timezone },
      });
      client.setQueryData(["me"], result);
      await client.invalidateQueries();
      setSaved(true);
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  }
  async function signOut(all = false) {
    if (all && !window.confirm("Sign out from all your devices?")) return;
    setPending(true);
    setError(null);
    try {
      if (all) await apiClient("/auth/logout-all", { method: "POST" });
      else await logout();
      client.clear();
      notifySessionChange();
      window.location.replace("/login");
    } catch (e) {
      setError(e);
      setPending(false);
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your profile and account."
      />
      <Notice error={error} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Profile">
          <form className="space-y-4" onSubmit={update}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                First name
                <Input
                  required
                  maxLength={50}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </label>
              <label className={labelClass}>
                Last name
                <Input
                  required
                  maxLength={50}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </label>
            </div>
            <label className={labelClass}>
              Email address
              <Input value={user.email} disabled />
            </label>
            <label className={labelClass}>
              Time zone
              <Input
                required
                list="daybook-timezones"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
              <datalist id="daybook-timezones">
                {Array.from(
                  new Set([
                    "UTC",
                    user.timezone,
                    ...Intl.supportedValuesOf("timeZone"),
                  ]),
                ).map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </label>
            <p className="text-xs text-muted-foreground">
              Your profile time zone controls calendar display and date-based
              metrics. Use a named IANA time zone (e.g. Europe/Istanbul).
            </p>
            <Button disabled={pending}>Save profile</Button>
            {saved && (
              <p role="status" className="text-sm text-primary">
                Profile saved.
              </p>
            )}
          </form>
        </Panel>
        <Panel title="Security & sessions" className="self-start">
          <p className="mb-4 text-sm text-muted-foreground">
            Sign out of this browser, or revoke every active session for your
            account.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => signOut()}
            >
              Sign out
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => signOut(true)}
            >
              Sign out all devices
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
