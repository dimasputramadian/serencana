import { createRoot } from "react-dom/client";
import { Lanes } from "@/features/boards/lanes";
import { copy, type Snapshot } from "@/features/boards/model";

const data: Snapshot = {
  board: { name: "Trip", id: "b", version: 1, workspace_id: "ws" },
  labels: [],
  columns: ["Ready", "Done", "Review"].map((name, i) => ({
    name,
    id: "c" + i,
    is_completed: i === 1,
    position: String(i),
  })),
  tasks: [
    {
      id: "card",
      title: "Tent",
      description: "",
      column_id: "c0",
      priority: 1,
      labels: [],
      members: [],
      start_date: null,
      due_date: null,
      position: "A",
      version: 1,
      archived_at: null,
    },
  ],
};
createRoot(document.getElementById("board")!).render(
  <Lanes
    data={data}
    visible={data.tasks}
    members={[]}
    manage
    canWrite
    drag
    t={copy("en")}
    open={() => {}}
    submit={(action, id, payload) => {
      document.querySelector("output")!.textContent = JSON.stringify({
        action,
        id,
        ...payload,
      });
    }}
  />,
);
