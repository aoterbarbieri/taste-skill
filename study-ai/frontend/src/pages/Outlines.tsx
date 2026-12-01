import { useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { DocPicker } from "../components/DocPicker";
import { ExportBar } from "../components/ExportBar";
import { Markdown } from "../components/Markdown";
import { Mermaid } from "../components/Mermaid";
import { QualityPanel } from "../components/Quality";
import { Button, Field, PageHeader, Panel, Segmented, Select, inputCls, useAsync, useToast } from "../components/ui";
import { takePreset } from "../lib/actions";
import { api, type Quality } from "../lib/api";
import { LANGS, useOptions } from "../lib/useOptions";

type OutlineResult = { id: number; title: string; type: string; model: string; mermaid: string; markdown: string; quality: Quality; provider: string };

export default function Outlines() {
  const opts = useOptions();
  const [docs, setDocs] = useState<number[]>([]);
  const [kind, setKind] = useState("jerarquico");
  const [focus, setFocus] = useState("");
  const [detail, setDetail] = useState("intermedio");
  const [language, setLanguage] = useState("es");
  const [res, setRes] = useState<OutlineResult | null>(null);
  const [view, setView] = useState<"imagen" | "mermaid" | "texto" | "calidad">("imagen");
  const { busy, run } = useAsync();
  const toast = useToast();

  const generate = async (ids = docs, k = kind) => {
    const r = await run(() => api.post<OutlineResult>("/generate/outline", { document_ids: ids, kind: k, focus, detail, language }));
    if (r) { setRes(r); setView("imagen"); }
  };
  useEffect(() => {
    const p = takePreset();
    if (p?.docs) { setDocs(p.docs); if (p.kind) setKind(p.kind); if (p.auto) generate(p.docs, p.kind ?? kind); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <PageHeader title="Crear esquemas" intro="Convierte tus apuntes en un esquema claro para memorizar. Descárgalo en PDF, PNG, SVG o Mermaid." />
      <Panel>
        <div className="grid gap-6 md:grid-cols-2">
          <DocPicker value={docs} onChange={setDocs} />
          <div className="flex flex-col gap-4">
            <Field label="Tipo de esquema"><Select value={kind} onChange={setKind} options={opts?.outline_types ?? { jerarquico: "Esquema jerárquico" }} /></Field>
            <Field label="Centrarse en" hint="Opcional: un apartado o idea concreta"><input className={inputCls} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="Por ejemplo, las causas" /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Detalle"><Select value={detail} onChange={setDetail} options={[["basico", "Básico"], ["intermedio", "Intermedio"], ["avanzado", "Avanzado"]]} /></Field>
              <Field label="Idioma"><Select value={language} onChange={setLanguage} options={LANGS} /></Field>
            </div>
            <Button onClick={() => generate()} busy={busy} disabled={!docs.length} className="mt-auto self-start">Crear esquema</Button>
          </div>
        </div>
      </Panel>

      {res && (
        <section className="mt-6 rounded-xl border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h2 className="font-bold">{res.title}</h2>
            <Segmented label="Vista" value={view} onChange={setView}
              options={[["imagen", "Esquema"], ["mermaid", "Interactivo"], ["texto", "Texto"], ["calidad", `Calidad ${res.quality.passed}/${res.quality.total}`]]} />
          </div>
          <div className="p-5">
            {view === "imagen" && <img src={api.exportUrl(res.id, "png")} alt={`Esquema: ${res.title}`} className="mx-auto w-full rounded-lg border border-line bg-white" />}
            {view === "mermaid" && (res.mermaid ? <Mermaid code={res.mermaid} /> : <p className="text-sm text-muted">Este tipo de esquema se muestra como tabla.</p>)}
            {view === "texto" && <Markdown md={res.markdown} />}
            {view === "calidad" && <QualityPanel q={res.quality} />}
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3">
            <ExportBar outputId={res.id} formats={res.model === "table" ? ["pdf", "png", "xlsx", "docx", "md"] : ["pdf", "png", "svg", "mmd", "docx", "md"]} />
            {res.mermaid && (
              <Button variant="quiet" onClick={() => navigator.clipboard.writeText(res.mermaid).then(() => toast("Código Mermaid copiado"))}>
                <Copy className="size-4" aria-hidden /> Copiar Mermaid
              </Button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
