import { describe, expect, it } from "vitest";
import { apply, type Base, chanceOf, type CraftItem, type ModData, newItem, poolOf, reveal, revealOptions, rollText } from "./craft";

/* Tags: 0 boots, 1 ring, 2 default. */
const mod = (id: string, extra: Partial<ModData>): ModData => ({ id, p: 1, d: 0, l: 1, g: id, y: id, t: 1, x: id, w: [[0, 1], [2, 0]], ...extra });

const MODS: ModData[] = [
  mod("life1", { g: "Life", x: "+(10-19) to maximum Life", l: 1, t: 2 }),
  mod("life2", { g: "Life", x: "+(60-69) to maximum Life", l: 72, t: 1 }),
  mod("armour", { x: "+(5-9) to Armour" }),
  mod("ms", { p: 0, x: "(10-15)% increased Movement Speed", l: 40 }),
  mod("fire", { p: 0, x: "+(6-10)% to Fire Resistance" }),
  mod("cold", { p: 0, x: "+(6-10)% to Cold Resistance" }),
  mod("lig", { p: 0, x: "+(6-10)% to Lightning Resistance" }),
  mod("str", { p: 0, x: "+(5-8) to Strength" }),
  mod("ringOnly", { w: [[1, 1], [2, 0]] }),
  mod("desP", { d: 1, x: "Desecrated prefix" }),
  mod("desS", { p: 0, d: 1, x: "Desecrated suffix" }),
];

const BOOTS: Base = { name: "Boots", itemClass: "Boots", level: 1, tags: new Set([0, 2]) };

/** Um sorteador que repete a sequência dada. */
const seq = (...values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length]!;
};

const fresh = (level = 80) => newItem(BOOTS, level);

describe("mods possíveis", () => {
  it("só os da base, até o nível do item, sem repetir grupo", () => {
    const low = poolOf({ ...fresh(30), rarity: "magic" }, MODS).map((item) => item.id);
    expect(low).not.toContain("ringOnly");
    expect(low).not.toContain("life2");
    expect(low).not.toContain("ms");
    expect(low).not.toContain("desP");
    const withLife: CraftItem = { ...fresh(), rarity: "rare", mods: [{ id: "life1", prefix: true, desecrated: false, level: 1, tier: 2, group: "Life", text: "", range: "" }] };
    expect(poolOf(withLife, MODS).map((item) => item.id)).not.toContain("life2");
  });

  it("a chance é igual entre os que cabem", () => {
    expect(chanceOf({ ...fresh(), rarity: "magic" }, MODS)).toBeCloseTo(1 / 8);
  });
});

describe("moedas", () => {
  it("Transmutation: normal vira mágico com um mod", () => {
    const result = apply(fresh(), { kind: "transmute", tier: "base" }, MODS, seq(0));
    expect(result.ok && result.item.rarity).toBe("magic");
    expect(result.ok && result.item.mods).toHaveLength(1);
  });

  it("Perfect Transmutation só tira mod de nível alto", () => {
    const result = apply(fresh(), { kind: "transmute", tier: "perfect" }, MODS, seq(0));
    expect(result.ok && result.item.mods[0]!.id).toBe("life2");
  });

  it("não usa moeda na raridade errada", () => {
    expect(apply(fresh(), { kind: "exalt", tier: "base" }, MODS)).toEqual({ ok: false, why: "rarity" });
  });

  it("Alchemy faz um raro com quatro mods", () => {
    const result = apply(fresh(), { kind: "alchemy" }, MODS, seq(0.1, 0.5, 0.9, 0.3, 0.7));
    expect(result.ok && result.item.rarity).toBe("rare");
    expect(result.ok && result.item.mods).toHaveLength(4);
  });

  it("Exalted com Sinistral Exaltation só põe prefixo", () => {
    const item: CraftItem = { ...fresh(), rarity: "rare" };
    const result = apply(item, { kind: "exalt", tier: "base", omens: ["sinistralExaltation"] }, MODS, seq(0.5));
    expect(result.ok && result.item.mods.at(-1)!.prefix).toBe(true);
  });

  it("Greater Exaltation põe dois", () => {
    const rare: CraftItem = { ...fresh(), rarity: "rare" };
    const result = apply(rare, { kind: "exalt", tier: "base", omens: ["greaterExaltation"] }, MODS, seq(0.2, 0.8));
    expect(result.ok && result.item.mods).toHaveLength(2);
  });

  it("Chaos com Whittling tira o de nível mais baixo", () => {
    const rare: CraftItem = {
      ...fresh(),
      rarity: "rare",
      mods: [
        { id: "life2", prefix: true, desecrated: false, level: 72, tier: 1, group: "Life", text: "", range: "" },
        { id: "fire", prefix: false, desecrated: false, level: 1, tier: 1, group: "fire", text: "", range: "" },
      ],
    };
    const result = apply(rare, { kind: "chaos", tier: "base", omens: ["whittling"] }, MODS, seq(0));
    expect(result.ok && result.item.mods.map((entry) => entry.id)).toContain("life2");
    expect(result.ok && result.item.mods.map((entry) => entry.id)).not.toContain("fire");
    expect(result.ok && result.item.mods).toHaveLength(2);
  });

  it("Annulment com Dextral Annulment só tira sufixo", () => {
    const rare: CraftItem = {
      ...fresh(),
      rarity: "rare",
      mods: [
        { id: "armour", prefix: true, desecrated: false, level: 1, tier: 1, group: "armour", text: "", range: "" },
        { id: "fire", prefix: false, desecrated: false, level: 1, tier: 1, group: "fire", text: "", range: "" },
      ],
    };
    const result = apply(rare, { kind: "annul", omens: ["dextralAnnulment"] }, MODS, seq(0));
    expect(result.ok && result.item.mods.map((entry) => entry.id)).toEqual(["armour"]);
  });

  it("Desecration guarda o lado e a revelação põe um dos três", () => {
    const rare: CraftItem = { ...fresh(), rarity: "rare" };
    const result = apply(rare, { kind: "desecrate" }, MODS, seq(0));
    if (!result.ok) throw new Error(result.why);
    expect(result.item.hidden).toBe("prefix");
    expect(apply(result.item, { kind: "exalt", tier: "base" }, MODS)).toEqual({ ok: false, why: "hidden" });
    const options = revealOptions(result.item, MODS, seq(0));
    expect(options.map((entry) => entry.id)).toEqual(["desP"]);
    const done = reveal(result.item, options[0]!, seq(0));
    expect(done.hidden).toBeNull();
    expect(done.mods.at(-1)!.desecrated).toBe(true);
  });
});

describe("números", () => {
  it("sorteia dentro da faixa", () => {
    expect(rollText("+(10-19) to maximum Life", () => 0)).toBe("+10 to maximum Life");
    expect(rollText("+(10-19) to maximum Life", () => 0.9999)).toBe("+19 to maximum Life");
    expect(rollText("(1.5-2.5)% of Life", () => 0)).toBe("1.5% of Life");
    expect(rollText("Sem faixa", () => 0.5)).toBe("Sem faixa");
  });
});
