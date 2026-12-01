import { Notice } from "./ui";

export function AdminFlash({ sp }: { sp: Record<string, string | undefined> }) {
  if (sp.error) return <div className="mb-6"><Notice tone="warn">{sp.error}</Notice></div>;
  if (sp.hecho) return <div className="mb-6"><Notice tone="ok">{sp.hecho === "1" ? "Hecho." : sp.hecho}</Notice></div>;
  return null;
}

export function Table({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] bg-surface">
      <table className="w-full min-w-[720px] text-left text-sm [&_td]:px-3 [&_td]:py-2.5 [&_th]:px-3 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-medium [&_th]:text-ink-faint [&_tbody_tr]:border-t [&_tbody_tr]:border-line">
        {children}
      </table>
    </div>
  );
}
