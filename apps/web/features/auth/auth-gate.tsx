"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/api-client";
import { ApiError } from "@/lib/api/api-error";
import type { User } from "@/lib/auth/types";
import { Button } from "@/components/ui/button";
import { createContext, useContext } from "react";
import { subscribeSessionChange } from "@/lib/auth/session-events";

const UserContext = createContext<User | null>(null);
export const useUser = () => {
  const user = useContext(UserContext);
  if (!user) throw new Error("User context missing");
  return user;
};
function Gate({ children }: { children: ReactNode }) {
  const query = useQuery({
    queryKey: ["me"],
    queryFn: () => apiClient<User>("/auth/me"),
    retry: false,
    staleTime: 60_000,
  });
  if (query.isPending)
    return (
      <div
        className="flex min-h-svh items-center justify-center text-muted-foreground"
        role="status"
      >
        Loading your workspace…
      </div>
    );
  if (query.isError)
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-3 p-6 text-center">
        <p role="alert">
          {query.error instanceof ApiError
            ? query.error.message
            : "Could not load your workspace."}
        </p>
        <Button onClick={() => query.refetch()}>Retry</Button>
        <a href="/login" className="text-sm underline">
          Back to sign in
        </a>
      </div>
    );
  return (
    <UserContext.Provider value={query.data}>{children}</UserContext.Provider>
  );
}
export function AuthGate({ children }: { children: ReactNode }) {
  useEffect(() => subscribeSessionChange(() => window.location.reload()), []);
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            retry: false,
            refetchOnWindowFocus: true,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <Gate>{children}</Gate>
    </QueryClientProvider>
  );
}
