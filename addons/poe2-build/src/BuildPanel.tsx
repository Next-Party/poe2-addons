import { PanelBody } from "@shared/components/PanelBody";
import { useT } from "@shared/i18n";
import { usePanelOption, usePanelState } from "@shared/lib/panel";
import { BuildHeadline } from "./BuildView";
import { parsePob } from "./pob";
import { SAMPLE_POB_XML } from "./pob-sample";
import { PARTY_STATE, type PartyState } from "./BuildWatch";

/** A party de exemplo da prévia: a build de exemplo e duas pessoas inventadas. */
function sampleParty(): PartyState {
  const build = parsePob(SAMPLE_POB_XML);
  return {
    channelId: "preview",
    members: [
      { userId: "a", name: "Ana Vesper", me: true, build },
      { userId: "b", name: "Bruno Kaith", me: false, build: { ...build, cls: "Witch", asc: "Infernalist", level: 88, main: "Fireball" } },
      { userId: "c", name: "Caio Rhen", me: false, build: null },
    ],
  };
}

/**
 * A party sobre o jogo: quem está na sala de voz, com a classe, o nível e a habilidade principal de cada um e, se a
 * pessoa quiser, as gemas do grupo principal. Não pega o mouse: é só para ver.
 */
export function BuildPanel() {
  const t = useT();
  const party = usePanelState<PartyState>(PARTY_STATE, sampleParty);
  const gems = usePanelOption("gems", true);
  if (!party) return null;
  if (!party.channelId)
    return (
      <PanelBody label={t("poe2.buildParty")}>
        <p className="text-ink-400">{t("poe2.buildNoRoom")}</p>
      </PanelBody>
    );
  return (
    <PanelBody label={t("poe2.buildParty")} className="gap-1.5">
      {party.members.map((member) => {
        const main = member.build?.skills.find((skill) => skill.main);
        return (
          <div key={member.userId} className="flex flex-col">
            <p className="flex items-baseline justify-between gap-2">
              <span className="truncate font-semibold text-ink-100">{member.name}</span>
              {member.build ? <BuildHeadline build={member.build} className="shrink-0 text-ink-300" /> : <span className="shrink-0 text-ink-500">{t("poe2.buildNone")}</span>}
            </p>
            {member.build?.main ? <p className="text-rarity-gem">{member.build.main}</p> : null}
            {gems && main && main.gems.length > 1 ? <p className="text-[11px] text-ink-400">{main.gems.slice(1).map((gem) => gem.name).join(" · ")}</p> : null}
          </div>
        );
      })}
    </PanelBody>
  );
}
