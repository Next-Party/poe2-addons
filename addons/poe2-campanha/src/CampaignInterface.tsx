import { AddonShortcutRows } from "@shared/components/AddonShortcutRows";
import { GggNotice } from "@shared/components/Poe2Bits";
import { useLocale, useT, type Translator } from "@shared/i18n";
import { useZones } from "@shared/lib/poe2-data";
import { useNow } from "@shared/lib/use-now";
import { Button } from "@shared/ui/Button";
import { ConfirmDialog } from "@shared/ui/ConfirmDialog";
import { Spinner } from "@shared/ui/Spinner";
import { ToggleRow } from "@shared/ui/ToggleRow";
import { useMemo, useRef, useState } from "react";
import { actTimes, advance, back, currentStep, formatDuration, goTo, isDone, isFinished, notesFromJson, setDone, stepsOf, type Step } from "./campaign";
import { MAX_CHARACTERS, MAX_NAME, useCharacters, useNotes, useSkipOptional, type Character } from "./campaign-store";
import { GameLogRow } from "./GameLogRow";
import { NoteField } from "./NoteField";
import { StepCheck } from "./StepCheck";
import { actLabel, ZoneCard } from "./ZoneCard";

/** O nome para mostrar: o que a pessoa deu ou "Personagem N". */
const characterName = (t: Translator, character: Character, list: readonly Character[]) =>
  character.name.trim() || t("poe2.campCharDefault", { n: list.findIndex((item) => item.id === character.id) + 1 });

/**
 * A interface da campanha: o personagem, a área atual com a nota, a lista de todas as áreas por ato com o checkbox de
 * concluída (desmarcar volta a campanha para a área), o tempo de cada ato, as opções, os atalhos e de onde vêm os dados.
 */
export function CampaignInterface() {
  const t = useT();
  const locale = useLocale();
  const { data, isError } = useZones();
  const steps = useMemo(() => (data ? stepsOf(data, locale) : []), [data, locale]);
  const { chars, active, update, select, add, rename, remove } = useCharacters();
  const progress = active.progress;
  const [skipOptional, setSkipOptional] = useSkipOptional();
  const { notes, save, merge } = useNotes();
  const step = currentStep(steps, progress.step);
  const finished = isFinished(steps, progress);
  const now = useNow(1000, progress.started !== null && !finished);
  const times = actTimes(steps, progress, now);
  const [confirm, setConfirm] = useState<"restart" | "remove" | null>(null);
  const [importMessage, setImportMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const name = characterName(t, active, chars.list);

  const groups = useMemo(() => {
    const byAct = new Map<number, Step[]>();
    for (const item of steps) byAct.set(item.act, [...(byAct.get(item.act) ?? []), item]);
    return [...byAct.values()];
  }, [steps]);

  const exportNotes = () => {
    const blob = new Blob([JSON.stringify({ addon: "poe2-campanha", notes }, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "poe2-campanha-notas.json";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const importNotes = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      const incoming = notesFromJson(JSON.parse(await picked.text()));
      if (!incoming || Object.keys(incoming).length === 0) throw new Error("sem notas");
      merge(incoming);
      setImportMessage({ ok: true, text: t("poe2.campImported", { count: Object.keys(incoming).length }) });
    } catch {
      setImportMessage({ ok: false, text: t("poe2.campImportFailed") });
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-6">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink-100">{t("poe2.campTitle")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">{t("poe2.campIntro")}</p>
        </header>
        {isError ? <p className="text-sm text-danger-400">{t("poe2.campFailed")}</p> : null}
        {!data && !isError ? <Spinner /> : null}

        <section className="flex flex-wrap items-end gap-2" aria-label={t("poe2.campCharacter")}>
          <label className="flex flex-col gap-1 text-xs font-bold text-ink-300">
            {t("poe2.campCharacter")}
            <select
              value={active.id}
              onChange={(event) => select(event.target.value)}
              className="h-8 rounded-md bg-base-800 px-2 text-sm font-normal text-ink-100 ring-1 ring-line ring-inset focus:ring-accent-500"
            >
              {chars.list.map((item) => (
                <option key={item.id} value={item.id}>
                  {characterName(t, item, chars.list)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold text-ink-300">
            {t("poe2.campCharName")}
            <input
              key={active.id}
              defaultValue={active.name}
              maxLength={MAX_NAME}
              placeholder={characterName(t, { ...active, name: "" }, chars.list)}
              onBlur={(event) => rename(active.id, event.target.value.trim())}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              className="h-8 w-48 rounded-md bg-base-800 px-2 text-sm font-normal text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500"
            />
          </label>
          <Button variant="secondary" size="sm" onClick={add} disabled={chars.list.length >= MAX_CHARACTERS}>
            {t("poe2.campCharAdd")}
          </Button>
          {chars.list.length > 1 ? (
            <Button variant="ghost" size="sm" onClick={() => setConfirm("remove")}>
              {t("poe2.campCharRemove")}
            </Button>
          ) : null}
          <p className="w-full text-xs text-ink-500">{t("poe2.campCharNameHint")}</p>
        </section>

        {step ? (
          <section className="grid gap-4 md:grid-cols-[1fr_300px]">
            <div className="flex flex-col gap-3 rounded-panel bg-base-900 p-4 text-sm ring-1 ring-line-strong">
              {finished ? <p className="font-semibold text-success-400">{t("poe2.campFinished")}</p> : null}
              <ZoneCard step={step} steps={steps} />
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => update((current) => back(steps, current, skipOptional))}>
                  {t("poe2.campPrevious")}
                </Button>
                <Button size="sm" onClick={() => update((current) => advance(steps, current, Date.now(), skipOptional))} disabled={finished}>
                  {t("poe2.campAdvance")}
                </Button>
              </div>
              <label className="flex flex-col gap-1 text-xs text-ink-400">
                {t("poe2.campNote")}
                <NoteField
                  key={step.id}
                  zoneId={step.id}
                  note={notes[step.id]}
                  save={save}
                  rows={3}
                  placeholder={t("poe2.campNoteHint")}
                  className="rounded-md bg-base-800 p-2 text-sm text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500"
                />
              </label>
            </div>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-semibold text-ink-100">{t("poe2.campTimes")}</h2>
                {times.length === 0 ? (
                  <p className="text-xs text-ink-500">{t("poe2.campTimesEmpty")}</p>
                ) : (
                  <ul className="flex flex-col text-xs">
                    {times.map((time) => {
                      const first = steps.find((item) => item.act === time.act)!;
                      return (
                        <li key={time.act} className="flex justify-between gap-2 text-ink-300">
                          <span>{actLabel(t, first)}</span>
                          <span className={time.running ? "text-accent-300" : "text-ink-200"}>
                            {time.ms === null ? t("poe2.campTimeUnknown") : time.running ? t("poe2.campTimeRunning", { time: formatDuration(time.ms) }) : formatDuration(time.ms)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <h2 className="text-sm font-semibold text-ink-100">{t("poe2.shortcutsTitle")}</h2>
                <AddonShortcutRows />
              </div>
            </div>
          </section>
        ) : null}

        <section className="flex flex-col gap-2">
          <GameLogRow />
          <ToggleRow label={t("poe2.campSkipOptional")} description={t("poe2.campSkipOptionalHint")} checked={skipOptional} onChange={setSkipOptional} />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirm("restart")} disabled={!progress.step && progress.started === null}>
              {t("poe2.campRestart")}
            </Button>
            <Button variant="outline" size="sm" onClick={exportNotes} disabled={Object.keys(notes).length === 0}>
              {t("poe2.campExport")}
            </Button>
            <Button variant="outline" size="sm" onClick={() => file.current?.click()}>
              {t("poe2.campImport")}
            </Button>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                void importNotes(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            {importMessage ? (
              <p role="status" className={importMessage.ok ? "text-xs text-success-400" : "text-xs text-danger-400"}>
                {importMessage.text}
              </p>
            ) : null}
          </div>
        </section>

        {groups.map((group) => (
          <section key={group[0]!.act} className="flex flex-col gap-1">
            <h2 className="font-display text-base font-semibold text-ink-100">{actLabel(t, group[0]!)}</h2>
            <ol className="grid gap-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {group.map((item) => (
                <li key={item.id}>
                  <StepCheck
                    step={item}
                    done={isDone(item, steps, progress)}
                    current={item.id === step?.id}
                    hasNote={!!notes[item.id]}
                    onCheck={(checked) => update((current) => setDone(steps, current, item.id, checked, Date.now()))}
                  />
                </li>
              ))}
            </ol>
          </section>
        ))}

        <section className="flex flex-col gap-1 text-xs text-ink-500">
          {data ? <p>{t("poe2.campSource", { version: data.source.gameVersion })}</p> : null}
          <GggNotice />
        </section>
      </div>

      <ConfirmDialog
        open={confirm === "restart"}
        title={t("poe2.campRestartTitle")}
        description={t("poe2.campRestartBody", { name })}
        confirmLabel={t("poe2.campRestart")}
        onConfirm={() => {
          const first = steps[0];
          if (first) update((current) => goTo(steps, current, first.id));
          setConfirm(null);
        }}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === "remove"}
        title={t("poe2.campCharRemoveTitle", { name })}
        description={t("poe2.campCharRemoveBody")}
        confirmLabel={t("poe2.campCharRemove")}
        onConfirm={() => {
          remove(active.id);
          setConfirm(null);
        }}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
