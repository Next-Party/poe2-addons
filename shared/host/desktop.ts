import { eveHost } from "./index";

export type {
  DesktopAddonOverlay,
  DesktopAddonShortcut,
  DesktopEveAlert,
  DesktopEveChat,
  DesktopEveGameAlert,
  DesktopEveLine,
  DesktopEveLogs,
  DesktopEveMarket,
  DesktopEveScan,
  DesktopGameFiles,
  GameFileEntry,
  GameRoot,
} from "./index";

/** A página está dentro do app de Windows (de qualquer versão). O `scope` fica pela assinatura de antes. */
export const insideDesktopApp = (_scope?: object) => eveHost().desktop.insideApp();

/** A versão do app; nula fora dele. */
export const desktopAppVersion = () => eveHost().desktop.appVersion();

export const desktopEveLogs = () => eveHost().desktop.eveLogs();
export const desktopEveLogFolder = () => eveHost().desktop.eveLogFolder();
export const desktopEveMarket = () => eveHost().desktop.eveMarket();
export const desktopEveAlert = () => eveHost().desktop.eveAlert();
/** O atalho `kind` do addon (o da rota é `route`); nulo fora do app ou num host que ainda não atende. */
export const desktopAddonShortcut = (kind: string) => eveHost().desktop.addonShortcut?.(kind) ?? null;
export const desktopEveScan = () => eveHost().desktop.eveScan();
/**
 * A área de transferência pelo atalho do addon: a pessoa copia o item no jogo (Ctrl+C, ela mesma) e aperta o atalho; o
 * app lê o texto copiado naquela hora e avisa o addon. Nada é mandado ao jogo. É o mesmo pedido do ThreatScan do EVE
 * (`clipboard.listen`), sempre sem o modo automático.
 */
export const desktopClipboardOnShortcut = () => eveHost().desktop.eveScan();
export const desktopEveClients = () => eveHost().desktop.eveClients();
/** As janelas do EVE abertas agora; nulo fora do app ou num host que ainda não atende (a tela não mostra a lista). */
export const desktopEveClientsList = () => eveHost().desktop.eveClientsList?.() ?? Promise.resolve(null);
/** Painel sobre o jogo: pega o mouse e o teclado (on) ou devolve ao jogo. */
export const desktopOverlayInteract = (on: boolean) => eveHost().desktop.overlayInteract?.(on);
export const hasAddonOverlay = () => eveHost().desktop.hasAddonOverlay();
/** Ler as pastas do jogo declaradas no manifesto (`game.files`); nulo fora do app ou num host que ainda não atende. */
export const desktopGameFiles = () => eveHost().desktop.gameFiles?.() ?? null;
