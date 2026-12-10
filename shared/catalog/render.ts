/*
  O catálogo do site dos addons: a página inicial (todos os addons) e o guia de cada um (addons/<id>/index.html).
  O HTML sai pronto no build (vite.config.ts), a partir do jogo.json, de cada manifest.json e do GUIA.md de cada addon:
  quem busca no Google ou abre sem JavaScript lê tudo, e addon novo entra sozinho. Só o teste no guia é React
  (addons/guide-page.tsx). Roda no Node (pelo Vite) e não toca no DOM.
*/

export interface CatalogShortcut {
  id: string;
  label: Record<string, string> | string;
  default?: string;
}

export interface CatalogPanel {
  id: string;
  name: string;
  url: string;
  width?: number;
}

export interface CatalogManifest {
  id: string;
  name: string;
  description: string;
  version: string;
  interface: string;
  background?: string;
  panels: CatalogPanel[];
  permissions: string[];
  shortcuts?: CatalogShortcut[];
  access?: string[];
}

export interface CatalogGame {
  name: string;
  addons: string[];
  code?: string;
  notice?: string;
}

/** O que o teste do guia recebe do build (o atributo data-demo do #demo). */
export interface DemoConfig {
  addon: string;
  interface: string;
  background: string | null;
  panels: { id: string; name: string; url: string; width: number }[];
  shortcuts: { id: string; label: string; key: string | null }[];
}

/** A tela do NextParty com os addons do jogo (Meu Path of Exile 2): onde se instala. */
export const INSTALL_URL = "https://nextpartyapp.com/app/jogo/poe2";
export const SITE_URL = "https://poe2.nextpartyapp.com";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (char) => ESCAPES[char]!);

/** "PoE2: câmbio" → "Câmbio": no site do PoE2 o prefixo sobra. */
export function shortName(name: string): string {
  const rest = name.replace(/^PoE2:\s*/i, "");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** "Ctrl+Alt+KeyX" → "Ctrl+Alt+X"; "Digit1" → "1"; o resto como está. */
export function formatKey(accelerator: string): string {
  return accelerator
    .split("+")
    .map((part) => part.replace(/^Key([A-Z])$/, "$1").replace(/^Digit(\d)$/, "$1"))
    .join("+");
}

function label(value: CatalogShortcut["label"]): string {
  return typeof value === "string" ? value : (value["pt-BR"] ?? Object.values(value)[0] ?? "");
}

/** Só endereço https, relativo ou âncora vira link. */
function safeHref(href: string): string | null {
  return /^(https:\/\/|\.{1,2}\/|#)/.test(href) ? href : null;
}

function inline(text: string): string {
  let html = escapeHtml(text);
  html = html.replace(/`([^`]+)`/g, '<code class="rounded bg-base-800 px-1 py-0.5 font-mono text-[0.85em] text-ink-100">$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-ink-100">$1</strong>');
  html = html.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_whole, words: string, href: string) => {
    const safe = safeHref(href.replace(/&amp;/g, "&"));
    if (!safe) return words;
    const external = safe.startsWith("https://");
    return `<a class="text-brand-300 underline decoration-line-strong underline-offset-2 hover:text-brand-400" href="${escapeHtml(safe)}"${external ? ' rel="noopener"' : ""}>${words}</a>`;
  });
  return html;
}

/**
 * O pouco de Markdown que os guias usam: títulos ## e ###, parágrafos, listas com - ou 1., **negrito**, `código`,
 * [links](https://…) e > dica. O resto sai como texto (escapado).
 */
export function markdown(source: string): string {
  const out: string[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let tip: string[] = [];

  const flush = () => {
    if (paragraph.length > 0) out.push(`<p class="leading-relaxed">${inline(paragraph.join(" "))}</p>`);
    paragraph = [];
    if (list) {
      const tag = list.ordered ? "ol" : "ul";
      const style = list.ordered ? "list-decimal" : "list-disc";
      out.push(`<${tag} class="flex ${style} flex-col gap-1.5 pl-5 leading-relaxed marker:text-ink-500">${list.items.map((item) => `<li>${inline(item)}</li>`).join("")}</${tag}>`);
    }
    list = null;
    if (tip.length > 0) out.push(`<aside class="border-l-2 border-brand-500 bg-base-900 px-4 py-3 leading-relaxed text-ink-300">${inline(tip.join(" "))}</aside>`);
    tip = [];
  };

  for (const raw of source.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const heading = /^(#{2,3})\s+(.*)$/.exec(line);
    const bullet = /^(?:([-*])|(\d+)\.)\s+(.*)$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);
    if (line.trim() === "") {
      flush();
    } else if (heading) {
      flush();
      const text = inline(heading[2]!);
      out.push(heading[1] === "##" ? `<h2 class="mt-4 font-display text-lg font-bold text-ink-100">${text}</h2>` : `<h3 class="mt-2 font-semibold text-ink-100">${text}</h3>`);
    } else if (bullet) {
      const ordered = bullet[2] !== undefined;
      if (paragraph.length > 0 || tip.length > 0 || (list && list.ordered !== ordered)) flush();
      list ??= { ordered, items: [] };
      list.items.push(bullet[3]!);
    } else if (quote) {
      if (paragraph.length > 0 || list) flush();
      tip.push(quote[1]!);
    } else if (list && /^\s{2,}\S/.test(raw)) {
      // Continuação do item da lista na linha de baixo.
      list.items[list.items.length - 1] += ` ${line.trim()}`;
    } else {
      if (list || tip.length > 0) flush();
      paragraph.push(line.trim());
    }
  }
  flush();
  return out.join("\n");
}

const button = (primary: boolean) =>
  primary
    ? "clip-notch inline-flex items-center gap-2 bg-brand-500 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-brand-400"
    : "inline-flex items-center gap-2 border border-line-strong px-4 py-2 text-sm text-ink-200 hover:border-brand-500 hover:text-ink-100";

function keyChip(accelerator: string): string {
  return `<kbd class="whitespace-nowrap rounded border border-line-strong bg-base-800 px-1.5 py-0.5 font-mono text-xs text-ink-100">${escapeHtml(formatKey(accelerator))}</kbd>`;
}

const link = "text-brand-300 hover:text-brand-400";

function footer(game: CatalogGame, home: string): string {
  return `<footer class="mt-8 border-t border-line pt-6 text-xs leading-relaxed text-ink-500">
  <p>Os addons são grátis e o código é aberto (licença MIT): <a class="${link}" href="https://github.com/Next-Party/poe2-addons" rel="noopener">github.com/Next-Party/poe2-addons</a>. Problema ou sugestão: social@nextpartyapp.com.</p>
  <p class="mt-2">${escapeHtml(game.notice ?? "")} Path of Exile é marca da Grinding Gear Games; os nomes e os dados do jogo são dela.</p>
  <p class="mt-2"><a class="${link}" href="${home}">Todos os addons</a> · <a class="${link}" href="https://nextpartyapp.com" rel="noopener">NextParty</a></p>
</footer>`;
}

const NEVER = [
  "não lê a memória do jogo; dos arquivos dele, só lê o log que ele grava (Client.txt), e só no addon que diz isso;",
  "não injeta código no jogo;",
  "não manda tecla nem clique ao jogo: o Ctrl+C é você quem aperta;",
  "não lê a tela do jogo;",
  "não dispara nada sozinho no jogo, por relógio, por arquivo ou por tela;",
  "não pede nem guarda senha, cookie ou sessão do site da Grinding Gear Games.",
];

const STEPS = [
  `Instale o <a class="${link}" href="https://nextpartyapp.com" rel="noopener">NextParty</a> para Windows e entre na sua conta.`,
  `Abra <a class="${link}" href="${INSTALL_URL}" rel="noopener">Meu Path of Exile 2</a> e clique em <strong class="font-semibold text-ink-100">Instalar</strong> no addon que quiser.`,
  "Abra o jogo: os painéis aparecem sobre ele e os atalhos já funcionam.",
];

/** A página inicial do site: o que é, um cartão por addon (na ordem do jogo.json) e como instalar. */
export function renderCatalog(game: CatalogGame, manifests: CatalogManifest[]): string {
  const cards = manifests
    .map((manifest) => {
      const keys = (manifest.shortcuts ?? []).filter((shortcut) => shortcut.default).map((shortcut) => keyChip(shortcut.default!));
      const where = manifest.panels.length > 0 ? "Painel sobre o jogo" : "Na janela do addon";
      return `<li class="flex flex-col gap-3 border border-line-strong bg-base-900 p-5">
  <h2 class="font-display text-lg font-bold text-ink-100"><a class="hover:text-brand-300" href="./${manifest.id}/">${escapeHtml(shortName(manifest.name))}</a></h2>
  <p class="flex-1 text-sm leading-relaxed text-ink-300">${escapeHtml(manifest.description)}</p>
  <p class="flex flex-wrap items-center gap-2 text-xs text-ink-500"><span>${where}</span>${keys.join("")}</p>
  <a class="text-sm font-semibold ${link}" href="./${manifest.id}/">Como usar e testar →</a>
</li>`;
    })
    .join("\n");

  return `<main class="mx-auto flex max-w-5xl flex-col gap-12 px-5 py-12 sm:px-8">
<header class="flex flex-col gap-4">
  <p class="text-xs font-semibold uppercase tracking-widest text-brand-400">NextParty · addons</p>
  <h1 class="font-display text-3xl font-bold text-ink-100 sm:text-4xl">Addons do ${escapeHtml(game.name)}</h1>
  <p class="max-w-2xl text-base leading-relaxed text-ink-300">Câmbio, consulta de item, build e filtro da party e o guia da campanha, sobre o jogo, sem alt-tab. Cada addon tem um guia com o que ele faz, os atalhos e o que ele acessa, e dá para testar aqui mesmo antes de instalar. Todos são grátis e de código aberto.</p>
  <p class="flex flex-wrap gap-3"><a class="${button(true)}" href="${INSTALL_URL}" rel="noopener">Instalar no NextParty</a><a class="${button(false)}" href="#addons">Ver os addons</a></p>
</header>
<section id="addons" aria-label="Os addons">
  <ul class="grid gap-4 sm:grid-cols-2">
${cards}
  </ul>
</section>
<section class="grid gap-8 md:grid-cols-2">
  <div class="flex flex-col gap-3">
    <h2 class="font-display text-lg font-bold text-ink-100">Como instalar</h2>
    <ol class="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed text-ink-300 marker:text-ink-500">${STEPS.map((step) => `<li>${step}</li>`).join("")}</ol>
  </div>
  <div class="flex flex-col gap-3">
    <h2 class="font-display text-lg font-bold text-ink-100">O que nenhum addon faz</h2>
    <p class="text-sm text-ink-400">Seguindo a política de ferramentas de terceiros da Grinding Gear Games, nenhum addon:</p>
    <ul class="flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed text-ink-300 marker:text-ink-500">${NEVER.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    <p class="text-xs text-ink-500">A Grinding Gear Games não aprova ferramentas uma a uma; o uso é por sua conta e risco.</p>
  </div>
</section>
${footer(game, "./")}
</main>`;
}

function shortcutsTable(shortcuts: CatalogShortcut[]): string {
  if (shortcuts.length === 0) return "";
  const rows = shortcuts
    .map(
      (shortcut) =>
        `<tr class="border-t border-line"><td class="py-2 pr-4 align-top">${shortcut.default ? keyChip(shortcut.default) : '<span class="text-ink-500">sem tecla</span>'}</td><td class="py-2 text-ink-300">${escapeHtml(label(shortcut.label))}</td></tr>`,
    )
    .join("");
  return `<section class="flex flex-col gap-2">
  <h2 class="font-display text-lg font-bold text-ink-100">Atalhos</h2>
  <p class="text-sm text-ink-400">As teclas padrão. Dá para trocar cada uma na interface do addon.</p>
  <table class="text-sm"><tbody>${rows}</tbody></table>
</section>`;
}

/** O que o teste do guia precisa saber do addon: as páginas e os atalhos. */
export function demoConfig(manifest: CatalogManifest): DemoConfig {
  return {
    addon: manifest.id,
    interface: manifest.interface,
    background: manifest.background ?? null,
    panels: manifest.panels.map((panel) => ({ id: panel.id, name: panel.name, url: panel.url, width: panel.width ?? 420 })),
    shortcuts: (manifest.shortcuts ?? []).map((shortcut) => ({ id: shortcut.id, label: label(shortcut.label), key: shortcut.default ? formatKey(shortcut.default) : null })),
  };
}

/** O guia de um addon: o que ele faz (do GUIA.md), os atalhos e o que ele acessa (do manifesto) e o lugar do teste. */
export function renderGuide(game: CatalogGame, manifest: CatalogManifest, guide: string): string {
  const name = shortName(manifest.name);
  const code = game.code?.replace("{id}", manifest.id) ?? "https://github.com/Next-Party/poe2-addons";
  const access = manifest.access ?? [];

  return `<main class="mx-auto flex max-w-5xl flex-col gap-10 px-5 py-10 sm:px-8">
<nav aria-label="Caminho" class="text-sm text-ink-500"><a class="${link}" href="../">Addons do ${escapeHtml(game.name)}</a> <span aria-hidden="true">›</span> ${escapeHtml(name)}</nav>
<header class="flex flex-col gap-4">
  <h1 class="font-display text-3xl font-bold text-ink-100">${escapeHtml(name)}</h1>
  <p class="max-w-3xl text-base leading-relaxed text-ink-300">${escapeHtml(manifest.description)}</p>
  <p class="flex flex-wrap gap-3"><a class="${button(true)}" href="#testar">Testar agora</a><a class="${button(false)}" href="${INSTALL_URL}" rel="noopener">Instalar no NextParty</a><a class="${button(false)}" href="${escapeHtml(code)}" rel="noopener">Ver o código</a></p>
  <p class="text-xs text-ink-500">Versão ${escapeHtml(manifest.version)} · grátis</p>
</header>
<div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
  <article class="flex min-w-0 flex-col gap-4 text-sm text-ink-200">
${markdown(guide)}
  </article>
  <aside class="flex flex-col gap-8">
${shortcutsTable(manifest.shortcuts ?? [])}
    <section class="flex flex-col gap-2">
      <h2 class="font-display text-lg font-bold text-ink-100">O que ele acessa</h2>
      <ul class="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-ink-300 marker:text-ink-500">${access.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
      <p class="text-xs text-ink-500">O app nega o que não está no manifesto do addon.</p>
    </section>
  </aside>
</div>
<section id="testar" class="flex scroll-mt-6 flex-col gap-3">
  <h2 class="font-display text-xl font-bold text-ink-100">Testar aqui</h2>
  <p class="max-w-3xl text-sm leading-relaxed text-ink-400">É o addon de verdade, no mesmo motor do overlay que fica sobre o jogo, com dados de exemplo no lugar do jogo e da sala de voz. Os botões fazem o papel das teclas. O que você mudar fica só nesta aba.</p>
  <div id="demo" data-demo="${escapeHtml(JSON.stringify(demoConfig(manifest)))}"><noscript><p class="text-sm text-ink-400">O teste precisa de JavaScript.</p></noscript></div>
</section>
${footer(game, "../")}
</main>`;
}
