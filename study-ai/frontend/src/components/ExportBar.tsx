import { Download } from "lucide-react";
import { api } from "../lib/api";
import { useToast } from "./ui";

const LABELS: Record<string, string> = { pdf: "PDF", docx: "Word", pptx: "PowerPoint", md: "Markdown", txt: "Texto", xlsx: "Excel", png: "PNG", svg: "SVG", mmd: "Mermaid", json: "JSON" };

/** Nombre del archivo según Content-Disposition (prefiere la forma UTF-8 para conservar tildes). */
export function filenameFrom(header: string | null, fallback: string) {
  if (!header) return fallback;
  const star = /filename\*=(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (star) { try { return decodeURIComponent(star[1].trim()); } catch { /* usa la forma ASCII */ } }
  const plain = /filename="?([^";]+)"?/.exec(header);
  return plain ? plain[1] : fallback;
}

export async function download(url: string, fallback: string) {
  const r = await fetch(url);
  if (!r.ok) {
    let msg = "No se pudo descargar el archivo.";
    try { msg = (await r.json()).detail ?? msg; } catch { /* sin detalle */ }
    throw new Error(msg);
  }
  const blob = await r.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filenameFrom(r.headers.get("content-disposition"), fallback);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function ExportBar({ outputId, formats }: { outputId: number; formats: string[] }) {
  const toast = useToast();
  return (
    <div className="flex flex-wrap gap-2" aria-label="Descargar">
      {formats.map((f) => (
        <a key={f} href={api.exportUrl(outputId, f)}
          onClick={(e) => { e.preventDefault(); download(api.exportUrl(outputId, f), `studyai.${f}`).catch((err) => toast(err.message, "bad")); }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-bold text-ink hover:bg-sunken">
          <Download className="size-3.5" aria-hidden /> {LABELS[f] ?? f}
        </a>
      ))}
    </div>
  );
}
