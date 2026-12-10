/*
  Os desenhos das áreas da campanha (o "mapa da área" do addon da campanha), do Exile-UI (github.com/Lailloken/Exile-UI,
  licença MIT, ver NOTICE.md): a pasta img/GUI/act-decoder/zones 2. Cada arquivo é "<área> <variante>.jpg", e as
  variantes formam uma árvore de pistas do minimapa: "1" e "2" são as primeiras pistas, "1_1" a que vem depois da "1", e
  a que não tem filhas é o desenho final. "x" são exemplos soltos.

  Rode à mão quando o Exile-UI atualizar os desenhos:
    npm run layouts -- "<clone do Exile-UI>/img/GUI/act-decoder/zones 2" <commit>
  Grava public/layouts/<área>/<variante>.jpg e public/data/layouts.json.
*/
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [folder, commit = "?"] = process.argv.slice(2);
if (!folder || !existsSync(folder)) {
  console.error('Uso: npm run layouts -- "<clone do Exile-UI>/img/GUI/act-decoder/zones 2" <commit>');
  process.exit(1);
}

const root = resolve(import.meta.dirname, "..");
const outImages = join(root, "public", "layouts");
const FILE = /^([a-z0-9_]+) ([0-9x_]+)\.jpg$/i;

rmSync(outImages, { recursive: true, force: true });
const areas: Record<string, string[]> = {};
for (const name of readdirSync(folder)) {
  const match = FILE.exec(name);
  if (!match) continue;
  const area = match[1]!.toLowerCase();
  const variant = match[2]!.toLowerCase();
  mkdirSync(join(outImages, area), { recursive: true });
  copyFileSync(join(folder, name), join(outImages, area, `${variant}.jpg`));
  (areas[area] ??= []).push(variant);
}
for (const list of Object.values(areas)) list.sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

writeFileSync(
  join(root, "public", "data", "layouts.json"),
  JSON.stringify({
    source: { from: "Exile-UI (github.com/Lailloken/Exile-UI, MIT)", commit },
    areas: Object.fromEntries(Object.entries(areas).sort(([a], [b]) => a.localeCompare(b))),
  }),
);
const count = Object.values(areas).reduce((total, list) => total + list.length, 0);
console.log(`${count} desenhos de ${Object.keys(areas).length} áreas em public/layouts e public/data/layouts.json.`);
