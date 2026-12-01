import { CircleAlert, CircleCheck } from "lucide-react";
import type { Quality } from "../lib/api";

export function QualityPanel({ q }: { q?: Quality | null }) {
  if (!q || !q.checks) return null;
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">
        Revisión automática: <strong className="text-ink">{q.passed} de {q.total}</strong> comprobaciones superadas.
      </p>
      <ul className="space-y-2.5">
        {q.checks.map((c) => (
          <li key={c.name} className="text-sm">
            <div className="flex items-start gap-2">
              {c.passed ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-label="Superada" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-label="Revisar" />}
              <div>
                <span className="font-bold">{c.name}</span>
                <span className="text-muted">: {c.detail}</span>
                {!!c.unsupported?.length && (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-xs text-action">Ver {c.unsupported.length} afirmaciones a revisar</summary>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-ink-soft">
                      {c.unsupported.map((u, i) => <li key={i}>{u.sentence}</li>)}
                    </ul>
                  </details>
                )}
                {!!c.missing?.length && <p className="mt-0.5 text-xs text-ink-soft">Faltan: {c.missing.join(", ")}</p>}
                {!!c.issues?.length && <ul className="mt-1 list-disc pl-5 text-xs text-ink-soft">{c.issues.map((x, i) => <li key={i}>{x}</li>)}</ul>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
