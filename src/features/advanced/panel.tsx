"use client";

import { useActionState, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { field, panel, useOnline } from "@/features/workspaces/forms";
import { mutateAdvanced, type AdvancedResult } from "./actions";

type Config = {
  templates: { id: string; name: string }[];
  dependencies: { task_id: string; prerequisite_id: string }[];
  recurrence: { task_id: string; interval_days: number; next_on: string }[];
};
type Task = { id: string; title: string; done: boolean; archived: boolean };
type Context = { ws: string; actor: string; locale: "id" | "en" };

function Operation({ ctx, operation, title, children, record, prerequisite }: {
  ctx: Context; operation: string; title: string; children?: ReactNode; record?: string; prerequisite?: string;
}) {
  const [state, action, pending] = useActionState(mutateAdvanced, "ready" as AdvancedResult);
  const requestId = useRef("");
  const online = useOnline();
  const t = (id: string, en: string) => ctx.locale === "id" ? id : en;
  const messages = {
    ready: "",
    saved: t("Tersimpan.", "Saved."),
    invalid: t("Periksa isian. Nama yang sama dan dependensi berulang tidak dapat ditambahkan.", "Check the fields. Duplicate names and circular dependencies are unavailable."),
    denied: t("Akses atau fitur sudah tidak tersedia.", "Access or this feature is no longer available."),
    failed: t("Perubahan gagal disimpan. Coba lagi.", "Could not save changes. Try again."),
  };
  return <form className="grid min-w-0 gap-2" action={(form) => {
    if (operation === "use") {
      requestId.current ||= crypto.randomUUID();
      form.set("request", requestId.current);
    }
    action(form);
  }}>
    <input type="hidden" name="workspace" value={ctx.ws} />
    <input type="hidden" name="actor" value={ctx.actor} />
    <input type="hidden" name="operation" value={operation} />
    {record && <input type="hidden" name="record" value={record} />}
    {prerequisite && <input type="hidden" name="prerequisite" value={prerequisite} />}
    <fieldset disabled={pending || !online} className="grid min-w-0 gap-2">
      {children}
      <Button type="submit" variant="secondary" className="w-fit max-w-full whitespace-normal">{pending ? t("Menyimpan…", "Saving…") : title}</Button>
    </fieldset>
    {state !== "ready" && <p role="status" className="text-sm">{messages[state]}</p>}
  </form>;
}

export function AdvancedPanel({ ctx, features, config, tasks, canManage, canWrite }: {
  ctx: Context; features: string[]; config: Config; tasks: Task[]; canManage: boolean; canWrite: boolean;
}) {
  const online = useOnline();
  const t = (id: string, en: string) => ctx.locale === "id" ? id : en;
  const live = tasks.filter((task) => !task.archived);
  const taskMap = new Map(tasks.map((task) => [task.id, task]));
  const title = (id: string) => taskMap.get(id)?.title ?? t("Tugas tidak tersedia", "Task unavailable");
  const taskSelect = (name: "record" | "prerequisite", label: string) => <label>{label}
    <select className={field} name={name} required defaultValue="">
      <option value="" disabled>{t("Pilih tugas", "Choose a task")}</option>
      {live.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
    </select>
  </label>;
  return <>
    {!online && <p role="status" className="text-warning">{t("Sambungkan kembali untuk mengubah pengaturan.", "Reconnect to change settings.")}</p>}
    {features.includes("templates") && canManage && <section className={panel}>
      <h2 className="text-xl font-semibold">{t("Templat ruang kustom", "Custom workspace templates")}</h2>
      <p>{t("Simpan ikon dan pilihan modul ruang ini untuk digunakan lagi.", "Save this workspace’s icon and module choices for reuse.")}</p>
      <Operation ctx={ctx} operation="save" title={t("Simpan templat", "Save template")}>
        <label>{t("Nama templat", "Template name")}<Input name="title" required maxLength={100} /></label>
      </Operation>
      {config.templates.map((template) => <div key={template.id} className="grid gap-3 border-t border-border pt-4">
        <h3 className="font-semibold">{template.name}</h3>
        <Operation ctx={ctx} operation="use" record={template.id} title={t("Buat dari templat ini", "Create from this template")}>
          <label>{t("Nama ruang baru", "New workspace name")}<Input name="title" required maxLength={100} /></label>
        </Operation>
        <Operation ctx={ctx} operation="remove" record={template.id} title={t("Hapus templat", "Remove template")} />
      </div>)}
    </section>}
    {features.includes("dependencies") && <section className={panel}>
      <h2 className="text-xl font-semibold">{t("Dependensi tugas", "Task dependencies")}</h2>
      {canWrite && live.length >= 2 && <Operation ctx={ctx} operation="depend" title={t("Tambah dependensi", "Add dependency")}>
        {taskSelect("record", t("Tugas", "Task"))}
        {taskSelect("prerequisite", t("Prasyarat", "Prerequisite"))}
      </Operation>}
      {config.dependencies.length === 0 && <p>{t("Belum ada dependensi.", "No dependencies yet.")}</p>}
      {config.dependencies.map((edge) => <div key={edge.task_id + edge.prerequisite_id} className="grid gap-2 border-t border-border pt-3">
        <p><strong>{title(edge.task_id)}</strong> · {t("Prasyarat", "Prerequisite")} {title(edge.prerequisite_id)}
          {" · "}{taskMap.get(edge.prerequisite_id)?.done ? t("Selesai", "Complete") : t("Belum selesai", "Incomplete")}</p>
        {canWrite && taskMap.has(edge.task_id) && <Operation ctx={ctx} operation="unlink" record={edge.task_id}
          prerequisite={edge.prerequisite_id} title={t("Hapus dependensi", "Remove dependency")} />}
      </div>)}
    </section>}
    {features.includes("recurrence") && <section className={panel}>
      <h2 className="text-xl font-semibold">{t("Tugas berulang", "Recurring tasks")}</h2>
      {canWrite && live.length > 0 && <Operation ctx={ctx} operation="repeat" title={t("Simpan jadwal", "Save schedule")}>
        {taskSelect("record", t("Tugas sumber", "Source task"))}
        <label>{t("Tanggal berikutnya", "Next date")}<Input name="start" type="date" required /></label>
        <label>{t("Ulangi setiap (hari)", "Repeat every (days)")}<Input name="days" type="number" min={1} max={365} defaultValue={7} required /></label>
      </Operation>}
      {config.recurrence.length === 0 && <p>{t("Belum ada jadwal.", "No schedules yet.")}</p>}
      {config.recurrence.map((rule) => <div key={rule.task_id} className="grid gap-2 border-t border-border pt-3">
        <p><strong>{title(rule.task_id)}</strong> · {rule.next_on} · {t("Setiap", "Every")} {rule.interval_days} {t("hari", "days")}</p>
        {canWrite && taskMap.has(rule.task_id) && <Operation ctx={ctx} operation="stop" record={rule.task_id}
          title={t("Hentikan jadwal", "Stop schedule")} />}
      </div>)}
    </section>}
  </>;
}
