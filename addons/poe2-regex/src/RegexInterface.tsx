import { AddonShortcutRows } from "@shared/components/AddonShortcutRows";
import { GggNotice } from "@shared/components/Poe2Bits";
import { type MessageKey, useT } from "@shared/i18n";
import { Button } from "@shared/ui/Button";
import { BanIcon } from "@shared/ui/icons";
import { Spinner } from "@shared/ui/Spinner";
import clsx from "clsx";
import { type ReactNode, useMemo, useState } from "react";
import {
  buildModRegex,
  buildRegex,
  buildWaystoneRegex,
  EMPTY_PICK,
  EMPTY_SELECTION,
  EMPTY_WAYSTONE,
  MAX_LENGTH,
  MAX_TIER,
  type ModPick,
  type Preset,
  PRESETS,
  type Selection,
  type TermGroup,
  type WaystoneMod,
  type WaystoneSelection,
} from "./regex";
import { copyText, useSavedRegexes } from "./regex-store";
import { useRelicMods, useTabletMods, useWaystoneMods } from "./waystone-data";

const GROUPS: { id: TermGroup; name: MessageKey; hint?: MessageKey }[] = [
  { id: "defense", name: "regex.groupDefense", hint: "regex.minHint" },
  { id: "attribute", name: "regex.groupAttribute" },
  { id: "offense", name: "regex.groupOffense" },
  { id: "item", name: "regex.groupItem" },
  { id: "rarity", name: "regex.groupRarity", hint: "regex.oneOfHint" },
  { id: "class", name: "regex.groupClass", hint: "regex.oneOfHint" },
];

const FIELD = "h-8 rounded-md bg-base-800 px-2 text-sm text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500";
const SEGMENT = "rounded-md px-3 py-1.5 text-xs font-semibold text-ink-300 hover:bg-base-800 aria-checked:bg-base-700 aria-checked:text-ink-100";

type Tab = "items" | "waystones" | "tablets" | "relics";

const TAB_NAMES: Record<Tab, MessageKey> = { items: "regex.tabItems", waystones: "regex.tabWaystones", tablets: "regex.tabTablets", relics: "regex.tabRelics" };
const TAB_INTROS: Record<Tab, MessageKey> = { items: "regex.intro", waystones: "regex.wsIntro", tablets: "regex.tabletIntro", relics: "regex.relicIntro" };

/**
 * A interface do regex: a aba dos itens (termos prontos por grupo, cada um com o mínimo e o "Sem") e a dos waystones
 * (tier, números, raridade e mods), o resultado com a contagem de letras e os regex guardados, que o painel sobre o
 * jogo copia.
 */
export function RegexInterface() {
  const t = useT();
  const [tab, setTab] = useState<Tab>("items");
  const [selection, setSelection] = useState<Selection>(EMPTY_SELECTION);
  const [waystone, setWaystone] = useState<WaystoneSelection>(EMPTY_WAYSTONE);
  const { data: waystoneData, isError: waystoneFailed } = useWaystoneMods();
  const tabletList = useTabletMods();
  const relicList = useRelicMods();
  const [picks, setPicks] = useState<{ tablets: ModPick; relics: ModPick }>({ tablets: EMPTY_PICK, relics: EMPTY_PICK });
  const [copied, setCopied] = useState(false);
  const { saved, add, remove } = useSavedRegexes();
  const text = useMemo(() => {
    if (tab === "items") return buildRegex(selection);
    if (tab === "waystones") return buildWaystoneRegex(waystone, waystoneData?.mods ?? []);
    const list = tab === "tablets" ? tabletList.data : relicList.data;
    return buildModRegex(picks[tab], list?.mods ?? []);
  }, [tab, selection, waystone, waystoneData, picks, tabletList.data, relicList.data]);

  const changePick = (key: "tablets" | "relics", next: ModPick) => {
    setPicks((current) => ({ ...current, [key]: next }));
    setCopied(false);
  };

  const changeItems = (next: Selection) => {
    setSelection(next);
    setCopied(false);
  };
  const changeWaystone = (next: WaystoneSelection) => {
    setWaystone(next);
    setCopied(false);
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-6">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink-100">{t("regex.title")}</h1>
          <p className="mt-1 max-w-3xl text-sm text-ink-400">{t(TAB_INTROS[tab])}</p>
        </header>

        <div role="tablist" aria-label={t("regex.title")} className="flex gap-1">
          {(["items", "waystones", "tablets", "relics"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
                setCopied(false);
              }}
              className="rounded-md px-4 py-2 text-sm font-semibold text-ink-300 hover:bg-base-800 aria-selected:bg-base-700 aria-selected:text-ink-100"
            >
              {t(TAB_NAMES[id])}
            </button>
          ))}
        </div>

        <ResultBar
          text={text}
          copied={copied}
          onCopy={async () => setCopied(await copyText(text))}
          onClear={() => (tab === "items" ? changeItems(EMPTY_SELECTION) : tab === "waystones" ? changeWaystone(EMPTY_WAYSTONE) : changePick(tab, EMPTY_PICK))}
          onSave={add}
          mode={
            tab === "items" ? (
              <div role="radiogroup" aria-label={t("regex.result")} className="ml-auto flex gap-1">
                {(["all", "any"] as const).map((mode) => (
                  <button key={mode} type="button" role="radio" aria-checked={selection.mode === mode} onClick={() => changeItems({ ...selection, mode })} className={SEGMENT}>
                    {t(mode === "all" ? "regex.modeAll" : "regex.modeAny")}
                  </button>
                ))}
              </div>
            ) : null
          }
        />

        {tab === "items" ? <ItemsTab selection={selection} onChange={changeItems} /> : null}
        {tab === "waystones" && waystoneFailed ? <p className="text-sm text-danger-400">{t("regex.wsFailed")}</p> : null}
        {tab === "waystones" && !waystoneData && !waystoneFailed ? <Spinner /> : null}
        {tab === "waystones" && waystoneData ? <WaystoneTab selection={waystone} mods={waystoneData.mods} onChange={changeWaystone} /> : null}
        {tab === "tablets" || tab === "relics"
          ? (() => {
              const list = tab === "tablets" ? tabletList : relicList;
              if (list.isError) return <p className="text-sm text-danger-400">{t("regex.listFailed")}</p>;
              if (!list.data) return <Spinner />;
              return <ModPicker pick={picks[tab]} mods={list.data.mods} onChange={(next) => changePick(tab, next)} />;
            })()
          : null}

        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-ink-100">{t("regex.savedTitle")}</h2>
          {saved.length === 0 ? <p className="text-sm text-ink-500">{t("regex.savedEmpty")}</p> : null}
          <ul className="flex flex-col gap-1">
            {saved.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-md bg-base-900 px-3 py-2 ring-1 ring-line">
                <span className="font-semibold text-ink-100">{item.name}</span>
                <code className="min-w-0 flex-1 truncate text-xs text-ink-400">{item.text}</code>
                <Button size="sm" variant="outline" onClick={() => void copyText(item.text)}>
                  {t("regex.copy")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => remove(item.id)}>
                  {t("regex.remove")}
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-ink-100">{t("poe2.shortcutsTitle")}</h2>
          <div className="max-w-md">
            <AddonShortcutRows />
          </div>
          <h2 className="mt-2 text-base font-semibold text-ink-100">{t("regex.howTitle")}</h2>
          <p className="max-w-3xl text-sm text-ink-400">{t("regex.how")}</p>
          <GggNotice />
        </section>
      </div>
    </div>
  );
}

/** O resultado: o regex, a contagem de letras, copiar, limpar, o modo (itens) e guardar com um nome. */
function ResultBar({
  text,
  copied,
  onCopy,
  onClear,
  onSave,
  mode,
}: {
  text: string;
  copied: boolean;
  onCopy: () => void;
  onClear: () => void;
  onSave: (name: string, text: string) => void;
  mode: ReactNode;
}) {
  const t = useT();
  const [name, setName] = useState("");
  const tooLong = text.length > MAX_LENGTH;
  return (
    <section className="sticky top-0 z-10 flex flex-col gap-2 rounded-panel bg-base-900 p-4 ring-1 ring-line">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink-100">{t("regex.result")}</h2>
        <span className={clsx("text-xs tabular-nums", tooLong ? "text-danger-400" : "text-ink-400")}>{t("regex.length", { count: text.length, max: MAX_LENGTH })}</span>
      </div>
      <output aria-live="polite" className="min-h-9 rounded-md bg-base-800 px-3 py-2 font-mono text-sm break-all text-ink-100 ring-1 ring-line ring-inset">
        {text || <span className="font-sans text-ink-500">{t("regex.resultEmpty")}</span>}
      </output>
      {tooLong ? <p className="text-xs text-danger-400">{t("regex.tooLong", { max: MAX_LENGTH })}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={onCopy} disabled={!text}>
          {t(copied ? "regex.copied" : "regex.copy")}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClear} disabled={!text}>
          {t("regex.clear")}
        </Button>
        {mode}
      </div>
      <form
        className="flex flex-wrap items-end gap-2 border-t border-line pt-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text || !name.trim()) return;
          onSave(name, text);
          setName("");
        }}
      >
        <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs text-ink-400">
          {t("regex.saveName")}
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} placeholder={t("regex.saveHint")} className={FIELD} />
        </label>
        <Button size="sm" variant="outline" type="submit" disabled={!text || !name.trim()}>
          {t("regex.save")}
        </Button>
      </form>
    </section>
  );
}

function ItemsTab({ selection, onChange }: { selection: Selection; onChange: (next: Selection) => void }) {
  const t = useT();

  function toggleWanted(preset: Preset) {
    const wanted = { ...selection.wanted };
    if (preset.id in wanted) delete wanted[preset.id];
    else wanted[preset.id] = preset.min;
    onChange({ ...selection, wanted, excluded: selection.excluded.filter((id) => id !== preset.id) });
  }

  function toggleExcluded(preset: Preset) {
    const excluded = selection.excluded.includes(preset.id) ? selection.excluded.filter((id) => id !== preset.id) : [...selection.excluded, preset.id];
    const wanted = { ...selection.wanted };
    delete wanted[preset.id];
    onChange({ ...selection, wanted, excluded });
  }

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {GROUPS.map((group) => (
          <section key={group.id} className="flex flex-col gap-1 rounded-panel bg-base-900 p-4 ring-1 ring-line">
            <h2 className="text-sm font-semibold text-ink-100">{t(group.name)}</h2>
            {group.hint ? <p className="mb-1 text-xs text-ink-500">{t(group.hint)}</p> : null}
            <div className={clsx(group.id === "class" && "grid grid-cols-2 gap-x-2")}>
              {PRESETS.filter((preset) => preset.group === group.id).map((preset) => (
                <PresetRow
                  key={preset.id}
                  preset={preset}
                  wanted={preset.id in selection.wanted}
                  excluded={selection.excluded.includes(preset.id)}
                  min={preset.id in selection.wanted ? (selection.wanted[preset.id] ?? null) : preset.min}
                  onWanted={() => toggleWanted(preset)}
                  onExcluded={group.id === "class" ? null : () => toggleExcluded(preset)}
                  onMin={(min) => onChange({ ...selection, wanted: { ...selection.wanted, [preset.id]: min } })}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <label className="flex max-w-xl flex-col gap-1 text-sm text-ink-300">
        {t("regex.custom")}
        <input
          value={selection.custom}
          onChange={(event) => onChange({ ...selection, custom: event.target.value })}
          placeholder={t("regex.customHint")}
          maxLength={120}
          className={clsx(FIELD, "h-9 font-mono")}
        />
      </label>
    </>
  );
}

function PresetRow({
  preset,
  wanted,
  excluded,
  min,
  onWanted,
  onExcluded,
  onMin,
}: {
  preset: Preset;
  wanted: boolean;
  excluded: boolean;
  min: number | null;
  onWanted: () => void;
  onExcluded: (() => void) | null;
  onMin: (min: number | null) => void;
}) {
  const t = useT();
  return (
    <div className={clsx("flex items-center gap-2 rounded-md px-2 py-1", wanted && "bg-base-800", excluded && "bg-danger-500/10")}>
      <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink-200">
        <input type="checkbox" checked={wanted} onChange={onWanted} aria-label={t("regex.wantLabel", { sample: preset.sample })} className="accent-accent-500" />
        <span className={clsx("truncate", excluded && "text-ink-500 line-through")} title={preset.sample}>
          {preset.sample}
        </span>
      </label>
      {preset.pattern && preset.min !== null ? (
        <input
          type="number"
          min={0}
          max={999}
          value={min ?? ""}
          placeholder="–"
          disabled={!wanted}
          aria-label={`${preset.sample}: ${t("regex.min")}`}
          onChange={(event) => onMin(event.target.value === "" ? null : Math.max(0, Math.min(999, Number(event.target.value) || 0)))}
          className="h-7 w-16 rounded-md bg-base-800 px-2 text-right text-xs text-ink-100 tabular-nums ring-1 ring-line ring-inset disabled:opacity-40"
        />
      ) : null}
      {onExcluded ? (
        <button
          type="button"
          aria-pressed={excluded}
          aria-label={t("regex.excludeLabel", { sample: preset.sample })}
          title={t("regex.excludeLabel", { sample: preset.sample })}
          onClick={onExcluded}
          className="grid size-7 shrink-0 place-items-center rounded-md text-ink-600 hover:bg-base-700 hover:text-ink-300 aria-pressed:text-danger-400"
        >
          <BanIcon size={15} />
        </button>
      ) : null}
    </div>
  );
}

const STAT_FIELDS: { key: "rarity" | "packSize" | "monsterRarity" | "effectiveness" | "dropChance"; label: string }[] = [
  { key: "rarity", label: "Item Rarity" },
  { key: "packSize", label: "Pack Size" },
  { key: "monsterRarity", label: "Monster Rarity" },
  { key: "effectiveness", label: "Monster Effectiveness" },
  { key: "dropChance", label: "Waystone Drop Chance" },
];

function WaystoneTab({ selection, mods, onChange }: { selection: WaystoneSelection; mods: readonly WaystoneMod[]; onChange: (next: WaystoneSelection) => void }) {
  const t = useT();
  const number = (value: string, low: number, high: number) => Math.max(low, Math.min(high, Number(value) || 0));
  const toggle = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="flex flex-col gap-4">
        <section className="flex flex-col gap-2 rounded-panel bg-base-900 p-4 ring-1 ring-line">
          <h2 className="text-sm font-semibold text-ink-100">{t("regex.wsTier")}</h2>
          <div className="flex gap-2">
            <label className="flex flex-1 flex-col gap-1 text-xs text-ink-400">
              {t("regex.wsTierMin")}
              <input
                type="number"
                min={1}
                max={MAX_TIER}
                value={selection.tierMin}
                onChange={(event) => onChange({ ...selection, tierMin: number(event.target.value, 1, MAX_TIER) })}
                className={clsx(FIELD, "text-right tabular-nums")}
              />
            </label>
            <label className="flex flex-1 flex-col gap-1 text-xs text-ink-400">
              {t("regex.wsTierMax")}
              <input
                type="number"
                min={1}
                max={MAX_TIER}
                value={selection.tierMax}
                onChange={(event) => onChange({ ...selection, tierMax: number(event.target.value, 1, MAX_TIER) })}
                className={clsx(FIELD, "text-right tabular-nums")}
              />
            </label>
          </div>
        </section>

        <section className="flex flex-col gap-2 rounded-panel bg-base-900 p-4 ring-1 ring-line">
          <h2 className="text-sm font-semibold text-ink-100">{t("regex.wsStats")}</h2>
          {STAT_FIELDS.map(({ key, label }) => (
            <label key={key} className="flex items-center justify-between gap-2 text-sm text-ink-200">
              {label}
              <input
                type="number"
                min={0}
                max={999}
                value={selection[key] || ""}
                placeholder="–"
                onChange={(event) => onChange({ ...selection, [key]: number(event.target.value, 0, 999) })}
                className="h-7 w-20 rounded-md bg-base-800 px-2 text-right text-xs text-ink-100 tabular-nums ring-1 ring-line ring-inset"
              />
            </label>
          ))}
        </section>

        <section className="flex flex-col gap-2 rounded-panel bg-base-900 p-4 ring-1 ring-line">
          <h2 className="text-sm font-semibold text-ink-100">{t("regex.wsRarities")}</h2>
          <div className="flex flex-wrap gap-3">
            {(["rare", "magic", "normal"] as const).map((id) => (
              <label key={id} className="flex items-center gap-2 text-sm text-ink-200">
                <input
                  type="checkbox"
                  checked={selection.rarities.includes(id)}
                  onChange={() => onChange({ ...selection, rarities: toggle(selection.rarities, id) as WaystoneSelection["rarities"] })}
                  className="accent-accent-500"
                />
                {id === "rare" ? "Rare" : id === "magic" ? "Magic" : "Normal"}
              </label>
            ))}
          </div>
          <h2 className="mt-2 text-sm font-semibold text-ink-100">{t("regex.wsCorrupted")}</h2>
          <div role="radiogroup" aria-label={t("regex.wsCorrupted")} className="flex flex-wrap gap-1">
            {(["any", "yes", "no"] as const).map((value) => (
              <button key={value} type="button" role="radio" aria-checked={selection.corrupted === value} onClick={() => onChange({ ...selection, corrupted: value })} className={SEGMENT}>
                {t(value === "any" ? "regex.wsCorruptedAny" : value === "yes" ? "regex.wsCorruptedYes" : "regex.wsCorruptedNo")}
              </button>
            ))}
          </div>
        </section>
      </div>

      <ModPicker pick={selection} mods={mods} onChange={(pick) => onChange({ ...selection, ...pick })} />
    </div>
  );
}

/**
 * A lista de mods com "não pode ter" (vermelho) e "quero" (verde), e se precisa de todos os marcados ou basta um. A
 * mesma para waystones, tablets e relíquias.
 */
function ModPicker({ pick, mods, onChange }: { pick: ModPick; mods: readonly WaystoneMod[]; onChange: (next: ModPick) => void }) {
  const t = useT();
  const toggle = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  const base = { avoid: pick.avoid, want: pick.want, wantMode: pick.wantMode };
  return (
    <section className="flex flex-col gap-2 rounded-panel bg-base-900 p-4 ring-1 ring-line">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-4 text-xs font-semibold">
          <span className="text-danger-400">{t("regex.wsAvoid")}</span>
          <span className="text-success-400">{t("regex.wsWant")}</span>
        </div>
        <div role="radiogroup" aria-label={t("regex.wsWant")} className="flex gap-1">
          {(["any", "all"] as const).map((mode) => (
            <button key={mode} type="button" role="radio" aria-checked={pick.wantMode === mode} onClick={() => onChange({ ...base, wantMode: mode })} className={SEGMENT}>
              {t(mode === "any" ? "regex.wsWantAny" : "regex.wsWantAll")}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-ink-500">{t("regex.wsShortHint")}</p>
      <ul className="flex flex-col">
        {mods.map((mod) => {
          const avoid = pick.avoid.includes(mod.id);
          const want = pick.want.includes(mod.id);
          return (
            <li key={mod.id} className={clsx("flex items-center gap-3 rounded-md px-2 py-1 odd:bg-[var(--ui-row-alt)]", avoid && "bg-danger-500/10", want && "bg-success-500/10")}>
              <input
                type="checkbox"
                checked={avoid}
                aria-label={t("regex.wsAvoidLabel", { mod: mod.text })}
                onChange={() => onChange({ ...base, avoid: toggle(pick.avoid, mod.id), want: pick.want.filter((id) => id !== mod.id) })}
                className="accent-danger-500"
              />
              <input
                type="checkbox"
                checked={want}
                aria-label={t("regex.wsWantLabel", { mod: mod.text })}
                onChange={() => onChange({ ...base, want: toggle(pick.want, mod.id), avoid: pick.avoid.filter((id) => id !== mod.id) })}
                className="accent-success-500"
              />
              <span className={clsx("min-w-0 flex-1 text-sm", avoid ? "text-ink-500 line-through" : "text-ink-200")}>{mod.text}</span>
              <code className="shrink-0 text-[11px] text-ink-500">{mod.short}</code>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
