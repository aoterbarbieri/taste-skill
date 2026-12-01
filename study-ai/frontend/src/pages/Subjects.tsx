import { useEffect, useState } from "react";
import { FolderPlus, Pencil, Trash2 } from "lucide-react";
import { Button, Empty, Field, PageHeader, Panel, Select, inputCls, useAsync } from "../components/ui";
import { api, type Subject } from "../lib/api";

const COLORS = ["#4f46e5", "#0891b2", "#059669", "#d97706", "#dc2626", "#7c3aed", "#db2777", "#475569"];

export default function Subjects() {
  const [subs, setSubs] = useState<Subject[]>([]);
  const [catalog, setCatalog] = useState<Record<string, string[]>>({});
  const [name, setName] = useState("");
  const [program, setProgram] = useState("IB");
  const [group, setGroup] = useState("3");
  const [level, setLevel] = useState("HL");
  const [color, setColor] = useState(COLORS[0]);
  const { busy, run } = useAsync();
  const load = () => api.get<Subject[]>("/subjects").then(setSubs).catch(() => {});
  useEffect(() => { load(); api.get<{ subjects: Record<string, string[]> }>("/ib/reference").then((r) => setCatalog(r.subjects)).catch(() => {}); }, []);

  const create = async () => {
    const r = await run(() => api.post("/subjects", { name, program, ib_group: program === "IB" && /^\d$/.test(group) ? Number(group) : null, level: program === "IB" ? level : null, color }), `Asignatura «${name}» creada`);
    if (r) { setName(""); load(); }
  };
  const suggestions = program === "IB" ? (catalog[group] ?? []) : (catalog.bachillerato_es ?? []);
  return (
    <div>
      <PageHeader title="Mis asignaturas" intro="Organiza tus documentos y resultados por asignatura y carpeta." />
      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <Panel>
          <h2 className="font-bold">Nueva asignatura</h2>
          <div className="mt-3 space-y-3">
            <Field label="Programa"><Select value={program} onChange={setProgram} options={[["IB", "Bachillerato Internacional"], ["Bachillerato", "Bachillerato español"], ["Otro", "Otro"]]} /></Field>
            {program === "IB" && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Grupo"><Select value={group} onChange={setGroup} options={[["1", "1 Lengua A"], ["2", "2 Adquisición"], ["3", "3 Individuos"], ["4", "4 Ciencias"], ["5", "5 Matemáticas"], ["6", "6 Artes"], ["core", "Núcleo"]]} /></Field>
                <Field label="Nivel"><Select value={level} onChange={setLevel} options={[["HL", "Superior (HL)"], ["SL", "Medio (SL)"]]} /></Field>
              </div>
            )}
            <Field label="Nombre"><input className={inputCls} list="subj-sugg" value={name} onChange={(e) => setName(e.target.value)} placeholder="Escribe o elige" /></Field>
            <datalist id="subj-sugg">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
            <fieldset><legend className="mb-1.5 text-sm font-bold">Color</legend>
              <div className="flex gap-2">{COLORS.map((c) => <button key={c} onClick={() => setColor(c)} aria-label={`Color ${c}`} aria-pressed={color === c} className={`size-7 rounded-full ${color === c ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : ""}`} style={{ background: c }} />)}</div>
            </fieldset>
            <p className="text-xs text-muted">Se crean las carpetas Apuntes, Esquemas, Resúmenes y Exámenes.</p>
            <Button onClick={create} busy={busy} disabled={!name.trim()}>Crear asignatura</Button>
          </div>
        </Panel>
        <div className="space-y-4">
          {subs.length === 0 && <Empty title="Aún no tienes asignaturas">Crea la primera para organizar tus apuntes.</Empty>}
          {subs.map((s) => <SubjectCard key={s.id} s={s} reload={load} />)}
        </div>
      </div>
    </div>
  );
}

function SubjectCard({ s, reload }: { s: Subject; reload: () => void }) {
  const [newFolder, setNewFolder] = useState("");
  const [renaming, setRenaming] = useState<number | null>(null);
  const [rename, setRename] = useState("");
  const { run } = useAsync();
  return (
    <Panel>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="size-3 rounded-full" style={{ background: s.color }} aria-hidden />
          <div>
            <h2 className="text-lg font-bold">{s.name}</h2>
            <p className="text-sm text-muted">{s.program === "IB" ? `IB${s.ib_group ? `, grupo ${s.ib_group}` : ""}${s.level ? `, ${s.level}` : ""}` : s.program}. {s.documents} documentos, {s.outputs} resultados.</p>
          </div>
        </div>
        <div className="flex gap-1">
          <a href="#/documentos" className="rounded-md px-2 py-1 text-sm text-action hover:underline">Ver documentos</a>
          <button className="rounded-md p-1.5 text-muted hover:text-bad" aria-label={`Eliminar ${s.name}`} onClick={async () => { if (confirm(`¿Eliminar la asignatura «${s.name}»? Los documentos y resultados se conservan.`)) { await run(() => api.del(`/subjects/${s.id}`), "Asignatura eliminada"); reload(); } }}><Trash2 className="size-4" /></button>
        </div>
      </div>
      <ul className="mt-4 flex flex-wrap gap-2">
        {s.folders.map((f) => (
          <li key={f.id} className="flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-sm">
            {renaming === f.id ? (
              <form onSubmit={async (e) => { e.preventDefault(); await run(() => api.patch(`/folders/${f.id}`, { name: rename })); setRenaming(null); reload(); }}>
                <input autoFocus className="w-32 bg-transparent outline-none" value={rename} onChange={(e) => setRename(e.target.value)} onBlur={() => setRenaming(null)} aria-label="Nuevo nombre" />
              </form>
            ) : <span>{f.name}</span>}
            <button className="text-muted hover:text-ink" aria-label={`Renombrar ${f.name}`} onClick={() => { setRenaming(f.id); setRename(f.name); }}><Pencil className="size-3" /></button>
            <button className="text-muted hover:text-bad" aria-label={`Eliminar carpeta ${f.name}`} onClick={async () => { if (confirm(`¿Eliminar la carpeta «${f.name}»? Sus documentos se conservan.`)) { await run(() => api.del(`/folders/${f.id}`)); reload(); } }}><Trash2 className="size-3" /></button>
          </li>
        ))}
        <li>
          <form className="flex items-center gap-1" onSubmit={async (e) => { e.preventDefault(); if (!newFolder.trim()) return; await run(() => api.post("/folders", { subject_id: s.id, name: newFolder })); setNewFolder(""); reload(); }}>
            <input className="w-36 rounded-lg border border-dashed border-line bg-transparent px-2.5 py-1 text-sm" placeholder="Nueva carpeta" value={newFolder} onChange={(e) => setNewFolder(e.target.value)} aria-label="Nombre de la nueva carpeta" />
            <button type="submit" className="rounded-md p-1 text-muted hover:text-ink" aria-label="Crear carpeta"><FolderPlus className="size-4" /></button>
          </form>
        </li>
      </ul>
    </Panel>
  );
}
