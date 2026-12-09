import type { ModLine, PoeItem } from "@shared/lib/poe2-item";

/**
 * O que o painel mostra para o item copiado:
 * - "exchange": o item é negociado na Currency Exchange do jogo, e o câmbio tem o valor dele;
 * - "map": waystone ou tablet, com os mods marcados contra a lista de perigo da pessoa;
 * - "trade": equipamento, único ou raro, que não tem preço público: o painel leva à busca no site oficial;
 * - "other": o resto (sem preço e sem mods a conferir).
 */
export type ItemKind = "exchange" | "map" | "trade" | "other";

const MAP_CLASSES = /^(Waystones?|Tablets?|Precursor Tablets?)$/i;

export function itemKind(item: PoeItem, exchangeId: string | null): ItemKind {
  if (exchangeId) return "exchange";
  if (item.itemClass && MAP_CLASSES.test(item.itemClass)) return "map";
  if (item.rarity === "Unique" || item.rarity === "Rare" || item.rarity === "Normal" || item.rarity === "Magic") return "trade";
  return "other";
}

/** Os mods do item que estão na lista de perigo (pelo modelo, sem os números). */
export function dangerousMods(mods: readonly ModLine[], danger: readonly string[]): ModLine[] {
  const set = new Set(danger);
  return mods.filter((mod) => set.has(mod.template));
}

/** Põe ou tira o modelo da lista, sem repetir, em ordem alfabética. */
export function toggleDanger(danger: readonly string[], template: string): string[] {
  const next = danger.includes(template) ? danger.filter((item) => item !== template) : [...danger, template];
  return next.sort((a, b) => a.localeCompare(b));
}

const TRADE = "https://www.pathofexile.com/trade2/search/poe2";

/**
 * A busca do item no site oficial de trade, para abrir no navegador: a pessoa faz a busca no site, como faria à mão. O
 * addon não chama o site; só monta o endereço. Único vai pelo nome e base; o resto, pela base (os filtros de mods a
 * pessoa põe no site). Mágico não tem a base separada no texto copiado: nulo.
 */
export function tradeUrl(item: PoeItem, league: string): string | null {
  const status = { option: "online" };
  let query: Record<string, unknown>;
  if (item.rarity === "Unique" && item.name) query = { status, name: item.name, type: item.baseType };
  else if (item.rarity === "Rare" || item.rarity === "Normal") query = { status, type: item.baseType };
  else return null;
  return `${TRADE}/${encodeURIComponent(league)}?q=${encodeURIComponent(JSON.stringify({ query }))}`;
}

/** Uma consulta guardada: o texto copiado e quando. */
export interface Lookup {
  text: string;
  at: string;
}

export const HISTORY_LIMIT = 20;

/** Põe a consulta na frente; o mesmo texto não se repete. */
export function pushHistory(history: readonly Lookup[], lookup: Lookup): Lookup[] {
  return [lookup, ...history.filter((item) => item.text !== lookup.text)].slice(0, HISTORY_LIMIT);
}
