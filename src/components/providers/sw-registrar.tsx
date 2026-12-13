"use client";

import * as React from "react";

/**
 * Registers the minimal Service Worker in production builds only,
 * preventing interference with Next.js HMR in local development.
 */
export function ServiceWorkerRegistrar() {
  React.useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      typeof window === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Non-fatal: app works without SW
    });
  }, []);

  return null;
}
