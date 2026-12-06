"use client";

import { useEffect, useState } from "react";

export function StartupInitializer() {
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        const res = await fetch("/api/startup", { method: "POST" });
        if (res.ok) {
          const data = await res.json();
          // eslint-disable-next-line no-console
          console.log(`[Startup] Recovered ${data.count} interrupted discussions`);
        }
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("[Startup] Recovery failed:", err);
      } finally {
        setInitialized(true);
      }
    }

    if (!cancelled) {
      initialize();
    }

    return () => {
      cancelled = true;
    };
  }, []);

  if (!initialized) return null;
  return null;
}
