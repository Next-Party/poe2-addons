import { PanelBody } from "@shared/components/PanelBody";
import { desktopOverlayInteract } from "@shared/host/desktop";
import { useT } from "@shared/i18n";
import { closeOnLeave } from "@shared/lib/close-on-leave";
import { isPreview, useOverlayEditing, usePanelClose, usePanelOption } from "@shared/lib/panel";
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
  // No editor do overlay, sem item aberto, vale o exemplo: a pessoa vê onde e de que tamanho a consulta aparece.
  const editing = useOverlayEditing();
  const liveOpen = !preview && live?.open === true;
  const lookup = preview || (editing && !liveOpen) ? { text: SAMPLE_WAYSTONE, at: "", open: true } : live;
  const open = lookup?.open === true;
  usePanelClose(close, liveOpen);

  useEffect(() => {
    if (!liveOpen) return;
    desktopOverlayInteract(true);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    // Voltar ao jogo fecha; arrastar pelo cabeçalho do card, não.
    const stopLeave = closeOnLeave(close);
    window.addEventListener("keydown", onKey);
    return () => {
      stopLeave();
      window.removeEventListener("keydown", onKey);
      desktopOverlayInteract(false);
    };
  }, [liveOpen, lookup?.at]);

  if (!lookup || !open) return null;
  return (
    <PanelBody label={t("poe2.itemTitle")} className="gap-2 select-text">
      <ItemCard text={lookup.text} compact={compact} />
    </PanelBody>
  );
}
