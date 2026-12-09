import { AddonShortcutRows } from "@shared/components/AddonShortcutRows";
import { GggNotice } from "@shared/components/Poe2Bits";
import { type MessageKey, useT } from "@shared/i18n";
import { Button } from "@shared/ui/Button";
import clsx from "clsx";
import { useMemo, useState } from "react";
import { buildRegex, EMPTY_SELECTION, MAX_LENGTH, type Preset, PRESETS, type Selection, type TermGroup } from "./regex";
import { copyText, useSavedRegexes } from "./regex-store";

const GROUPS: { id: TermGroup; name: MessageKey }[] = [
  { id: "defense", name: "regex.groupDefense" },
  { id: "attribute", name: "regex.groupAttribute" },
  { id: "offense", name: "regex.groupOffense" },
  { id: "item", name: "regex.groupItem" },
];

/**
 * A interface do regex: os termos prontos por grupo (cada um com o mínimo e o "Sem"), o modo E/OU, o texto livre, o
 * resultado com a contagem de letras e os regex guardados, que o painel sobre o jogo copia.
 */
export function RegexInterface() {
  const t = useT();
  const [selection, setSelection] = useState<Selection>(EMPTY_SELECTION);
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const { saved, add, remove } = useSavedRegexes();
  const text = useMemo(() => buildRegex(selection), [selection]);
  const tooLong = text.length > MAX_LENGTH;

  const change = (next: Selection) => {
    setSelection(next);
    setCopied(false);
  };

  function toggleWanted(preset: Preset) {
    const wanted = { ...selection.wanted };
    if (preset.id in wanted) delete wanted[preset.id];
    else wanted[preset.id] = preset.min;
    change({ ...selection, wanted, excluded: selection.excluded.filter((id) => id !== preset.id) });
  }

  function toggleExcluded(preset: Preset) {
    const excluded = selection.excluded.includes(preset.id) ? selection.excluded.filter((id) => id !== preset.id) : [...selection.excluded, preset.id];
    const wanted = { ...selection.wanted };
    delete wanted[preset.id];
    change({ ...selection, wanted, excluded });
  }

  async function copy() {
    if (await copyText(text)) setCopied(true);
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-6">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink-100">{t("regex.title")}</h1>
          <p className="mt-1 max-w-3xl text-sm text-ink-400">{t("regex.intro")}</p>
        </header>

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
            <Button size="sm" onClick={() => void copy()} disabled={!text}>
              {t(copied ? "regex.copied" : "regex.copy")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => change(EMPTY_SELECTION)} disabled={!text}>
              {t("regex.clear")}
            </Button>
            <div role="radiogroup" aria-label={t("regex.result")} className="ml-auto flex gap-1">
              {(["all", "any"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={selection.mode === mode}
                  onClick={() => change({ ...selection, mode })}
                  className="rounded-md px-3 py-1.5 text-xs font-semibold text-ink-300 hover:bg-base-800 aria-checked:bg-base-700 aria-checked:text-ink-100"
                >
                  {t(mode === "all" ? "regex.modeAll" : "regex.modeAny")}
                </button>
              ))}
            </div>
          </div>
          <form
            className="flex flex-wrap items-end gap-2 border-t border-line pt-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!text || !name.trim()) return;
              add(name, text);
              setName("");
            }}
          >
            <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs text-ink-400">
              {t("regex.saveName")}
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                placeholder={t("regex.saveHint")}
                className="h-8 rounded-md bg-base-800 px-2 text-sm text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500"
              />
            </label>
            <Button size="sm" variant="outline" type="submit" disabled={!text || !name.trim()}>
              {t("regex.save")}
            </Button>
          </form>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          {GROUPS.map((group) => (
            <section key={group.id} className="flex flex-col gap-1 rounded-panel bg-base-900 p-4 ring-1 ring-line">
              <h2 className="mb-1 text-sm font-semibold text-ink-100">{t(group.name)}</h2>
              {PRESETS.filter((preset) => preset.group === group.id).map((preset) => (
                <PresetRow
                  key={preset.id}
                  preset={preset}
                  wanted={preset.id in selection.wanted}
                  excluded={selection.excluded.includes(preset.id)}
                  min={selection.wanted[preset.id] ?? preset.min}
                  onWanted={() => toggleWanted(preset)}
                  onExcluded={() => toggleExcluded(preset)}
                  onMin={(min) => change({ ...selection, wanted: { ...selection.wanted, [preset.id]: min } })}
                />
              ))}
            </section>
          ))}
        </div>

        <label className="flex max-w-xl flex-col gap-1 text-sm text-ink-300">
          {t("regex.custom")}
          <input
            value={selection.custom}
            onChange={(event) => change({ ...selection, custom: event.target.value })}
            placeholder={t("regex.customHint")}
            maxLength={120}
            className="h-9 rounded-md bg-base-800 px-3 font-mono text-sm text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500"
          />
        </label>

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
  onExcluded: () => void;
  onMin: (min: number) => void;
}) {
  const t = useT();
  return (
    <div className={clsx("flex items-center gap-2 rounded-md px-2 py-1", wanted && "bg-base-800", excluded && "bg-danger-500/10")}>
      <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink-200">
        <input type="checkbox" checked={wanted} onChange={onWanted} aria-label={t("regex.wantLabel", { sample: preset.sample })} className="accent-accent-500" />
        <span className={clsx("truncate", excluded && "text-ink-500 line-through")}>{preset.sample}</span>
      </label>
      {preset.min !== null ? (
        <input
          type="number"
          min={0}
          max={999}
          value={min ?? ""}
          disabled={!wanted}
          aria-label={`${preset.sample}: ${t("regex.min")}`}
          onChange={(event) => onMin(Math.max(0, Math.min(999, Number(event.target.value) || 0)))}
          className="h-7 w-16 rounded-md bg-base-800 px-2 text-right text-xs text-ink-100 tabular-nums ring-1 ring-line ring-inset disabled:opacity-40"
        />
      ) : null}
      <button
        type="button"
        aria-pressed={excluded}
        aria-label={t("regex.excludeLabel", { sample: preset.sample })}
        onClick={onExcluded}
        className="rounded-md px-2 py-0.5 text-xs text-ink-400 hover:bg-base-700 aria-pressed:bg-danger-500 aria-pressed:text-ink-100"
      >
        {t("regex.exclude")}
      </button>
    </div>
  );
}
