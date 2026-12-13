import Link from "next/link";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { Badge } from "@/components/ui/badge";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-sm">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Lewati ke konten utama
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="font-serif text-xl font-bold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[4px]"
          >
            serencana<span className="text-brand-gold">.</span>
          </Link>
          <Badge variant="gold" className="hidden sm:inline-flex">
            Fondasi v0.1
          </Badge>
        </div>

        <nav
          aria-label="Navigasi utama"
          className="flex items-center gap-3 sm:gap-5"
        >
          <a
            href="#kapabilitas"
            className="text-sm font-medium text-secondary-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[4px] px-1 py-1"
          >
            Rencana Modul
          </a>
          <a
            href="#status-fase"
            className="hidden sm:inline-block text-sm font-medium text-secondary-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[4px] px-1 py-1"
          >
            Status Fase
          </a>
          <ThemeSwitcher />
        </nav>
      </div>
    </header>
  );
}
