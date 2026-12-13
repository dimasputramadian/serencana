import { Separator } from "@/components/ui/separator";

export function PublicFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-surface/50">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-serif text-base font-semibold text-foreground">
              serencana<span className="text-brand-gold">.</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Plan. Work. Split. Together. · Fondasi Phase 01
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-secondary-foreground">
            <span>Bahasa: Indonesia (Default)</span>
            <Separator orientation="vertical" className="h-3.5" />
            <span>Mata uang MVP: IDR (Integer)</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
