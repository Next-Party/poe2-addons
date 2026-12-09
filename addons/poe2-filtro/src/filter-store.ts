import { onStorageChange } from "@shared/lib/storage-sync";
import { useCallback, useEffect, useState } from "react";
import { COLOURS, type FilterRule } from "./filter";

/*
  O filtro de base (o texto do .filter que a pessoa escolheu), as regras dela e se usa as da party ficam neste PC, no
  localStorage do site dos addons. Só os destaques vão à sala de voz (FilterWatch).
*/

const BASE_KEY = "poe2-filtro.base";
const RULES_KEY = "poe2-filtro.rules";
const PARTY_KEY = "poe2-filtro.useParty";

export interface BaseFilter {
  name: string;
  text: string;
}

function read<T>(key: string, check: (value: unknown) => T | null, fallback: T): T {
  try {
    return check(JSON.parse(localStorage.getItem(key) ?? "null")) ?? fallback;
  } catch {
    return fallback;
  }
}

const isBase = (value: unknown): BaseFilter | null =>
  typeof value === "object" && value !== null && typeof (value as BaseFilter).name === "string" && typeof (value as BaseFilter).text === "string" ? (value as BaseFilter) : null;

const isRules = (value: unknown): FilterRule[] | null =>
  Array.isArray(value)
    ? value.filter(
        (rule): rule is FilterRule =>
          typeof rule === "object" && rule !== null && Array.isArray(rule.names) && (rule.action === "show" || rule.action === "hide") && COLOURS.includes(rule.colour),
      )
    : null;

const isBool = (value: unknown) => (typeof value === "boolean" ? value : null);

function useStored<T>(key: string, check: (value: unknown) => T | null, fallback: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => read(key, check, fallback));
  useEffect(() => onStorageChange(key, () => setValue(read(key, check, fallback))), [key, check, fallback]);
  const save = useCallback(
    (next: T) => {
      localStorage.setItem(key, JSON.stringify(next));
      setValue(next);
    },
    [key],
  );
  return [value, save];
}

const NO_RULES: FilterRule[] = [];

export const useBaseFilter = () => useStored<BaseFilter | null>(BASE_KEY, isBase, null);
export const useMyRules = () => useStored<FilterRule[]>(RULES_KEY, isRules, NO_RULES);
export const useUseParty = () => useStored<boolean>(PARTY_KEY, isBool, true);
