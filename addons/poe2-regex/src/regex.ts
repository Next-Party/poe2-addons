/*
  O regex da busca do baú e do vendedor do Path of Exile 2. A busca do jogo aceita expressão regular, sem diferença
  de maiúscula, linha por linha: cada trecho entre aspas precisa bater (E); dentro das aspas, `|` é OU e `!` no começo
  é NÃO. Cabem 250 letras, então cada termo é o trecho mais curto que só aquela linha tem. Os textos são os do jogo em
  inglês: em outro idioma do jogo, os termos não acham nada.
*/

/** O máximo de letras que a caixa de busca do jogo aceita. */
export const MAX_LENGTH = 250;

function range(from: number, to = 9): string {
  if (from > to) return "";
  if (from === to) return String(from);
  if (from === 0 && to === 9) return "\\d";
  return `[${from}-${to}]`;
}

/**
 * Um regex que acha qualquer inteiro de `min` até 999 (ou até `max`, quando a linha nunca passa de 99) dentro do texto. Depois do primeiro dígito vale `.` no lugar de
 * `\d` (é mais curto): o termo sempre tem letra fixa logo depois do número, então o `.` só pode cair num dígito. Um
 * pedaço de número maior nunca é menor que `min`, então não precisa de âncora na frente.
 */
export function atLeast(min: number, max = 999): string {
  const value = Math.floor(min);
  if (!Number.isFinite(value) || value <= 0) return "\\d+";
  if (value > 999) return "\\d{4}";
  const digits = String(value).split("").map(Number);
  const size = digits.length;
  const parts: string[] = [];
  for (let index = 0; index < size; index += 1) {
    // Daqui para a frente só zeros: este dígito ou maior, seguido de qualquer coisa, já cobre o resto (30 → [3-9].).
    const last = index === size - 1 || digits.slice(index + 1).every((next) => next === 0);
    const digit = digits[index]!;
    const first = last ? digit : digit + 1;
    if (first <= 9) parts.push(`${digits.slice(0, index).join("")}${range(first)}${".".repeat(size - index - 1)}`);
    if (last) break;
  }
  // Os de mais dígitos, se a linha chega lá (resistência e velocidade nunca passam de 99).
  if (size < 3 && String(Math.floor(max)).length > size) parts.push(`\\d${".".repeat(size)}`);
  return parts.length === 1 ? parts[0]! : `(${parts.join("|")})`;
}

/** Um regex para os inteiros de `low` a `high` (até 99), com a letra fixa logo depois. */
export function between(low: number, high: number): string {
  const lo = Math.max(0, Math.floor(Math.min(low, high)));
  const hi = Math.min(99, Math.floor(Math.max(low, high)));
  const parts: string[] = [];
  for (let tens = Math.floor(lo / 10); tens <= Math.floor(hi / 10); tens += 1) {
    const from = tens === Math.floor(lo / 10) ? lo % 10 : 0;
    const to = tens === Math.floor(hi / 10) ? hi % 10 : 9;
    parts.push(`${tens === 0 ? "" : tens}${range(from, to)}`);
  }
  return parts.length === 1 ? parts[0]! : `(${parts.join("|")})`;
}

export type TermGroup = "defense" | "attribute" | "offense" | "item" | "rarity" | "class";

/**
 * Um termo pronto. `pattern` leva `#` no lugar do número mínimo; `plain` é o termo sem número (mínimo vazio). `join`
 * diz como juntar com outros do mesmo jeito num só trecho: `[antes, parte, depois]` vira `antes(a|b)depois`.
 */
export interface Preset {
  id: string;
  group: TermGroup;
  /** O texto do jogo em inglês, para a pessoa saber o que o termo acha. */
  sample: string;
  pattern: string | null;
  plain: string;
  /** O mínimo que já vem preenchido; nulo: sem número. */
  min: number | null;
  /** O maior valor que a linha tem no jogo; abaixo de 100, o regex do número não procura três dígitos. */
  max?: number;
  join?: readonly [string, string, string];
}

const res = (id: string, name: string, head: string, min: number): Preset => ({
  id,
  group: "defense",
  sample: `+#% to ${name} Resistance`,
  pattern: `#%.+${head} res`,
  plain: `${head} res`,
  min,
  max: 99,
  join: ["", head, " res"],
});

const rarity = (id: string, name: string, head: string): Preset => ({ id, group: "rarity", sample: `Rarity: ${name}`, pattern: null, plain: `y: ${head}`, min: null, join: ["y: ", head, ""] });

const itemClass = (id: string, name: string, head: string): Preset => ({ id, group: "class", sample: name, pattern: null, plain: `s: ${head}`, min: null, join: ["s: ", head, ""] });

const attribute = (id: string, name: string, head: string): Preset => ({
  id,
  group: "attribute",
  sample: `+# to ${name}`,
  pattern: `# to (all a|${head})`,
  plain: `o (all a|${head})`,
  min: 15,
  max: 99,
});

export const PRESETS: readonly Preset[] = [
  { id: "life", group: "defense", sample: "+# to maximum Life", pattern: "#.+m life", plain: "\\d.+m life", min: 70 },
  { id: "mana", group: "defense", sample: "+# to maximum Mana", pattern: "#.+m mana", plain: "\\d.+m mana", min: 60 },
  { id: "es", group: "defense", sample: "+# to maximum Energy Shield", pattern: "#.+m en", plain: "\\d.+m en", min: 40 },
  { id: "spirit", group: "defense", sample: "+# to Spirit", pattern: "# to sp", plain: "o sp", min: 30 },
  res("fire", "Fire", "re", 25),
  res("cold", "Cold", "ld", 25),
  res("lightning", "Lightning", "ng", 25),
  res("chaos", "Chaos", "os", 15),
  { id: "allEle", group: "defense", sample: "+#% to all Elemental Resistances", pattern: "#%.+l ele", plain: "l ele", min: 10, max: 99 },
  { id: "movement", group: "defense", sample: "#% increased Movement Speed", pattern: "#% i.+mov", plain: "i.+mov", min: 25, max: 99 },
  attribute("str", "Strength", "str"),
  attribute("dex", "Dexterity", "d"),
  attribute("int", "Intelligence", "int"),
  { id: "attackSpeed", group: "offense", sample: "#% increased Attack Speed", pattern: "#% i.+ck spe", plain: "ck spe", min: 10, max: 99 },
  { id: "castSpeed", group: "offense", sample: "#% increased Cast Speed", pattern: "#% i.+st spe", plain: "st spe", min: 15, max: 99 },
  { id: "crit", group: "offense", sample: "#% increased Critical Hit Chance", pattern: "#% i.+l hit c", plain: "l hit c", min: 20 },
  { id: "skillLevel", group: "offense", sample: "+# to Level of all … Skills", pattern: "# to l.+ills", plain: "l of all", min: 1 },
  { id: "physDamage", group: "offense", sample: "Adds # to # Physical Damage / #% increased Physical Damage", pattern: null, plain: "ph.*da", min: null },
  { id: "eleDamage", group: "offense", sample: "Adds # to # Fire, Cold or Lightning Damage", pattern: null, plain: "\\d [cfl].+da", min: null },
  { id: "spellDamage", group: "offense", sample: "#% increased Spell Damage", pattern: "#% i.+ell da", plain: "ell da", min: 30 },
  { id: "itemRarity", group: "item", sample: "#% increased Rarity of Items found", pattern: "#% i.+d rari", plain: "d rari", min: 15 },
  { id: "itemLevel", group: "item", sample: "Item Level: #", pattern: "m level: #", plain: "m level", min: 75 },
  { id: "quality", group: "item", sample: "Quality: +#%", pattern: "y: \\+#%", plain: "y: \\+", min: 15, max: 99 },
  { id: "sockets", group: "item", sample: "Sockets: S", pattern: null, plain: "ts: S", min: null },
  { id: "corrupted", group: "item", sample: "Corrupted", pattern: null, plain: "corr", min: null },
  rarity("rare", "Rare", "r"),
  rarity("magic", "Magic", "m"),
  rarity("normal", "Normal", "n"),
  rarity("unique", "Unique", "u"),
  itemClass("boots", "Boots", "boo"),
  itemClass("gloves", "Gloves", "gl"),
  itemClass("helmets", "Helmets", "he"),
  itemClass("body", "Body Armours", "bod"),
  itemClass("shields", "Shields", "sh"),
  itemClass("bucklers", "Bucklers", "buc"),
  itemClass("foci", "Foci", "fo"),
  itemClass("quivers", "Quivers", "qui"),
  itemClass("amulets", "Amulets", "am"),
  itemClass("rings", "Rings", "ri"),
  itemClass("belts", "Belts", "be"),
  itemClass("wands", "Wands", "wa"),
  itemClass("staves", "Staves", "st"),
  itemClass("sceptres", "Sceptres", "sc"),
  itemClass("bows", "Bows", "bow"),
  itemClass("crossbows", "Crossbows", "cr"),
  itemClass("quarterstaves", "Quarterstaves", "qua"),
  itemClass("spears", "Spears", "spe"),
  itemClass("maces1", "One Hand Maces", "on"),
  itemClass("maces2", "Two Hand Maces", "tw"),
  itemClass("talismans", "Talismans", "tali"),
];

export const PRESET_BY_ID: ReadonlyMap<string, Preset> = new Map(PRESETS.map((preset) => [preset.id, preset]));

/** Grupos em que o item só pode ser um (raridade, tipo): os marcados sempre viram um trecho só, com OU. */
const ONE_OF: ReadonlySet<TermGroup> = new Set(["rarity", "class"]);

/** Um termo já com o número, e como juntar com os parecidos. */
export interface Term {
  text: string;
  join?: readonly [string, string, string];
}

export function termOf(preset: Preset, min: number | null): Term {
  const value = min ?? preset.min;
  // Sem mínimo, vai o termo curto, que pode juntar com os parecidos.
  if (!preset.pattern || value === null || value <= 0) return { text: preset.plain, join: preset.join };
  return { text: preset.pattern.replace("#", atLeast(value, preset.max)) };
}

/** Junta os termos com o mesmo começo e fim num trecho só: "re res" e "ld res" viram "(re|ld) res". */
export function mergeTerms(terms: readonly Term[]): string[] {
  const out: string[] = [];
  const groups = new Map<string, string[]>();
  const order: (string | { key: string })[] = [];
  for (const term of terms) {
    if (!term.join) {
      order.push(term.text);
      continue;
    }
    const key = `${term.join[0]}\u0000${term.join[2]}`;
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push({ key });
    }
    groups.get(key)!.push(term.join[1]);
  }
  for (const entry of order) {
    if (typeof entry === "string") out.push(entry);
    else {
      const [before, after] = entry.key.split("\u0000") as [string, string];
      const heads = groups.get(entry.key)!;
      out.push(heads.length === 1 ? `${before}${heads[0]}${after}` : `${before}(${heads.join("|")})${after}`);
    }
  }
  return out;
}

/** Aspas não cabem dentro de um termo: o jogo as usa para separar. */
const clean = (text: string) => text.replaceAll('"', "").trim();

/** Os trechos entre aspas: os de "todos" um por um; os de "basta um" num só, com OU. */
export function quote(groups: { all: readonly string[]; any: readonly string[]; not: readonly string[] }): string {
  const parts = groups.all.map((term) => `"${term}"`);
  if (groups.any.length > 0) parts.push(`"${groups.any.join("|")}"`);
  if (groups.not.length > 0) parts.push(`"!${groups.not.join("|")}"`);
  return parts.join(" ");
}

export interface Selection {
  /** Termo pronto ligado → mínimo escolhido (nulo ou 0: sem número). */
  wanted: Readonly<Record<string, number | null>>;
  /** Termos prontos que o item NÃO pode ter. */
  excluded: readonly string[];
  /** "all": precisa de todos; "any": basta um. */
  mode: "all" | "any";
  /** Texto livre da pessoa, já em regex, que entra como mais um termo. */
  custom: string;
}

export const EMPTY_SELECTION: Selection = { wanted: {}, excluded: [], mode: "all", custom: "" };

/** O texto para colar na busca do jogo. */
export function buildRegex(selection: Selection): string {
  const chosen = PRESETS.filter((preset) => preset.id in selection.wanted);
  const terms = chosen.map((preset) => ({ preset, term: termOf(preset, selection.wanted[preset.id] ?? null) }));
  const custom = clean(selection.custom);
  const excluded = selection.excluded.map((id) => PRESET_BY_ID.get(id)).filter((preset): preset is Preset => !!preset);
  const not = mergeTerms(excluded.map((preset) => ({ text: preset.plain, join: preset.join })));

  if (selection.mode === "any") {
    const any = mergeTerms(terms.map((entry) => entry.term));
    if (custom) any.push(custom);
    return quote({ all: [], any, not });
  }
  // Precisa de todos: raridade e tipo de item viram um trecho cada (o item é um só deles).
  const all: string[] = [];
  for (const group of ONE_OF) {
    const inGroup = terms.filter((entry) => entry.preset.group === group).map((entry) => entry.term);
    if (inGroup.length > 0) all.push(...mergeTerms(inGroup));
  }
  all.push(...terms.filter((entry) => !ONE_OF.has(entry.preset.group)).map((entry) => entry.term.text));
  if (custom) all.push(custom);
  return quote({ all, any: [], not });
}

/* --- Waystones --- */

/** Um mod de waystone dos dados (data/waystones.json): o texto com # e o trecho mais curto que só ele tem. */
export interface WaystoneMod {
  id: string;
  text: string;
  prefix: boolean;
  short: string;
}

export interface WaystoneSelection {
  tierMin: number;
  tierMax: number;
  /** Mínimos das linhas do waystone; 0 ou vazio: não filtra. */
  rarity: number;
  packSize: number;
  monsterRarity: number;
  effectiveness: number;
  dropChance: number;
  rarities: readonly ("rare" | "magic" | "normal")[];
  corrupted: "any" | "yes" | "no";
  /** Mods que o waystone não pode ter. */
  avoid: readonly string[];
  /** Mods que o waystone precisa ter. */
  want: readonly string[];
  wantMode: "all" | "any";
}

export const EMPTY_WAYSTONE: WaystoneSelection = {
  tierMin: 1,
  tierMax: 16,
  rarity: 0,
  packSize: 0,
  monsterRarity: 0,
  effectiveness: 0,
  dropChance: 0,
  rarities: [],
  corrupted: "any",
  avoid: [],
  want: [],
  wantMode: "any",
};

export const MAX_TIER = 16;

/** As linhas do waystone com número: o começo curto que só ela tem. */
const WAYSTONE_STATS = [
  ["rarity", "m rar"],
  ["packSize", "k s"],
  ["monsterRarity", "r rar"],
  ["effectiveness", "r ef"],
  ["dropChance", "p c"],
] as const;

/** O texto para colar na busca do baú com os waystones. */
export function buildWaystoneRegex(selection: WaystoneSelection, mods: readonly WaystoneMod[]): string {
  const all: string[] = [];
  const low = Math.max(1, Math.min(selection.tierMin, selection.tierMax));
  const high = Math.min(MAX_TIER, Math.max(selection.tierMin, selection.tierMax));
  // O nome do waystone termina em "(Tier 15)".
  if (low > 1 || high < MAX_TIER) all.push(`er ${between(low, high)}\\)`);
  for (const [key, head] of WAYSTONE_STATS) {
    const value = selection[key];
    if (value > 0) all.push(`${head}.*${atLeast(value)}%`);
  }
  if (selection.rarities.length > 0) all.push(...mergeTerms(selection.rarities.map((id) => ({ text: "", join: ["y: ", id[0]!, ""] }))));
  if (selection.corrupted === "yes") all.push("corr");

  const shortOf = (id: string) => mods.find((mod) => mod.id === id)?.short ?? null;
  const want = selection.want.map(shortOf).filter((text): text is string => !!text);
  const avoid = selection.avoid.map(shortOf).filter((text): text is string => !!text);
  if (selection.corrupted === "no") avoid.push("corr");
  if (selection.wantMode === "all") all.push(...want);
  return quote({ all, any: selection.wantMode === "any" ? want : [], not: avoid });
}

/* --- Tablets e relíquias: só os mods que quer e os que não pode ter --- */

/** Um mod de tablet ou de relíquia (data/tablets.json, data/relics.json): o mesmo formato do waystone. */
export type ListMod = WaystoneMod;

export interface ModPick {
  avoid: readonly string[];
  want: readonly string[];
  wantMode: "all" | "any";
}

export const EMPTY_PICK: ModPick = { avoid: [], want: [], wantMode: "any" };

/** O texto para colar na busca do baú: os mods que o item precisa ter (todos ou um deles) e os que não pode ter. */
export function buildModRegex(pick: ModPick, mods: readonly ListMod[]): string {
  const shortOf = (id: string) => mods.find((mod) => mod.id === id)?.short ?? null;
  const want = pick.want.map(shortOf).filter((text): text is string => !!text);
  const avoid = pick.avoid.map(shortOf).filter((text): text is string => !!text);
  return quote({ all: pick.wantMode === "all" ? want : [], any: pick.wantMode === "any" ? want : [], not: avoid });
}

/* --- Guardados --- */

/** Um regex que a pessoa guardou com um nome. */
export interface SavedRegex {
  id: string;
  name: string;
  text: string;
}

export function readSaved(raw: string | null): SavedRegex[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    return value
      .filter((item): item is SavedRegex => !!item && typeof item === "object" && typeof item.id === "string" && typeof item.name === "string" && typeof item.text === "string")
      .slice(0, 50);
  } catch {
    return [];
  }
}
