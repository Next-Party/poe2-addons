import { PanelBody } from "@shared/components/PanelBody";
import { desktopOverlayInteract } from "@shared/host/desktop";
import { useLocale, useT } from "@shared/i18n";
import { closeOnLeave } from "@shared/lib/close-on-leave";
import { isPreview, usePanelClose, usePanelOption } from "@shared/lib/panel";
import { useMessages } from "@shared/lib/page-messages";
import { useZones } from "@shared/lib/poe2-data";
import { useEffect, useMemo, useRef, useState } from "react";
import { advance, back, currentStep, goTo, isDone, isFinished, searchSteps, setDone, stepsOf } from "./campaign";
import { useCharacters, useNotes, useSkipOptional } from "./campaign-store";
import { CAMPAIGN_EDIT } from "./CampaignWatch";
import { NoteField } from "./NoteField";
import { StepCheck } from "./StepCheck";
import { actLabel, ZoneCard } from "./ZoneCard";

/** Quantas áreas concluídas a edição mostra acima da atual, para desmarcar e voltar sem procurar. */
const RECENT = 4;

/**
 * A campanha sobre o jogo: a área do passo atual e a próxima. Pelo atalho de editar, o painel pega o mouse e o teclado
 * para a pessoa voltar, avançar, desmarcar uma área recente (a campanha volta para ela), procurar outra área e
 * escrever a nota dali, sem sair do jogo. Voltar ao jogo fecha a edição.
 */
export function CampaignPanel() {
  const t = useT();
  const locale = useLocale();
  const preview = useMemo(isPreview, []);
  const { data } = useZones();
  const steps = useMemo(() => (data ? stepsOf(data, locale) : []), [data, locale]);
  const { active, update } = useCharacters();
  const progress = active.progress;
  const [skipOptional] = useSkipOptional();
  const { notes, save } = useNotes();
  const compact = usePanelOption("compact", false);
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);

  useMessages((message) => {
    if (message.type === CAMPAIGN_EDIT) setEditing((current) => !current);
  });
  usePanelClose(() => setEditing(false), editing && !preview);

  useEffect(() => {
    if (!editing || preview) return;
    desktopOverlayInteract(true);
    search.current?.focus();
    const stop = () => setEditing(false);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && stop();
    // Voltar ao jogo fecha; arrastar pelo cabeçalho do card, não.
    const stopLeave = closeOnLeave(stop);
    window.addEventListener("keydown", onKey);
    return () => {
      stopLeave();
      window.removeEventListener("keydown", onKey);
      desktopOverlayInteract(false);
      setQuery("");
    };
  }, [editing, preview]);

  const step = currentStep(steps, progress.step);
  if (!step) return null;
  const found = searchSteps(steps, query);
  const finished = isFinished(steps, progress);
  const recent = steps.slice(Math.max(0, step.index - RECENT), step.index + 1);
  const pick = (zoneId: string) => {
    update((current) => goTo(steps, current, zoneId));
    setQuery("");
  };

  return (
    <PanelBody label={t("poe2.campTitle")} className="gap-2">
      {finished ? <p className="font-semibold text-success-400">{t("poe2.campFinished")}</p> : null}
      <ZoneCard step={step} steps={steps} note={notes[step.id]} compact={compact && !editing} />
      {editing ? (
        <div className="flex flex-col gap-1.5 border-t border-line pt-2">
          <div className="flex gap-1">
            <button type="button" onClick={() => update((current) => back(steps, current, skipOptional))} className="flex-1 rounded bg-base-800 px-2 py-1 text-ink-200 hover:bg-base-700">
              {t("poe2.campPrevious")}
            </button>
            <button
              type="button"
              onClick={() => update((current) => advance(steps, current, Date.now(), skipOptional))}
              disabled={finished}
              className="flex-1 rounded bg-accent-500 px-2 py-1 font-semibold text-on-accent hover:bg-accent-400 disabled:opacity-50"
            >
              {t("poe2.campAdvance")}
            </button>
          </div>
          <div className="flex flex-col" role="group" aria-label={t("poe2.campRecent")}>
            {recent.map((item) => (
              <StepCheck
                key={item.id}
                step={item}
                done={isDone(item, steps, progress)}
                current={item.id === step.id}
                hasNote={!!notes[item.id]}
                onCheck={(checked) => update((current) => setDone(steps, current, item.id, checked, Date.now()))}
              />
            ))}
          </div>
          <input
            ref={search}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && found[0]) pick(found[0].id);
            }}
            placeholder={t("poe2.campSearch")}
            aria-label={t("poe2.campSearch")}
            className="h-7 rounded bg-base-800 px-2 text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500"
          />
          {found.length > 0 ? (
            <ul className="flex flex-col">
              {found.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => pick(item.id)} className="w-full rounded px-1 py-0.5 text-left text-ink-200 hover:bg-base-800">
                    {item.name} <span className="text-ink-500">· {actLabel(t, item)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <label className="flex flex-col gap-0.5 text-ink-400">
            {t("poe2.campNote")}
            <NoteField
              key={step.id}
              zoneId={step.id}
              note={notes[step.id]}
              save={save}
              rows={2}
              className="rounded bg-base-800 p-1.5 text-ink-100 ring-1 ring-line ring-inset focus:ring-accent-500"
            />
          </label>
        </div>
      ) : null}
    </PanelBody>
  );
}
