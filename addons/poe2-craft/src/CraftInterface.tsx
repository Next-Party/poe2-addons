import { GggNotice } from "@shared/components/Poe2Bits";
import { type MessageKey, useT } from "@shared/i18n";
import { Button } from "@shared/ui/Button";
import { Spinner } from "@shared/ui/Spinner";
import clsx from "clsx";
import { useMemo, useState } from "react";
import {
  type Action,
  apply,
  baseOf,
  chanceOf,
  type CraftingFile,
  type CraftItem,
  MIN_LEVEL,
  type ModData,
  newItem,
  type Omen,
  OMEN_TARGET,
  OMENS,
  type Rarity,
  type Refusal,
  reveal,
  revealOptions,
  type RolledMod,
  type Tier,
} from "./craft";
import { useCrafting } from "./craft-data";

type TieredKind = "transmute" | "augment" | "regal" | "exalt" | "chaos";

const TIERED: { kind: TieredKind; name: string }[] = [
  { kind: "transmute", name: "Orb of Transmutation" },
  { kind: "augment", name: "Orb of Augmentation" },
  { kind: "regal", name: "Regal Orb" },
  { kind: "exalt", name: "Exalted Orb" },
  { kind: "chaos", name: "Chaos Orb" },
];

const SIMPLE: { kind: "alchemy" | "annul" | "divine" | "desecrate"; name: string }[] = [
  { kind: "alchemy", name: "Orb of Alchemy" },
  { kind: "annul", name: "Orb of Annulment" },
  { kind: "divine", name: "Divine Orb" },
  { kind: "desecrate", name: "Desecrate (Abyssal bone)" },
];

const OMEN_NAMES: Record<Omen, string> = {
  sinistralExaltation: "Omen of Sinistral Exaltation",
  dextralExaltation: "Omen of Dextral Exaltation",
  greaterExaltation: "Omen of Greater Exaltation",
  sinistralCoronation: "Omen of Sinistral Coronation",
  dextralCoronation: "Omen of Dextral Coronation",
  sinistralErasure: "Omen of Sinistral Erasure",
  dextralErasure: "Omen of Dextral Erasure",
  whittling: "Omen of Whittling",
  sinistralAnnulment: "Omen of Sinistral Annulment",
  dextralAnnulment: "Omen of Dextral Annulment",
};

/** Os omens que não podem estar ligados juntos (o mesmo alvo, lados opostos). */
const OPPOSITE: Partial<Record<Omen, Omen>> = {
  sinistralExaltation: "dextralExaltation",
  dextralExaltation: "sinistralExaltation",
  sinistralCoronation: "dextralCoronation",
  dextralCoronation: "sinistralCoronation",
  sinistralErasure: "dextralErasure",
  dextralErasure: "sinistralErasure",
  sinistralAnnulment: "dextralAnnulment",
  dextralAnnulment: "sinistralAnnulment",
};

const TIER_NAMES: Record<Tier, MessageKey> = { base: "craft.tierBase", greater: "craft.tierGreater", perfect: "craft.tierPerfect" };
const RARITY_NAMES: Record<Rarity, MessageKey> = { normal: "craft.normal", magic: "craft.magic", rare: "craft.rare" };
const RARITY_CLASS: Record<Rarity, string> = { normal: "text-rarity-normal", magic: "text-rarity-magic", rare: "text-rarity-rare" };
const REFUSALS: Record<Refusal, MessageKey> = {
  rarity: "craft.refusedRarity",
  full: "craft.refusedFull",
  empty: "craft.refusedEmpty",
  noMods: "craft.refusedNoMods",
  hidden: "craft.refusedHidden",
  noHidden: "craft.refusedNoHidden",
};

const FIELD = "h-9 rounded-md bg-base-800 px-3 text-sm text-ink-100 ring-1 ring-line ring-inset focus:ring-accent-500";

/** O nome da moeda gasta, com o Greater ou Perfect na frente. */
function currencyName(action: Action): string {
  const tiered = TIERED.find((entry) => entry.kind === action.kind);
  if (tiered && "tier" in action) return action.tier === "base" ? tiered.name : `${action.tier === "greater" ? "Greater" : "Perfect"} ${tiered.name}`;
  return SIMPLE.find((entry) => entry.kind === action.kind)?.name ?? action.kind;
}

/** A interface do simulador: a escolha da base, o item com os mods, as moedas, os omens, o gasto e o histórico. */
export function CraftInterface() {
  const t = useT();
  const { data, isError } = useCrafting();
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-6">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink-100">{t("craft.title")}</h1>
          <p className="mt-1 max-w-3xl text-sm text-ink-400">{t("craft.intro")}</p>
          <p className="mt-1 max-w-3xl text-xs text-ink-500">{t("craft.weights")}</p>
        </header>
        {isError ? <p className="text-sm text-danger-400">{t("craft.failed")}</p> : null}
        {!data && !isError ? <Spinner /> : null}
        {data ? <Simulator file={data} /> : null}
        <div className="flex flex-col gap-1">
          {data ? <p className="text-xs text-ink-500">{t("craft.source", { version: data.source.gameVersion })}</p> : null}
          <GggNotice />
        </div>
      </div>
    </div>
  );
}

function Simulator({ file }: { file: CraftingFile }) {
  const t = useT();
  const [itemClass, setItemClass] = useState(() => file.classes.find((entry) => entry.id === "Boots")?.id ?? file.classes[0]!.id);
  const bases = useMemo(() => file.classes.find((entry) => entry.id === itemClass)?.bases ?? [], [file, itemClass]);
  const [baseName, setBaseName] = useState(() => bases.at(-1)?.[0] ?? "");
  const [itemLevel, setItemLevel] = useState(82);
  const base = useMemo(() => baseOf(file, itemClass, baseName), [file, itemClass, baseName]);
  const [item, setItem] = useState<CraftItem | null>(() => (base ? newItem(base, itemLevel) : null));
  const [past, setPast] = useState<CraftItem[]>([]);
  const [tiers, setTiers] = useState<Record<TieredKind, Tier>>({ transmute: "base", augment: "base", regal: "base", exalt: "base", chaos: "base" });
  const [omens, setOmens] = useState<Omen[]>([]);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [spent, setSpent] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<string[]>([]);
  const [options, setOptions] = useState<ModData[]>([]);

  function restart(nextBase = base, level = itemLevel) {
    setItem(nextBase ? newItem(nextBase, level) : null);
    setPast([]);
    setSpent({});
    setHistory([]);
    setRefusal(null);
    setOptions([]);
    setOmens([]);
  }

  function chooseClass(id: string) {
    setItemClass(id);
    const list = file.classes.find((entry) => entry.id === id)?.bases ?? [];
    const name = list.at(-1)?.[0] ?? "";
    setBaseName(name);
    restart(baseOf(file, id, name), itemLevel);
  }

  function use(action: Action) {
    if (!item) return;
    const result = apply(item, action, file.mods);
    if (!result.ok) {
      setRefusal(result.why);
      return;
    }
    const name = currencyName(action);
    const used = "omens" in action ? (action.omens ?? []) : [];
    setPast((current) => [...current, item].slice(-50));
    setItem(result.item);
    setRefusal(null);
    setSpent((current) => {
      const next = { ...current, [name]: (current[name] ?? 0) + 1 };
      for (const omen of used) next[OMEN_NAMES[omen]] = (next[OMEN_NAMES[omen]] ?? 0) + 1;
      return next;
    });
    setHistory((current) => [[name, ...used.map((omen) => OMEN_NAMES[omen])].join(" + "), ...current].slice(0, 30));
    if (used.length > 0) setOmens((current) => current.filter((omen) => !used.includes(omen)));
    setOptions(action.kind === "desecrate" ? revealOptions(result.item, file.mods) : []);
  }

  function choose(mod: ModData) {
    if (!item) return;
    setPast((current) => [...current, item].slice(-50));
    setItem(reveal(item, mod));
    setOptions([]);
    setHistory((current) => [mod.x.split("\n")[0]!, ...current].slice(0, 30));
  }

  function undo() {
    const previous = past.at(-1);
    if (!previous) return;
    setPast((current) => current.slice(0, -1));
    setItem(previous);
    setOptions(previous.hidden ? revealOptions(previous, file.mods) : []);
    setRefusal(null);
  }

  function toggleOmen(omen: Omen) {
    setOmens((current) => {
      if (current.includes(omen)) return current.filter((entry) => entry !== omen);
      const opposite = OPPOSITE[omen];
      return [...current.filter((entry) => entry !== opposite), omen];
    });
  }

  const omensFor = (kind: Action["kind"]) => omens.filter((omen) => OMEN_TARGET[omen] === kind);
  const exaltSide = omens.includes("sinistralExaltation") ? "prefix" : omens.includes("dextralExaltation") ? "suffix" : null;
  // Com a Desecration por revelar, o Exalted não vale: a linha some.
  const exaltPool = item && item.rarity === "rare" && !item.hidden ? chanceOf(item, file.mods, { side: exaltSide, minLevel: MIN_LEVEL.exalt[tiers.exalt] }) : null;
  const percent = (value: number) => `${(value * 100).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-ink-400">
            {t("craft.itemClass")}
            <select value={itemClass} onChange={(event) => chooseClass(event.target.value)} className={FIELD}>
              {file.classes.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.id}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs text-ink-400">
            {t("craft.base")}
            <select
              value={baseName}
              onChange={(event) => {
                setBaseName(event.target.value);
                restart(baseOf(file, itemClass, event.target.value), itemLevel);
              }}
              className={FIELD}
            >
              {bases.map(([name, level]) => (
                <option key={name} value={name}>
                  {t("craft.baseLevel", { name, level })}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-ink-400">
            {t("craft.itemLevel")}
            <input
              type="number"
              min={1}
              max={100}
              value={itemLevel}
              onChange={(event) => {
                const level = Math.max(1, Math.min(100, Number(event.target.value) || 1));
                setItemLevel(level);
                restart(base, level);
              }}
              className={clsx(FIELD, "w-24 text-right tabular-nums")}
            />
          </label>
          {/* Desfazer e recomeçar andam juntos: quebram de linha juntos, sem um botão solto embaixo. */}
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={undo} disabled={past.length === 0}>
              {t("craft.undo")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => restart()}>
              {t("craft.restart")}
            </Button>
          </div>
        </div>

        {item ? <ItemView item={item} /> : null}
        {refusal && item ? (
          <p role="alert" className="text-sm text-danger-400">
            {t(REFUSALS[refusal], { rarity: t(RARITY_NAMES[item.rarity]).toLowerCase() })}
          </p>
        ) : null}

        {item?.hidden && options.length > 0 ? (
          <section className="flex flex-col gap-2 rounded-panel bg-base-900 p-4 ring-1 ring-accent-500">
            <h2 className="text-sm font-semibold text-ink-100">{t("craft.revealTitle")}</h2>
            <p className="text-xs text-ink-400">{t("craft.revealHint")}</p>
            <div className="flex flex-col gap-1">
              {options.map((mod) => (
                <button key={mod.id} type="button" onClick={() => choose(mod)} className="rounded-md bg-base-800 px-3 py-2 text-left text-sm text-ink-100 hover:bg-base-700">
                  <ModText text={mod.x} />
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {exaltPool !== null ? (
          <p className="text-xs text-ink-400">
            {t("craft.nextExalt", { count: exaltPool === 0 ? 0 : Math.round(1 / exaltPool), chance: percent(exaltPool) })}
          </p>
        ) : null}

        <section className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-ink-100">{t("craft.spent")}</h2>
            {Object.keys(spent).length === 0 ? <p className="text-xs text-ink-500">{t("craft.spentEmpty")}</p> : null}
            <ul className="flex flex-col text-sm">
              {Object.entries(spent).map(([name, count]) => (
                <li key={name} className="flex justify-between gap-2 py-0.5 odd:bg-[var(--ui-row-alt)]">
                  <span className="text-rarity-currency">{name}</span>
                  <span className="text-ink-100 tabular-nums">{count}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-ink-100">{t("craft.history")}</h2>
            <ol className="flex flex-col text-xs text-ink-400">
              {history.map((line, index) => (
                <li key={`${history.length - index}`}>{line}</li>
              ))}
            </ol>
          </div>
        </section>
      </div>

      <aside className="flex flex-col gap-4 self-start">
        <section className="flex flex-col gap-2 rounded-panel bg-base-900 p-4 ring-1 ring-line">
          <h2 className="text-sm font-semibold text-ink-100">{t("craft.currencies")}</h2>
          {TIERED.map(({ kind, name }) => (
            // Uma linha por moeda: o botão de usar e, ao lado, o tier (sem uma faixa extra para cada uma).
            <div key={kind} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => use({ kind, tier: tiers[kind], omens: omensFor(kind) })}
                title={currencyName({ kind, tier: tiers[kind] })}
                className="min-w-0 flex-1 truncate rounded-md bg-base-800 px-3 py-1.5 text-left text-sm text-rarity-currency hover:bg-base-700"
              >
                {currencyName({ kind, tier: tiers[kind] })}
              </button>
              <div role="radiogroup" aria-label={name} className="flex shrink-0 rounded-md p-0.5 ring-1 ring-line ring-inset">
                {(["base", "greater", "perfect"] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    role="radio"
                    aria-checked={tiers[kind] === tier}
                    title={tier === "base" ? t(TIER_NAMES[tier]) : `${t(TIER_NAMES[tier])}: ${t("craft.tierMin", { level: MIN_LEVEL[kind][tier] })}`}
                    onClick={() => setTiers((current) => ({ ...current, [kind]: tier }))}
                    className="rounded px-1.5 py-0.5 text-[11px] text-ink-500 hover:text-ink-200 aria-checked:bg-base-700 aria-checked:text-ink-100"
                  >
                    {t(TIER_NAMES[tier])}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {SIMPLE.map(({ kind, name }) => (
            <button
              key={kind}
              type="button"
              onClick={() => use(kind === "annul" ? { kind, omens: omensFor("annul") } : { kind })}
              className="rounded-md bg-base-800 px-3 py-1.5 text-left text-sm text-rarity-currency hover:bg-base-700"
            >
              {name}
            </button>
          ))}
        </section>

        <section className="flex flex-col gap-1 rounded-panel bg-base-900 p-4 ring-1 ring-line">
          <h2 className="text-sm font-semibold text-ink-100">{t("craft.omens")}</h2>
          <p className="mb-1 text-xs text-ink-500">{t("craft.omensHint")}</p>
          {OMENS.map((omen) => (
            <label key={omen} className="flex items-center gap-2 text-xs text-ink-200">
              <input type="checkbox" checked={omens.includes(omen)} onChange={() => toggleOmen(omen)} className="accent-accent-500" />
              {OMEN_NAMES[omen]}
            </label>
          ))}
        </section>
      </aside>
    </div>
  );
}

/** O texto do mod, uma linha por efeito (mods híbridos vêm com quebra). */
function ModText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, index) => (
        <span key={index} className="block">
          {line}
        </span>
      ))}
    </>
  );
}

function ItemView({ item }: { item: CraftItem }) {
  const t = useT();
  const prefixes = item.mods.filter((mod) => mod.prefix);
  const suffixes = item.mods.filter((mod) => !mod.prefix);
  return (
    <section className="flex flex-col gap-2 rounded-panel bg-base-900 p-4 ring-1 ring-line" aria-live="polite">
      <div>
        <h2 className={clsx("font-display text-lg font-semibold", RARITY_CLASS[item.rarity])}>{item.base.name}</h2>
        <p className="text-xs text-ink-500">
          {t(RARITY_NAMES[item.rarity])} · {t("craft.itemLevel")} {item.itemLevel}
        </p>
      </div>
      {item.mods.length === 0 && !item.hidden ? <p className="text-sm text-ink-500">{t("craft.noMods")}</p> : null}
      <ul className="flex flex-col gap-1 text-sm">
        {[...prefixes, ...suffixes].map((mod) => (
          <ModRow key={`${mod.id}-${mod.prefix}`} mod={mod} />
        ))}
        {item.hidden ? (
          <li className="rounded-md bg-base-800 px-2 py-1 text-xs text-accent-400 italic">
            {t("craft.hidden", { side: t(item.hidden === "prefix" ? "craft.prefix" : "craft.suffix").toLowerCase() })}
          </li>
        ) : null}
      </ul>
    </section>
  );
}

function ModRow({ mod }: { mod: RolledMod }) {
  const t = useT();
  const side = t(mod.prefix ? "craft.prefix" : "craft.suffix");
  return (
    <li className="flex items-start gap-2" title={t("craft.modTitle", { side, tier: mod.tier, level: mod.level, range: mod.range.replaceAll("\n", " / ") })}>
      <span className="mt-0.5 w-12 shrink-0 text-[11px] text-ink-500">
        {mod.prefix ? "P" : "S"} {t("craft.tier", { tier: mod.tier })}
      </span>
      <span className={clsx("min-w-0 flex-1", mod.desecrated ? "text-accent-400" : "text-rarity-magic")}>
        <ModText text={mod.text} />
      </span>
      {mod.desecrated ? <span className="shrink-0 text-[11px] text-accent-400">{t("craft.desecrated")}</span> : null}
    </li>
  );
}
