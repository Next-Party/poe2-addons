import { onStorageChange } from "@shared/lib/storage-sync";
import { useCallback, useEffect, useState } from "react";
import type { BuildPhases, BuildSummary } from "./pob";

/*
  A build da pessoa fica neste PC, no localStorage do site dos addons: o código colado (para ela abrir de novo no PoB)
  e o resumo. Só o resumo vai à sala de voz.
*/

const MINE_KEY = "poe2-build.mine";

export interface MyBuild {
  code: string;
  build: BuildSummary;
  at: string;
  /** As fases do código (árvores, gemas e itens por nível); a build guardada antes da 0.2.0 ganha ao abrir. */
  phases?: BuildPhases;
}

function readMine(): MyBuild | null {
  try {
    const value = JSON.parse(localStorage.getItem(MINE_KEY) ?? "null") as MyBuild | null;
    return value && typeof value.code === "string" && value.build?.v === 1 ? value : null;
  } catch {
    return null;
  }
}

export function useMyBuild(): { mine: MyBuild | null; save: (next: MyBuild | null) => void } {
  const [mine, setMine] = useState<MyBuild | null>(readMine);
  useEffect(() => onStorageChange(MINE_KEY, () => setMine(readMine())), []);
  const save = useCallback((next: MyBuild | null) => {
    if (next) localStorage.setItem(MINE_KEY, JSON.stringify(next));
    else localStorage.removeItem(MINE_KEY);
    setMine(next);
  }, []);
  return { mine, save };
}

/*
  O nível do personagem: o do log do jogo (a linha "Nome (Classe) is now level N"), ou o que a pessoa digitou. O último
  que chegou vale; o próximo nível do log passa por cima do digitado.
*/

const LEVEL_KEY = "poe2-build.level";
const NOTICE_KEY = "poe2-build.phaseNotice";

export interface CharacterLevel {
  level: number;
  /** Do log: o nome e a classe do personagem. */
  character?: string;
  className?: string;
  from: "log" | "manual";
  at: number;
}

export function readLevel(): CharacterLevel | null {
  try {
    const value = JSON.parse(localStorage.getItem(LEVEL_KEY) ?? "null") as CharacterLevel | null;
    return value && Number.isInteger(value.level) && value.level >= 1 && value.level <= 100 ? value : null;
  } catch {
    return null;
  }
}

export function writeLevel(next: CharacterLevel | null): void {
  if (next) localStorage.setItem(LEVEL_KEY, JSON.stringify({ ...next, level: Math.max(1, Math.min(100, Math.round(next.level))) }));
  else localStorage.removeItem(LEVEL_KEY);
}

export function useCharacterLevel(): [CharacterLevel | null, (next: CharacterLevel | null) => void] {
  const [level, setLevel] = useState<CharacterLevel | null>(readLevel);
  useEffect(() => onStorageChange(LEVEL_KEY, () => setLevel(readLevel())), []);
  const save = useCallback((next: CharacterLevel | null) => {
    writeLevel(next);
    setLevel(readLevel());
  }, []);
  return [level, save];
}

/*
  Os personagens que o log mostrou subindo de nível, e o da build. O log só diz o nome quando o personagem sobe de
  nível, então "o último que subiu" é o que está jogando; escolher um nome faz o addon ignorar os outros.
*/

const SEEN_KEY = "poe2-build.seen";
const CHARACTER_KEY = "poe2-build.character";
const MAX_SEEN = 20;

export type SeenCharacters = Record<string, { level: number; className: string; at: number }>;

export function readSeen(): SeenCharacters {
  try {
    const value = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value as Record<string, SeenCharacters[string]>).filter(([name, entry]) => name.length <= 40 && entry && Number.isInteger(entry.level) && typeof entry.at === "number"),
    );
  } catch {
    return {};
  }
}

/** Guarda o nível de um personagem do log; acima do limite, sai o que subiu há mais tempo. */
export function rememberCharacter(name: string, level: number, className: string, at: number): void {
  const seen = { ...readSeen(), [name]: { level, className, at } };
  const kept = Object.entries(seen)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, MAX_SEEN);
  localStorage.setItem(SEEN_KEY, JSON.stringify(Object.fromEntries(kept)));
}

/** O personagem da build; nulo: o último que subiu de nível. */
export const readBuildCharacter = (): string | null => localStorage.getItem(CHARACTER_KEY);

export function useBuildCharacter(): { character: string | null; seen: SeenCharacters; choose: (name: string | null) => void } {
  const [character, setCharacter] = useState<string | null>(readBuildCharacter);
  const [seen, setSeen] = useState<SeenCharacters>(readSeen);
  useEffect(() => onStorageChange(CHARACTER_KEY, () => setCharacter(readBuildCharacter())), []);
  useEffect(() => onStorageChange(SEEN_KEY, () => setSeen(readSeen())), []);
  const choose = useCallback((name: string | null) => {
    if (name) localStorage.setItem(CHARACTER_KEY, name);
    else localStorage.removeItem(CHARACTER_KEY);
    setCharacter(name);
    // O nível passa a ser o do escolhido, se o log já mostrou.
    const entry = name ? readSeen()[name] : null;
    if (entry) writeLevel({ level: entry.level, character: name!, className: entry.className, from: "log", at: entry.at });
  }, []);
  return { character, seen, choose };
}

/** Chegou uma fase nova (pelo nível do log): o painel mostra o aviso por alguns minutos. */
export interface PhaseNotice {
  key: string;
  level: number;
  at: number;
}

export const NOTICE_MS = 3 * 60_000;

export function writeNotice(notice: PhaseNotice): void {
  localStorage.setItem(NOTICE_KEY, JSON.stringify(notice));
}

function readNotice(): PhaseNotice | null {
  try {
    const value = JSON.parse(localStorage.getItem(NOTICE_KEY) ?? "null") as PhaseNotice | null;
    return value && typeof value.key === "string" && typeof value.at === "number" ? value : null;
  } catch {
    return null;
  }
}

export function usePhaseNotice(): PhaseNotice | null {
  const [notice, setNotice] = useState<PhaseNotice | null>(readNotice);
  useEffect(() => onStorageChange(NOTICE_KEY, () => setNotice(readNotice())), []);
  return notice;
}
