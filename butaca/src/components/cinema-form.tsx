"use client";
import { useActionState, useState } from "react";
import { saveCinemaReview } from "@/app/actions/cinemas";
import { ScoreInput } from "./score-input";
import { Button, Field, Notice, cx, inputClass } from "./ui";
import { submitWithoutReset } from "./use-form-action";

type Category = { key: string; label: string; description: string | null };

export function CinemaReviewForm({
  cinemaId,
  slug,
  categories,
  screens,
  technologies,
  establishment,
  initialKind,
}: {
  cinemaId: number;
  slug: string;
  categories: Category[];
  screens: { id: number; name: string; technologies: string[] }[];
  technologies: string[];
  establishment: { overall: number; title: string | null; body: string | null; scores: Record<string, number> } | null;
  initialKind: "establishment" | "session";
}) {
  const [state, action, pending] = useActionState(saveCinemaReview, {});
  const [kind, setKind] = useState(initialKind);
  const [screenId, setScreenId] = useState<string>("");
  const e = state.errors ?? {};
  const isEst = kind === "establishment";
  const existing = isEst ? establishment : null;
  const screenTech = screens.find((s) => String(s.id) === screenId)?.technologies ?? [];
  const formats = [...new Set([...screenTech, ...technologies])];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="space-y-10" noValidate key={kind}>
      <input type="hidden" name="cinemaId" value={cinemaId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="kind" value={kind} />
      {state.message ? <Notice tone={state.ok ? "ok" : "warn"}>{state.message}</Notice> : null}

      <fieldset>
        <legend className="marquee text-3xl">¿Qué quieres valorar?</legend>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(
            [
              ["establishment", "El cine en general", "Tu opinión global sobre el establecimiento. Solo una por persona; puedes editarla."],
              ["session", "Una visita concreta", "Una sesión en una fecha y sala concretas. Cada sala tiene su propia media."],
            ] as const
          ).map(([v, title, text]) => (
            <label key={v} className={cx("cursor-pointer rounded-[var(--radius-card)] p-4", kind === v ? "bg-brass text-on-brass" : "bg-raised text-ink")}>
              <input type="radio" name="kindPicker" value={v} checked={kind === v} onChange={() => setKind(v)} className="sr-only" />
              <span className="block font-semibold">{title}</span>
              <span className={cx("mt-1 block text-sm", kind === v ? "text-on-brass/80" : "text-ink-soft")}>{text}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {!isEst ? (
        <section className="grid gap-4 sm:grid-cols-3" aria-label="Datos de la visita">
          <Field label="Fecha de la visita" name="visitDate" error={e.visitDate}>
            <input id="visitDate" name="visitDate" type="date" max={today} required className={inputClass} />
          </Field>
          <Field label="Sala" name="screenId" error={e.screenId} hint={screens.length ? undefined : "Este cine aún no tiene salas registradas."}>
            <select id="screenId" name="screenId" value={screenId} onChange={(ev) => setScreenId(ev.target.value)} className={inputClass}>
              <option value="">No lo sé / no aparece</option>
              {screens.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tecnología de proyección" name="projectionFormat" error={e.projectionFormat}>
            <input id="projectionFormat" name="projectionFormat" list="formats" maxLength={60} placeholder="Ej.: Dolby Atmos" className={inputClass} />
            <datalist id="formats">
              {formats.map((f) => (
                <option key={f} value={f} />
              ))}
            </datalist>
          </Field>
        </section>
      ) : null}

      <ScoreInput
        name="overall"
        label={isEst ? "Valoración general del cine" : "Valoración general de la experiencia"}
        initial={existing?.overall ?? null}
        required
        large
        error={e.overall}
      />

      <section className="space-y-3">
        <h2 className="marquee text-3xl">Por aspectos</h2>
        <p className="text-sm text-ink-soft">Opcional. Lo que dejes sin puntuar no cuenta.</p>
        <div className="grid gap-3 md:grid-cols-2">
          {categories.map((c) => (
            <ScoreInput key={c.key} name={`score_${c.key}`} label={c.label} description={c.description} initial={existing?.scores[c.key] ?? null} />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="marquee text-3xl">Reseña</h2>
        <Field label="Título (opcional)" name="title" error={e.title}>
          <input id="title" name="title" maxLength={140} defaultValue={existing?.title ?? ""} className={inputClass} />
        </Field>
        <Field label="Texto (opcional)" name="body" error={e.body}>
          <textarea id="body" name="body" rows={6} maxLength={5000} defaultValue={existing?.body ?? ""} className={inputClass} />
        </Field>
      </section>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending} className="min-w-44">
          {pending ? "Guardando…" : isEst && establishment ? "Guardar cambios" : "Publicar"}
        </Button>
      </div>
    </form>
  );
}
