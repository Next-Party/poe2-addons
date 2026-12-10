import { useT } from "@shared/i18n";
import { desktopGameFiles } from "@shared/host/desktop";
import { Button } from "@shared/ui/Button";
import { ToggleRow } from "@shared/ui/ToggleRow";
import { useCallback, useEffect, useState } from "react";
import { useAutoLog } from "./campaign-store";
import { locateLog, type LogState } from "./game-log";

type Shown = LogState | { kind: "outside" } | { kind: "checking" } | { kind: "error" };

/**
 * Avançar sozinho pelo log do jogo: a opção, onde o Client.txt foi achado e, se o jogo está fora das pastas comuns, o
 * botão para a pessoa escolher a pasta dele. Quem lê o log de fato é a página de fundo (CampaignWatch).
 */
export function GameLogRow() {
  const t = useT();
  const [on, setOn] = useAutoLog();
  const [shown, setShown] = useState<Shown>({ kind: "checking" });

  const check = useCallback(async (choose: boolean) => {
    const files = desktopGameFiles();
    if (!files) {
      setShown({ kind: "outside" });
      return;
    }
    try {
      setShown((await locateLog(files, choose)).state);
    } catch {
      setShown({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    if (on) void check(false);
  }, [on, check]);

  const status = (() => {
    switch (shown.kind) {
      case "reading":
        return { text: t("poe2.campLogReading", { folder: shown.folder }), tone: "text-success-400" };
      case "noLog":
        return { text: t("poe2.campLogNoLog", { folder: shown.folder }), tone: "text-warning-400" };
      case "noFolder":
        return { text: t("poe2.campLogNoFolder"), tone: "text-warning-400" };
      case "outside":
        return { text: t("poe2.campLogOutside"), tone: "text-ink-500" };
      case "error":
        return { text: t("poe2.campLogError"), tone: "text-danger-400" };
      default:
        return null;
    }
  })();
  const canChoose = shown.kind === "noFolder" || shown.kind === "noLog" || shown.kind === "reading";

  return (
    // O estado do log fica dentro do mesmo cartão da opção, e não solto entre as opções.
    <div className="flex flex-col rounded-[10px] bg-base-850">
      <ToggleRow label={t("poe2.campLogToggle")} description={t("poe2.campLogHint")} checked={on} onChange={setOn} />
      {on && (status || canChoose) ? (
        <div className="-mt-1 flex flex-wrap items-center gap-2 px-4 pb-3">
          {status ? (
            <p role="status" className={`text-xs ${status.tone}`}>
              {status.text}
            </p>
          ) : null}
          {canChoose ? (
            <Button variant="outline" size="sm" onClick={() => void check(true)}>
              {t("poe2.campLogChoose")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
