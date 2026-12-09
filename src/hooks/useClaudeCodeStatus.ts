"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ClaudeCodeStatus = "connected" | "disconnected" | "connecting" | null;

interface UseClaudeCodeStatusOptions {
  intervalMs?: number;
}

interface UseClaudeCodeStatusReturn {
  status: ClaudeCodeStatus;
  version: string | null;
  error: string | null;
  lastChecked: string | null;
  lastSuccessfulCheck: string | null;
  isChecking: boolean;
  refetch: () => Promise<void>;
}

/**
 * Polls GET /api/council/claude-code/status for the Claude Code connection
 * status. The interval keeps running across failures so a transient outage
 * auto-reconnects on the next successful check; no state is ever fabricated —
 * a failed check reports "disconnected" with the real error, and timestamps
 * are only ever values returned by the API.
 */
export function useClaudeCodeStatus({
  intervalMs = 30_000,
}: UseClaudeCodeStatusOptions = {}): UseClaudeCodeStatusReturn {
  const [status, setStatus] = useState<ClaudeCodeStatus>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [lastSuccessfulCheck, setLastSuccessfulCheck] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const initialCheckRef = useRef(true);

  const check = useCallback(async () => {
    const isInitial = initialCheckRef.current;
    initialCheckRef.current = false;
    if (isInitial) {
      setStatus("connecting");
    }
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
        usable?: boolean;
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
    // A successful HTTP response = a successful diagnostic check, regardless
    // of whether Claude Code itself is reachable.
    setLastSuccessfulCheck(payload.lastCheckedAt ?? null);
    setIsChecking(false);
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(check, intervalMs);
    return () => clearInterval(timer);
  }, [check, intervalMs]);

  return { status, version, error, lastChecked, lastSuccessfulCheck, isChecking, refetch: check };
}
