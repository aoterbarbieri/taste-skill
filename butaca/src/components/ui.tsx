import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "danger";

const buttonBase =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--radius-card)] font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 min-h-11 px-4 text-sm";
const buttonVariants: Record<Variant, string> = {
  primary: "bg-brass text-on-brass hover:bg-brass-strong",
  secondary: "bg-raised text-ink hover:bg-field",
  ghost: "text-ink-soft hover:text-ink hover:bg-raised",
  danger: "bg-velvet-soft text-velvet hover:bg-velvet hover:text-white",
};

export function buttonClass(variant: Variant = "primary", extra?: string) {
  return cx(buttonBase, buttonVariants[variant], extra);
}

export function Button({ variant = "primary", className, ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}

export function LinkButton({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}

export function SectionHeading({
  title,
  children,
  action,
  id,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div className="max-w-2xl">
        <h2 id={id} className="marquee text-3xl text-ink sm:text-4xl">
          {title}
        </h2>
        {children ? <p className="mt-1.5 text-sm text-ink-soft">{children}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-sm bg-velvet-soft px-1.5 py-0.5 text-[11px] font-semibold text-velvet",
        className,
      )}
      title="Contenido ficticio de demostración"
    >
      Demostración
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] bg-surface px-6 py-10 text-center">
      <p className="marquee text-2xl text-ink">{title}</p>
      {children ? <div className="mx-auto mt-2 max-w-md text-sm text-ink-soft">{children}</div> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "ok"; children: ReactNode }) {
  return (
    <div
      role={tone === "warn" ? "alert" : "status"}
      className={cx(
        "rounded-[var(--radius-card)] px-4 py-3 text-sm",
        tone === "warn" && "bg-velvet-soft text-ink",
        tone === "info" && "bg-raised text-ink-soft",
        tone === "ok" && "bg-raised text-good",
      )}
    >
      {children}
    </div>
  );
}

export const inputClass =
  "w-full rounded-[var(--radius-card)] bg-field px-3 py-2.5 text-sm text-ink placeholder:text-ink-faint outline-none ring-1 ring-transparent focus:ring-brass min-h-11";

export function Field({
  label,
  name,
  error,
  hint,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error ? <p className="text-xs text-ink-faint">{hint}</p> : null}
      {error ? (
        <p id={`${name}-error`} className="text-xs font-medium text-velvet">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  hrefFor,
}: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Paginación" className="mt-8 flex items-center justify-center gap-2 text-sm">
      {page > 1 ? (
        <Link className={buttonClass("secondary")} href={hrefFor(page - 1)} rel="prev">
          Anterior
        </Link>
      ) : (
        <span className={buttonClass("secondary", "pointer-events-none opacity-40")} aria-disabled="true">
          Anterior
        </span>
      )}
      <span className="tabular px-3 text-ink-soft" aria-current="page">
        Página {page} de {totalPages}
      </span>
      {page < totalPages ? (
        <Link className={buttonClass("secondary")} href={hrefFor(page + 1)} rel="next">
          Siguiente
        </Link>
      ) : (
        <span className={buttonClass("secondary", "pointer-events-none opacity-40")} aria-disabled="true">
          Siguiente
        </span>
      )}
    </nav>
  );
}

export function Container({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx("mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-10", className)} {...props} />;
}

export function Freshness({ label, date }: { label: string; date: string | null }) {
  if (!date) return null;
  const d = new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Madrid",
  }).format(new Date(date));
  return (
    <p className="text-xs text-ink-faint">
      {label} · actualizado el {d}
    </p>
  );
}
