"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicSession } from "../session";
import { councilPollDelay, terminal } from "../polling";

export { terminal };

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      data.error || "The meeting could not be reached. Reload and try again.",
    );
  return data as T;
}

export function useCouncil() {
  const [session, setSession] = useState<PublicSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const current = useRef<PublicSession | null>(null);
  const busyRef = useRef(false);
  const mounted = useRef(false);
  const schedulePoll = useRef<(delay?: number) => void>(() => {});

  const accept = useCallback((next: PublicSession) => {
    if (
      !mounted.current ||
      (current.current?.id === next.id &&
        current.current.updatedAt > next.updatedAt)
    )
      return;
    current.current = next;
    setSession(next);
    const url = new URL(window.location.href);
    url.searchParams.set("meeting", next.id);
    window.history.replaceState(null, "", url);
  }, []);

  const mutate = useCallback(
    async (path: string, data: Record<string, unknown> = {}) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setError("");
      try {
        accept(
          await api<PublicSession>(path, {
            method: "POST",
            body: JSON.stringify(data),
          }),
        );
      } catch (problem) {
        if (mounted.current)
          setError(
            problem instanceof Error
              ? problem.message
              : "Connection lost. Keep pnpm dev running and try again.",
          );
      } finally {
        busyRef.current = false;
        if (mounted.current) {
          setBusy(false);
          schedulePoll.current(100);
        }
      }
    },
    [accept],
  );

  const clearMeeting = useCallback(() => {
    if (busyRef.current || (current.current && !terminal.has(current.current.status))) return;
    current.current = null;
    setSession(null);
    setError("");
    const url = new URL(window.location.href);
    url.searchParams.delete("meeting");
    url.hash = "";
    window.history.replaceState(null, "", url);
  }, []);

  useEffect(() => {
    mounted.current = true;
    let disposed = false;
    let pollTimer: ReturnType<typeof setTimeout>;
    function schedule(delay = 600) {
      clearTimeout(pollTimer);
      if (!disposed) pollTimer = setTimeout(() => void poll(), delay);
    }
    const visible = () => document.visibilityState === "visible";
    async function poll() {
      if (disposed || !visible()) return;
      const saved = current.current;
      if (!saved || busyRef.current) {
        schedule(700);
        return;
      }
      try {
        const next = await api<PublicSession>(
          `/api/sessions/${encodeURIComponent(saved.id)}`,
        );
        if (disposed) return;
        if (!busyRef.current && current.current?.id === saved.id) accept(next);
        if (next.status === "queued" && Date.now() - next.createdAt > 5000) {
          const health = await api<{ workflowError: string | null }>(
            "/api/health",
          );
          if (!disposed && health.workflowError) setError(health.workflowError);
        }
      } catch (problem) {
        if (!disposed)
          setError(
            problem instanceof Error
              ? problem.message
              : "Connection lost. Keep pnpm dev running; this meeting is saved.",
          );
      }
      const latest = current.current;
      const delay = councilPollDelay(latest, Date.now(), visible());
      if (delay !== null) schedule(delay);
    }
    schedulePoll.current = schedule;
    async function restore() {
      const savedId = new URL(window.location.href).searchParams.get("meeting");
      if (savedId) {
        busyRef.current = true;
        setBusy(true);
        try {
          const saved = await api<PublicSession>(
            `/api/sessions/${encodeURIComponent(savedId)}`,
          );
          if (!disposed) accept(saved);
        } catch (problem) {
          if (!disposed)
            setError(
              problem instanceof Error
                ? problem.message
                : "The saved meeting could not be reached.",
            );
        } finally {
          if (!disposed) {
            busyRef.current = false;
            setBusy(false);
          }
        }
      }
      schedule();
    }
    setNow(Date.now());
    const ticker = setInterval(() => setNow(Date.now()), 250);
    const resume = () => {
      if (!visible()) clearTimeout(pollTimer);
      else schedule(100);
    };
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    void restore();
    return () => {
      disposed = true;
      mounted.current = false;
      clearTimeout(pollTimer);
      clearInterval(ticker);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [accept]);

  return { session, busy, error, now, mutate, clearMeeting };
}
