"use client";
import { useActionState, useState } from "react";
import { saveMovieRating } from "@/app/actions/ratings";
import { ScoreInput, TriState } from "./score-input";
import { submitWithoutReset } from "./use-form-action";
import { Button, Field, Notice, cx, inputClass } from "./ui";

type Category = { key: string; label: string; description: string | null };
type Existing = {
  overall: number;
  scores: Record<string, number>;
  liked: boolean | null;
  would_recommend: boolean | null;
  worth_cinema: boolean | null;
  would_rewatch: boolean | null;
  length_fit: string | null;
  best_aspect: string | null;
  improve_aspect: string | null;
  watched_on: string | null;
} | null;

export function RatingForm({
  movieId,
  runtime,
  categories,
  existing,
  review,
}: {
  movieId: number;
  runtime: number | null;
  categories: Category[];
  existing: Existing;
  review: { title: string; body: string; has_spoilers: boolean } | null;
}) {
  const [state, action, pending] = useActionState(saveMovieRating, {});
  const [bodyLength, setBodyLength] = useState(review?.body.length ?? 0);
  const e = state.errors ?? {};
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={action} onSubmit={submitWithoutReset(action)} className="space-y-12" noValidate>
      <input type="hidden" name="movieId" value={movieId} />
      {state.message ? <Notice tone={state.ok ? "ok" : "warn"}>{state.message}</Notice> : null}

      <section aria-labelledby="s-general" className="space-y-4">
        <h2 id="s-general" className="marquee text-3xl">
          Puntuación general
        </h2>
        <ScoreInput name="overall" label="Calidad general de la película" initial={existing?.overall ?? null} required large error={e.overall} />
      </section>

      <section aria-labelledby="s-cat" className="space-y-4">
        <div>
          <h2 id="s-cat" className="marquee text-3xl">
            Por categorías
          </h2>
          <p className="text-sm text-ink-soft">
            Opcional. Puntúa solo lo que te parezca relevante; lo que dejes sin puntuar no cuenta en las medias.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {categories.map((c) => (
            <ScoreInput
              key={c.key}
              name={`score_${c.key}`}
              label={c.label}
              description={c.description}
              initial={existing?.scores[c.key] ?? null}
              error={e[`scores.${c.key}`]}
            />
          ))}
        </div>
        <fieldset className="rounded-[var(--radius-card)] bg-raised p-4">
          <legend className="sr-only">Ritmo y duración</legend>
          <p className="text-sm font-semibold text-ink" aria-hidden>
            ¿El ritmo y la duración te han parecido adecuados?
          </p>
          <p className="text-xs text-ink-faint">
            Dura {runtime ? `${runtime} minutos` : "un tiempo desconocido"}. La duración por sí sola no es buena ni mala:
            aquí solo cuenta si encaja con lo que cuenta la película.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              ["too_short", "Se queda corta"],
              ["right", "Adecuados"],
              ["too_long", "Se hace larga"],
              ["", "Sin opinión"],
            ].map(([v, l]) => (
              <label key={v} className="cursor-pointer">
                <input type="radio" name="lengthFit" value={v} defaultChecked={(existing?.length_fit ?? "") === v} className="peer sr-only" />
                <span className="inline-flex min-h-10 items-center rounded-[var(--radius-card)] bg-field px-3 text-sm text-ink-soft peer-checked:bg-brass peer-checked:font-semibold peer-checked:text-on-brass peer-focus-visible:ring-2 peer-focus-visible:ring-brass">
                  {l}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section aria-labelledby="s-exp" className="space-y-4">
        <h2 id="s-exp" className="marquee text-3xl">
          Tu experiencia
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <TriState name="liked" label="¿Te ha gustado?" initial={existing?.liked ?? null} />
          <TriState name="wouldRecommend" label="¿La recomendarías?" initial={existing?.would_recommend ?? null} />
          <TriState name="worthCinema" label="¿Merece la pena verla en el cine?" initial={existing?.worth_cinema ?? null} />
          <TriState name="wouldRewatch" label="¿Volverías a verla?" initial={existing?.would_rewatch ?? null} />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Lo que más te ha gustado" name="bestAspect" error={e.bestAspect}>
            <textarea id="bestAspect" name="bestAspect" rows={3} maxLength={500} defaultValue={existing?.best_aspect ?? ""} className={inputClass} />
          </Field>
          <Field label="Lo que mejorarías" name="improveAspect" error={e.improveAspect}>
            <textarea id="improveAspect" name="improveAspect" rows={3} maxLength={500} defaultValue={existing?.improve_aspect ?? ""} className={inputClass} />
          </Field>
        </div>
        <div className="max-w-xs">
          <Field label="Fecha en que la viste (opcional)" name="watchedOn" error={e.watchedOn}>
            <input id="watchedOn" name="watchedOn" type="date" max={today} defaultValue={existing?.watched_on ?? ""} className={inputClass} />
          </Field>
        </div>
      </section>

      <section id="critica" aria-labelledby="s-review" className="scroll-mt-24 space-y-4">
        <div>
          <h2 id="s-review" className="marquee text-3xl">
            Crítica
          </h2>
          <p className="text-sm text-ink-soft">
            Opcional. Se publica con tu puntuación general. Solo puedes tener una crítica por película; si ya la tienes, aquí
            la editas.
          </p>
        </div>
        <Field label="Título de la crítica" name="reviewTitle" error={e.reviewTitle}>
          <input id="reviewTitle" name="reviewTitle" maxLength={140} defaultValue={review?.title ?? ""} className={inputClass} />
        </Field>
        <Field
          label="Texto"
          name="reviewBody"
          error={e.reviewBody}
          hint={<span className="tabular">{bodyLength} caracteres (mínimo 20)</span>}
        >
          <textarea
            id="reviewBody"
            name="reviewBody"
            rows={10}
            maxLength={20000}
            defaultValue={review?.body ?? ""}
            onChange={(ev) => setBodyLength(ev.target.value.length)}
            className={cx(inputClass, "leading-relaxed")}
          />
        </Field>
        <label className="flex items-start gap-3 rounded-[var(--radius-card)] bg-velvet-soft p-4 text-sm">
          <input type="checkbox" name="hasSpoilers" defaultChecked={review?.has_spoilers ?? false} className="mt-0.5 h-5 w-5 accent-[var(--velvet)]" />
          <span>
            <strong className="text-ink">Contiene spoilers.</strong>{" "}
            <span className="text-ink-soft">La crítica aparecerá oculta hasta que el lector decida mostrarla.</span>
          </span>
        </label>
      </section>

      <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 bg-ground/95 px-4 py-4 sm:mx-0 sm:px-0">
        {Object.keys(e).length ? <p className="mr-auto text-sm text-velvet">Hay campos por revisar.</p> : null}
        <Button type="submit" disabled={pending} className="min-w-44">
          {pending ? "Guardando…" : existing ? "Guardar cambios" : "Publicar valoración"}
        </Button>
      </div>
    </form>
  );
}
