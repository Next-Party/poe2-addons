import { PanelBody } from "@shared/components/PanelBody";
import { desktopOverlayInteract } from "@shared/host/desktop";
import { useT } from "@shared/i18n";
import { closeOnLeave } from "@shared/lib/close-on-leave";
import { isPreview, usePanelClose, usePanelOption, useShowRows } from "@shared/lib/panel";
import { sendTo, useFromBackground } from "@shared/lib/page-messages";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SavedRegex } from "./regex";
import { copyText, useSavedRegexes } from "./regex-store";
import { REGEX_CLOSE, REGEX_OPEN } from "./RegexWatch";

const close = () => sendTo("background", { type: REGEX_CLOSE });

/** O máximo de "Regex visíveis" no manifesto: lá ele é "Todos", e a lista não rola. */
const ALL_ROWS = 20;

const SAMPLE: readonly SavedRegex[] = [
  { id: "a", name: "Botas de velocidade", text: '"y: r" "s: boo" "[3-9].% i.+mov"' },
  { id: "b", name: "Waystones T15+", text: '"er 1[5-6]\\)" "!m p|r l|corr"' },
];

/**
 * Os regex guardados sobre o jogo: abre pelo atalho; um clique copia e a pessoa cola na busca do jogo com Ctrl+V (o
 * addon não escreve no jogo). Voltar ao jogo fecha.
 */
export function RegexPanel() {
  const t = useT();
  const preview = useMemo(isPreview, []);
  const open = useFromBackground(REGEX_OPEN, false) || preview;
  const { saved } = useSavedRegexes();
  const [copied, setCopied] = useState<string | null>(null);
  usePanelClose(close, open && !preview);
  // Opções do cartão: quantos aparecem de uma vez (o resto rola), o regex embaixo do nome e a dica de cima.
  const visible = usePanelOption("linhas", 8);
  const showText = usePanelOption("texto", true);
  const showHint = usePanelOption("dica", true);
  const box = useRef<HTMLUListElement>(null);
  const list = preview ? SAMPLE : saved;
  useShowRows(box, visible >= ALL_ROWS ? 0 : visible, [list, showText, open]);

  useEffect(() => {
    if (!open || preview) return;
    setCopied(null);
    desktopOverlayInteract(true);
    const stop = closeOnLeave(close);
    return () => {
      stop();
      desktopOverlayInteract(false);
    };
  }, [open, preview]);

  if (!open) return null;

  return (
    <PanelBody label={t("regex.title")} className="gap-2">
      {/* Vazio, só o que fazer para ter regex aqui; com a lista, a dica de copiar (ou o aviso de copiado). */}
      {list.length === 0 || copied || showHint ? (
        <p className={list.length === 0 ? "text-ink-400" : copied ? "text-success-400" : "text-[11px] text-ink-500"}>{t(list.length === 0 ? "regex.panelEmpty" : copied ? "regex.panelCopied" : "regex.panelHint")}</p>
      ) : null}
      <ul ref={box} className="flex flex-col gap-1">
        {list.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onKeyDown={(event) => event.key === "Escape" && close()}
              onClick={async () => {
                if (await copyText(item.text)) setCopied(item.id);
              }}
              className="flex w-full flex-col rounded-md px-2 py-1 text-left hover:bg-base-800 aria-pressed:bg-base-700"
              aria-pressed={copied === item.id}
            >
              <span className="font-semibold text-ink-100">
                {copied === item.id ? "✓ " : ""}
                {item.name}
              </span>
              {showText ? <code className="truncate text-[11px] text-ink-500">{item.text}</code> : null}
            </button>
          </li>
        ))}
      </ul>
    </PanelBody>
  );
}
