"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Destination } from "./command-search";

export default function Palette({
  destinations,
  id,
  close,
}: {
  destinations: Destination[];
  id: boolean;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLInputElement>(null),
    label = useId(),
    router = useRouter();
  const [query, setQuery] = useState("");
  const matches = destinations.filter((d) =>
    d.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    input.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={label}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/55"
      onClick={(event) => {
        if (event.currentTarget === event.target) {
          const box = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < box.left ||
            event.clientX > box.right ||
            event.clientY < box.top ||
            event.clientY > box.bottom
          )
            close();
        }
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-2xl" id={label}>
          {id ? "Buka halaman" : "Go to page"}
        </h2>
        <button
          type="button"
          className="min-h-11 rounded px-3 hover:bg-surface-raised"
          onClick={close}
        >
          {id ? "Tutup" : "Close"}
        </button>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (matches[0]) {
            router.push(matches[0].href);
            close();
          }
        }}
      >
        <label className="text-sm">
          {id ? "Cari halaman" : "Search pages"}
          <input
            ref={input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="mt-2 block w-full rounded-lg border border-control-border bg-background px-3 py-2"
          />
        </label>
      </form>
      <ul className="mt-3 max-h-[45vh] overflow-y-auto">
        {matches.map((d) => (
          <li key={d.href}>
            <Link
              href={d.href}
              className="block rounded-lg px-3 py-3 hover:bg-surface-raised focus-visible:bg-surface-raised"
              onClick={close}
            >
              {d.label}
            </Link>
          </li>
        ))}
      </ul>
      {!matches.length && (
        <p role="status" className="mt-3 text-secondary-foreground">
          {id ? "Halaman tidak ditemukan." : "No pages found."}
        </p>
      )}
    </dialog>
  );
}
