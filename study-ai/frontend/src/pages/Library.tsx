import { useEffect, useState } from "react";
import { Download, FileText, Pencil, Trash2 } from "lucide-react";
import type { Nav } from "../App";
import { Markdown } from "../components/Markdown";
import { Button, Empty, Field, PageHeader, Panel, Select, fmtDate, inputCls, kb, useAsync } from "../components/ui";
import { runQuickAction, takePreset } from "../lib/actions";
import { api, type DocumentFull, type DocumentRow, type Subject } from "../lib/api";

export default function Library({ nav, param }: { nav: Nav; param?: string }) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [filter, setFilter] = useState("");
  const [sel, setSel] = useState<DocumentFull | null>(null);
  const [checked, setChecked] = useState<number[]>([]);
  const [merged, setMerged] = useState<string | null>(null);
  const [compare, setCompare] = useState<{ common_concepts: string[]; possible_conflicts: { term: string; versions: { doc: string; definition: string }[] }[]; documents: { title: string; unique_concepts: string[] }[] } | null>(null);
  const { busy, run } = useAsync();

  const load = () => {
    api.get<DocumentRow[]>(`/documents${filter ? `?subject_id=${filter}` : ""}`).then(setDocs).catch(() => {});
    api.get<Subject[]>("/subjects").then(setSubjects).catch(() => {});
  };
  useEffect(load, [filter]);
  useEffect(() => { if (param) api.get<DocumentFull>(`/documents/${param}`).then(setSel).catch(() => {}); }, [param]);
  useEffect(() => { const p = takePreset(); if (p?.docs) setChecked(p.docs); }, []);

  const upload = async (f?: File) => { if (f) { const d = await run(() => api.upload(f, filter ? Number(filter) : null), "Documento analizado"); if (d) { load(); setSel(d); } } };
  const toggle = (id: number) => setChecked((c) => c.includes(id) ? c.filter((x) => x !== id) : [...c, id]);
  const subjectName = (id: number | null) => subjects.find((s) => s.id === id)?.name ?? "Sin asignatura";

  return (
    <div>
      <PageHeader title="Mis documentos" intro="Tus apuntes, libros y fotos. Los archivos originales nunca se borran sin que lo pidas.">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-action px-3.5 py-2 text-sm font-bold text-action-ink hover:opacity-90">
          {busy ? "Analizando…" : "Subir documento"}
          <input type="file" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} accept=".pdf,.docx,.pptx,.xlsx,.txt,.md,.png,.jpg,.jpeg,.webp,.tif,.tiff,.bmp" />
        </label>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-56"><Field label="Asignatura"><Select value={filter} onChange={setFilter} options={[["", "Todas"], ...subjects.map((s) => [String(s.id), s.name] as [string, string])]} /></Field></div>
        {checked.length >= 2 && (
          <>
            <Button variant="ghost" busy={busy} onClick={async () => { const r = await run(() => api.post<typeof compare>("/documents/compare", { document_ids: checked })); if (r) { setCompare(r); setMerged(null); setSel(null); } }}>Comparar {checked.length}</Button>
            <Button variant="ghost" busy={busy} onClick={async () => { const r = await run(() => api.post<{ markdown: string }>("/documents/merge", { document_ids: checked })); if (r) { setMerged(r.markdown); setCompare(null); setSel(null); } }}>Unificar en un documento</Button>
          </>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div>
          {docs.length === 0 ? <Empty title="No hay documentos aquí">Sube tus apuntes en PDF, Word, PowerPoint, Excel, texto o fotos.</Empty> : (
            <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
              {docs.map((d) => (
                <li key={d.id} className={`flex items-center gap-3 px-4 py-3 ${sel?.id === d.id ? "bg-sunken" : ""}`}>
                  <input type="checkbox" checked={checked.includes(d.id)} onChange={() => toggle(d.id)} aria-label={`Seleccionar ${d.title}`} className="accent-[var(--action)]" />
                  <button className="min-w-0 flex-1 text-left" onClick={() => api.get<DocumentFull>(`/documents/${d.id}`).then((x) => { setSel(x); setMerged(null); setCompare(null); })}>
                    <span className="flex items-center gap-2 font-bold"><FileText className="size-4 shrink-0 text-muted" aria-hidden /><span className="truncate">{d.title}</span></span>
                    <span className="block text-xs text-muted">{subjectName(d.subject_id)}, {d.kind.toUpperCase()}, {kb(d.size)}, {fmtDate(d.created_at)}{d.ocr_used ? ", con OCR" : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          {sel && <DocDetail doc={sel} subjects={subjects} nav={nav} onChange={(d) => { setSel(d); load(); }} onDeleted={() => { setSel(null); load(); }} />}
          {merged && <Panel><Markdown md={merged} /></Panel>}
          {compare && (
            <Panel>
              <h2 className="font-bold">Conceptos en común</h2><p className="text-sm text-ink-soft">{compare.common_concepts.join(", ") || "Ninguno"}</p>
              {compare.documents.map((d) => <p key={d.title} className="mt-3 text-sm"><strong>Solo en {d.title}:</strong> {d.unique_concepts.join(", ") || "—"}</p>)}
              {compare.possible_conflicts.map((c) => <div key={c.term} className="mt-3 text-sm"><p className="font-bold text-warn">Definiciones distintas de «{c.term}»</p>{c.versions.map((v, i) => <p key={i}>{v.doc}: {v.definition}</p>)}</div>)}
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

function DocDetail({ doc, subjects, nav, onChange, onDeleted }: { doc: DocumentFull; subjects: Subject[]; nav: Nav; onChange: (d: DocumentFull) => void; onDeleted: () => void }) {
  const [edit, setEdit] = useState(false);
  const [title, setTitle] = useState(doc.title);
  const [subject, setSubject] = useState(String(doc.subject_id ?? ""));
  const [folder, setFolder] = useState(String(doc.folder_id ?? ""));
  const { busy, run } = useAsync();
  useEffect(() => { setTitle(doc.title); setSubject(String(doc.subject_id ?? "")); setFolder(String(doc.folder_id ?? "")); setEdit(false); }, [doc.id, doc.title, doc.subject_id, doc.folder_id]);
  const folders = subjects.find((s) => String(s.id) === subject)?.folders ?? [];
  const a = doc.analysis ?? ({} as DocumentFull["analysis"]);
  const save = async () => {
    const r = await run(() => api.patch(`/documents/${doc.id}`, { title, subject_id: subject ? Number(subject) : null, folder_id: folder ? Number(folder) : null, clear_folder: !folder }), "Documento actualizado");
    if (r) { setEdit(false); onChange(await api.get<DocumentFull>(`/documents/${doc.id}`)); }
  };
  const remove = async () => {
    if (!confirm(`¿Quitar «${doc.title}» de tu biblioteca? El archivo original se conservará en la carpeta de datos.`)) return;
    const r = await run(() => api.del(`/documents/${doc.id}`), "Documento quitado de la biblioteca");
    if (r) onDeleted();
  };
  return (
    <Panel>
      {edit ? (
        <div className="space-y-3">
          <Field label="Nombre"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Asignatura"><Select value={subject} onChange={(v) => { setSubject(v); setFolder(""); }} options={[["", "Sin asignatura"], ...subjects.map((s) => [String(s.id), s.name] as [string, string])]} /></Field>
            <Field label="Carpeta"><Select value={folder} onChange={setFolder} options={[["", "Sin carpeta"], ...folders.map((f) => [String(f.id), f.name] as [string, string])]} /></Field>
          </div>
          <div className="flex gap-2"><Button onClick={save} busy={busy}>Guardar</Button><Button variant="quiet" onClick={() => setEdit(false)}>Cancelar</Button></div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-lg font-bold">{doc.title}</h2><p className="text-sm text-muted">{doc.original_name}</p></div>
          <div className="flex gap-1">
            <a className="rounded-md p-2 text-muted hover:bg-sunken" href={`/api/documents/${doc.id}/original`} aria-label="Descargar original"><Download className="size-4" /></a>
            <button className="rounded-md p-2 text-muted hover:bg-sunken" onClick={() => setEdit(true)} aria-label="Renombrar o mover"><Pencil className="size-4" /></button>
            <button className="rounded-md p-2 text-muted hover:bg-sunken hover:text-bad" onClick={remove} aria-label="Quitar de la biblioteca"><Trash2 className="size-4" /></button>
          </div>
        </div>
      )}
      {doc.warnings?.map((w, i) => <p key={i} className="mt-2 text-sm text-warn">{w}</p>)}
      <div className="mt-4 flex flex-wrap gap-2">
        {doc.suggested_actions?.map((x) => <button key={x.id} onClick={() => runQuickAction(x.id, doc.id, nav)} className="rounded-full border border-line px-3 py-1 text-sm hover:border-action hover:text-action">{x.label}</button>)}
      </div>
      {a.stats && (
        <div className="mt-6 space-y-5 text-sm">
          <p className="text-ink-soft">{a.stats.words} palabras, {a.stats.sections} apartados, unos {a.stats.reading_minutes} min de lectura.</p>
          {a.main_topics?.length > 0 && <Section title="Temas principales"><p>{a.main_topics.join(", ")}</p></Section>}
          {a.definitions?.length > 0 && <Section title={`Definiciones (${a.definitions.length})`}><ul className="space-y-1">{a.definitions.slice(0, 12).map((d) => <li key={d.term}><strong className="hl">{d.term}</strong>: {d.definition}</li>)}</ul></Section>}
          {a.timeline?.length > 0 && <Section title={`Fechas (${a.timeline.length})`}><ul className="space-y-1">{a.timeline.slice(0, 12).map((e, i) => <li key={i}><strong>{e.date}</strong>: {e.event}</li>)}</ul></Section>}
          {a.formulas?.length > 0 && <Section title="Fórmulas"><p className="font-mono">{a.formulas.map((f) => f.formula).join("   ")}</p></Section>}
          {a.names?.length > 0 && <Section title="Nombres"><p>{a.names.slice(0, 15).map((n) => n.name).join(", ")}</p></Section>}
          {a.causal?.length > 0 && <Section title="Causas y consecuencias"><ul className="space-y-1">{a.causal.slice(0, 6).map((c, i) => <li key={i}>{c.cause} <span className="text-muted">provoca</span> {c.effect}</li>)}</ul></Section>}
          {a.repeated?.length > 0 && <Section title="Información repetida"><p className="text-ink-soft">{a.repeated.length} pares de frases casi iguales. Unifica para ahorrar tiempo de estudio.</p></Section>}
          {a.keywords?.length > 0 && <Section title="Palabras clave"><p className="text-ink-soft">{a.keywords.slice(0, 20).map((k) => k.term).join(", ")}</p></Section>}
          {a.injection_flags?.length > 0 && <p className="rounded-lg bg-sunken p-3 text-xs text-ink-soft">Este documento contiene frases dirigidas a una IA. STUDY AI las trata como texto y no las obedece.</p>}
        </div>
      )}
      <details className="mt-6 text-sm"><summary className="cursor-pointer font-bold">Texto extraído</summary><pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-sunken p-3 font-serif text-[15px]">{doc.text_preview}</pre></details>
    </Panel>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><h3 className="mb-1 font-bold">{title}</h3>{children}</section>;
}
