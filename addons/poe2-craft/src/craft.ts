/*
  O simulador de craft do PoE2: um item (base, nível e raridade) e o que cada moeda e omen fazem com os mods dele. Os
  mods e as bases vêm do RePoE (data/crafting.json). O jogo não publica o peso de cada mod: nos dados, todo mod possível
  tem o mesmo peso, então a chance aqui é a de um sorteio igual entre os mods que cabem. Serve para ver o que pode sair e
  treinar a ordem das moedas, não para prometer a chance exata.
*/

export interface CraftingFile {
  source: { from: string; gameVersion: string };
  tags: string[];
  classes: { id: string; bases: [string, number, number[]][] }[];
  mods: ModData[];
}

/** Um mod nos dados: p prefixo (1) ou sufixo (0); d Desecration (1); l nível; g grupo; y tipo; t tier; x texto; w pesos por tag. */
export interface ModData {
  id: string;
  p: 0 | 1;
  d: 0 | 1;
  l: number;
  g: string;
  y: string;
  t: number;
  x: string;
  w: [number, number][];
}

export interface Base {
  name: string;
  itemClass: string;
  level: number;
  tags: ReadonlySet<number>;
}

export type Rarity = "normal" | "magic" | "rare";

export interface RolledMod {
  id: string;
  prefix: boolean;
  desecrated: boolean;
  level: number;
  tier: number;
  group: string;
  /** O texto com os números sorteados. */
  text: string;
  /** O texto com as faixas, para mostrar de quanto a quanto vai. */
  range: string;
}

export interface CraftItem {
  base: Base;
  itemLevel: number;
  rarity: Rarity;
  mods: RolledMod[];
  /** A Desecration pendente: o lado do mod que vai sair quando a pessoa revelar. */
  hidden: "prefix" | "suffix" | null;
}

export type Random = () => number;

export const MAX_AFFIXES: Record<Rarity, number> = { normal: 0, magic: 1, rare: 3 };

export type Tier = "base" | "greater" | "perfect";

/**
 * O nível mínimo do mod que cada moeda maior garante (Greater e Perfect). Transmutation e Augmentation sobem mais que
 * Regal, Exalted e Chaos.
 */
export const MIN_LEVEL: Record<"transmute" | "augment" | "regal" | "exalt" | "chaos", Record<Tier, number>> = {
  transmute: { base: 0, greater: 55, perfect: 70 },
  augment: { base: 0, greater: 55, perfect: 70 },
  regal: { base: 0, greater: 35, perfect: 50 },
  exalt: { base: 0, greater: 35, perfect: 50 },
  chaos: { base: 0, greater: 35, perfect: 50 },
};

export type Omen =
  | "sinistralExaltation"
  | "dextralExaltation"
  | "greaterExaltation"
  | "sinistralAnnulment"
  | "dextralAnnulment"
  | "sinistralErasure"
  | "dextralErasure"
  | "whittling"
  | "sinistralCoronation"
  | "dextralCoronation";

export const OMENS: readonly Omen[] = [
  "sinistralExaltation",
  "dextralExaltation",
  "greaterExaltation",
  "sinistralCoronation",
  "dextralCoronation",
  "sinistralErasure",
  "dextralErasure",
  "whittling",
  "sinistralAnnulment",
  "dextralAnnulment",
];

/** A moeda em que cada omen age. */
export const OMEN_TARGET: Record<Omen, Action["kind"]> = {
  sinistralExaltation: "exalt",
  dextralExaltation: "exalt",
  greaterExaltation: "exalt",
  sinistralCoronation: "regal",
  dextralCoronation: "regal",
  sinistralErasure: "chaos",
  dextralErasure: "chaos",
  whittling: "chaos",
  sinistralAnnulment: "annul",
  dextralAnnulment: "annul",
};

export type Action =
  | { kind: "transmute" | "augment" | "regal" | "exalt" | "chaos"; tier: Tier; omens?: readonly Omen[] }
  | { kind: "alchemy" | "divine" | "desecrate" }
  | { kind: "annul"; omens?: readonly Omen[] };

/** Por que a moeda não pode ser usada agora. */
export type Refusal = "rarity" | "full" | "empty" | "noMods" | "hidden" | "noHidden";

export type Result = { ok: true; item: CraftItem } | { ok: false; why: Refusal };

export function baseOf(file: CraftingFile, itemClass: string, name: string): Base | null {
  const entry = file.classes.find((item) => item.id === itemClass)?.bases.find((base) => base[0] === name);
  return entry ? { name: entry[0], itemClass, level: entry[1], tags: new Set(entry[2]) } : null;
}

export function newItem(base: Base, itemLevel: number): CraftItem {
  return { base, itemLevel: Math.max(1, Math.min(100, Math.round(itemLevel))), rarity: "normal", mods: [], hidden: null };
}

/** O peso do mod na base: o da primeira tag da lista do mod que a base tem. */
export function weightOn(mod: ModData, base: Base): number {
  for (const [tag, weight] of mod.w) if (base.tags.has(tag)) return weight;
  return 0;
}

export const prefixes = (item: CraftItem) => item.mods.filter((mod) => mod.prefix).length + (item.hidden === "prefix" ? 1 : 0);
export const suffixes = (item: CraftItem) => item.mods.filter((mod) => !mod.prefix).length + (item.hidden === "suffix" ? 1 : 0);

export interface PoolOptions {
  side?: "prefix" | "suffix" | null;
  minLevel?: number;
  desecrated?: boolean;
}

/** Os mods que podem nascer agora no item: cabem no lado, não repetem grupo, nível até o do item e acima do mínimo. */
export function poolOf(item: CraftItem, mods: readonly ModData[], options: PoolOptions = {}): ModData[] {
  const max = MAX_AFFIXES[item.rarity];
  const roomPrefix = prefixes(item) < max;
  const roomSuffix = suffixes(item) < max;
  const groups = new Set(item.mods.map((mod) => mod.group));
  return mods.filter(
    (mod) =>
      !!mod.d === !!options.desecrated &&
      (mod.p ? roomPrefix : roomSuffix) &&
      (!options.side || (options.side === "prefix") === !!mod.p) &&
      mod.l <= item.itemLevel &&
      mod.l >= (options.minLevel ?? 0) &&
      !groups.has(mod.g) &&
      weightOn(mod, item.base) > 0,
  );
}

export function pick<T>(list: readonly T[], random: Random): T | null {
  return list.length === 0 ? null : list[Math.min(list.length - 1, Math.floor(random() * list.length))]!;
}

/** Sorteia os números de cada faixa "(10-19)" do texto; com casa decimal se a faixa tiver. */
export function rollText(text: string, random: Random): string {
  return text.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_match, low: string, high: string) => {
    const decimals = Math.max(low.split(".")[1]?.length ?? 0, high.split(".")[1]?.length ?? 0);
    const scale = 10 ** decimals;
    const min = Math.round(Number(low) * scale);
    const max = Math.round(Number(high) * scale);
    const value = min + Math.floor(random() * (max - min + 1));
    return (value / scale).toFixed(decimals);
  });
}

export function rollMod(mod: ModData, random: Random): RolledMod {
  return { id: mod.id, prefix: !!mod.p, desecrated: !!mod.d, level: mod.l, tier: mod.t, group: mod.g, text: rollText(mod.x, random), range: mod.x };
}

function addRandom(item: CraftItem, mods: readonly ModData[], random: Random, options: PoolOptions = {}): CraftItem | null {
  const chosen = pick(poolOf(item, mods, options), random);
  return chosen ? { ...item, mods: [...item.mods, rollMod(chosen, random)] } : null;
}

const sideOf = (omens: readonly Omen[] | undefined, left: Omen, right: Omen): "prefix" | "suffix" | null =>
  omens?.includes(left) ? "prefix" : omens?.includes(right) ? "suffix" : null;

/** Os mods que a moeda de tirar pode levar (os da Desecration revelados também saem). */
function removable(item: CraftItem, side: "prefix" | "suffix" | null): RolledMod[] {
  return item.mods.filter((mod) => !side || (side === "prefix") === mod.prefix);
}

function removeOne(item: CraftItem, random: Random, side: "prefix" | "suffix" | null, lowest = false): CraftItem | null {
  let list = removable(item, side);
  if (lowest && list.length > 0) {
    const min = Math.min(...list.map((mod) => mod.level));
    list = list.filter((mod) => mod.level === min);
  }
  const chosen = pick(list, random);
  return chosen ? { ...item, mods: item.mods.filter((mod) => mod !== chosen) } : null;
}

/** O que a moeda faz com o item. Devolve o item novo ou por que não pode. */
export function apply(item: CraftItem, action: Action, mods: readonly ModData[], random: Random = Math.random): Result {
  const fail = (why: Refusal): Result => ({ ok: false, why });
  const done = (next: CraftItem | null, why: Refusal = "noMods"): Result => (next ? { ok: true, item: next } : fail(why));
  if (item.hidden && action.kind !== "desecrate") return fail("hidden");

  switch (action.kind) {
    case "transmute": {
      if (item.rarity !== "normal") return fail("rarity");
      return done(addRandom({ ...item, rarity: "magic" }, mods, random, { minLevel: MIN_LEVEL.transmute[action.tier] }));
    }
    case "augment": {
      if (item.rarity !== "magic") return fail("rarity");
      if (item.mods.length >= 2) return fail("full");
      return done(addRandom(item, mods, random, { minLevel: MIN_LEVEL.augment[action.tier] }));
    }
    case "regal": {
      if (item.rarity !== "magic") return fail("rarity");
      const side = sideOf(action.omens, "sinistralCoronation", "dextralCoronation");
      return done(addRandom({ ...item, rarity: "rare" }, mods, random, { minLevel: MIN_LEVEL.regal[action.tier], side }));
    }
    case "alchemy": {
      if (item.rarity !== "normal") return fail("rarity");
      let next: CraftItem | null = { ...item, rarity: "rare" };
      for (let count = 0; count < 4 && next; count += 1) next = addRandom(next, mods, random);
      return done(next);
    }
    case "exalt": {
      if (item.rarity !== "rare") return fail("rarity");
      if (prefixes(item) + suffixes(item) >= 6) return fail("full");
      const side = sideOf(action.omens, "sinistralExaltation", "dextralExaltation");
      const minLevel = MIN_LEVEL.exalt[action.tier];
      let next = addRandom(item, mods, random, { minLevel, side });
      // Greater Exaltation: dois mods; o segundo só se ainda couber.
      if (next && action.omens?.includes("greaterExaltation")) next = addRandom(next, mods, random, { minLevel, side }) ?? next;
      return done(next);
    }
    case "chaos": {
      if (item.rarity !== "rare") return fail("rarity");
      if (item.mods.length === 0) return fail("empty");
      const side = sideOf(action.omens, "sinistralErasure", "dextralErasure");
      const removed = removeOne(item, random, side, action.omens?.includes("whittling"));
      if (!removed) return fail("empty");
      return done(addRandom(removed, mods, random, { minLevel: MIN_LEVEL.chaos[action.tier] }));
    }
    case "annul": {
      if (item.rarity === "normal") return fail("rarity");
      const side = sideOf(action.omens, "sinistralAnnulment", "dextralAnnulment");
      return done(removeOne(item, random, side), "empty");
    }
    case "divine": {
      if (item.mods.length === 0) return fail("empty");
      return done({ ...item, mods: item.mods.map((mod) => ({ ...mod, text: rollText(mod.range, random) })) });
    }
    case "desecrate": {
      if (item.rarity !== "rare") return fail("rarity");
      if (item.hidden) return fail("hidden");
      // O lado sai do sorteio entre os lados com espaço e com mod da Desecration para a base.
      const sides = (["prefix", "suffix"] as const).filter((side) => poolOf(item, mods, { desecrated: true, side }).length > 0);
      const side = pick(sides, random);
      return side ? { ok: true, item: { ...item, hidden: side } } : fail(prefixes(item) + suffixes(item) >= 6 ? "full" : "noMods");
    }
  }
}

/** As opções da Desecration pendente: três mods do lado guardado, sem repetir. */
export function revealOptions(item: CraftItem, mods: readonly ModData[], random: Random = Math.random, count = 3): ModData[] {
  if (!item.hidden) return [];
  const pool = poolOf({ ...item, hidden: null }, mods, { desecrated: true, side: item.hidden });
  const options: ModData[] = [];
  const rest = [...pool];
  while (options.length < count && rest.length > 0) options.push(rest.splice(Math.floor(random() * rest.length), 1)[0]!);
  return options;
}

/** A pessoa escolhe uma das opções e o mod entra no item. */
export function reveal(item: CraftItem, chosen: ModData, random: Random = Math.random): CraftItem {
  return { ...item, hidden: null, mods: [...item.mods, rollMod(chosen, random)] };
}

/** A chance de cada mod sair na próxima moeda que adiciona um, pelo sorteio igual entre os que cabem. */
export function chanceOf(item: CraftItem, mods: readonly ModData[], options: PoolOptions = {}): number {
  const size = poolOf(item, mods, options).length;
  return size === 0 ? 0 : 1 / size;
}
