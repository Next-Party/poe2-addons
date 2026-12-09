import { dataUrl } from "@shared/lib/poe2-data";
import { useQuery } from "@tanstack/react-query";
import type { WaystoneMod } from "./regex";

/** Os mods de waystone com o trecho curto de cada um (npm run data). Não mudam até a versão nova do jogo. */
export const useWaystoneMods = () =>
  useQuery({
    queryKey: ["poe2", "waystones"],
    queryFn: async () => {
      const response = await fetch(dataUrl("waystones.json"), { cache: "no-cache" });
      if (!response.ok) throw new Error(`waystones.json: ${response.status}`);
      return (await response.json()) as { source: { gameVersion: string }; mods: WaystoneMod[] };
    },
    staleTime: Infinity,
  });
