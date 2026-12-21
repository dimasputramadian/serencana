import { it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Checklist } from "@/features/logistics/list";
import { project, type Download } from "@/features/sync/projection";
import { summary, type Logistics } from "@/features/logistics/model";
const data: Download = {
  id: "w",
  members: [{ id: "m", user_id: "a", role: "member", full_name: "A" }],
  name: "A",
  enabled: ["logistics"],
  archived: false,
  revision: 1,
  boards: [],
};
const cmd: Logistics = {
  accountId: "a",
  workspaceId: "w",
  boardId: "w",
  operationId: "op",
  entityId: "i",
  action: "logistics.create",
  baseVersion: 0,
  payload: {
    name: "Tent",
    status: "pending",
    category: "Camping",
    quantity: 2,
    unit: "pcs",
    estimated_idr: 9007199254740991,
    deadline: null,
    pic_id: "m",
    task_id: null,
    notes: "",
  },
};
it("projects offline items and sums integer estimates exactly", () => {
  expect(summary([]).percent).toBe(0);
  const one = project(data, cmd);
  const two = project(one, {
    ...cmd,
    entityId: "b",
    payload: { ...cmd.payload, status: "ready" },
  });
  expect(summary(two.items!)).toEqual({
    count: 1,
    percent: 50,
    total: BigInt("18014398509481982"),
  });
  expect(
    project(two, { ...cmd, action: "logistics.delete" }).items,
  ).toHaveLength(1);
  expect(data.items).toBeUndefined();
});
it("shows an Indonesian empty state and sends versioned English readiness edits", () => {
  const send = vi.fn().mockResolvedValue(undefined);
  const { rerender } = render(
    <Checklist data={data} actor="a" id blocked={false} send={send} />,
  );
  expect(screen.getByText("Belum ada barang.")).toBeTruthy();
  const snapshot = project(data, cmd);
  rerender(
    <Checklist
      data={snapshot}
      actor="a"
      id={false}
      blocked={false}
      send={send}
    />,
  );
  fireEvent.click(screen.getByRole("checkbox"));
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      baseVersion: 1,
      action: "logistics.edit",
      payload: expect.objectContaining({ status: "ready" }),
    }),
  );
  rerender(
    <Checklist
      data={snapshot}
      actor="outsider"
      id={false}
      blocked={false}
      send={send}
    />,
  );
  expect(screen.getByRole("checkbox").hasAttribute("disabled")).toBe(true);
});
