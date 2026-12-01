import { useEffect, useState } from "react";
import { BookmarkPlus, Trash2 } from "lucide-react";
import { DocPicker } from "../components/DocPicker";
import { Markdown } from "../components/Markdown";
import { Button, Empty, Field, PageHeader, Panel, Segmented, Select, inputCls, useAsync, useToast } from "../components/ui";
import { api, downloadMarkdown, type Status } from "../lib/api";

type Item = { title: string; author: { literal?: string; family?: string; given?: string }[]; issued?: { "date-parts"?: number[][] }; "container-title"?: string; DOI?: string; URL?: string; cited_by_count?: number;
  evaluation?: { reliability: string; strengths: string[]; limitations: string[]; kind: string } };
type Bib = { markdown: string; unverified: number; entries: { id: number; citation: string; in_text: string; verified: boolean }[] };

export default function Research({ status }: { status?: Status | null }) {
  const [tab, setTab] = useState<"buscar" | "bibliografia" | "importar" | "contrastar">("buscar");
  return (
    <div>
      <PageHeader title="Research AI" intro="Busca fuentes académicas reales, evalúa su fiabilidad y crea tu bibliografía. Nunca se inventan referencias." />
      <div className="mb-6 overflow-x-auto">
        <Segmented label="Herramienta" value={tab} onChange={setTab} options={[["buscar", "Buscar fuentes"], ["bibliografia", "Mi bibliografía"], ["importar", "Añadir o importar"], ["contrastar", "Contrastar mis fuentes"]]} />
      </div>
      {tab === "buscar" && <SearchTab enabled={!!status?.external_research} />}
      {tab === "bibliografia" && <BibTab />}
      {tab === "importar" && <ImportTab />}
      {tab === "contrastar" && <ContrastTab />}
    </div>
  );
}

function year(i: Item) { return i.issued?.["date-parts"]?.[0]?.[0] ?? "s. f."; }
function authors(i: Item) { return (i.author ?? []).slice(0, 4).map((a) => a.literal ?? `${a.given ?? ""} ${a.family ?? ""}`.trim()).join(", ") + ((i.author?.length ?? 0) > 4 ? " et al." : ""); }

function SearchTab({ enabled }: { enabled: boolean }) {
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [project, setProject] = useState("General");
  const [items, setItems] = useState<Item[]>([]);
  const { busy, run } = useAsync();
  const save = (it: Item) => run(() => api.post("/research/references", { item: { ...it, _verified: true, _origin: "OpenAlex" }, project }), "Guardada en tu bibliografía");
  return (
    <>
      {!enabled && (
        <p className="mb-4 rounded-lg border border-warn/40 bg-surface p-4 text-sm text-ink-soft">
          La búsqueda en Internet está desactivada para proteger tu privacidad. Para activarla, añade <code>STUDYAI_ALLOW_EXTERNAL_RESEARCH=true</code> al archivo <code>.env</code> y reinicia. Solo se envía el texto que buscas, nunca tus documentos.
        </p>
      )}
      <Panel>
        <form className="grid gap-4 sm:grid-cols-[1fr_140px_180px_auto] sm:items-end" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => api.post<{ results: Item[] }>("/research/search", { query: q, year_from: from ? Number(from) : null })); if (r) setItems(r.results); }}>
          <Field label="Buscar en OpenAlex"><input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Consejo: busca también en inglés" /></Field>
          <Field label="Desde el año"><input className={inputCls} type="number" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="Guardar en el proyecto"><input className={inputCls} value={project} onChange={(e) => setProject(e.target.value)} /></Field>
          <Button type="submit" busy={busy} disabled={!enabled || q.trim().length < 2}>Buscar</Button>
        </form>
      </Panel>
      <ul className="mt-6 space-y-3">
        {items.map((it, i) => (
          <li key={i} className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-serif text-lg">{it.title}</p>
                <p className="text-sm text-ink-soft">{authors(it)} ({year(it)}){it["container-title"] ? `, ${it["container-title"]}` : ""}</p>
                {it.DOI && <a className="text-sm text-action underline" href={`https://doi.org/${it.DOI}`} target="_blank" rel="noreferrer noopener">doi.org/{it.DOI}</a>}
              </div>
              <Button variant="ghost" onClick={() => save(it)}><BookmarkPlus className="size-4" aria-hidden /> Guardar</Button>
            </div>
            {it.evaluation && (
              <p className="mt-3 text-sm"><strong>Fiabilidad {it.evaluation.reliability}</strong>, fuente {it.evaluation.kind}. <span className="text-muted">{[...it.evaluation.strengths, ...it.evaluation.limitations].join(" ")}</span></p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function BibTab() {
  const [style, setStyle] = useState("apa");
  const [project, setProject] = useState("");
  const [bib, setBib] = useState<Bib | null>(null);
  const toast = useToast();
  const load = () => api.get<Bib>(`/research/bibliography?style=${style}${project ? `&project=${encodeURIComponent(project)}` : ""}`).then(setBib).catch(() => {});
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [style, project]);
  const del = async (id: number) => { await api.del(`/research/references/${id}`); load(); };
  return (
    <Panel>
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Estilo"><Select value={style} onChange={setStyle} options={[["apa", "APA 7"], ["mla", "MLA 9"], ["chicago", "Chicago (autor-fecha)"], ["harvard", "Harvard"]]} /></Field>
        <Field label="Proyecto"><input className={inputCls} value={project} onChange={(e) => setProject(e.target.value)} placeholder="Todos" /></Field>
        {bib && bib.entries.length > 0 && (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => navigator.clipboard.writeText(bib.entries.map((e) => e.citation.replace(/\*/g, "")).join("\n")).then(() => toast("Bibliografía copiada"))}>Copiar</Button>
            <Button variant="ghost" onClick={() => downloadMarkdown(bib.markdown, "docx", "Bibliografia")}>Descargar Word</Button>
          </div>
        )}
      </div>
      {!bib || bib.entries.length === 0 ? <div className="mt-5"><Empty title="Tu bibliografía está vacía">Guarda fuentes desde la búsqueda o impórtalas desde Zotero o Mendeley.</Empty></div> : (
        <>
          {bib.unverified > 0 && <p className="mt-4 text-sm text-warn">{bib.unverified} referencias no están verificadas en una base de datos: comprueba sus datos en la fuente original.</p>}
          <ul className="mt-4 divide-y divide-line">
            {bib.entries.map((e) => (
              <li key={e.id} className="flex items-start gap-3 py-3">
                <div className="flex-1"><Markdown md={e.citation + (e.verified ? "" : " _(no verificada)_")} className="!text-base" /><p className="text-sm text-muted">En el texto: {e.in_text}</p></div>
                <button className="rounded-md p-1.5 text-muted hover:bg-sunken hover:text-bad" onClick={() => del(e.id)} aria-label="Eliminar referencia"><Trash2 className="size-4" /></button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function ImportTab() {
  const [text, setText] = useState("");
  const [format, setFormat] = useState("bibtex");
  const [project, setProject] = useState("General");
  const [doi, setDoi] = useState("");
  const [manual, setManual] = useState({ title: "", authors: "", year: "", container: "", url: "" });
  const { busy, run } = useAsync();
  const addManual = () => run(() => api.post("/research/references", { project, item: {
    title: manual.title, "container-title": manual.container, URL: manual.url,
    issued: manual.year ? { "date-parts": [[Number(manual.year)]] } : {},
    author: manual.authors.split(";").map((a) => a.trim()).filter(Boolean).map((a) => a.includes(",") ? { family: a.split(",")[0].trim(), given: a.split(",")[1].trim() } : { literal: a }),
    _verified: false, _origin: "manual" } }), "Referencia añadida (no verificada)");
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel>
        <h2 className="font-bold">Importar de Zotero, Mendeley o Google Scholar</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Formato"><Select value={format} onChange={setFormat} options={[["bibtex", "BibTeX (.bib)"], ["ris", "RIS (.ris)"]]} /></Field>
          <Field label="Proyecto"><input className={inputCls} value={project} onChange={(e) => setProject(e.target.value)} /></Field>
        </div>
        <textarea className={`${inputCls} mt-4 min-h-40 font-mono text-xs`} value={text} onChange={(e) => setText(e.target.value)} aria-label="Referencias a importar" placeholder="@article{…}" />
        <Button className="mt-3" busy={busy} disabled={!text.trim()} onClick={() => run(() => api.post<{ imported: unknown[] }>("/research/import", { text, format, project }), "Referencias importadas")}>Importar</Button>
      </Panel>
      <div className="space-y-6">
        <Panel>
          <h2 className="font-bold">Verificar un DOI</h2>
          <div className="mt-3 flex gap-2">
            <input className={inputCls} value={doi} onChange={(e) => setDoi(e.target.value)} placeholder="10.xxxx/xxxxx" aria-label="DOI" />
            <Button variant="ghost" busy={busy} onClick={async () => {
              const r = await run(() => api.post<{ verified: boolean; reason?: string; item?: Item }>("/research/verify-doi", { doi }));
              if (r?.verified && r.item) { await run(() => api.post("/research/references", { item: r.item, project }), "DOI verificado y guardado"); }
              else if (r) alert(r.reason);
            }}>Verificar y guardar</Button>
          </div>
        </Panel>
        <Panel>
          <h2 className="font-bold">Añadir a mano</h2>
          <div className="mt-3 grid gap-3">
            <input className={inputCls} placeholder="Título" value={manual.title} onChange={(e) => setManual({ ...manual, title: e.target.value })} aria-label="Título" />
            <input className={inputCls} placeholder="Autores: Apellido, Nombre; Apellido, Nombre" value={manual.authors} onChange={(e) => setManual({ ...manual, authors: e.target.value })} aria-label="Autores" />
            <div className="grid grid-cols-2 gap-3">
              <input className={inputCls} placeholder="Año" value={manual.year} onChange={(e) => setManual({ ...manual, year: e.target.value })} aria-label="Año" />
              <input className={inputCls} placeholder="Revista, editorial o web" value={manual.container} onChange={(e) => setManual({ ...manual, container: e.target.value })} aria-label="Publicación" />
            </div>
            <input className={inputCls} placeholder="Enlace (opcional)" value={manual.url} onChange={(e) => setManual({ ...manual, url: e.target.value })} aria-label="Enlace" />
            <Button variant="ghost" disabled={!manual.title.trim()} onClick={addManual} className="justify-self-start">Añadir referencia</Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function ContrastTab() {
  const [docs, setDocs] = useState<number[]>([]);
  const [res, setRes] = useState<{ common_concepts: string[]; documents: { title: string; unique_concepts: string[] }[]; possible_conflicts: { term: string; versions: { doc: string; definition: string }[] }[]; overlaps: { a: string; b: string }[]; note: string } | null>(null);
  const { busy, run } = useAsync();
  return (
    <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <Panel><DocPicker value={docs} onChange={setDocs} label="Fuentes a contrastar (dos o más)" />
        <Button className="mt-4" busy={busy} disabled={docs.length < 2} onClick={async () => { const r = await run(() => api.post<typeof res>("/research/contrast", { document_ids: docs })); if (r) setRes(r); }}>Contrastar</Button></Panel>
      {res && (
        <Panel>
          <h2 className="font-bold">Coinciden en</h2><p className="mt-1 text-sm text-ink-soft">{res.common_concepts.join(", ") || "Ningún concepto principal en común."}</p>
          <h2 className="mt-5 font-bold">Posibles contradicciones</h2>
          {res.possible_conflicts.length === 0 ? <p className="mt-1 text-sm text-muted">No se han detectado definiciones distintas del mismo término.</p> : res.possible_conflicts.map((c) => (
            <div key={c.term} className="mt-2 text-sm"><p className="font-bold">{c.term}</p><ul className="list-disc pl-5 text-ink-soft">{c.versions.map((v, i) => <li key={i}><strong>{v.doc}:</strong> {v.definition}</li>)}</ul></div>
          ))}
          <h2 className="mt-5 font-bold">Solo aparece en…</h2>
          {res.documents.map((d) => <p key={d.title} className="mt-1 text-sm"><strong>{d.title}:</strong> <span className="text-ink-soft">{d.unique_concepts.join(", ") || "—"}</span></p>)}
          <p className="mt-5 text-xs text-muted">{res.note}</p>
        </Panel>
      )}
    </div>
  );
}
