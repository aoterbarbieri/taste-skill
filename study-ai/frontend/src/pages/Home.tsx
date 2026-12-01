import { useEffect, useRef, useState } from "react";
import { BookOpenText, ClipboardCheck, FileUp, NotebookPen, Presentation, SendHorizontal, Shapes, Sparkles } from "lucide-react";
import type { Nav } from "../App";
import { Button, fmtDate, inputCls, useAsync } from "../components/ui";
import { api, type DocumentFull, type DocumentRow, type Status } from "../lib/api";
import { ACTION_ROUTES, runQuickAction } from "../lib/actions";

const TOOLS = [
  { route: "esquemas", icon: Shapes, title: "Esquemas y mapas", text: "Jerárquicos, de llaves, mapas mentales y conceptuales, cronologías." },
  { route: "resumenes", icon: NotebookPen, title: "Resúmenes", text: "Breves, para memorizar o para el examen, sin inventar nada." },
  { route: "examenes", icon: ClipboardCheck, title: "Preparar exámenes", text: "Simulacros, tarjetas de memoria y tu progreso por temas." },
  { route: "profesor", icon: BookOpenText, title: "Profesor particular", text: "Pregunta sobre tus apuntes y te responde citando la fuente." },
  { route: "presentaciones", icon: Presentation, title: "Presentaciones", text: "PowerPoint visual y bien estructurado a partir de tus apuntes." },
  { route: "ib", icon: Sparkles, title: "IB Assistant", text: "TOK, Monografía, IA, rúbricas y preguntas de investigación." },
];

export default function Home({ nav, status }: { nav: Nav; status?: Status | null }) {
  const [drag, setDrag] = useState(false);
  const [doc, setDoc] = useState<DocumentFull | null>(null);
  const [recent, setRecent] = useState<DocumentRow[]>([]);
  const [question, setQuestion] = useState("");
  const { busy, run } = useAsync();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { api.get<DocumentRow[]>("/documents").then((d) => setRecent(d.slice(0, 5))).catch(() => {}); }, [doc]);

  const upload = async (f?: File) => {
    if (!f) return;
    const d = await run(() => api.upload(f), `«${f.name}» analizado`);
    if (d) setDoc(d);
  };
  const ask = () => {
    if (!question.trim()) return;
    sessionStorage.setItem("studyai-question", JSON.stringify({ q: question, docs: doc ? [doc.id] : [] }));
    nav("profesor");
  };

  return (
    <div>
      <h1 className="text-[2rem] font-bold leading-tight tracking-tight">¿Qué estudiamos hoy?</h1>
      <p className="mt-1 text-ink-soft">Sube tus apuntes o un libro y elige qué quieres conseguir. Todo se procesa en tu ordenador.</p>

      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files?.[0]); }}
        className={`mt-6 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${drag ? "border-action bg-sunken" : "border-line bg-surface"}`}>
        <FileUp className="mx-auto size-8 text-muted" aria-hidden />
        <p className="mt-3 font-bold">{busy ? "Leyendo y analizando tu documento…" : "Arrastra aquí un archivo"}</p>
        <p className="mt-1 text-sm text-muted">PDF, Word, PowerPoint, Excel, texto, Markdown o fotos de apuntes (hasta {status?.max_upload_mb ?? 40} MB)</p>
        <Button className="mt-4" variant="ghost" busy={busy} onClick={() => fileRef.current?.click()}>Elegir archivo</Button>
        <input ref={fileRef} type="file" className="sr-only" onChange={(e) => upload(e.target.files?.[0])}
          accept=".pdf,.docx,.pptx,.xlsx,.txt,.md,.png,.jpg,.jpeg,.webp,.tif,.tiff,.bmp" aria-label="Elegir archivo" />
      </div>

      {doc && (
        <section className="mt-6 rounded-2xl border border-line bg-surface p-5" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">{doc.title}</h2>
            <span className="text-sm text-muted">{doc.analysis?.stats?.words ?? 0} palabras, unos {doc.analysis?.stats?.reading_minutes ?? 1} min de lectura</span>
          </div>
          {doc.analysis?.main_topics?.length > 0 && <p className="mt-1 text-sm text-ink-soft">Temas: {doc.analysis.main_topics.slice(0, 6).join(", ")}</p>}
          {doc.warnings?.map((w, i) => <p key={i} className="mt-2 text-sm text-warn">{w}</p>)}
          <p className="mt-4 text-sm font-bold">¿Qué quieres hacer con él?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {doc.suggested_actions.map((a) => (
              <button key={a.id} onClick={() => runQuickAction(a.id, doc.id, nav)}
                className="rounded-full border border-line px-3.5 py-1.5 text-sm hover:border-action hover:text-action">
                {a.label}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="mt-6 flex gap-2">
        <input className={`${inputCls} py-3 text-[15px]`} value={question} onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ask()} placeholder={doc ? `Pregunta sobre «${doc.title}»` : "Pregunta lo que quieras sobre tus apuntes"} aria-label="Pregunta" />
        <Button onClick={ask} aria-label="Preguntar al profesor"><SendHorizontal className="size-4" /> Preguntar</Button>
      </div>

      <h2 className="mt-10 text-lg font-bold">Herramientas</h2>
      <div className="mt-3 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((t) => (
          <a key={t.route} href={`#/${t.route}`} className="group bg-surface p-5 hover:bg-sunken">
            <t.icon className="size-5 text-action" aria-hidden />
            <p className="mt-3 font-bold group-hover:underline">{t.title}</p>
            <p className="mt-0.5 text-sm text-muted">{t.text}</p>
          </a>
        ))}
      </div>

      {recent.length > 0 && (
        <>
          <h2 className="mt-10 text-lg font-bold">Subidos recientemente</h2>
          <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-surface">
            {recent.map((d) => (
              <li key={d.id}>
                <a href={`#/documentos/${d.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-sunken">
                  <span className="truncate font-bold">{d.title}</span>
                  <span className="shrink-0 text-sm text-muted">{fmtDate(d.created_at)}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="sr-only">{Object.keys(ACTION_ROUTES).length} acciones rápidas disponibles</p>
    </div>
  );
}
