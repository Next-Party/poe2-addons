/*
  Os dados do jogo que os addons usam, em public/data (rode com: npm run data):
  - items.json: o nome e a classe de cada item que pode aparecer no câmbio, pelo id que a API do câmbio usa;
  - zones.json: as áreas da campanha e dos interlúdios na ordem da rota (scripts/campaign-route.json), com o nível, a
    cidade, o waypoint, os chefes, as ligações e, da rota, o que é opcional, as recompensas, os chefes e uma dica.
  - crafting.json: as bases de equipamento e os mods que podem nascer nelas (prefixo, sufixo e os da Desecration), para o
    simulador de craft;
  - waystones.json: os mods de waystone (a primeira linha de cada um, a do perigo) com o trecho mais curto que só ela
    tem, para o regex da busca.

  A fonte é o RePoE (github.com/repoe-fork/repoe-fork), projeto da comunidade que publica os dados do PoE2 em JSON.
  Nada aqui lê arquivo do jogo: só baixa esses JSON públicos. Os nomes em português e espanhol vêm de
  scripts/game-names.json, gerado à parte por scripts/poe2-names.ts. Os nomes e dados são da Grinding Gear Games.
*/
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { shortestUnique, withHash } from "./lib/short-terms.ts";

const SOURCE = "https://repoe-fork.github.io/poe2";
const out = join(resolve(import.meta.dirname, ".."), "public", "data");

/** As classes que entram no câmbio do jogo (moedas, omens, núcleos, gemas sem lapidar, fragmentos e chaves). */
const EXCHANGE_CLASSES = new Set([
  "StackableCurrency",
  "Omen",
  "SoulCore",
  "Support Skill Gem",
  "UncutSkillGemStackable",
  "UncutSupportGemStackable",
  "UncutReservationGemStackable",
  "MapFragment",
  "PinnacleKeyStackable",
  "VaultKey",
  "Breachstone",
  "Expedition2Logbooks",
  "AtlasCurrency",
  "IncubatorStackable",
  "DelveStackableSocketableCurrency",
]);

interface BaseItem {
  name: string;
  item_class: string;
  release_state: string;
  domain: string;
  drop_level: number;
  tags: string[];
}

interface Mod {
  domain: string;
  generation_type: string;
  groups: string[];
  is_essence_only: boolean;
  required_level: number;
  spawn_weights: { tag: string; weight: number }[];
  text: string;
  type: string;
}

interface WorldArea {
  id: string;
  act: number;
  name: string;
  area_level: number;
  is_town: boolean;
  has_waypoint: boolean;
  bosses?: unknown[];
  connections?: string[];
}

async function get<T>(file: string): Promise<T> {
  const response = await fetch(`${SOURCE}/${file}`);
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return (await response.json()) as T;
}

/** A versão do jogo dos dados, do título da página do RePoE ("RePoE - PoE2 version 0.5.5.10"). */
async function version(): Promise<string> {
  const html = await (await fetch(`${SOURCE}/`)).text();
  return /version ([\d.]+)/.exec(html)?.[1] ?? "?";
}

const gameVersion = await version();
const source = { from: "RePoE (github.com/repoe-fork/repoe-fork)", gameVersion };

const bases = await get<Record<string, BaseItem>>("base_items.min.json");
const items: Record<string, [string, string]> = {};
for (const [id, item] of Object.entries(bases)) {
  if (item.release_state === "released" && EXCHANGE_CLASSES.has(item.item_class) && item.name && !item.name.startsWith("[DNT")) items[id] = [item.name, item.item_class];
}

const areas = await get<Record<string, WorldArea>>("world_areas.min.json");
// As áreas da campanha têm o id G<ato>_… e as dos interlúdios P<n>_…; as que dizem [DNT] não estão no jogo.
const playable = (area: WorldArea) => !/WorldMap$/.test(area.id) && !area.name.includes("[DNT") && area.area_level > 0;
const campaign = Object.values(areas).filter((area) => /^G\d+_/.test(area.id) && playable(area));

/**
 * A rota escrita à mão (scripts/campaign-route.json): a ordem que se faz a campanha, o que é opcional, as recompensas
 * permanentes, os chefes e uma dica. Os dados do jogo dão só o nível, que não é a ordem da rota.
 */
interface RouteEntry {
  id: string;
  optional?: boolean;
  rewards?: unknown[];
  bosses?: string[];
  tip?: Record<string, string>;
}
interface RouteFile {
  acts: { act: number; route: RouteEntry[] }[];
  interludes: { interlude: number; route: RouteEntry[] }[];
}
const route = JSON.parse(readFileSync(join(import.meta.dirname, "campaign-route.json"), "utf8")) as RouteFile;

/**
 * Sem rota para uma área (área nova num patch): a ordem por nível, com a cidade logo depois da primeira área do ato que
 * leva a ela, ou na frente se ela liga ao ato anterior. Avisa no console para a rota ser completada.
 */
function placeTown(zones: WorldArea[]): WorldArea[] {
  const town = zones.find((area) => area.is_town);
  if (!town) return zones;
  const rest = zones.filter((area) => area !== town);
  const links = new Set(town.connections ?? []);
  if ([...links].some((id) => areas[id] && areas[id].act < town.act)) return [town, ...rest];
  const after = rest.findIndex((area) => links.has(area.id) || (area.connections ?? []).includes(town.id));
  return after < 0 ? zones : [...rest.slice(0, after + 1), town, ...rest.slice(after + 1)];
}

const byLevel = (list: WorldArea[]) =>
  placeTown(
    [...list]
      .sort((a, b) => a.area_level - b.area_level || Number(b.has_waypoint) - Number(a.has_waypoint) || a.id.localeCompare(b.id))
      // A mesma área aparece em mais de uma versão (antes e depois de uma missão): fica a primeira, com waypoint.
      .filter((area, index, all) => all.findIndex((other) => other.name === area.name) === index),
  );

/** As áreas na ordem da rota; as que a rota não cita vão no fim, pela ordem de nível. */
function ordered(list: WorldArea[], entries: RouteEntry[], label: string): { area: WorldArea; entry?: RouteEntry }[] {
  const byId = new Map(list.map((area) => [area.id, area]));
  const inRoute = entries.filter((entry) => byId.has(entry.id)).map((entry) => ({ area: byId.get(entry.id)!, entry }));
  for (const entry of entries) if (!byId.has(entry.id)) console.warn(`${label}: ${entry.id} está na rota mas saiu dos dados do jogo.`);
  const names = new Set(inRoute.map(({ area }) => area.name));
  const rest = byLevel(list.filter((area) => !entries.some((entry) => entry.id === area.id) && !names.has(area.name)));
  for (const area of rest) console.warn(`${label}: ${area.id} (${area.name}) não está na rota; entrou pela ordem de nível.`);
  return [...inRoute, ...rest.map((area) => ({ area }))];
}

/**
 * Os nomes oficiais em português e espanhol (scripts/game-names.json, tirado do cliente do jogo por
 * scripts/poe2-names.ts). O RePoE só tem inglês. Área ou chefe sem tradução fica com o nome em inglês.
 */
type Translated = Record<string, { "pt-BR": string; es: string }>;
const gameNames = JSON.parse(readFileSync(join(import.meta.dirname, "game-names.json"), "utf8")) as { areas: Translated; bosses: Translated };
const LOCALES = ["pt-BR", "es"] as const;
function translations(area: WorldArea, bosses: string[] | undefined) {
  const result: Partial<Record<(typeof LOCALES)[number], { name?: string; bossNames?: string[] }>> = {};
  for (const locale of LOCALES) {
    const name = gameNames.areas[area.id]?.[locale];
    const bossNames = bosses?.map((boss) => gameNames.bosses[boss]?.[locale] ?? boss);
    const entry = {
      ...(name && name !== area.name.trim() ? { name } : {}),
      ...(bossNames && bossNames.some((boss, i) => boss !== bosses![i]) ? { bossNames } : {}),
    };
    if (Object.keys(entry).length) result[locale] = entry;
  }
  return Object.keys(result).length ? { i18n: result } : {};
}
const untranslated = Object.values(areas).filter((area) => /^[GP]\d+_/.test(area.id) && playable(area) && !gameNames.areas[area.id]);
if (untranslated.length) console.warn(`Áreas sem nome traduzido (rode npm run names): ${untranslated.map((area) => area.id).join(", ")}`);

const zone = ({ area, entry }: { area: WorldArea; entry?: RouteEntry }) => ({
  id: area.id,
  name: area.name.trim(),
  level: area.area_level,
  town: area.is_town,
  waypoint: area.has_waypoint,
  bosses: area.bosses?.length ?? 0,
  connections: [...new Set((area.connections ?? []).filter((id) => /^[GP]\d+_/.test(id) && id !== area.id))],
  ...(entry?.optional ? { optional: true } : {}),
  ...(entry?.rewards?.length ? { rewards: entry.rewards } : {}),
  ...(entry?.bosses?.length ? { bossNames: entry.bosses } : {}),
  ...(entry?.tip ? { tip: entry.tip } : {}),
  ...translations(area, entry?.bosses),
});

const storyActs = [...new Set(campaign.map((area) => area.act))].sort((a, b) => a - b);
const acts: { act: number; interlude?: number; zones: ReturnType<typeof zone>[] }[] = storyActs.map((act) => ({
  act,
  zones: ordered(
    campaign.filter((area) => area.act === act),
    route.acts.find((item) => item.act === act)?.route ?? [],
    `Ato ${act}`,
  ).map(zone),
}));
// Os interlúdios vêm depois do último ato (no jogo, depois do 4), numerados em seguida.
const lastAct = storyActs[storyActs.length - 1] ?? 0;
const interludeNumbers = [...new Set(Object.values(areas).filter((area) => /^P\d+_/.test(area.id) && playable(area)).map((area) => Number(/^P(\d+)_/.exec(area.id)![1])))].sort((a, b) => a - b);
for (const interlude of interludeNumbers) {
  const list = Object.values(areas).filter((area) => area.id.startsWith(`P${interlude}_`) && playable(area));
  acts.push({
    act: lastAct + interlude,
    interlude,
    zones: ordered(list, route.interludes.find((item) => item.interlude === interlude)?.route ?? [], `Interlúdio ${interlude}`).map(zone),
  });
}
const zoneCount = acts.reduce((total, act) => total + act.zones.length, 0);

/** As classes de equipamento que o simulador de craft oferece. */
const CRAFT_CLASSES = [
  "Body Armour", "Helmet", "Gloves", "Boots", "Shield", "Buckler", "Focus", "Quiver", "Amulet", "Ring", "Belt",
  "One Hand Sword", "Two Hand Sword", "One Hand Axe", "Two Hand Axe", "One Hand Mace", "Two Hand Mace", "Spear", "Claw",
  "Dagger", "Warstaff", "Flail", "Wand", "Staff", "Bow", "Crossbow", "Sceptre", "Talisman",
];

const tags: string[] = [];
const tagIndex = (tag: string) => {
  const found = tags.indexOf(tag);
  if (found >= 0) return found;
  tags.push(tag);
  return tags.length - 1;
};

/** Por classe: [nome, nível em que cai, índices das tags]. A base repetida (mesmo nome) fica uma vez. */
const classes = CRAFT_CLASSES.map((itemClass) => {
  const seen = new Set<string>();
  const list = Object.values(bases)
    .filter((item) => item.item_class === itemClass && item.release_state === "released" && item.domain === "item" && item.name && !item.name.startsWith("[DNT"))
    .sort((a, b) => a.drop_level - b.drop_level || a.name.localeCompare(b.name))
    .filter((item) => !seen.has(item.name) && seen.add(item.name))
    .map((item) => [item.name, item.drop_level, item.tags.map(tagIndex)] as const);
  return { id: itemClass, bases: list };
}).filter((entry) => entry.bases.length > 0);
const usedTags = new Set(tags);

const allMods = await get<Record<string, Mod>>("mods.min.json");
/** Os mods que nascem no equipamento por moeda: prefixo e sufixo do domínio "item", e os da Desecration. */
const craftMods = Object.entries(allMods).filter(
  ([, mod]) =>
    (mod.domain === "item" || mod.domain === "desecrated") &&
    (mod.generation_type === "prefix" || mod.generation_type === "suffix") &&
    !mod.is_essence_only &&
    mod.text &&
    mod.spawn_weights.some((entry) => entry.weight > 0 && entry.tag !== "default" && usedTags.has(entry.tag)),
);
/** O texto do RePoE marca termos do jogo como [Chave|Texto] ou [Texto]: fica só o texto. */
const plainText = (text: string) => text.replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2").replace(/\[([^\]]+)\]/g, "$1");

/** O tier de cada mod: 1 é o de nível mais alto entre os do mesmo tipo e lado. */
const tierOf = new Map<string, number>();
const byType = new Map<string, [string, Mod][]>();
for (const entry of craftMods) {
  const key = `${entry[1].domain}/${entry[1].generation_type}/${entry[1].type}`;
  byType.set(key, [...(byType.get(key) ?? []), entry]);
}
for (const list of byType.values()) {
  list.sort((a, b) => b[1].required_level - a[1].required_level).forEach(([id], index) => tierOf.set(id, index + 1));
}
const mods = craftMods.map(([id, mod]) => ({
  id,
  p: mod.generation_type === "prefix" ? 1 : 0,
  d: mod.domain === "desecrated" ? 1 : 0,
  l: mod.required_level,
  g: mod.groups[0] ?? mod.type,
  y: mod.type,
  t: tierOf.get(id) ?? 1,
  x: plainText(mod.text),
  // Na ordem do RePoE: vale o peso da primeira tag que a base tem.
  w: mod.spawn_weights.filter((entry) => usedTags.has(entry.tag) || entry.tag === "default").map((entry) => [tagIndex(entry.tag), entry.weight]),
}));

mkdirSync(out, { recursive: true });
writeFileSync(join(out, "crafting.json"), JSON.stringify({ source, tags, classes, mods }));
writeFileSync(join(out, "items.json"), JSON.stringify({ source, items }));
writeFileSync(join(out, "zones.json"), JSON.stringify({ source, acts }));
/** As linhas fixas do waystone no jogo, que o trecho de um mod não pode repetir. */
const WAYSTONE_LINES = [
  "Item Class: Waystones",
  "Rarity: Rare",
  "Rarity: Magic",
  "Rarity: Normal",
  "Waystone (Tier #)",
  "Waystone Tier: #",
  "Revives Available: #",
  "Item Rarity: +#%",
  "Pack Size: +#%",
  "Monster Rarity: +#%",
  "Monster Effectiveness: +#%",
  "Waystone Drop Chance: +#%",
  "Item Level: #",
  "Corrupted",
  "Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.",
];
const waystoneMods = Object.values(allMods).filter(
  (mod) =>
    mod.domain === "area" &&
    (mod.generation_type === "prefix" || mod.generation_type === "suffix") &&
    // A maioria nasce pela tag map_key_*; alguns (Armoured, Evasive, as maldições) só pela default.
    mod.spawn_weights.some((entry) => entry.weight > 0 && (entry.tag.startsWith("map_key") || entry.tag === "default")),
);
/**
 * Os mods de um tipo de item com o trecho mais curto que só cada um tem, contra os outros mods do mesmo tipo e as linhas
 * fixas do item (que o trecho não pode repetir). Um mod por primeira linha.
 */
function shortList(list: readonly Mod[], fixed: readonly string[]) {
  const withText = list.filter((mod) => mod.text);
  const lines = withText.map((mod) => plainText(mod.text).split("\n").map(withHash));
  const corpus = [...new Set([...lines.flat(), ...fixed.map(withHash)])];
  return [...new Map(lines.map((modLines, index) => [modLines[0]!, withText[index]!])).entries()]
    .map(([text, mod]) => ({ id: mod.type, text, prefix: mod.generation_type === "prefix", short: shortestUnique(text, corpus) }))
    .filter((entry): entry is typeof entry & { short: string } => entry.short !== null)
    .sort((a, b) => a.text.localeCompare(b.text));
}
const affix = (mod: Mod) => mod.generation_type === "prefix" || mod.generation_type === "suffix";

const waystones = shortList(waystoneMods, WAYSTONE_LINES);
writeFileSync(join(out, "waystones.json"), JSON.stringify({ source, mods: waystones }));

// Os tablets do Atlas (Precursor Tablets) e as relíquias do Trial of the Sekhemas: os mods que podem nascer neles.
const TABLET_LINES = ["Item Class: Tablet", "Rarity: Rare", "Rarity: Magic", "Rarity: Normal", "Uses Remaining: #", "Item Level: #", "Corrupted"];
const tablets = shortList(
  Object.values(allMods).filter((mod) => mod.domain === "tablet" && affix(mod)),
  TABLET_LINES,
);
writeFileSync(join(out, "tablets.json"), JSON.stringify({ source, mods: tablets }));
const RELIC_LINES = ["Item Class: Relics", "Rarity: Unique", "Rarity: Magic", "Rarity: Normal", "Item Level: #", "Corrupted"];
const relics = shortList(
  Object.values(allMods).filter((mod) => mod.domain === "sanctum_relic" && affix(mod)),
  RELIC_LINES,
);
writeFileSync(join(out, "relics.json"), JSON.stringify({ source, mods: relics }));

// O Instill vem do cliente do jogo (npm run names grava scripts/game-instill.json); sem ele, o addon avisa.
const instillFile = join(import.meta.dirname, "game-instill.json");
if (existsSync(instillFile)) {
  const instill = JSON.parse(readFileSync(instillFile, "utf8")) as { extracted: string; recipes: unknown[] };
  writeFileSync(join(out, "instill.json"), JSON.stringify({ source: { from: "cliente do jogo", gameVersion, extracted: instill.extracted }, recipes: instill.recipes }));
} else {
  console.warn("Sem scripts/game-instill.json: rode npm run names para o addon do Instill ter as receitas.");
}

console.log(`PoE2 ${gameVersion}: ${Object.keys(items).length} itens, ${zoneCount} áreas em ${storyActs.length} atos e ${interludeNumbers.length} interlúdios, ${mods.length} mods de craft em ${classes.length} classes, ${waystones.length} mods de waystone, ${tablets.length} de tablet e ${relics.length} de relíquia.`);
