import type { EveLocale } from "@shared/host";
import { useLocale, useT, type Translator } from "@shared/i18n";
import type { ZoneReward } from "@shared/lib/poe2-data";
import clsx from "clsx";
import { connectionNames, shownLevel, type Step } from "./campaign";

/** Uma recompensa permanente no idioma de quem usa. */
export function rewardText(t: Translator, reward: ZoneReward, locale: EveLocale): string {
  switch (reward.kind) {
    case "weaponSet":
      return t("poe2.campRewardWeaponSet", { amount: reward.amount });
    case "spirit":
      return t("poe2.campRewardSpirit", { amount: reward.amount });
    case "ascendancy":
      return t("poe2.campRewardAscendancy", { amount: reward.amount });
    case "life":
      return t("poe2.campRewardLife", { amount: reward.amount });
    case "mana":
      return t("poe2.campRewardMana", { amount: reward.amount });
    case "resist": {
      const key =
        reward.element === "fire"
          ? "poe2.campResistFire"
          : reward.element === "cold"
            ? "poe2.campResistCold"
            : reward.element === "lightning"
              ? "poe2.campResistLightning"
              : reward.element === "chaos"
                ? "poe2.campResistChaos"
                : "poe2.campResistElemental";
      return t(key, { amount: reward.amount });
    }
    case "other":
      return reward.text[locale] ?? reward.text.en ?? "";
  }
}

/** "Ato 2" ou "Interlúdio 1". */
export const actLabel = (t: Translator, step: Pick<Step, "act" | "interlude">): string =>
  step.interlude ? t("poe2.campInterlude", { number: step.interlude }) : t("poe2.campAct", { act: step.act });

/** O nível ao lado de um nome, ou "cidade". */
export function levelText(t: Translator, step: Pick<Step, "town" | "level">): string {
  const level = shownLevel(step);
  return level === null ? t("poe2.campTown") : t("poe2.campLevel", { level });
}

/** Uma área: ato, nível, waypoint, chefes, recompensas, dica, para onde leva, a próxima e a nota da pessoa. */
export function ZoneCard({ step, steps, note, compact = false }: { step: Step; steps: readonly Step[]; note?: string; compact?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const next = steps[step.index + 1];
  // "Leva a" só quando diz algo além da próxima área da rota.
  const links = connectionNames(step, steps);
  const showLinks = links.length > 0 && !(links.length === 1 && links[0] === next?.name);
  const level = shownLevel(step);
  const tip = step.tip?.[locale] ?? step.tip?.en;
  return (
    <div className={clsx("flex flex-col", compact ? "gap-0.5" : "gap-1.5")}>
      <p className="text-[11px] text-ink-500">
        {actLabel(t, step)} · {t("poe2.campStep", { step: step.index + 1, total: steps.length })}
      </p>
      <p className={clsx("font-display font-semibold text-accent-300", compact ? "text-sm" : "text-lg")}>{step.name}</p>
      <p className="flex flex-wrap gap-x-3 text-ink-300">
        {level !== null ? <span>{t("poe2.campLevel", { level })}</span> : null}
        {step.town ? <span className="text-ink-100">{t("poe2.campTown")}</span> : null}
        {step.waypoint && !step.town ? <span>{t("poe2.campWaypoint")}</span> : null}
        {step.optional ? <span className="text-ink-500">{t("poe2.campOptional")}</span> : null}
        {step.bosses > 0 && !step.bossNames?.length ? <span className="text-warning-400">{t("poe2.campBosses", { count: step.bosses })}</span> : null}
      </p>
      {step.bossNames?.length ? <p className="text-warning-400">{t("poe2.campBossNames", { names: step.bossNames.join(", ") })}</p> : null}
      {step.rewards?.length ? (
        <ul className="flex flex-wrap gap-1" aria-label={t("poe2.campRewards")}>
          {step.rewards.map((reward, index) => (
            <li key={index} className="rounded bg-base-800 px-1.5 py-0.5 text-accent-300">
              ★ {rewardText(t, reward, locale)}
            </li>
          ))}
        </ul>
      ) : null}
      {tip && !compact ? <p className="text-ink-300">{tip}</p> : null}
      {showLinks && !compact ? <p className="text-ink-400">{t("poe2.campLinks", { names: links.join(", ") })}</p> : null}
      {next ? (
        <p className="text-ink-400">
          {t("poe2.campNext")} <span className="text-ink-200">{next.name}</span>
          <span className="text-ink-500"> ({levelText(t, next)})</span>
          {next.optional ? <span className="text-ink-500"> · {t("poe2.campOptional")}</span> : null}
          {next.rewards?.length ? <span className="block text-accent-300">★ {next.rewards.map((reward) => rewardText(t, reward, locale)).join(" · ")}</span> : null}
        </p>
      ) : null}
      {note ? <p className="whitespace-pre-wrap rounded bg-base-800 px-2 py-1 text-ink-100">{note}</p> : null}
    </div>
  );
}
