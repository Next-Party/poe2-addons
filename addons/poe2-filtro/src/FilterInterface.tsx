import { GggNotice } from "@shared/components/Poe2Bits";
import { type MessageKey, useT } from "@shared/i18n";
import { useFromBackground } from "@shared/lib/page-messages";
import { Button } from "@shared/ui/Button";
import { type ChangeEvent, useRef, useState } from "react";
import { buildFilter, type Colour, COLOURS, FILTER_FILE, FILTER_FOLDER, type FilterRule, MAX_RULES, cleanNote, parseNames } from "./filter";
import { useBaseFilter, useMyRules, useUseParty } from "./filter-store";
import { PARTY_RULES, type PartyRulesState } from "./FilterWatch";

const COLOUR_NAMES: Record<Colour, MessageKey> = {
  red: "poe2tools.colourRed",
  orange: "poe2tools.colourOrange",
  yellow: "poe2tools.colourYellow",
  green: "poe2tools.colourGreen",
  cyan: "poe2tools.colourCyan",
  blue: "poe2tools.colourBlue",
  purple: "poe2tools.colourPurple",
  pink: "poe2tools.colourPink",
  white: "poe2tools.colourWhite",
};

/** O tamanho máximo do filtro de base: os maiores da comunidade passam pouco de 1 MB. */
const MAX_BASE = 3_000_000;

const field = "rounded-md bg-base-800 px-2 py-1.5 text-sm text-ink-100 ring-1 ring-line ring-inset focus:ring-accent-500";

function RuleLine({ rule, from, onRemove }: { rule: FilterRule; from?: string; onRemove?: () => void }) {
  const t = useT();
  return (
    <li className="flex items-start justify-between gap-3 rounded-md bg-base-900 px-3 py-2 ring-1 ring-line">
      <div className="min-w-0 text-sm">
        <p className="text-ink-100">
          <span className={rule.action === "hide" ? "text-ink-500 line-through" : "text-rarity-currency"}>{rule.names.join(", ")}</span>
        </p>
        <p className="text-xs text-ink-500">
          {[from, t(rule.action === "hide" ? "poe2tools.filterHide" : "poe2tools.filterShow"), rule.action === "show" ? t(COLOUR_NAMES[rule.colour]) : null, rule.sound && rule.action === "show" ? t("poe2tools.filterSound") : null, rule.note || null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      {onRemove ? (
        <Button size="sm" variant="ghost" onClick={onRemove}>
          {t("poe2.remove")}
        </Button>
      ) : null}
    </li>
  );
}

/**
 * O filtro da party: o filtro que a pessoa já usa, as regras dela (mostrar com destaque ou esconder) e os destaques de
 * quem está na mesma sala de voz. O resultado é um .filter para baixar e escolher no jogo.
 */
export function FilterInterface() {
  const t = useT();
  const [base, saveBase] = useBaseFilter();
  const [rules, saveRules] = useMyRules();
  const [useParty, saveUseParty] = useUseParty();
  const party = useFromBackground<PartyRulesState | null>(PARTY_RULES, null);
  const [names, setNames] = useState("");
  const [action, setAction] = useState<FilterRule["action"]>("show");
  const [colour, setColour] = useState<Colour>("yellow");
  const [sound, setSound] = useState(true);
  const [note, setNote] = useState("");
  const [baseError, setBaseError] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  function add() {
    const list = parseNames(names);
    if (list.length === 0 || rules.length >= MAX_RULES) return;
    saveRules([...rules, { id: crypto.randomUUID(), names: list, action, colour, sound, note: cleanNote(note) }]);
    setNames("");
    setNote("");
  }

  function chooseBase(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    setBaseError(false);
    if (!file) return;
    if (file.size > MAX_BASE || !/\.filter$/i.test(file.name)) {
      setBaseError(true);
      return;
    }
    void file.text().then(
      (text) => {
        try {
          saveBase({ name: file.name, text });
        } catch {
          setBaseError(true);
        }
      },
      () => setBaseError(true),
    );
  }

  function download() {
    const text = buildFilter({
      mine: rules,
      party: useParty ? (party?.rules ?? []) : [],
      base: base?.text ?? "",
      title: t("poe2tools.filterTitle"),
      date: new Date().toISOString().slice(0, 10),
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    link.download = FILTER_FILE;
    link.click();
    URL.revokeObjectURL(link.href);
    setDownloaded(true);
  }

  const partyRules = party?.rules ?? [];

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-6">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink-100">{t("poe2tools.filterTitle")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">{t("poe2tools.filterIntro")}</p>
        </header>

        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-ink-100">{t("poe2tools.filterBase")}</h2>
          {/* O seletor do navegador vem em inglês e sem o estilo do tema: o botão abre o mesmo seletor escondido. */}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className={base ? "text-ink-200" : "text-ink-500"}>
              {base ? t("poe2tools.filterBaseChosen", { name: base.name, lines: base.text.split("\n").length }) : t("poe2tools.filterBaseNone")}
            </span>
            <Button size="sm" variant="outline" onClick={() => picker.current?.click()}>
              {t(base ? "poe2tools.filterBaseSwap" : "poe2tools.filterBasePick")}
            </Button>
            {base ? (
              <Button size="sm" variant="ghost" onClick={() => saveBase(null)}>
                {t("poe2.remove")}
              </Button>
            ) : null}
            <input ref={picker} type="file" accept=".filter" onChange={chooseBase} hidden aria-label={t("poe2tools.filterBasePick")} />
          </div>
          <p className="text-xs text-ink-500">{t("poe2tools.filterBaseWhere", { folder: FILTER_FOLDER })}</p>
          {baseError ? <p className="text-sm text-danger-400">{t("poe2tools.filterBaseInvalid")}</p> : null}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-ink-100">{t("poe2tools.filterMine")}</h2>
          {rules.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {rules.map((rule) => (
                <RuleLine key={rule.id} rule={rule} onRemove={() => saveRules(rules.filter((item) => item.id !== rule.id))} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-500">{t("poe2tools.filterMineEmpty")}</p>
          )}
          <div className="flex flex-col gap-2 rounded-panel bg-base-900 p-4 ring-1 ring-line">
            <label className="flex flex-col gap-1 text-sm text-ink-300">
              {t("poe2tools.filterNames")}
              <textarea value={names} onChange={(event) => setNames(event.target.value)} rows={3} placeholder="Divine Orb, Expert Dualstring Bow" className={field} />
            </label>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs text-ink-400">
                {t("poe2tools.filterAction")}
                <select value={action} onChange={(event) => setAction(event.target.value as FilterRule["action"])} className={field}>
                  <option value="show">{t("poe2tools.filterShow")}</option>
                  <option value="hide">{t("poe2tools.filterHide")}</option>
                </select>
              </label>
              {action === "show" ? (
                <>
                  <label className="flex flex-col gap-1 text-xs text-ink-400">
                    {t("poe2tools.filterColour")}
                    <select value={colour} onChange={(event) => setColour(event.target.value as Colour)} className={field}>
                      {COLOURS.map((item) => (
                        <option key={item} value={item}>
                          {t(COLOUR_NAMES[item])}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 pb-2 text-sm text-ink-300">
                    <input type="checkbox" checked={sound} onChange={(event) => setSound(event.target.checked)} />
                    {t("poe2tools.filterSound")}
                  </label>
                </>
              ) : null}
              <label className="flex flex-col gap-1 text-xs text-ink-400">
                {t("poe2tools.filterNote")}
                <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={40} className={field} />
              </label>
              <Button size="sm" onClick={add} disabled={parseNames(names).length === 0 || rules.length >= MAX_RULES}>
                {t("poe2tools.filterAdd")}
              </Button>
            </div>
            <p className="text-xs text-ink-500">{t("poe2tools.filterNamesHint")}</p>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-ink-100">{t("poe2tools.filterParty")}</h2>
          <label className="flex items-center gap-2 text-sm text-ink-300">
            <input type="checkbox" checked={useParty} onChange={(event) => saveUseParty(event.target.checked)} />
            {t("poe2tools.filterUseParty")}
          </label>
          {!party?.channelId ? <p className="text-sm text-ink-500">{t("poe2tools.filterNoRoom")}</p> : null}
          {party?.channelId && partyRules.length === 0 ? <p className="text-sm text-ink-500">{t("poe2tools.filterPartyEmpty")}</p> : null}
          <ul className="flex flex-col gap-2">
            {partyRules.map((rule) => (
              <RuleLine key={rule.id} rule={rule} from={rule.from} />
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-2">
          <div>
            <Button onClick={download}>{t("poe2tools.filterDownload", { file: FILTER_FILE })}</Button>
          </div>
          <p className="text-xs text-ink-400">{t(downloaded ? "poe2tools.filterHelp" : "poe2tools.filterPrivacy", { folder: FILTER_FOLDER, file: FILTER_FILE })}</p>
        </section>

        <GggNotice />
      </div>
    </div>
  );
}
