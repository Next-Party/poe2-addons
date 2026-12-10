import { GggNotice } from "@shared/components/Poe2Bits";
import { useLocale, useT } from "@shared/i18n";
import { onStorageChange } from "@shared/lib/storage-sync";
import { Spinner } from "@shared/ui/Spinner";
import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";
import { emotionsOf, HAVE_KEY, type Locale, readHave, type Recipe, searchRecipes, timesMakeable } from "./instill";
import { useInstill } from "./instill-data";

type Tab = "search" | "have";

const FIELD = "h-8 rounded-md bg-base-800 px-2 text-sm text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500";
/** A cor da emoção pelo tier, do mais comum ao mais raro. */
const TIER_CLASS = ["text-ink-300", "text-rarity-magic", "text-rarity-rare", "text-rarity-unique"];
const tierClass = (tier: number) => TIER_CLASS[Math.max(0, Math.min(TIER_CLASS.length - 1, Math.floor((tier - 1) / 3)))];

/** As emoções guardadas neste PC: o que a pessoa tem de cada uma. */
function useHave(): [Record<string, number>, (id: string, count: number) => void] {
  const [have, setHave] = useState<Record<string, number>>(() => readHave(localStorage.getItem(HAVE_KEY)));
  useEffect(() => onStorageChange(HAVE_KEY, (raw) => setHave(readHave(raw))), []);
  const change = (id: string, count: number) => {
    const next = { ...readHave(localStorage.getItem(HAVE_KEY)), [id]: Math.max(0, Math.min(9999, Math.floor(count) || 0)) };
    if (!next[id]) delete next[id];
    localStorage.setItem(HAVE_KEY, JSON.stringify(next));
    setHave(next);
  };
  return [have, change];
}

function RecipeRow({ recipe, locale, times }: { recipe: Recipe; locale: Locale; times?: number }) {
  const t = useT();
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded-md px-2 py-1.5 odd:bg-[var(--ui-row-alt)]">
      <span className="min-w-48 font-semibold text-ink-100">{recipe.passive.name[locale]}</span>
      {locale !== "en" && recipe.passive.name.en !== recipe.passive.name[locale] ? <span className="text-xs text-ink-500">{recipe.passive.name.en}</span> : null}
      <span className="flex flex-wrap gap-x-2 text-sm">
        {recipe.emotions.map((emotion, index) => (
          <span key={`${emotion.id}-${index}`} className={tierClass(emotion.tier)}>
            {emotion.name[locale]}
          </span>
        ))}
      </span>
      {times !== undefined ? <span className="ml-auto text-xs text-success-400">{t("instill.times", { count: times })}</span> : null}
    </li>
  );
}

/**
 * A interface do Instill: procurar a passiva e ver as três emoções, ou dizer quantas emoções tem e ver as passivas que
 * dá para fazer. As receitas vêm do cliente do jogo; o que a pessoa tem fica neste PC.
 */
export function InstillInterface() {
  const t = useT();
  const locale = useLocale() as Locale;
  const { data, isError, isLoading } = useInstill();
  const [tab, setTab] = useState<Tab>("search");
  const [query, setQuery] = useState("");
  const [have, setHave] = useHave();
  const recipes = useMemo(() => data?.recipes ?? [], [data]);
  const emotions = useMemo(() => emotionsOf(recipes), [recipes]);
  const found = useMemo(() => searchRecipes(recipes, query, locale).slice(0, 200), [recipes, query, locale]);
  const makeable = useMemo(
    () =>
      recipes
        .map((recipe) => ({ recipe, times: timesMakeable(recipe, have) }))
        .filter((item) => item.times > 0)
        .sort((a, b) => b.times - a.times || a.recipe.passive.name[locale].localeCompare(b.recipe.passive.name[locale])),
    [recipes, have, locale],
  );

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-6 py-6">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink-100">{t("instill.title")}</h1>
          <p className="mt-1 max-w-3xl text-sm text-ink-400">{t("instill.intro")}</p>
        </header>
        {isLoading ? <Spinner /> : null}
        {isError ? <p className="text-sm text-danger-400">{t("instill.failed")}</p> : null}
        {data === null ? <p className="text-sm text-warning-400">{t("instill.noData")}</p> : null}

        {data ? (
          <>
            <div role="tablist" aria-label={t("instill.title")} className="flex gap-1">
              {(["search", "have"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className="rounded-md px-4 py-2 text-sm font-semibold text-ink-300 hover:bg-base-800 aria-selected:bg-base-700 aria-selected:text-ink-100"
                >
                  {t(id === "search" ? "instill.tabSearch" : "instill.tabHave")}
                </button>
              ))}
            </div>

            {tab === "search" ? (
              <section className="flex flex-col gap-2">
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("instill.searchHint")} className={clsx(FIELD, "max-w-md")} />
                <p className="text-xs text-ink-500">{t("instill.count", { count: found.length })}</p>
                <ul className="flex flex-col">
                  {found.map((recipe) => (
                    <RecipeRow key={recipe.passive.id} recipe={recipe} locale={locale} />
                  ))}
                </ul>
              </section>
            ) : (
              <section className="grid gap-4 md:grid-cols-[260px_1fr]">
                <div className="flex flex-col gap-1 rounded-panel bg-base-900 p-3 ring-1 ring-line">
                  <h2 className="text-sm font-semibold text-ink-100">{t("instill.myEmotions")}</h2>
                  {emotions.map((emotion) => (
                    <label key={emotion.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className={tierClass(emotion.tier)}>{emotion.name[locale]}</span>
                      <input
                        type="number"
                        min={0}
                        max={9999}
                        value={have[emotion.id] ?? ""}
                        placeholder="0"
                        onChange={(event) => setHave(emotion.id, Number(event.target.value))}
                        className="h-7 w-16 rounded-md bg-base-800 px-2 text-right text-xs text-ink-100 tabular-nums ring-1 ring-line ring-inset"
                      />
                    </label>
                  ))}
                </div>
                <div className="flex flex-col gap-2">
                  <h2 className="text-sm font-semibold text-ink-100">{t("instill.canMake", { count: makeable.length })}</h2>
                  {makeable.length === 0 ? <p className="text-sm text-ink-500">{t("instill.nothing")}</p> : null}
                  <ul className="flex flex-col">
                    {makeable.map(({ recipe, times }) => (
                      <RecipeRow key={recipe.passive.id} recipe={recipe} locale={locale} times={times} />
                    ))}
                  </ul>
                </div>
              </section>
            )}
            <p className="text-xs text-ink-500">{t("instill.source", { version: data.source.gameVersion, date: data.source.extracted })}</p>
          </>
        ) : null}
        <GggNotice />
      </div>
    </div>
  );
}
