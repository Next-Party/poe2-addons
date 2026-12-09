import { useCurrentUserId } from "@shared/host/account";
import { type AddonMessageEvent, realtime, RealtimeEvent } from "@shared/host/realtime";
import { userIdFromIdentity, useVoiceConnectionStore } from "@shared/host/voice";
import { usePublish } from "@shared/lib/page-messages";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMyBuild } from "./build-store";
import { BUILD_APP_ID, type BuildSummary, encodeParty, type PartyMessage, readParty } from "./pob";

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
  const { mine } = useMyBuild();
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
