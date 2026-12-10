import { dataUrl } from "@shared/lib/poe2-data";
import { useQuery } from "@tanstack/react-query";
import type { Recipe } from "./instill";

export interface InstillFile {
  source: { from: string; gameVersion: string; extracted: string };
  recipes: Recipe[];
}

/**
 * As receitas do Instill (npm run data, a partir do scripts/game-instill.json que o npm run names tira do cliente do
 * jogo). Sem o arquivo no site, `null`: a interface avisa em vez de dar erro.
 */
export const useInstill = () =>
  useQuery({
    queryKey: ["poe2", "instill"],
    queryFn: async (): Promise<InstillFile | null> => {
      const response = await fetch(dataUrl("instill.json"), { cache: "no-cache" });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`instill.json: ${response.status}`);
      const text = await response.text();
      // O servidor de desenvolvimento responde a página no lugar do arquivo que falta.
      if (text.trimStart().startsWith("<")) return null;
      return JSON.parse(text) as InstillFile;
    },
    staleTime: Infinity,
  });
