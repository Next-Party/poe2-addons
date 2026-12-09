import { dataUrl } from "@shared/lib/poe2-data";
import { useQuery } from "@tanstack/react-query";
import type { CraftingFile } from "./craft";

/** Os mods e as bases do simulador (npm run data). Não mudam até a versão nova do jogo. */
export const useCrafting = () =>
  useQuery({
    queryKey: ["poe2", "crafting"],
    queryFn: async () => {
      const response = await fetch(dataUrl("crafting.json"), { cache: "no-cache" });
      if (!response.ok) throw new Error(`crafting.json: ${response.status}`);
      return (await response.json()) as CraftingFile;
    },
    staleTime: Infinity,
  });
