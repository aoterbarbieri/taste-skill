import { useEffect, useState } from "react";
import { DocPicker } from "../components/DocPicker";
import { ExportBar } from "../components/ExportBar";
import { Button, Empty, Field, PageHeader, Panel, Segmented, Select, inputCls, useAsync } from "../components/ui";
import { takePreset } from "../lib/actions";
import { api } from "../lib/api";

type Q = { id: string; type: string; topic: string; prompt: string; options?: string[] | null; points: number; source: string };
type Exam = { id: number; title: string; minutes: number; questions: Q[]; total_points: number; counts: Record<string, number> };
type Graded = { percent: number; score: number; total: number; note: string; results: { id: string; correct: boolean; score: number; max: number; feedback: string }[] };
type Card = { id: number; deck: string; front: string; back: string; topic: string; source: string; repetitions: number };
type Progress = { topics: { topic: string; attempts: number; accuracy: number; status: string }[]; weak: { topic: string }[]; flashcards: { total: number; due: number; learned: number }; plan: { day: number; topic: string; task: string }[] };

const TYPES: [string, string][] = [["test", "Tipo test"], ["vf", "Verdadero o falso"], ["completar", "Completar"], ["desarrollo", "Desarrollo"], ["practico", "Ejercicios prácticos"], ["fecha", "Cronología"]];

export default function Exams() {
  const [tab, setTab] = useState<"simulacro" | "tarjetas" | "progreso">("simulacro");
  const [preset] = useState(() => takePreset());
  useEffect(() => { if (preset?.tab === "tarjetas") setTab("tarjetas"); }, [preset]);
  return (
    <div>
      <PageHeader title="Preparar exámenes" intro="Ponte a prueba, repasa con tarjetas y mira qué temas dominas y cuáles necesitas reforzar.">
        <Segmented label="Sección" value={tab} onChange={setTab} options={[["simulacro", "Simulacros"], ["tarjetas", "Tarjetas"], ["progreso", "Mi progreso"]]} />
      </PageHeader>
      {tab === "simulacro" && <Simulacro preset={preset} />}
      {tab === "tarjetas" && <Tarjetas preset={preset} />}
      {tab === "progreso" && <Progreso />}
    </div>
  );
}

function Simulacro({ preset }: { preset: ReturnType<typeof takePreset> }) {
  const [docs, setDocs] = useState<number[]>(preset?.docs ?? []);
  const [difficulty, setDifficulty] = useState("media");
  const [minutes, setMinutes] = useState(20);
  const [topic, setTopic] = useState("");
  const [types, setTypes] = useState<string[]>(preset?.types ? [preset.types] : []);
  const [exam, setExam] = useState<Exam | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [graded, setGraded] = useState<Graded | null>(null);
  const [left, setLeft] = useState(0);
  const { busy, run } = useAsync();

  useEffect(() => {
    if (!exam || graded) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [exam, graded]);

  const create = async () => {
    const e = await run(() => api.post<Exam>("/exams", { document_ids: docs, difficulty, minutes, topic, types: types.length ? types : null }));
    if (e) { setExam(e); setAnswers({}); setGraded(null); setLeft(e.minutes * 60); }
  };
  const grade = async () => {
    if (!exam) return;
    const g = await run(() => api.post<Graded>(`/exams/${exam.id}/grade`, { answers }));
    if (g) { setGraded(g); window.scrollTo({ top: 0, behavior: "smooth" }); }
  };
  const res = (id: string) => graded?.results.find((r) => r.id === id);

  if (!exam) return (
    <Panel>
      <div className="grid gap-6 md:grid-cols-2">
        <DocPicker value={docs} onChange={setDocs} />
        <div className="grid content-start gap-4 sm:grid-cols-2">
          <Field label="Dificultad"><Select value={difficulty} onChange={setDifficulty} options={[["facil", "Fácil"], ["media", "Media"], ["dificil", "Difícil"]]} /></Field>
          <Field label={`Duración: ${minutes} min`}><input type="range" min={5} max={90} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="accent-[var(--action)]" /></Field>
          <div className="sm:col-span-2"><Field label="Tema" hint="Opcional: deja vacío para todo el documento"><input className={inputCls} value={topic} onChange={(e) => setTopic(e.target.value)} /></Field></div>
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-bold">Tipos de pregunta <span className="font-normal text-muted">(vacío = mezcla según dificultad)</span></legend>
            <div className="flex flex-wrap gap-2">
              {TYPES.map(([k, v]) => (
                <label key={k} className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${types.includes(k) ? "border-action text-action" : "border-line"}`}>
                  <input type="checkbox" className="sr-only" checked={types.includes(k)} onChange={() => setTypes((t) => t.includes(k) ? t.filter((x) => x !== k) : [...t, k])} />{v}
                </label>
              ))}
            </div>
          </fieldset>
          <Button onClick={create} busy={busy} disabled={!docs.length} className="justify-self-start">Empezar simulacro</Button>
        </div>
      </div>
    </Panel>
  );

  return (
    <div className="space-y-4">
      <div className="sticky top-14 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-5 py-3">
        <div>
          <h2 className="font-bold">{exam.title}</h2>
          <p className="text-sm text-muted">{exam.questions.length} preguntas, {exam.total_points} puntos</p>
        </div>
        {graded ? (
          <p className="text-lg font-bold">Resultado: <span className="hl">{graded.percent}%</span> <span className="text-sm font-normal text-muted">({graded.score}/{graded.total})</span></p>
        ) : (
          <p className={`font-bold tabular-nums ${left < 60 ? "text-bad" : ""}`} aria-live="off">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
        )}
        <div className="flex gap-2">
          {!graded && <Button onClick={grade} busy={busy}>Entregar y corregir</Button>}
          {graded && <ExportBar outputId={exam.id} formats={["pdf", "docx", "xlsx"]} />}
          <Button variant="ghost" onClick={() => setExam(null)}>Nuevo simulacro</Button>
        </div>
      </div>
      {graded && <p className="text-sm text-muted">{graded.note}</p>}
      <ol className="space-y-4">
        {exam.questions.map((q, i) => {
          const r = res(q.id);
          return (
            <li key={q.id} className={`rounded-xl border bg-surface p-5 ${r ? (r.correct ? "border-ok/50" : "border-warn/60") : "border-line"}`}>
              <p className="text-xs text-muted">Pregunta {i + 1}, {TYPES.find((t) => t[0] === q.type)?.[1]}, {q.points} pt</p>
              <p className="mt-1 whitespace-pre-line font-bold">{q.prompt}</p>
              <div className="mt-3">
                {q.options?.length ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((o) => (
                      <label key={o} className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm ${answers[q.id] === o ? "border-action" : "border-line"}`}>
                        <input type="radio" name={q.id} disabled={!!graded} checked={answers[q.id] === o} onChange={() => setAnswers((a) => ({ ...a, [q.id]: o }))} className="mt-1 accent-[var(--action)]" />{o}
                      </label>
                    ))}
                  </div>
                ) : q.type === "desarrollo" ? (
                  <textarea className={`${inputCls} min-h-32`} disabled={!!graded} value={answers[q.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} aria-label={`Respuesta a la pregunta ${i + 1}`} />
                ) : (
                  <input className={inputCls} disabled={!!graded} value={answers[q.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} aria-label={`Respuesta a la pregunta ${i + 1}`} />
                )}
              </div>
              {r && <p className="mt-3 text-sm"><strong>{r.score}/{r.max}.</strong> {r.feedback}</p>}
              {r && <p className="mt-1 text-xs text-muted">Fuente: {q.source}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Tarjetas({ preset }: { preset: ReturnType<typeof takePreset> }) {
  const [docs, setDocs] = useState<number[]>(preset?.docs ?? []);
  const [decks, setDecks] = useState<{ deck: string; total: number; due: number }[]>([]);
  const [queue, setQueue] = useState<Card[]>([]);
  const [flip, setFlip] = useState(false);
  const [lastGen, setLastGen] = useState<number | null>(null);
  const { busy, run } = useAsync();
  const loadDecks = () => api.get<typeof decks>("/flashcards/decks").then(setDecks).catch(() => {});
  useEffect(() => { loadDecks(); }, []);

  const generate = async () => {
    const r = await run(() => api.post<{ deck: string; count: number; id: number }>("/flashcards/generate", { document_ids: docs }), "Tarjetas creadas");
    if (r) { setLastGen(r.id); loadDecks(); }
  };
  const study = async (deck: string) => {
    const c = await run(() => api.get<Card[]>(`/flashcards?deck=${encodeURIComponent(deck)}&due_only=true`));
    if (c) { setQueue(c); setFlip(false); }
  };
  const rate = async (quality: number) => {
    const card = queue[0];
    await run(() => api.post(`/flashcards/${card.id}/review`, { quality }));
    setQueue((q) => q.slice(1));
    setFlip(false);
    if (queue.length === 1) loadDecks();
  };

  if (queue.length) {
    const c = queue[0];
    return (
      <div className="mx-auto max-w-2xl">
        <p className="mb-2 text-sm text-muted">{queue.length} tarjeta{queue.length > 1 ? "s" : ""} pendientes en «{c.deck}»</p>
        <button onClick={() => setFlip(true)} className="block min-h-64 w-full rounded-2xl border border-line bg-surface p-8 text-left" aria-label={flip ? "Respuesta" : "Mostrar respuesta"}>
          <p className="text-xs text-muted">{c.topic}</p>
          <p className="mt-2 font-serif text-2xl">{c.front}</p>
          {flip ? (
            <div className="mt-6 border-t border-line pt-5">
              <p className="font-serif text-xl">{c.back.split(" ").length <= 6 ? <span className="hl">{c.back}</span> : c.back}</p>
              {c.source && <p className="mt-2 text-xs text-muted">Fuente: {c.source}</p>}
            </div>
          ) : <p className="mt-10 text-sm text-action">Piensa la respuesta y pulsa para comprobarla</p>}
        </button>
        {flip && (
          <div className="mt-4">
            <p className="mb-2 text-sm font-bold">¿Cómo la has recordado?</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {[[0, "No la sabía"], [1, "Al verla"], [2, "Casi"], [3, "Con esfuerzo"], [4, "Bien"], [5, "Perfecta"]].map(([q, l]) => (
                <Button key={q} variant={Number(q) >= 3 ? "ghost" : "quiet"} onClick={() => rate(Number(q))} busy={busy}>{l}</Button>
              ))}
            </div>
          </div>
        )}
        <Button variant="quiet" className="mt-4" onClick={() => setQueue([])}>Terminar la sesión</Button>
      </div>
    );
  }
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Panel>
        <h2 className="mb-3 font-bold">Crear tarjetas de memoria</h2>
        <DocPicker value={docs} onChange={setDocs} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={generate} busy={busy} disabled={!docs.length}>Crear tarjetas</Button>
          {lastGen && <ExportBar outputId={lastGen} formats={["xlsx", "pdf"]} />}
        </div>
      </Panel>
      <Panel>
        <h2 className="mb-3 font-bold">Repasar hoy</h2>
        {decks.length === 0 ? <Empty title="Aún no tienes tarjetas">Créalas a partir de tus apuntes. Te las mostraremos cuando toque repasarlas.</Empty> : (
          <ul className="divide-y divide-line">
            {decks.map((d) => (
              <li key={d.deck} className="flex items-center justify-between gap-3 py-2.5">
                <div><p className="font-bold">{d.deck}</p><p className="text-sm text-muted">{d.due} pendientes de {d.total}</p></div>
                <Button variant="ghost" disabled={!d.due} onClick={() => study(d.deck)}>Repasar</Button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-muted">Cada tarjeta vuelve cuando estás a punto de olvidarla (repaso espaciado SM-2).</p>
      </Panel>
    </div>
  );
}

function Progreso() {
  const [p, setP] = useState<Progress | null>(null);
  useEffect(() => { api.get<Progress>("/progress").then(setP).catch(() => {}); }, []);
  if (!p) return null;
  const color = (s: string) => s === "dominado" ? "bg-ok" : s.startsWith("en progreso") ? "bg-warn" : "bg-bad";
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Panel>
        <h2 className="mb-3 font-bold">Temas</h2>
        {p.topics.length === 0 ? <Empty title="Todavía no hay datos">Haz un simulacro o repasa tarjetas y aquí verás qué dominas.</Empty> : (
          <ul className="space-y-3">
            {p.topics.map((t) => (
              <li key={t.topic}>
                <div className="flex justify-between text-sm"><span className="font-bold">{t.topic}</span><span className="text-muted">{t.accuracy}% en {t.attempts} intentos, {t.status}</span></div>
                <div className="mt-1 h-2 rounded-full bg-sunken" role="meter" aria-valuenow={t.accuracy} aria-valuemin={0} aria-valuemax={100} aria-label={t.topic}>
                  <div className={`h-2 rounded-full ${color(t.status)}`} style={{ width: `${Math.max(4, t.accuracy)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <div className="space-y-6">
        <Panel>
          <h2 className="font-bold">Tarjetas</h2>
          <p className="mt-2 text-sm text-ink-soft">{p.flashcards.learned} aprendidas de {p.flashcards.total}. Pendientes hoy: <strong>{p.flashcards.due}</strong>.</p>
        </Panel>
        <Panel>
          <h2 className="font-bold">Plan de refuerzo</h2>
          {p.plan.length === 0 ? <p className="mt-2 text-sm text-muted">No hay temas débiles por ahora.</p> : (
            <ol className="mt-2 space-y-1.5 text-sm">{p.plan.map((x, i) => <li key={i}><strong>Día {x.day}</strong>: {x.topic}. {x.task}.</li>)}</ol>
          )}
        </Panel>
      </div>
    </div>
  );
}
