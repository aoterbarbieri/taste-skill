"use client";
import { useActionState } from "react";
import { createList, updateList } from "@/app/actions/social";
import { Button, Field, Notice, inputClass } from "./ui";
import { submitWithoutReset } from "./use-form-action";

export function ListForm({
  list,
  movieId,
}: {
  list?: { id: number; title: string; description: string | null; is_public: boolean; is_ranked: boolean };
  movieId?: number;
}) {
  const [state, action, pending] = useActionState(list ? updateList : createList, {});
  const e = state.errors ?? {};
  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="space-y-5" noValidate>
      {list ? <input type="hidden" name="listId" value={list.id} /> : null}
      {movieId ? <input type="hidden" name="movieId" value={movieId} /> : null}
      {state.message ? <Notice tone="warn">{state.message}</Notice> : null}
      <Field label="Título" name="title" error={e.title}>
        <input id="title" name="title" required maxLength={100} defaultValue={list?.title} placeholder="Ej.: Mejores películas de suspense" className={inputClass} />
      </Field>
      <Field label="Descripción (opcional)" name="description" error={e.description}>
        <textarea id="description" name="description" rows={3} maxLength={1000} defaultValue={list?.description ?? ""} className={inputClass} />
      </Field>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="isPublic" defaultChecked={list?.is_public ?? true} className="h-5 w-5 accent-[var(--brass)]" />
        Lista pública (si no, solo la verás tú)
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="isRanked" defaultChecked={list?.is_ranked ?? false} className="h-5 w-5 accent-[var(--brass)]" />
        Lista ordenada (muestra la posición de cada película)
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : list ? "Guardar cambios" : "Crear lista"}
      </Button>
    </form>
  );
}
