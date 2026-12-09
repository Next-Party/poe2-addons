import { PanelBody } from "@shared/components/PanelBody";
import { desktopOverlayInteract } from "@shared/host/desktop";
import { useT } from "@shared/i18n";
import { closeOnLeave } from "@shared/lib/close-on-leave";
import { isPreview, usePanelClose } from "@shared/lib/panel";
import { sendTo, useFromBackground } from "@shared/lib/page-messages";
import { useEffect, useMemo, useState } from "react";
import type { SavedRegex } from "./regex";
import { copyText, useSavedRegexes } from "./regex-store";
import { REGEX_CLOSE, REGEX_OPEN } from "./RegexWatch";

const close = () => sendTo("background", { type: REGEX_CLOSE });

const SAMPLE: readonly SavedRegex[] = [
  { id: "a", name: "Botas de velocidade", text: '"([3-9]\\d|\\d{3,})% increased mov" "y: rare"' },
  { id: "b", name: "Resistência", text: '"([3-9]\\d|\\d{3,})% to (fire|cold|lig)"' },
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
  const list = preview ? SAMPLE : saved;

  return (
    <PanelBody label={t("regex.title")} className="gap-2">
      <p className="text-ink-400">{t(copied ? "regex.panelCopied" : "regex.panelHint")}</p>
      {list.length === 0 ? <p className="text-ink-400">{t("regex.panelEmpty")}</p> : null}
      <ul className="flex flex-col gap-1">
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
              <code className="truncate text-[11px] text-ink-500">{item.text}</code>
            </button>
          </li>
        ))}
      </ul>
    </PanelBody>
  );
}
