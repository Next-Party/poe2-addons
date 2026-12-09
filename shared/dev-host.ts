/*
  O host de desenvolvimento: só em `npm run dev` (shared/host/connect.ts), para cada página abrir sozinha na revisão.
  Nada daqui entra no build. As páginas do mesmo addon se falam pelo BroadcastChannel do navegador, no lugar do host.

  O que no app vem do Windows, aqui vem da lista do `npm run dev` (addons/dev-index.tsx), por outros canais:
  - "copiar e apertar o atalho": o texto de um item de exemplo chega como se a pessoa tivesse copiado no jogo;
  - "a sala de voz": o que um addon manda à sala chega às outras abas, como se fosse outra pessoa.
*/
import { createElement } from "react";
import { create } from "zustand";
import type { EveAddonShortcutsState, EveHost, EveLocale, EveOverlayShortcutsStore, EveVoiceState, EveVoiceStore, OverlayShortcut } from "./host";
import { ApiError } from "./host/api";
import type { PageIdentity } from "./host/connect";
import { acceleratorKeys, FALLBACK_SHORTCUTS, formatAccelerator, recorderStep, toElectron } from "./host/keys";
import { DEV_CLIPBOARD_CHANNEL, DEV_ROOM_CHANNEL, DEV_SHORTCUT_CHANNEL } from "./dev-channels";
import { type AddonPages, isFor, type PageTarget } from "./host/pages";

export { DEV_CLIPBOARD_CHANNEL, DEV_ROOM_CHANNEL, DEV_SHORTCUT_CHANNEL };

const wait = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 150));

const LOCALES: readonly EveLocale[] = ["pt-BR", "en", "es"];
const LOCALE: EveLocale = LOCALES.find((locale) => locale === new URLSearchParams(window.location.search).get("lang")) ?? "pt-BR";

/** Cada aba é uma pessoa da sala: `?user=` escolhe quem; sem ele, a primeira. */
const ME = new URLSearchParams(window.location.search).get("user") ?? "u-ana";

const useShortcuts = create<Record<OverlayShortcut, string> & { assign: (id: OverlayShortcut, accelerator: string) => void }>((set) => ({
  ...FALLBACK_SHORTCUTS,
  assign: (id, accelerator) => set({ [id]: accelerator } as Partial<Record<OverlayShortcut, string>>),
}));

/**
 * Os atalhos do manifesto, como o host novo guarda: começam vazios (vale o padrão do manifesto, que a página conhece
 * pelo build) e a troca fica só nesta aba.
 */
const useOwnShortcuts = create<EveAddonShortcutsState>((set, get) => ({
  supported: true,
  keys: {},
  defaults: {},
  assign: (id, accelerator) => set({ keys: { ...get().keys, [id]: accelerator } }),
}));

/** A sala de voz de exemplo: três pessoas inventadas; a identidade é o id de cada uma (o `?user=` da aba). */
const useVoice = create<EveVoiceState>(() => ({
  target: { channelId: "demo-channel", communityId: null },
  session: {
    room: {
      participants: [
        { identity: "u-ana", name: "Ana Vesper" },
        { identity: "u-bruno", name: "Bruno Kaith" },
        { identity: "u-caio", name: "Caio Rhen" },
      ],
      speakingUserIds: new Set<string>(),
    },
  },
}));

// Respostas estáveis: um objeto novo a cada desenho faria o React redesenhar sem fim.
const COMMUNITIES = { data: [{ id: "demo-community", name: "Comunidade de exemplo" }] };
const CHANNEL = { data: { name: "Party" } };
const PROVIDERS = { data: [] };
const PREFERENCES = { data: { modules: [] } };

const listen = () => () => undefined;

/** O atalho `kind` do addon, apertado por um botão do teste do site (ou da lista do `npm run dev`). */
function devAddonShortcut(kind: string) {
  return {
    listen(_accelerators: string[], onPress: () => void, onSupported?: (supported: boolean) => void) {
      const channel = new BroadcastChannel(DEV_SHORTCUT_CHANNEL);
      channel.onmessage = (event: MessageEvent<{ kind?: unknown }>) => {
        if (event.data?.kind === kind) onPress();
      };
      onSupported?.(true);
      return () => channel.close();
    },
  };
}

/** O texto "copiado" pela lista do `npm run dev` chega a quem estiver ouvindo o atalho. */
function devClipboard() {
  return {
    listen(_accelerators: string[], _auto: boolean, onText: (text: string, auto: boolean) => void) {
      const channel = new BroadcastChannel(DEV_CLIPBOARD_CHANNEL);
      channel.onmessage = (event: MessageEvent<{ text?: unknown }>) => {
        if (typeof event.data?.text === "string") onText(event.data.text, false);
      };
      return () => channel.close();
    },
  };
}

/** O tempo real de exemplo: o que uma aba manda à sala chega às outras como `addon.message`, com o `userId` dela. */
function devRealtime(): EveHost["realtime"] {
  const channel = new BroadcastChannel(DEV_ROOM_CHANNEL);
  const handlers = new Map<string, Set<(payload: unknown) => void>>();
  channel.onmessage = (event: MessageEvent<{ event: string; payload: unknown }>) => {
    for (const handler of handlers.get(event.data.event) ?? []) handler(event.data.payload);
  };
  return {
    on(event, handler) {
      let set = handlers.get(event);
      if (!set) {
        set = new Set();
        handlers.set(event, set);
      }
      set.add(handler);
      return () => set.delete(handler);
    },
    addonSend(channelId, applicationId, payload) {
      channel.postMessage({ event: "addon.message", payload: { channelId, applicationId, userId: ME, payload } });
      return true;
    },
  };
}

export function createDevHost(): EveHost {
  const clipboard = devClipboard();
  return {
    api: {
      get: (path) => Promise.reject(new ApiError(404, "not_found", `Sem exemplo para ${path}`)),
      post: () => wait(undefined as never),
      put: () => wait(undefined as never),
      patch: () => wait(undefined as never),
      delete: () => wait(undefined as never),
    },
    realtime: devRealtime(),
    desktop: {
      insideApp: () => true,
      appVersion: () => "99.0.0",
      eveLogs: () => null,
      eveLogFolder: () => null,
      eveMarket: () => ({ listen }),
      eveAlert: () => ({ listen }),
      addonShortcut: devAddonShortcut,
      eveScan: () => clipboard,
      eveClients: () => null,
      eveClientsList: async () => null,
      hasAddonOverlay: () => true,
    },
    notify: { playNotificationSound: () => undefined, desktopPermission: () => "denied", requestDesktopPermission: () => Promise.resolve("denied") },
    account: {
      useCommunities: () => COMMUNITIES,
      useChannel: () => CHANNEL,
      useConnectionProviders: () => PROVIDERS,
      useGamingPreferences: () => PREFERENCES,
      useCurrentUserId: () => ME,
      connectInWindow: () => Promise.resolve(null),
      startEveStandings: () => Promise.reject(new ApiError(503, "dev", "Sem esse login no modo de desenvolvimento.")),
      connectsOnlyInBrowser: () => false,
    },
    hotkeys: {
      acceleratorKeys,
      formatAccelerator,
      recorderStep,
      useVoiceHotkeysStore: (selector) => selector({ setRecording: () => undefined }),
      defaultOverlayShortcuts: FALLBACK_SHORTCUTS,
      toElectron,
      useOverlayShortcuts: useShortcuts as unknown as EveOverlayShortcutsStore,
      useAddonShortcuts: useOwnShortcuts,
    },
    useVoiceConnectionStore: useVoice as unknown as EveVoiceStore,
    useLocale: () => LOCALE,
    locale: () => LOCALE,
    usePageHidden: () => false,
    Link: ({ href, className, children }) => createElement("a", { href, className }, children),
  };
}

const DEV_OPTIONS: Readonly<Record<string, never>> = Object.freeze({});

/**
 * As páginas do mesmo addon, abertas em abas do navegador, se falam por um BroadcastChannel (um por pessoa, pelo
 * `?user=`). As partilhas entre addons vão por outro, sem conferir o manifesto: quem confere é o host de verdade.
 */
export function createDevPages(page: PageIdentity): AddonPages {
  const channel = new BroadcastChannel(`poe2-addons-dev:${page.addon}:${ME}`);
  const shared = new BroadcastChannel(`poe2-addons-dev:shared:${ME}`);
  const self = { role: page.role, panel: page.panel ?? null };
  return {
    addon: page.addon,
    ...self,
    // No desenvolvimento, a prévia é o `?preview=1` do endereço (`isPreview`).
    preview: false,
    // No desenvolvimento, vale o padrão de cada opção (o que o painel usa quando não chega nada).
    options: () => DEV_OPTIONS,
    onOptions: () => () => undefined,
    send: (to: PageTarget, data: unknown) => channel.postMessage({ to, data }),
    on: (handler) => {
      const receive = (event: MessageEvent<{ to: PageTarget; data: unknown }>) => {
        if (event.data && isFor(event.data.to, self)) handler(event.data.data);
      };
      channel.addEventListener("message", receive);
      return () => channel.removeEventListener("message", receive);
    },
    share: (key, value) => shared.postMessage({ key, value }),
    onShared: (key, handler) => {
      const receive = (event: MessageEvent<{ key: string; value: unknown }>) => {
        if (event.data?.key === key) handler(event.data.value);
      };
      shared.addEventListener("message", receive);
      return () => shared.removeEventListener("message", receive);
    },
  };
}
