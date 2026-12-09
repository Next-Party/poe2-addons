import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { type CatalogGame, type CatalogManifest, escapeHtml, renderCatalog, renderGuide, shortName, SITE_URL } from "./shared/catalog/render";

const root = import.meta.dirname;
const addonsDir = join(root, "addons");

/** Cada addon é uma pasta com manifest.json; as páginas dele são os .html dessa pasta. */
function addons(): string[] {
  return readdirSync(addonsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && readdirSync(join(addonsDir, entry.name)).includes("manifest.json"))
    .map((entry) => entry.name);
}

function pages(): Record<string, string> {
  return Object.fromEntries(
    addons().flatMap((id) =>
      readdirSync(join(addonsDir, id))
        .filter((file) => file.endsWith(".html"))
        .map((file) => [`${id}/${file.replace(/\.html$/, "")}`, join(addonsDir, id, file)]),
    ),
  );
}

/** As permissões do manifesto de cada addon: a página não pede o que o host recusaria (shared/host/permissions.ts). */
function addonPermissions(): Record<string, string[]> {
  return Object.fromEntries(
    addons().map((id) => {
      const manifest = JSON.parse(readFileSync(join(addonsDir, id, "manifest.json"), "utf8")) as { permissions?: unknown };
      return [id, Array.isArray(manifest.permissions) ? manifest.permissions.filter((item): item is string => typeof item === "string") : []];
    }),
  );
}

/**
 * Os atalhos do manifesto de cada addon (`shortcuts`): a interface mostra o nome e a tecla padrão de cada um
 * (shared/host/declared-shortcuts.ts). O manifesto não chega à página pelo host.
 */
function addonShortcuts(): Record<string, unknown[]> {
  return Object.fromEntries(
    addons().map((id) => {
      const manifest = JSON.parse(readFileSync(join(addonsDir, id, "manifest.json"), "utf8")) as { shortcuts?: unknown };
      return [id, Array.isArray(manifest.shortcuts) ? manifest.shortcuts : []];
    }),
  );
}

/**
 * O jogo.json que quem hospeda lê (o site e o programa de Windows): o da raiz, com os addons na ordem dele e, no fim,
 * toda pasta de addon que ainda não estiver lá. Criar a pasta basta para o addon entrar na lista, sem versão nova de
 * quem hospeda (ADR 0092 do NextParty). Pasta listada que não existe sai.
 */
export function gameJson(): string {
  const base = JSON.parse(readFileSync(join(root, "jogo.json"), "utf8")) as { addons?: unknown };
  const folders = addons();
  const listed = Array.isArray(base.addons) ? base.addons.filter((id): id is string => typeof id === "string" && folders.includes(id)) : [];
  return `${JSON.stringify({ ...base, addons: [...listed, ...folders.filter((id) => !listed.includes(id)).sort()] }, null, 2)}
`;
}

function readManifest(id: string): CatalogManifest {
  return JSON.parse(readFileSync(join(addonsDir, id, "manifest.json"), "utf8")) as CatalogManifest;
}

function head(title: string, description: string, path: string): string {
  return [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${SITE_URL}${path}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="NextParty" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${SITE_URL}${path}" />`,
  ].join("\n    ");
}

/**
 * O catálogo (a página inicial) e o guia de cada addon (addons/<id>/index.html): o HTML sai pronto aqui, do jogo.json,
 * dos manifestos e do GUIA.md de cada addon (shared/catalog/render.ts). Addon novo entra sozinho.
 */
function catalog(): Plugin {
  return {
    name: "poe2-addons-catalog",
    transformIndexHtml: {
      order: "pre",
      handler(html, context) {
        if (!html.includes("<!-- catalogo:body -->")) return html;
        const game = JSON.parse(gameJson()) as CatalogGame;
        const relativePath = context.filename.slice(addonsDir.length + 1).replaceAll("\\", "/");
        let title: string;
        let description: string;
        let path: string;
        let body: string;
        if (relativePath === "index.html") {
          title = `Addons do ${game.name} | NextParty`;
          description = `Câmbio, consulta de item, build e filtro da party e guia da campanha do ${game.name}, sobre o jogo. Grátis, de código aberto e com teste no navegador.`;
          path = "/";
          body = renderCatalog(game, game.addons.map(readManifest));
        } else {
          const id = relativePath.split("/")[0]!;
          const manifest = readManifest(id);
          const guide = readFileSync(join(addonsDir, id, "GUIA.md"), "utf8");
          title = `${shortName(manifest.name)}: addon do ${game.name} | NextParty`;
          description = manifest.description;
          path = `/${id}/`;
          body = renderGuide(game, manifest, guide);
        }
        return html.replace(/<!-- catalogo:head[^>]*-->/, head(title, description, path)).replace("<!-- catalogo:body -->", body);
      },
    },
    // O GUIA.md não passa pelo Vite: mudou, a página recarrega.
    configureServer(server) {
      server.watcher.add(join(addonsDir, "*", "GUIA.md"));
      server.watcher.on("change", (file) => {
        if (file.endsWith("GUIA.md")) server.ws.send({ type: "full-reload" });
      });
    },
  };
}

/** O manifesto vai junto com as páginas: quem hospeda lê dist/<addon>/manifest.json e dist/jogo.json. */
function manifests(): Plugin {
  return {
    name: "poe2-addons-manifests",
    // No desenvolvimento, o jogo.json sai da mesma conta (a raiz do servidor é a pasta addons).
    configureServer(server) {
      server.middlewares.use("/jogo.json", (_request, response) => {
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.setHeader("Access-Control-Allow-Origin", "*");
        response.end(gameJson());
      });
    },
    generateBundle() {
      for (const id of addons()) {
        this.emitFile({ type: "asset", fileName: `${id}/manifest.json`, source: readFileSync(join(addonsDir, id, "manifest.json"), "utf8") });
      }
      this.emitFile({ type: "asset", fileName: "jogo.json", source: gameJson() });
    },
  };
}

export default defineConfig({
  root: addonsDir,
  // Endereços relativos: o mesmo build serve em qualquer pasta (poe2.nextpartyapp.com/<addon>/ ou outra).
  base: "./",
  publicDir: join(root, "public"),
  plugins: [react(), tailwindcss(), manifests(), catalog()],
  define: { __ADDON_PERMISSIONS__: JSON.stringify(addonPermissions()), __ADDON_SHORTCUTS__: JSON.stringify(addonShortcuts()) },
  resolve: { alias: { "@shared": resolve(root, "shared") } },
  server: { port: 5181, fs: { allow: [root] } },
  build: {
    outDir: join(root, "dist"),
    emptyOutDir: true,
    // O index.html da pasta addons é o catálogo; a lista do modo de desenvolvimento (dev.html) fica fora do build.
    rollupOptions: { input: { index: join(addonsDir, "index.html"), ...pages() } },
  },
});
