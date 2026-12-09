import { describe, expect, it } from "vitest";
import { shortestUnique, withHash } from "./short-terms";

describe("trecho mais curto", () => {
  it("acha o menor trecho que só a linha tem", () => {
    const lines = ["Monsters deal #% of Damage as Extra Fire", "Monsters deal #% of Damage as Extra Cold", "#% more Monster Life"];
    expect(shortestUnique(lines[0]!, lines)).toBe("a f");
    expect(shortestUnique(lines[1]!, lines)).toBe("a c");
    expect(shortestUnique(lines[2]!, lines)).toBe("mor");
  });

  it("não usa número nem #", () => {
    expect(shortestUnique("#% abc", ["abc"])).toBeNull();
  });

  it("não diferencia maiúscula", () => {
    expect(shortestUnique("Ignited Ground", ["IGNITED GROUND here"])).toBeNull();
  });
});

describe("linha com #", () => {
  it("troca faixas e números", () => {
    expect(withHash("Monsters deal (5-9)% of Damage as Extra Fire")).toBe("Monsters deal #% of Damage as Extra Fire");
    expect(withHash("-(4-3)% maximum Player Resistances")).toBe("#% maximum Player Resistances");
    expect(withHash("+(20-24)% Monster Elemental Resistances")).toBe("#% Monster Elemental Resistances");
    expect(withHash("15% more Waystones found in Area")).toBe("#% more Waystones found in Area");
  });
});
