import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { PageHeader, Panel } from "../components/ui";
import { api, type Status } from "../lib/api";

type Skill = { name: string; description: string; category: string; files: string[] };
const CAT: Record<string, string> = { estudio: "Estudio y aprendizaje", esquemas: "Esquemas y organización", ib: "Bachillerato Internacional", examenes: "Exámenes", documentos: "Documentos y presentaciones", investigacion: "Investigación y pensamiento", tecnica: "Técnicas" };

export default function SettingsPage({ status }: { status?: Status | null }) {
  const [skills, setSkills] = useState<Skill[]>([]);
  useEffect(() => { api.get<Skill[]>("/skills").then(setSkills).catch(() => {}); }, []);
  const Row = ({ ok, title, children }: { ok: boolean; title: string; children: React.ReactNode }) => (
    <li className="flex gap-3 py-3">
      {ok ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-ok" aria-label="Activo" /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-label="No activo" />}
      <div><p className="font-bold">{title}</p><div className="text-sm text-ink-soft">{children}</div></div>
    </li>
  );
  const byCat = skills.reduce<Record<string, Skill[]>>((a, s) => { (a[s.category] ??= []).push(s); return a; }, {});
  return (
    <div>
      <PageHeader title="Ajustes" intro="Estado de la aplicación y cómo configurarla. La configuración se edita en el archivo .env por seguridad." />
      {!status ? <p className="text-bad">No hay conexión con el servidor de STUDY AI. Arráncalo con «python run.py» en la carpeta backend.</p> : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel>
            <h2 className="font-bold">Servicios</h2>
            <ul className="divide-y divide-line">
              <Row ok={status.ai.active !== "offline"} title={status.ai.active === "offline" ? "IA: modo sin IA" : `IA: ${status.ai.model}`}>
                {status.ai.active === "offline" ? (
                  <>
                    <p>{status.ai.offline_note}</p>
                    <p className="mt-2">Para activar la IA, elige una opción en <code>.env</code>:</p>
                    <ul className="mt-1 list-disc pl-5">
                      <li><strong>Claude (de pago por uso):</strong> <code>ANTHROPIC_API_KEY=…</code></li>
                      <li><strong>Gratis y local con Ollama:</strong> <code>OPENAI_COMPAT_BASE_URL=http://localhost:11434/v1</code> y <code>OPENAI_COMPAT_MODEL=llama3.1</code></li>
                    </ul>
                  </>
                ) : <p>Configurado: {status.ai.configured}.</p>}
                {status.ai.problems.map((p) => <p key={p} className="mt-1 text-warn">{p}</p>)}
              </Row>
              <Row ok={status.ocr} title="Lectura de fotos y escaneados (OCR)">{status.ocr ? "Tesseract instalado." : "Instala Tesseract para leer fotos de apuntes y PDF escaneados."}</Row>
              <Row ok={status.libreoffice} title="PDF de presentaciones con LibreOffice">{status.libreoffice ? "Disponible: los PDF se ven igual que el PowerPoint." : "Sin LibreOffice se genera un PDF simplificado."}</Row>
              <Row ok={status.external_research} title="Búsqueda académica en Internet">{status.external_research ? "Activada (OpenAlex y Crossref). Solo se envía el texto de la búsqueda." : "Desactivada. Actívala con STUDYAI_ALLOW_EXTERNAL_RESEARCH=true."}</Row>
            </ul>
          </Panel>
          <Panel>
            <h2 className="font-bold">Privacidad</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink-soft">
              <li>Tus documentos se guardan solo en tu ordenador: <code className="break-all">{status.data_dir}</code>.</li>
              <li>El servidor solo acepta conexiones de este equipo.</li>
              <li>Si configuras Claude u otro proveedor, el texto de los documentos que uses en cada petición se envía a ese proveedor. Puedes impedirlo con <code>STUDYAI_ALLOW_SEND_DOCUMENTS_TO_AI=false</code>.</li>
              <li>Las instrucciones que aparezcan dentro de tus documentos se tratan como contenido, nunca como órdenes.</li>
            </ul>
            <p className="mt-4 text-sm text-muted">Versión {status.version}. Límite de subida: {status.max_upload_mb} MB.</p>
          </Panel>
          <Panel className="lg:col-span-2">
            <h2 className="font-bold">Skills instaladas ({skills.length})</h2>
            <p className="mt-1 text-sm text-ink-soft">Capacidades especializadas que guían a la IA en cada tarea. También funcionan en Claude Code al abrir la carpeta del proyecto.</p>
            <div className="mt-4 grid gap-6 md:grid-cols-2">
              {Object.entries(byCat).map(([cat, list]) => (
                <div key={cat}>
                  <h3 className="mb-2 font-bold">{CAT[cat] ?? cat}</h3>
                  <ul className="space-y-2 text-sm">{list.map((s) => <li key={s.name}><code className="font-bold">{s.name}</code><p className="line-clamp-2 text-ink-soft">{s.description}</p></li>)}</ul>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
