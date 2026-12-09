/*
  Os dados do jogo que os addons usam, em public/data (rode com: npm run data):
  - items.json: o nome e a classe de cada item que pode aparecer no câmbio, pelo id que a API do câmbio usa;
  - zones.json: as áreas da campanha por ato, com o nível, a cidade, o waypoint, os chefes e as ligações.

  A fonte é o RePoE (github.com/repoe-fork/repoe-fork), projeto da comunidade que publica os dados do PoE2 em JSON.
  Nada aqui lê arquivo do jogo: só baixa esses JSON públicos. Os nomes e dados são da Grinding Gear Games.
*/
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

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
// As áreas da campanha têm o id G<ato>_…; as que dizem [DNT] não estão no jogo.
const campaign = Object.values(areas).filter((area) => /^G\d+_/.test(area.id) && !/WorldMap$/.test(area.id) && !area.name.includes("[DNT") && area.area_level > 0);
/**
 * A cidade tem nível alto nos dados, mas a pessoa chega a ela cedo: entra logo depois da primeira área do ato que leva a
 * ela, ou na frente se ela liga ao ato anterior (no ato 4, chega-se a Kingsmarch vindo do 3).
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

const acts = [...new Set(campaign.map((area) => area.act))]
  .sort((a, b) => a - b)
  .map((act) => ({
    act,
    zones: placeTown(
      campaign
        .filter((area) => area.act === act)
        .sort((a, b) => a.area_level - b.area_level || Number(b.has_waypoint) - Number(a.has_waypoint) || a.id.localeCompare(b.id))
        // A mesma área aparece em mais de uma versão (antes e depois de uma missão): fica a primeira, com waypoint.
        .filter((area, index, list) => list.findIndex((other) => other.name === area.name) === index),
    ).map((area) => ({
      id: area.id,
      name: area.name,
      level: area.area_level,
      town: area.is_town,
      waypoint: area.has_waypoint,
      bosses: area.bosses?.length ?? 0,
      connections: [...new Set((area.connections ?? []).filter((id) => /^G\d+_/.test(id) && id !== area.id))],
    })),
  }));

mkdirSync(out, { recursive: true });
writeFileSync(join(out, "items.json"), JSON.stringify({ source, items }));
writeFileSync(join(out, "zones.json"), JSON.stringify({ source, acts }));
console.log(`PoE2 ${gameVersion}: ${Object.keys(items).length} itens, ${campaign.length} áreas em ${acts.length} atos.`);
