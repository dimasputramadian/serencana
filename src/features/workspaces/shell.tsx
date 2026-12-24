"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ChartPie,
  ClipboardList,
  Files,
  House,
  Kanban,
  Menu,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { LocaleSwitcher } from "@/components/ui/locale-switcher";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/layout/wordmark";
import { CommandSearch } from "@/components/navigation/command-search";
import { Connection, field } from "./forms";
import { WorkspaceSync } from "../sync/provider";
import { words, type Space } from "./model";

const sections = [
  ["overview", House],
  ["boards", Kanban],
  ["logistics", ClipboardList],
  ["finance", Wallet],
  ["budget", ChartPie],
  ["calendar", CalendarDays],
  ["notes", NotebookPen],
  ["files", Files],
  ["members", Users],
  ["settings", Settings],
] as const;
type Section = (typeof sections)[number][0] | "advanced";

export function Shell({
  spaces,
  space,
  section,
  actor,
  children,
  enabled,
  logistics,
  finance,
  productivity,
}: {
  spaces: Space[];
  space: Space;
  section: Section;
  actor: string;
  children: ReactNode;
  enabled: boolean;
  logistics: boolean;
  finance: boolean;
  productivity: string[];
}) {
  const { locale, t: common } = useI18n(),
    t = words(locale),
    id = locale === "id";
  const router = useRouter();
  const [closed, setClosed] = useState(false),
    [mobile, setMobile] = useState(false);
  const base = "/w/" + space.id,
    storageKey = "serencana:sidebar:" + actor;
  const routes = sections.filter(
    ([key]) =>
      (key !== "boards" || enabled) &&
      (key !== "logistics" || logistics) &&
      (key !== "finance" || finance) &&
      (!["budget", "calendar", "notes", "files"].includes(key) ||
        productivity.includes(key)),
  );
  const href = (key: Section) => base + (key === "overview" ? "" : "/" + key);
  const destinations = [
    ...routes.map(([key]) => ({ href: href(key), label: t(key) })),
    { href: "/dashboard", label: common("dashboard") },
    { href: "/inbox", label: id ? "Notifikasi" : "Inbox" },
  ];

  return (
    <div className="min-h-screen [overflow-wrap:anywhere]">
      <a
        href="#workspace-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        {common("skip")}
      </a>
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-[100rem] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <Wordmark href="/dashboard" />
          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <CommandSearch id={id} destinations={destinations} />
            <LocaleSwitcher />
            <ThemeSwitcher />
            <Button
              className="lg:hidden"
              variant="secondary"
              aria-controls="workspace-nav"
              aria-expanded={mobile}
              onClick={() => setMobile((v) => !v)}
            >
              <Menu size={17} aria-hidden />
              {t("nav")}
            </Button>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[100rem] flex-col lg:flex-row">
        <aside
          id="workspace-nav"
          ref={(node) => {
            if (node) {
              try {
                setClosed(localStorage.getItem(storageKey) === "1");
              } catch {
                /* Optional device preference. */
              }
            }
          }}
          className={
            (mobile ? "block " : "hidden ") +
            "editorial-sidebar border-b border-border bg-surface/65 p-3 lg:sticky lg:top-0 lg:block lg:h-screen lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0 " +
            (closed ? "lg:w-[5.25rem]" : "lg:w-64")
          }
        >
          <Button
            className="hidden lg:inline-flex"
            aria-label={
              closed
                ? id
                  ? "Bentangkan navigasi"
                  : "Expand navigation"
                : id
                  ? "Ciutkan navigasi"
                  : "Collapse navigation"
            }
            aria-expanded={!closed}
            variant="ghost"
            onClick={() => {
              setClosed(!closed);
              try {
                localStorage.setItem(storageKey, closed ? "0" : "1");
              } catch {
                /* Optional device preference. */
              }
            }}
          >
            {closed ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
          </Button>
          <label
            className={
              "my-4 block text-sm text-secondary-foreground " +
              (closed ? "lg:hidden" : "")
            }
          >
            {t("switcher")}
            <select
              className={field}
              value={space.id}
              onChange={(event) => router.push("/w/" + event.target.value)}
            >
              {spaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                  {w.archived_at ? " · " + t("archived") : ""}
                </option>
              ))}
            </select>
          </label>
          <nav aria-label={t("nav")} className="grid gap-1">
            {routes.map(([key, Icon]) => (
              <Link
                key={key}
                title={t(key)}
                aria-label={t(key)}
                aria-current={section === key ? "page" : undefined}
                href={href(key)}
                className="editorial-nav flex min-h-11 items-center gap-3 rounded-lg border border-transparent px-3 text-sm hover:bg-surface-raised aria-[current]:border-border aria-[current]:bg-surface-raised aria-[current]:font-semibold aria-[current]:text-primary"
              >
                <Icon size={17} aria-hidden className="shrink-0" />
                <span className={closed ? "lg:hidden" : ""}>{t(key)}</span>
              </Link>
            ))}
            <Link
              href="/dashboard"
              className="mt-3 flex min-h-11 items-center gap-3 border-t border-border p-3"
              aria-label={common("dashboard")}
            >
              <ArrowLeft size={17} aria-hidden />
              <span className={closed ? "lg:hidden" : ""}>
                {common("dashboard")}
              </span>
            </Link>
          </nav>
        </aside>
        <main
          id="workspace-content"
          tabIndex={-1}
          className="grid min-w-0 flex-1 content-start gap-6 p-4 sm:p-7 xl:p-10"
        >
          <div className="editorial-enter border-b border-border pb-5">
            <p className="mb-2 text-xs font-medium text-secondary-foreground">
              {t("list")} / {t(section)}
            </p>
            <h1 className="font-serif text-4xl font-semibold tracking-tight md:text-5xl">
              {space.name}
            </h1>
            {space.archived_at && (
              <p className="mt-2 text-warning">{t("archived")}</p>
            )}
          </div>
          <WorkspaceSync actor={actor} ws={space.id}>
            <Connection />
            <div className="grid min-w-0 gap-5">{children}</div>
          </WorkspaceSync>
        </main>
      </div>
    </div>
  );
}
