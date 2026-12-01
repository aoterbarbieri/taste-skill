import { useEffect, useState } from "react";
import { ExportBar } from "../components/ExportBar";
import { Markdown } from "../components/Markdown";
import { QualityPanel } from "../components/Quality";
import { ResultView } from "../components/ResultView";
import { Button, Field, PageHeader, Panel, inputCls, useAsync } from "../components/ui";
import { api, type Quality } from "../lib/api";

type Full = { id: number; kind: string; title: string; provider: string; content: Record<string, unknown> & { markdown?: string; quality?: Quality; model?: string; slides?: { title: string }[] }; quality: Quality };

export default function OutputPage({ param }: { param?: string }) {
  const [o, setO] = useState<Full | null>(null);
  const [title, setTitle] = useState("");
  const { busy, run } = useAsync();
  useEffect(() => { if (param) api.get<Full>(`/outputs/${param}`).then((x) => { setO(x); setTitle(x.title); }).catch(() => setO(null)); }, [param]);
  if (!o) return <p className="text-muted">Cargando resultado…</p>;
  const c = o.content;
  return (
    <div>
      <PageHeader title={o.title}>
        <form className="flex items-end gap-2" onSubmit={async (e) => { e.preventDefault(); await run(() => api.patch(`/outputs/${o.id}`, { title }), "Nombre actualizado"); }}>
          <Field label="Renombrar"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Button variant="ghost" type="submit" busy={busy}>Guardar</Button>
        </form>
      </PageHeader>
      {["summary", "document"].includes(o.kind) && c.markdown !== undefined && (
        <ResultView outputId={o.id} title={o.title} markdown={c.markdown} quality={o.quality} provider={o.provider} />
      )}
      {o.kind === "outline" && (
        <Panel>
          <img src={api.exportUrl(o.id, "png")} alt={o.title} className="w-full rounded-lg border border-line bg-white" />
          <div className="mt-4"><ExportBar outputId={o.id} formats={c.model === "table" ? ["pdf", "png", "xlsx", "md"] : ["pdf", "png", "svg", "mmd", "md"]} /></div>
        </Panel>
      )}
      {o.kind === "presentation" && (
        <Panel>
          <ol className="list-decimal space-y-1 pl-5">{(c.slides ?? []).map((s, i) => <li key={i}>{s.title}</li>)}</ol>
          <div className="mt-4"><ExportBar outputId={o.id} formats={["pptx", "pdf"]} /></div>
          <div className="mt-6"><QualityPanel q={o.quality} /></div>
        </Panel>
      )}
      {["exam", "flashcards"].includes(o.kind) && <Panel><p className="text-ink-soft">Descárgalo para imprimirlo o repasarlo.</p><div className="mt-3"><ExportBar outputId={o.id} formats={["pdf", "docx", "xlsx"]} /></div></Panel>}
      {o.kind === "ib" && <Panel><Markdown md={"```\n" + JSON.stringify(c.automatic_checks, null, 2) + "\n```"} /></Panel>}
    </div>
  );
}
