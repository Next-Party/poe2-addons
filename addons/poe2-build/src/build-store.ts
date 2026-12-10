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
