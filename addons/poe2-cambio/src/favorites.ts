import { onStorageChange } from "@shared/lib/storage-sync";
import { useCallback, useEffect, useState } from "react";

/*
  Os itens favoritos do câmbio ficam neste PC, no localStorage do site dos addons: a interface marca e o painel sobre o
  jogo mostra primeiro. Valem para todas as ligas (o id do item é o mesmo).
*/

export const FAVORITES_KEY = "poe2-cambio.favorites";
const MAX_FAVORITES = 60;

export function readFavorites(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string"))].slice(0, MAX_FAVORITES) : [];
  } catch {
    return [];
  }
}

/** Marca ou desmarca `id`; o mais novo vai para o fim. */
export function toggleFavorite(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id].slice(-MAX_FAVORITES);
}

export function useFavorites(): { favorites: readonly string[]; isFavorite: (id: string) => boolean; toggle: (id: string) => void } {
  const [favorites, setFavorites] = useState(() => readFavorites(localStorage.getItem(FAVORITES_KEY)));
  useEffect(() => onStorageChange(FAVORITES_KEY, (raw) => setFavorites(readFavorites(raw))), []);
  const toggle = useCallback((id: string) => {
    const next = toggleFavorite(readFavorites(localStorage.getItem(FAVORITES_KEY)), id);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    setFavorites(next);
  }, []);
  const isFavorite = useCallback((id: string) => favorites.includes(id), [favorites]);
  return { favorites, isFavorite, toggle };
}

/** Os favoritos na ordem em que vieram, na frente do resto. */
export function favoritesFirst<T extends { id: string }>(rows: readonly T[], favorites: readonly string[]): T[] {
  const marked = new Set(favorites);
  return [...rows.filter((row) => marked.has(row.id)), ...rows.filter((row) => !marked.has(row.id))];
}
