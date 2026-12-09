import { onStorageChange } from "@shared/lib/storage-sync";
import { useCallback, useEffect, useState } from "react";
import { type Ad, MAX_ADS, readAds } from "./services";

/* Os anúncios da pessoa e o nome do personagem ficam neste PC, no localStorage do site dos addons. */

const ADS_KEY = "poe2-servicos.ads";
const CHARACTER_KEY = "poe2-servicos.character";

function readMine(): Ad[] {
  try {
    return readAds(JSON.parse(localStorage.getItem(ADS_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function useMyAds(): { ads: readonly Ad[]; add: (ad: Ad) => void; remove: (id: string) => void } {
  const [ads, setAds] = useState(readMine);
  useEffect(() => onStorageChange(ADS_KEY, () => setAds(readMine())), []);
  const write = useCallback((next: Ad[]) => {
    localStorage.setItem(ADS_KEY, JSON.stringify(next));
    setAds(next);
  }, []);
  const add = useCallback((ad: Ad) => write([...readMine(), ad].slice(-MAX_ADS)), [write]);
  const remove = useCallback((id: string) => write(readMine().filter((ad) => ad.id !== id)), [write]);
  return { ads, add, remove };
}

export function useCharacter(): [string, (name: string) => void] {
  const [name, setName] = useState(() => localStorage.getItem(CHARACTER_KEY) ?? "");
  useEffect(() => onStorageChange(CHARACTER_KEY, (raw) => setName(raw ?? "")), []);
  const save = useCallback((next: string) => {
    localStorage.setItem(CHARACTER_KEY, next.trim());
    setName(next.trim());
  }, []);
  return [name, save];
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
