"use client";
import { useState, useTransition, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Member, Role } from "@/features/workspaces/model";
import { useOnline, field, Failure } from "@/features/workspaces/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/context";
import {
  copy,
  priorities,
  type Snapshot,
  type Board,
  type Command,
} from "./model";
import { writeBoard } from "./actions";
import {useWorkspaceSync} from "../sync/provider";
import { Lanes } from "./lanes";
import { Editor, type EditorState, type Submit } from "./editor";
import { between, ordered } from "./domain/rank";

function preview(data: Snapshot, cmd: Command): Snapshot {
  const { entityId: id, payload: p } = cmd;
  const column = cmd.action === "column.move";
  const rows = column
    ? data.columns
    : data.tasks.filter((x) => x.column_id === p.columnId);
  const others = rows.filter((x) => x.id !== id);
  const idx = p.before
    ? others.findIndex((x) => x.id === p.before)
    : others.length;
  if (idx < 0) return data;
  const position = between(others[idx - 1]?.position, others[idx]?.position);
  if (!position) return data;
  if (column)
    return {
      ...data,
      columns: data.columns
        .map((c) => (c.id === id ? { ...c, position } : c))
        .sort(ordered),
    };
  return {
    ...data,
    tasks: data.tasks
      .map((x) =>
        x.id === id ? { ...x, position, column_id: String(p.columnId) } : x,
      )
      .sort(ordered),
  };
}

type Props = {
  initial: Snapshot | null;
  actor: string;
  workspaceId: string;
  members: Member[];
  role: Role;
  boards: Board[];
  enabled: boolean;
};
const defaults = {
  query: "",
  member: "",
  priority: "",
  label: "",
  sort: "manual",
  archive: false,
};
export function Kanban({
  initial:server,
  actor,
  workspaceId,
  members,
  role,
  boards,
  enabled,
}: Props) {
  const sync=useWorkspaceSync();
  const cached=sync?.local?.view.boards.find(b=>b.board.id===server?.board.id);
  const initial=cached??server;
  const { locale } = useI18n(),
    t = copy(locale);
  const router = useRouter();
  const online = useOnline();
  const [busy, start] = useTransition();
  const [pending, setPending] = useState<Command | null>(null);
  const retry = useRef<Command | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState<EditorState | null>(null);
  const [filters, setFilters] = useState(defaults);
  const taskId = useSearchParams().get("task");
  const opened = useRef(false);
  const base = "/w/" + workspaceId + "/boards/";
  const data =
    initial && pending?.action.endsWith(".move")
      ? preview(initial, pending)
      : initial;
  const readOnly = role === "viewer" || !enabled || !!sync?.blocked;
  const canWrite = !readOnly && (online||!!cached) && !busy;
  const manage = online&&canWrite && role !== "member";
  const editor = taskId ? { kind: "task" as const, id: taskId } : form;
  function open(state: EditorState) {
    setError("");
    if (state.kind === "task" && state.id) {
      opened.current = true;
      window.history.pushState(null, "", "?task=" + state.id);
    } else setForm(state);
  }
  function close() {
    setForm(null);
    setError("");
    if (taskId) {
      if (opened.current) window.history.back();
      else window.history.replaceState(null, "", location.pathname);
      opened.current = false;
    }
  }
  const submit: Submit = (action, entityId, payload) => {
    if (!canWrite || pending) return;
    const boardId = action === "board.create" ? entityId : initial!.board.id;
    let cmd: Command = {
      accountId: actor,
      operationId: crypto.randomUUID(),
      workspaceId,
      boardId,
      entityId,
      action,
      payload,
      baseVersion: initial?.board.version ?? 0,
    };
    const last = retry.current;
    if (
      last &&
      last.action === action &&
      last.accountId === actor &&
      last.workspaceId === workspaceId &&
      last.baseVersion === cmd.baseVersion &&
      (action === "board.create" || last.boardId === boardId) &&
      (action.endsWith(".create") || last.entityId === entityId) &&
      JSON.stringify(last.payload) === JSON.stringify(payload)
    ) {
      cmd = last;
    }
    retry.current = cmd;
    setPending(cmd);
    setError("");
    start(async () => {
      try {
        const queued=!!cached&&!!sync&&/^(task|comment|check)\./.test(action);
        const result = queued ? await sync.queue(cmd).then(()=>null) : await writeBoard(cmd);
        if (result !== "error") retry.current = null;
        if (result) {
          setError(t(result));
          return;
        }
        if (!/^(check|comment|file)\./.test(action)) close();
        if (action === "board.create") router.push(base + cmd.entityId);
        else if(!queued) router.refresh();
      } catch {
        setError(t("error"));
      } finally {
        setPending(null);
      }
    });
  };
  const f = filters;
  const filtered = !!(
    f.query ||
    f.priority ||
    f.member ||
    f.label ||
    f.archive ||
    f.sort !== "manual"
  );
  const visible =
    data?.tasks.filter(
      (x) =>
        Boolean(x.archived_at) === f.archive &&
        (!f.member || x.members.includes(f.member)) &&
        (!f.label || x.labels.includes(f.label)) &&
        (!f.priority || String(x.priority) === f.priority) &&
        (x.title + " " + x.description)
          .toLocaleLowerCase(locale)
          .includes(f.query.trim().toLocaleLowerCase(locale)),
    ) ?? [];
  if (f.sort === "due")
    visible.sort((a, b) =>
      (a.due_date ?? "z").localeCompare(b.due_date ?? "z"),
    );
  if (f.sort === "priority") visible.sort((a, b) => b.priority - a.priority);
  const valid = !taskId || initial?.tasks.some((x) => x.id === taskId);
  return (
    <section className="grid min-w-0 grid-cols-1 gap-4">
      {!enabled && <p className="text-warning">{t("disabled")}</p>}
      {readOnly && <p>{t("readonly")}</p>}
      <div className="flex flex-wrap items-end gap-2">
        {data ? (
          <label className="min-w-0 flex-1 text-sm">
            {t("boards")}
            <select
              className={field}
              value={data.board.id}
              onChange={(e) => router.push(base + e.target.value)}
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>{t("empty")}</p>
        )}
        {manage && (
          <Button variant="secondary" onClick={() => open({ kind: "board" })}>
            {t("newBoard")}
          </Button>
        )}
        {manage && data && (
          <>
            <Button
              variant="ghost"
              onClick={() => open({ kind: "board", id: data.board.id })}
            >
              {t("rename")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => open({ kind: "column" })}
            >
              {t("newColumn")}
            </Button>
          </>
        )}
        {canWrite && data && (
          <Button variant="secondary" onClick={() => open({ kind: "label" })}>
            {t("newLabel")}
          </Button>
        )}
      </div>
      {data && (
        <>
          <div className="grid min-w-0 grid-cols-2 gap-2 text-sm lg:grid-cols-5">
            <label>
              {t("search")}
              <Input
                type="search"
                value={f.query}
                onChange={(e) => setFilters({ ...f, query: e.target.value })}
              />
            </label>
            {(["member", "priority", "label", "sort"] as const).map((k) => (
              <label key={k} className="min-w-0">
                {t(k === "member" ? "people" : k === "label" ? "labels" : k)}
                <select
                  className={field}
                  value={f[k]}
                  onChange={(e) => setFilters({ ...f, [k]: e.target.value })}
                >
                  {k !== "sort" && <option value="">{t("all")}</option>}
                  {k === "priority" &&
                    priorities.map((p, i) => (
                      <option key={i} value={i}>
                        {t(p)}
                      </option>
                    ))}
                  {k === "member" &&
                    members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name || m.id.slice(0, 8)}
                      </option>
                    ))}
                  {k === "label" &&
                    data.labels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  {k === "sort" &&
                    (["manual", "due", "priority"] as const).map((s) => (
                      <option key={s} value={s}>
                        {t(s)}
                      </option>
                    ))}
                </select>
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={f.archive}
                onChange={(e) =>
                  setFilters({ ...f, archive: e.target.checked })
                }
              />
              {t("archived")}
            </label>
            {filtered && (
              <>
                <Button variant="ghost" onClick={() => setFilters(defaults)}>
                  {t("clear")}
                </Button>
                <span>{t("hint")}</span>
              </>
            )}
            {!visible.length && filtered && (
              <span role="status">{t("noMatches")}</span>
            )}
          </div>
          {busy && <p role="status">{t("pending")}</p>}
          {error && !editor && (
            <p role="alert" className="text-danger">
              {error}{" "}
              <Button variant="secondary" onClick={() => router.refresh()}>
                {t("refresh")}
              </Button>
            </p>
          )}
          <Lanes
            data={data}
            visible={visible}
            members={members}
            manage={manage}
            canWrite={canWrite && !f.archive}
            drag={!filtered}
            t={t}
            open={open}
            submit={submit}
          />
        </>
      )}
      {!valid ? (
        <Failure denied />
      ) : (
        editor && (
          <Editor
            key={editor.id ?? editor.kind}
            state={editor}
            data={initial}
            members={members}
            submit={submit}
            t={t}
            close={close}
            locale={locale}
            readOnly={readOnly || (!online&&!cached)}
            busy={busy}
            error={!online&&!cached ? t("offline") : error}
          />
        )
      )}
    </section>
  );
}
