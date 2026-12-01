import { useState } from "react";
import { DocPicker } from "../components/DocPicker";
import { ResultView } from "../components/ResultView";
import { Button, Field, PageHeader, Panel, Select, inputCls, useAsync } from "../components/ui";
import { api, type Quality } from "../lib/api";
import { LANGS, useOptions } from "../lib/useOptions";

type R = { id: number; title: string; markdown: string; quality: Quality; provider: string; type: string };

export default function CreateDocs() {
  const opts = useOptions();
  const [docs, setDocs] = useState<number[]>([]);
  const [kind, setKind] = useState("guia_estudio");
  const [topic, setTopic] = useState("");
  const [instructions, setInstructions] = useState("");
  const [length, setLength] = useState("intermedio");
  const [language, setLanguage] = useState("es");
  const [res, setRes] = useState<R | null>(null);
  const { busy, run } = useAsync();
  const integrity = opts?.integrity_types.includes(kind);

  const generate = async () => {
    const r = await run(() => api.post<R>("/generate/document", { document_ids: docs, kind, topic, instructions, length, language }));
    if (r) setRes(r);
  };
  return (
    <div>
      <PageHeader title="Crear documentos" intro="Apuntes, guías, glosarios, informes y más. Edítalos aquí y descárgalos en Word, PDF, Markdown o texto." />
      <Panel>
        <div className="grid gap-6 md:grid-cols-2">
          <DocPicker value={docs} onChange={setDocs} />
          <div className="grid content-start gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Tipo de documento"><Select value={kind} onChange={setKind} options={opts?.document_types ?? { guia_estudio: "Guía de estudio" }} /></Field></div>
            {integrity && (
              <p className="rounded-lg bg-sunken px-3 py-2 text-sm text-ink-soft sm:col-span-2">
                Este tipo de trabajo suele ser evaluable, así que recibirás una estructura guiada con evidencias de tus apuntes para que lo redactes tú.
              </p>
            )}
            <div className="sm:col-span-2"><Field label="Tema"><input className={inputCls} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Por ejemplo, la Revolución Francesa" /></Field></div>
            <Field label="Extensión"><Select value={length} onChange={setLength} options={[["breve", "Breve"], ["intermedio", "Media"], ["extenso", "Extensa"]]} /></Field>
            <Field label="Idioma"><Select value={language} onChange={setLanguage} options={LANGS} /></Field>
            <div className="sm:col-span-2"><Field label="Indicaciones" hint="Opcional"><textarea className={`${inputCls} min-h-20`} value={instructions} onChange={(e) => setInstructions(e.target.value)} /></Field></div>
            <Button onClick={generate} busy={busy} disabled={!docs.length} className="justify-self-start">Crear documento</Button>
          </div>
        </div>
      </Panel>
      {res && <ResultView outputId={res.id} title={res.title} markdown={res.markdown} quality={res.quality} provider={res.provider}
        formats={["docx", "pdf", "md", "txt", ...(res.markdown.includes("|---") ? ["xlsx"] : [])]} />}
    </div>
  );
}
