import { PanelBody } from "@shared/components/PanelBody";
import { useT } from "@shared/i18n";
import { isPreview } from "@shared/lib/panel";
import { useNow } from "@shared/lib/use-now";
import { useMemo } from "react";
import { NOTICE_MS, type CharacterLevel, useCharacterLevel, useMyBuild, usePhaseNotice } from "./build-store";
import { type BuildPhases, parsePhases } from "./pob";
import { SAMPLE_PHASED_XML } from "./pob-sample";
import { levelText, PhaseView } from "./PhaseView";

/** A prévia: a build de exemplo com fases e um personagem no nível 32. */
function sample(): { phases: BuildPhases; level: CharacterLevel } {
  return { phases: parsePhases(SAMPLE_PHASED_XML), level: { level: 32, character: "Ana", className: "Ranger", from: "log", at: 0 } };
}

/**
 * A fase da build sobre o jogo: pelo nível do personagem (do log do jogo ou digitado), a árvore, as gemas e os itens que
 * usar agora. Quando o nível muda de fase, mostra o aviso por alguns minutos. Não pega o mouse: é só para ver.
 */
export function PhasePanel() {
  const t = useT();
  const preview = useMemo(() => (isPreview() ? sample() : null), []);
  const { mine } = useMyBuild();
  const [stored] = useCharacterLevel();
  const notice = usePhaseNotice();
  const now = useNow(15_000, !!notice);
  const phases = preview?.phases ?? mine?.phases;
  const level = preview?.level ?? stored;

  if (!phases)
    return (
      <PanelBody label={t("poe2.phaseTitle")}>
        <p className="text-ink-400">{t("poe2.phaseNoBuild")}</p>
      </PanelBody>
    );
  if (!level)
    return (
      <PanelBody label={t("poe2.phaseTitle")}>
        <p className="text-ink-400">{t("poe2.phaseNoLevel")}</p>
      </PanelBody>
    );
  const fresh = notice && notice.level === level.level && now - notice.at < NOTICE_MS;
  return (
    <PanelBody label={t("poe2.phaseTitle")} className="gap-1.5">
      <p className="text-ink-300">{levelText(t, level, true)}</p>
      {fresh ? <p className="font-semibold text-accent-300">{t("poe2.phaseNew", { level: level.level })}</p> : null}
      <PhaseView phases={phases} level={level.level} compact />
    </PanelBody>
  );
}
