import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/components/providers/app-providers";
import { getRequestLocale } from "@/lib/i18n/server";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Serencana — Banyak kepala. Satu rencana.",
    template: "%s · Serencana",
  },
  description:
    "Rencanakan kegiatan, bagi tanggung jawab, dan kelola pengeluaran bersama dalam satu ruang kolaborasi.",
  applicationName: "Serencana",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#1B1F2B",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getRequestLocale();
  return (
    <html
      lang={locale}
      suppressHydrationWarning
    >
      <head><script dangerouslySetInnerHTML={{ __html: "try{var m=document.cookie.match(/(?:^|; )serencana_theme=(dark|light|system)(?:;|$)/);if(m)localStorage.setItem('theme',m[1])}catch{}" }} /></head>
      <body className="min-h-screen antialiased selection:bg-primary/20 selection:text-foreground">
        <AppProviders locale={locale}>{children}</AppProviders>
      </body>
    </html>
  );
}
