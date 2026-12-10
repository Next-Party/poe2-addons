/*
  O Instill do PoE2: três emoções destiladas no amuleto dão uma passiva notável. As receitas vêm do cliente do jogo
  (scripts/game-instill.json → data/instill.json). Aqui: procurar a passiva e ver o que dá para fazer com as emoções que
  a pessoa tem.
*/

export type Locale = "pt-BR" | "en" | "es";

export interface Translated {
  en: string;
  "pt-BR": string;
  es: string;
}

export interface Emotion {
  id: string;
  tier: number;
  name: Translated;
}

export interface Recipe {
  passive: { id: string; hash: number; name: Translated };
  emotions: Emotion[];
}

/** Sem acento e sem caixa, para a busca. */
const plain = (text: string) => text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** As receitas cuja passiva tem todas as palavras (no idioma da pessoa ou em inglês). */
export function searchRecipes(recipes: readonly Recipe[], query: string, locale: Locale): Recipe[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...recipes];
  return recipes.filter((recipe) => {
    const local = plain(recipe.passive.name[locale]);
    const en = plain(recipe.passive.name.en);
    return words.every((word) => local.includes(word)) || words.every((word) => en.includes(word));
  });
}

/** As emoções que aparecem nas receitas, uma vez cada, em ordem de tier. */
export function emotionsOf(recipes: readonly Recipe[]): Emotion[] {
  const byId = new Map<string, Emotion>();
  for (const recipe of recipes) for (const emotion of recipe.emotions) if (!byId.has(emotion.id)) byId.set(emotion.id, emotion);
  return [...byId.values()].sort((a, b) => a.tier - b.tier || a.name.en.localeCompare(b.name.en));
}

/** Quantas de cada emoção a receita pede (a mesma pode vir mais de uma vez). */
function needOf(recipe: Recipe): Map<string, number> {
  const need = new Map<string, number>();
  for (const emotion of recipe.emotions) need.set(emotion.id, (need.get(emotion.id) ?? 0) + 1);
  return need;
}

/** Quantas vezes dá para fazer a receita com o que a pessoa tem (0: não dá). */
export function timesMakeable(recipe: Recipe, have: Readonly<Record<string, number>>): number {
  return Math.min(...[...needOf(recipe)].map(([id, count]) => Math.floor((have[id] ?? 0) / count)));
}

export const HAVE_KEY = "poe2-instill.have";

/** O que a pessoa tem guardado: só números inteiros de 1 a 9999. */
export function readHave(raw: string | null): Record<string, number> {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).filter(
        (entry): entry is [string, number] => typeof entry[1] === "number" && Number.isInteger(entry[1]) && entry[1] > 0 && entry[1] < 10_000,
      ),
    );
  } catch {
    return {};
  }
}
