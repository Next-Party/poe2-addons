import { PanelBody } from "@shared/components/PanelBody";
import { desktopOverlayInteract } from "@shared/host/desktop";
import { useT } from "@shared/i18n";
import { isPreview, usePanelClose, usePanelOption } from "@shared/lib/panel";
import { sendTo, useFromBackground } from "@shared/lib/page-messages";
import { SAMPLE_WAYSTONE } from "@shared/lib/poe2-samples";
import { useEffect, useMemo } from "react";
import { ItemCard } from "./ItemCard";
import { ITEM_CLOSE, ITEM_LOOKUP, type LookupState } from "./ItemWatch";

const close = () => sendTo("background", { type: ITEM_CLOSE });

/**
 * O item copiado, sobre o jogo: aparece a cada aperto do atalho e pega o mouse, para a pessoa marcar um mod como
 * perigoso ali mesmo. Voltar ao jogo (ou Esc) fecha.
 */
export function ItemPanel() {
  const t = useT();
  const preview = useMemo(isPreview, []);
  const live = useFromBackground<LookupState | null>(ITEM_LOOKUP, null);
  const compact = usePanelOption("compact", false);
  const lookup = preview ? { text: SAMPLE_WAYSTONE, at: "", open: true } : live;
  const open = lookup?.open === true;
  usePanelClose(close, open && !preview);

  useEffect(() => {
    if (!open || preview) return;
    desktopOverlayInteract(true);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("blur", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("blur", close);
      window.removeEventListener("keydown", onKey);
      desktopOverlayInteract(false);
    };
  }, [open, preview, lookup?.at]);

  if (!lookup || !open) return null;
  return (
    <PanelBody label={t("poe2.itemTitle")} className="gap-2 select-text">
      <ItemCard text={lookup.text} compact={compact} />
    </PanelBody>
  );
}
