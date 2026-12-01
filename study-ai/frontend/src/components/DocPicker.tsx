import { useEffect, useMemo, useState } from "react";
import { FileText, Search, Upload } from "lucide-react";
import { api, type DocumentRow } from "../lib/api";
import { inputCls, useAsync } from "./ui";

/** Selector de documentos de la biblioteca (uno o varios) con subida rápida. */
export function DocPicker({ value, onChange, multiple = true, label = "Documentos de origen" }:
  { value: number[]; onChange: (ids: number[]) => void; multiple?: boolean; label?: string }) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [q, setQ] = useState("");
  const { busy, run } = useAsync();
  const load = () => api.get<DocumentRow[]>("/documents").then(setDocs).catch(() => setDocs([]));
  useEffect(() => { load(); }, []);
  const shown = useMemo(() => docs.filter((d) => d.title.toLowerCase().includes(q.toLowerCase())), [docs, q]);
  const toggle = (id: number) => onChange(multiple ? (value.includes(id) ? value.filter((x) => x !== id) : [...value, id]) : [id]);
  const upload = async (f: File | undefined) => {
    if (!f) return;
    const d = await run(() => api.upload(f), `«${f.name}» subido y analizado`);
    if (d) { await load(); onChange(multiple ? [...value, d.id] : [d.id]); }
  };
  return (
    <fieldset className="flex flex-col gap-2 text-sm">
      <legend className="mb-1.5 font-bold">{label}</legend>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted" aria-hidden />
          <input className={`${inputCls} pl-8`} placeholder="Buscar en tu biblioteca" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar documentos" />
        </div>
        <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 font-bold hover:bg-sunken ${busy ? "opacity-50" : ""}`}>
          <Upload className="size-4" aria-hidden /> {busy ? "Analizando" : "Subir"}
          <input type="file" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} disabled={busy}
            accept=".pdf,.docx,.pptx,.xlsx,.txt,.md,.png,.jpg,.jpeg,.webp,.tif,.tiff,.bmp" />
        </label>
      </div>
      <div className="max-h-56 overflow-y-auto rounded-lg border border-line bg-surface">
        {shown.length === 0 && <p className="px-3 py-4 text-muted">Todavía no hay documentos. Sube tus apuntes para empezar.</p>}
        {shown.map((d) => (
          <label key={d.id} className="flex cursor-pointer items-center gap-2.5 border-b border-line px-3 py-2 last:border-0 hover:bg-sunken">
            <input type={multiple ? "checkbox" : "radio"} name="docpick" checked={value.includes(d.id)} onChange={() => toggle(d.id)} className="accent-[var(--action)]" />
            <FileText className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="truncate">{d.title}</span>
            <span className="ml-auto shrink-0 text-xs text-muted">{d.kind.toUpperCase()}</span>
          </label>
        ))}
      </div>
      {value.length > 0 && <p className="text-xs text-muted">{value.length} seleccionado{value.length > 1 ? "s" : ""}</p>}
    </fieldset>
  );
}
