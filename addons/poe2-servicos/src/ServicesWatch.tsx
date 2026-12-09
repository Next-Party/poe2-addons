import { useCurrentUserId } from "@shared/host/account";
import { desktopAddonShortcut } from "@shared/host/desktop";
import { toElectron } from "@shared/host/hotkeys";
import { type AddonMessageEvent, realtime, RealtimeEvent } from "@shared/host/realtime";
import { userIdFromIdentity, useVoiceConnectionStore } from "@shared/host/voice";
import { useAddonShortcutKey } from "@shared/lib/addon-shortcuts";
import { useMessages, usePublish } from "@shared/lib/page-messages";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Ad, type BoardMessage, encodeBoard, readBoard, SERVICES_APP_ID } from "./services";
import { useMyAds } from "./services-store";

/** O mural pronto, para o painel e a interface. */
export const BOARD_STATE = "board";
/** Aberto ou fechado, para o painel. */
export const BOARD_OPEN = "board.open";
/** Do painel: a pessoa fechou ou voltou ao jogo. */
export const BOARD_CLOSE = "board.close";

export interface BoardEntry {
  userId: string;
  /** O nome da pessoa no NextParty. */
  name: string;
  me: boolean;
  ad: Ad;
}

export interface BoardState {
  /** Nulo fora de uma sala de voz. */
  channelId: string | null;
  entries: BoardEntry[];
}

const same = (a: string | undefined | null, b: string | undefined | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/**
 * A página de fundo dos serviços: manda os anúncios da pessoa a quem está na mesma sala de voz (ao entrar, ao mudar e
 * quando alguém novo pede), guarda os dos outros e ouve o atalho do painel. Nada fica no servidor. Não desenha nada.
 */
export function ServicesWatch() {
  const me = useCurrentUserId();
  const { ads } = useMyAds();
  const channelId = useVoiceConnectionStore((state) => state.target?.channelId ?? null);
  const participants = useVoiceConnectionStore((state) => state.session?.room.participants);
  const [theirs, setTheirs] = useState<Record<string, Ad[]>>({});
  const [open, setOpen] = useState(false);

  const send = (message: BoardMessage) => {
    const target = useVoiceConnectionStore.getState().target?.channelId;
    if (target) realtime.addonSend(target, SERVICES_APP_ID, encodeBoard(message));
  };
  const latest = useRef({ ads, send });
  latest.current = { ads, send };

  // Na sala nova: esquece o mural de antes, pede os anúncios dos outros e manda os seus.
  useEffect(() => {
    setTheirs({});
    if (!channelId) return;
    latest.current.send({ t: "hello" });
    latest.current.send({ t: "ads", ads: [...latest.current.ads] });
  }, [channelId]);

  // Mudou os anúncios: avisa a sala.
  const sentOnce = useRef(false);
  useEffect(() => {
    if (!sentOnce.current) {
      sentOnce.current = true;
      return;
    }
    latest.current.send({ t: "ads", ads: [...ads] });
  }, [ads]);

  useEffect(
    () =>
      realtime.on(RealtimeEvent.AddonMessage, (payload) => {
        const event = payload as AddonMessageEvent | null;
        const target = useVoiceConnectionStore.getState().target?.channelId;
        if (!event || !same(event.applicationId, SERVICES_APP_ID) || !same(event.channelId, target)) return;
        const message = readBoard(event.payload);
        if (!message) return;
        if (message.t === "hello") latest.current.send({ t: "ads", ads: [...latest.current.ads] });
        else setTheirs((current) => ({ ...current, [event.userId.toLowerCase()]: message.ads }));
      }),
    [],
  );

  const key = useAddonShortcutKey("services");
  useEffect(() => {
    const accelerator = toElectron(key);
    if (!accelerator) return;
    return desktopAddonShortcut("services")?.listen([accelerator], () => setOpen((current) => !current));
  }, [key]);
  useMessages((message) => {
    if (message.type === BOARD_CLOSE) setOpen(false);
  });

  const state = useMemo((): BoardState => {
    if (!channelId) return { channelId: null, entries: [] };
    const entries: BoardEntry[] = [];
    for (const person of participants ?? []) {
      const userId = userIdFromIdentity(person.identity);
      const isMe = same(userId, me);
      for (const ad of isMe ? ads : (theirs[userId.toLowerCase()] ?? [])) entries.push({ userId, name: person.name || "?", me: isMe, ad });
    }
    // Os dos outros primeiro: são os que a pessoa procura.
    entries.sort((a, b) => Number(a.me) - Number(b.me) || a.ad.category.localeCompare(b.ad.category) || a.name.localeCompare(b.name));
    return { channelId, entries };
  }, [channelId, participants, theirs, me, ads]);

  usePublish(BOARD_STATE, state, ["panels", "interface"]);
  usePublish(BOARD_OPEN, open, ["panels"]);
  return null;
}
