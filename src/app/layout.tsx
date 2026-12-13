import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/components/providers/app-providers";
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased selection:bg-primary/20 selection:text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
