// Cliente de la API de STUDY AI. Todas las rutas son relativas: la app solo habla con tu propio servidor local.
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function handle<T>(r: Response): Promise<T> {
  if (!r.ok) {
    let msg = `Error ${r.status}`;
    try {
      const j = await r.json();
      msg = typeof j.detail === "string" ? j.detail : Array.isArray(j.detail) ? j.detail.map((d: { msg: string }) => d.msg).join(". ") : msg;
    } catch { /* respuesta sin JSON */ }
    throw new ApiError(msg, r.status);
  }
  return r.json() as Promise<T>;
}

export const api = {
  get: <T,>(path: string) => fetch(`/api${path}`).then((r) => handle<T>(r)),
  post: <T,>(path: string, body: unknown) =>
    fetch(`/api${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => handle<T>(r)),
  patch: <T,>(path: string, body: unknown) =>
    fetch(`/api${path}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => handle<T>(r)),
  del: <T,>(path: string) => fetch(`/api${path}`, { method: "DELETE" }).then((r) => handle<T>(r)),
  upload: (file: File, subjectId?: number | null, folderId?: number | null) => {
    const fd = new FormData();
    fd.append("file", file);
    if (subjectId) fd.append("subject_id", String(subjectId));
    if (folderId) fd.append("folder_id", String(folderId));
    return fetch("/api/documents", { method: "POST", body: fd }).then((r) => handle<DocumentFull>(r));
  },
  exportUrl: (outputId: number, format: string) => `/api/outputs/${outputId}/export?format=${encodeURIComponent(format)}`,
};

export async function downloadMarkdown(markdown: string, format: string, title: string) {
  const r = await fetch("/api/export/markdown", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ markdown, format, title }),
  });
  if (!r.ok) throw new ApiError("No se pudo exportar.", r.status);
  const blob = await r.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${title.replace(/[^\p{L}\p{N}_-]+/gu, "_").slice(0, 60)}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- tipos
export type QualityCheck = { name: string; passed: boolean; detail: string; score?: number; unsupported?: { sentence: string; support: number }[]; missing?: string[]; issues?: string[] };
export type Quality = { passed: number; total: number; ok: boolean; checks: QualityCheck[] };
export type Folder = { id: number; subject_id: number; parent_id: number | null; name: string };
export type Subject = { id: number; name: string; program: string; ib_group: number | null; level: string | null; color: string; folders: Folder[]; documents: number; outputs: number };
export type DocumentRow = { id: number; subject_id: number | null; folder_id: number | null; title: string; original_name: string; kind: string; size: number; ocr_used: number; warnings: string[]; created_at: number; chars: number };
export type Analysis = {
  language: string; stats: { words: number; sections: number; reading_minutes: number };
  main_topics: string[]; secondary_topics: string[]; keywords: { term: string; count: number }[];
  definitions: { term: string; definition: string; section: string; loc: string }[];
  timeline: { date: string; year: number; event: string; loc: string }[];
  names: { name: string; count: number }[]; formulas: { formula: string; section: string }[];
  causal: { cause: string; effect: string; sentence: string }[]; repeated: { a: string; b: string; similarity: number }[];
  injection_flags: string[];
};
export type DocumentFull = DocumentRow & { analysis: Analysis; text_preview: string; suggested_actions: { id: string; label: string }[] };
export type Output = { id: number; kind: string; title: string; provider: string; subject_id: number | null; folder_id: number | null; file_name: string | null; created_at: number; updated_at: number; quality_ok?: boolean; quality_summary?: string };
export type Status = { version: string; ai: { configured: string; active: string; model: string; problems: string[]; offline_note: string }; ocr: boolean; libreoffice: boolean; external_research: boolean; max_upload_mb: number; skills: number; data_dir: string };
