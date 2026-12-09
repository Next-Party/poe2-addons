/*
  O regex da busca do baú e do vendedor do Path of Exile 2. A busca do jogo aceita expressão regular, sem diferença
  de maiúscula: cada trecho entre aspas precisa bater (E); dentro das aspas, `|` é OU e `!` no começo é NÃO. Cabem 250
  letras. Os textos são os do jogo em inglês: em outro idioma do jogo, os termos prontos não acham nada.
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
 * Um regex que acha qualquer inteiro maior ou igual a `min` dentro do texto (sem zero à esquerda). Um pedaço de número
 * maior nunca é menor que `min`, então o regex não precisa de âncora.
 */
export function atLeast(min: number): string {
  const value = Math.floor(min);
  if (!Number.isFinite(value) || value <= 0) return "\\d+";
  const digits = String(value).split("").map(Number);
  const size = digits.length;
  const parts: string[] = [];
  for (let index = 0; index < size; index += 1) {
    // Daqui para a frente só zeros: este dígito ou maior, seguido de qualquer coisa, já cobre o resto (30 → [3-9]\d).
    const last = index === size - 1 || digits.slice(index + 1).every((next) => next === 0);
    const digit = digits[index]!;
    const first = last ? digit : digit + 1;
    if (first > 9) continue;
    const rest = size - index - 1;
    const tail = rest === 0 ? "" : rest === 1 ? "\\d" : `\\d{${rest}}`;
    parts.push(`${digits.slice(0, index).join("")}${range(first)}${tail}`);
    if (last) break;
  }
  parts.push(`\\d{${size + 1},}`);
  return parts.length === 1 ? parts[0]! : `(${parts.join("|")})`;
}

export type TermGroup = "defense" | "attribute" | "offense" | "item";

/** Um termo pronto: `#` no padrão vira o número mínimo; sem `#`, é só ligar e desligar. */
export interface Preset {
  id: string;
  group: TermGroup;
  /** O texto do jogo em inglês, para a pessoa saber o que o termo acha. */
  sample: string;
  pattern: string;
  /** O mínimo que já vem preenchido; nulo: sem número. */
  min: number | null;
}

export const PRESETS: readonly Preset[] = [
  { id: "life", group: "defense", sample: "+# to maximum Life", pattern: "# to maximum li", min: 70 },
  { id: "mana", group: "defense", sample: "+# to maximum Mana", pattern: "# to maximum ma", min: 60 },
  { id: "es", group: "defense", sample: "+# to maximum Energy Shield", pattern: "# to maximum en", min: 40 },
  { id: "spirit", group: "defense", sample: "+# to Spirit", pattern: "# to spi", min: 30 },
  { id: "fire", group: "defense", sample: "+#% to Fire Resistance", pattern: "#% to fire r", min: 25 },
  { id: "cold", group: "defense", sample: "+#% to Cold Resistance", pattern: "#% to cold r", min: 25 },
  { id: "lightning", group: "defense", sample: "+#% to Lightning Resistance", pattern: "#% to lig", min: 25 },
  { id: "chaos", group: "defense", sample: "+#% to Chaos Resistance", pattern: "#% to cha", min: 15 },
  { id: "allEle", group: "defense", sample: "+#% to all Elemental Resistances", pattern: "#% to all ele", min: 10 },
  { id: "movement", group: "defense", sample: "#% increased Movement Speed", pattern: "#% increased mov", min: 25 },
  { id: "str", group: "attribute", sample: "+# to Strength", pattern: "# to str", min: 20 },
  { id: "dex", group: "attribute", sample: "+# to Dexterity", pattern: "# to dex", min: 20 },
  { id: "int", group: "attribute", sample: "+# to Intelligence", pattern: "# to int", min: 20 },
  { id: "allAttr", group: "attribute", sample: "+# to all Attributes", pattern: "# to all a", min: 8 },
  { id: "attackSpeed", group: "offense", sample: "#% increased Attack Speed", pattern: "#% increased attack s", min: 10 },
  { id: "castSpeed", group: "offense", sample: "#% increased Cast Speed", pattern: "#% increased cast s", min: 15 },
  { id: "crit", group: "offense", sample: "#% increased Critical Hit Chance", pattern: "#% increased critical hit c", min: 20 },
  { id: "skillLevel", group: "offense", sample: "+# to Level of all … Skills", pattern: "# to level of all", min: 1 },
  { id: "rarity", group: "item", sample: "#% increased Rarity of Items found", pattern: "#% increased rari", min: 15 },
  { id: "itemLevel", group: "item", sample: "Item Level: #", pattern: "m level: #", min: 75 },
  { id: "quality", group: "item", sample: "Quality: +#%", pattern: "ty: \\+#%", min: 15 },
  { id: "waystone", group: "item", sample: "Waystone Tier: #", pattern: "tier: #", min: 15 },
  { id: "rare", group: "item", sample: "Rarity: Rare", pattern: "y: rare", min: null },
  { id: "magic", group: "item", sample: "Rarity: Magic", pattern: "y: mag", min: null },
  { id: "unique", group: "item", sample: "Rarity: Unique", pattern: "y: uniq", min: null },
  { id: "corrupted", group: "item", sample: "Corrupted", pattern: "corru", min: null },
];

export const PRESET_BY_ID: ReadonlyMap<string, Preset> = new Map(PRESETS.map((preset) => [preset.id, preset]));

export interface Selection {
  /** Termo pronto ligado → mínimo escolhido (nulo para os sem número). */
  wanted: Readonly<Record<string, number | null>>;
  /** Termos prontos que o item NÃO pode ter. */
  excluded: readonly string[];
  /** "all": precisa de todos; "any": basta um. */
  mode: "all" | "any";
  /** Texto livre da pessoa, já em regex, que entra como mais um termo. */
  custom: string;
}

export const EMPTY_SELECTION: Selection = { wanted: {}, excluded: [], mode: "all", custom: "" };

/** O padrão do termo pronto com o número trocado pelo regex do mínimo. */
export function termOf(preset: Preset, min: number | null): string {
  return preset.min === null ? preset.pattern : preset.pattern.replace("#", atLeast(min ?? preset.min));
}

/** Aspas não cabem dentro de um termo: o jogo as usa para separar. */
const clean = (text: string) => text.replaceAll('"', "").trim();

/** O texto para colar na busca do jogo. */
export function buildRegex(selection: Selection): string {
  const terms = PRESETS.filter((preset) => preset.id in selection.wanted).map((preset) => termOf(preset, selection.wanted[preset.id] ?? null));
  const custom = clean(selection.custom);
  if (custom) terms.push(custom);
  const parts: string[] = [];
  if (terms.length > 0) {
    if (selection.mode === "any") parts.push(`"${terms.join("|")}"`);
    else parts.push(...terms.map((term) => `"${term}"`));
  }
  const excluded = selection.excluded.map((id) => PRESET_BY_ID.get(id)).filter((preset): preset is Preset => !!preset);
  if (excluded.length > 0) parts.push(`"!${excluded.map((preset) => termOf(preset, preset.min)).join("|")}"`);
  return parts.join(" ");
}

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
