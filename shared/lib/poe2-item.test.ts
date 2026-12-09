import { describe, expect, it } from "vitest";
import { looksLikeItem, modTemplate, parseItem } from "./poe2-item";
import { SAMPLE_CURRENCY, SAMPLE_GEM, SAMPLE_RARE, SAMPLE_TABLET, SAMPLE_UNIQUE, SAMPLE_WAYSTONE } from "./poe2-samples";

describe("parseItem", () => {
  it("lê a moeda com a pilha", () => {
    const item = parseItem(SAMPLE_CURRENCY)!;
    expect(item).toMatchObject({ itemClass: "Stackable Currency", rarity: "Currency", baseType: "Divine Orb", name: null, stack: { size: 3, max: 20 } });
    expect(item.mods).toEqual([]);
  });

  it("lê o waystone: tier, nível e os mods, sem as linhas aumentadas nem a instrução", () => {
    const item = parseItem(SAMPLE_WAYSTONE)!;
    expect(item).toMatchObject({ rarity: "Rare", name: "Ashen Crossing", baseType: "Waystone (Tier 15)", tier: 15, itemLevel: 80 });
    expect(item.mods.map((mod) => mod.text)).toEqual([
      "Monsters deal 26% of Damage as Extra Fire",
      "Players are periodically Cursed with Enfeeble",
      "Monsters have 30% increased Critical Hit Chance",
      "Area has patches of Shocked Ground",
      "Players have 40% less Recovery Rate of Life and Energy Shield",
    ]);
    expect(item.mods[0]!.template).toBe("Monsters deal #% of Damage as Extra Fire");
    expect(item.properties["Monster Pack Size"]).toBe("+18% (augmented)");
  });

  it("lê o tablet mágico pelo nome inteiro", () => {
    const item = parseItem(SAMPLE_TABLET)!;
    expect(item).toMatchObject({ itemClass: "Tablet", rarity: "Magic", name: null, baseType: "Breach Precursor Tablet of the Hunt" });
    expect(item.mods).toHaveLength(2);
  });

  it("separa o implícito dos explícitos no raro", () => {
    const item = parseItem(SAMPLE_RARE)!;
    expect(item).toMatchObject({ name: "Storm Coil", baseType: "Ruby Ring", itemLevel: 81 });
    expect(item.mods[0]).toEqual({ text: "+24% to Fire Resistance", template: "+#% to Fire Resistance", kind: "implicit" });
    expect(item.mods.slice(1).map((mod) => mod.kind)).toEqual(["explicit", "explicit", "explicit", "explicit"]);
  });

  it("deixa de fora o texto em itálico do único", () => {
    const item = parseItem(SAMPLE_UNIQUE)!;
    expect(item).toMatchObject({ rarity: "Unique", name: "Bramblejack", baseType: "Rusted Cuirass" });
    expect(item.mods.map((mod) => mod.text)).toEqual(["Gain 238 Physical Thorns damage", "+51 to maximum Life", "Thorns damage can't be avoided"]);
  });

  it("lê o nível da gema sem lapidar", () => {
    expect(parseItem(SAMPLE_GEM)).toMatchObject({ baseType: "Uncut Skill Gem (Level 19)", level: 19, stack: { size: 1, max: 1 } });
  });

  it("aceita o fim de linha do Windows e ignora as linhas da descrição avançada", () => {
    const advanced = SAMPLE_RARE.replace("+68 to maximum Life", '{ Prefix Modifier "Robust" (Tier: 3) }\n+68 to maximum Life').replace(/\n/g, "\r\n");
    expect(parseItem(advanced)!.mods).toHaveLength(5);
  });

  it("marca o corrompido e o não identificado", () => {
    const item = parseItem(`${SAMPLE_RARE}\n--------\nUnidentified\n--------\nCorrupted`)!;
    expect(item.corrupted).toBe(true);
    expect(item.identified).toBe(false);
  });

  it("recusa o que não é item", () => {
    expect(parseItem("olá")).toBeNull();
    expect(looksLikeItem("Rarity: Rare")).toBe(false);
  });
});

describe("modTemplate", () => {
  it("troca cada número, com sinal e decimal, por #", () => {
    expect(modTemplate("Adds 4 to 9 Physical Damage")).toBe("Adds # to # Physical Damage");
    expect(modTemplate("+1.5% to Critical Hit Chance")).toBe("+#% to Critical Hit Chance");
  });
});
