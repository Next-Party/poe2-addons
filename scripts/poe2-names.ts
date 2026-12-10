/*
  Os nomes oficiais, em português e espanhol, das áreas da campanha e dos chefes da rota, tirados do próprio cliente do
  jogo (a tradução da GGG). Grava scripts/game-names.json, que o `npm run data` junta ao zones.json.

  Rode à mão, com o jogo FECHADO, e só quando um patch mudar áreas ou chefes:
    npm run names -- "F:/…/Path of Exile 2/Content.ggpk"        (cliente da GGG)
    npm run names -- "C:/…/steamapps/common/Path of Exile 2"    (Steam: a pasta com Bundles2)
    npm run names -- --tables "<pasta>"                           (tabelas já exportadas pelo pathofexile-dat)

  Só lê: abre o arquivo para leitura, acha os bundles e exporta as tabelas WorldAreas e MonsterVarieties (e as do
  Instill: as receitas de emoções destiladas, a passiva e os nomes nos três idiomas, em scripts/game-instill.json) com
  o pathofexile-dat (github.com/SnosMe/poe-dat-viewer). Nada disso roda no site nem no app.
*/
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { open } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildInstill, type InstillTables } from "./lib/instill.ts";

const fromTables = process.argv[2] === "--tables";
const target = process.argv[fromTables ? 3 : 2];
if (!target || !existsSync(target)) {
  console.error('Uso: npm run names -- "<Content.ggpk ou pasta do jogo na Steam>"  ou  npm run names -- --tables "<pasta>"');
  process.exit(1);
}

interface BundleSource {
  fetchFile(name: string): Promise<Uint8Array>;
}

/** Os bundles de dentro do Content.ggpk: uma árvore de registros PDIR (pasta) e FILE (arquivo). */
async function ggpkSource(path: string): Promise<BundleSource & { close(): Promise<void> }> {
  const fh = await open(path, "r");
  const read = async (offset: number, length: number) => {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await fh.read(buffer, 0, length, offset);
    if (bytesRead !== length) throw new Error(`GGPK: leitura curta em ${offset}`);
    return buffer;
  };
  const head = await read(0, 28);
  if (head.toString("ascii", 4, 8) !== "GGPK") throw new Error(`${path} não é um GGPK`);
  // Versão 4: nomes em UTF-32; antes, UTF-16.
  const charSize = head.readUInt32LE(8) === 4 ? 4 : 2;
  const decode = (buffer: Buffer) =>
    (charSize === 2
      ? buffer.toString("utf16le")
      : Array.from({ length: buffer.length / 4 }, (_, i) => String.fromCodePoint(buffer.readUInt32LE(i * 4))).join("")
    ).replace(/\0+$/, "");

  type Entry =
    | { kind: "dir"; name: string; children: number[] }
    | { kind: "file"; name: string; offset: number; size: number }
    | { kind: "other"; name: "" };
  async function entry(offset: number): Promise<Entry> {
    const h = await read(offset, 12);
    const length = h.readUInt32LE(0);
    const tag = h.toString("ascii", 4, 8);
    const nameLength = h.readUInt32LE(8) * charSize;
    if (tag === "PDIR") {
      const rest = await read(offset + 12, length - 12);
      const count = rest.readUInt32LE(0);
      const name = decode(rest.subarray(36, 36 + nameLength));
      const children = Array.from({ length: count }, (_, i) => Number(rest.readBigUInt64LE(36 + nameLength + i * 12 + 4)));
      return { kind: "dir", name, children };
    }
    if (tag === "FILE") {
      const start = 12 + 32 + nameLength;
      return { kind: "file", name: decode(await read(offset + 44, nameLength)), offset: offset + start, size: length - start };
    }
    return { kind: "other", name: "" };
  }
  async function child(dir: Entry, name: string): Promise<Entry | null> {
    if (dir.kind !== "dir") return null;
    for (const offset of dir.children) {
      const found = await entry(offset);
      if (found.name.toLowerCase() === name.toLowerCase()) return found;
    }
    return null;
  }

  const bundles = await child(await entry(Number(head.readBigUInt64LE(12))), "Bundles2");
  if (!bundles) throw new Error("GGPK sem a pasta Bundles2");
  const files = new Map<string, Entry>();
  return {
    async fetchFile(name) {
      let file: Entry | null = files.get(name) ?? null;
      if (!file) {
        file = bundles;
        for (const part of name.split("/")) file = file && (await child(file, part));
        if (!file) throw new Error(`GGPK: Bundles2/${name} não existe`);
        files.set(name, file);
      }
      if (file.kind !== "file") throw new Error(`GGPK: Bundles2/${name} não é arquivo`);
      return new Uint8Array(await read(file.offset, file.size));
    },
    close: () => fh.close(),
  };
}

/** Steam: os bundles ficam soltos na pasta Bundles2. */
const steamSource = (dir: string): BundleSource => ({
  fetchFile: async (name) => new Uint8Array(readFileSync(join(dir, "Bundles2", name))),
});

const LANGUAGES = ["English", "Portuguese", "Spanish"] as const;

/** Exporta as tabelas do jogo para uma pasta temporária (uma subpasta por idioma) e devolve o caminho. */
async function exportFromGame(path: string): Promise<string> {
  // O pathofexile-dat não exporta a parte de linha de comando no package.json; ela vem do mesmo dist.
  const dist = new URL(".", import.meta.resolve("pathofexile-dat/bundles.js"));
  const loaders = (await import(new URL("cli/bundle-loaders.js", dist).href)) as {
    FileLoader: { create(loader: unknown): Promise<unknown> };
    CachingBundleLoader: new (loader: BundleSource) => unknown;
  };
  const { exportTables } = (await import(new URL("cli/export-tables.js", dist).href)) as {
    exportTables(config: object, outDir: string, loader: unknown): Promise<void>;
  };
  const ggpk = statSync(path).isFile() ? await ggpkSource(path) : null;
  const source = ggpk ?? steamSource(path);
  // O pathofexile-dat cria as pastas em `outDir`, mas grava os arquivos em `<pasta atual>/tables`: a exportação roda
  // de dentro de uma pasta temporária, com `outDir` = `<ela>/tables`, e volta à pasta de antes no fim.
  const workDir = mkdtempSync(join(tmpdir(), "poe2-names-"));
  const outDir = join(workDir, "tables");
  const before = process.cwd();
  process.chdir(workDir);
  try {
    const loader = await loaders.FileLoader.create(new loaders.CachingBundleLoader(source));
    await exportTables(
      {
        // "Path of Exile 2" no caminho faz o pathofexile-dat usar o esquema e as pastas de idioma do PoE2.
        steam: "Path of Exile 2",
        translations: LANGUAGES,
        tables: [
          { name: "WorldAreas", columns: ["Id", "Name"] },
          { name: "MonsterVarieties", columns: ["Id", "Name"] },
          // O Instill: a receita (as emoções), o resultado (a passiva), a emoção (o item) e os nomes.
          { name: "BlightCraftingRecipes", columns: ["Id", "BlightCraftingResult", "BlightCraftingItems"] },
          { name: "BlightCraftingResults", columns: ["Id", "PassiveSkill"] },
          { name: "BlightCraftingItems", columns: ["BaseItemType", "Tier"] },
          { name: "PassiveSkills", columns: ["Id", "Name", "PassiveSkillGraphId"] },
          { name: "BaseItemTypes", columns: ["Id", "Name"] },
        ],
      },
      outDir,
      loader,
    );
  } finally {
    process.chdir(before);
    await ggpk?.close();
  }
  return outDir;
}

const tablesDir = fromTables ? target : await exportFromGame(target);
type Row = { Id: string; Name: string };
const table = (language: (typeof LANGUAGES)[number], name: string) => JSON.parse(readFileSync(join(tablesDir, language, `${name}.json`), "utf8")) as Row[];
const areas = { en: table("English", "WorldAreas"), pt: table("Portuguese", "WorldAreas"), es: table("Spanish", "WorldAreas") };
const monsters = { en: table("English", "MonsterVarieties"), pt: table("Portuguese", "MonsterVarieties"), es: table("Spanish", "MonsterVarieties") };

// O Instill, se a exportação tem as tabelas (uma pasta de --tables antiga não tem).
const anyTable = <T>(language: (typeof LANGUAGES)[number], name: string): T[] | null => {
  const file = join(tablesDir, language, `${name}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T[]) : null;
};
const instillTables = (() => {
  const recipes = anyTable<InstillTables["recipes"][number]>("English", "BlightCraftingRecipes");
  const results = anyTable<InstillTables["results"][number]>("English", "BlightCraftingResults");
  const items = anyTable<InstillTables["items"][number]>("English", "BlightCraftingItems");
  const passives = LANGUAGES.map((language) => anyTable<InstillTables["passives"]["en"][number]>(language, "PassiveSkills"));
  const bases = LANGUAGES.map((language) => anyTable<InstillTables["bases"]["en"][number]>(language, "BaseItemTypes"));
  if (!recipes || !results || !items || passives.some((rows) => !rows) || bases.some((rows) => !rows)) return null;
  return {
    recipes,
    results,
    items,
    passives: { en: passives[0]!, "pt-BR": passives[1]!, es: passives[2]! },
    bases: { en: bases[0]!, "pt-BR": bases[1]!, es: bases[2]! },
  } satisfies InstillTables;
})();
if (!fromTables) rmSync(join(tablesDir, ".."), { recursive: true, force: true });

if (instillTables) {
  const recipes = buildInstill(instillTables);
  writeFileSync(
    join(import.meta.dirname, "game-instill.json"),
    JSON.stringify({ about: "Gerado por scripts/poe2-names.ts a partir do cliente do jogo. Não edite à mão.", extracted: new Date().toISOString().slice(0, 10), recipes }) + "\n",
  );
  console.log(`${recipes.length} receitas do Instill em scripts/game-instill.json.`);
} else {
  console.warn("Sem as tabelas do Instill nesta exportação: scripts/game-instill.json ficou como estava.");
}

type Names = Record<string, { "pt-BR": string; es: string }>;

// As áreas da campanha (G<ato>_…) e dos interlúdios (P<n>_…); as tabelas de cada idioma têm as mesmas linhas.
const areaNames: Names = {};
areas.en.forEach((row, i) => {
  if (!/^[GP]\d+_/.test(row.Id)) return;
  const pt = areas.pt[i]!.Name.trim();
  const es = areas.es[i]!.Name.trim();
  if (pt && es && !pt.includes("[DNT")) areaNames[row.Id] = { "pt-BR": pt, es };
});

// Os chefes da rota, pelo nome em inglês; o mesmo nome em mais de um monstro fica com a tradução mais comum.
const route = JSON.parse(readFileSync(join(import.meta.dirname, "campaign-route.json"), "utf8")) as {
  acts: { route: { bosses?: string[] }[] }[];
  interludes: { route: { bosses?: string[] }[] }[];
};
const wanted = new Set([...route.acts, ...route.interludes].flatMap((part) => part.route.flatMap((entry) => entry.bosses ?? [])));
const mostCommon = (list: string[]) => [...list].sort((a, b) => list.filter((x) => x === b).length - list.filter((x) => x === a).length)[0]!;
// A rota escreve como os guias ("The Great White One", "Yama the White"); o jogo, às vezes sem o "The" ou com outra caixa.
const looseName = (name: string) => name.trim().toLowerCase().replace(/^the /, "");
const bossNames: Names = {};
for (const name of wanted) {
  const rows = monsters.en.flatMap((row, i) => (looseName(row.Name) === looseName(name) ? [i] : []));
  if (rows.length === 0) {
    console.warn(`Chefe sem tradução (o nome em inglês não está no jogo): ${name}`);
    continue;
  }
  bossNames[name] = { "pt-BR": mostCommon(rows.map((i) => monsters.pt[i]!.Name.trim())), es: mostCommon(rows.map((i) => monsters.es[i]!.Name.trim())) };
}

const sorted = (names: Names) => Object.fromEntries(Object.entries(names).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(
  join(import.meta.dirname, "game-names.json"),
  JSON.stringify(
    {
      about: "Gerado por scripts/poe2-names.ts a partir do cliente do jogo: a tradução oficial da Grinding Gear Games. Não edite à mão.",
      extracted: new Date().toISOString().slice(0, 10),
      areas: sorted(areaNames),
      bosses: sorted(bossNames),
    },
    null,
    1,
  ) + "\n",
);
console.log(`${Object.keys(areaNames).length} áreas e ${Object.keys(bossNames).length} de ${wanted.size} chefes em scripts/game-names.json.`);
