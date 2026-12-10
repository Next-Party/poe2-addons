import { desktopAddonShortcut, desktopGameFiles } from "@shared/host/desktop";
import { toElectron } from "@shared/host/hotkeys";
import { useAddonShortcutKey } from "@shared/lib/addon-shortcuts";
import { sendTo } from "@shared/lib/page-messages";
import { useZones } from "@shared/lib/poe2-data";
import { useEffect, useMemo, useRef } from "react";
import { advance, back, stepsOf } from "./campaign";
import { activateByName, readAutoLog, readSkipOptional, updateActiveProgress } from "./campaign-store";
import { createLogTail, enterArea } from "./game-log";

/** O atalho de editar foi apertado: o painel abre a edição (ou fecha, se já estava aberta). */
export const CAMPAIGN_EDIT = "campaign.edit";
/** O atalho do mapa foi apertado: o painel do mapa pega o mouse para a pessoa escolher a pista (ou solta, se já pegou). */
export const MAP_PICK = "campaign.map";

/**
 * De quanto em quanto tempo olha se o log cresceu. Um erro solto (o antivírus segurando o arquivo um instante) só faz
 * tentar de novo, sem perder a posição; vários seguidos (host antigo, pasta sumiu) esquecem a pasta e esperam mais.
 */
const LOG_EVERY_MS = 1000;
const LOG_RETRY_MS = 30_000;
const LOG_FAILS_TO_RESET = 5;

/**
 * A página de fundo da campanha: ouve os atalhos de avançar, voltar e editar e acompanha o log do jogo (Client.txt).
 * Avançar, voltar e entrar numa área nova mudam o passo guardado (o painel relê); editar avisa o painel. Nada vai ao
 * jogo: os atalhos só mexem na sobreposição e o log só é lido. Não desenha nada.
 */
export function CampaignWatch() {
  const { data } = useZones();
  const steps = useMemo(() => (data ? stepsOf(data) : []), [data]);
  const latest = useRef(steps);
  latest.current = steps;

  // O log: só lê o que cresceu e só avança (voltar à cidade não desmarca nada). Desligado na interface, nem lê.
  useEffect(() => {
    const files = desktopGameFiles();
    if (!files) return;
    const tail = createLogTail(files);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let fails = 0;
    const loop = async () => {
      let wait = LOG_EVERY_MS;
      try {
        if (!readAutoLog() || latest.current.length === 0) {
          tail.reset();
        } else {
          const { areas, levels } = await tail.tick();
          // Subiu de nível um personagem que a campanha conhece pelo nome: ele passa a ser o ativo, antes das áreas.
          const last = levels.at(-1);
          if (last) activateByName(last.character);
          for (const { area } of areas) updateActiveProgress((progress) => enterArea(latest.current, progress, area, Date.now()));
        }
        fails = 0;
      } catch {
        fails += 1;
        if (fails >= LOG_FAILS_TO_RESET) {
          tail.reset();
          fails = 0;
          wait = LOG_RETRY_MS;
        }
      }
      if (!stopped) timer = setTimeout(() => void loop(), wait);
    };
    void loop();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  const next = useAddonShortcutKey("next");
  const previous = useAddonShortcutKey("previous");
  // Não "edit": esse id é o atalho do editor do overlay, que o host guarda à parte.
  const edit = useAddonShortcutKey("campaign");

  // Antes de as áreas chegarem (ou se não chegaram), os atalhos não fazem nada: o progresso guardado fica como está.
  useEffect(() => {
    const accelerator = toElectron(next);
    if (!accelerator) return;
    return desktopAddonShortcut("next")?.listen([accelerator], () => {
      if (latest.current.length > 0) updateActiveProgress((progress) => advance(latest.current, progress, Date.now(), readSkipOptional()));
    });
  }, [next]);
  useEffect(() => {
    const accelerator = toElectron(previous);
    if (!accelerator) return;
    return desktopAddonShortcut("previous")?.listen([accelerator], () => {
      if (latest.current.length > 0) updateActiveProgress((progress) => back(latest.current, progress, readSkipOptional()));
    });
  }, [previous]);
  useEffect(() => {
    const accelerator = toElectron(edit);
    if (!accelerator) return;
    return desktopAddonShortcut("campaign")?.listen([accelerator], () => sendTo("panels", { type: CAMPAIGN_EDIT }));
  }, [edit]);
  const map = useAddonShortcutKey("map");
  useEffect(() => {
    const accelerator = toElectron(map);
    if (!accelerator) return;
    return desktopAddonShortcut("map")?.listen([accelerator], () => sendTo("panels", { type: MAP_PICK }));
  }, [map]);
  return null;
}
