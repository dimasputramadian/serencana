"use client";

import * as React from "react";
import { ErrorState } from "@/components/ui/error-state";
import { useI18n } from "@/lib/i18n/context";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <ErrorState
          title={t("appError")}
          description={t("appErrorDesc")}
          onRetry={reset}
          retryLabel={t("retry")}
        />
      </div>
    </main>
  );
}
