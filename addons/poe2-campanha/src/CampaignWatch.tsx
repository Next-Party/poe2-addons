import { desktopAddonShortcut } from "@shared/host/desktop";
import { toElectron } from "@shared/host/hotkeys";
import { useAddonShortcutKey } from "@shared/lib/addon-shortcuts";
import { sendTo } from "@shared/lib/page-messages";
import { useZones } from "@shared/lib/poe2-data";
import { useEffect, useMemo, useRef } from "react";
import { moveStep, stepsOf } from "./campaign";
import { readStep, writeStep } from "./campaign-store";

/** O atalho de editar foi apertado: o painel abre a edição (ou fecha, se já estava aberta). */
export const CAMPAIGN_EDIT = "campaign.edit";

/**
 * A página de fundo da campanha: ouve os atalhos de avançar, voltar e editar. Avançar e voltar mudam o passo guardado
 * (o painel relê); editar avisa o painel. Os atalhos só mexem na sobreposição: nada vai ao jogo. Não desenha nada.
 */
export function CampaignWatch() {
  const { data } = useZones();
  const steps = useMemo(() => (data ? stepsOf(data) : []), [data]);
  const latest = useRef(steps);
  latest.current = steps;

  const next = useAddonShortcutKey("next");
  const previous = useAddonShortcutKey("previous");
  // Não "edit": esse id é o atalho do editor do overlay, que o host guarda à parte.
  const edit = useAddonShortcutKey("campaign");

  useEffect(() => {
    const accelerator = toElectron(next);
    if (!accelerator) return;
    return desktopAddonShortcut("next")?.listen([accelerator], () => writeStep(moveStep(latest.current, readStep(), 1)));
  }, [next]);
  useEffect(() => {
    const accelerator = toElectron(previous);
    if (!accelerator) return;
    return desktopAddonShortcut("previous")?.listen([accelerator], () => writeStep(moveStep(latest.current, readStep(), -1)));
  }, [previous]);
  useEffect(() => {
    const accelerator = toElectron(edit);
    if (!accelerator) return;
    return desktopAddonShortcut("campaign")?.listen([accelerator], () => sendTo("panels", { type: CAMPAIGN_EDIT }));
  }, [edit]);
  return null;
}
