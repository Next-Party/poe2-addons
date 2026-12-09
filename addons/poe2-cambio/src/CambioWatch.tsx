import { desktopAddonShortcut } from "@shared/host/desktop";
import { toElectron } from "@shared/host/hotkeys";
import { useAddonShortcutKey } from "@shared/lib/addon-shortcuts";
import { useMessages, usePublish } from "@shared/lib/page-messages";
import { useEffect, useState } from "react";

/** Aberto ou fechado, para o painel. */
export const CAMBIO_OPEN = "cambio.open";
/** Do painel: a pessoa fechou ou voltou ao jogo. */
export const CAMBIO_CLOSE = "cambio.close";

/**
 * A página de fundo do câmbio: o atalho abre e fecha o câmbio sobre o jogo. Fica aqui, e não no painel, porque a página
 * de fundo vive enquanto o addon está ligado. Não desenha nada.
 */
export function CambioWatch() {
  const key = useAddonShortcutKey("cambio");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const accelerator = toElectron(key);
    if (!accelerator) return;
    return desktopAddonShortcut("cambio")?.listen([accelerator], () => setOpen((current) => !current));
  }, [key]);
  useMessages((message) => {
    if (message.type === CAMBIO_CLOSE) setOpen(false);
  });
  usePublish(CAMBIO_OPEN, open, ["panels"]);
  return null;
}
