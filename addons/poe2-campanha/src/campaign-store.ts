import { onStorageChange } from "@shared/lib/storage-sync";
import { useCallback, useEffect, useState } from "react";
import { setNote } from "./campaign";

/*
  O passo atual e as notas de cada área ficam neste PC, no localStorage do site dos addons. O painel sobre o jogo, a
  interface e a página de fundo leem e escrevem o mesmo, e cada um relê quando outro muda.
*/

export const STEP_KEY = "poe2-campanha.step";
const NOTES_KEY = "poe2-campanha.notes";

export function readStep(): string | null {
  return localStorage.getItem(STEP_KEY);
}

export function writeStep(zoneId: string | null): void {
  if (zoneId) localStorage.setItem(STEP_KEY, zoneId);
  else localStorage.removeItem(STEP_KEY);
}

export function useStep(): [string | null, (zoneId: string | null) => void] {
  const [step, setStep] = useState<string | null>(readStep);
  useEffect(() => onStorageChange(STEP_KEY, setStep), []);
  const choose = useCallback((zoneId: string | null) => {
    writeStep(zoneId);
    setStep(zoneId);
  }, []);
  return [step, choose];
}

function readNotes(): Record<string, string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(NOTES_KEY) ?? "{}");
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch {
    return {};
  }
}

export function useNotes(): { notes: Readonly<Record<string, string>>; save: (zoneId: string, text: string) => void } {
  const [notes, setNotes] = useState(readNotes);
  useEffect(() => onStorageChange(NOTES_KEY, () => setNotes(readNotes())), []);
  const save = useCallback((zoneId: string, text: string) => {
    const next = setNote(readNotes(), zoneId, text);
    localStorage.setItem(NOTES_KEY, JSON.stringify(next));
    setNotes(next);
  }, []);
  return { notes, save };
}
