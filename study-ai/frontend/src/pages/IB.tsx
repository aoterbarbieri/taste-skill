import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { DocPicker } from "../components/DocPicker";
import { Markdown } from "../components/Markdown";
import { QualityPanel } from "../components/Quality";
import { Button, Field, PageHeader, Panel, Segmented, Select, inputCls, useAsync } from "../components/ui";
import { api, type Quality } from "../lib/api";

type Ref = { _aviso: string; components: Record<string, { name: string; word_limit?: number; page_limit?: string; confidence: string; total: number; first_assessment?: string; criteria: { id: string; name: string; max: number }[]; notes: string[] }>;
  papers: Record<string, string>; tok: { core_theme: string; optional_themes: string[]; areas_of_knowledge: string[]; key_concepts: string[]; framework: string[] }; subjects: Record<string, string[]> };
type Obs = { type: string; title: string; justification: string; evidence: string };
type Review = { component: string; criteria_source: string; disclaimer: string; provider: string; quality: Quality; offline_note?: string;
  automatic_checks: { words: number; research_question: string | null; citations: number; observations: Obs[] };
  ai_review?: { criteria: { criterion: string; band_estimate: string; strengths: string[]; comments: { type: string; comment: string; justification: string; quote: string }[] }[]; argument_weaknesses: string[]; next_steps: string[] } };
type Rubric = { criteria: { id: string; name: string; max: number | null; bands: { range: string; descriptor: string }[]; command_terms: string[]; what_top_band_requires: string }[]; total: number; found: boolean; note: string };
type RQ = { questions: { question: string; why_good?: string; checks: { check: string; ok: boolean }[] }[]; how_to_narrow: string[]; provider: string };

export default function IB() {
  const [tab, setTab] = useState<"borrador" | "rubrica" | "preguntas" | "criterios" | "tok">("borrador");
  const [ref, setRef] = useState<Ref | null>(null);
  useEffect(() => { api.get<Ref>("/ib/reference").then(setRef).catch(() => {}); }, []);
  return (
    <div>
      <PageHeader title="IB Assistant" intro="Te ayuda a entender los requisitos y a mejorar tu propio trabajo. Las valoraciones son orientativas, nunca notas oficiales." />
      <div className="mb-6 overflow-x-auto">
        <Segmented label="Herramienta" value={tab} onChange={setTab}
          options={[["borrador", "Revisar borrador"], ["rubrica", "Analizar rúbrica"], ["preguntas", "Pregunta de investigación"], ["criterios", "Componentes y criterios"], ["tok", "TOK"]]} />
      </div>
      {tab === "borrador" && <Draft ref_={ref} />}
      {tab === "rubrica" && <RubricTool />}
      {tab === "preguntas" && <Questions />}
      {tab === "criterios" && ref && <Criteria ref_={ref} />}
      {tab === "tok" && ref && <TOK ref_={ref} />}
    </div>
  );
}

function Draft({ ref_ }: { ref_: Ref | null }) {
  const [component, setComponent] = useState("ee");
  const [text, setText] = useState("");
  const [doc, setDoc] = useState<number[]>([]);
  const [rubric, setRubric] = useState("");
  const [res, setRes] = useState<Review | null>(null);
  const { busy, run } = useAsync();
  const review = async () => {
    const r = await run(() => api.post<Review>("/ib/review", { component, text, document_id: doc[0] ?? null, rubric_text: rubric }));
    if (r) setRes(r);
  };
  const comps = ref_ ? Object.entries(ref_.components).map(([k, v]) => [k, v.name] as [string, string]) : [["ee", "Extended Essay"] as [string, string]];
  return (
    <>
      <Panel>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <Field label="Componente"><Select value={component} onChange={setComponent} options={comps} /></Field>
            <Field label="Pega tu borrador" hint="O elige un documento de tu biblioteca"><textarea className={`${inputCls} min-h-48`} value={text} onChange={(e) => setText(e.target.value)} /></Field>
          </div>
          <div className="space-y-4">
            <DocPicker value={doc} onChange={setDoc} multiple={false} label="Borrador desde tu biblioteca" />
            <Field label="Rúbrica oficial" hint="Recomendado: pega aquí la rúbrica de la guía vigente para que se usen exactamente sus criterios">
              <textarea className={`${inputCls} min-h-24`} value={rubric} onChange={(e) => setRubric(e.target.value)} placeholder="Criterion A: … (6 marks)" />
            </Field>
            <Button onClick={review} busy={busy} disabled={!text.trim() && !doc.length}>Revisar borrador</Button>
          </div>
        </div>
      </Panel>
      {res && (
        <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Panel>
            <h2 className="text-lg font-bold">{res.component}</h2>
            <p className="mt-1 text-sm text-muted">Criterios usados: {res.criteria_source}. {res.disclaimer}</p>
            <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
              <div><dt className="text-muted">Palabras</dt><dd className="text-lg font-bold">{res.automatic_checks.words}</dd></div>
              <div><dt className="text-muted">Citas detectadas</dt><dd className="text-lg font-bold">{res.automatic_checks.citations}</dd></div>
              <div className="col-span-3 sm:col-span-1"><dt className="text-muted">Pregunta</dt><dd className="font-bold">{res.automatic_checks.research_question ?? "No detectada"}</dd></div>
            </dl>
            <h3 className="mt-6 font-bold">Observaciones</h3>
            <ul className="mt-2 space-y-3">
              {res.automatic_checks.observations.map((o, i) => (
                <li key={i} className="flex gap-2.5 text-sm">
                  {o.type === "error_objetivo" ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-bad" aria-label="Error objetivo" /> : <CircleCheck className="mt-0.5 size-4 shrink-0 text-action" aria-label="Recomendación" />}
                  <div><p className="font-bold">{o.title} <span className="font-normal text-muted">({o.type === "error_objetivo" ? "error objetivo" : "recomendación"})</span></p>
                    <p className="text-ink-soft">{o.justification}</p>{o.evidence && <p className="mt-1 font-serif italic text-ink-soft">«{o.evidence}»</p>}</div>
                </li>
              ))}
              {res.automatic_checks.observations.length === 0 && <li className="text-sm text-muted">No se han encontrado problemas objetivos.</li>}
            </ul>
            {res.ai_review && (
              <>
                <h3 className="mt-6 font-bold">Revisión por criterios (orientativa)</h3>
                {res.ai_review.criteria.map((c) => (
                  <div key={c.criterion} className="mt-3 rounded-lg border border-line p-4 text-sm">
                    <p className="font-bold">Criterio {c.criterion}: <span className="hl">{c.band_estimate}</span></p>
                    {c.strengths.map((s, i) => <p key={i} className="mt-1 text-ok">✔ {s}</p>)}
                    {c.comments.map((x, i) => <p key={i} className="mt-1"><strong>{x.type === "error_objetivo" ? "Error" : "Recomendación"}:</strong> {x.comment} <span className="text-muted">{x.justification}</span></p>)}
                  </div>
                ))}
                <h3 className="mt-6 font-bold">Próximos pasos</h3>
                <Markdown md={res.ai_review.next_steps.map((s) => `- ${s}`).join("\n")} />
              </>
            )}
            {res.offline_note && <p className="mt-6 rounded-lg bg-sunken p-3 text-sm text-ink-soft">{res.offline_note}</p>}
          </Panel>
          <aside><h2 className="mb-2 font-bold">Control de calidad</h2><QualityPanel q={res.quality} /></aside>
        </section>
      )}
    </>
  );
}

function RubricTool() {
  const [text, setText] = useState("");
  const [doc, setDoc] = useState<number[]>([]);
  const [res, setRes] = useState<Rubric | null>(null);
  const { busy, run } = useAsync();
  return (
    <>
      <Panel>
        <div className="grid gap-6 md:grid-cols-2">
          <Field label="Pega la rúbrica oficial"><textarea className={`${inputCls} min-h-48`} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Criterion A: Focus and method (6 marks)\n1-2 …\n3-4 …"} /></Field>
          <div className="space-y-4">
            <DocPicker value={doc} onChange={setDoc} multiple={false} label="O elige la rúbrica de tu biblioteca" />
            <Button busy={busy} disabled={!text.trim() && !doc.length} onClick={async () => { const r = await run(() => api.post<Rubric>("/ib/rubric", { text, document_id: doc[0] ?? null })); if (r) setRes(r); }}>Analizar rúbrica</Button>
          </div>
        </div>
      </Panel>
      {res && (
        <Panel className="mt-6">
          <p className="text-sm text-muted">{res.note} {res.found && `Total: ${res.total} puntos.`}</p>
          <div className="mt-4 space-y-4">
            {res.criteria.map((c) => (
              <div key={c.id} className="rounded-lg border border-line p-4">
                <p className="font-bold">Criterio {c.id}: {c.name} {c.max ? <span className="font-normal text-muted">({c.max} puntos)</span> : null}</p>
                {c.what_top_band_requires && <p className="mt-2 text-sm"><strong>Para la banda superior:</strong> <span className="font-serif">«{c.what_top_band_requires}»</span></p>}
                {c.command_terms.length > 0 && <p className="mt-1 text-sm text-muted">Términos de instrucción: {c.command_terms.join(", ")}</p>}
                {c.bands.length > 0 && <ul className="mt-2 space-y-1 text-sm text-ink-soft">{c.bands.map((b) => <li key={b.range}><strong>{b.range}</strong>: {b.descriptor}</li>)}</ul>}
              </div>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

function Questions() {
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState("");
  const [component, setComponent] = useState("ee");
  const [mine, setMine] = useState("");
  const [res, setRes] = useState<RQ | null>(null);
  const [checks, setChecks] = useState<{ check: string; ok: boolean }[] | null>(null);
  const { busy, run } = useAsync();
  const Check = ({ c }: { c: { check: string; ok: boolean } }) => <li className="flex gap-2">{c.ok ? <CircleCheck className="size-4 text-ok" aria-label="Cumple" /> : <CircleAlert className="size-4 text-warn" aria-label="Revisar" />}{c.check}</li>;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel>
        <h2 className="font-bold">Propuestas a partir de tu tema</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Tema"><input className={inputCls} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Por ejemplo, la deforestación en la Amazonía" /></Field></div>
          <Field label="Asignatura"><input className={inputCls} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
          <Field label="Para"><Select value={component} onChange={setComponent} options={[["ee", "Monografía (EE)"], ["ia", "Evaluación interna (IA)"]]} /></Field>
        </div>
        <Button className="mt-4" busy={busy} disabled={topic.trim().length < 2} onClick={async () => { const r = await run(() => api.post<RQ>("/ib/research-questions", { topic, subject, component })); if (r) setRes(r); }}>Proponer preguntas</Button>
        {res && (
          <div className="mt-5 space-y-4">
            {res.provider === "offline" && <p className="text-sm text-muted">Sin IA se ofrecen plantillas: sustituye los corchetes para delimitar tu pregunta.</p>}
            {res.questions.map((q, i) => (
              <div key={i} className="rounded-lg border border-line p-3 text-sm">
                <p className="font-serif text-base">{q.question}</p>
                {q.why_good && <p className="mt-1 text-muted">{q.why_good}</p>}
                <ul className="mt-2 space-y-0.5">{q.checks.map((c) => <Check key={c.check} c={c} />)}</ul>
              </div>
            ))}
            <div><p className="text-sm font-bold">Cómo delimitarla</p><ul className="mt-1 list-disc pl-5 text-sm text-ink-soft">{res.how_to_narrow.map((h) => <li key={h}>{h}</li>)}</ul></div>
          </div>
        )}
      </Panel>
      <Panel>
        <h2 className="font-bold">Evalúa tu pregunta</h2>
        <textarea className={`${inputCls} mt-3 min-h-24`} value={mine} onChange={(e) => setMine(e.target.value)} placeholder="¿En qué medida…?" aria-label="Tu pregunta de investigación" />
        <Button className="mt-3" variant="ghost" disabled={!mine.trim()} onClick={async () => setChecks(await run(() => api.post<{ check: string; ok: boolean }[]>("/ib/evaluate-rq", { question: mine })) ?? null)}>Evaluar</Button>
        {checks && <ul className="mt-4 space-y-1 text-sm">{checks.map((c) => <Check key={c.check} c={c} />)}</ul>}
      </Panel>
    </div>
  );
}

function Criteria({ ref_ }: { ref_: Ref }) {
  return (
    <div className="space-y-6">
      <p className="rounded-lg border border-warn/40 bg-surface p-4 text-sm text-ink-soft">{ref_._aviso}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {Object.entries(ref_.components).map(([k, c]) => (
          <Panel key={k}>
            <h2 className="font-bold">{c.name}</h2>
            <p className="text-sm text-muted">
              {c.word_limit ? `Máximo ${c.word_limit} palabras. ` : ""}{c.page_limit ? `${c.page_limit}. ` : ""}Total {c.total} puntos. Fiabilidad del dato: {c.confidence}.{c.first_assessment ? ` Primera evaluación: ${c.first_assessment}.` : ""}
            </p>
            <table className="mt-3 w-full text-sm">
              <tbody>{c.criteria.map((x) => <tr key={x.id} className="border-t border-line"><td className="py-1.5 pr-2 font-bold">{x.id}</td><td className="py-1.5">{x.name}</td><td className="py-1.5 text-right tabular-nums">{x.max}</td></tr>)}</tbody>
            </table>
            <ul className="mt-3 list-disc pl-5 text-sm text-ink-soft">{c.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </Panel>
        ))}
      </div>
      <Panel>
        <h2 className="font-bold">Pruebas escritas</h2>
        <ul className="mt-2 space-y-1.5 text-sm text-ink-soft">{Object.values(ref_.papers).map((p) => <li key={p}>{p}</li>)}</ul>
      </Panel>
    </div>
  );
}

function TOK({ ref_ }: { ref_: Ref }) {
  const t = ref_.tok;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Panel><h2 className="font-bold">Tema central y temas opcionales</h2><p className="mt-2 text-sm">{t.core_theme}</p><ul className="mt-2 list-disc pl-5 text-sm text-ink-soft">{t.optional_themes.map((x) => <li key={x}>{x}</li>)}</ul></Panel>
      <Panel><h2 className="font-bold">Áreas de conocimiento</h2><ul className="mt-2 list-disc pl-5 text-sm text-ink-soft">{t.areas_of_knowledge.map((x) => <li key={x}>{x}</li>)}</ul></Panel>
      <Panel><h2 className="font-bold">Conceptos clave</h2><p className="mt-2 text-sm text-ink-soft">{t.key_concepts.join(", ")}</p></Panel>
      <Panel><h2 className="font-bold">Marco de conocimiento</h2><p className="mt-2 text-sm text-ink-soft">{t.framework.join(", ")}</p>
        <p className="mt-3 text-sm">Para practicar el razonamiento de TOK, pregunta en el <a className="text-action underline" href="#/profesor">profesor particular</a> o revisa tu ensayo en «Revisar borrador».</p></Panel>
    </div>
  );
}
