import { useEffect, useState } from "react";
import { DocPicker } from "../components/DocPicker";
import { ResultView } from "../components/ResultView";
import { Button, Field, PageHeader, Panel, Select, inputCls, useAsync } from "../components/ui";
import { takePreset } from "../lib/actions";
import { api, type Quality } from "../lib/api";
import { LANGS, useOptions } from "../lib/useOptions";

type R = { id: number; title: string; markdown: string; quality: Quality; provider: string; words: number; target_words: number };

export default function Summaries() {
  const opts = useOptions();
  const [docs, setDocs] = useState<number[]>([]);
  const [kind, setKind] = useState("intermedio");
  const [length, setLength] = useState("auto");
  const [words, setWords] = useState("300");
  const [depth, setDepth] = useState("intermedio");
  const [fmt, setFmt] = useState("mixto");
  const [focus, setFocus] = useState("");
  const [language, setLanguage] = useState("es");
  const [res, setRes] = useState<R | null>(null);
  const { busy, run } = useAsync();

  const generate = async (ids = docs, k = kind) => {
    const len = length === "auto" ? null : length === "palabras" ? Number(words) : length;
    const r = await run(() => api.post<R>("/generate/summary", { document_ids: ids, kind: k, length: len, depth, format: fmt, focus, language }));
    if (r) setRes(r);
  };
  useEffect(() => {
    const p = takePreset();
    if (p?.docs) { setDocs(p.docs); if (p.kind) setKind(p.kind); if (p.auto) generate(p.docs, p.kind ?? kind); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <PageHeader title="Crear resúmenes" intro="Resúmenes que conservan lo importante. Elige el tipo, la extensión y la profundidad." />
      <Panel>
        <div className="grid gap-6 md:grid-cols-2">
          <DocPicker value={docs} onChange={setDocs} />
          <div className="grid content-start gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Tipo de resumen"><Select value={kind} onChange={setKind} options={opts?.summary_types ?? { intermedio: "Resumen intermedio" }} /></Field></div>
            <Field label="Extensión"><Select value={length} onChange={setLength} options={[["auto", "Según el tipo"], ["breve", "Breve"], ["intermedio", "Media"], ["completo", "Larga"], ["palabras", "Número de palabras"]]} /></Field>
            {length === "palabras"
              ? <Field label="Palabras aproximadas"><input type="number" min={40} max={4000} className={inputCls} value={words} onChange={(e) => setWords(e.target.value)} /></Field>
              : <Field label="Profundidad"><Select value={depth} onChange={setDepth} options={[["basico", "Básica"], ["intermedio", "Intermedia"], ["avanzado", "Avanzada"]]} /></Field>}
            <Field label="Formato"><Select value={fmt} onChange={setFmt} options={[["mixto", "Títulos y listas"], ["parrafos", "Párrafos"], ["listas", "Solo listas"]]} /></Field>
            <Field label="Idioma"><Select value={language} onChange={setLanguage} options={LANGS} /></Field>
            <div className="sm:col-span-2"><Field label="Centrarse en" hint="Opcional"><input className={inputCls} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="Por ejemplo, las consecuencias económicas" /></Field></div>
            <Button onClick={() => generate()} busy={busy} disabled={!docs.length} className="justify-self-start">Crear resumen</Button>
          </div>
        </div>
      </Panel>
      {res && (
        <>
          <p className="mt-6 text-sm text-muted">{res.words} palabras (objetivo aproximado: {res.target_words}).</p>
          <ResultView outputId={res.id} title={res.title} markdown={res.markdown} quality={res.quality} provider={res.provider} />
        </>
      )}
    </div>
  );
}
