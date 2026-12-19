import { render, screen, fireEvent } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { Editor } from "@/features/boards/editor";
import { Lanes } from "@/features/boards/lanes";
import { copy, type Snapshot } from "@/features/boards/model";

const data: Snapshot = {
  board: { name: "Trip", version: 2, workspace_id: "ws", id: "board" },
  columns: [
    { id: "one", name: "Ready", position: "A", is_completed: false },
    { id: "two", name: "Done", position: "B", is_completed: true },
  ],
  tasks: [
    {
      id: "t",
      title: "Tent",
      column_id: "one",
      position: "X",
      priority: 1,
      members: [],
      labels: [],
      start_date: null,
      due_date: null,
      archived_at: null,
      version: 3,
      description: "",
    },
  ],
  labels: [],
};
it("provides a localized non-drag task move with the task version", () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const submit = vi.fn();
  render(
    <Editor
      state={{ kind: "task", id: "t" }}
      data={data}
      members={[]}
      t={copy("id")}
      submit={submit}
      locale="id"
      close={vi.fn()}
      readOnly={false}
      busy={false}
      error=""
    />,
  );
  fireEvent.change(screen.getByLabelText("Kolom"), {
    target: { value: "two" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Pindahkan" }));
  expect(submit).toHaveBeenCalledWith("task.move", "t", {
    columnId: "two",
    before: null,
    version: 3,
  });
});
it("keeps detail access for viewers without edit or drag controls", () => {
  const open = vi.fn();
  render(
    <Lanes
      data={data}
      visible={data.tasks}
      members={[]}
      manage={false}
      canWrite={false}
      drag
      t={copy("en")}
      open={open}
      submit={vi.fn()}
    />,
  );
  expect(
    screen.queryByRole("button", { name: /Drag|Edit|Add task/ }),
  ).toBeNull();
  fireEvent.click(screen.getByText("Tent"));
  expect(open).toHaveBeenCalledWith({ kind: "task", id: "t" });
});
