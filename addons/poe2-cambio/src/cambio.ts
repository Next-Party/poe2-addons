import type { CxItemSummary, CxLeagueFile } from "@shared/lib/poe2-cx";

/** As abas do câmbio, pela classe do item no jogo. */
export type Category = "all" | "currency" | "omen" | "rune" | "gem" | "fragment";

export const CATEGORIES: readonly Category[] = ["all", "currency", "omen", "rune", "gem", "fragment"];

const BY_CLASS: Record<string, Exclude<Category, "all">> = {
  StackableCurrency: "currency",
  DelveStackableSocketableCurrency: "currency",
  Omen: "omen",
  SoulCore: "rune",
  "Support Skill Gem": "gem",
  UncutSkillGemStackable: "gem",
  UncutSupportGemStackable: "gem",
  UncutReservationGemStackable: "gem",
};

export const categoryOf = (itemClass: string): Exclude<Category, "all"> => BY_CLASS[itemClass] ?? "fragment";

export interface CxRow extends CxItemSummary {
  id: string;
  name: string;
  category: Exclude<Category, "all">;
}

export type SortKey = "value" | "volume" | "change" | "name";

/** As linhas da liga com nome (as sem nome nos dados do jogo ficam de fora: não dá para a pessoa reconhecer). */
export function rowsOf(file: CxLeagueFile, names: Readonly<Record<string, readonly [string, string]>>): CxRow[] {
  const rows: CxRow[] = [];
  for (const [id, summary] of Object.entries(file.items)) {
    const known = names[id];
    if (!known) continue;
    rows.push({ id, name: known[0], category: categoryOf(known[1]), ...summary });
  }
  return rows;
}

/** Sem acento e sem caixa, para a busca achar "exalted" em "Exalted Orb". */
const plain = (text: string) => text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function filterRows(rows: readonly CxRow[], category: Category, search: string): CxRow[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  return rows.filter((row) => (category === "all" || row.category === category) && words.every((word) => plain(row.name).includes(word)));
}

export function sortRows(rows: readonly CxRow[], key: SortKey): CxRow[] {
  const copy = [...rows];
  const by: Record<SortKey, (a: CxRow, b: CxRow) => number> = {
    value: (a, b) => b.ex - a.ex,
    volume: (a, b) => b.vol24 * b.ex - a.vol24 * a.ex,
    change: (a, b) => (b.change24 ?? -Infinity) - (a.change24 ?? -Infinity),
    name: (a, b) => a.name.localeCompare(b.name),
  };
  return copy.sort((a, b) => by[key](a, b) || a.name.localeCompare(b.name));
}

/** Quanto `amount` de `from` vale em `to` (os dois em Exalted). Nulo sem valor de um dos dois. */
export function convert(amount: number, from: number | undefined, to: number | undefined): number | null {
  if (!from || !to || !Number.isFinite(amount)) return null;
  return (amount * from) / to;
}
