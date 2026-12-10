import { desktopAddonShortcut } from "@shared/host/desktop";
import { toElectron } from "@shared/host/hotkeys";
import { useAddonShortcutKey } from "@shared/lib/addon-shortcuts";
import { useMessages, usePublish } from "@shared/lib/page-messages";
import { useEffect, useState } from "react";

/** Aberto ou fechado, para o painel. */
export const REGEX_OPEN = "regex.open";
/** Do painel: a pessoa fechou, copiou ou voltou ao jogo. */
export const REGEX_CLOSE = "regex.close";

/** A página de fundo dos regex: o atalho abre e fecha a lista sobre o jogo. Não desenha nada. */
export function RegexWatch() {
  const key = useAddonShortcutKey("regex");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const accelerator = toElectron(key);
    if (!accelerator) return;
    return desktopAddonShortcut("regex")?.listen([accelerator], () => setOpen((current) => !current));
  }, [key]);
  useMessages((message) => {
    if (message.type === REGEX_CLOSE) setOpen(false);
  });
  usePublish(REGEX_OPEN, open, ["panels"]);
  return null;
}
