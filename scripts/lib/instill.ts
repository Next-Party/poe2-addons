/*
  As receitas do Instill (as emoções destiladas que, juntas no amuleto, dão uma passiva notável), montadas a partir das
  tabelas do cliente do jogo que o scripts/poe2-names.ts exporta. As tabelas de cada idioma têm as mesmas linhas.
*/

type Ref = number | null;
interface PassiveRow {
  Id: string;
  Name: string;
  PassiveSkillGraphId: number;
}
interface BaseRow {
  Id: string;
  Name: string;
}
type ByLanguage<T> = { en: T[]; "pt-BR": T[]; es: T[] };

export interface InstillTables {
  recipes: { Id: string; BlightCraftingResult: Ref; BlightCraftingItems: number[] }[];
  results: { Id: string; PassiveSkill: Ref }[];
  items: { BaseItemType: Ref; Tier: number }[];
  passives: ByLanguage<PassiveRow>;
  bases: ByLanguage<BaseRow>;
}

export interface Translated {
  en: string;
  "pt-BR": string;
  es: string;
}

export interface InstillRecipe {
  passive: { id: string; hash: number; name: Translated };
  emotions: { id: string; tier: number; name: Translated }[];
}

/** O nome nos três idiomas; sem tradução, o inglês. */
function named(rows: ByLanguage<{ Name: string }>, index: number): Translated {
  const en = rows.en[index]?.Name.trim() ?? "";
  return { en, "pt-BR": rows["pt-BR"][index]?.Name.trim() || en, es: rows.es[index]?.Name.trim() || en };
}

/** As receitas que dão uma passiva, com as emoções em ordem de tier; sem as que faltam dados ou dizem [DNT]. */
export function buildInstill(tables: InstillTables): InstillRecipe[] {
  const recipes: InstillRecipe[] = [];
  for (const recipe of tables.recipes) {
    const result = recipe.BlightCraftingResult === null ? undefined : tables.results[recipe.BlightCraftingResult];
    const passiveIndex = result?.PassiveSkill ?? null;
    const passive = passiveIndex === null ? undefined : tables.passives.en[passiveIndex];
    if (!passive || passiveIndex === null || !passive.Name || passive.Name.includes("[DNT")) continue;
    const emotions: InstillRecipe["emotions"] = [];
    for (const itemIndex of recipe.BlightCraftingItems) {
      const item = tables.items[itemIndex];
      const baseIndex = item?.BaseItemType ?? null;
      const base = baseIndex === null ? undefined : tables.bases.en[baseIndex];
      if (!item || !base || baseIndex === null) break;
      emotions.push({ id: base.Id, tier: item.Tier, name: named(tables.bases, baseIndex) });
    }
    if (emotions.length === 0 || emotions.length !== recipe.BlightCraftingItems.length) continue;
    recipes.push({
      passive: { id: passive.Id, hash: passive.PassiveSkillGraphId, name: named(tables.passives, passiveIndex) },
      emotions: emotions.sort((a, b) => a.tier - b.tier || a.id.localeCompare(b.id)),
    });
  }
  return recipes.sort((a, b) => a.passive.name.en.localeCompare(b.passive.name.en));
}
