/**
 * O texto que o Path of Exile 2 põe na área de transferência quando a pessoa aperta Ctrl+C sobre um item, lido em
 * partes. O jogo separa os blocos com uma linha de traços; o primeiro diz a classe, a raridade, o nome e a base.
 *
 * Só o texto em inglês: os nomes dos itens e mods seguem o cliente do jogo em inglês, como nos outros addons.
 */

export type Rarity = "Normal" | "Magic" | "Rare" | "Unique" | "Currency" | "Gem" | "Other";

export type ModKind = "explicit" | "implicit" | "enchant" | "rune" | "crafted" | "fractured" | "desecrated";

export interface ModLine {
  /** A linha como o jogo escreveu, sem a marca do fim ("(implicit)"…). */
  text: string;
  /** A linha com cada número trocado por "#": dois itens com o mesmo mod e valores diferentes caem no mesmo. */
  template: string;
  kind: ModKind;
}

export interface PoeItem {
  itemClass: string | null;
  rarity: Rarity;
  /** O nome próprio (raro e único); nulo nos outros. */
  name: string | null;
  /** A base: o nome do item comum, da moeda ou da gema. No mágico, o nome inteiro (o jogo não separa a base). */
  baseType: string;
  stack: { size: number; max: number | null } | null;
  itemLevel: number | null;
  quality: number | null;
  /** O nível da gema (ou da gema sem lapidar). */
  level: number | null;
  /** O tier do waystone. */
  tier: number | null;
  /** As propriedades "Nome: valor" de todos os blocos, pelo nome. */
  properties: Record<string, string>;
  mods: ModLine[];
  corrupted: boolean;
  identified: boolean;
}

const SEPARATOR = /^-{4,}$/;
const MOD_SUFFIX = /\s*\((implicit|enchant|rune|crafted|fractured|desecrated|augmented)\)\s*$/i;
/** As marcas que só aparecem em mod ("(augmented)" também aparece em propriedade: "Item Rarity: +41% (augmented)"). */
const MOD_ONLY_SUFFIX = /\s*\((implicit|enchant|rune|crafted|fractured|desecrated)\)\s*$/i;
const PROPERTY = /^([A-Z][A-Za-z' ]{1,40}):\s*(.+)$/;
/** Os blocos que não são mods: instruções de uso e avisos do próprio jogo. */
const NOT_MODS = /^(Right click|Left click|Can be used|Place into|Shift click|Travel to|Note:|Use this|This item can|Socket this|Combine|Requires level|Can only be|Unidentified|Corrupted|Mirrored|Split|Sanctified|Unmodifiable)/i;

const RARITIES: readonly Rarity[] = ["Normal", "Magic", "Rare", "Unique", "Currency", "Gem"];

/** A linha com os números trocados por "#" ("+24%" vira "+#%", "1.5" vira "#"). */
export function modTemplate(text: string): string {
  return text.replace(/\d+(?:\.\d+)?/g, "#");
}

/** O texto parece um item copiado do jogo. */
export function looksLikeItem(text: string): boolean {
  return /^Item Class: .+\r?\nRarity: .+/m.test(text.trim());
}

const toNumber = (value: string | undefined) => {
  const match = value ? /-?\d+(?:\.\d+)?/.exec(value) : null;
  return match ? Number(match[0]) : null;
};

/** Lê o texto; nulo se não for um item do jogo. */
export function parseItem(text: string): PoeItem | null {
  if (!looksLikeItem(text)) return null;
  const lines = text.replace(/\r/g, "").trim().split("\n").map((line) => line.trim());
  const blocks: string[][] = [[]];
  for (const line of lines) {
    if (SEPARATOR.test(line)) blocks.push([]);
    // As linhas "{ Prefix Modifier … }" da descrição avançada (Ctrl+Alt+C) só explicam a de baixo.
    else if (line && !line.startsWith("{")) blocks.at(-1)!.push(line);
  }
  const [header = [], ...rest] = blocks;

  let itemClass: string | null = null;
  let rarity: Rarity = "Other";
  const names: string[] = [];
  for (const line of header) {
    if (line.startsWith("Item Class:")) itemClass = line.slice("Item Class:".length).trim();
    else if (line.startsWith("Rarity:")) {
      const value = line.slice("Rarity:".length).trim();
      rarity = RARITIES.find((known) => known === value) ?? "Other";
    } else names.push(line);
  }
  const twoNames = (rarity === "Rare" || rarity === "Unique") && names.length >= 2;
  const name = twoNames ? names[0]! : null;
  const baseType = twoNames ? names[1]! : (names[0] ?? "");

  const properties: Record<string, string> = {};
  const mods: ModLine[] = [];
  let corrupted = false;
  let identified = true;
  // Os mods vêm depois do bloco com "Item Level" (equipamento e waystone); sem ele, não há mods a ler.
  let afterItemLevel = false;
  // O único tem um bloco de mods sem marca; o bloco sem marca que vem depois é o texto em itálico.
  let explicitBlocks = 0;
  for (const block of rest) {
    if (block.length === 0) continue;
    if (block.some((line) => /^Corrupted$/i.test(line))) corrupted = true;
    if (block.some((line) => /^Unidentified$/i.test(line))) identified = false;
    const isPropertyBlock = block.every((line) => PROPERTY.test(line.replace(MOD_SUFFIX, "")) && !MOD_ONLY_SUFFIX.test(line));
    if (isPropertyBlock) {
      for (const line of block) {
        const match = PROPERTY.exec(line)!;
        properties[match[1]!] = match[2]!;
      }
      if (block.some((line) => line.startsWith("Item Level:"))) afterItemLevel = true;
      continue;
    }
    if (NOT_MODS.test(block[0]!)) continue;
    const marked = block.some((line) => MOD_SUFFIX.test(line));
    if (!afterItemLevel && !marked) continue;
    if (!marked) {
      if (rarity === "Unique" && explicitBlocks > 0) continue;
      explicitBlocks += 1;
    }
    for (const line of block) {
      const suffix = MOD_SUFFIX.exec(line)?.[1]?.toLowerCase();
      if (suffix === "augmented") continue;
      const textOnly = line.replace(MOD_SUFFIX, "");
      const kind = (suffix as ModKind | undefined) ?? "explicit";
      mods.push({ text: textOnly, template: modTemplate(textOnly), kind });
    }
  }

  const stackRaw = properties["Stack Size"];
  const stackMatch = stackRaw ? /([\d,]+)\s*\/\s*([\d,]+)/.exec(stackRaw) : null;
  const stack = stackMatch
    ? { size: Number(stackMatch[1]!.replace(/,/g, "")), max: Number(stackMatch[2]!.replace(/,/g, "")) }
    : stackRaw
      ? { size: toNumber(stackRaw.replace(/,/g, "")) ?? 1, max: null }
      : null;

  const tierFromName = /\(Tier (\d+)\)/.exec(baseType)?.[1];
  return {
    itemClass,
    rarity,
    name,
    baseType,
    stack,
    itemLevel: toNumber(properties["Item Level"]),
    quality: toNumber(properties.Quality),
    level: toNumber(properties.Level),
    tier: toNumber(properties["Waystone Tier"]) ?? (tierFromName ? Number(tierFromName) : null),
    properties,
    mods,
    corrupted,
    identified,
  };
}
