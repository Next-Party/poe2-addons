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
