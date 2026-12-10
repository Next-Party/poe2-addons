import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { type CxLeagueEntry, type CxLeagueFile, DIVINE, EXALTED } from "./poe2-cx";
import type { PoeItem } from "./poe2-item";
import { onStorageChange } from "./storage-sync";

/**
 * Os dados que os addons do PoE2 leem do próprio site, em `data/` (ao lado das pastas dos addons): os nomes dos itens
 * e as áreas (npm run data) e o resumo do câmbio, que o serviço reescreve a cada hora (server/cx-sync.ts).
 */

/** O endereço de um arquivo de `data/`, a partir da página do addon (`<site>/<addon>/<página>.html`). */
export const dataUrl = (path: string) => new URL(`../data/${path}`, window.location.href).toString();

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(dataUrl(path), { cache: "no-cache" });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return (await response.json()) as T;
}

export interface ItemsFile {
  source: { from: string; gameVersion: string };
  /** Nome e classe, pelo id que a API do câmbio usa. */
  items: Record<string, [string, string]>;
}

/** Uma recompensa permanente do personagem, que a interface escreve no idioma de quem usa. */
export type ZoneReward =
  /** weaponSet: os pontos das missões (livros), que são de passiva do conjunto de armas. */
  | { kind: "weaponSet" | "spirit" | "ascendancy" | "life" | "mana"; amount: number }
  | { kind: "resist"; element: "fire" | "cold" | "lightning" | "chaos" | "elemental"; amount: number }
  /** Escolhas e o que não cabe nos tipos acima, já escrito em cada idioma. */
  | { kind: "other"; text: Partial<Record<"pt-BR" | "en" | "es", string>> };

export interface Zone {
  id: string;
  name: string;
  level: number;
  town: boolean;
  waypoint: boolean;
  bosses: number;
  connections: string[];
  /** Fora da história: dá para pular (vem da rota escrita à mão em scripts/campaign-route.json). */
  optional?: boolean;
  rewards?: ZoneReward[];
  /** O nome de cada chefe, quando a rota traz. */
  bossNames?: string[];
  /** Uma dica curta de rota, por idioma. */
  tip?: Partial<Record<"pt-BR" | "en" | "es", string>>;
  /** O nome oficial da área e dos chefes em outro idioma, quando difere do inglês (tirado do cliente do jogo). */
  i18n?: Partial<Record<"pt-BR" | "es", { name?: string; bossNames?: string[] }>>;
}

export interface ZonesFile {
  source: { from: string; gameVersion: string };
  /** Os atos e, depois deles, os interlúdios (com `interlude`, numerados em seguida ao último ato). */
  acts: { act: number; interlude?: number; zones: Zone[] }[];
}

export const useItemNames = () => useQuery({ queryKey: ["poe2", "items"], queryFn: () => getJson<ItemsFile>("items.json"), staleTime: Infinity });

export const useZones = () => useQuery({ queryKey: ["poe2", "zones"], queryFn: () => getJson<ZonesFile>("zones.json"), staleTime: Infinity });

/** O resumo muda de hora em hora: dez minutos de cache bastam. */
const CX_STALE = 10 * 60_000;

export const useLeagues = () => useQuery({ queryKey: ["poe2", "cx", "leagues"], queryFn: () => getJson<CxLeagueEntry[]>("cx/leagues.json"), staleTime: CX_STALE, refetchInterval: CX_STALE });

export const useLeagueFile = (slug: string | null) =>
  useQuery({
    queryKey: ["poe2", "cx", slug],
    queryFn: () => getJson<CxLeagueFile>(`cx/${slug}.json`),
    enabled: slug !== null,
    staleTime: CX_STALE,
    refetchInterval: CX_STALE,
  });

const LEAGUE_KEY = "poe2.league";

/**
 * A liga escolhida, a mesma em todos os addons do PoE2 (o localStorage é do site dos addons). Sem escolha, a mais
 * negociada da lista.
 */
export function useLeague(): { league: CxLeagueEntry | null; leagues: readonly CxLeagueEntry[]; choose: (slug: string) => void; isError: boolean } {
  const { data: leagues = [], isError } = useLeagues();
  const [chosen, setChosen] = useState<string | null>(() => localStorage.getItem(LEAGUE_KEY));
  useEffect(() => onStorageChange(LEAGUE_KEY, setChosen), []);
  const league = leagues.find((entry) => entry.slug === chosen) ?? leagues[0] ?? null;
  const choose = (slug: string) => {
    localStorage.setItem(LEAGUE_KEY, slug);
    setChosen(slug);
  };
  return { league, leagues, choose, isError };
}

/** O id do câmbio pelo nome do item, para achar o que a pessoa copiou. Gema sem lapidar vai pelo nível. */
export function useNameIndex(): ((item: Pick<PoeItem, "baseType" | "level">) => string | null) | null {
  const { data } = useItemNames();
  return useMemo(() => {
    if (!data) return null;
    const byName = new Map<string, string[]>();
    for (const [id, [name]] of Object.entries(data.items)) {
      const list = byName.get(name) ?? [];
      list.push(id);
      byName.set(name, list);
    }
    return (item) => {
      const plain = item.baseType.replace(/\s*\(Level \d+\)$/, "");
      const ids = byName.get(item.baseType) ?? byName.get(plain);
      if (!ids || ids.length === 0) return null;
      if (ids.length === 1 || item.level === null) return ids[0]!;
      return ids.find((id) => id.endsWith(String(item.level))) ?? ids[0]!;
    };
  }, [data]);
}

/** Um valor em Exalted escrito na moeda que faz sentido: Divine a partir de um Divine, Exalted abaixo. */
export interface PriceParts {
  amount: number;
  currency: "divine" | "exalted";
}

export function priceParts(ex: number, divine: number | null): PriceParts {
  if (divine && ex >= divine) return { amount: ex / divine, currency: "divine" };
  return { amount: ex, currency: "exalted" };
}

export { DIVINE, EXALTED };
