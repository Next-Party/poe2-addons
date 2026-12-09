import clsx from "clsx";
import { useLocale, useT } from "../i18n";
import { numberFormat } from "../i18n/intl";
import { priceParts, useLeague } from "../lib/poe2-data";

/* As peças que os addons do PoE2 repetem: o valor numa moeda, a variação, o gráfico curto, a liga e o aviso da GGG. */

/** 4 algarismos significativos até mil; acima, sem casa decimal e com separador. */
export function useAmountFormat(): (value: number) => string {
  const locale = useLocale();
  return (value) => {
    const abs = Math.abs(value);
    const options: Intl.NumberFormatOptions = abs >= 1000 ? { maximumFractionDigits: 0 } : abs >= 1 ? { maximumSignificantDigits: 4 } : { maximumSignificantDigits: 3 };
    return numberFormat(options, locale).format(value);
  };
}

/** O valor de um item: em Divine a partir de um Divine, senão em Exalted. */
export function Price({ ex, divine, className }: { ex: number; divine: number | null; className?: string }) {
  const t = useT();
  const format = useAmountFormat();
  const { amount, currency } = priceParts(ex, divine);
  return (
    <span className={clsx("tabular-nums", className)} title={t("poe2.priceExalted", { value: format(ex) })}>
      {format(amount)} <span className="text-ink-400">{t(currency === "divine" ? "poe2.divineShort" : "poe2.exaltedShort")}</span>
    </span>
  );
}

export function Change({ value, className }: { value: number | null; className?: string }) {
  const locale = useLocale();
  if (value === null) return <span className={clsx("text-ink-500", className)}>–</span>;
  const text = numberFormat({ style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }, locale).format(value);
  return <span className={clsx("tabular-nums", value > 0.005 ? "text-success-400" : value < -0.005 ? "text-danger-400" : "text-ink-400", className)}>{text}</span>;
}

/** O gráfico curto de uma série; os buracos (horas sem troca) não ligam os pontos. */
export function Sparkline({ values, width = 96, height = 24, className, label }: { values: readonly (number | null)[]; width?: number; height?: number; className?: string; label: string }) {
  const known = values.filter((value): value is number => value !== null);
  if (known.length < 2) return <span className={clsx("inline-block", className)} style={{ width, height }} aria-label={label} />;
  const min = Math.min(...known);
  const max = Math.max(...known);
  const span = max - min || 1;
  const step = values.length > 1 ? width / (values.length - 1) : width;
  let path = "";
  let open = false;
  values.forEach((value, index) => {
    if (value === null) {
      open = false;
      return;
    }
    const x = (index * step).toFixed(1);
    const y = (height - 2 - ((value - min) / span) * (height - 4)).toFixed(1);
    path += `${open ? "L" : "M"}${x} ${y} `;
    open = true;
  });
  return (
    <svg role="img" aria-label={label} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={clsx("text-accent-400", className)}>
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** A liga de todos os addons do PoE2: trocar aqui troca nos outros. */
export function LeaguePicker({ className }: { className?: string }) {
  const t = useT();
  const { league, leagues, choose } = useLeague();
  if (leagues.length === 0) return null;
  return (
    <label className={clsx("flex items-center gap-2 text-xs text-ink-400", className)}>
      {t("poe2.league")}
      <select
        value={league?.slug ?? ""}
        onChange={(event) => choose(event.target.value)}
        className="h-8 rounded-md bg-base-800 px-2 text-xs text-ink-100 ring-1 ring-line ring-inset focus:ring-accent-500"
      >
        {leagues.map((entry) => (
          <option key={entry.slug} value={entry.slug}>
            {entry.active ? entry.league : t("poe2.leagueEnded", { league: entry.league })}
          </option>
        ))}
      </select>
    </label>
  );
}

/** O aviso que a GGG pede a todo app público, com a tradução embaixo. */
export function GggNotice({ className }: { className?: string }) {
  const t = useT();
  return (
    <p className={clsx("text-[11px] leading-snug text-ink-500", className)}>
      This product isn't affiliated with or endorsed by Grinding Gear Games in any way. {t("poe2.gggNotice")}
    </p>
  );
}
