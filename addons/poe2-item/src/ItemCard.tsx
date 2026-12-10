import { Change, Price, Sparkline, useAmountFormat } from "@shared/components/Poe2Bits";
import { FlagIcon } from "@shared/ui/icons";
import { type MessageKey, useT } from "@shared/i18n";
import { DIVINE, useLeague, useLeagueFile, useNameIndex } from "@shared/lib/poe2-data";
import { type ModLine, parseItem, type PoeItem, type Rarity } from "@shared/lib/poe2-item";
import clsx from "clsx";
import { useMemo } from "react";
import { dangerousMods, itemKind, tradeUrl } from "./item";
import { useDanger } from "./item-store";

const RARITY_CLASS: Record<Rarity, string> = {
  Normal: "text-rarity-normal",
  Magic: "text-rarity-magic",
  Rare: "text-rarity-rare",
  Unique: "text-rarity-unique",
  Currency: "text-rarity-currency",
  Gem: "text-rarity-gem",
  Other: "text-ink-100",
};

const KIND_NAMES: Partial<Record<ModLine["kind"], MessageKey>> = {
  implicit: "poe2.itemImplicit",
  enchant: "poe2.itemEnchant",
  rune: "poe2.itemRune",
  desecrated: "poe2.itemDesecrated",
  fractured: "poe2.itemFractured",
};

/**
 * O item copiado: o nome na cor da raridade e, conforme o tipo, o valor do câmbio, os mods do waystone conferidos com
 * a lista de perigo (com o botão de marcar em cada um) ou a busca no site oficial. Serve ao painel e à interface.
 */
/**
 * `chart` e `stats` escolhem o gráfico do câmbio e os atributos do mapa (o painel deixa a pessoa escolher); sem eles,
 * valem pelo `compact`.
 */
export function ItemCard({ text, compact = false, chart = !compact, stats = !compact }: { text: string; compact?: boolean; chart?: boolean; stats?: boolean }) {
  const t = useT();
  const item = useMemo(() => parseItem(text), [text]);
  const nameIndex = useNameIndex();
  if (!item) return <p className="text-ink-400">{t("poe2.itemNotItem")}</p>;
  const exchangeId = nameIndex?.(item) ?? null;
  const kind = itemKind(item, exchangeId);
  return (
    <div className={clsx("flex flex-col", compact ? "gap-1.5" : "gap-3")}>
      <ItemTitle item={item} />
      {kind === "exchange" ? <ExchangeValue id={exchangeId!} item={item} chart={chart} /> : null}
      {kind === "map" ? <MapMods item={item} showStats={stats} /> : null}
      {kind === "trade" ? <TradeInfo item={item} compact={compact} /> : null}
      {kind === "other" ? <p className="text-ink-400">{t("poe2.itemNoPrice")}</p> : null}
    </div>
  );
}

function ItemTitle({ item }: { item: PoeItem }) {
  const t = useT();
  return (
    <div>
      {item.name ? <p className={clsx("font-display font-semibold", RARITY_CLASS[item.rarity])}>{item.name}</p> : null}
      <p className={clsx(item.name ? "text-ink-200" : clsx("font-display font-semibold", RARITY_CLASS[item.rarity]))}>{item.baseType}</p>
      <p className="text-[11px] text-ink-500">
        {[item.itemClass, item.itemLevel !== null ? t("poe2.itemLevel", { level: item.itemLevel }) : null, item.corrupted ? t("poe2.itemCorrupted") : null].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}

function ExchangeValue({ id, item, chart }: { id: string; item: PoeItem; chart: boolean }) {
  const t = useT();
  const format = useAmountFormat();
  const { league } = useLeague();
  const { data: file, isError } = useLeagueFile(league?.slug ?? null);
  if (isError) return <p className="text-danger-400">{t("poe2.cxFailed")}</p>;
  if (!file) return <p className="text-ink-400">{t("poe2.loading")}</p>;
  const summary = file.items[id];
  if (!summary) return <p className="text-ink-400">{t("poe2.itemNoTrades", { league: file.league })}</p>;
  const count = item.stack?.size ?? 1;
  // O próprio Divine vai em Exalted ("1 div" não diz nada).
  const divine = id === DIVINE ? null : file.anchors.divine;
  return (
    <div className="flex flex-col gap-1">
      <p className="flex flex-wrap items-baseline gap-x-2 text-ink-100">
        <Price ex={summary.ex} divine={divine} className="text-base font-semibold" />
        <span className="text-ink-400">{t("poe2.itemEach")}</span>
        <Change value={summary.change24} />
      </p>
      {count > 1 ? (
        <p className="text-ink-200">
          {t("poe2.itemStackTotal", { count: format(count) })} <Price ex={summary.ex * count} divine={divine} className="font-semibold text-ink-100" />
        </p>
      ) : null}
      {chart ? <Sparkline values={summary.hist} width={260} height={40} label={t("poe2.cxChartLabel", { name: item.baseType })} /> : null}
      <p className="text-[11px] text-ink-500">{t("poe2.itemExchangeNote", { league: file.league, count: format(summary.vol24) })}</p>
    </div>
  );
}

function MapMods({ item, showStats }: { item: PoeItem; showStats: boolean }) {
  const t = useT();
  const { danger, toggle } = useDanger();
  const hits = dangerousMods(item.mods, danger);
  const stats = ["Monster Pack Size", "Magic Monsters", "Rare Monsters", "Item Rarity", "Item Quantity", "Revives Available"].filter((name) => item.properties[name]);
  return (
    <div className="flex flex-col gap-1.5">
      {danger.length > 0 ? (
        <p className={clsx("font-semibold", hits.length > 0 ? "text-danger-400" : "text-success-400")}>
          {hits.length > 0 ? t("poe2.mapDanger", { count: hits.length }) : t("poe2.mapSafe")}
        </p>
      ) : null}
      {stats.length > 0 && showStats ? (
        <p className="text-[11px] text-ink-400">{stats.map((name) => `${name}: ${item.properties[name]!.replace(/\s*\(augmented\)/, "")}`).join(" · ")}</p>
      ) : null}
      {item.mods.length === 0 ? <p className="text-ink-400">{item.identified ? t("poe2.mapNoMods") : t("poe2.mapUnidentified")}</p> : null}
      <ul className="flex flex-col">
        {item.mods.map((mod) => {
          const marked = danger.includes(mod.template);
          return (
            <li key={`${mod.kind}:${mod.text}`} className="flex items-center justify-between gap-2">
              <span className={clsx("py-0.5", marked ? "font-semibold text-danger-400" : "text-rarity-magic")}>{mod.text}</span>
              <button
                type="button"
                aria-pressed={marked}
                onClick={() => toggle(mod.template)}
                title={t(marked ? "poe2.mapUnmark" : "poe2.mapMark")}
                aria-label={`${t(marked ? "poe2.mapUnmark" : "poe2.mapMark")}: ${mod.text}`}
                className="grid size-6 shrink-0 place-items-center rounded text-ink-500 hover:bg-base-800 hover:text-ink-200 aria-pressed:text-danger-400"
              >
                <FlagIcon size={14} fill={marked ? "currentColor" : "none"} />
              </button>
            </li>
          );
        })}
      </ul>
      {/* Sem lista ainda, a frase só ensina a marcar: discreta e depois dos mods. */}
      {danger.length === 0 && item.mods.length > 0 ? <p className="text-[11px] text-ink-500">{t("poe2.mapNoList")}</p> : null}
    </div>
  );
}

function TradeInfo({ item, compact }: { item: PoeItem; compact: boolean }) {
  const t = useT();
  const { league } = useLeague();
  const url = league ? tradeUrl(item, league.league) : null;
  return (
    <div className="flex flex-col gap-1.5">
      {item.mods.length > 0 ? (
        <ul className="flex flex-col">
          {item.mods.map((mod) => (
            <li key={`${mod.kind}:${mod.text}`} className={clsx(mod.kind === "explicit" ? "text-rarity-magic" : "text-ink-300")}>
              {mod.text}
              {KIND_NAMES[mod.kind] ? <span className="ml-1 text-[11px] text-ink-500">({t(KIND_NAMES[mod.kind]!)})</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-ink-400">{t(compact ? "poe2.itemNoPublicPriceShort" : "poe2.itemNoPublicPrice")}</p>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="self-start rounded-md bg-accent-500 px-3 py-1.5 text-xs font-semibold text-on-accent hover:bg-accent-400">
          {t("poe2.itemOpenTrade")}
        </a>
      ) : (
        <p className="text-[11px] text-ink-500">{t("poe2.itemNoTradeLink")}</p>
      )}
    </div>
  );
}
