import { useCurrentUserId } from "@shared/host/account";
import { desktopGameFiles } from "@shared/host/desktop";
import { playNotificationSound } from "@shared/host/notify";
import { type AddonMessageEvent, realtime, RealtimeEvent } from "@shared/host/realtime";
import { userIdFromIdentity, useVoiceConnectionStore } from "@shared/host/voice";
import { usePublish } from "@shared/lib/page-messages";
import { createLogTail, type LevelUp } from "@shared/lib/poe2-log";
import { useEffect, useMemo, useRef, useState } from "react";
import { readBuildCharacter, readLevel, rememberCharacter, useMyBuild, writeLevel, writeNotice } from "./build-store";
import { BUILD_APP_ID, type BuildPhases, type BuildSummary, decodePobCode, encodeParty, type PartyMessage, parsePhases, phaseKey, readParty } from "./pob";

/** De quanto em quanto tempo olha o log; um erro solto só tenta de novo, vários seguidos esperam mais. */
const LOG_EVERY_MS = 1000;
const LOG_RETRY_MS = 30_000;
const LOG_FAILS_TO_RESET = 5;

/**
 * O nível do personagem pelo log. O que já estava no arquivo só vale se a pessoa não digitou um nível; o que o jogo
 * escreve agora sempre vale e, se a fase da build mudou, avisa (o painel mostra e toca o som).
 */
function useLevelFromLog(phasesOf: () => BuildPhases | undefined) {
  useEffect(() => {
    const files = desktopGameFiles();
    if (!files) return;
    const tail = createLogTail(files);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let fails = 0;
    const store = (up: LevelUp) => writeLevel({ level: up.level, character: up.character, className: up.className, from: "log", at: Date.now() });
    const loop = async () => {
      let wait = LOG_EVERY_MS;
      try {
        const tick = await tail.tick();
        // O que já estava no log: guarda o último nível de cada personagem e, sem nível digitado, usa o da build.
        // A hora sai da ordem no log: quem subiu por último fica por último (e primeiro na lista da interface).
        const history = tick.history?.levels ?? [];
        history.forEach((up, index) => rememberCharacter(up.character, up.level, up.className, Date.now() - (history.length - index)));
        const chosen = readBuildCharacter();
        const ours = (up: LevelUp) => !chosen || up.character.toLowerCase() === chosen.toLowerCase();
        const old = tick.history?.levels.filter(ours).at(-1);
        if (old && readLevel()?.from !== "manual") store(old);
        for (const seen of tick.levels) rememberCharacter(seen.character, seen.level, seen.className, Date.now());
        // Outro personagem subindo de nível não muda a fase da build escolhida.
        for (const up of tick.levels.filter(ours)) {
          const before = readLevel()?.level;
          store(up);
          const phases = phasesOf();
          if (phases && before !== undefined && phaseKey(phases, before) !== phaseKey(phases, up.level)) {
            writeNotice({ key: phaseKey(phases, up.level), level: up.level, at: Date.now() });
            playNotificationSound();
          }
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
  }, [phasesOf]);
}

/** A party pronta, para o painel e a interface. */
export const PARTY_STATE = "party";

export interface PartyMember {
  userId: string;
  name: string;
  me: boolean;
  build: BuildSummary | null;
}

export interface PartyState {
  /** Nulo fora de uma sala de voz. */
  channelId: string | null;
  members: PartyMember[];
}

const same = (a: string | undefined | null, b: string | undefined | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/**
 * A página de fundo da build da party: manda o resumo da build da pessoa a quem está na mesma sala de voz (ao entrar,
 * ao trocar a build e quando alguém novo pede) e guarda o que os outros mandam. Só enquanto a pessoa está na sala; nada
 * fica no servidor. Não desenha nada.
 */
export function BuildWatch() {
  const me = useCurrentUserId();
  const { mine, save } = useMyBuild();

  // A build guardada antes das fases (0.1.0) ou dos nós de cada árvore (0.2.0) ganha as fases uma vez, do código.
  useEffect(() => {
    if (!mine || (mine.phases && mine.phases.trees.every((tree) => tree.hashes))) return;
    void decodePobCode(mine.code)
      .then((xml) => save({ ...mine, phases: parsePhases(xml) }))
      .catch(() => undefined);
  }, [mine, save]);
  const phasesRef = useRef(mine?.phases);
  phasesRef.current = mine?.phases;
  const [phasesOf] = useState(() => () => phasesRef.current);
  useLevelFromLog(phasesOf);
  const channelId = useVoiceConnectionStore((state) => state.target?.channelId ?? null);
  const participants = useVoiceConnectionStore((state) => state.session?.room.participants);
  const [builds, setBuilds] = useState<Record<string, BuildSummary | null>>({});

  const send = (message: PartyMessage) => {
    const target = useVoiceConnectionStore.getState().target?.channelId;
    const payload = encodeParty(message);
    if (target && payload) realtime.addonSend(target, BUILD_APP_ID, payload);
  };
  const latest = useRef({ mine, send });
  latest.current = { mine, send };

  // Na sala nova: esquece a party de antes, pede a build dos outros e manda a sua.
  useEffect(() => {
    setBuilds({});
    if (!channelId) return;
    latest.current.send({ t: "hello" });
    latest.current.send({ t: "build", build: latest.current.mine?.build ?? null });
  }, [channelId]);

  // Trocou a build (ou tirou): avisa a sala.
  const mineBuild = mine?.build ?? null;
  const sentOnce = useRef(false);
  useEffect(() => {
    if (!sentOnce.current) {
      sentOnce.current = true;
      return;
    }
    latest.current.send({ t: "build", build: mineBuild });
  }, [mineBuild]);

  useEffect(
    () =>
      realtime.on(RealtimeEvent.AddonMessage, (payload) => {
        const event = payload as AddonMessageEvent | null;
        const target = useVoiceConnectionStore.getState().target?.channelId;
        if (!event || !same(event.applicationId, BUILD_APP_ID) || !same(event.channelId, target)) return;
        const message = readParty(event.payload);
        if (!message) return;
        if (message.t === "hello") latest.current.send({ t: "build", build: latest.current.mine?.build ?? null });
        else setBuilds((current) => ({ ...current, [event.userId.toLowerCase()]: message.build }));
      }),
    [],
  );

  const state = useMemo((): PartyState => {
    if (!channelId) return { channelId: null, members: [] };
    const members = (participants ?? []).map((person) => {
      const userId = userIdFromIdentity(person.identity);
      const isMe = same(userId, me);
      return { userId, name: person.name || "?", me: isMe, build: isMe ? mineBuild : (builds[userId.toLowerCase()] ?? null) };
    });
    // A pessoa primeiro; depois quem tem build.
    members.sort((a, b) => Number(b.me) - Number(a.me) || Number(!!b.build) - Number(!!a.build) || a.name.localeCompare(b.name));
    return { channelId, members };
  }, [channelId, participants, builds, me, mineBuild]);

  usePublish(PARTY_STATE, state, ["panels", "interface"]);
  return null;
}
