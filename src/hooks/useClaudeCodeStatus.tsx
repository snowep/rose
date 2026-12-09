"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type ClaudeCodeStatus = "connected" | "disconnected" | "connecting" | null;

interface UseClaudeCodeStatusOptions {
  intervalMs?: number;
}

interface ClaudeCodeStatusContextValue {
  status: ClaudeCodeStatus;
  version: string | null;
  error: string | null;
  lastChecked: string | null;
  lastSuccessfulCheck: string | null;
  isChecking: boolean;
  refetch: () => Promise<void>;
}

const ClaudeCodeStatusContext =
  createContext<ClaudeCodeStatusContextValue | undefined>(undefined);

/**
 * ClaudeCodeStatusProvider runs a single Claude Code status poll at
 * application scope. All consumers read the same state instead of each
 * starting their own interval (which previously produced duplicate
 * `claude` processes on the same page).
 *
 * - One check at a time: an in-flight guard skips a scheduled check if the
 *   previous one is still running.
 * - Chained scheduling: the next check is scheduled only after the current
 *   one finishes, so checks never overlap.
 * - Stops on unmount.
 * - No model invocation: the status endpoint uses `claude auth status`.
 * - Exposes `refetch()` for manual refresh (Diagnostics page).
 */
export function ClaudeCodeStatusProvider({
  children,
  intervalMs = 30_000,
}: {
  children: React.ReactNode;
  intervalMs?: number;
}) {
  const [status, setStatus] = useState<ClaudeCodeStatus>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [lastSuccessfulCheck, setLastSuccessfulCheck] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  // True while a status check is in flight; blocks overlapping checks.
  const checkingRef = useRef(false);
  // Holds the chained timeout handle so it can be cleared on unmount.
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialCheckRef = useRef(true);

  const check = useCallback(async () => {
    if (checkingRef.current) return; // skip if a check is already running
    checkingRef.current = true;

    const isInitial = initialCheckRef.current;
    initialCheckRef.current = false;
    if (isInitial) setStatus("connecting");
    setIsChecking(true);

    let payload: {
      installed?: boolean;
      version?: string;
      authenticated?: boolean;
      error?: string;
      errorType?: string;
      lastCheckedAt?: string;
    };
    try {
      const res = await fetch("/api/council/claude-code/status");
      if (!res.ok) throw new Error(`Status check failed (${res.status})`);
      payload = (await res.json()) as {
        installed?: boolean;
        version?: string;
        authenticated?: boolean;
        error?: string;
        errorType?: string;
        lastCheckedAt?: string;
      };
    } catch (e) {
      // A failed poll reports "disconnected" with the real error — never a
      // fabricated "connected" state.
      setStatus("disconnected");
      setError(e instanceof Error ? e.message : "Unknown error");
      setLastChecked(new Date().toISOString());
      checkingRef.current = false;
      setIsChecking(false);
      return;
    }

    // Connected only when the CLI is installed AND authenticated — never green
    // on installation alone. Authentication proves login is valid; it does not
    // by itself prove a model request has completed.
    const connected = payload.installed === true && payload.authenticated === true;
    setStatus(connected ? "connected" : "disconnected");
    setVersion(payload.version ?? null);
    setError(payload.error ?? null);
    setLastChecked(payload.lastCheckedAt ?? null);
    setLastSuccessfulCheck(payload.lastCheckedAt ?? null);
    setIsChecking(false);
    checkingRef.current = false;
  }, []);

  useEffect(() => {
    const run = async () => {
      await check();
      timerRef.current = setTimeout(run, intervalMs);
    };
    run();
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      checkingRef.current = false;
    };
  }, [check, intervalMs]);

  const value: ClaudeCodeStatusContextValue = {
    status,
    version,
    error,
    lastChecked,
    lastSuccessfulCheck,
    isChecking,
    refetch: check,
  };

  return (
    <ClaudeCodeStatusContext.Provider value={value}>
      {children}
    </ClaudeCodeStatusContext.Provider>
  );
}

/**
 * Reads the shared Claude Code status from the nearest
 * {@link ClaudeCodeStatusProvider}.
 *
 * When no provider is present (e.g. standalone hook usage outside the app
 * shell, or in tests), this falls back to an independent poll so existing
 * callers keep working. Inside the app, AppShell provides the context, so all
 * consumers share a single poll.
 */
export function useClaudeCodeStatus({
  intervalMs = 30_000,
}: UseClaudeCodeStatusOptions = {}): ClaudeCodeStatusContextValue {
  const ctx = useContext(ClaudeCodeStatusContext);

  // --- Standalone fallback (no provider) -------------------------------
  // Declared unconditionally so React Hooks rules are satisfied; the polling
  // effect is a no-op when a provider exists (the provider owns polling).
  const [status, setStatus] = useState<ClaudeCodeStatus>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [lastSuccessfulCheck, setLastSuccessfulCheck] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const checkingRef = useRef(false);
  const initialCheckRef = useRef(true);

  const check = useCallback(async () => {
    if (ctx) return; // provider owns polling; fallback does nothing
    if (checkingRef.current) return;
    checkingRef.current = true;

    const isInitial = initialCheckRef.current;
    initialCheckRef.current = false;
    if (isInitial) setStatus("connecting");
    setIsChecking(true);

    let payload: {
      installed?: boolean;
      version?: string;
      authenticated?: boolean;
      error?: string;
      errorType?: string;
      lastCheckedAt?: string;
    };
    try {
      const res = await fetch("/api/council/claude-code/status");
      if (!res.ok) throw new Error(`Status check failed (${res.status})`);
      payload = (await res.json()) as {
        installed?: boolean;
        version?: string;
        authenticated?: boolean;
        error?: string;
        errorType?: string;
        lastCheckedAt?: string;
      };
    } catch (e) {
      setStatus("disconnected");
      setError(e instanceof Error ? e.message : "Unknown error");
      setLastChecked(new Date().toISOString());
      checkingRef.current = false;
      setIsChecking(false);
      return;
    }

    const connected = payload.installed === true && payload.authenticated === true;
    setStatus(connected ? "connected" : "disconnected");
    setVersion(payload.version ?? null);
    setError(payload.error ?? null);
    setLastChecked(payload.lastCheckedAt ?? null);
    setLastSuccessfulCheck(payload.lastCheckedAt ?? null);
    setIsChecking(false);
    checkingRef.current = false;
  }, [ctx]);

  useEffect(() => {
    if (ctx) return; // provider owns polling; fallback does nothing
    check();
    const timer = setInterval(check, intervalMs);
    return () => {
      clearInterval(timer);
      checkingRef.current = false;
    };
  }, [ctx, check, intervalMs]);

  if (ctx) return ctx;

  return {
    status,
    version,
    error,
    lastChecked,
    lastSuccessfulCheck,
    isChecking,
    refetch: check,
  };
}
