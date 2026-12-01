"use client";
import { useState } from "react";
import { formatScore } from "@/lib/format";
import { cx } from "./ui";

// Deslizador 0–10 en pasos de 0,5. Si es opcional, puede quedar "sin puntuar" (no cuenta en las medias).
export function ScoreInput({
  name,
  label,
  description,
  initial,
  required = false,
  error,
  large = false,
}: {
  name: string;
  label: string;
  description?: string | null;
  initial: number | null;
  required?: boolean;
  error?: string;
  large?: boolean;
}) {
  const [value, setValue] = useState<number | null>(initial ?? (required ? null : null));
  const id = `f-${name}`;
  const display = value === null ? "–" : formatScore(value);
  return (
    <div className={cx("rounded-[var(--radius-card)] bg-raised p-4", large && "p-6")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <label htmlFor={id} className={cx("font-semibold text-ink", large ? "text-lg" : "text-sm")}>
            {label}
            {required ? <span className="text-velvet"> *</span> : null}
          </label>
          {description ? <p className="text-xs text-ink-faint">{description}</p> : null}
        </div>
        <output htmlFor={id} className={cx("marquee tabular shrink-0", large ? "text-6xl" : "text-3xl", value === null ? "text-ink-faint" : "text-brass")}>
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={10}
        step={0.5}
        value={value ?? 5}
        data-empty={value === null}
        onChange={(e) => setValue(Number(e.target.value))}
        onClick={(e) => value === null && setValue(Number((e.target as HTMLInputElement).value))}
        className="score-range mt-2"
        style={{ ["--fill" as string]: `${(value ?? 0) * 10}%` }}
        aria-describedby={error ? `${name}-error` : undefined}
        aria-valuetext={value === null ? "Sin puntuar" : `${display} sobre 10`}
        aria-invalid={Boolean(error)}
      />
      <input type="hidden" name={name} value={value === null ? "" : String(value)} />
      <div className="flex items-center justify-between text-[11px] text-ink-faint">
        <span>0</span>
        {!required && value !== null ? (
          <button type="button" className="rounded px-2 py-1 text-ink-soft hover:bg-field hover:text-ink" onClick={() => setValue(null)}>
            Dejar sin puntuar
          </button>
        ) : (
          <span>{value === null ? (required ? "Desliza para puntuar" : "Sin puntuar") : ""}</span>
        )}
        <span>10</span>
      </div>
      {error ? (
        <p id={`${name}-error`} className="mt-1 text-xs font-medium text-velvet">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TriState({ name, label, initial }: { name: string; label: string; initial: boolean | null }) {
  const init = initial === true ? "yes" : initial === false ? "no" : "";
  return (
    <fieldset className="rounded-[var(--radius-card)] bg-raised p-4">
      <legend className="sr-only">{label}</legend>
      <p className="text-sm font-semibold text-ink" aria-hidden>
        {label}
      </p>
      <div className="mt-3 flex gap-2">
        {[
          ["yes", "Sí"],
          ["no", "No"],
          ["", "Prefiero no decirlo"],
        ].map(([v, l]) => (
          <label key={v} className="cursor-pointer">
            <input type="radio" name={name} value={v} defaultChecked={init === v} className="peer sr-only" />
            <span className="inline-flex min-h-10 items-center rounded-[var(--radius-card)] bg-field px-3 text-sm text-ink-soft peer-checked:bg-brass peer-checked:font-semibold peer-checked:text-on-brass peer-focus-visible:ring-2 peer-focus-visible:ring-brass">
              {l}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
