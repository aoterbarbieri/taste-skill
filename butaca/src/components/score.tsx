import { formatInt, formatScore, scoreTone } from "@/lib/format";
import { cx } from "./ui";

const toneClass = {
  high: "text-brass",
  mid: "text-ink",
  low: "text-velvet",
  none: "text-ink-faint",
};

// Puntuación de la comunidad (0–10) en cifra de marquesina
export function ScorePlate({
  value,
  votes,
  label = "Media de Butaca",
  size = "lg",
}: {
  value: number | null;
  votes: number;
  label?: string;
  size?: "lg" | "md";
}) {
  return (
    <div>
      <p className="text-xs text-ink-soft">{label}</p>
      <p className={cx("marquee tabular", size === "lg" ? "text-7xl" : "text-5xl", toneClass[scoreTone(value)])}>
        {votes > 0 ? formatScore(value) : "–"}
        <span className="ml-1 text-xl text-ink-faint">/10</span>
      </p>
      <p className="text-xs text-ink-faint">
        {votes > 0 ? `${formatInt(votes)} ${votes === 1 ? "valoración" : "valoraciones"}` : "Aún sin valoraciones"}
      </p>
    </div>
  );
}

export function ScoreChip({ value, label, title }: { value: number | null; label?: string; title?: string }) {
  return (
    <span className="inline-flex items-baseline gap-1" title={title}>
      {label ? <span className="text-[11px] text-ink-faint">{label}</span> : null}
      <span className={cx("tabular text-sm font-bold", toneClass[scoreTone(value)])}>{formatScore(value)}</span>
    </span>
  );
}

// Barras por categoría
export function CategoryBars({
  rows,
}: {
  rows: { key: string; label: string; avg: number | null; votes: number }[];
}) {
  return (
    <dl className="grid gap-x-10 gap-y-3 sm:grid-cols-2">
      {rows.map((r) => (
        <div key={r.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <dt className="text-ink-soft">{r.label}</dt>
            <dd className={cx("tabular font-bold", toneClass[scoreTone(r.votes ? r.avg : null)])}>
              {r.votes ? formatScore(r.avg) : "–"}
              <span className="ml-1.5 text-[11px] font-normal text-ink-faint">
                {r.votes ? `${formatInt(r.votes)} ${r.votes === 1 ? "voto" : "votos"}` : "sin votos"}
              </span>
            </dd>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-field" aria-hidden>
            <div
              className="h-full rounded-full bg-brass transition-[width] duration-700 ease-[var(--ease-out-quart)]"
              style={{ width: `${r.votes && r.avg !== null ? r.avg * 10 : 0}%` }}
            />
          </div>
        </div>
      ))}
    </dl>
  );
}

// Histograma 0..10 con tabla accesible equivalente
export function Distribution({ data, caption }: { data: { bucket: number; votes: number }[]; caption: string }) {
  const max = Math.max(1, ...data.map((d) => d.votes));
  const total = data.reduce((s, d) => s + d.votes, 0);
  return (
    <figure>
      <div className="flex h-28 items-end gap-1" aria-hidden>
        {data.map((d) => (
          <div key={d.bucket} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <div
              className={cx("w-full rounded-t-sm", d.bucket >= 7 ? "bg-brass" : d.bucket >= 5 ? "bg-ink-soft" : "bg-velvet")}
              style={{ height: `${(d.votes / max) * 100}%`, minHeight: d.votes ? 3 : 0 }}
            />
            <span className="tabular text-[10px] text-ink-faint">{d.bucket}</span>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 text-xs text-ink-faint">{caption}</figcaption>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Puntuación</th>
            <th scope="col">Valoraciones</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.bucket}>
              <td>{d.bucket === 10 ? "10" : `${d.bucket} a ${d.bucket},5`}</td>
              <td>{d.votes}</td>
            </tr>
          ))}
          <tr>
            <td>Total</td>
            <td>{total}</td>
          </tr>
        </tbody>
      </table>
    </figure>
  );
}

// Respuesta sí/no como barra proporcional
export function YesShare({ label, yes, total }: { label: string; yes: number; total: number }) {
  const pct = total ? Math.round((yes / total) * 100) : null;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-ink-soft">{label}</span>
        <span className="tabular font-bold text-ink">{pct === null ? "–" : `${pct} %`}</span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-field" aria-hidden>
        <div className="h-full rounded-full bg-ink-soft" style={{ width: `${pct ?? 0}%` }} />
      </div>
      <p className="mt-1 text-[11px] text-ink-faint">{total ? `${yes} de ${total} respuestas` : "Sin respuestas"}</p>
    </div>
  );
}
