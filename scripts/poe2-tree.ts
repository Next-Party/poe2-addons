/*
  A árvore de passivas do PoE2, em public/data/tree.json (rode com: npm run tree).

  A fonte é o export oficial da Grinding Gear Games (github.com/grindinggear/poe2-skilltree-export), o único dado do
  jogo que a GGG publica fora da API (pathofexile.com/developer/docs/data). Daqui sai um arquivo pequeno com o que os
  addons usam: a posição, o nome interno e o nome de cada nó, as ligações, as classes com as ascensões e os nós de
  atributo. O nome interno (ex.: "strength89") é o que o planejador de build do jogo pede; o número (hash) é o que o
  Path of Building e o link da árvore oficial usam.
*/
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { NODE_KIND, type TreeFile } from "../addons/poe2-build/src/tree-data.ts";

const REPO = "grindinggear/poe2-skilltree-export";
const out = join(resolve(import.meta.dirname, ".."), "public", "data");

interface ExportNode {
  id?: string;
  skill?: number;
  name?: string;
  ascendancyId?: string;
  isAscendancyStart?: boolean;
  isNotable?: boolean;
  isKeystone?: boolean;
  isJewelSocket?: boolean;
  isGenericAttribute?: boolean;
  isMastery?: boolean;
  classStartIndex?: number[];
  x?: number;
  y?: number;
}

interface ExportFile {
  classes: { name: string; ascendancies: { id: string; name: string | null }[] }[];
  nodes: Record<string, ExportNode>;
  edges: { from: number | string; to: number | string }[];
  skillOverrides: Record<string, { id: string }>;
  min_x: number;
  min_y: number;
  max_x: number;
  max_y: number;
}

const headers = { "User-Agent": "NextParty-poe2-addons (contact: social@nextpartyapp.com)", Accept: "application/vnd.github+json" };
const commit = ((await (await fetch(`https://api.github.com/repos/${REPO}/commits/HEAD`, { headers })).json()) as { sha: string }).sha;
const response = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/data.json`, { headers });
if (!response.ok) throw new Error(`data.json: ${response.status}`);
const data = (await response.json()) as ExportFile;

const kind = (node: ExportNode): number => {
  if (node.classStartIndex) return NODE_KIND.classStart;
  if (node.isAscendancyStart) return NODE_KIND.ascendancyStart;
  if (node.isKeystone) return NODE_KIND.keystone;
  if (node.isJewelSocket) return NODE_KIND.jewel;
  if (node.isMastery) return NODE_KIND.mastery;
  if (node.isNotable) return NODE_KIND.notable;
  if (node.isGenericAttribute) return NODE_KIND.attribute;
  return NODE_KIND.small;
};

const classes = data.classes.map((item) => ({ name: item.name, asc: item.ascendancies.map((asc) => ({ id: asc.id, name: asc.name ?? asc.id })) }));

const nodes: TreeFile["nodes"] = {};
const starts: Record<number, number> = {};
for (const [hash, node] of Object.entries(data.nodes)) {
  if (hash === "root" || node.x === undefined || node.y === undefined || !node.skill) continue;
  const entry: TreeFile["nodes"][string] = [Math.round(node.x), Math.round(node.y), node.id ?? "", node.name ?? "", kind(node)];
  if (node.ascendancyId) entry.push(node.ascendancyId);
  nodes[hash] = entry;
  for (const index of node.classStartIndex ?? []) starts[index] = node.skill;
}

const edges: number[] = [];
for (const edge of data.edges) {
  if (edge.from === "root" || edge.to === "root") continue;
  if (!nodes[String(edge.from)] || !nodes[String(edge.to)]) continue;
  edges.push(Number(edge.from), Number(edge.to));
}

const overrideHash = (prefix: string) => Number(Object.entries(data.skillOverrides).find(([, value]) => value.id.startsWith(prefix))?.[0] ?? 0);
const attributes = { str: overrideHash("generic_attribute_strength"), dex: overrideHash("generic_attribute_dexterity"), int: overrideHash("generic_attribute_intelligence") };
if (!attributes.str || !attributes.dex || !attributes.int) throw new Error("os nós de atributo sumiram do export");

const file: TreeFile = {
  source: { from: `https://github.com/${REPO}`, commit },
  bounds: [data.min_x, data.min_y, data.max_x, data.max_y].map(Math.round) as TreeFile["bounds"],
  classes,
  starts,
  attributes,
  nodes,
  edges,
};

mkdirSync(out, { recursive: true });
writeFileSync(join(out, "tree.json"), JSON.stringify(file));
console.log(`Árvore do PoE2 (${commit.slice(0, 7)}): ${Object.keys(nodes).length} nós, ${edges.length / 2} ligações, ${classes.length} classes.`);
