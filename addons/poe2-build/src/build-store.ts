import { onStorageChange } from "@shared/lib/storage-sync";
import { useCallback, useEffect, useState } from "react";
import type { BuildSummary } from "./pob";

/*
  A build da pessoa fica neste PC, no localStorage do site dos addons: o código colado (para ela abrir de novo no PoB)
  e o resumo. Só o resumo vai à sala de voz.
*/

const MINE_KEY = "poe2-build.mine";

export interface MyBuild {
  code: string;
  build: BuildSummary;
  at: string;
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
