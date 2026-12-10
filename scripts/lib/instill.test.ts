import { describe, expect, it } from "vitest";
import { buildInstill, type InstillTables } from "./instill";

const tables: InstillTables = {
  recipes: [
    { Id: "r1", BlightCraftingResult: 0, BlightCraftingItems: [1, 0, 0] },
    { Id: "r2", BlightCraftingResult: 1, BlightCraftingItems: [0] },
    { Id: "sem-passiva", BlightCraftingResult: 2, BlightCraftingItems: [0] },
    { Id: "item-sumiu", BlightCraftingResult: 0, BlightCraftingItems: [9] },
  ],
  results: [
    { Id: "res1", PassiveSkill: 1 },
    { Id: "res2", PassiveSkill: 0 },
    { Id: "res3", PassiveSkill: null },
  ],
  items: [
    { BaseItemType: 0, Tier: 1 },
    { BaseItemType: 1, Tier: 3 },
  ],
  passives: {
    en: [
      { Id: "p0", Name: "Zealot's Oath", PassiveSkillGraphId: 52 },
      { Id: "p1", Name: "Insightfulness", PassiveSkillGraphId: 116 },
    ],
    "pt-BR": [
      { Id: "p0", Name: "Juramento do Zelote", PassiveSkillGraphId: 52 },
      { Id: "p1", Name: "", PassiveSkillGraphId: 116 },
    ],
    es: [
      { Id: "p0", Name: "Juramento del zelote", PassiveSkillGraphId: 52 },
      { Id: "p1", Name: "Perspicacia", PassiveSkillGraphId: 116 },
    ],
  },
  bases: {
    en: [
      { Id: "Metadata/Ire", Name: "Distilled Ire" },
      { Id: "Metadata/Fear", Name: "Distilled Fear" },
    ],
    "pt-BR": [
      { Id: "Metadata/Ire", Name: "Ira Destilada" },
      { Id: "Metadata/Fear", Name: "Medo Destilado" },
    ],
    es: [
      { Id: "Metadata/Ire", Name: "Ira destilada" },
      { Id: "Metadata/Fear", Name: "Miedo destilado" },
    ],
  },
};

describe("receitas do Instill", () => {
  it("junta a passiva e as emoções nos três idiomas, em ordem de tier", () => {
    const recipes = buildInstill(tables);
    expect(recipes.map((recipe) => recipe.passive.id)).toEqual(["p1", "p0"]);
    expect(recipes[0]).toEqual({
      passive: { id: "p1", hash: 116, name: { en: "Insightfulness", "pt-BR": "Insightfulness", es: "Perspicacia" } },
      emotions: [
        { id: "Metadata/Ire", tier: 1, name: { en: "Distilled Ire", "pt-BR": "Ira Destilada", es: "Ira destilada" } },
        { id: "Metadata/Ire", tier: 1, name: { en: "Distilled Ire", "pt-BR": "Ira Destilada", es: "Ira destilada" } },
        { id: "Metadata/Fear", tier: 3, name: { en: "Distilled Fear", "pt-BR": "Medo Destilado", es: "Miedo destilado" } },
      ],
    });
  });

  it("deixa de fora a receita sem passiva ou com item que não existe", () => {
    expect(buildInstill(tables)).toHaveLength(2);
  });
});
