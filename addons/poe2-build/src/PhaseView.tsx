import { type Translator, useT } from "@shared/i18n";
import clsx from "clsx";
import type { CharacterLevel } from "./build-store";
import { RARITY_CLASS } from "./BuildView";
import { type BuildPhases, type PhaseEntry, phaseFor } from "./pob";
import { TreeChange } from "./TreeChange";

/** "12–24", "65+" ou nada, pela faixa do título. */
export function rangeText(t: Translator, entry: PhaseEntry): string {
  if (entry.min === null) return "";
  return entry.max !== null ? t("poe2.phaseRange", { min: entry.min, max: entry.max }) : t("poe2.phaseFrom", { min: entry.min });
}

/** De onde veio o nível: o personagem do log ou o que a pessoa digitou. `short` (o painel) diz só quem e o nível. */
export function levelText(t: Translator, level: CharacterLevel, short = false): string {
  if (level.from === "log" && level.character)
    return t(short ? "poe2.phaseLevelShortLog" : "poe2.phaseLevelLog", { name: level.character, cls: level.className ?? "", level: level.level });
  return t(short ? "poe2.phaseLevelShort" : "poe2.phaseLevelManual", { level: level.level });
}

/** O título de um bloco no painel sobre o jogo: pequeno, para o conteúdo vir antes. */
const PANEL_LABEL = "mt-1 text-[10px] font-semibold tracking-wide text-ink-500 uppercase";

/**
 * A fase da build num nível: a árvore, as gemas (o grupo principal inteiro e a gema principal dos outros) e os itens do
 * conjunto daquele nível. `compact` é o painel sobre o jogo.
 */
export function PhaseView({ phases, level, compact = false }: { phases: BuildPhases; level: number; compact?: boolean }) {
  const t = useT();
  const tree = phaseFor(phases.trees, level);
  const skills = phaseFor(phases.skills, level);
  const items = phaseFor(phases.items, level);
  const label = (entry: PhaseEntry | null) => (entry && entry.title && !entry.title.startsWith("#") ? entry.title : null);
  const main = skills?.skills.find((skill) => skill.main) ?? skills?.skills[0];
  const others = skills?.skills.filter((skill) => skill !== main) ?? [];
  const equipped = (items?.items ?? []).filter((item) => !compact || item.rarity === "UNIQUE" || item.rarity === "RELIC" || item.slot.startsWith("Weapon"));

  return (
    <div className={clsx("flex flex-col", compact ? "gap-1" : "gap-3 text-sm")}>
      {tree ? (
        <p>
          <span className="text-ink-400">{t("poe2.phaseTree")}: </span>
          <span className="text-ink-100">{label(tree) ?? t("poe2.phaseOnly")}</span>
          {tree.nodes > 0 ? <span className="text-ink-500"> · {t("poe2.buildNodes", { count: tree.nodes })}</span> : null}
        </p>
      ) : null}
      <TreeChange phases={phases} level={level} compact={compact} />
      {main ? (
        <div>
          <p className={compact ? PANEL_LABEL : "text-ink-400"}>
            {t("poe2.phaseGems")}
            {label(skills) ? <span className="font-normal normal-case"> · {label(skills)}</span> : null}
          </p>
          <p className="flex flex-wrap gap-x-2">
            {main.gems.map((gem, index) => (
              <span key={`${gem.name}-${index}`} className={index === 0 ? "text-rarity-gem" : "text-ink-200"}>
                {gem.name}
              </span>
            ))}
          </p>
          {others.length > 0 ? <p className="text-ink-400">{others.map((skill) => skill.gems[0]!.name).join(" · ")}</p> : null}
        </div>
      ) : null}
      {equipped.length > 0 ? (
        <div>
          <p className={compact ? PANEL_LABEL : "text-ink-400"}>
            {t("poe2.phaseItems")}
            {label(items) ? <span className="font-normal normal-case"> · {label(items)}</span> : null}
          </p>
          <ul className={clsx(!compact && "grid gap-x-4 sm:grid-cols-2")}>
            {equipped.map((item) => (
              <li key={item.slot} className="flex gap-2">
                {!compact ? <span className="w-24 shrink-0 truncate text-ink-500">{item.slot}</span> : null}
                <span className={clsx("truncate", RARITY_CLASS[item.rarity])}>{item.rarity === "UNIQUE" || item.rarity === "RELIC" ? item.name : item.base}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
