"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { useTheme } from "next-themes";
import { QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { makeQueryClient } from "@/lib/query/query-client";
import { AccountSessionBridge } from "./account-session-bridge";
import { LocaleContext } from "@/lib/i18n/context";
import type { Locale } from "@/lib/i18n/messages";

function ThemeColorSync() {
  const { resolvedTheme } = useTheme();
  React.useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta && resolvedTheme) {
      meta.content = resolvedTheme === "dark" ? "#1B1F2B" : "#F5F1E8";
    }
  }, [resolvedTheme]);
  return null;
}

export function AppProviders({ children, locale }: { children: React.ReactNode; locale: Locale }) {
  const [queryClient] = React.useState(() => makeQueryClient());

  return <LocaleContext.Provider value={locale}>
    <NextThemesProvider
      attribute="data-theme"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange={false}
    >
      <ThemeColorSync />
      <QueryClientProvider client={queryClient}>
        <AccountSessionBridge />
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
      </QueryClientProvider>
    </NextThemesProvider>
  </LocaleContext.Provider>;
}
