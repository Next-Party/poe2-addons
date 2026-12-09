import { useT } from "@shared/i18n";
import clsx from "clsx";
import { connectionNames, type Step } from "./campaign";

/** Uma área: ato, nível, waypoint, chefes, para onde leva e a nota da pessoa. */
export function ZoneCard({ step, steps, note, compact = false }: { step: Step; steps: readonly Step[]; note?: string; compact?: boolean }) {
  const t = useT();
  const links = connectionNames(step, steps);
  const next = steps[step.index + 1];
  return (
    <div className={clsx("flex flex-col", compact ? "gap-0.5" : "gap-1.5")}>
      <p className="text-[11px] text-ink-500">
        {t("poe2.campAct", { act: step.act })} · {t("poe2.campStep", { step: step.index + 1, total: steps.length })}
      </p>
      <p className={clsx("font-display font-semibold text-accent-300", compact ? "text-sm" : "text-lg")}>{step.name}</p>
      <p className="flex flex-wrap gap-x-3 text-ink-300">
        <span>{t("poe2.campLevel", { level: step.level })}</span>
        {step.town ? <span className="text-success-400">{t("poe2.campTown")}</span> : null}
        {step.waypoint && !step.town ? <span>{t("poe2.campWaypoint")}</span> : null}
        {step.bosses > 0 ? <span className="text-warning-400">{t("poe2.campBosses", { count: step.bosses })}</span> : null}
      </p>
      {links.length > 0 && !compact ? <p className="text-ink-400">{t("poe2.campLinks", { names: links.join(", ") })}</p> : null}
      {next ? (
        <p className="text-ink-400">
          {t("poe2.campNext")} <span className="text-ink-200">{next.name}</span>
          <span className="text-ink-500"> ({t("poe2.campLevel", { level: next.level })})</span>
        </p>
      ) : null}
      {note ? <p className="whitespace-pre-wrap rounded bg-base-800 px-2 py-1 text-ink-100">{note}</p> : null}
    </div>
  );
}
