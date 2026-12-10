import { decodeTreeCode } from "./tree-data";

/**
 * O código de build do Path of Building (o texto que o PoB copia em "Share"): o XML da build comprimido (zlib) e escrito
 * em base64 com "-" e "_". Daqui sai um resumo pequeno (classe, nível, gemas, itens por espaço, números principais), que
 * é o que aparece na tela e vai à sala de voz.
 */

export interface BuildGem {
  name: string;
  level: number;
  quality: number;
}

export interface BuildSkill {
  /** O nome do grupo no PoB, ou o espaço do equipamento; vazio sem nenhum. */
  label: string;
  gems: BuildGem[];
  /** É o grupo principal da build. */
  main: boolean;
}

export interface BuildItem {
  slot: string;
  name: string;
  base: string;
  rarity: "NORMAL" | "MAGIC" | "RARE" | "UNIQUE" | "RELIC";
}

export interface BuildSummary {
  v: 1;
  cls: string;
  asc: string | null;
  level: number;
  /** A gema principal do grupo principal. */
  main: string | null;
  skills: BuildSkill[];
  items: BuildItem[];
  /** Os números que o PoB calculou (vida, escudo, dano…), pelo nome do PoB. */
  stats: Record<string, number>;
  /** Pontos de passiva alocados. */
  nodes: number;
  /** O código do link da árvore oficial (tree-data.ts), quando a classe está na árvore. */
  tree?: string;
}

/** Os números do PoB que a tela mostra, na ordem. */
export const SHOWN_STATS = ["Life", "EnergyShield", "Mana", "Spirit", "CombinedDPS", "TotalDPS", "Armour", "Evasion", "FireResist", "ColdResist", "LightningResist", "ChaosResist"] as const;

const MAX_SKILLS = 12;
const MAX_GEMS = 8;

/** O código colado, sem espaço nem quebra de linha. */
export function cleanCode(raw: string): string {
  return raw.trim().replace(/\s+/g, "");
}

/** O XML da build a partir do código. Rejeita o que não for um código do PoB. */
export async function decodePobCode(raw: string): Promise<string> {
  const code = cleanCode(raw).replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/=]{20,}$/.test(code)) throw new Error("not_pob");
  const binary = atob(code);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream("deflate"));
  const xml = await new Response(stream).text();
  if (!/<PathOfBuilding2?[\s>]/.test(xml)) throw new Error("not_pob");
  return xml;
}

const attr = (element: Element | null | undefined, name: string) => element?.getAttribute(name) ?? "";
const num = (value: string, fallback = 0) => {
  const parsed = Number(value);
  return value !== "" && Number.isFinite(parsed) ? parsed : fallback;
};

/** As linhas do item no PoB: "Rarity: RARE", o nome e a base (o mágico e o comum só têm uma linha). */
function readItem(text: string): Omit<BuildItem, "slot"> | null {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const rarityLine = lines.findIndex((line) => line.startsWith("Rarity:"));
  if (rarityLine < 0) return null;
  const rarity = lines[rarityLine]!.slice("Rarity:".length).trim().toUpperCase() as BuildItem["rarity"];
  const rest = lines.slice(rarityLine + 1);
  const twoNames = rarity === "RARE" || rarity === "UNIQUE" || rarity === "RELIC";
  const name = rest[0] ?? "";
  const base = twoNames ? (rest[1] ?? "") : name;
  return { rarity, name, base };
}

/** O resumo da build a partir do XML do PoB (PoB do PoE2 ou do PoE1). */
export function parsePob(xml: string, parser: DOMParser = new DOMParser()): BuildSummary {
  const doc = parser.parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("not_pob");
  const build = doc.querySelector("Build");
  if (!build) throw new Error("not_pob");

  const stats: Record<string, number> = {};
  for (const stat of Array.from(build.querySelectorAll("PlayerStat"))) {
    const name = attr(stat, "stat");
    if ((SHOWN_STATS as readonly string[]).includes(name)) stats[name] = Math.round(num(attr(stat, "value")));
  }

  // Os grupos de gemas do conjunto ativo (o PoB antigo põe os grupos direto em <Skills>).
  const skillsRoot = doc.querySelector("Skills");
  const activeSet = attr(skillsRoot, "activeSkillSet");
  const set = (activeSet && skillsRoot?.querySelector(`SkillSet[id="${activeSet}"]`)) || skillsRoot?.querySelector("SkillSet") || skillsRoot;
  const mainIndex = num(attr(build, "mainSocketGroup"), 1);
  const groups = Array.from(set?.querySelectorAll(":scope > Skill") ?? []);
  const skills: BuildSkill[] = [];
  let main: string | null = null;
  groups.forEach((group, index) => {
    if (attr(group, "enabled") === "false") return;
    const gems = Array.from(group.querySelectorAll("Gem"))
      .filter((gem) => attr(gem, "enabled") !== "false")
      .map((gem) => ({ name: attr(gem, "nameSpec") || attr(gem, "skillId"), level: num(attr(gem, "level"), 1), quality: num(attr(gem, "quality")) }))
      .filter((gem) => gem.name);
    if (gems.length === 0) return;
    const isMain = index + 1 === mainIndex;
    if (isMain) main = gems[Math.max(0, num(attr(group, "mainActiveSkill"), 1) - 1)]?.name ?? gems[0]!.name;
    skills.push({ label: attr(group, "label") || attr(group, "slot"), gems: gems.slice(0, MAX_GEMS), main: isMain });
  });
  skills.sort((a, b) => Number(b.main) - Number(a.main));

  // Os itens equipados no conjunto ativo (sem as armas de troca e os frascos).
  const itemsRoot = doc.querySelector("Items");
  const byId = new Map(Array.from(itemsRoot?.querySelectorAll(":scope > Item") ?? []).map((item) => [attr(item, "id"), item.textContent ?? ""]));
  const activeItems = attr(itemsRoot, "activeItemSet");
  const itemSet = (activeItems && itemsRoot?.querySelector(`ItemSet[id="${activeItems}"]`)) || itemsRoot?.querySelector("ItemSet") || itemsRoot;
  const items: BuildItem[] = [];
  for (const slot of Array.from(itemSet?.querySelectorAll(":scope > Slot") ?? [])) {
    const id = attr(slot, "itemId");
    const name = attr(slot, "name");
    if (!id || id === "0" || name.includes("Swap") || name.startsWith("Flask")) continue;
    const item = readItem(byId.get(id) ?? "");
    if (item) items.push({ slot: name, ...item });
  }

  const tree = doc.querySelector("Tree");
  const specs = Array.from(tree?.querySelectorAll(":scope > Spec") ?? []);
  const spec = specs[num(attr(tree, "activeSpec"), 1) - 1] ?? specs[0];
  const nodes = attr(spec, "nodes").split(",").filter(Boolean).length;
  const ascendancy = attr(build, "ascendClassName");

  return {
    v: 1,
    cls: attr(build, "className") || "?",
    asc: ascendancy && ascendancy !== "None" ? ascendancy : null,
    level: num(attr(build, "level"), 1),
    main,
    skills: skills.slice(0, MAX_SKILLS),
    items,
    stats,
    nodes,
  };
}

/*
  As fases da build. Os guias (Maxroll, Mobalytics, o próprio PoB) guardam no mesmo código uma árvore, um conjunto de
  gemas e um de itens para cada fase, com o título dizendo quando usar ("Level 1-12", "Lvl 30+", "Act 2", "Endgame").
  O título vira uma faixa de nível, e o nível do personagem escolhe a fase de cada um dos três.
*/

export interface PhaseEntry {
  title: string;
  /** O nível em que a fase começa; nulo quando o título não diz. */
  min: number | null;
  max: number | null;
}

export interface PhaseTree extends PhaseEntry {
  nodes: number;
  /** Os nós alocados (o id da árvore oficial); a build guardada antes da 0.3.0 não tem e ganha ao abrir. */
  hashes?: number[];
}

export interface PhaseSkills extends PhaseEntry {
  main: string | null;
  skills: BuildSkill[];
}

export interface PhaseItems extends PhaseEntry {
  items: BuildItem[];
}

export interface BuildPhases {
  trees: PhaseTree[];
  skills: PhaseSkills[];
  items: PhaseItems[];
}

/** O nível em que cada ato da campanha costuma começar e terminar (aproximado), para títulos como "Act 2". */
const ACT_LEVELS: Record<number, [number, number]> = { 1: [1, 15], 2: [15, 29], 3: [29, 44], 4: [44, 55], 5: [55, 65], 6: [55, 65] };
const ENDGAME = /\b(end\s?game|mapping|maps|mapas|atlas|final|late\s?game|pinnacle|t1[0-9])\b/i;
const EARLY = /\b(early|start|starter|leveling|levelling|campaign|campanha|in[ií]cio)\b/i;

/** A faixa de nível que o título da fase diz; nulo nos dois lados quando não diz nada. */
export function levelRange(title: string): { min: number | null; max: number | null } {
  const text = title.toLowerCase();
  const level = /(?:lv\.?|lvl\.?|level|n[ií]vel|nv\.?)\s*(\d{1,3})(?:\s*(?:-|–|to|a|até)\s*(\d{1,3}))?/.exec(text);
  if (level) return { min: Number(level[1]), max: level[2] ? Number(level[2]) : null };
  // "Acts 1-2" é ato, não nível 1 a 2: o ato vem antes da faixa solta.
  const act = /\b(?:acts?|atos?|actos?)\s*(\d)(\s*\+)?(?:\s*(?:-|–|to|a|até|e|&)\s*(\d))?/.exec(text);
  if (act && ACT_LEVELS[Number(act[1])]) {
    const first = ACT_LEVELS[Number(act[1])]!;
    // "Act 3+": do ato 3 em diante, sem fim.
    if (act[2]) return { min: first[0], max: null };
    const last = ACT_LEVELS[Number(act[3] ?? act[1])] ?? first;
    return { min: first[0], max: last[1] };
  }
  const range = /\b(\d{1,3})\s*(?:-|–|to|até)\s*(\d{1,3})\b/.exec(text);
  if (range && Number(range[1]) <= 100 && Number(range[2]) <= 100 && Number(range[1]) < Number(range[2])) return { min: Number(range[1]), max: Number(range[2]) };
  const plus = /\b(\d{1,3})\s*\+/.exec(text);
  if (plus && Number(plus[1]) <= 100) return { min: Number(plus[1]), max: null };
  if (/\binterl[uú]d/i.test(text)) return { min: 55, max: 65 };
  if (ENDGAME.test(text)) return { min: 65, max: null };
  if (EARLY.test(text)) return { min: 1, max: null };
  return { min: null, max: null };
}

/**
 * A fase de um nível: a que começou mais perto, até ele. Antes da primeira, a primeira. Se nenhum título diz o nível,
 * só dá para escolher quando há uma fase só.
 */
export function phaseFor<T extends PhaseEntry>(list: readonly T[], level: number): T | null {
  if (list.length === 1) return list[0]!;
  const known = list.filter((entry) => entry.min !== null);
  if (known.length === 0) return null;
  const started = known.filter((entry) => entry.min! <= level).sort((a, b) => b.min! - a.min!);
  return started[0] ?? [...known].sort((a, b) => a.min! - b.min!)[0]!;
}

/** A fase de antes desta, pela ordem do nível em que começam; nula na primeira ou sem nível no título. */
export function previousPhase<T extends PhaseEntry>(list: readonly T[], current: T | null): T | null {
  if (!current || current.min === null) return null;
  const known = list.filter((entry) => entry.min !== null).sort((a, b) => a.min! - b.min!);
  const index = known.indexOf(current);
  return index > 0 ? known[index - 1]! : null;
}

/** O que muda na árvore de uma fase para a outra: os nós a pegar e os a tirar. */
export function treeChange(before: PhaseTree | null, now: PhaseTree): { take: number[]; drop: number[] } {
  const was = new Set(before?.hashes ?? []);
  const is = new Set(now.hashes ?? []);
  return { take: [...is].filter((hash) => !was.has(hash)), drop: [...was].filter((hash) => !is.has(hash)) };
}

/** Uma chave curta das três fases de um nível: muda quando chega uma fase nova. */
export function phaseKey(phases: BuildPhases, level: number): string {
  return [phaseFor(phases.trees, level), phaseFor(phases.skills, level), phaseFor(phases.items, level)].map((entry) => entry?.title ?? "").join("|");
}

/** Os grupos de gemas de um conjunto, o principal primeiro. */
function readSkills(set: Element | null | undefined, mainIndex: number): { skills: BuildSkill[]; main: string | null } {
  const groups = Array.from(set?.querySelectorAll(":scope > Skill") ?? []);
  const skills: BuildSkill[] = [];
  let main: string | null = null;
  groups.forEach((group, index) => {
    if (attr(group, "enabled") === "false") return;
    const gems = Array.from(group.querySelectorAll("Gem"))
      .filter((gem) => attr(gem, "enabled") !== "false")
      .map((gem) => ({ name: attr(gem, "nameSpec") || attr(gem, "skillId"), level: num(attr(gem, "level"), 1), quality: num(attr(gem, "quality")) }))
      .filter((gem) => gem.name);
    if (gems.length === 0) return;
    const isMain = index + 1 === mainIndex;
    if (isMain) main = gems[Math.max(0, num(attr(group, "mainActiveSkill"), 1) - 1)]?.name ?? gems[0]!.name;
    skills.push({ label: attr(group, "label") || attr(group, "slot"), gems: gems.slice(0, MAX_GEMS), main: isMain });
  });
  skills.sort((a, b) => Number(b.main) - Number(a.main));
  return { skills: skills.slice(0, MAX_SKILLS), main };
}

/** Os itens equipados de um conjunto (sem as armas de troca e os frascos). */
function readItems(set: Element | null | undefined, byId: Map<string, string>): BuildItem[] {
  const items: BuildItem[] = [];
  for (const slot of Array.from(set?.querySelectorAll(":scope > Slot") ?? [])) {
    const id = attr(slot, "itemId");
    const name = attr(slot, "name");
    if (!id || id === "0" || name.includes("Swap") || name.startsWith("Flask")) continue;
    const item = readItem(byId.get(id) ?? "");
    if (item) items.push({ slot: name, ...item });
  }
  return items;
}

const MAX_PHASES = 20;
/** Mais que os pontos de uma árvore inteira, com folga para as ascensões. */
const MAX_NODES = 400;
const titleOf = (element: Element, fallback: string) => (attr(element, "title").trim() || fallback).slice(0, 80);

/** Todas as fases do código: cada árvore, cada conjunto de gemas e cada conjunto de itens, com a faixa de nível. */
export function parsePhases(xml: string, parser: DOMParser = new DOMParser()): BuildPhases {
  const doc = parser.parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror") || !doc.querySelector("Build")) throw new Error("not_pob");
  const mainIndex = num(attr(doc.querySelector("Build"), "mainSocketGroup"), 1);

  const trees = Array.from(doc.querySelectorAll("Tree > Spec"))
    .slice(0, MAX_PHASES)
    .map((spec, index) => {
      const title = titleOf(spec, `#${index + 1}`);
      const hashes = attr(spec, "nodes")
        .split(",")
        .map(Number)
        .filter((hash) => Number.isInteger(hash) && hash > 0)
        .slice(0, MAX_NODES);
      return { title, ...levelRange(title), nodes: hashes.length, hashes };
    });

  const skillsRoot = doc.querySelector("Skills");
  const skillSets = Array.from(skillsRoot?.querySelectorAll(":scope > SkillSet") ?? []);
  const skills = (skillSets.length ? skillSets : skillsRoot ? [skillsRoot] : []).slice(0, MAX_PHASES).map((set, index) => {
    const title = set === skillsRoot ? "" : titleOf(set, `#${index + 1}`);
    return { title, ...levelRange(title), ...readSkills(set, mainIndex) };
  });

  const itemsRoot = doc.querySelector("Items");
  const byId = new Map(Array.from(itemsRoot?.querySelectorAll(":scope > Item") ?? []).map((item) => [attr(item, "id"), item.textContent ?? ""]));
  const itemSets = Array.from(itemsRoot?.querySelectorAll(":scope > ItemSet") ?? []);
  const items = (itemSets.length ? itemSets : itemsRoot ? [itemsRoot] : []).slice(0, MAX_PHASES).map((set, index) => {
    const title = set === itemsRoot ? "" : titleOf(set, `#${index + 1}`);
    return { title, ...levelRange(title), items: readItems(set, byId) };
  });

  return { trees, skills, items };
}

/** O identificador fixo das mensagens da build da party na sala de voz. */
export const BUILD_APP_ID = "5f0e2b7a-3c41-4d8e-9a6b-2e7c1d4f8a90";

/** O que vai à sala: a build de quem mandou (nula: tirou a build), ou o pedido para os outros mandarem a deles. */
export type PartyMessage = { t: "build"; build: BuildSummary | null } | { t: "hello" };

/** O servidor recusa acima de 16 mil caracteres: corta gemas e itens até caber. */
export const MAX_PAYLOAD = 15_000;

export function encodeParty(message: PartyMessage): string | null {
  const text = JSON.stringify(message);
  if (text.length <= MAX_PAYLOAD) return text;
  if (message.t !== "build" || !message.build) return null;
  const build = message.build;
  const smaller: BuildSummary = { ...build, skills: build.skills.slice(0, 4).map((skill) => ({ ...skill, gems: skill.gems.slice(0, 6) })), items: build.items.slice(0, 10) };
  const cut = JSON.stringify({ t: "build", build: smaller });
  return cut.length <= MAX_PAYLOAD ? cut : null;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const RARITIES: readonly BuildItem["rarity"][] = ["NORMAL", "MAGIC", "RARE", "UNIQUE", "RELIC"];

/** Confere o que chegou da sala antes de mostrar: só o formato esperado, com textos curtos. */
export function readParty(payload: string): PartyMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(payload);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;
  if (value.t === "hello") return { t: "hello" };
  if (value.t !== "build") return null;
  if (value.build === null) return { t: "build", build: null };
  const build = value.build;
  if (!isRecord(build) || build.v !== 1 || typeof build.cls !== "string" || typeof build.level !== "number") return null;
  const text = (input: unknown, max = 80) => (typeof input === "string" ? input.slice(0, max) : "");
  const skills = Array.isArray(build.skills) ? build.skills.filter(isRecord).slice(0, MAX_SKILLS) : [];
  const items = Array.isArray(build.items) ? build.items.filter(isRecord).slice(0, 20) : [];
  const stats = isRecord(build.stats)
    ? Object.fromEntries(Object.entries(build.stats).filter((entry): entry is [string, number] => (SHOWN_STATS as readonly string[]).includes(entry[0]) && typeof entry[1] === "number"))
    : {};
  return {
    t: "build",
    build: {
      v: 1,
      cls: text(build.cls),
      asc: typeof build.asc === "string" ? text(build.asc) : null,
      level: Math.max(1, Math.min(100, Math.round(build.level))),
      main: typeof build.main === "string" ? text(build.main) : null,
      skills: skills.map((skill) => ({
        label: text(skill.label),
        main: skill.main === true,
        gems: (Array.isArray(skill.gems) ? skill.gems.filter(isRecord).slice(0, MAX_GEMS) : []).map((gem) => ({
          name: text(gem.name),
          level: typeof gem.level === "number" ? gem.level : 1,
          quality: typeof gem.quality === "number" ? gem.quality : 0,
        })),
      })),
      items: items.map((item) => ({
        slot: text(item.slot, 40),
        name: text(item.name),
        base: text(item.base),
        rarity: RARITIES.includes(item.rarity as BuildItem["rarity"]) ? (item.rarity as BuildItem["rarity"]) : "NORMAL",
      })),
      stats,
      nodes: typeof build.nodes === "number" ? Math.round(build.nodes) : 0,
      ...(typeof build.tree === "string" && decodeTreeCode(build.tree) ? { tree: build.tree } : {}),
    },
  };
}
