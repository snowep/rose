"use client";

import { useEffect, useState } from "react";

export function StartupInitializer() {
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function initialize() {
      try {
        const res = await fetch("/api/startup", {
          method: "POST",
          signal: controller.signal,
        });
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          // eslint-disable-next-line no-console
          console.log(`[Startup] Recovered ${data.count} interrupted discussions`);
        }
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === "AbortError")) return;
        // eslint-disable-next-line no-console
        console.error("[Startup] Recovery failed:", err);
      } finally {
        if (!cancelled) setInitialized(true);
      }
    }

    if (!cancelled) {
      initialize();
    }

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  if (!initialized) return null;
  return null;
}
