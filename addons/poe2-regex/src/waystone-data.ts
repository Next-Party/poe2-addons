import { dataUrl } from "@shared/lib/poe2-data";
import { useQuery } from "@tanstack/react-query";
import type { WaystoneMod } from "./regex";

/** Uma lista de mods com o trecho curto de cada um (npm run data). Não muda até a versão nova do jogo. */
const useModList = (file: "waystones" | "tablets" | "relics") =>
  useQuery({
    queryKey: ["poe2", file],
    queryFn: async () => {
      const response = await fetch(dataUrl(`${file}.json`), { cache: "no-cache" });
      if (!response.ok) throw new Error(`${file}.json: ${response.status}`);
      return (await response.json()) as { source: { gameVersion: string }; mods: WaystoneMod[] };
    },
    staleTime: Infinity,
  });

export const useWaystoneMods = () => useModList("waystones");
export const useTabletMods = () => useModList("tablets");
export const useRelicMods = () => useModList("relics");
