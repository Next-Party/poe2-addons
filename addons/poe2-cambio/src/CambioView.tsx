import { Change, LeaguePicker, Price, Sparkline, useAmountFormat } from "@shared/components/Poe2Bits";
import { type MessageKey, useT } from "@shared/i18n";
import { dateTimeFormat } from "@shared/i18n/intl";
import { CHAOS, DIVINE, EXALTED, THIN_VOLUME } from "@shared/lib/poe2-cx";
import { useItemNames, useLeague, useLeagueFile } from "@shared/lib/poe2-data";
import { Spinner } from "@shared/ui/Spinner";
import clsx from "clsx";
import { useMemo, useState } from "react";
import { CATEGORIES, type Category, convert, type CxRow, filterRows, rowsOf, type SortKey, sortRows } from "./cambio";
import { useFavorites } from "./favorites";

const CATEGORY_NAMES: Record<Category, MessageKey> = {
  all: "poe2.cxAll",
  currency: "poe2.cxCurrency",
  omen: "poe2.cxOmen",
  rune: "poe2.cxRune",
  gem: "poe2.cxGem",
  fragment: "poe2.cxFragment",
};

const SORT_NAMES: Record<SortKey, MessageKey> = { value: "poe2.cxSortValue", volume: "poe2.cxSortVolume", change: "poe2.cxSortChange", name: "poe2.cxSortName" };

/** As linhas do câmbio na liga escolhida, com o valor do Divine para escrever os preços. */
export function useCambio() {
  const { league, isError: leaguesFailed } = useLeague();
  const { data: file, isError: fileFailed } = useLeagueFile(league?.slug ?? null);
  const { data: names } = useItemNames();
  const rows = useMemo(() => (file && names ? rowsOf(file, names.items) : null), [file, names]);
  const byId = useMemo(() => new Map((rows ?? []).map((row) => [row.id, row])), [rows]);
  return { league, file, rows, byId, divine: file?.anchors.divine ?? null, failed: leaguesFailed || fileFailed };
}

/** A hora dos dados, no idioma em uso. */
export function UpdatedAt({ hour }: { hour: number }) {
  const t = useT();
  const when = dateTimeFormat({ day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date((hour + 3600) * 1000));
  return <span className="text-xs text-ink-500">{t("poe2.cxUpdated", { when })}</span>;
}

/** A tela inteira do câmbio: abas, busca, ordem, a tabela e o item escolhido com o gráfico e a calculadora. */
export function CambioView() {
  const t = useT();
  const { file, rows, byId, divine, failed } = useCambio();
  const [category, setCategory] = useState<Category | "favorites">("all");
  const { favorites, isFavorite, toggle } = useFavorites();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("volume");
  const [selected, setSelected] = useState<string>(DIVINE);
  const shown = useMemo(() => {
    if (!rows) return [];
    const pool = category === "favorites" ? rows.filter((row) => favorites.includes(row.id)) : rows;
    return sortRows(filterRows(pool, category === "favorites" ? "all" : category, search), sort);
  }, [rows, category, search, sort, favorites]);
  const chosen = byId.get(selected) ?? shown[0] ?? null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink-100">{t("poe2.cxTitle")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">{t("poe2.cxIntro")}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <LeaguePicker />
          {file ? <UpdatedAt hour={file.hour} /> : null}
        </div>
      </header>

      {failed ? <p className="text-sm text-danger-400">{t("poe2.cxFailed")}</p> : null}
      {!rows && !failed ? <Spinner /> : null}

      {rows ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <section className="flex min-w-0 flex-col gap-3">
            <div role="tablist" aria-label={t("poe2.cxCategories")} className="flex flex-wrap gap-1">
              <button
                type="button"
                role="tab"
                aria-selected={category === "favorites"}
                onClick={() => setCategory("favorites")}
                className="rounded-md px-3 py-1.5 text-xs font-semibold text-ink-300 hover:bg-base-800 aria-selected:bg-base-700 aria-selected:text-ink-100"
              >
                ★ {t("poe2.cxFavorites", { count: favorites.length })}
              </button>
              {CATEGORIES.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={category === id}
                  onClick={() => setCategory(id)}
                  className="rounded-md px-3 py-1.5 text-xs font-semibold text-ink-300 hover:bg-base-800 aria-selected:bg-base-700 aria-selected:text-ink-100"
                >
                  {t(CATEGORY_NAMES[id])}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("poe2.cxSearch")}
                aria-label={t("poe2.cxSearch")}
                className="h-9 min-w-56 flex-1 rounded-md bg-base-800 px-3 text-sm text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500"
              />
              <label className="flex items-center gap-2 text-xs text-ink-400">
                {t("poe2.cxSortBy")}
                <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)} className="h-9 rounded-md bg-base-800 px-2 text-xs text-ink-100 ring-1 ring-line ring-inset">
                  {(Object.keys(SORT_NAMES) as SortKey[]).map((key) => (
                    <option key={key} value={key}>
                      {t(SORT_NAMES[key])}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {category === "favorites" && favorites.length === 0 ? <p className="py-6 text-sm text-ink-400">{t("poe2.cxFavoritesEmpty")}</p> : null}
            {category !== "favorites" || favorites.length > 0 ? (
              <CambioTable rows={shown} divine={divine} selected={chosen?.id ?? null} onSelect={setSelected} isFavorite={isFavorite} onToggleFavorite={toggle} />
            ) : null}
          </section>
          {chosen ? <CambioDetail row={chosen} byId={byId} divine={divine} favorite={isFavorite(chosen.id)} onToggleFavorite={() => toggle(chosen.id)} /> : null}
        </div>
      ) : null}
    </div>
  );
}

/** A estrela que marca o item como favorito. */
export function FavoriteStar({ on, name, onToggle, className }: { on: boolean; name: string; onToggle: () => void; className?: string }) {
  const t = useT();
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={t(on ? "poe2.cxUnfavorite" : "poe2.cxFavorite", { name })}
      title={t(on ? "poe2.cxUnfavorite" : "poe2.cxFavorite", { name })}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      className={clsx("leading-none hover:text-accent-400", on ? "text-accent-400" : "text-ink-500", className)}
    >
      {on ? "★" : "☆"}
    </button>
  );
}

function CambioTable({
  rows,
  divine,
  selected,
  onSelect,
  isFavorite,
  onToggleFavorite,
}: {
  rows: readonly CxRow[];
  divine: number | null;
  selected: string | null;
  onSelect: (id: string) => void;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
}) {
  const t = useT();
  const format = useAmountFormat();
  if (rows.length === 0) return <p className="py-6 text-sm text-ink-400">{t("poe2.cxEmpty")}</p>;
  return (
    <div className="overflow-hidden rounded-panel ring-1 ring-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-base-900 text-xs text-ink-400">
          <tr>
            <th className="px-3 py-2 font-medium">{t("poe2.cxItem")}</th>
            <th className="px-3 py-2 text-right font-medium">{t("poe2.cxValue")}</th>
            <th className="px-3 py-2 text-right font-medium">{t("poe2.cx24h")}</th>
            <th className="hidden px-3 py-2 font-medium sm:table-cell">{t("poe2.cxLastDay")}</th>
            <th className="hidden px-3 py-2 text-right font-medium md:table-cell">{t("poe2.cxTraded")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 300).map((row) => (
            <tr
              key={row.id}
              onClick={() => onSelect(row.id)}
              aria-selected={row.id === selected}
              className="cursor-pointer border-t border-line odd:bg-[var(--ui-row-alt)] hover:bg-base-800 aria-selected:bg-base-700"
            >
              <td className="px-3 py-1.5">
                <span className="flex items-center gap-2">
                  <FavoriteStar on={isFavorite(row.id)} name={row.name} onToggle={() => onToggleFavorite(row.id)} />
                  <button type="button" onClick={() => onSelect(row.id)} className="text-left text-rarity-currency hover:underline">
                    {row.name}
                  </button>
                </span>
              </td>
              <td className="px-3 py-1.5 text-right text-ink-100">
                {/* O próprio Divine vai em Exalted ("1 div" não diz nada). */}
                <Price ex={row.ex} divine={row.id === DIVINE ? null : divine} className={clsx(row.vol24 < THIN_VOLUME && "text-ink-400")} />
                {row.vol24 < THIN_VOLUME ? (
                  <span className="ml-1 text-[10px] text-warning-400" title={t("poe2tools.cxThin")}>
                    {t("poe2tools.cxThinShort")}
                  </span>
                ) : null}
              </td>
              <td className="px-3 py-1.5 text-right">
                <Change value={row.change24} />
              </td>
              <td className="hidden px-3 py-1.5 sm:table-cell">
                <Sparkline values={row.hist} label={t("poe2.cxChartLabel", { name: row.name })} />
              </td>
              <td className="hidden px-3 py-1.5 text-right text-ink-400 tabular-nums md:table-cell">{format(row.vol24)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 300 ? <p className="border-t border-line px-3 py-2 text-xs text-ink-500">{t("poe2.cxMore", { count: rows.length - 300 })}</p> : null}
    </div>
  );
}

/** O item escolhido: o valor nas três moedas, os gráficos de 24 horas e 7 dias e a calculadora. */
export function CambioDetail({
  row,
  byId,
  divine,
  favorite,
  onToggleFavorite,
}: {
  row: CxRow;
  byId: ReadonlyMap<string, CxRow>;
  divine: number | null;
  favorite: boolean;
  onToggleFavorite: () => void;
}) {
  const t = useT();
  const format = useAmountFormat();
  const [amount, setAmount] = useState("1");
  const quantity = Number(amount.replace(",", "."));
  const targets = [
    { id: EXALTED, label: "Exalted Orb" },
    { id: DIVINE, label: "Divine Orb" },
    { id: CHAOS, label: "Chaos Orb" },
  ].filter((target) => target.id !== row.id);

  return (
    <aside className="flex flex-col gap-3 self-start rounded-panel bg-base-900 p-4 ring-1 ring-line">
      <div>
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-rarity-currency">
          <FavoriteStar on={favorite} name={row.name} onToggle={onToggleFavorite} />
          {row.name}
        </h2>
        <p className="text-sm text-ink-100">
          <Price ex={row.ex} divine={row.id === DIVINE ? null : divine} /> <Change value={row.change24} className="ml-1 text-xs" />
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-ink-400">{t("poe2.cxLastDay")}</span>
        <Sparkline values={row.hist} width={280} height={56} label={t("poe2.cxChartLabel", { name: row.name })} />
        <span className="mt-1 text-xs text-ink-400">{t("poe2.cxLastWeek")}</span>
        <Sparkline values={row.week} width={280} height={40} label={t("poe2.cxWeekLabel", { name: row.name })} />
        <span className="text-xs text-ink-500">{t("poe2.cxTradedDay", { count: format(row.vol24) })}</span>
        {row.lo !== undefined && row.hi !== undefined && row.lo !== row.hi ? (
          <span className="text-xs text-ink-400">
            {t("poe2tools.cxRange")} <Price ex={row.lo} divine={row.id === DIVINE ? null : divine} /> – <Price ex={row.hi} divine={row.id === DIVINE ? null : divine} />
          </span>
        ) : null}
        {row.stock ? <span className="text-xs text-ink-400">{t("poe2tools.cxStock", { count: format(row.stock) })}</span> : null}
        {row.vol24 < THIN_VOLUME ? <span className="text-xs text-warning-400">{t("poe2tools.cxThin")}</span> : null}
      </div>
      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <label className="flex items-center gap-2 text-xs text-ink-400">
          {t("poe2.cxCalc")}
          <input
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="h-8 w-24 rounded-md bg-base-800 px-2 text-right text-sm text-ink-100 tabular-nums ring-1 ring-line ring-inset focus:ring-accent-500"
          />
          <span className="truncate text-ink-200">{row.name}</span>
        </label>
        <ul className="flex flex-col gap-1 text-sm">
          {targets.map((target) => {
            const value = convert(quantity, row.ex, byId.get(target.id)?.ex ?? (target.id === EXALTED ? 1 : undefined));
            return (
              <li key={target.id} className="flex justify-between gap-2">
                <span className="text-ink-400">{target.label}</span>
                <span className="text-ink-100 tabular-nums">{value === null ? "–" : format(value)}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <p className={clsx("text-[11px] leading-snug text-ink-500")}>{t("poe2.cxHow")}</p>
    </aside>
  );
}
