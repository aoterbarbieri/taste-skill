import { useEffect, useState } from "react";
import { DocPicker } from "../components/DocPicker";
import { ExportBar } from "../components/ExportBar";
import { QualityPanel } from "../components/Quality";
import { Button, Field, PageHeader, Panel, Segmented, Select, inputCls, useAsync } from "../components/ui";
import { takePreset } from "../lib/actions";
import { api, type Quality } from "../lib/api";
import { LANGS } from "../lib/useOptions";

type Slide = { layout: string; title: string; bullets?: string[]; items?: { title: string; text: string }[]; events?: { date: string; text: string }[]; notes?: string; has_image?: boolean };
type R = { id: number; title: string; slides: Slide[]; quality: Quality; provider: string; file_name: string };

const THEMES: { id: string; name: string; colors: string[] }[] = [
  { id: "moderno", name: "Moderno", colors: ["#1E1B4B", "#4F46E5", "#F59E0B"] },
  { id: "academico", name: "Académico", colors: ["#3B0A1E", "#8C1C3A", "#C9A227"] },
  { id: "ciencias", name: "Ciencias", colors: ["#0B3B2E", "#2C7A5B", "#97BC62"] },
  { id: "oceano", name: "Océano", colors: ["#0B2A3C", "#065A82", "#21C2B0"] },
  { id: "vibrante", name: "Vibrante", colors: ["#2F3C7E", "#F96167", "#F9C846"] },
  { id: "minimal", name: "Minimal", colors: ["#212121", "#36454F", "#E4572E"] },
];
const LAYOUT_NAMES: Record<string, string> = { cover: "Portada", agenda: "Índice", section: "Sección", bullets: "Ideas", cards: "Tarjetas", timeline: "Cronología", cause_effect: "Causa y efecto", concept_map: "Mapa", table: "Tabla", chart: "Gráfico", statement: "Idea clave", image: "Imagen", conclusion: "Conclusiones", bibliography: "Fuentes" };

export default function Presentations() {
  const [docs, setDocs] = useState<number[]>([]);
  const [n, setN] = useState(10);
  const [theme, setTheme] = useState("moderno");
  const [level, setLevel] = useState("Bachillerato / IB");
  const [amount, setAmount] = useState<"poco" | "medio" | "mucho">("poco");
  const [audience, setAudience] = useState("Compañeros de clase");
  const [language, setLanguage] = useState("es");
  const [instructions, setInstructions] = useState("");
  const [res, setRes] = useState<R | null>(null);
  const { busy, run } = useAsync();

  const generate = async (ids = docs) => {
    const r = await run(() => api.post<R>("/generate/presentation", { document_ids: ids, n_slides: n, theme, level, amount, audience, language, instructions }));
    if (r) setRes(r);
  };
  useEffect(() => { const p = takePreset(); if (p?.docs) { setDocs(p.docs); } }, []);

  return (
    <div>
      <PageHeader title="Crear presentaciones" intro="Diapositivas visuales, con poco texto y bien estructuradas. Se descargan en PowerPoint y PDF." />
      <Panel>
        <div className="grid gap-6 md:grid-cols-2">
          <DocPicker value={docs} onChange={setDocs} />
          <div className="grid content-start gap-4 sm:grid-cols-2">
            <Field label={`Número de diapositivas: ${n}`}><input type="range" min={4} max={30} value={n} onChange={(e) => setN(Number(e.target.value))} className="accent-[var(--action)]" /></Field>
            <Field label="Idioma"><Select value={language} onChange={setLanguage} options={LANGS} /></Field>
            <Field label="Nivel académico"><Select value={level} onChange={setLevel} options={[["ESO", "ESO"], ["Bachillerato / IB", "Bachillerato / IB"], ["IB HL", "IB nivel superior (HL)"], ["Universidad", "Universidad"]]} /></Field>
            <Field label="Público"><input className={inputCls} value={audience} onChange={(e) => setAudience(e.target.value)} /></Field>
            <div className="sm:col-span-2"><Field label="Cantidad de texto"><Segmented label="Cantidad de texto" value={amount} onChange={setAmount} options={[["poco", "Poco"], ["medio", "Medio"], ["mucho", "Más detalle"]]} /></Field></div>
            <fieldset className="sm:col-span-2">
              <legend className="mb-1.5 text-sm font-bold">Estilo visual</legend>
              <div className="grid grid-cols-3 gap-2">
                {THEMES.map((t) => (
                  <button key={t.id} onClick={() => setTheme(t.id)} aria-pressed={theme === t.id}
                    className={`rounded-lg border p-2 text-left text-sm ${theme === t.id ? "border-action ring-1 ring-action" : "border-line hover:bg-sunken"}`}>
                    <span className="flex h-6 overflow-hidden rounded" aria-hidden>{t.colors.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
                    <span className="mt-1 block">{t.name}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="sm:col-span-2"><Field label="Indicaciones" hint="Opcional"><textarea className={`${inputCls} min-h-20`} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Por ejemplo, exposición de 10 minutos centrada en las causas" /></Field></div>
            <Button onClick={() => generate()} busy={busy} disabled={!docs.length} className="justify-self-start">Crear presentación</Button>
          </div>
        </div>
      </Panel>
      {res && (
        <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-bold">{res.title}</h2>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2">
              {res.slides.map((s, i) => (
                <li key={i} className="rounded-lg border border-line p-3">
                  <p className="text-xs text-muted">Diapositiva {i + 1}: {LAYOUT_NAMES[s.layout] ?? s.layout}</p>
                  <p className="mt-0.5 font-bold">{s.title}</p>
                  {s.bullets && <ul className="mt-1 list-disc pl-4 text-sm text-ink-soft">{s.bullets.slice(0, 4).map((b, j) => <li key={j}>{b}</li>)}</ul>}
                  {s.items && <ul className="mt-1 text-sm text-ink-soft">{s.items.map((b, j) => <li key={j}><strong>{b.title}:</strong> {b.text}</li>)}</ul>}
                  {s.events && <ul className="mt-1 text-sm text-ink-soft">{s.events.map((b, j) => <li key={j}><strong>{b.date}</strong> {b.text}</li>)}</ul>}
                </li>
              ))}
            </ol>
          </div>
          <aside className="space-y-5">
            <div><h2 className="mb-2 font-bold">Descargar</h2><ExportBar outputId={res.id} formats={["pptx", "pdf", "md"]} /></div>
            <div><h2 className="mb-2 font-bold">Revisión automática</h2><QualityPanel q={res.quality} /></div>
          </aside>
        </section>
      )}
    </div>
  );
}
