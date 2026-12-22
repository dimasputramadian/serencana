import React from "react";
import { ReceiptInput } from "../finance/receipt-input";
import { ProductivityPanel } from "../productivity/panel";
import { Expenses } from "../finance/dashboard";
import { createRoot } from "react-dom/client";
import { activeAccount, database, enqueue, type Local } from "./store";
import type { Download, Mutation } from "./projection";
const root = createRoot(document.getElementById("workspace")!);
const id =
  (document.cookie.match(/(?:^|; )serencana_locale=(en|id)/)?.[1] ??
    navigator.language.slice(0, 2)) !== "en";
const actor = activeAccount();
function unlocked() {
  return (
    actor &&
    actor === activeAccount() &&
    document.cookie.split("; ").includes("serencana_offline_actor=" + actor) &&
    /(^|; )sb-[^;]+-auth-token(\.\d+)?=/.test(document.cookie)
  );
}
function lockView() {
  root.render(null);
  document.body.style.display = "";
  document.querySelector("main")?.removeAttribute("hidden");
}
async function refresh() {
  if (!actor || !unlocked()) {
    lockView();
    return;
  }
  const rows = await database(actor)
    .metadata.where("key")
    .startsWith("download:")
    .toArray();
  const data = rows.map((r) => (JSON.parse(r.valueJson) as Local).view);
  if (!unlocked() || !data.length) return lockView();
  document.body.style.display = "block";
  document.querySelector("main")?.setAttribute("hidden", "");
  root.render(
    <div style={{ maxWidth: 780, margin: "auto", padding: 16 }}>
      <style>
        {
          "*{box-sizing:border-box}form,label{display:grid;gap:.3rem}form{margin:1rem 0}button,input,select,textarea{padding:.65rem;margin:.25rem;background:#272D3D;color:inherit;border:1px solid #756657;border-radius:.5rem;max-width:95%} article{padding:1rem;background:#1B1F2B;margin-bottom:1rem;border-radius:1rem;overflow-wrap:anywhere}"
        }
      </style>
      <p>
        {id
          ? "Luring · Buka ruang saat terhubung untuk menyinkronkan"
          : "Offline · Open workspace online to sync"}
      </p>
      {data.map((d) => (
        <Workspace key={d.id} d={d} />
      ))}
    </div>,
  );
}
async function queue(cmd: Mutation) {
  try {
    if (!unlocked()) throw Error();
    await enqueue(cmd);
    await refresh();
  } catch {
    alert(id ? "Gagal menyimpan" : "Unable to save");
  }
}
window.addEventListener("focus", () => {
  if (!unlocked()) lockView();
  else void refresh();
});
if (typeof BroadcastChannel !== "undefined")
  new BroadcastChannel("serencana-data").onmessage = () => void refresh();
window.addEventListener("storage", () => {
  if (!unlocked()) location.reload();
});
window.addEventListener("online", () => location.reload());
window.addEventListener("pageshow", () => void refresh());
void refresh();
import { Checklist } from "../logistics/list";
function Workspace({ d }: { d: Download }) {
  const edit =
    !d.archived &&
    d.members.some((m) => m.user_id === actor && m.role !== "viewer");
  return (
    <section>
      <h1>{d.name}</h1>
      {(["notes", "calendar", "budget"] as const)
        .filter((mode) => d.enabled.includes(mode))
        .map((mode) => (
          <ProductivityPanel
            key={mode}
            data={d}
            actor={actor!}
            mode={mode}
            id={id}
            blocked={!edit || mode !== "notes"}
            send={async (cmd) => {
              if (!unlocked()) throw Error();
              await enqueue(cmd);
              await refresh();
            }}
          />
        ))}
      {d.enabled.includes("finance") && (
        <Expenses
          data={d}
          actor={actor!}
          id={id}
          online={false}
          offlineReceipt={(expense) => (
            <ReceiptInput
              actor={actor!}
              id={id}
              ws={d.id}
              expense={expense.id}
              send={async (cmd, file) => {
                if (!unlocked()) throw Error();
                await enqueue(cmd, file);
                await refresh();
              }}
            />
          )}
          blocked={!edit}
          send={async (cmd) => {
            if (!unlocked()) throw Error();
            await enqueue(cmd);
            await refresh();
          }}
        />
      )}
      {d.enabled.includes("logistics") && (
        <Checklist
          data={d}
          id={id}
          actor={actor!}
          blocked={!edit}
          send={async (cmd) => {
            if (!unlocked()) throw Error();
            await enqueue(cmd);
            await refresh();
          }}
        />
      )}
      {d.boards.map((s) => {
        const send = (
          action: import("../boards/model").Action,
          entityId: string,
          payload: Record<string, unknown>,
        ) =>
          queue({
            operationId: crypto.randomUUID(),
            workspaceId: d.id,
            boardId: s.board.id,
            baseVersion: s.board.version,
            accountId: actor!,
            entityId,
            action,
            payload,
          });
        return (
          <article key={s.board.id}>
            <h2>{s.board.name}</h2>
            {s.columns.map((c) => (
              <section key={c.id}>
                <h3>{c.name}</h3>
                {s.tasks
                  .filter((t) => !t.archived_at && t.column_id === c.id)
                  .map((t) => (
                    <details key={t.id}>
                      <summary>{t.title}</summary>
                      <p>
                        {t.description} {t.due_date}
                      </p>
                      {edit && (
                        <>
                          <button
                            onClick={() => {
                              const name = prompt(
                                id ? "Judul" : "Title",
                                t.title,
                              )?.trim();
                              if (name)
                                void send("task.edit", t.id, {
                                  name,
                                  description: t.description,
                                  priority: t.priority,
                                  start: t.start_date,
                                  due: t.due_date,
                                  members: t.members,
                                  labels: t.labels,
                                  version: t.version,
                                });
                            }}
                          >
                            {id ? "Sunting" : "Edit"}
                          </button>
                          <select
                            aria-label={id ? "Kolom" : "Column"}
                            value={c.id}
                            onChange={(e) =>
                              send("task.move", t.id, {
                                columnId: e.target.value,
                                version: t.version,
                              })
                            }
                          >
                            {s.columns.map((x) => (
                              <option value={x.id} key={x.id}>
                                {x.name}
                              </option>
                            ))}
                          </select>
                        </>
                      )}
                      {s.checks
                        ?.filter((x) => x.task_id === t.id)
                        .map((x) => (
                          <label key={x.id}>
                            <input
                              disabled={!edit}
                              type="checkbox"
                              checked={x.done}
                              onChange={() =>
                                send("check.toggle", x.id, {
                                  taskId: t.id,
                                  version: x.version,
                                  done: !x.done,
                                })
                              }
                            />
                            {x.title}
                          </label>
                        ))}
                      {s.comments
                        ?.filter((x) => x.task_id === t.id)
                        .map((x) => (
                          <p key={x.id}>{x.body}</p>
                        ))}
                      {edit && (
                        <button
                          onClick={() => {
                            const text = prompt(
                              id ? "Komentar" : "Comment",
                            )?.trim();
                            if (text)
                              void send("comment.add", crypto.randomUUID(), {
                                taskId: t.id,
                                text,
                                mentions: [],
                              });
                          }}
                        >
                          {id ? "Komentar" : "Comment"}
                        </button>
                      )}
                    </details>
                  ))}
                {edit && (
                  <button
                    onClick={() => {
                      const name = prompt(id ? "Judul" : "Title")?.trim();
                      if (name)
                        void send("task.create", crypto.randomUUID(), {
                          name,
                          columnId: c.id,
                          priority: 1,
                          members: [],
                          labels: [],
                        });
                    }}
                  >
                    {id ? "Tambah tugas" : "Add task"}
                  </button>
                )}
              </section>
            ))}
          </article>
        );
      })}
    </section>
  );
}
