import { PanelBody } from "@shared/components/PanelBody";
import { desktopOverlayInteract } from "@shared/host/desktop";
import { useT } from "@shared/i18n";
import { closeOnLeave } from "@shared/lib/close-on-leave";
import { isPreview, usePanelClose, usePanelOption } from "@shared/lib/panel";
import { useMessages } from "@shared/lib/page-messages";
import { useZones } from "@shared/lib/poe2-data";
import { useEffect, useMemo, useRef, useState } from "react";
import { currentStep, moveStep, searchSteps, stepsOf } from "./campaign";
import { useNotes, useStep } from "./campaign-store";
import { CAMPAIGN_EDIT } from "./CampaignWatch";
import { ZoneCard } from "./ZoneCard";

/**
 * A campanha sobre o jogo: a área do passo atual e a próxima. Pelo atalho de editar, o painel pega o mouse e o teclado
 * para a pessoa voltar, avançar, procurar outra área e escrever a nota dali, sem sair do jogo. Voltar ao jogo fecha a
 * edição.
 */
export function CampaignPanel() {
  const t = useT();
  const preview = useMemo(isPreview, []);
  const { data } = useZones();
  const steps = useMemo(() => (data ? stepsOf(data) : []), [data]);
  const [zoneId, choose] = useStep();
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

  const step = currentStep(steps, zoneId);
  if (!step) return null;
  const found = searchSteps(steps, query);

  return (
    <PanelBody label={t("poe2.campTitle")} className="gap-2">
      <ZoneCard step={step} steps={steps} note={notes[step.id]} compact={compact && !editing} />
      {editing ? (
        <div className="flex flex-col gap-1.5 border-t border-line pt-2">
          <div className="flex gap-1">
            <button type="button" onClick={() => choose(moveStep(steps, step.id, -1))} className="flex-1 rounded bg-base-800 px-2 py-1 text-ink-200 hover:bg-base-700">
              {t("poe2.campPrevious")}
            </button>
            <button type="button" onClick={() => choose(moveStep(steps, step.id, 1))} className="flex-1 rounded bg-accent-500 px-2 py-1 font-semibold text-on-accent hover:bg-accent-400">
              {t("poe2.campAdvance")}
            </button>
          </div>
          <input
            ref={search}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("poe2.campSearch")}
            aria-label={t("poe2.campSearch")}
            className="h-7 rounded bg-base-800 px-2 text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500"
          />
          {found.length > 0 ? (
            <ul className="flex flex-col">
              {found.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      choose(item.id);
                      setQuery("");
                    }}
                    className="w-full rounded px-1 py-0.5 text-left text-ink-200 hover:bg-base-800"
                  >
                    {item.name} <span className="text-ink-500">· {t("poe2.campAct", { act: item.act })}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <label className="flex flex-col gap-0.5 text-ink-400">
            {t("poe2.campNote")}
            <textarea
              key={step.id}
              defaultValue={notes[step.id] ?? ""}
              onBlur={(event) => save(step.id, event.target.value)}
              rows={2}
              maxLength={500}
              className="rounded bg-base-800 p-1.5 text-ink-100 ring-1 ring-line ring-inset focus:ring-accent-500"
            />
          </label>
        </div>
      ) : null}
    </PanelBody>
  );
}
