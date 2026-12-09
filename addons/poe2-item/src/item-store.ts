import { onStorageChange } from "@shared/lib/storage-sync";
import { useCallback, useEffect, useState } from "react";
import { type Lookup, pushHistory, toggleDanger } from "./item";

/*
  O que a consulta do item guarda neste PC, no localStorage do site dos addons: a lista de mods perigosos e as últimas
  consultas. O painel sobre o jogo, a interface e a página de fundo leem e escrevem o mesmo; quando um muda, os outros
  releem na hora.
*/

const DANGER_KEY = "poe2-item.danger";
const HISTORY_KEY = "poe2-item.history";

function read<T>(key: string, valid: (value: unknown) => value is T, fallback: T): T {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

const isStringList = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");
const isHistory = (value: unknown): value is Lookup[] =>
  Array.isArray(value) && value.every((item) => typeof item === "object" && item !== null && typeof (item as Lookup).text === "string" && typeof (item as Lookup).at === "string");

function useStored<T>(key: string, valid: (value: unknown) => value is T, fallback: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => read(key, valid, fallback));
  useEffect(() => onStorageChange(key, () => setValue(read(key, valid, fallback))), [key, valid, fallback]);
  const save = useCallback(
    (next: T) => {
      localStorage.setItem(key, JSON.stringify(next));
      setValue(next);
    },
    [key],
  );
  return [value, save];
}

const NO_DANGER: string[] = [];
const NO_HISTORY: Lookup[] = [];

/** A lista de mods perigosos: modelos sem os números ("Monsters deal #% of Damage as Extra Fire"). */
export function useDanger(): { danger: readonly string[]; toggle: (template: string) => void; clear: () => void } {
  const [danger, save] = useStored(DANGER_KEY, isStringList, NO_DANGER);
  return { danger, toggle: (template) => save(toggleDanger(danger, template)), clear: () => save([]) };
}

export function useHistory(): { history: readonly Lookup[]; clear: () => void } {
  const [history, save] = useStored(HISTORY_KEY, isHistory, NO_HISTORY);
  return { history, clear: () => save([]) };
}

/** Guarda a consulta (a página de fundo chama a cada item copiado). */
export function recordLookup(lookup: Lookup): void {
  const history = read(HISTORY_KEY, isHistory, NO_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(pushHistory(history, lookup)));
}
