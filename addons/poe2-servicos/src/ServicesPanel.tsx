import { PanelBody } from "@shared/components/PanelBody";
import { desktopOverlayInteract } from "@shared/host/desktop";
import { useT } from "@shared/i18n";
import { closeOnLeave } from "@shared/lib/close-on-leave";
import { isPreview, usePanelClose, usePanelOption, usePanelState, useShowRows } from "@shared/lib/panel";
import { sendTo, useFromBackground } from "@shared/lib/page-messages";
import { useEffect, useMemo, useRef } from "react";
import { AdLine } from "./AdLine";
import { BOARD_CLOSE, BOARD_OPEN, BOARD_STATE, type BoardState } from "./ServicesWatch";

const close = () => sendTo("background", { type: BOARD_CLOSE });

/** O máximo de "Anúncios visíveis" no manifesto: lá ele é "Todos", e a lista não rola. */
const ALL_ROWS = 20;

const sample = (): BoardState => ({
  channelId: "preview",
  entries: [
    { userId: "u1", name: "Bruno", me: false, ad: { id: "a", kind: "offer", category: "boss", title: "Arbiter of Ash", price: "1 div", character: "Bruno_Monk" } },
    { userId: "u2", name: "Caio", me: false, ad: { id: "b", kind: "want", category: "trial", title: "Trial of the Sekhemas 4", price: "", character: "CaioRhen" } },
  ],
});

/** O mural da sala sobre o jogo: abre pelo atalho; cada anúncio copia o whisper. Voltar ao jogo fecha. */
export function ServicesPanel() {
  const t = useT();
  const preview = useMemo(isPreview, []);
  const open = useFromBackground(BOARD_OPEN, false) || preview;
  const board = usePanelState<BoardState>(BOARD_STATE, sample);
  usePanelClose(close, open && !preview);
  // Opções do cartão: que anúncios e quantos aparecem de uma vez (o resto rola).
  const kind = usePanelOption<string>("tipo", "todos");
  const visible = usePanelOption("linhas", 6);
  const box = useRef<HTMLUListElement>(null);
  const others = (board?.entries ?? []).filter((entry) => !entry.me && (kind === "todos" || entry.ad.kind === kind));
  useShowRows(box, visible >= ALL_ROWS ? 0 : visible, [others.length, kind, open]);

  useEffect(() => {
    if (!open || preview) return;
    desktopOverlayInteract(true);
    const stop = closeOnLeave(close);
    return () => {
      stop();
      desktopOverlayInteract(false);
    };
  }, [open, preview]);

  if (!open) return null;

  return (
    <PanelBody label={t("services.title")} className="gap-2">
      {!board?.channelId ? <p className="text-ink-400">{t("services.boardOutside")}</p> : null}
      {board?.channelId && others.length === 0 ? <p className="text-ink-400">{t("services.boardEmpty")}</p> : null}
      {others.length > 0 ? <p className="text-ink-500">{t("services.panelHint")}</p> : null}
      <ul ref={box} className="flex flex-col gap-1">
        {others.map((entry) => (
          <li key={`${entry.userId}-${entry.ad.id}`} className="py-1 odd:bg-[var(--ui-row-alt)]">
            <AdLine ad={entry.ad} who={entry.name} compact />
          </li>
        ))}
      </ul>
    </PanelBody>
  );
}
