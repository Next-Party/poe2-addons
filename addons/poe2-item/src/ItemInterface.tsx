import { AddonShortcutRows } from "@shared/components/AddonShortcutRows";
import { GggNotice, LeaguePicker } from "@shared/components/Poe2Bits";
import { useT } from "@shared/i18n";
import { dateTimeFormat } from "@shared/i18n/intl";
import { useFromBackground } from "@shared/lib/page-messages";
import { parseItem } from "@shared/lib/poe2-item";
import { useMemo, useState } from "react";
import { ItemCard } from "./ItemCard";
import { useDanger, useHistory } from "./item-store";
import { ITEM_LOOKUP, type LookupState } from "./ItemWatch";

/**
 * A interface da consulta: como usar, o atalho, o último item consultado (ou um da lista das últimas), a lista de mods
 * perigosos para conferir e limpar, e de onde vem cada dado.
 */
export function ItemInterface() {
  const t = useT();
  const live = useFromBackground<LookupState | null>(ITEM_LOOKUP, null);
  const { history, clear: clearHistory } = useHistory();
  const { danger, toggle, clear: clearDanger } = useDanger();
  const [picked, setPicked] = useState<string | null>(null);
  const text = picked ?? live?.text ?? history[0]?.text ?? null;
  const time = (iso: string) => dateTimeFormat({ day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const titles = useMemo(() => history.map((lookup) => ({ ...lookup, item: parseItem(lookup.text) })), [history]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-6 py-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-ink-100">{t("poe2.itemTitle")}</h1>
            <p className="mt-1 max-w-2xl text-sm text-ink-400">{t("poe2.itemIntro")}</p>
          </div>
          <LeaguePicker />
        </header>

        <section className="grid gap-4 md:grid-cols-[1fr_280px]">
          <div className="rounded-panel bg-base-900 p-4 text-sm ring-1 ring-line">
            {text ? <ItemCard text={text} /> : <p className="text-ink-400">{t("poe2.itemNothingYet")}</p>}
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-100">{t("poe2.itemHistory")}</h2>
              {history.length > 0 ? (
                <button type="button" onClick={clearHistory} className="text-xs text-ink-400 hover:text-ink-100">
                  {t("poe2.clear")}
                </button>
              ) : null}
            </div>
            {history.length === 0 ? <p className="text-xs text-ink-500">{t("poe2.itemHistoryEmpty")}</p> : null}
            <ul className="flex flex-col gap-0.5">
              {titles.map((lookup) => (
                <li key={lookup.at}>
                  <button
                    type="button"
                    onClick={() => setPicked(lookup.text)}
                    aria-pressed={text === lookup.text}
                    className="flex w-full justify-between gap-2 rounded px-2 py-1 text-left text-xs text-ink-300 hover:bg-base-800 aria-pressed:bg-base-700 aria-pressed:text-ink-100"
                  >
                    <span className="truncate">{lookup.item?.name ?? lookup.item?.baseType ?? "?"}</span>
                    <span className="shrink-0 text-ink-500">{time(lookup.at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink-100">{t("poe2.mapListTitle")}</h2>
            {danger.length > 0 ? (
              <button type="button" onClick={clearDanger} className="text-xs text-ink-400 hover:text-ink-100">
                {t("poe2.clear")}
              </button>
            ) : null}
          </div>
          <p className="text-sm text-ink-400">{t("poe2.mapListHint")}</p>
          {danger.length === 0 ? <p className="text-sm text-ink-500">{t("poe2.mapListEmpty")}</p> : null}
          <ul className="flex flex-col gap-1">
            {danger.map((template) => (
              <li key={template} className="flex items-center justify-between gap-2 rounded bg-base-900 px-3 py-1.5 text-sm ring-1 ring-line">
                <span className="text-danger-400">{template}</span>
                <button type="button" onClick={() => toggle(template)} className="text-xs text-ink-400 hover:text-ink-100">
                  {t("poe2.remove")}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-ink-100">{t("poe2.shortcutsTitle")}</h2>
          <p className="text-sm text-ink-400">{t("poe2.itemShortcutHint")}</p>
          <div className="max-w-md">
            <AddonShortcutRows />
          </div>
        </section>

        <section className="flex flex-col gap-1 text-xs text-ink-500">
          <p>{t("poe2.itemSources")}</p>
          <GggNotice />
        </section>
      </div>
    </div>
  );
}
