// Acciones rápidas sobre un documento: llevan a la sección adecuada con el documento y la opción preseleccionados.
export const ACTION_ROUTES: Record<string, { route: string; preset?: Record<string, string> }> = {
  explain: { route: "profesor", preset: { q: "Explícame este documento: ¿de qué trata y cuáles son sus ideas principales?" } },
  summary: { route: "resumenes", preset: { kind: "intermedio" } },
  outline: { route: "esquemas", preset: { kind: "jerarquico" } },
  concept_map: { route: "esquemas", preset: { kind: "mapa_conceptual" } },
  timeline: { route: "esquemas", preset: { kind: "cronologia" } },
  exam: { route: "examenes", preset: { tab: "simulacro" } },
  flashcards: { route: "examenes", preset: { tab: "tarjetas" } },
  formulas: { route: "examenes", preset: { tab: "simulacro", types: "practico" } },
  presentation: { route: "presentaciones" },
  concepts: { route: "resumenes", preset: { kind: "conceptos" } },
  compare: { route: "documentos", preset: { compare: "1" } },
};

export function runQuickAction(id: string, docId: number, nav: (r: string) => void) {
  const a = ACTION_ROUTES[id] ?? { route: "documentos" };
  sessionStorage.setItem("studyai-preset", JSON.stringify({ docs: [docId], ...a.preset, auto: id !== "compare" }));
  if (a.route === "profesor" && a.preset?.q) sessionStorage.setItem("studyai-question", JSON.stringify({ q: a.preset.q, docs: [docId] }));
  nav(a.route);
}

/** Lee (y consume) la preselección que deja una acción rápida. */
export function takePreset(): { docs?: number[]; kind?: string; tab?: string; types?: string; auto?: boolean; compare?: string } | null {
  try {
    const raw = sessionStorage.getItem("studyai-preset");
    if (!raw) return null;
    sessionStorage.removeItem("studyai-preset");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
