import { type Attribute, allocationOrder, readPobTree, resolveClass, type TreeFile } from "./tree-data";

/**
 * O arquivo `*.build` do planejador de build do PoE2, no formato que a GGG documenta
 * (pathofexile.com/developer/docs/game#buildplanner, versão 1, experimental): o jogo carrega sozinho o que estiver em
 * `Documents/My Games/Path of Exile 2/BuildPlanner`, ou o que a pessoa sobe em pathofexile2.com/my-account/builds.
 *
 * Daqui sai o arquivo a partir do XML do Path of Building: as passivas pelo nome interno (na ordem em que se pega, a
 * partir do início da classe), o conjunto de arma de cada uma, a escolha de atributo e as notas do autor como texto;
 * as gemas do conjunto ativo com os suportes; e uma dica por espaço do equipamento (o único pelo nome, os outros pela
 * base).
 */

export interface PlannerPassive {
  id: string;
  weapon_set?: number;
  additional_text?: string;
}

export interface PlannerSupport {
  id: string;
}

export interface PlannerSkill {
  id: string;
  support_skills?: (string | PlannerSupport)[];
}

export interface PlannerSlot {
  inventory_id: string;
  unique_name?: string;
  additional_text?: string;
}

export interface PlannerBuild {
  name: string;
  author?: string;
  link?: string;
  description?: string;
  ascendancy?: string;
  passives?: (string | PlannerPassive)[];
  skills?: (string | PlannerSkill)[];
  inventory_slots?: PlannerSlot[];
}

/** Os textos que vão dentro do arquivo, no idioma de quem exporta. */
export interface PlannerLabels {
  description: string;
  attribute: Record<Attribute, string>;
}

/** O espaço do PoB → o id do inventário do jogo. As armas de troca e os frascos ficam de fora. */
const SLOTS: Record<string, string> = {
  "Weapon 1": "Weapon1",
  "Weapon 2": "Offhand1",
  Helmet: "Helm1",
  "Body Armour": "BodyArmour1",
  Gloves: "Gloves1",
  Boots: "Boots1",
  Amulet: "Amulet1",
  "Ring 1": "Ring1",
  "Ring 2": "Ring2",
  Belt: "Belt1",
};

/** A cor de cada atributo no texto do jogo. */
const ATTRIBUTE_COLOUR: Record<Attribute, string> = { str: "red", dex: "green", int: "blue" };

/** Tira as chaves e o sinal de menor do texto, que no jogo marcam formatação. */
const plain = (text: string) => text.replace(/[{}<>]/g, "").trim();

const isGemId = (id: string) => /^Metadata\/Items\/Gems?\//.test(id);
const isSupport = (id: string) => /\/SupportGem/i.test(id);

function plannerSkills(doc: Document): PlannerSkill[] {
  const root = doc.querySelector("Skills");
  const activeSet = root?.getAttribute("activeSkillSet");
  const set = (activeSet && root?.querySelector(`SkillSet[id="${activeSet}"]`)) || root?.querySelector("SkillSet") || root;
  const skills: PlannerSkill[] = [];
  const seen = new Set<string>();
  for (const group of Array.from(set?.querySelectorAll(":scope > Skill") ?? [])) {
    if (group.getAttribute("enabled") === "false") continue;
    const ids = Array.from(group.querySelectorAll("Gem"))
      .filter((gem) => gem.getAttribute("enabled") !== "false")
      .map((gem) => gem.getAttribute("gemId") ?? "")
      .filter(isGemId);
    const actives = ids.filter((id) => !isSupport(id));
    const supports = [...new Set(ids.filter(isSupport))];
    actives.forEach((id, index) => {
      if (seen.has(id)) return;
      seen.add(id);
      // Os suportes do grupo vão com a primeira gema ativa dele.
      skills.push(index === 0 && supports.length > 0 ? { id, support_skills: supports } : { id });
    });
  }
  return skills;
}

function plannerSlots(doc: Document): PlannerSlot[] {
  const root = doc.querySelector("Items");
  const byId = new Map(Array.from(root?.querySelectorAll(":scope > Item") ?? []).map((item) => [item.getAttribute("id") ?? "", item.textContent ?? ""]));
  const activeSet = root?.getAttribute("activeItemSet");
  const set = (activeSet && root?.querySelector(`ItemSet[id="${activeSet}"]`)) || root?.querySelector("ItemSet") || root;
  const slots: PlannerSlot[] = [];
  for (const slot of Array.from(set?.querySelectorAll(":scope > Slot") ?? [])) {
    const inventory = SLOTS[slot.getAttribute("name") ?? ""];
    const text = byId.get(slot.getAttribute("itemId") ?? "");
    if (!inventory || !text) continue;
    const lines = text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const rarityAt = lines.findIndex((line) => line.startsWith("Rarity:"));
    if (rarityAt < 0) continue;
    const rarity = lines[rarityAt]!.slice("Rarity:".length).trim().toUpperCase();
    const name = plain(lines[rarityAt + 1] ?? "");
    const twoNames = rarity === "RARE" || rarity === "UNIQUE" || rarity === "RELIC";
    const base = plain(twoNames ? (lines[rarityAt + 2] ?? "") : name);
    if (rarity === "UNIQUE" || rarity === "RELIC") slots.push({ inventory_id: inventory, unique_name: name, additional_text: `<unique>{${name}}` });
    else if (base) slots.push({ inventory_id: inventory, additional_text: `<silver>{${base}}` });
  }
  return slots;
}

/** O arquivo do planejador a partir do XML do PoB; nulo sem árvore ou com classe que a árvore não tem. */
export function toPlannerBuild(xml: string, file: TreeFile, labels: PlannerLabels, parser: DOMParser = new DOMParser()): PlannerBuild | null {
  const tree = readPobTree(xml, parser);
  if (!tree) return null;
  const ids = resolveClass(tree, file);
  if (!ids) return null;
  const doc = parser.parseFromString(xml, "application/xml");
  const level = doc.querySelector("Build")?.getAttribute("level");

  const passives: (string | PlannerPassive)[] = [];
  for (const hash of allocationOrder(tree.nodes, file, ids.cls, ids.asc)) {
    const node = file.nodes[hash];
    if (!node?.[2]) continue;
    const texts: string[] = [];
    const attribute = tree.attributes[hash];
    if (attribute) texts.push(`<${ATTRIBUTE_COLOUR[attribute]}>{${labels.attribute[attribute]}}`);
    const note = tree.notes[hash];
    if (note) texts.push(`<grey>{${plain(note)}}`);
    const weaponSet = tree.weaponSets[hash];
    if (!texts.length && !weaponSet) {
      passives.push(node[2]);
      continue;
    }
    const passive: PlannerPassive = { id: node[2] };
    if (weaponSet) passive.weapon_set = weaponSet;
    if (texts.length) passive.additional_text = texts.join("\n");
    passives.push(passive);
  }

  const cls = file.classes[ids.cls]!;
  const asc = cls.asc[ids.asc - 1];
  const name = plain(tree.title) || `${asc?.name ?? cls.name}${level ? ` ${level}` : ""}`;
  const build: PlannerBuild = { name: name.slice(0, 60), description: labels.description, passives };
  if (asc) build.ascendancy = asc.id;
  const skills = plannerSkills(doc);
  if (skills.length) build.skills = skills;
  const slots = plannerSlots(doc);
  if (slots.length) build.inventory_slots = slots;
  return build;
}

/** O nome do arquivo: o nome da build sem o que o Windows recusa. */
export const plannerFileName = (build: PlannerBuild) => `${build.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "build"}.build`;

/** A pasta do planejador no Windows, para a pessoa saber onde pôr o arquivo. */
export const PLANNER_FOLDER = "Documents\\My Games\\Path of Exile 2\\BuildPlanner";
export const PLANNER_SITE = "https://pathofexile2.com/my-account/builds";
