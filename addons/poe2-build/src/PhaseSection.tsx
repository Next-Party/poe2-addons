import { desktopGameFiles } from "@shared/host/desktop";
import { useT } from "@shared/i18n";
import { locateLog, type LogState } from "@shared/lib/poe2-log";
import { Button } from "@shared/ui/Button";
import clsx from "clsx";
import { useCallback, useEffect, useState } from "react";
import { useBuildCharacter, useCharacterLevel } from "./build-store";
import { type BuildPhases, type PhaseEntry, phaseFor } from "./pob";
import { levelText, PhaseView, rangeText } from "./PhaseView";

/** Onde o log do jogo está; fora do app, nada. */
function useLogPlace(): { state: LogState | "outside" | null; choose: () => void } {
  const [state, setState] = useState<LogState | "outside" | null>(null);
  const check = useCallback(async (choose: boolean) => {
    const files = desktopGameFiles();
    if (!files) return setState("outside");
    try {
      setState((await locateLog(files, choose)).state);
    } catch {
      setState({ kind: "noFolder" });
    }
  }, []);
  useEffect(() => void check(false), [check]);
  return { state, choose: () => void check(true) };
}

/** Uma lista de fases (árvores, gemas ou itens), com a de agora marcada. */
function PhaseList({ title, list, current }: { title: string; list: readonly PhaseEntry[]; current: PhaseEntry | null }) {
  const t = useT();
  if (list.length < 2) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <h4 className="text-xs font-semibold text-ink-300">{title}</h4>
      <ol className="flex flex-col text-xs">
        {list.map((entry, index) => (
          <li key={`${entry.title}-${index}`} className={clsx("flex justify-between gap-2", entry === current ? "text-accent-300" : "text-ink-400")}>
            <span className="truncate">{entry.title}</span>
            <span className="shrink-0">{entry === current ? t("poe2.phaseNow") : rangeText(t, entry) || t("poe2.phaseNoRange")}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * A fase da build na interface: o nível do personagem (do log do jogo ou digitado), o que usar nele e todas as fases do
 * código, para a pessoa conferir se os títulos dizem o nível certo.
 */
export function PhaseSection({ phases }: { phases: BuildPhases }) {
  const t = useT();
  const [level, setLevel] = useCharacterLevel();
  const { character, seen, choose } = useBuildCharacter();
  const log = useLogPlace();
  const [typed, setTyped] = useState("");
  const value = level?.level ?? null;

  const saveTyped = () => {
    const number = Number(typed);
    if (Number.isInteger(number) && number >= 1 && number <= 100) setLevel({ level: number, from: "manual", at: Date.now() });
    setTyped("");
  };

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-ink-100">{t("poe2.phaseTitle")}</h2>
      <p className="max-w-2xl text-sm text-ink-400">{t("poe2.phaseIntro")}</p>

      <div className="flex flex-wrap items-end gap-3">
        <p className="text-sm text-ink-200">{level ? levelText(t, level) : t("poe2.phaseNoLevel")}</p>
        {Object.keys(seen).length > 0 ? (
          <label className="flex items-center gap-2 text-xs text-ink-300">
            {t("poe2.phaseCharacter")}
            <select
              value={character ?? ""}
              onChange={(event) => {
                const name = event.target.value || null;
                choose(name);
                // O nível do escolhido, que o log já mostrou (a página que grava não recebe o aviso do armazenamento).
                const entry = name ? seen[name] : null;
                if (name && entry) setLevel({ level: entry.level, character: name, className: entry.className, from: "log", at: entry.at });
              }}
              className="h-8 rounded-md bg-base-800 px-2 text-sm text-ink-100 ring-1 ring-line ring-inset focus:ring-accent-500"
            >
              <option value="">{t("poe2.phaseCharacterLast")}</option>
              {Object.entries(seen)
                .sort((a, b) => b[1].at - a[1].at)
                .map(([name, entry]) => (
                  <option key={name} value={name}>
                    {t("poe2.phaseCharacterOption", { name, cls: entry.className, level: entry.level })}
                  </option>
                ))}
            </select>
          </label>
        ) : null}
        <label className="flex items-center gap-2 text-xs text-ink-300">
          {t("poe2.phaseLevelInput")}
          <input
            type="number"
            min={1}
            max={100}
            value={typed}
            placeholder={value ? String(value) : "1"}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") saveTyped();
            }}
            onBlur={() => typed && saveTyped()}
            className="h-8 w-20 rounded-md bg-base-800 px-2 text-sm text-ink-100 ring-1 ring-line ring-inset focus:ring-accent-500"
          />
        </label>
      </div>
      {log.state === "outside" ? <p className="text-xs text-ink-500">{t("poe2.phaseLogOutside")}</p> : null}
      {log.state && log.state !== "outside" ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <p className={log.state.kind === "reading" ? "text-success-400" : "text-warning-400"}>
            {log.state.kind === "reading"
              ? t("poe2.campLogReading", { folder: log.state.folder })
              : log.state.kind === "noLog"
                ? t("poe2.campLogNoLog", { folder: log.state.folder })
                : t("poe2.campLogNoFolder")}
          </p>
          <Button variant="outline" size="sm" onClick={log.choose}>
            {t("poe2.campLogChoose")}
          </Button>
        </div>
      ) : null}

      {value ? (
        <div className="rounded-panel bg-base-900 p-4 ring-1 ring-accent-500">
          <PhaseView phases={phases} level={value} />
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <PhaseList title={t("poe2.phaseTree")} list={phases.trees} current={value ? phaseFor(phases.trees, value) : null} />
        <PhaseList title={t("poe2.phaseGems")} list={phases.skills} current={value ? phaseFor(phases.skills, value) : null} />
        <PhaseList title={t("poe2.phaseItems")} list={phases.items} current={value ? phaseFor(phases.items, value) : null} />
      </div>
    </section>
  );
}
