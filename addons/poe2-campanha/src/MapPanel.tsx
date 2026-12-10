import { PanelBody } from "@shared/components/PanelBody";
import { desktopOverlayInteract } from "@shared/host/desktop";
import { formatAccelerator } from "@shared/host/keys";
import { useLocale, useT } from "@shared/i18n";
import { useAddonShortcutKey } from "@shared/lib/addon-shortcuts";
import { closeOnLeave } from "@shared/lib/close-on-leave";
import { useMessages } from "@shared/lib/page-messages";
import { isPreview, usePanelClose } from "@shared/lib/panel";
import { dataUrl, useZones } from "@shared/lib/poe2-data";
import { Button } from "@shared/ui/Button";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";
import { currentStep, stepsOf } from "./campaign";
import { useCharacters } from "./campaign-store";
import { MAP_PICK } from "./CampaignWatch";
import { layoutKey, type LayoutsFile, optionsAfter, samplesOf } from "./layouts";

const useLayouts = () =>
  useQuery({
    queryKey: ["poe2", "layouts"],
    queryFn: async () => {
      const response = await fetch(dataUrl("layouts.json"), { cache: "no-cache" });
      if (!response.ok) throw new Error(`layouts.json: ${response.status}`);
      return (await response.json()) as LayoutsFile;
    },
    staleTime: Infinity,
  });

const imageUrl = (area: string, variant: string) => new URL(`../layouts/${area}/${variant}.jpg`, window.location.href).toString();

/** A área de exemplo da prévia: o Vilarejo de Ogham, com duas pistas. */
const PREVIEW_AREA = "g1_13_2";

/**
 * O mapa da área sobre o jogo: as pistas do minimapa da área atual da campanha e, escolhida a que bate, o desenho com o
 * caminho. Pelo atalho, o painel pega o mouse para a pessoa clicar na pista; voltar ao jogo devolve o mouse. Os desenhos
 * são do Exile-UI (NOTICE.md).
 */
export function MapPanel() {
  const t = useT();
  const locale = useLocale();
  const preview = useMemo(isPreview, []);
  const { data: zones } = useZones();
  const { data: layouts } = useLayouts();
  const steps = useMemo(() => (zones ? stepsOf(zones, locale) : []), [zones, locale]);
  const { active } = useCharacters();
  const step = currentStep(steps, active.progress.step);
  const area = layouts ? (preview ? PREVIEW_AREA : step ? layoutKey(layouts, step.id) : null) : null;
  const variants = (area && layouts?.areas[area]) || [];
  const [chosen, setChosen] = useState<string | null>(null);
  const [samples, setSamples] = useState(false);
  const [picking, setPicking] = useState(false);
  const key = useAddonShortcutKey("map");

  // Área nova: recomeça das primeiras pistas.
  useEffect(() => {
    setChosen(null);
    setSamples(false);
  }, [area]);

  useMessages((message) => {
    if (message.type === MAP_PICK) setPicking((current) => !current);
  });
  usePanelClose(() => setPicking(false), picking && !preview);
  useEffect(() => {
    if (!picking || preview) return;
    desktopOverlayInteract(true);
    const stop = () => setPicking(false);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && stop();
    const stopLeave = closeOnLeave(stop);
    window.addEventListener("keydown", onKey);
    return () => {
      stopLeave();
      window.removeEventListener("keydown", onKey);
      desktopOverlayInteract(false);
    };
  }, [picking, preview]);

  const options = samples ? samplesOf(variants) : optionsAfter(variants, chosen);
  const final = !samples && chosen !== null && options.length === 0;
  const shown = final ? [chosen] : options;
  const canClick = picking || preview;
  const label = t("poe2.mapTitle");

  if (!layouts) return null;
  if (!area || variants.length === 0)
    return (
      <PanelBody label={label}>
        <p className="text-ink-400">{t("poe2.mapNone", { area: step?.name ?? "" })}</p>
      </PanelBody>
    );

  return (
    <PanelBody label={label} className="gap-1.5">
      <p className="flex items-baseline justify-between gap-2">
        <span className="truncate font-semibold text-ink-100">{preview ? "Vilarejo de Ogham" : step?.name}</span>
        <span className="shrink-0 text-[11px] text-ink-500">
          {final ? t("poe2.mapFinal") : samples ? t("poe2.mapSamples") : t("poe2.mapClue")}
        </span>
      </p>
      <div className={clsx("grid gap-1", shown.length > 1 && !final ? "grid-cols-2" : "grid-cols-1")}>
        {shown.map((variant) => (
          <button
            key={variant}
            type="button"
            disabled={!canClick || final || samples}
            onClick={() => setChosen(variant)}
            className="overflow-hidden rounded ring-1 ring-line enabled:hover:ring-accent-500 disabled:cursor-default"
          >
            <img src={imageUrl(area, variant)} alt={t("poe2.mapImage", { variant })} className="block aspect-square w-full" loading="lazy" />
          </button>
        ))}
      </div>
      {canClick ? (
        <div className="flex flex-wrap gap-1">
          {chosen !== null || samples ? (
            <Button size="sm" variant="secondary" onClick={() => (samples ? setSamples(false) : setChosen(chosen!.includes("_") ? chosen!.slice(0, chosen!.lastIndexOf("_")) : null))}>
              {t("poe2.mapBack")}
            </Button>
          ) : null}
          {!samples && samplesOf(variants).length > 0 ? (
            <Button size="sm" variant="ghost" onClick={() => setSamples(true)}>
              {t("poe2.mapShowSamples")}
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="text-[11px] text-ink-500">{t("poe2.mapHint", { key: key ? formatAccelerator(key) : "" })}</p>
      )}
    </PanelBody>
  );
}
