import { Change, Price, useAmountFormat } from "@shared/components/Poe2Bits";
import { PanelBody } from "@shared/components/PanelBody";
import { desktopOverlayInteract } from "@shared/host/desktop";
import { useT } from "@shared/i18n";
import { closeOnLeave } from "@shared/lib/close-on-leave";
import { isPreview, useOverlayEditing, usePanelClose, usePanelList, usePanelOption, useShowRows } from "@shared/lib/panel";
import { sendTo, useFromBackground } from "@shared/lib/page-messages";
import { DIVINE } from "@shared/lib/poe2-cx";
import { useEffect, useMemo, useRef, useState } from "react";
import { filterRows, sortRows } from "./cambio";
import { favoritesFirst, useFavorites } from "./favorites";
import { CAMBIO_CLOSE, CAMBIO_OPEN } from "./CambioWatch";
import { useCambio } from "./CambioView";

const close = () => sendTo("background", { type: CAMBIO_CLOSE });

/** O máximo de "Itens visíveis" no manifesto: lá ele é "Todos", e a lista não rola. */
const ALL_ROWS = 30;
/** Quantos itens a lista desenha no máximo, mesmo com "Todos": o resto a busca acha. */
const MAX_LISTED = 200;
/** O que vai ao lado do item, como no manifesto (`colunas`). */
const DEFAULT_COLUMNS = ["preco", "variacao"] as const;

/**
 * O câmbio sobre o jogo: abre pelo atalho, já com a busca pronta para digitar, e mostra os itens mais negociados (ou os
 * que batem com a busca) com o valor e a variação do dia. Voltar ao jogo fecha.
 */
export function CambioPanel() {
  const t = useT();
  const format = useAmountFormat();
  const preview = useMemo(isPreview, []);
  const live = useFromBackground(CAMBIO_OPEN, false) && !preview;
  // No editor do overlay o câmbio aparece mesmo fechado, para a pessoa ver onde e de que tamanho ele abre.
  const editing = useOverlayEditing();
  const open = live || preview || editing;
  // Opções do cartão: o que vai ao lado do item, quantos aparecem de uma vez (o resto rola), favoritos e o rodapé.
  const columns = usePanelList("colunas", DEFAULT_COLUMNS);
  const visible = usePanelOption("linhas", 8);
  const favoritesOn = usePanelOption("favoritos", true);
  const showDivine = usePanelOption("divine", true);
  const list = useRef<HTMLUListElement>(null);
  const { rows, byId, divine } = useCambio();
  const [search, setSearch] = useState("");
  const { favorites } = useFavorites();
  const input = useRef<HTMLInputElement>(null);
  usePanelClose(close, live);

  useEffect(() => {
    if (!live) return;
    // Aberto, o câmbio é para usar: pega o mouse e o teclado e já deixa a busca pronta.
    desktopOverlayInteract(true);
    input.current?.focus();
    // Voltar ao jogo fecha; arrastar pelo cabeçalho do card, não.
    const stop = closeOnLeave(close);
    return () => {
      stop();
      desktopOverlayInteract(false);
    };
  }, [live]);

  // Sem busca, os favoritos vêm primeiro; o resto, pelos mais negociados.
  const shown = useMemo(() => {
    if (!rows) return [];
    const sorted = sortRows(filterRows(rows, "all", search), "volume");
    return (search.trim() || !favoritesOn ? sorted : favoritesFirst(sorted, favorites)).slice(0, MAX_LISTED);
  }, [rows, search, favorites, favoritesOn]);
  useShowRows(list, visible >= ALL_ROWS ? 0 : visible, [shown, columns, open]);
  if (!open) return null;
  const divineEx = byId.get(DIVINE)?.ex;

  return (
    <PanelBody label={t("poe2.cxTitle")} className="gap-2">
      <input
        ref={input}
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => event.key === "Escape" && close()}
        placeholder={t("poe2.cxSearch")}
        aria-label={t("poe2.cxSearch")}
        // Largura mínima da busca: com a largura automática, o painel não encolhe enquanto carrega ou sem resultado.
        className="h-8 min-w-64 rounded-md bg-base-800 px-2 text-xs text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500"
      />
      {!rows ? <p className="text-ink-400">{t("poe2.loading")}</p> : null}
      {rows && shown.length === 0 ? <p className="text-ink-400">{t("poe2.cxEmpty")}</p> : null}
      <ul ref={list} className="flex flex-col">
        {shown.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-2 py-0.5 odd:bg-[var(--ui-row-alt)]">
            <span className="truncate text-rarity-currency">
              {favorites.includes(row.id) ? <span className="mr-1 text-accent-400" aria-hidden="true">★</span> : null}
              {row.name}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {columns.includes("preco") ? <Price ex={row.ex} divine={row.id === DIVINE ? null : divine} className="text-ink-100" /> : null}
              {columns.includes("variacao") ? <Change value={row.change24} className="w-12 text-right" /> : null}
            </span>
          </li>
        ))}
      </ul>
      {divineEx && showDivine ? <p className="border-t border-line pt-1 text-ink-400">{t("poe2.cxDivineIs", { value: format(divineEx) })}</p> : null}
    </PanelBody>
  );
}
