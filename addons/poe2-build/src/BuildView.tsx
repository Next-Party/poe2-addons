import { useAmountFormat } from "@shared/components/Poe2Bits";
import { type MessageKey, useT } from "@shared/i18n";
import clsx from "clsx";
import type { BuildItem, BuildSummary } from "./pob";
import { SHOWN_STATS } from "./pob";

const STAT_NAMES: Record<(typeof SHOWN_STATS)[number], MessageKey> = {
  Life: "poe2.statLife",
  EnergyShield: "poe2.statEnergyShield",
  Mana: "poe2.statMana",
  Spirit: "poe2.statSpirit",
  CombinedDPS: "poe2.statDps",
  TotalDPS: "poe2.statDps",
  Armour: "poe2.statArmour",
  Evasion: "poe2.statEvasion",
  FireResist: "poe2.statFire",
  ColdResist: "poe2.statCold",
  LightningResist: "poe2.statLightning",
  ChaosResist: "poe2.statChaos",
};

export const RARITY_CLASS: Record<BuildItem["rarity"], string> = {
  NORMAL: "text-rarity-normal",
  MAGIC: "text-rarity-magic",
  RARE: "text-rarity-rare",
  UNIQUE: "text-rarity-unique",
  RELIC: "text-rarity-unique",
};

/** "Deadeye (Ranger) nível 92". */
export function BuildHeadline({ build, className }: { build: BuildSummary; className?: string }) {
  const t = useT();
  return (
    <span className={className}>
      {t("poe2.buildHeadline", { cls: build.asc ? `${build.asc} (${build.cls})` : build.cls, level: build.level })}
    </span>
  );
}

/** A build inteira: números, grupos de gemas e itens equipados. */
export function BuildView({ build }: { build: BuildSummary }) {
  const t = useT();
  const format = useAmountFormat();
  const stats = SHOWN_STATS.filter((name) => build.stats[name] !== undefined && !(name === "TotalDPS" && build.stats.CombinedDPS !== undefined));
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-ink-200">
        <BuildHeadline build={build} className="font-display font-semibold text-ink-100" />
        {build.main ? <span className="text-ink-400"> · {build.main}</span> : null}
        {build.nodes > 0 ? <span className="text-ink-500"> · {t("poe2.buildNodes", { count: build.nodes })}</span> : null}
      </p>
      {stats.length > 0 ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 sm:grid-cols-4">
          {stats.map((name) => (
            <div key={name} className="flex justify-between gap-2">
              <dt className="text-ink-400">{t(STAT_NAMES[name])}</dt>
              <dd className="text-ink-100 tabular-nums">
                {format(build.stats[name]!)}
                {name.endsWith("Resist") ? "%" : ""}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {build.skills.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold text-ink-300">{t("poe2.buildSkills")}</h3>
          {build.skills.map((skill, index) => (
            <div key={`${skill.label}-${index}`} className={clsx("rounded px-2 py-1 ring-1 ring-line", skill.main && "ring-accent-500")}>
              {skill.label ? <p className="text-[11px] text-ink-500">{skill.label}</p> : null}
              <p className="flex flex-wrap gap-x-2">
                {skill.gems.map((gem, gemIndex) => (
                  <span key={`${gem.name}-${gemIndex}`} className={gemIndex === 0 ? "text-rarity-gem" : "text-ink-200"}>
                    {gem.name}
                    <span className="text-ink-500"> {gem.level}</span>
                  </span>
                ))}
              </p>
            </div>
          ))}
        </div>
      ) : null}
      {build.items.length > 0 ? (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold text-ink-300">{t("poe2.buildItems")}</h3>
          <ul className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
            {build.items.map((item) => (
              <li key={item.slot} className="flex gap-2">
                <span className="w-24 shrink-0 truncate text-ink-500">{item.slot}</span>
                <span className={clsx("truncate", RARITY_CLASS[item.rarity])}>{item.name === item.base ? item.base : `${item.name}, ${item.base}`}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
