import { useEffect, useState } from "react";
import { api, type Quality } from "../lib/api";
import { ExportBar } from "./ExportBar";
import { Markdown } from "./Markdown";
import { QualityPanel } from "./Quality";
import { Button, Segmented, inputCls, useAsync } from "./ui";

/** Visor de resultados en Markdown: leer, editar antes de exportar y revisar la calidad. */
export function ResultView({ outputId, title, markdown, quality, provider, formats = ["pdf", "docx", "md", "txt"] }:
  { outputId: number; title: string; markdown: string; quality?: Quality; provider?: string; formats?: string[] }) {
  const [tab, setTab] = useState<"leer" | "editar" | "calidad">("leer");
  const [md, setMd] = useState(markdown);
  const [saved, setSaved] = useState(markdown);
  const { busy, run } = useAsync();
  useEffect(() => { setMd(markdown); setSaved(markdown); }, [markdown, outputId]);
  const dirty = md !== saved;
  const save = async () => {
    const r = await run(() => api.patch(`/outputs/${outputId}`, { markdown: md }), "Cambios guardados");
    if (r) setSaved(md);
  };
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0 rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <Segmented label="Vista" value={tab} onChange={setTab}
            options={[["leer", "Leer"], ["editar", dirty ? "Editar (sin guardar)" : "Editar"], ["calidad", `Calidad ${quality ? `${quality.passed}/${quality.total}` : ""}`]]} />
          {tab === "editar" && <Button onClick={save} busy={busy} disabled={!dirty}>Guardar cambios</Button>}
        </div>
        <div className="px-5 py-6 sm:px-8">
          {tab === "leer" && <Markdown md={md} />}
          {tab === "editar" && (
            <textarea className={`${inputCls} min-h-[60vh] font-mono text-[13px] leading-relaxed`} value={md} onChange={(e) => setMd(e.target.value)}
              aria-label={`Editar ${title}`} spellCheck />
          )}
          {tab === "calidad" && <QualityPanel q={quality} />}
        </div>
      </div>
      <aside className="space-y-5 text-sm">
        <div>
          <h2 className="mb-2 font-bold">Descargar</h2>
          {dirty && <p className="mb-2 text-xs text-warn">Guarda los cambios para incluirlos en la descarga.</p>}
          <ExportBar outputId={outputId} formats={formats} />
        </div>
        {provider && (
          <div>
            <h2 className="mb-1 font-bold">Cómo se ha creado</h2>
            <p className="text-ink-soft">{provider === "offline" ? "Modo extractivo local: solo frases y datos de tus documentos." : `Con IA (${provider}), contrastado con tus documentos.`}</p>
          </div>
        )}
        <div>
          <h2 className="mb-1 font-bold">Marcas en el texto</h2>
          <p className="text-ink-soft"><span className="font-bold text-action">Explicación</span>: aclaración que no está en tus apuntes. <span className="font-bold text-warn">Verificar</span>: dato que conviene comprobar.</p>
        </div>
      </aside>
    </div>
  );
}
