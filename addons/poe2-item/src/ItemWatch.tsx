import { desktopClipboardOnShortcut } from "@shared/host/desktop";
import { toElectron } from "@shared/host/hotkeys";
import { useAddonShortcutKey } from "@shared/lib/addon-shortcuts";
import { useMessages, usePublish } from "@shared/lib/page-messages";
import { looksLikeItem } from "@shared/lib/poe2-item";
import { useEffect, useState } from "react";
import { recordLookup } from "./item-store";

/** A consulta mais recente, para o painel e a interface. */
export const ITEM_LOOKUP = "item.lookup";
/** Do painel: a pessoa fechou ou voltou ao jogo. */
export const ITEM_CLOSE = "item.close";

export interface LookupState {
  text: string;
  at: string;
  open: boolean;
}

/**
 * A página de fundo da consulta: a pessoa copia o item no jogo (Ctrl+C, ela mesma) e aperta o atalho do addon; o app lê
 * a área de transferência naquela hora e manda o texto para cá. Nada é mandado ao jogo. Não desenha nada.
 */
export function ItemWatch() {
  const key = useAddonShortcutKey("item");
  const [lookup, setLookup] = useState<LookupState | null>(null);
  useEffect(() => {
    const accelerator = toElectron(key);
    if (!accelerator) return;
    return desktopClipboardOnShortcut()?.listen([accelerator], false, (text) => {
      const at = new Date().toISOString();
      if (looksLikeItem(text)) recordLookup({ text, at });
      // Cada aperto conta, mesmo com o mesmo item: o painel volta a aparecer.
      setLookup({ text, at, open: true });
    });
  }, [key]);
  useMessages((message) => {
    if (message.type === ITEM_CLOSE) setLookup((current) => (current ? { ...current, open: false } : current));
  });
  usePublish(ITEM_LOOKUP, lookup, ["panels", "interface"]);
  return null;
}
