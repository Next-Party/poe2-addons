/**
 * O filtro de itens da party. A GGG documenta o formato dos filtros (pathofexile.com/item-filter/about) e o jogo lê os
 * arquivos `.filter` de `Documents/My Games/Path of Exile 2`. Daqui sai um filtro com as regras no topo (o primeiro
 * bloco que pega o item decide) e, embaixo, o filtro que a pessoa já usa, sem mudar nada nele.
 *
 * Regra de destaque vai à sala de voz e vale para a party inteira (cada um escolhe usar); regra de esconder é só de
 * quem fez: ninguém some com o loot do outro.
 */

export const COLOURS = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink", "white"] as const;
export type Colour = (typeof COLOURS)[number];

/** O texto e a borda (R G B) e o nome que o jogo usa no feixe e no ícone do minimapa. */
const GAME_COLOUR: Record<Colour, { rgb: string; effect: string }> = {
  red: { rgb: "255 40 40", effect: "Red" },
  orange: { rgb: "255 150 30", effect: "Orange" },
  yellow: { rgb: "255 230 60", effect: "Yellow" },
  green: { rgb: "60 230 90", effect: "Green" },
  cyan: { rgb: "60 220 230", effect: "Cyan" },
  blue: { rgb: "70 130 255", effect: "Blue" },
  purple: { rgb: "170 90 255", effect: "Purple" },
  pink: { rgb: "255 110 200", effect: "Pink" },
  white: { rgb: "245 245 245", effect: "White" },
};

export interface FilterRule {
  id: string;
  /** Os nomes de base, como o jogo escreve (ex.: "Divine Orb", "Expert Dualstring Bow"). */
  names: string[];
  action: "show" | "hide";
  colour: Colour;
  /** Som de alerta ao cair. */
  sound: boolean;
  /** Uma palavra sobre a regra ("para o Bruno", "craft"); vai como comentário no arquivo. */
  note: string;
}

/** Uma regra de destaque de alguém da sala. */
export interface PartyRule extends FilterRule {
  from: string;
}

export const MAX_RULES = 20;
export const MAX_NAMES = 30;
const MAX_NAME = 60;
const MAX_NOTE = 40;

/** Um nome limpo: sem aspas, quebras ou o que o arquivo do filtro leria como outra coisa. */
export const cleanName = (name: string) =>
  name
    .replace(/["\r\n\t#]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME);

export const cleanNote = (note: string) =>
  note
    .replace(/[\r\n#]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NOTE);

/** Os nomes de um texto: um por linha ou separados por vírgula, sem repetir. */
export function parseNames(text: string): string[] {
  return [...new Set(text.split(/[\n,;]/).map(cleanName).filter(Boolean))].slice(0, MAX_NAMES);
}

function block(rule: FilterRule, who: string | null): string {
  const colour = GAME_COLOUR[rule.colour];
  const names = rule.names.map((name) => `"${cleanName(name)}"`).join(" ");
  const comment = [who, cleanNote(rule.note)].filter(Boolean).join(": ");
  const head = `${rule.action === "show" ? "Show" : "Hide"}${comment ? ` # ${comment}` : ""}`;
  if (rule.action === "hide") return [head, `    BaseType == ${names}`].join("\n");
  const lines = [
    head,
    `    BaseType == ${names}`,
    "    SetFontSize 45",
    `    SetTextColor ${colour.rgb} 255`,
    `    SetBorderColor ${colour.rgb} 255`,
    "    SetBackgroundColor 0 0 0 240",
    `    PlayEffect ${colour.effect}`,
    `    MinimapIcon 0 ${colour.effect} Star`,
  ];
  if (rule.sound) lines.push("    PlayAlertSound 6 300");
  return lines.join("\n");
}

export interface FilterInput {
  mine: readonly FilterRule[];
  party: readonly PartyRule[];
  /** O filtro de base da pessoa (texto do .filter); vazio: só as regras, o resto do jogo como sempre. */
  base: string;
  /** Cabeçalho, no idioma de quem exporta. */
  title: string;
  date: string;
}

/** O texto do arquivo `.filter`: as regras da pessoa, as da party e o filtro de base. */
export function buildFilter({ mine, party, base, title, date }: FilterInput): string {
  const blocks = [
    ...mine.filter((rule) => rule.names.length > 0).map((rule) => block(rule, null)),
    ...party.filter((rule) => rule.names.length > 0 && rule.action === "show").map((rule) => block(rule, cleanNote(rule.from))),
  ];
  const head = [`# ${cleanNote(title)} (NextParty, ${date})`, "# This product isn't affiliated with or endorsed by Grinding Gear Games in any way.", "", ""];
  const body = blocks.join("\n\n");
  const rest = base.trim() ? `\n\n# ----- ${cleanNote(title)}: fim -----\n\n${base.replace(/^\uFEFF/, "")}` : "\n";
  return `${head.join("\n")}${body}${rest}`.replace(/\n*$/, "\n");
}

/** O app id das mensagens do filtro na sala de voz. */
export const FILTER_APP_ID = "085f6c3b-a5f5-459c-bbc3-22278dcd36ae";

/** O que vai à sala: os destaques de quem mandou, ou o pedido para os outros mandarem os deles. */
export type FilterMessage = { t: "rules"; rules: FilterRule[] } | { t: "hello" };

export const MAX_PAYLOAD = 15_000;

/** Só os destaques vão à sala. */
export function encodeFilterMessage(message: FilterMessage): string | null {
  const value = message.t === "rules" ? { t: "rules", rules: message.rules.filter((rule) => rule.action === "show" && rule.names.length > 0).slice(0, MAX_RULES) } : message;
  const text = JSON.stringify(value);
  return text.length <= MAX_PAYLOAD ? text : null;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Confere o que chegou da sala: só destaques, com nomes limpos e curtos. */
export function readFilterMessage(payload: string): FilterMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(payload);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;
  if (value.t === "hello") return { t: "hello" };
  if (value.t !== "rules" || !Array.isArray(value.rules)) return null;
  const rules: FilterRule[] = value.rules
    .filter(isRecord)
    .slice(0, MAX_RULES)
    .map((rule, index) => ({
      id: typeof rule.id === "string" ? rule.id.slice(0, 40) : String(index),
      names: Array.isArray(rule.names)
        ? [...new Set(rule.names.filter((name): name is string => typeof name === "string").map(cleanName).filter(Boolean))].slice(0, MAX_NAMES)
        : [],
      action: "show" as const,
      colour: COLOURS.includes(rule.colour as Colour) ? (rule.colour as Colour) : "yellow",
      sound: rule.sound === true,
      note: typeof rule.note === "string" ? cleanNote(rule.note) : "",
    }))
    .filter((rule) => rule.names.length > 0);
  return { t: "rules", rules };
}

/** O nome do arquivo baixado. */
export const FILTER_FILE = "NextParty.filter";
export const FILTER_FOLDER = "Documents\\My Games\\Path of Exile 2";
