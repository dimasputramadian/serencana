"use client";
import { useState, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  horizontalListSortingStrategy,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import type { Member } from "@/features/workspaces/model";
import { priorities, type Card, type Snapshot, type Translate } from "./model";
import type { Submit, EditorState } from "./editor";

const collision: CollisionDetection = (args) => {
  const column = args.active.data.current?.kind === "column";
  const eligible = args.droppableContainers.filter((c) =>
    column
      ? c.data.current?.kind === "column"
      : c.data.current?.kind === "task" || c.data.current?.empty,
  );
  return closestCenter({ ...args, droppableContainers: eligible });
};

function Sortable({
  id,
  title,
  disabled,
  kind,
  empty,
  t,
  children,
}: {
  id: string;
  title: string;
  disabled: boolean;
  kind: "column" | "task";
  empty?: boolean;
  t: Translate;
  children: ReactNode;
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    attributes,
    listeners,
    isDragging,
    isOver,
  } = useSortable({
    id,
    disabled: { draggable: disabled, droppable: false },
    data: { kind, empty, title },
  });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
      className={
        (kind === "column"
          ? "w-[min(18rem,75vw)] shrink-0 self-start rounded-xl border border-border bg-surface p-3"
          : "editorial-task rounded-lg border border-border bg-background p-2") +
        (isOver ? " ring-2 ring-primary" : "") +
        " relative"
      }
    >
      {!disabled && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={t("drag") + " " + title}
          className="absolute right-0 top-0 size-11 touch-none cursor-grab text-secondary-foreground hover:text-primary"
        >
          ⠿
        </button>
      )}
      {children}
    </div>
  );
}

type Props = {
  data: Snapshot;
  visible: Card[];
  members: Member[];
  manage: boolean;
  canWrite: boolean;
  drag: boolean;
  t: Translate;
  open: (state: EditorState) => void;
  submit: Submit;
};
export function Lanes({
  data,
  visible,
  members,
  manage,
  canWrite,
  drag,
  t,
  open,
  submit,
}: Props) {
  const [overlay, setOverlay] = useState("");
  const keyboard: KeyboardCoordinateGetter = (event, { active, context }) => {
    const step = (
      { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<
        string,
        number
      >
    )[event.code];
    if (!step) return;
    event.preventDefault();
    const current = context.over?.id ?? active;
    const card = visible.find((x) => x.id === current);
    const index = data.columns.findIndex(
      (c) => c.id === (card?.column_id ?? current),
    );
    const horizontal =
      event.code === "ArrowLeft" || event.code === "ArrowRight";
    const dest = data.columns[index + (horizontal ? step : 0)];
    if (!dest) return;
    const movingColumn = context.active?.data.current?.kind === "column";
    const group = visible.filter((x) => x.column_id === dest.id);
    const next = movingColumn
      ? dest.id
      : horizontal
        ? (group[0]?.id ?? dest.id)
        : group[group.findIndex((x) => x.id === current) + step]?.id;
    const rect = next && context.droppableRects.get(next);
    const box = context.collisionRect;
    if (rect && box)
      return {
        x: rect.left + (rect.width - box.width) / 2,
        y: rect.top + (rect.height - box.height) / 2,
      };
  };
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboard }),
  );
  const cols = data.columns;
  function moveColumn(from: number, to: number) {
    if (to < 0 || to >= cols.length || from === to) return;
    submit("column.move", cols[from]!.id, {
      before: cols[to + (from < to ? 1 : 0)]?.id ?? null,
    });
  }
  function end({ active, over }: DragEndEvent) {
    setOverlay("");
    if (!over || active.id === over.id) return;
    if (active.data.current?.kind === "column") {
      moveColumn(
        cols.findIndex((c) => c.id === active.id),
        cols.findIndex((c) => c.id === over.id),
      );
      return;
    }
    const task = visible.find((x) => x.id === active.id);
    const other = visible.find((x) => x.id === over.id);
    if (!task) return;
    const columnId = other?.column_id ?? String(over.id);
    const group = visible.filter((x) => x.column_id === columnId);
    const to = other ? group.indexOf(other) : -1;
    const after =
      other &&
      (group.indexOf(task) >= 0
        ? group.indexOf(task) < to
        : (active.rect.current.translated?.top ?? 0) >
          over.rect.top + over.rect.height / 2);
    submit("task.move", task.id, {
      columnId,
      version: task.version,
      before: after ? (group[to + 1]?.id ?? null) : (other?.id ?? null),
    });
  }
  return (
    <DndContext
      id={"kanban-" + data.board.id}
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={({ active }) => setOverlay(active.data.current?.title)}
      onDragEnd={end}
      onDragCancel={() => setOverlay("")}
      accessibility={{
        screenReaderInstructions: { draggable: t("keys") },
        announcements: {
          onDragStart: ({ active }) =>
            t("drag") + " " + active.data.current?.title,
          onDragOver: ({ over }) =>
            over ? t("move") + " " + over.data.current?.title : undefined,
          onDragEnd: ({ over }) =>
            over ? t("dropped") + " " + over.data.current?.title : t("cancel"),
          onDragCancel: () => t("cancel"),
        },
      }}
    >
      <div
        className="flex min-w-0 gap-4 overflow-x-auto overscroll-x-contain p-1 pb-6"
        role="region"
        aria-label={data.board.name}
        tabIndex={0}
      >
        <SortableContext items={cols} strategy={horizontalListSortingStrategy}>
          {cols.map((c, i) => {
            const cards = visible.filter((x) => x.column_id === c.id);
            return (
              <Sortable
                key={c.id}
                id={c.id}
                title={c.name}
                kind="column"
                empty={!cards.length}
                disabled={!manage || !drag}
                t={t}
              >
                <h3 className="pr-9 font-semibold">
                  {c.is_completed ? "✓ " : ""}
                  {c.name}{" "}
                  <span className="text-sm text-primary">{cards.length}</span>
                </h3>
                {manage && (
                  <div className="flex flex-wrap text-sm">
                    <Button
                      variant="ghost"
                      onClick={() => open({ kind: "column", id: c.id })}
                    >
                      {t("edit")}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={!i}
                      aria-label={c.name + " " + t("left")}
                      onClick={() => moveColumn(i, i - 1)}
                    >
                      ←
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={i === cols.length - 1}
                      aria-label={c.name + " " + t("right")}
                      onClick={() => moveColumn(i, i + 1)}
                    >
                      →
                    </Button>
                  </div>
                )}
                <div className="mt-2 grid min-h-16 min-w-0 gap-2">
                  {!cards.length && (
                    <p className="p-3 text-sm text-secondary-foreground">
                      {t("none")}
                    </p>
                  )}
                  <SortableContext
                    items={cards}
                    strategy={verticalListSortingStrategy}
                  >
                    {cards.map((card) => (
                      <Sortable
                        id={card.id}
                        key={card.id}
                        title={card.title}
                        kind="task"
                        disabled={!canWrite || !drag}
                        t={t}
                      >
                        <button
                          className="grid min-h-11 w-full gap-2 p-1 text-left text-sm"
                          onClick={() => open({ kind: "task", id: card.id })}
                        >
                          <strong className="pr-8">{card.title}</strong>
                          <span className="text-primary">
                            {t(priorities[card.priority]!)}{" "}
                            {card.due_date && " · " + card.due_date}
                          </span>
                          <span className="flex flex-wrap gap-1">
                            {data.labels
                              .filter((l) => card.labels.includes(l.id))
                              .map((l) => (
                                <span
                                  key={l.id}
                                  className="rounded bg-surface-raised px-2 py-1 text-xs"
                                >
                                  {l.name}
                                </span>
                              ))}
                          </span>
                          {card.members.length > 0 && (
                            <span className="text-xs text-secondary-foreground">
                              {card.members
                                .map(
                                  (id) =>
                                    members.find((m) => m.id === id)
                                      ?.full_name || id.slice(0, 8),
                                )
                                .join(", ")}
                            </span>
                          )}
                        </button>
                      </Sortable>
                    ))}
                  </SortableContext>
                </div>
                {canWrite && (
                  <Button
                    variant="ghost"
                    className="mt-2 w-full text-primary"
                    onClick={() => open({ kind: "task", columnId: c.id })}
                  >
                    ＋ {t("add")}
                  </Button>
                )}
              </Sortable>
            );
          })}
        </SortableContext>
      </div>
      <DragOverlay>
        <div className="rounded-lg bg-surface-raised p-4 shadow-lg ring-2 ring-primary">
          {overlay}
        </div>
      </DragOverlay>
    </DndContext>
  );
}
