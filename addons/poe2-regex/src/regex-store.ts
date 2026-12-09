import { onStorageChange } from "@shared/lib/storage-sync";
import { useCallback, useEffect, useState } from "react";
import { readSaved, type SavedRegex } from "./regex";

/* Os regex guardados ficam neste PC, no localStorage do site dos addons; o painel sobre o jogo relê quando mudam. */

const SAVED_KEY = "poe2-regex.saved";

export function useSavedRegexes(): { saved: readonly SavedRegex[]; add: (name: string, text: string) => void; remove: (id: string) => void } {
  const [saved, setSaved] = useState(() => readSaved(localStorage.getItem(SAVED_KEY)));
  useEffect(() => onStorageChange(SAVED_KEY, (raw) => setSaved(readSaved(raw))), []);
  const write = useCallback((next: SavedRegex[]) => {
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    setSaved(next);
  }, []);
  const add = useCallback(
    (name: string, text: string) => {
      const current = readSaved(localStorage.getItem(SAVED_KEY));
      write([...current, { id: crypto.randomUUID(), name: name.trim().slice(0, 60), text }].slice(-50));
    },
    [write],
  );
  const remove = useCallback((id: string) => write(readSaved(localStorage.getItem(SAVED_KEY)).filter((item) => item.id !== id)), [write]);
  return { saved, add, remove };
}

/** Copia para a área de transferência; falso se o navegador recusou. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
