/*
  O host do "Testar aqui" do guia de cada addon: faz o papel do NextParty, pelo SDK de host do kit do overlay. Abre o
  motor de verdade (o mesmo que fica sobre o jogo, com a moldura, o arrastar e a opacidade), entrega a ele os painéis do
  addon e liga a página de fundo e a interface. As páginas falam o protocolo de sempre; o que pedem ao "app" (o atalho,
  o texto copiado no jogo, a sala de voz) este host responde com exemplos, e os botões do guia fazem o papel das teclas.

  As páginas abrem com `?demo=1` (shared/demo.ts): o que elas guardam vai para o sessionStorage da aba, sem misturar com
  o addon instalado de verdade.
*/
import { connectPage, createHost, type Host, type HostRequest, installedPanels, type LayoutStorage, type PageLink, windowTransport } from "../../vendor/overlay-kit/src/host.ts";
import type { Manifest } from "../../vendor/overlay-kit/src/manifesto.ts";
import type { ThemeVariables } from "../../vendor/overlay-kit/src/tema.ts";

/** O motor do overlay: o publicado, ou o do clone local em desenvolvimento (`VITE_OVERLAY_ENGINE` troca). */
export function engineUrl(): string {
  const configured = import.meta.env.VITE_OVERLAY_ENGINE as string | undefined;
  if (configured) return configured;
  return import.meta.env.DEV ? "http://127.0.0.1:5173/" : "https://overlay.nextpartyapp.com/";
}

/** Uma página do addon no modo de teste: o endereço com `?demo=1`. */
export function demoUrl(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.set("demo", "1");
  return parsed.href;
}

/** A sala de voz de exemplo: você e mais duas pessoas. */
export const DEMO_ME = "u-voce";
const VOICE = {
  target: { channelId: "demo-channel", communityId: "demo-community" },
  session: {
    room: {
      participants: [
        { identity: DEMO_ME, name: "Você" },
        { identity: "u-bruno", name: "Bruno (exemplo)" },
        { identity: "u-caio", name: "Caio (exemplo)" },
      ],
      speakingUserIds: [],
    },
  },
};

/**
 * O layout dos painéis fica só nesta aba. Começa com os painéis à esquerda, um embaixo do outro: na tela pequena do
 * teste, o lugar do manifesto (em geral à direita) fica embaixo do cartão de controles do editor.
 */
function sessionLayout(keys: string[]): LayoutStorage {
  const key = "demo.overlay.layout";
  const start = Object.fromEntries(keys.map((panel, index) => [panel, { x: 0.03, y: 0.12 + index * 0.3 }]));
  return {
    read: () => sessionStorage.getItem(key) ?? JSON.stringify(start),
    write: (layout) => sessionStorage.setItem(key, layout),
  };
}

/** A pasta do jogo de exemplo, com um log que já diz em que área a pessoa está. */
const DEMO_ROOT = { id: "demo", path: "C:\\Program Files (x86)\\Grinding Gear Games\\Path of Exile 2 (exemplo)", label: "Path of Exile 2 (exemplo)" };
const DEMO_LOG =
  '2026/12/10 20:00:00 1 abc [INFO Client 1] Generating level 1 area "G1_1" with seed 1\r\n' +
  "2026/12/10 20:10:00 3 abc [INFO Client 1] : Bruno (Witch) is now level 12\r\n" +
  "2026/12/10 20:40:00 2 abc [INFO Client 1] : Ana (Ranger) is now level 32\r\n";

type Listener = { from: string; id?: string };

export interface DemoHost {
  host: Host;
  /** Aperta o atalho `id` do manifesto, como a tecla faria. */
  press(id: string): void;
  /** O texto "copiado no jogo" chega a quem ouve a área de transferência, como se o atalho fosse apertado. */
  paste(text: string): void;
  setMode(mode: { editing?: boolean; hidden?: boolean }): { editing: boolean; hidden: boolean };
  destroy(): void;
}

export interface DemoHostOptions {
  engine: HTMLIFrameElement;
  manifest: Manifest;
  manifestUrl: string;
  theme: ThemeVariables;
  /** Os quadros da página de fundo e da interface, já com o endereço em `src` (abertos por quem chama). */
  pages: { frame: HTMLIFrameElement; url: string; role: "background" | "interface" }[];
  onMode?: (mode: { editing: boolean; hidden: boolean }) => void;
}

export function createDemoHost(options: DemoHostOptions): DemoHost {
  const { manifest } = options;
  const engineOrigin = new URL(engineUrl()).origin;
  const shortcutListeners: Listener[] = [];
  const clipboardListeners: Listener[] = [];
  const links = new Map<string, PageLink>();
  let mode = { editing: false, hidden: false };

  const defaults = Object.fromEntries((manifest.shortcuts ?? []).flatMap((shortcut) => (shortcut.default ? [[shortcut.id, shortcut.default]] : [])));

  /** Quem pediu: a página (pelo papel) ou o painel (pela chave `addon/painel`). */
  function deliver(from: string, data: unknown): void {
    const link = links.get(from);
    if (link) link.sendData(data, "host");
    else host.sendData(from, data);
  }

  function changeMode(next: Partial<typeof mode>): typeof mode {
    mode = { ...mode, ...next };
    host.setMode(mode);
    options.onMode?.(mode);
    return mode;
  }

  function answer(request: HostRequest): unknown {
    const body = (typeof request.data === "object" && request.data !== null ? request.data : {}) as Record<string, unknown>;
    const shortcutId = typeof body.id === "string" ? body.id : typeof body.kind === "string" ? body.kind : "";
    switch (request.name) {
      case "app":
        return { insideApp: true, version: "demo", overlay: true };
      case "user":
        return { id: DEMO_ME, communities: [{ id: "demo-community", name: "Comunidade de exemplo" }], providers: [], modules: [] };
      case "locale":
        return "pt-BR";
      case "shortcuts.get":
        return { shortcuts: { edit: "F8", hide: "F9" }, defaults: { edit: "F8", hide: "F9" }, own: {}, ownDefaults: defaults };
      case "shortcuts.listen":
        shortcutListeners.push({ from: request.from, id: shortcutId });
        return true;
      case "shortcuts.stop":
        remove(shortcutListeners, (item) => item.from === request.from && item.id === shortcutId);
        return null;
      case "clipboard.listen":
        clipboardListeners.push({ from: request.from });
        return null;
      case "clipboard.stop":
        remove(clipboardListeners, (item) => item.from === request.from);
        return null;
      case "voice.subscribe":
        return VOICE;
      case "user.channel":
        return { name: "Party" };
      case "api":
        return { ok: false, status: 404, code: "demo", message: "Sem conta no teste do site." };
      // A pasta do jogo (game.files): uma de exemplo, só com o log; o "escolher" não abre nada no teste.
      case "game.files.roots":
        return [DEMO_ROOT];
      case "game.files.list":
        return body.root === DEMO_ROOT.id && body.folder === "logs" ? [{ name: "Client.txt", size: DEMO_LOG.length, modified: 0 }] : [];
      case "game.files.read": {
        const from = typeof body.from === "number" ? body.from : 0;
        return { text: DEMO_LOG.slice(from), size: DEMO_LOG.length };
      }
      case "overlay.interact":
      case "notify.sound":
      case "realtime.subscribe":
      case "realtime.addonSend":
      case "shortcuts.set":
      case "shortcuts.recording":
        return null;
      default:
        throw new Error(`O teste do site não atende "${request.name}".`);
    }
  }

  const panels = installedPanels(manifest, options.manifestUrl).map((panel) => ({ ...panel, url: demoUrl(panel.url) }));
  const host = createHost({
    transport: windowTransport(options.engine.contentWindow!, engineOrigin),
    panels,
    addons: [{ id: manifest.id, game: manifest.game, shares: manifest.shares ?? [], listens: manifest.listens ?? [] }],
    theme: options.theme,
    shortcuts: { edit: "F8", hide: "F9" },
    storage: sessionLayout(panels.map((panel) => panel.key)),
    onRequest: answer,
    // Esc ou "Concluir" no motor: sai do editor.
    onLeave: () => {
      mode = { ...mode, editing: false };
      options.onMode?.(mode);
    },
    // O botão do editor sobre o jogo: como o app, abre o editor.
    onEdit: () => {
      changeMode({ editing: true });
    },
  });

  // A página de fundo e a interface são deste mesmo site: sem sandbox, para guardarem no sessionStorage da aba.
  for (const page of options.pages) {
    const link = connectPage({ target: page.frame.contentWindow!, url: page.url, addon: manifest.id, role: page.role, permissions: manifest.permissions, theme: options.theme, messageOrigin: window.location.origin });
    links.set(page.role, link);
    host.attachPage(link);
  }

  return {
    host,
    press(id) {
      for (const item of shortcutListeners) if (item.id === id) deliver(item.from, { kind: "shortcut", id, index: 0 });
    },
    paste(text) {
      for (const item of clipboardListeners) deliver(item.from, { kind: "clipboard", text, auto: false });
    },
    setMode(next) {
      const current = changeMode(next);
      if (current.editing) options.engine.focus();
      return current;
    },
    destroy() {
      host.destroy();
    },
  };
}

function remove<T>(list: T[], match: (item: T) => boolean): void {
  for (let index = list.length - 1; index >= 0; index -= 1) if (match(list[index]!)) list.splice(index, 1);
}
