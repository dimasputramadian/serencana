import { randomUUID as uuid } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Snapshot } from "@/features/boards/model";
import { between } from "@/features/boards/domain/rank";

// Ephemeral PostgreSQL with local substitutes for Supabase roles and JWT identity.
const db = new PGlite();
const users = [uuid(), uuid(), uuid(), uuid(), uuid()];
const [owner, admin, member, viewer, outsider] = users as [
  string,
  string,
  string,
  string,
  string,
];
const board = uuid(),
  second = uuid(),
  task = uuid(),
  label = uuid();
let ws: string,
  foreign: string,
  col: string,
  done: string,
  peer: string,
  manager: string;
async function scalar<T = string>(sql: string, params: unknown[] = []) {
  return (await db.query<{ value: T }>("select " + sql + " as value", params))
    .rows[0]!.value;
}
let accountId: string;
async function login(id: string) {
  accountId = id;
  await db.exec("reset role; set role authenticated");
  await scalar("set_config('test.actor',$1,false)", [id]);
}
const snapshot = () => scalar<Snapshot>("board_snapshot($1,$2)", [ws, board]);
const send = (
  action: string,
  entityId: string,
  baseVersion: number,
  payload: object = {},
  boardId: string = board,
  operationId: string = uuid(),
) =>
  scalar("board_write($1::jsonb)", [
    JSON.stringify({
      accountId,
      workspaceId: ws,
      boardId,
      action,
      entityId,
      operationId,
      baseVersion,
      payload,
    }),
  ]);
const denied = { code: "42501" };
describe.sequential("Phase 04 PostgreSQL", () => {
  it("gates snapshots and channel topics and rejects swapped actors", async () => {
    await login(outsider);
    await scalar("set_config('test.topic',$1,false)", ["workspace:" + ws]);
    expect(await scalar("workspace_topic()")).toBe(false);
    expect(await scalar("workspace_download($1)", [ws])).toBeNull();
    await login(owner);
    expect(await scalar("workspace_topic()")).toBe(true);
    expect(await scalar("workspace_download($1)->>'id'", [ws])).toBe(ws);
    await expect(
      scalar("board_write($1)", [JSON.stringify({ accountId: member })]),
    ).rejects.toMatchObject(denied);
  });
  beforeAll(async () => {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
      create schema auth; create schema realtime; create table realtime.messages(extension text);create function realtime.topic() returns text language sql as $$select current_setting('test.topic',true)$$;create publication supabase_realtime;
      create schema storage;
      create table storage.objects(bucket_id text,name text,owner_id text);
      alter table storage.objects enable row level security;
      grant usage on schema storage to authenticated;
      grant insert,select on storage.objects to authenticated;
      create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$select current_setting('test.actor',true)::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select case when current_setting('test.amr',true)='yes' then jsonb_build_object('amr',jsonb_build_array(jsonb_build_object('method','password','timestamp',floor(extract(epoch from now()))))) else '{}'::jsonb end$$;
      grant usage on schema auth to authenticated;`);
    for (const file of readdirSync("supabase/migrations")
      .sort()
      .filter(
        (x) =>
          /phase(?:0[23456789]|10|11|12|14|15).*sql$/.test(x) &&
          !x.includes("avatars"),
      )) {
      await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
    }
    for (const id of users)
      await db.query("insert into auth.users values($1,$2,'{}')", [
        id,
        id + "@example.com",
      ]);
    await login(owner);
    ws = await scalar("create_workspace('Alpha')");
    foreign = await scalar("create_workspace('Beta')");
    await db.exec("reset role");
    for (const [i, role] of ["admin", "member", "viewer"].entries()) {
      await db.query(
        "insert into workspace_members(workspace_id,user_id,role) values ($1,$2,$3)",
        [ws, users[i + 1], role],
      );
    }
    peer = await scalar("(select id from workspace_members where user_id=$1)", [
      member,
    ]);
    manager = await scalar(
      "(select id from workspace_members where user_id=$1)",
      [admin],
    );
    await login(owner);
  });
  afterAll(async () => {
    await db.close();
  });

  it("creates boards atomically and restricts column management", async () => {
    await login(member);
    await expect(
      send("board.create", board, 0, { name: "X" }),
    ).rejects.toMatchObject(denied);
    await login(admin);
    await send("board.create", board, 0, { name: "Board" }, board);
    await send(
      "board.create",
      second,
      0,
      { name: "Lain", locale: "id" },
      second,
    );
    const s = await snapshot();
    expect(s.columns.map((c) => c.name)).toEqual([
      "To Do",
      "In Progress",
      "Done",
    ]);
    col = s.columns[0]!.id;
    done = s.columns[2]!.id;
    const extra = uuid();
    await send("column.create", extra, 1, { name: "Review", completed: false });
    await send("column.move", extra, 2, { before: col });
    expect((await snapshot()).columns[0]?.id).toBe(extra);
    await send("column.edit", extra, 3, { name: "QA", completed: true });
    await send("column.delete", extra, 4);
    await login(member);
    await expect(send("column.delete", col, 5)).rejects.toMatchObject(denied);
  });

  it("rejects cross-board columns, tenant injection and invalid dates with full rollback", async () => {
    const other = await scalar<Snapshot>("board_snapshot($1,$2)", [ws, second]);
    await login(owner);
    const alien = await scalar(
      "(select id from workspace_members where workspace_id=$1)",
      [foreign],
    );
    await login(member);
    await send("label.create", label, 5, { name: "Review" });
    const payload = {
      name: "Book",
      columnId: col,
      members: [peer, manager],
      labels: [label],
      priority: 2,
    };
    for (const invalid of [
      { columnId: other.columns[0]!.id },
      { members: [alien] },
      { labels: [uuid()] },
      { start: "2026-12-02", due: "2026-12-01" },
    ]) {
      await expect(
        send("task.create", task, 6, { ...payload, ...invalid }),
      ).rejects.toMatchObject({ code: expect.stringMatching(/^(22|23)/) });
    }
    expect((await snapshot()).tasks).toHaveLength(0);
    const key = uuid();
    await send("task.create", task, 6, payload, board, key);
    await send("task.create", task, 6, payload, board, key);
    await expect(
      send("task.create", task, 6, { ...payload, name: "Changed" }, board, key),
    ).rejects.toMatchObject({ code: "22023" });
    const s = await snapshot();
    expect(s.tasks[0]?.position).toBe(between());
    expect(s.tasks[0]?.members).toHaveLength(2);
    expect(s.tasks[0]?.labels).toEqual([label]);
    expect(await scalar("my_board_tasks()")).toHaveLength(1);
  });

  it("enforces RLS on all six tables, denies direct writes, viewer and outsider commands", async () => {
    for (const user of [viewer, outsider]) {
      await login(user);
      for (const table of [
        "tasks",
        "task_labels",
        "task_assignees",
        "board_columns",
        "boards",
        "labels",
      ]) {
        const rows = await db.query("select * from " + table);
        expect(rows.rows.length > 0).toBe(user === viewer);
        await expect(db.exec("delete from " + table)).rejects.toMatchObject(
          denied,
        );
      }
      await expect(
        send("task.delete", task, 7, { version: 1 }),
      ).rejects.toMatchObject(denied);
    }
    await db.exec("reset role;set role anon");
    await expect(db.exec("select * from tasks")).rejects.toMatchObject(denied);
    await login(admin);
    await expect(send("column.delete", col, 7)).rejects.toMatchObject({
      code: "23503",
    });
  });

  it("isolates logistics links and checks receipts, stale versions, permissions and soft delete", async () => {
    await login(owner);
    await scalar(
      "save_workspace($1,1,'edit','Alpha','','custom','home','{board,logistics}')",
      [ws],
    );
    const other = await scalar(
      "(select id from workspace_members where workspace_id=$1)",
      [foreign],
    );
    const entityId = uuid(),
      operationId = uuid();
    const payload = {
      name: "Tent",
      category: "Gear",
      quantity: 1,
      unit: "pcs",
      status: "pending",
      notes: "",
      task_id: task,
      pic_id: peer,
      estimated_idr: 160000,
    };
    const write = (
      changes: object = {},
      baseVersion = 0,
      op = uuid(),
      action = baseVersion ? "edit" : "create",
      workspaceId = ws,
    ) =>
      scalar("logistics_write($1)", [
        JSON.stringify({
          accountId,
          workspaceId,
          entityId,
          operationId: op,
          baseVersion,
          action: "logistics." + action,
          payload: { ...payload, ...changes },
        }),
      ]);
    await expect(write({}, 0, uuid(), "create", foreign)).rejects.toMatchObject(
      denied,
    );
    await scalar(
      "save_workspace($1,1,'edit','Beta','','custom','home','{logistics}')",
      [foreign],
    );
    await expect(write({}, 0, uuid(), "create", foreign)).rejects.toMatchObject(
      { code: "22023" },
    );
    await expect(
      write({ pic_id: null }, 0, uuid(), "create", foreign),
    ).rejects.toMatchObject({ code: "22023" });
    await login(member);
    for (const change of [
      { pic_id: other },
      { estimated_idr: 1.5 },
      { quantity: 0 },
      { status: "invalid" },
    ])
      await expect(write(change)).rejects.toThrow();
    expect(await write({}, 0, operationId)).toBe(entityId);
    expect(await write({}, 0, operationId)).toBe(entityId);
    await expect(write({ quantity: 2 }, 0, operationId)).rejects.toMatchObject({
      code: "22023",
    });
    await write({ status: "ready" }, 1);
    await expect(write({}, 1)).rejects.toMatchObject({ code: "40001" });
    await login(viewer);
    expect(
      await scalar("workspace_download($1)->'items'->0->>'status'", [ws]),
    ).toBe("ready");
    await expect(write({}, 2)).rejects.toMatchObject(denied);
    await expect(
      db.exec("delete from public.logistics_items"),
    ).rejects.toMatchObject(denied);
    await login(outsider);
    expect(await scalar("(select count(*)::int from logistics_items)")).toBe(0);
    await expect(write({}, 2)).rejects.toMatchObject(denied);
    await login(admin);
    await write({}, 2, uuid(), "delete");
    expect(await scalar("(select count(*)::int from logistics_items)")).toBe(0);
  });
  it("checks reply scope, recipient privacy, membership, private files and immutable activity", async () => {
    await login(member);
    const root = uuid(),
      file = uuid(),
      check = uuid();
    await send("check.add", check, 7, {
      taskId: task,
      text: "Gear",
      memberId: manager,
    });
    await send("check.toggle", check, 7, {
      taskId: task,
      done: true,
      version: 1,
    });
    await send("comment.add", root, 7, {
      taskId: task,
      text: "Hello",
      mentions: [manager, manager],
    });
    await expect(
      send("comment.add", uuid(), 7, {
        taskId: task,
        text: "Bad",
        parent: uuid(),
      }),
    ).rejects.toMatchObject({ code: "23503" });
    expect(
      (await db.query("select * from notifications where kind='mention'")).rows,
    ).toHaveLength(0);
    const path = ws + "/task/" + task + "/" + file + "-tent.png";
    await db.query(
      "insert into storage.objects values('workspace-files',$1,auth.uid()::text)",
      [path],
    );
    await send("file.add", file, 7, { taskId: task, path, name: "tent.png" });
    await login(admin);
    expect(
      (await db.query("select * from notifications where kind='mention'")).rows,
    ).toHaveLength(1);
    await send("comment.add", uuid(), 7, {
      taskId: task,
      text: "Reply",
      parent: root,
    });
    expect((await snapshot()).comments).toHaveLength(2);
    expect((await snapshot()).checks?.[0]?.done).toBe(true);
    expect((await db.query("select * from storage.objects")).rows).toHaveLength(
      1,
    );
    await expect(db.exec("delete from activity_logs")).rejects.toMatchObject(
      denied,
    );
    await login(outsider);
    expect((await db.query("select * from storage.objects")).rows).toHaveLength(
      0,
    );
    await login(admin);
  });

  it("serializes competing move intents and rejects stale edits", async () => {
    const intents = await Promise.allSettled(
      [done, col].map((columnId) =>
        send("task.move", task, 7, { columnId, version: 1 }),
      ),
    );
    expect(intents.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(intents.find((r) => r.status === "rejected")).toMatchObject({
      reason: { code: "40001" },
    });
    expect((await snapshot()).tasks[0]?.column_id).toBe(done);
    expect(await scalar("my_board_tasks()")).toHaveLength(0);
    await expect(
      send("task.edit", task, 8, { version: 1 }),
    ).rejects.toMatchObject({ code: "40001" });
    await send("task.edit", task, 8, {
      version: 2,
      name: "New",
      priority: 3,
      members: [peer],
      labels: [],
    });
    await send("task.archive", task, 9, { version: 3 });
    expect((await snapshot()).tasks[0]?.archived_at).toBeTruthy();
    await send("task.restore", task, 10, { version: 4 });
    await send("task.delete", task, 11, { version: 5 });
    expect((await snapshot()).tasks).toHaveLength(0);
    await expect(
      send("task.restore", task, 12, { version: 6 }),
    ).rejects.toMatchObject({ code: "40001" });
  });

  it("redistributes exhausted ranks and preserves the requested neighbor", async () => {
    await login(owner);
    const other = await scalar<Snapshot>("board_snapshot($1,$2)", [ws, second]);
    const first = other.columns[0]!.id;
    await db.exec("reset role");
    await db.query(
      "update board_columns set position=repeat('0',31)||'1' where id=$1",
      [first],
    );
    await login(owner);
    const added = uuid();
    await send(
      "column.create",
      added,
      1,
      { name: "First", before: first, completed: false },
      second,
    );
    const after = await scalar<Snapshot>("board_snapshot($1,$2)", [ws, second]);
    expect(after.columns.map((c) => c.id)).toEqual([
      added,
      ...other.columns.map((c) => c.id),
    ]);
    expect(new Set(after.columns.map((c) => c.position)).size).toBe(4);
  });

  it("checks allocations, idempotency, isolation, linked references and lifecycle", async () => {
    await login(owner);
    const room = await scalar("create_workspace('Ledger')");
    await scalar(
      "save_workspace($1,1,'edit','Ledger','','custom','home','{finance}')",
      [room],
    );
    await db.exec("reset role");
    for (const [id, role] of [
      [member, "member"],
      [admin, "admin"],
      [viewer, "viewer"],
    ])
      await db.query(
        "insert into workspace_members(workspace_id,user_id,role) values ($1,$2,$3)",
        [room, id, role],
      );
    const mid = (user: string) =>
      scalar(
        "(select id from workspace_members where workspace_id=$1 and user_id=$2)",
        [room, user],
      );
    const a = await mid(owner),
      b = await mid(member),
      c = await mid(admin);
    await login(owner);
    const eid = uuid(),
      key = uuid();
    const payload = {
      title: "Trip",
      amount_idr: 100001,
      category: "Gear",
      spent_on: "2026-12-21",
      payer_id: a,
      mode: "weighted",
      shares: [
        { member_id: b, input: 1 },
        { member_id: c, input: 2 },
      ],
    };
    const expense = (
      changes: object = {},
      action = "create",
      baseVersion = 0,
      operationId = uuid(),
      entityId = eid,
    ) =>
      scalar("record_expense_with_splits($1)", [
        JSON.stringify({
          workspaceId: room,
          accountId,
          operationId,
          action: "expense." + action,
          baseVersion,
          entityId,
          payload: { ...payload, ...changes },
        }),
      ]);
    const info = () =>
      scalar<import("@/features/sync/projection").Download>(
        "workspace_download($1)",
        [room],
      );
    for (const invalid of [
      { amount_idr: -1 },
      { amount_idr: 1.2 },
      { payer_id: peer },
      { mode: "exact" },
      { shares: [] },
      { shares: [payload.shares[0], payload.shares[0]] },
      { task_id: task },
      { logistics_item_id: uuid() },
    ])
      await expect(expense(invalid)).rejects.toThrow();
    expect((await info()).expenses).toHaveLength(0);
    await expense({}, "create", 0, key);
    await expense({}, "create", 0, key);
    await expect(
      expense({ amount_idr: 21 }, "create", 0, key),
    ).rejects.toThrow();
    expect(
      (await info()).expenses![0]!.shares.map((x) => x.amount_idr).sort(),
    ).toEqual([33334, 66667]);
    await expect(expense({ mode: "exact" }, "edit", 1)).rejects.toThrow();
    expect((await info()).expenses![0]!.version).toBe(1);
    await expect(
      scalar("save_workspace($1,2,'archive')", [room]),
    ).rejects.toThrow();
    await expect(
      scalar("remove_workspace_member($1,$2)", [room, b]),
    ).rejects.toThrow();
    await login(outsider);
    expect(await info()).toBeNull();
    await login(viewer);
    await expect(
      expense({}, "create", 0, uuid(), uuid()),
    ).rejects.toMatchObject(denied);
    await login(member);
    await expect(expense({}, "void", 1)).rejects.toMatchObject(denied);
    await expect(db.exec("delete from public.expenses")).rejects.toMatchObject(
      denied,
    );
    await login(owner);
    await expense(
      { mode: "selected", shares: [{ member_id: b, input: 1 }] },
      "edit",
      1,
    );
    await expect(expense({}, "void", 1)).rejects.toMatchObject({
      code: "40001",
    });
    // settlement scenarios
    await expense({}, "void", 2);
    expect((await info()).expenses![0]!.voided).toBe(true);
    const debt = uuid(),
      sid = uuid();
    await expense(
      {
        mode: "exact",
        amount_idr: 100,
        shares: [{ member_id: b, input: 100 }],
      },
      "create",
      0,
      uuid(),
      debt,
    );
    const pay = (
      action: string,
      baseVersion: number,
      amount = 60,
      entityId = sid,
      op = uuid(),
    ) =>
      scalar("settlement_write($1)", [
        JSON.stringify({
          accountId,
          workspaceId: room,
          operationId: op,
          entityId,
          baseVersion,
          action: "settlement." + action,
          payload: { recipient_id: a, amount_idr: amount },
        }),
      ]);
    const receipt = uuid() + "-file.pdf",
      receiptPath = room + "/expense/" + debt + "/" + receipt;
    await db.query(
      "insert into storage.objects values('workspace-files',$1,auth.uid()::text)",
      [receiptPath],
    );
    await scalar("link_receipt($1,$2,$3)", [room, debt, receipt]);
    const visible = (path: string) =>
      scalar("(select count(*)::int from storage.objects where name=$1)", [
        path,
      ]);
    expect(await visible(receiptPath)).toBe(1);
    await login(viewer);
    expect(await visible(receiptPath)).toBe(0);
    await login(outsider);
    expect(await visible(receiptPath)).toBe(0);
    await login(owner);
    await scalar("payment_details($1,$2,'test bank')", [room, a]);
    await login(member);
    await scalar("set_config('test.amr','yes',false)");
    await expect(
      scalar("erase_account($1,$2)", [member, member + "@example.com"]),
    ).rejects.toMatchObject({ code: "23514" });
    await scalar("set_config('test.amr','no',false)");
    const revision = (await info()).ledger!;
    await expect(pay("propose", revision, 101)).rejects.toThrow();
    await pay("propose", revision);
    expect(await scalar("payment_details($1,$2)", [room, a])).toBe("test bank");
    expect(JSON.stringify(await info())).not.toContain("test bank");
    await login(admin);
    await expect(
      scalar("payment_details($1,$2)", [room, a]),
    ).rejects.toMatchObject(denied);
    await expect(pay("submit", 1)).rejects.toMatchObject(denied);
    await login(member);
    const proof = uuid() + "-file.png",
      proofPath = room + "/settlement/" + sid + "/" + proof;
    await db.query(
      "insert into storage.objects values('workspace-files',$1,auth.uid()::text)",
      [proofPath],
    );
    await scalar("link_proof($1,$2,$3)", [room, sid, proof]);
    await login(admin);
    expect(await visible(proofPath)).toBe(0);
    await login(owner);
    expect(await visible(proofPath)).toBe(1);
    await login(member);
    await pay("submit", 1);
    await expect(pay("confirm", 2)).rejects.toMatchObject(denied);
    await expect(pay("reject", 2)).rejects.toMatchObject(denied);
    await expect(
      pay("propose", (await info()).ledger!, 60, uuid()),
    ).rejects.toThrow();
    await login(owner);
    await expect(expense({}, "void", 1, uuid(), debt)).rejects.toMatchObject(
      denied,
    );
    const confirmation = uuid();
    await pay("confirm", 2, 60, sid, confirmation);
    await pay("confirm", 2, 60, sid, confirmation);
    await expect(pay("confirm", 2)).rejects.toMatchObject(denied);
    await login(member);
    await expect(
      pay("propose", (await info()).ledger!, 41, uuid()),
    ).rejects.toThrow();
    for (const action of ["cancel", "reject", "confirm"]) {
      const id = uuid();
      await login(member);
      await pay("propose", (await info()).ledger!, 40, id);
      await pay("submit", 1, 40, id);
      if (action !== "cancel") await login(owner);
      await pay(action, 2, 40, id);
    }
    const ledger = await info();
    expect(
      ledger.settlements!.filter((s) => s.status === "confirmed"),
    ).toHaveLength(2);
    await scalar("save_workspace($1,2,'archive')", [room]);
  });
  it("enforces database grants, reauthentication, ownership and financial retention", async () => {
    await login(owner);
    await expect(
      scalar("erase_account($1,$2)", [owner, owner + "@example.com"]),
    ).rejects.toMatchObject(denied);
    await scalar("set_config('test.amr','yes',false)");
    await expect(
      scalar("erase_account($1,$2)", [owner, owner + "@example.com"]),
    ).rejects.toMatchObject({ code: "23514" });
    expect(await scalar("account_export()->'memberships' is not null")).toBe(
      true,
    );
    for (const table of [
      "finance_audit",
      "expense_splits",
      "settlements",
      "payment_methods",
      "account_erasure_jobs",
    ]) {
      await expect(
        db.exec("delete from public." + table),
      ).rejects.toMatchObject(denied);
    }
    await expect(scalar("finance_actor('{}')")).rejects.toMatchObject(denied);
    await login(outsider);
    await expect(
      scalar("erase_account($1,$2)", [owner, owner + "@example.com"]),
    ).rejects.toMatchObject(denied);
    await scalar("erase_account($1,$2)", [outsider, outsider + "@example.com"]);
    expect(await scalar("account_active()")).toBe(false);
    expect(await scalar("account_export()")).toBeNull();
    await db.exec("reset role");
    expect(
      await scalar(
        "(select count(*)::int from account_erasure_jobs where user_id=$1)",
        [outsider],
      ),
    ).toBe(1);
    await db.query(
      "update auth.users set email='changed@example.com' where id=$1",
      [outsider],
    );
    expect(
      await scalar("(select email from profiles where id=$1)", [outsider]),
    ).toBe("");
    expect(
      await scalar(
        "(select count(*)::int from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r' and not relrowsecurity)",
      ),
    ).toBe(0);
    await db.exec("set role anon");
    await expect(scalar("account_export()")).rejects.toMatchObject(denied);
    await expect(scalar("settlement_write('{}')")).rejects.toMatchObject(
      denied,
    );
    await login(owner);
  });
  it("versions shared notes and blocks writes outside the workspace", async () => {
    await login(owner);
    const room = await scalar("create_workspace('Notes')");
    await scalar(
      "save_workspace($1,1,'edit','Notes','','custom','home','{notes}')",
      [room],
    );
    const entityId = uuid();
    const command = {
      workspaceId: room,
      accountId: owner,
      operationId: uuid(),
      action: "productivity.create",
      entityId,
      baseVersion: 0,
      payload: {
        module_key: "notes",
        title: "Agenda",
        body: "Draft",
        pinned: true,
      },
    };
    const write = (cmd: object) =>
      scalar("productivity_write($1)", [JSON.stringify(cmd)]);
    expect(await write(command)).toBe(entityId);
    expect(await write(command)).toBe(entityId);
    expect(
      await scalar("workspace_download($1)->'productivity'->0->>'title'", [
        room,
      ]),
    ).toBe("Agenda");
    await write({
      ...command,
      operationId: uuid(),
      baseVersion: 1,
      action: "productivity.edit",
    });
    await expect(
      write({
        ...command,
        operationId: uuid(),
        baseVersion: 1,
        action: "productivity.edit",
      }),
    ).rejects.toMatchObject({ code: "40001" });
    await login(outsider);
    await expect(
      write({ ...command, accountId: outsider }),
    ).rejects.toMatchObject(denied);
    expect(await scalar("workspace_download($1)", [room])).toBeNull();
  });

  it("validates calendar dates, budget scopes and private workspace documents", async () => {
    await login(owner);
    const room = await scalar(
      "save_workspace(null,0,'create','Productivity QA',null,'custom','home',array['calendar','finance','budget','files'])",
    );
    const write = (payload: object) => scalar("productivity_write($1)", [JSON.stringify({
      workspaceId: room, accountId, operationId: uuid(), entityId: uuid(),
      action: "productivity.create", baseVersion: 0, payload,
    })]);
    await expect(write({ module_key: "calendar", title: "Invalid date", event_on: "infinity" }))
      .rejects.toMatchObject({ code: "23514" });
    const event = await write({ module_key: "calendar", title: "Team check-in", event_on: "2026-12-25" });
    await write({ module_key: "budget", title: "Gear budget", category: "Gear", amount_idr: 160001 });
    await expect(write({ module_key: "budget", title: "Duplicate scope", category: "gear", amount_idr: 1 }))
      .rejects.toMatchObject({ code: "23505" });
    expect(await scalar("(select event_on::text from productivity_entries where id=$1)", [event]))
      .toBe("2026-12-25");

    const id = uuid(), filename = id + "-file.pdf", path = room + "/document/" + filename;
    await db.query("insert into storage.objects values('workspace-files',$1,auth.uid()::text)", [path]);
    await scalar("manage_document($1,$2,$3,'Meeting notes','Planning',false)", [room, id, filename]);
    expect(await scalar("(select title from workspace_documents where id=$1)", [id])).toBe("Meeting notes");
    expect(await scalar("(select count(*)::integer from storage.objects where name=$1)", [path])).toBe(1);
    await login(outsider);
    expect(await scalar("(select count(*)::integer from workspace_documents where id=$1)", [id])).toBe(0);
    expect(await scalar("(select count(*)::integer from storage.objects where name=$1)", [path])).toBe(0);
    await expect(scalar("manage_document($1,$2,null,null,null,true)", [room, id])).rejects.toMatchObject(denied);
    await login(owner);
    await scalar("manage_document($1,$2,null,null,null,true)", [room, id]);
    expect(await scalar("(select count(*)::integer from storage.objects where name=$1)", [path])).toBe(0);
  });

  it("keeps platform administration and push delivery separate from tenant privileges", async () => {
    await login(viewer);
    await expect(scalar("platform_overview()")).rejects.toMatchObject(denied);
    await expect(scalar("claim_push_deliveries()")).rejects.toMatchObject(
      denied,
    );
    await expect(scalar("schedule_deadline_reminders()")).rejects.toMatchObject(
      denied,
    );
    await expect(
      scalar(
        "update_push_subscription('https://other.example/path','key','secret',false)",
      ),
    ).rejects.toMatchObject({ code: "22023" });
    await scalar("save_notification_settings(false,false)");
    expect(await scalar("(select reminders from notification_settings)")).toBe(
      false,
    );
    await scalar("submit_feedback('Synthetic feedback')");
    await expect(scalar("submit_feedback('Duplicate')")).rejects.toMatchObject(
      denied,
    );
    await db.exec("reset role");
    await db.query("update profiles set app_role='admin' where id=$1", [
      viewer,
    ]);
    await login(viewer);
    expect(await scalar("platform_overview()->>'accounts'")).not.toBeNull();
    await expect(
      scalar("platform_set_status($1,'suspended')", [viewer]),
    ).rejects.toMatchObject(denied);
    await scalar("platform_set_status($1,'suspended')", [member]);
    await login(member);
    expect(await scalar("workspace_download($1)", [ws])).toBeNull();
    await login(viewer);
    await scalar("platform_set_status($1,'active')", [member]);
    await db.exec("reset role");
    await db.query("update profiles set app_role='user' where id=$1", [viewer]);
    await login(owner);
  });

  it("blocks removed members and disabled modules while retaining board history", async () => {
    await login(owner);
    await scalar("remove_workspace_member($1,$2)", [ws, peer]);
    await login(member);
    expect(await snapshot()).toBeNull();
    await login(owner);
    await scalar(
      "save_workspace($1,2,'edit','Alpha','','custom','home','{}')",
      [ws],
    );
    await expect(
      send("board.rename", board, 12, { name: "Archived" }),
    ).rejects.toMatchObject(denied);
    expect((await snapshot()).board.name).toBe("Board");
  });
  it("shares invite expiry and use limits across the room code and link and persists failed code attempts", async () => {
    const joiner = uuid();
    await db.exec("reset role");
    await db.query("insert into auth.users values($1,$2, '{}')", [joiner, joiner + "@example.com"]);
    await login(owner);
    const expires = new Date(Date.now() + 60_000).toISOString();
    const invite = await scalar<{ token: string; code: string }>(
      "create_workspace_invite_with_code($1,'viewer',$2,1)", [foreign, expires],
    );
    await login(viewer);
    await expect(scalar("create_workspace_invite_with_code($1,'member',$2,1)", [foreign, expires]))
      .rejects.toMatchObject(denied);
    await login(joiner);
    await expect(scalar("(select count(*) from room_code_attempts)")).rejects.toMatchObject(denied);
    for (let i = 0; i < 5; i++) {
      expect(await scalar("accept_workspace_room_code('invalid')")).toEqual({ error: "invalid" });
    }
    expect(await scalar("accept_workspace_room_code($1)", [invite.code])).toEqual({ error: "rateLimited" });
    await db.exec("reset role; update public.room_code_attempts set window_started_at = now() - interval '16 minutes'");
    await login(joiner);
    expect(await scalar("accept_workspace_room_code($1)", [invite.code.toLowerCase()])).toEqual({ workspace: foreign });
    await login(member);
    await expect(scalar("accept_workspace_invite($1)", [invite.token])).rejects.toMatchObject({ code: "22023" });
    expect(await scalar("accept_workspace_room_code($1)", [invite.code])).toEqual({ error: "invalid" });
    await db.exec("reset role");
    await db.query("update public.workspace_members set status='removed', left_or_removed_at=now() where workspace_id=$1 and user_id=$2", [foreign, joiner]);
  });

  it("gates advanced features, copies only template settings, protects task relationships and preserves finance on expiry", async () => {
    await login(owner);
    const room = await scalar("save_workspace(null,0,'create','Pilot',null,'custom','home',array['board','finance','budget'])");
    expect(await scalar("workspace_advanced_access($1)", [room])).toEqual({ plan: "free", features: [] });
    await expect(scalar("(select count(*) from workspace_plans)")).rejects.toMatchObject(denied);
    await expect(scalar("manage_workspace_template($1,'save',null,'Pilot')", [room])).rejects.toMatchObject(denied);
    await db.exec("reset role; update advanced_feature_flags set enabled=true,monthly_limit=1");
    await db.query("insert into workspace_plans values($1,'premium',now()+interval '1 day')", [room]);
    await login(outsider);
    expect(await scalar("workspace_advanced_access($1)", [room])).toBeNull();
    expect(await scalar("advanced_financial_report($1)", [room])).toBeNull();
    expect(await scalar("advanced_workspace_config($1)", [room])).toBeNull();
    await login(owner);
    expect(await scalar("advanced_financial_report($1)->'expenses'", [room])).toEqual([]);
    const template = await scalar("manage_workspace_template($1,'save',null,'Starter')", [room]);
    await expect(scalar("manage_workspace_template($1,'use',$2,'Wrong scope')", [foreign, template])).rejects.toMatchObject(denied);
    const receipt = uuid();
    const clone = await scalar("manage_workspace_template($1,'use',$2,'New pilot',$3)", [room, template, receipt]);
    expect(await scalar("manage_workspace_template($1,'use',$2,'New pilot',$3)", [room, template, receipt])).toBe(clone);
    await expect(scalar("manage_workspace_template($1,'use',$2,'Another title',$3)", [room, template, receipt]))
      .rejects.toMatchObject({ code: "22023" });
    expect(await scalar("workspace_advanced_access($1)->>'plan'", [clone])).toBe("free");
    expect(await scalar("workspace_download($1)->'enabled' ? 'finance'", [clone])).toBe(true);
    expect(await scalar("workspace_download($1)->'expenses'", [clone])).toEqual([]);
    expect(await scalar("workspace_download($1)->'boards'", [clone])).toEqual([]);

    const b = uuid(), first = uuid(), next = uuid();
    const write = (action: string, entityId: string, baseVersion: number, payload: object) => scalar(
      "board_write($1::jsonb)", [JSON.stringify({ workspaceId: room, boardId: b, accountId: owner,
        operationId: uuid(), entityId, baseVersion, action, payload })],
    );
    await write("board.create", b, 0, { name: "Pilot board" });
    const column = (await scalar<Snapshot>("board_snapshot($1,$2)", [room, b])).columns[0]!.id;
    await write("task.create", first, 1, { name: "Check equipment", columnId: column, members: [], labels: [], priority: 1 });
    await write("task.create", next, 2, { name: "Pack equipment", columnId: column, members: [], labels: [], priority: 1 });
    await scalar("manage_advanced_task($1,'depend',$2,$3,null,null)", [room, next, first]);
    await expect(scalar("manage_advanced_task($1,'depend',$2,$3,null,null)", [room, first, next]))
      .rejects.toMatchObject({ code: "22023" });
    await expect(scalar("manage_advanced_task($1,'depend',$2,$3,null,null)", [room, first, task]))
      .rejects.toMatchObject({ code: "22023" });
    await scalar("manage_advanced_task($1,'repeat',$2,null,7,(now() at time zone 'Asia/Jakarta')::date)", [room, first]);
    await expect(scalar("generate_recurring_tasks()")).rejects.toMatchObject(denied);
    await expect(scalar("consume_ocr_usage($1,$2)", [room, owner])).rejects.toMatchObject(denied);
    const beforeGeneration = await scalar<string>("workspace_download($1)->>'revision'", [room]);
    await db.exec("reset role; set role service_role");
    expect(await scalar("generate_recurring_tasks()")).toBe(1);
    expect(await scalar("generate_recurring_tasks()")).toBe(0);
    expect(await scalar("consume_ocr_usage($1,$2)", [room, owner])).toBe(true);
    expect(await scalar("consume_ocr_usage($1,$2)", [room, owner])).toBe(false);
    await expect(scalar("consume_ocr_usage($1,$2)", [room, outsider])).rejects.toMatchObject(denied);
    await login(owner);
    expect((await scalar<Snapshot>("board_snapshot($1,$2)", [room, b])).tasks).toHaveLength(3);
    const afterGeneration = await scalar<string>("workspace_download($1)->>'revision'", [room]);
    expect(BigInt(afterGeneration)).toBe(BigInt(beforeGeneration) + BigInt(1));
    await scalar("manage_advanced_task($1,'repeat',$2,null,7,(now() at time zone 'Asia/Jakarta')::date)", [room, first]);
    await db.exec("reset role; set role service_role");
    expect(await scalar("generate_recurring_tasks()")).toBe(0);
    await login(owner);
    expect(await scalar("workspace_download($1)->>'revision'", [room])).toBe(afterGeneration);
    await db.exec("reset role; update workspace_plans set expires_at=now()-interval '1 day';");
    await login(owner);
    expect(await scalar("workspace_advanced_access($1)", [room])).toEqual({ plan: "free", features: [] });
    expect(await scalar("finance_visible($1)", [room])).toBe(true);
    expect(await scalar("advanced_financial_report($1)", [room])).toBeNull();
    expect(await scalar("workspace_download($1)->'settlements'", [room])).toEqual([]);
    await expect(scalar("manage_workspace_template($1,'use',$2,'Expired')", [room, template])).rejects.toMatchObject(denied);
  });

  it("checks deadline preferences and expiry when claiming existing push jobs", async () => {
    await login(owner);
    await scalar("save_notification_settings(true,true)");
    await scalar("update_push_subscription($1,$2,$3,false)", [
      "https://fcm.googleapis.com/synthetic-provider", "A".repeat(87), "A".repeat(22),
    ]);
    const current = uuid(), expired = uuid();
    await db.exec("reset role");
    await db.query(
      "insert into notifications(id,workspace_id,member_id,task_id,kind,reminder_day) " +
      "select v.id,w.id,m.id,$2,'deadline',(now() at time zone w.timezone)::date-v.age " +
      "from workspaces w join workspace_members m on m.workspace_id=w.id " +
      "cross join (values($3::uuid,0),($4::uuid,1)) v(id,age) where w.id=$1 and m.user_id=$5",
      [ws, task, current, expired, owner],
    );
    await login(owner);
    await scalar("save_notification_settings(false,true)");
    await db.exec("reset role; set role service_role");
    expect(await scalar("(select count(*)::integer from claim_push_deliveries())")).toBe(0);
    await login(owner);
    await scalar("save_notification_settings(true,true)");
    await db.exec("reset role; set role service_role");
    expect(await scalar("(select notification_id from claim_push_deliveries())")).toBe(current);
  });

});
