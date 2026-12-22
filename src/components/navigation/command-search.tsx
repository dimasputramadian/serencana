"use client";

import dynamic from "next/dynamic";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const Palette = dynamic(() => import("./palette"), { ssr: false });
export type Destination = { href: string; label: string };

export function CommandSearch({
  destinations,
  id,
}: {
  destinations: Destination[];
  id: boolean;
}) {
  const [open, setOpen] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  function close() {
    setOpen(false);
    launcher.current?.focus();
  }
  return (
    <>
      <button
        type="button"
        ref={launcher}
        className="editorial-action inline-flex min-h-11 items-center gap-2 rounded-lg border border-control-border px-3 text-sm hover:bg-surface-raised"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setOpen(true)}
      >
        <Search size={16} aria-hidden />
        <span>{id ? "Cari halaman" : "Find a page"}</span>
        <kbd className="hidden font-mono text-xs text-secondary-foreground sm:inline">
          Ctrl K
        </kbd>
      </button>
      {open && <Palette destinations={destinations} id={id} close={close} />}
    </>
  );
}
