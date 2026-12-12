"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type ClaudeCodeStatus =
  "connected" | "disconnected" | "connecting" | "Authenticated" | "Verified" | "Installed" | null;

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
  refetch: (signal?: AbortSignal) => Promise<void>;
  verify: (signal?: AbortSignal) => Promise<void>;
}

const ClaudeCodeStatusContext = createContext<ClaudeCodeStatusContextValue | undefined>(undefined);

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

  const check = useCallback(async (signal?: AbortSignal) => {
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
      executionReady?: boolean;
      error?: string;
      errorType?: string;
      lastCheckedAt?: string;
    };
    type CheckPayload = {
      installed?: boolean;
      version?: string;
      authenticated?: boolean;
      executionReady?: boolean;
      error?: string;
      errorType?: string;
      lastCheckedAt?: string;
    };

    /** Fetches Claude Code status from the API endpoint. */
    try {
      const res = await fetch("/api/council/claude-code/status", { signal });
      if (!res.ok) throw new Error(`Status check failed (${res.status})`);
      payload = (await res.json()) as CheckPayload;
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

    // Separate the four Claude Code runtime states:
    //   1. CLI installed (payload.installed)
    //   2. Account authenticated (payload.authenticated) — proves login is valid
    //   3. Actual Claude Code invocation successful (tracked locally)
    //   4. Last successful invocation time (tracked locally)
    //
    // The status indicator shows "Authenticated" when the CLI is installed
    // and the account is authenticated — this does not by itself prove a model
    // request has completed. After Rose completes a real message-response
    // cycle successfully, the status can show "Verified".
    //
    // Do not restore the recurring `claude -p "Hello"` probe; the actual
    // user message should be the real invocation test.
    const installed = payload.installed === true;
    const authenticated = payload.authenticated === true;
    const executionReady = payload.executionReady === true;
    // Three-tier status:
    // - Installed: CLI on disk
    // - Authenticated: CLI installed + account valid
    // - Verified: CLI installed + account valid + execution succeeded
    if (executionReady && installed && authenticated) {
      setStatus("Verified");
    } else if (installed && authenticated) {
      setStatus("Authenticated");
    } else if (installed) {
      setStatus("Installed");
    } else {
      setStatus("disconnected");
    }
    setVersion(payload.version ?? null);
    setError(payload.error ?? null);
    setLastChecked(payload.lastCheckedAt ?? null);
    // Only record a "successful diagnostic check" when the CLI is installed
    // and the account is authenticated. This does not mean a model invocation
    // succeeded — that is tracked separately (see defect 9.1). After Rose completes
    // a real message-response cycle successfully, lastSuccessfulInvocationAt can
    // be set by the caller.
    if (installed && authenticated) {
      setLastSuccessfulCheck(payload.lastCheckedAt ?? null);
    } else {
      setLastSuccessfulCheck(null);
    }
    setIsChecking(false);
    checkingRef.current = false;
  }, []);

  useEffect(() => {
    const abortController = new AbortController();
    const run = async () => {
      await check(abortController.signal);
      timerRef.current = setTimeout(run, intervalMs);
    };
    run();
    return () => {
      abortController.abort();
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
    verify: async (signal?: AbortSignal) => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      setIsChecking(true);
      let payload;
      type CheckPayload = {
        installed?: boolean;
        version?: string;
        authenticated?: boolean;
        executionReady?: boolean;
        error?: string;
        errorType?: string;
        lastCheckedAt?: string;
        verifiedAt?: string;
      };
      try {
        const res = await fetch("/api/council/claude-code/verify-usability", { signal });
        if (!res.ok) throw new Error(`Verification failed (${res.status})`);
        payload = (await res.json()) as CheckPayload;
      } catch (e) {
        setStatus("disconnected");
        setError(e instanceof Error ? e.message : "Unknown error");
        setLastChecked(new Date().toISOString());
        checkingRef.current = false;
        setIsChecking(false);
        return;
      }
      const installed = payload.installed === true;
      const authenticated = payload.authenticated === true;
      const executionReady = payload.executionReady === true;
      if (executionReady && installed && authenticated) {
        setStatus("Verified");
      } else if (installed && authenticated) {
        setStatus("Authenticated");
      } else if (installed) {
        setStatus("Installed");
      } else {
        setStatus("disconnected");
      }
      setVersion(payload.version ?? null);
      setError(payload.error ?? null);
      // Use verifiedAt from the response as the last checked timestamp
      setLastChecked(payload.verifiedAt ?? payload.lastCheckedAt ?? null);
      // Record lastSuccessfulCheck only when execution is actually ready,
      // using verifiedAt from the response. Keep automatic polling timestamp
      // (lastChecked) separate from successful execution timestamp.
      if (executionReady) {
        setLastSuccessfulCheck(payload.verifiedAt ?? null);
      } else {
        setLastSuccessfulCheck(null);
      }
      setIsChecking(false);
      checkingRef.current = false;
    },
  };

  return (
    <ClaudeCodeStatusContext.Provider value={value}>{children}</ClaudeCodeStatusContext.Provider>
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

  const check = useCallback(
    async (signal?: AbortSignal) => {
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
        const res = await fetch("/api/council/claude-code/status", { signal });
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

      const installed = payload.installed === true;
      const authenticated = payload.authenticated === true;
      const connected = installed && authenticated;
      setStatus(connected ? "connected" : "disconnected");
      setVersion(payload.version ?? null);
      setError(payload.error ?? null);
      setLastChecked(payload.lastCheckedAt ?? null);
      // Only record a "successful diagnostic check" when the CLI is installed
      // and the account is authenticated. This does not mean a model invocation
      // succeeded — that is tracked separately (see defect 9.1). After Rose completes
      // a real message-response cycle successfully, lastSuccessfulInvocationAt can
      // be set by the caller.
      if (installed && authenticated) {
        setLastSuccessfulCheck(payload.lastCheckedAt ?? null);
      } else {
        setLastSuccessfulCheck(null);
      }
      setIsChecking(false);
      checkingRef.current = false;
    },
    [ctx],
  );

  useEffect(() => {
    if (ctx) return; // provider owns polling; fallback does nothing
    const abortController = new AbortController();
    check(abortController.signal);
    const timer = setInterval(() => check(abortController.signal), intervalMs);
    return () => {
      abortController.abort();
      clearInterval(timer);
      checkingRef.current = false;
    };
  }, [ctx, check, intervalMs]);

  if (ctx) return ctx;

  const verify = async (signal?: AbortSignal) => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    setIsChecking(true);
    let payload;
    type CheckPayload = {
      installed?: boolean;
      version?: string;
      authenticated?: boolean;
      executionReady?: boolean;
      error?: string;
      errorType?: string;
      lastCheckedAt?: string;
      verifiedAt?: string;
    };
    try {
      const res = await fetch("/api/council/claude-code/verify-usability", { signal });
      if (!res.ok) throw new Error(`Verification failed (${res.status})`);
      payload = (await res.json()) as CheckPayload;
    } catch (e) {
      setStatus("disconnected");
      setError(e instanceof Error ? e.message : "Unknown error");
      setLastChecked(new Date().toISOString());
      checkingRef.current = false;
      setIsChecking(false);
      return;
    }
    const installed = payload.installed === true;
    const authenticated = payload.authenticated === true;
    const executionReady = payload.executionReady === true;
    if (executionReady && installed && authenticated) {
      setStatus("Verified");
    } else if (installed && authenticated) {
      setStatus("Authenticated");
    } else if (installed) {
      setStatus("Installed");
    } else {
      setStatus("disconnected");
    }
    setVersion(payload.version ?? null);
    setError(payload.error ?? null);
    // Use verifiedAt from the response as the last checked timestamp
    setLastChecked(payload.verifiedAt ?? payload.lastCheckedAt ?? null);
    // Record lastSuccessfulCheck only when execution is actually ready,
    // using verifiedAt from the response. Keep automatic polling timestamp
    // (lastChecked) separate from successful execution timestamp.
    if (executionReady) {
      setLastSuccessfulCheck(payload.verifiedAt ?? null);
    } else {
      setLastSuccessfulCheck(null);
    }
    setIsChecking(false);
    checkingRef.current = false;
  };

  return {
    status,
    version,
    error,
    lastChecked,
    lastSuccessfulCheck,
    isChecking,
    refetch: check,
    verify: verify,
  };
}
