import { describe, expect, it } from "vitest";
import { emotionsOf, readHave, type Recipe, searchRecipes, timesMakeable } from "./instill";

const emotion = (id: string, tier: number, en: string, pt: string) => ({ id, tier, name: { en, "pt-BR": pt, es: en } });
const ire = emotion("ire", 1, "Distilled Ire", "Ira Destilada");
const fear = emotion("fear", 3, "Distilled Fear", "Medo Destilado");
const recipes: Recipe[] = [
  { passive: { id: "a", hash: 1, name: { en: "Insightfulness", "pt-BR": "Perspicácia", es: "Perspicacia" } }, emotions: [ire, ire, fear] },
  { passive: { id: "b", hash: 2, name: { en: "Storm Swell", "pt-BR": "Onda da Tempestade", es: "Oleada" } }, emotions: [ire, fear, fear] },
];

describe("Instill", () => {
  it("acha a passiva pelo nome no idioma da pessoa ou em inglês, sem acento", () => {
    expect(searchRecipes(recipes, "perspicacia", "pt-BR").map((recipe) => recipe.passive.id)).toEqual(["a"]);
    expect(searchRecipes(recipes, "storm", "pt-BR").map((recipe) => recipe.passive.id)).toEqual(["b"]);
    expect(searchRecipes(recipes, "  ", "pt-BR")).toHaveLength(2);
  });

  it("lista cada emoção uma vez, em ordem de tier", () => {
    expect(emotionsOf(recipes).map((item) => item.id)).toEqual(["ire", "fear"]);
  });

  it("conta quantas vezes dá para fazer, com as emoções repetidas", () => {
    expect(timesMakeable(recipes[0]!, { ire: 2, fear: 1 })).toBe(1);
    expect(timesMakeable(recipes[0]!, { ire: 5, fear: 3 })).toBe(2);
    expect(timesMakeable(recipes[1]!, { ire: 5, fear: 1 })).toBe(0);
  });

  it("lê o guardado e joga fora o que não é número", () => {
    expect(readHave(JSON.stringify({ ire: 3, fear: "2", x: -1, y: 1.5 }))).toEqual({ ire: 3 });
    expect(readHave("{")).toEqual({});
  });
});
