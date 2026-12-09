import { useCurrentUserId } from "@shared/host/account";
import { type AddonMessageEvent, realtime, RealtimeEvent } from "@shared/host/realtime";
import { userIdFromIdentity, useVoiceConnectionStore } from "@shared/host/voice";
import { usePublish } from "@shared/lib/page-messages";
import { useEffect, useMemo, useRef, useState } from "react";
import { encodeFilterMessage, FILTER_APP_ID, type FilterMessage, type FilterRule, type PartyRule, readFilterMessage } from "./filter";
import { useMyRules } from "./filter-store";

/** Os destaques da party, para a interface. */
export const PARTY_RULES = "party-rules";

export interface PartyRulesState {
  /** Nulo fora de uma sala de voz. */
  channelId: string | null;
  rules: PartyRule[];
}

const same = (a: string | undefined | null, b: string | undefined | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/**
 * A página de fundo do filtro: manda os destaques da pessoa a quem está na mesma sala de voz (ao entrar, ao mudar e
 * quando alguém novo pede) e junta os que os outros mandam. Nada fica no servidor. Não desenha nada.
 */
export function FilterWatch() {
  const me = useCurrentUserId();
  const [mine] = useMyRules();
  const channelId = useVoiceConnectionStore((state) => state.target?.channelId ?? null);
  const participants = useVoiceConnectionStore((state) => state.session?.room.participants);
  const [byUser, setByUser] = useState<Record<string, FilterRule[]>>({});

  const send = (message: FilterMessage) => {
    const target = useVoiceConnectionStore.getState().target?.channelId;
    const payload = encodeFilterMessage(message);
    if (target && payload) realtime.addonSend(target, FILTER_APP_ID, payload);
  };
  const latest = useRef({ mine, send });
  latest.current = { mine, send };

  useEffect(() => {
    setByUser({});
    if (!channelId) return;
    latest.current.send({ t: "hello" });
    latest.current.send({ t: "rules", rules: latest.current.mine });
  }, [channelId]);

  const sentOnce = useRef(false);
  useEffect(() => {
    if (!sentOnce.current) {
      sentOnce.current = true;
      return;
    }
    latest.current.send({ t: "rules", rules: mine });
  }, [mine]);

  useEffect(
    () =>
      realtime.on(RealtimeEvent.AddonMessage, (payload) => {
        const event = payload as AddonMessageEvent | null;
        const target = useVoiceConnectionStore.getState().target?.channelId;
        if (!event || !same(event.applicationId, FILTER_APP_ID) || !same(event.channelId, target)) return;
        const message = readFilterMessage(event.payload);
        if (!message) return;
        if (message.t === "hello") latest.current.send({ t: "rules", rules: latest.current.mine });
        else setByUser((current) => ({ ...current, [event.userId.toLowerCase()]: message.rules }));
      }),
    [],
  );

  const state = useMemo((): PartyRulesState => {
    if (!channelId) return { channelId: null, rules: [] };
    const rules: PartyRule[] = [];
    for (const person of participants ?? []) {
      const userId = userIdFromIdentity(person.identity);
      if (same(userId, me)) continue;
      for (const rule of byUser[userId.toLowerCase()] ?? []) rules.push({ ...rule, id: `${userId}:${rule.id}`, from: person.name || "?" });
    }
    return { channelId, rules };
  }, [channelId, participants, byUser, me]);

  usePublish(PARTY_RULES, state, ["interface"]);
  return null;
}
