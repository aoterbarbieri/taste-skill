import { useEffect, useState } from "react";
import { api } from "./api";

export type Options = { summary_types: Record<string, string>; outline_types: Record<string, string>; themes: Record<string, string>; document_types: Record<string, string>; integrity_types: string[] };
let cache: Options | null = null;

export function useOptions() {
  const [o, setO] = useState<Options | null>(cache);
  useEffect(() => { if (!cache) api.get<Options>("/options").then((x) => { cache = x; setO(x); }).catch(() => {}); }, []);
  return o;
}

export const LANGS: [string, string][] = [["es", "Español"], ["en", "Inglés"], ["fr", "Francés"], ["de", "Alemán"], ["it", "Italiano"], ["pt", "Portugués"], ["ca", "Catalán"]];
