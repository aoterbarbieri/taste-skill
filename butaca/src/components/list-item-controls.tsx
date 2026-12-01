"use client";
import { useTransition } from "react";
import { moveListItem, toggleListItem } from "@/app/actions/social";

export function ListItemControls({ listId, movieId, first, last }: { listId: number; movieId: number; first: boolean; last: boolean }) {
  const [pending, start] = useTransition();
  const btn = "rounded bg-raised px-2 py-1 text-xs text-ink-soft hover:text-ink disabled:opacity-40";
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      <button type="button" className={btn} disabled={pending || first} onClick={() => start(async () => void (await moveListItem(listId, movieId, -1)))} aria-label="Subir">↑</button>
      <button type="button" className={btn} disabled={pending || last} onClick={() => start(async () => void (await moveListItem(listId, movieId, 1)))} aria-label="Bajar">↓</button>
      <button type="button" className={btn} disabled={pending} onClick={() => start(async () => void (await toggleListItem(listId, movieId, false)))}>Quitar</button>
    </div>
  );
}
