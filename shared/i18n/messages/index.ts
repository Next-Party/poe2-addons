import craft from "./craft";
import instill from "./instill";
import poe2 from "./poe2";
import poe2tools from "./poe2tools";
import regex from "./regex";
import services from "./services";
import { common, hotkeys, modules, overlay, ui } from "./shared";

/**
 * As frases do addon, por área, nas mesmas chaves do NextParty (`poe2.shortcutsTitle`): o código que veio de lá
 * não muda. O tipo `MessageKey` só aceita as que existem em português.
 */
export const CATALOG = { common, poe2, poe2tools, craft, instill, regex, services, hotkeys, modules, overlay, ui } as const;

export type Namespace = keyof typeof CATALOG;

export type MessageKey = {
  [N in Namespace]: `${N}.${Extract<keyof (typeof CATALOG)[N]["pt-BR"], string>}`;
}[Namespace];
