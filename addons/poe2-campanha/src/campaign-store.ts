import { onStorageChange } from "@shared/lib/storage-sync";
import { useCallback, useEffect, useState } from "react";
import { newProgress, setNote, type Progress } from "./campaign";

/*
  O progresso de cada personagem e as notas de cada área ficam neste PC, no localStorage do site dos addons. O painel
  sobre o jogo, a interface e a página de fundo leem e escrevem o mesmo, e cada um relê quando outro muda.

  As notas são da área, não do personagem: servem a todos. O progresso é de cada personagem.
*/

/** A chave antiga (0.1.0), só com o id da área: vira o progresso do primeiro personagem. */
const LEGACY_STEP_KEY = "poe2-campanha.step";
export const CHARS_KEY = "poe2-campanha.chars";
const NOTES_KEY = "poe2-campanha.notes";
const SKIP_OPTIONAL_KEY = "poe2-campanha.skipOptional";

export interface Character {
  id: string;
  /** Vazio: a interface mostra "Personagem N". */
  name: string;
  progress: Progress;
}

export interface Characters {
  active: string;
  list: Character[];
}

export const MAX_CHARACTERS = 12;
export const MAX_NAME = 40;

const newId = () => Math.random().toString(36).slice(2, 10);

function parseProgress(value: unknown): Progress {
  if (typeof value !== "object" || value === null) return newProgress();
  const raw = value as Record<string, unknown>;
  const done: Record<string, number> = {};
  if (typeof raw.done === "object" && raw.done !== null) {
    for (const [id, stamp] of Object.entries(raw.done)) if (typeof stamp === "number" && Number.isFinite(stamp)) done[id] = stamp;
  }
  return {
    step: typeof raw.step === "string" ? raw.step : null,
    done,
    started: typeof raw.started === "number" && Number.isFinite(raw.started) ? raw.started : null,
  };
}

/** Lê e confere o que está guardado; o que não fecha vira um personagem novo, sem quebrar a página. */
export function parseCharacters(raw: string | null, legacyStep: string | null = null): Characters {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (typeof value === "object" && value !== null && Array.isArray((value as { list?: unknown }).list)) {
      const list = (value as { list: unknown[] }).list
        .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null && typeof (item as { id?: unknown }).id === "string")
        .slice(0, MAX_CHARACTERS)
        .map((item) => ({ id: item.id as string, name: typeof item.name === "string" ? item.name.slice(0, MAX_NAME) : "", progress: parseProgress(item.progress) }));
      if (list.length > 0) {
        const active = (value as { active?: unknown }).active;
        return { active: list.some((item) => item.id === active) ? (active as string) : list[0]!.id, list };
      }
    }
  } catch {
    // Guardado quebrado: começa de novo abaixo.
  }
  const first: Character = { id: newId(), name: "", progress: { ...newProgress(), step: legacyStep } };
  return { active: first.id, list: [first] };
}

export function readCharacters(): Characters {
  return parseCharacters(localStorage.getItem(CHARS_KEY), localStorage.getItem(LEGACY_STEP_KEY));
}

function writeCharacters(chars: Characters): void {
  localStorage.setItem(CHARS_KEY, JSON.stringify(chars));
  localStorage.removeItem(LEGACY_STEP_KEY);
}

export const activeCharacter = (chars: Characters): Character => chars.list.find((item) => item.id === chars.active) ?? chars.list[0]!;

/** Muda o progresso do personagem ativo, lendo o guardado na hora (a página de fundo usa isto nos atalhos). */
export function updateActiveProgress(change: (progress: Progress) => Progress): Characters {
  const chars = readCharacters();
  const active = activeCharacter(chars);
  const progress = change(active.progress);
  if (progress === active.progress) return chars;
  const next = { ...chars, list: chars.list.map((item) => (item.id === active.id ? { ...item, progress } : item)) };
  writeCharacters(next);
  return next;
}

/**
 * O log disse que este personagem subiu de nível: se a campanha tem um com o mesmo nome (sem diferença de maiúsculas),
 * ele passa a ser o ativo. Devolve se trocou.
 */
export function activateByName(name: string): boolean {
  const chars = readCharacters();
  const wanted = name.trim().toLowerCase();
  const match = chars.list.find((item) => item.name.trim().toLowerCase() === wanted);
  if (!match || match.id === chars.active) return false;
  writeCharacters({ ...chars, active: match.id });
  return true;
}

export interface CharactersApi {
  chars: Characters;
  active: Character;
  update: (change: (progress: Progress) => Progress) => void;
  select: (id: string) => void;
  add: () => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
}

export function useCharacters(): CharactersApi {
  const [chars, setChars] = useState<Characters>(readCharacters);
  useEffect(() => onStorageChange(CHARS_KEY, () => setChars(readCharacters())), []);

  const commit = useCallback((change: (current: Characters) => Characters) => {
    const next = change(readCharacters());
    writeCharacters(next);
    setChars(next);
  }, []);

  const update = useCallback((change: (progress: Progress) => Progress) => setChars(updateActiveProgress(change)), []);
  const select = useCallback((id: string) => commit((current) => (current.list.some((item) => item.id === id) ? { ...current, active: id } : current)), [commit]);
  const add = useCallback(
    () =>
      commit((current) => {
        if (current.list.length >= MAX_CHARACTERS) return current;
        const created: Character = { id: newId(), name: "", progress: newProgress() };
        return { active: created.id, list: [...current.list, created] };
      }),
    [commit],
  );
  const rename = useCallback(
    (id: string, name: string) => commit((current) => ({ ...current, list: current.list.map((item) => (item.id === id ? { ...item, name: name.slice(0, MAX_NAME) } : item)) })),
    [commit],
  );
  const remove = useCallback(
    (id: string) =>
      commit((current) => {
        const list = current.list.filter((item) => item.id !== id);
        if (list.length === 0) return parseCharacters(null);
        return { active: list.some((item) => item.id === current.active) ? current.active : list[0]!.id, list };
      }),
    [commit],
  );

  return { chars, active: activeCharacter(chars), update, select, add, rename, remove };
}

export const readSkipOptional = (): boolean => localStorage.getItem(SKIP_OPTIONAL_KEY) === "1";

/** Avançar pula as áreas opcionais. A mesma escolha para o atalho, o painel e a interface. */
export function useSkipOptional(): [boolean, (skip: boolean) => void] {
  const [skip, setSkip] = useState(readSkipOptional);
  useEffect(() => onStorageChange(SKIP_OPTIONAL_KEY, (raw) => setSkip(raw === "1")), []);
  const choose = useCallback((next: boolean) => {
    if (next) localStorage.setItem(SKIP_OPTIONAL_KEY, "1");
    else localStorage.removeItem(SKIP_OPTIONAL_KEY);
    setSkip(next);
  }, []);
  return [skip, choose];
}

const AUTO_LOG_KEY = "poe2-campanha.autoLog";

/** Avançar sozinho pelo log do jogo: ligado, a não ser que a pessoa desligue. */
export const readAutoLog = (): boolean => localStorage.getItem(AUTO_LOG_KEY) !== "0";

export function useAutoLog(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(readAutoLog);
  useEffect(() => onStorageChange(AUTO_LOG_KEY, (raw) => setOn(raw !== "0")), []);
  const choose = useCallback((next: boolean) => {
    if (next) localStorage.removeItem(AUTO_LOG_KEY);
    else localStorage.setItem(AUTO_LOG_KEY, "0");
    setOn(next);
  }, []);
  return [on, choose];
}

export function readNotes(): Record<string, string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(NOTES_KEY) ?? "{}");
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch {
    return {};
  }
}

export function useNotes(): {
  notes: Readonly<Record<string, string>>;
  save: (zoneId: string, text: string) => void;
  /** Junta notas de fora: valem por cima das que a área já tinha. */
  merge: (incoming: Readonly<Record<string, string>>) => void;
} {
  const [notes, setNotes] = useState(readNotes);
  useEffect(() => onStorageChange(NOTES_KEY, () => setNotes(readNotes())), []);
  const save = useCallback((zoneId: string, text: string) => {
    const next = setNote(readNotes(), zoneId, text);
    localStorage.setItem(NOTES_KEY, JSON.stringify(next));
    setNotes(next);
  }, []);
  const merge = useCallback((incoming: Readonly<Record<string, string>>) => {
    const next = Object.entries(incoming).reduce<Record<string, string>>((all, [id, text]) => setNote(all, id, text), readNotes());
    localStorage.setItem(NOTES_KEY, JSON.stringify(next));
    setNotes(next);
  }, []);
  return { notes, save, merge };
}
