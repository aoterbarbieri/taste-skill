"use client";
import { useActionState, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { submitReport, voteReview } from "@/app/actions/social";
import { FlagIcon, ThumbDownIcon, ThumbUpIcon } from "./icons";
import { Button, cx, inputClass } from "./ui";

export function SpoilerGate({ children }: { children: React.ReactNode }) {
  const [shown, setShown] = useState(false);
  if (shown) return <>{children}</>;
  return (
    <div className="relative">
      <div className="spoiler-veil" aria-hidden>
        {/* Texto sustituto: el contenido real no se renderiza hasta que se pide */}
        <p className="text-ink-soft">
          Esta crítica contiene detalles importantes de la trama que pueden estropear la película a quien no la haya
          visto todavía. Pulsa para mostrarla.
        </p>
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <button
          type="button"
          onClick={() => setShown(true)}
          className="rounded-[var(--radius-card)] bg-velvet-soft px-4 py-2 text-sm font-semibold text-velvet hover:bg-velvet hover:text-white"
        >
          Contiene spoilers · Mostrar
        </button>
      </div>
    </div>
  );
}

export function VoteButtons({
  reviewId,
  helpful,
  notHelpful,
  myVote,
  disabled,
}: {
  reviewId: number;
  helpful: number;
  notHelpful: number;
  myVote: boolean | null;
  disabled?: boolean;
}) {
  const path = usePathname();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [state, setOptimistic] = useOptimistic(
    { helpful, notHelpful, myVote },
    (s, vote: boolean) => {
      const next = { ...s };
      if (s.myVote === vote) {
        next.myVote = null;
        if (vote) next.helpful--;
        else next.notHelpful--;
      } else {
        if (s.myVote === true) next.helpful--;
        if (s.myVote === false) next.notHelpful--;
        next.myVote = vote;
        if (vote) next.helpful++;
        else next.notHelpful++;
      }
      return next;
    },
  );

  const vote = (v: boolean) =>
    start(async () => {
      setOptimistic(v);
      const res = await voteReview(reviewId, v, path);
      setMessage(res.ok ? null : res.message ?? "No se pudo votar");
    });

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-ink-faint">¿Te ha resultado útil?</span>
      <button
        type="button"
        disabled={pending || disabled}
        onClick={() => vote(true)}
        aria-pressed={state.myVote === true}
        className={cx(
          "inline-flex min-h-9 items-center gap-1.5 rounded px-2.5 font-semibold disabled:opacity-60",
          state.myVote === true ? "bg-brass text-on-brass" : "bg-raised text-ink-soft hover:text-ink",
        )}
      >
        <ThumbUpIcon width={16} height={16} /> Sí <span className="tabular">{state.helpful}</span>
      </button>
      <button
        type="button"
        disabled={pending || disabled}
        onClick={() => vote(false)}
        aria-pressed={state.myVote === false}
        className={cx(
          "inline-flex min-h-9 items-center gap-1.5 rounded px-2.5 font-semibold disabled:opacity-60",
          state.myVote === false ? "bg-ink text-ground" : "bg-raised text-ink-soft hover:text-ink",
        )}
      >
        <ThumbDownIcon width={16} height={16} /> No <span className="tabular">{state.notHelpful}</span>
      </button>
      {disabled ? <span className="text-ink-faint">(es tu crítica)</span> : null}
      {message ? (
        <span role="status" className="text-velvet">
          {message}{" "}
          {message.includes("Entra") ? (
            <Link className="underline" href={`/entrar?next=${encodeURIComponent(path)}`}>
              Entrar
            </Link>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

const REASONS: [string, string][] = [
  ["spam", "Spam o publicidad"],
  ["offensive", "Lenguaje ofensivo"],
  ["harassment", "Acoso"],
  ["spoiler", "Spoiler sin marcar"],
  ["incorrect_info", "Información incorrecta"],
  ["manipulation", "Valoración fraudulenta o manipulada"],
  ["other", "Otro motivo"],
];

export function ReportButton({
  targetType,
  targetId,
  label = "Denunciar",
}: {
  targetType: "review" | "review_comment" | "profile" | "cinema_review" | "list" | "movie" | "cinema";
  targetId: string | number;
  label?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(submitReport, {});
  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="inline-flex min-h-9 items-center gap-1.5 rounded px-2 text-xs text-ink-faint hover:bg-raised hover:text-ink"
      >
        <FlagIcon width={15} height={15} /> {label}
      </button>
      <dialog
        ref={dialogRef}
        className="m-auto w-[min(92vw,440px)] rounded-[var(--radius-card)] bg-surface p-0 text-ink backdrop:bg-black/70"
        aria-labelledby={`report-title-${targetType}-${targetId}`}
      >
        <form action={action} className="space-y-4 p-6">
          <h2 id={`report-title-${targetType}-${targetId}`} className="marquee text-2xl">
            Denunciar contenido
          </h2>
          <input type="hidden" name="targetType" value={targetType} />
          <input type="hidden" name="targetId" value={String(targetId)} />
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm text-ink-soft">Motivo</legend>
            {REASONS.map(([value, text], i) => (
              <label key={value} className="flex items-center gap-2 text-sm">
                <input type="radio" name="reason" value={value} defaultChecked={i === 0} className="accent-[var(--brass)]" />
                {text}
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor={`details-${targetType}-${targetId}`} className="text-sm text-ink-soft">
              Detalles (opcional)
            </label>
            <textarea id={`details-${targetType}-${targetId}`} name="details" maxLength={1000} rows={3} className={cx(inputClass, "mt-1")} />
          </div>
          {state.message ? (
            <p role="status" className={state.ok ? "text-sm text-good" : "text-sm text-velvet"}>
              {state.message}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => dialogRef.current?.close()}>
              {state.ok ? "Cerrar" : "Cancelar"}
            </Button>
            {!state.ok ? (
              <Button type="submit" disabled={pending}>
                {pending ? "Enviando…" : "Enviar denuncia"}
              </Button>
            ) : null}
          </div>
        </form>
      </dialog>
    </>
  );
}
