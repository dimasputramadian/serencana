"use client";

import * as React from "react";
import { ErrorState } from "@/components/ui/error-state";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <ErrorState
          title="Terjadi gangguan aplikasi"
          description="Halaman mengalami kendala tak terduga. Anda dapat mencoba memuat ulang tampilan ini."
          onRetry={reset}
          retryLabel="Muat ulang"
        />
      </div>
    </main>
  );
}
