"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Collaboration } from "@/features/collaboration/panel";
import { field } from "@/features/workspaces/forms";
import type { Member } from "@/features/workspaces/model";
import {
  priorities,
  type Card,
  type Snapshot,
  type Translate,
  type Action,
} from "./model";

export type Submit = (
  action: Action,
  id: string,
  payload: Record<string, unknown>,
) => void;
export type EditorState = {
  kind: "board" | "column" | "label" | "task";
  id?: string;
  columnId?: string;
};
type Props = {
  state: EditorState;
  data: Snapshot | null;
  members: Member[];
  submit: Submit;
  t: Translate;
  close: () => void;
  readOnly: boolean;
  busy: boolean;
  error: string;
  locale: string;
};

export function Editor({
  state,
  data,
  members,
  submit,
  t,
  close,
  readOnly,
  busy,
  error,
  locale,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const originalVersion=useRef(data?.tasks.find(x=>x.id===state.id)?.version);
  const task =
    state.kind === "task"
      ? data?.tasks.find((x) => x.id === state.id)
      : undefined;
  const col =
    state.kind === "column"
      ? data?.columns.find((x) => x.id === state.id)
      : undefined;
  const [destination, setDestination] = useState(
    task?.column_id ?? state.columnId ?? "",
  );
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || readOnly) return;
    const form = new FormData(event.currentTarget);
    const id = state.id ?? crypto.randomUUID();
    const name = String(form.get("name")).trim();
    if (state.kind === "board")
      submit(state.id ? "board.rename" : "board.create", id, { name, locale });
    if (state.kind === "label") submit("label.create", id, { name });
    if (state.kind === "column")
      submit(state.id ? "column.edit" : "column.create", id, {
        name,
        completed: form.has("completed"),
      });
    if (state.kind === "task")
      submit(task ? "task.edit" : "task.create", id, {
        name,
        columnId: state.columnId,
        version: originalVersion.current,
        description: form.get("description"),
        priority: Number(form.get("priority")),
        start: form.get("start"),
        due: form.get("due"),
        members: form.getAll("members"),
        labels: form.getAll("labels"),
      });
  }
  const heading = {
    board: state.id ? t("rename") : t("newBoard"),
    column: col ? t("edit") : t("newColumn"),
    label: t("newLabel"),
    task: task ? t("title") : t("add"),
  }[state.kind];
  const isTask = state.kind === "task";
  return (
    <dialog
      ref={ref}
      aria-labelledby="editor-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      className="m-auto max-h-[90dvh] w-[min(36rem,94vw)] overflow-y-auto rounded-2xl border border-border bg-surface p-5 text-foreground backdrop:bg-black/60"
    >
      <header className="mb-4 flex items-center justify-between gap-2">
        <h2 id="editor-title" className="text-xl font-semibold">
          {heading}
        </h2>
        <Button variant="ghost" disabled={busy} onClick={close}>
          {t("close")} ×
        </Button>
      </header>
      <form onSubmit={save}>
        <fieldset
          disabled={busy || readOnly}
          className="grid min-w-0 gap-4 text-sm"
        >
          <label>
            {isTask ? t("title") : t("name")}
            <Input
              name="name"
              required
              pattern=".*\S.*"
              maxLength={
                { task: 200, column: 80, board: 100, label: 40 }[state.kind]
              }
              defaultValue={
                task?.title ??
                col?.name ??
                (state.kind === "board" && state.id ? data?.board.name : "")
              }
            />
          </label>
          {state.kind === "column" && (
            <label>
              <input
                type="checkbox"
                name="completed"
                defaultChecked={col?.is_completed}
              />{" "}
              {t("done")}
            </label>
          )}
          {isTask && data && (
            <>
              <label>
                {t("description")}
                <textarea
                  name="description"
                  className={field}
                  rows={4}
                  maxLength={10000}
                  defaultValue={task?.description}
                />
              </label>
              <label>
                {t("priority")}
                <select
                  className={field}
                  name="priority"
                  defaultValue={task?.priority ?? 1}
                >
                  {priorities.map((p, i) => (
                    <option key={p} value={i}>
                      {t(p)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <label className="min-w-0">
                  {t("start")}
                  <Input
                    name="start"
                    type="date"
                    defaultValue={task?.start_date ?? ""}
                  />
                </label>
                <label className="min-w-0">
                  {t("due")}
                  <Input
                    name="due"
                    type="date"
                    defaultValue={task?.due_date ?? ""}
                  />
                </label>
              </div>
              <fieldset>
                <legend>{t("people")}</legend>
                {members.map((m) => (
                  <label
                    className="inline-flex min-h-11 items-center gap-2 pr-4"
                    key={m.id}
                  >
                    <input
                      type="checkbox"
                      name="members"
                      value={m.id}
                      defaultChecked={task?.members.includes(m.id)}
                    />
                    {m.full_name || m.id.slice(0, 8)}
                  </label>
                ))}
                {task?.members.some(
                  (id) => !members.some((m) => m.id === id),
                ) && <p className="text-warning">{t("removed")}</p>}
              </fieldset>
              {data.labels.length > 0 && (
                <fieldset>
                  <legend>{t("labels")}</legend>
                  {data.labels.map((l) => (
                    <label
                      key={l.id}
                      className="inline-flex min-h-11 items-center gap-2 pr-4"
                    >
                      <input
                        type="checkbox"
                        name="labels"
                        value={l.id}
                        defaultChecked={task?.labels.includes(l.id)}
                      />
                      {l.name}
                    </label>
                  ))}
                </fieldset>
              )}
            </>
          )}
          {!readOnly && <Button type="submit">{t("save")}</Button>}
        </fieldset>
      </form>
      {!readOnly && data && task && (
        <fieldset
          disabled={busy}
          className="mt-5 grid min-w-0 gap-3 border-t border-border pt-4"
        >
          <label>
            {t("column")}
            <select
              value={destination}
              className={field}
              onChange={(e) => setDestination(e.target.value)}
            >
              {data.columns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <MoveMenu
            key={destination}
            task={task}
            data={data}
            destination={destination}
            submit={submit}
            t={t}
          />
          <Button
            variant="secondary"
            onClick={() =>
              submit(
                task.archived_at ? "task.restore" : "task.archive",
                task.id,
                { version: task.version },
              )
            }
          >
            {task.archived_at ? t("restore") : t("archive")}
          </Button>
        </fieldset>
      )}
      {task&&data&&<Collaboration data={data} task={task.id} members={members} submit={submit} locked={readOnly||busy}/>}
      {!readOnly && (task || col) && (
        <Button
          className="mt-4"
          disabled={busy}
          variant="destructive"
          onClick={() => {
            if (confirm(t("confirm")))
              submit(task ? "task.delete" : "column.delete", state.id!, {
                version: task?.version,
              });
          }}
        >
          {t("remove")}
        </Button>
      )}
      {busy && <p role="status">{t("pending")}</p>}
      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error}
        </p>
      )}
      {error === t("conflict") && (
        <Button variant="secondary" onClick={() => location.reload()}>
          {t("refresh")}
        </Button>
      )}
    </dialog>
  );
}

function MoveMenu({
  task,
  data,
  destination,
  submit,
  t,
}: {
  task: Card;
  data: Snapshot;
  destination: string;
  submit: Submit;
  t: Translate;
}) {
  const [before, setBefore] = useState("");
  return (
    <>
      <label>
        {t("before")}
        <select
          className={field}
          value={before}
          onChange={(e) => setBefore(e.target.value)}
        >
          <option value="">{t("end")}</option>
          {data.tasks
            .filter(
              (x) =>
                x.id !== task.id &&
                x.column_id === destination &&
                !x.archived_at,
            )
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.title}
              </option>
            ))}
        </select>
      </label>
      <Button
        variant="secondary"
        onClick={() =>
          submit("task.move", task.id, {
            version: task.version,
            columnId: destination,
            before: before || null,
          })
        }
      >
        {t("move")}
      </Button>
    </>
  );
}
