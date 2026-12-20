"use client";

import { useState, type ReactNode } from "react";
import { squareButton } from "@/components/blog/ui";
import { moved } from "@/lib/blog/order";

/**
 * A list people can put in order by dragging, or with the Up and Down buttons (keyboard, touch, and anyone
 * who cannot drag). The caller keeps the order.
 */
export function SortableList<T extends { id: string }>({
  items,
  name,
  disabled = false,
  onReorder,
  children,
}: {
  items: T[];
  /** For the buttons and announcements: "Move Clinics up". */
  name: (item: T) => string;
  disabled?: boolean;
  onReorder: (ids: string[]) => void;
  children: (item: T) => ReactNode;
}) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const ids = items.map((item) => item.id);

  function move(id: string, to: number) {
    const next = disabled ? ids : moved(ids, id, to);
    if (next === ids) {
      return;
    }
    const item = items.find((row) => row.id === id);
    setAnnouncement(item ? `${name(item)} is now number ${next.indexOf(id) + 1} of ${next.length}` : "");
    onReorder(next);
  }

  return (
    <>
      <ul className="space-y-2">
        {items.map((item, index) => (
          <li
            key={item.id}
            onDragOver={(event) => {
              if (dragged && ids.includes(dragged)) {
                event.preventDefault();
                event.stopPropagation();
                setOver(item.id);
              }
            }}
            onDrop={(event) => {
              if (dragged && ids.includes(dragged)) {
                event.preventDefault();
                event.stopPropagation();
                move(dragged, index);
              }
              setDragged(null);
              setOver(null);
            }}
            className={`rounded-2xl border bg-white ${over === item.id && dragged !== item.id ? "border-brand-deep ring-2 ring-brand" : "border-line"} ${dragged === item.id ? "opacity-60" : ""}`}
          >
            <div className="flex items-start gap-2 p-2 sm:gap-3 sm:p-3">
              <span
                draggable={!disabled}
                aria-hidden="true"
                title="Drag to move"
                onDragStart={(event) => {
                  event.stopPropagation();
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", item.id);
                  setDragged(item.id);
                }}
                onDragEnd={() => {
                  setDragged(null);
                  setOver(null);
                }}
                className="hidden h-11 w-6 shrink-0 cursor-grab select-none items-center justify-center text-ink-muted sm:flex"
              >
                ⠿
              </span>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  className={squareButton}
                  // Not "disabled": that would take the keyboard focus away after every move.
                  aria-disabled={disabled || index === 0}
                  aria-label={`Move ${name(item)} up`}
                  onClick={() => move(item.id, index - 1)}
                >
                  <span aria-hidden="true">↑</span>
                </button>
                <button
                  type="button"
                  className={squareButton}
                  aria-disabled={disabled || index === items.length - 1}
                  aria-label={`Move ${name(item)} down`}
                  onClick={() => move(item.id, index + 1)}
                >
                  <span aria-hidden="true">↓</span>
                </button>
              </div>
              <div className="min-w-0 flex-1">{children(item)}</div>
            </div>
          </li>
        ))}
      </ul>
      <p className="sr-only" role="status">
        {announcement}
      </p>
    </>
  );
}
