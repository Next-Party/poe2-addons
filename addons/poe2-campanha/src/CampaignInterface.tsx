import { AddonShortcutRows } from "@shared/components/AddonShortcutRows";
import { GggNotice } from "@shared/components/Poe2Bits";
import { useT } from "@shared/i18n";
import { useZones } from "@shared/lib/poe2-data";
import { Spinner } from "@shared/ui/Spinner";
import clsx from "clsx";
import { useMemo } from "react";
import { currentStep, stepsOf } from "./campaign";
import { useNotes, useStep } from "./campaign-store";
import { ZoneCard } from "./ZoneCard";

/**
 * A interface da campanha: o passo atual com a nota, a lista de todas as áreas por ato (clicar escolhe o passo), os
 * atalhos e de onde vêm os dados.
 */
export function CampaignInterface() {
  const t = useT();
  const { data, isError } = useZones();
  const steps = useMemo(() => (data ? stepsOf(data) : []), [data]);
  const [zoneId, choose] = useStep();
  const { notes, save } = useNotes();
  const step = currentStep(steps, zoneId);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-6">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink-100">{t("poe2.campTitle")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">{t("poe2.campIntro")}</p>
        </header>
        {isError ? <p className="text-sm text-danger-400">{t("poe2.campFailed")}</p> : null}
        {!data && !isError ? <Spinner /> : null}

        {step ? (
          <section className="grid gap-4 md:grid-cols-[1fr_300px]">
            <div className="rounded-panel bg-base-900 p-4 text-sm ring-1 ring-accent-500">
              <ZoneCard step={step} steps={steps} />
              <label className="mt-3 flex flex-col gap-1 text-xs text-ink-400">
                {t("poe2.campNote")}
                <textarea
                  key={step.id}
                  defaultValue={notes[step.id] ?? ""}
                  onBlur={(event) => save(step.id, event.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder={t("poe2.campNoteHint")}
                  className="rounded-md bg-base-800 p-2 text-sm text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500"
                />
              </label>
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold text-ink-100">{t("poe2.shortcutsTitle")}</h2>
              <AddonShortcutRows />
            </div>
          </section>
        ) : null}

        {data
          ? data.acts.map(({ act }) => (
              <section key={act} className="flex flex-col gap-1">
                <h2 className="font-display text-base font-semibold text-ink-100">{t("poe2.campAct", { act })}</h2>
                <ol className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                  {steps
                    .filter((item) => item.act === act)
                    .map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => choose(item.id)}
                          aria-current={item.id === step?.id ? "step" : undefined}
                          className={clsx(
                            "flex w-full items-baseline justify-between gap-2 rounded px-2 py-1 text-left text-sm hover:bg-base-800",
                            item.id === step?.id ? "bg-base-700 text-ink-100" : item.index < (step?.index ?? 0) ? "text-ink-500" : "text-ink-300",
                          )}
                        >
                          <span className="truncate">
                            {item.name}
                            {notes[item.id] ? <span className="ml-1 text-accent-400">•</span> : null}
                          </span>
                          <span className="shrink-0 text-xs text-ink-500">{item.level}</span>
                        </button>
                      </li>
                    ))}
                </ol>
              </section>
            ))
          : null}

        <section className="flex flex-col gap-1 text-xs text-ink-500">
          {data ? <p>{t("poe2.campSource", { version: data.source.gameVersion })}</p> : null}
          <GggNotice />
        </section>
      </div>
    </div>
  );
}
