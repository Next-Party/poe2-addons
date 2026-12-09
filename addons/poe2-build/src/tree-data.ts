/**
 * A árvore de passivas do PoE2: o arquivo `data/tree.json` (npm run tree, do export oficial da GGG), a árvore de uma
 * build do Path of Building e o link da árvore oficial no formato que a GGG documenta (versão 7, desde o 0.5.0):
 *
 *   uint32 versão (7) · uint8 classe · uint8 ascensão · uint16 n · n × (uint16 nó · uint16 flags
 *   · uint8 conjunto de arma se flags & 1 · uint16 nó que substitui se flags & 2)
 *
 * em base64url, tudo big-endian. Sem React nem DOM aqui: o script que gera o arquivo também importa este.
 */

export const NODE_KIND = {
  small: 0,
  notable: 1,
  keystone: 2,
  jewel: 3,
  attribute: 4,
  mastery: 5,
  classStart: 6,
  ascendancyStart: 7,
} as const;

export interface TreeClass {
  name: string;
  /** As ascensões, na ordem do jogo; o número da ascensão no link é a posição + 1. */
  asc: { id: string; name: string }[];
}

/** [x, y, nome interno, nome, tipo (NODE_KIND), id da ascensão?] */
export type TreeNode = [number, number, string, string, number] | [number, number, string, string, number, string];

export interface TreeFile {
  source: { from: string; commit: string };
  bounds: [number, number, number, number];
  classes: TreeClass[];
  /** O nó de início de cada classe, pelo número da classe. */
  starts: Record<number, number>;
  /** O nó que substitui um atributo pelo escolhido (Força, Destreza, Inteligência). */
  attributes: { str: number; dex: number; int: number };
  nodes: Record<string, TreeNode>;
  /** Ligações em pares: [de, para, de, para, …]. */
  edges: number[];
}

export type Attribute = "str" | "dex" | "int";

/** A árvore ativa de uma build do PoB. */
export interface PobTree {
  title: string;
  className: string;
  ascendancyName: string | null;
  /** O id interno da ascensão, quando o PoB grava (ex.: "Ranger1"). */
  ascendancyId: string | null;
  classInternalId: number | null;
  nodes: number[];
  /** Os nós que só valem num conjunto de arma (1 ou 2). */
  weaponSets: Record<number, number>;
  /** Os nós de atributo com a escolha da pessoa. */
  attributes: Record<number, Attribute>;
  /** As notas do autor por nó (Shift + botão direito no PoB). */
  notes: Record<number, string>;
}

export interface TreeEntry {
  hash: number;
  weaponSet?: number;
  override?: number;
}

/** A árvore de um link oficial. */
export interface DecodedTree {
  cls: number;
  asc: number;
  entries: TreeEntry[];
}

export const TREE_URL = "https://pathofexile2.com/game/passive-skill-tree/";
export const treeUrl = (code: string) => TREE_URL + code;

const list = (value: string | null | undefined) =>
  (value ?? "")
    .split(",")
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isInteger(item) && item > 0);

/** A árvore ativa do XML do PoB (PoB do PoE2); nula sem árvore. */
export function readPobTree(xml: string, parser: DOMParser = new DOMParser()): PobTree | null {
  const doc = parser.parseFromString(xml, "application/xml");
  const build = doc.querySelector("Build");
  const tree = doc.querySelector("Tree");
  if (!build || !tree) return null;
  const specs = Array.from(tree.querySelectorAll(":scope > Spec"));
  const active = Number(tree.getAttribute("activeSpec") ?? "1");
  const spec = specs[(Number.isFinite(active) ? active : 1) - 1] ?? specs[0];
  if (!spec) return null;

  const weaponSets: Record<number, number> = {};
  for (const set of [1, 2]) for (const hash of list(spec.querySelector(`:scope > WeaponSet${set}`)?.getAttribute("nodes"))) weaponSets[hash] = set;

  const attributes: Record<number, Attribute> = {};
  const override = spec.querySelector(":scope > Overrides > AttributeOverride");
  for (const [key, attribute] of [
    ["strNodes", "str"],
    ["dexNodes", "dex"],
    ["intNodes", "int"],
  ] as const) {
    for (const hash of list(override?.getAttribute(key))) attributes[hash] = attribute;
  }

  const notes: Record<number, string> = {};
  for (const note of Array.from(spec.querySelectorAll(":scope > Notes > Note"))) {
    const hash = Number(note.getAttribute("nodeId"));
    const text = (note.textContent ?? "").trim();
    if (Number.isInteger(hash) && text) notes[hash] = text.slice(0, 300);
  }

  const ascendancyName = build.getAttribute("ascendClassName");
  const internal = spec.getAttribute("classInternalId");
  return {
    title: spec.getAttribute("title") ?? "",
    className: build.getAttribute("className") ?? "",
    ascendancyName: ascendancyName && ascendancyName !== "None" ? ascendancyName : null,
    ascendancyId: spec.getAttribute("ascendancyInternalId") || null,
    classInternalId: internal !== null && internal !== "" && Number.isInteger(Number(internal)) ? Number(internal) : null,
    nodes: list(spec.getAttribute("nodes")),
    weaponSets,
    attributes,
    notes,
  };
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** O número da classe e da ascensão (0 sem) no arquivo da árvore; nulo se a classe não existe. */
export function resolveClass(tree: Pick<PobTree, "className" | "classInternalId" | "ascendancyName" | "ascendancyId">, file: TreeFile): { cls: number; asc: number } | null {
  let cls = file.classes.findIndex((item) => same(item.name, tree.className));
  if (cls < 0 && tree.classInternalId !== null && file.classes[tree.classInternalId]) cls = tree.classInternalId;
  if (cls < 0) return null;
  const options = file.classes[cls]!.asc;
  const asc = options.findIndex((item) => (tree.ascendancyId && same(item.id, tree.ascendancyId)) || (tree.ascendancyName && same(item.name, tree.ascendancyName)));
  return { cls, asc: asc + 1 };
}

/** Os nós que o link leva: sem os de início (o jogo põe sozinho) e sem os que não existem nesta versão da árvore. */
function linkNodes(tree: PobTree, file: TreeFile): TreeEntry[] {
  return [...new Set(tree.nodes)]
    .filter((hash) => {
      const node = file.nodes[hash];
      return node && hash < 65_536 && node[4] !== NODE_KIND.classStart && node[4] !== NODE_KIND.ascendancyStart;
    })
    .sort((a, b) => a - b)
    .map((hash) => {
      const entry: TreeEntry = { hash };
      if (tree.weaponSets[hash]) entry.weaponSet = tree.weaponSets[hash];
      const attribute = tree.attributes[hash];
      if (attribute) entry.override = file.attributes[attribute];
      return entry;
    });
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_");
}

/** O código do link oficial da árvore da build; nulo se a classe não está na árvore. */
export function encodeTreeCode(tree: PobTree, file: TreeFile): string | null {
  const ids = resolveClass(tree, file);
  if (!ids) return null;
  const entries = linkNodes(tree, file).slice(0, 65_535);
  const size = 8 + entries.reduce((total, entry) => total + 4 + (entry.weaponSet ? 1 : 0) + (entry.override ? 2 : 0), 0);
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 7);
  view.setUint8(4, ids.cls);
  view.setUint8(5, ids.asc);
  view.setUint16(6, entries.length);
  let at = 8;
  for (const entry of entries) {
    view.setUint16(at, entry.hash);
    view.setUint16(at + 2, (entry.weaponSet ? 1 : 0) | (entry.override ? 2 : 0));
    at += 4;
    if (entry.weaponSet) view.setUint8(at++, entry.weaponSet);
    if (entry.override) {
      view.setUint16(at, entry.override);
      at += 2;
    }
  }
  return toBase64Url(bytes);
}

/** A árvore de um código do link oficial (versão 7); nula se não for um. */
export function decodeTreeCode(code: string): DecodedTree | null {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(code) || code.length > 4000) return null;
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
  if (bytes.length < 8) return null;
  const view = new DataView(bytes.buffer);
  if (view.getUint32(0) !== 7) return null;
  const count = view.getUint16(6);
  const entries: TreeEntry[] = [];
  let at = 8;
  for (let index = 0; index < count; index++) {
    if (at + 4 > bytes.length) return null;
    const entry: TreeEntry = { hash: view.getUint16(at) };
    const flags = view.getUint16(at + 2);
    at += 4;
    if (flags & 1) {
      if (at + 1 > bytes.length) return null;
      entry.weaponSet = view.getUint8(at++);
    }
    if (flags & 2) {
      if (at + 2 > bytes.length) return null;
      entry.override = view.getUint16(at);
      at += 2;
    }
    entries.push(entry);
  }
  return { cls: view.getUint8(4), asc: view.getUint8(5), entries };
}

/** Os nós de início que valem para a classe e a ascensão (o jogo marca sozinho). */
export function startNodes(file: TreeFile, cls: number, asc: number): number[] {
  const starts: number[] = [];
  if (file.starts[cls]) starts.push(file.starts[cls]);
  const ascId = file.classes[cls]?.asc[asc - 1]?.id;
  if (ascId) {
    const found = Object.entries(file.nodes).find(([, node]) => node[4] === NODE_KIND.ascendancyStart && node[5] === ascId);
    if (found) starts.push(Number(found[0]));
  }
  return starts;
}

/**
 * Os nós na ordem em que se pega: em largura a partir do início da classe (e da ascensão), só pelos nós da build. O
 * que não se liga a nada vai para o fim, na ordem de antes.
 */
export function allocationOrder(hashes: readonly number[], file: TreeFile, cls: number, asc: number): number[] {
  const wanted = new Set(hashes);
  const neighbours = new Map<number, number[]>();
  for (let index = 0; index < file.edges.length; index += 2) {
    const a = file.edges[index]!;
    const b = file.edges[index + 1]!;
    neighbours.set(a, [...(neighbours.get(a) ?? []), b]);
    neighbours.set(b, [...(neighbours.get(b) ?? []), a]);
  }
  const seen = new Set<number>();
  const order: number[] = [];
  const queue = startNodes(file, cls, asc);
  for (const start of queue) seen.add(start);
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (wanted.has(current)) order.push(current);
    for (const next of neighbours.get(current) ?? []) {
      if (seen.has(next) || !wanted.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  for (const hash of hashes) if (!seen.has(hash)) order.push(hash);
  return order;
}
