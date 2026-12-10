import { describe, expect, it } from "vitest";
import { layoutKey, type LayoutsFile, optionsAfter, samplesOf } from "./layouts";

const file: LayoutsFile = {
  source: { from: "teste", commit: "0" },
  areas: { g1_13_2: ["1", "1_1", "1_1_1", "1_2", "2", "2_1", "x"], g4_9: ["1", "x_x"] },
};
const variants = file.areas.g1_13_2!;

describe("mapa da área", () => {
  it("acha a área pelo id do passo, sem o _ do fim", () => {
    expect(layoutKey(file, "G1_13_2")).toBe("g1_13_2");
    expect(layoutKey(file, "G4_9_")).toBe("g4_9");
    expect(layoutKey(file, "G1_1")).toBeNull();
  });

  it("desce a árvore de pistas: primeiras, depois as filhas diretas; sem filhas é o desenho final", () => {
    expect(optionsAfter(variants, null)).toEqual(["1", "2"]);
    expect(optionsAfter(variants, "1")).toEqual(["1_1", "1_2"]);
    expect(optionsAfter(variants, "1_1")).toEqual(["1_1_1"]);
    expect(optionsAfter(variants, "1_2")).toEqual([]);
    expect(samplesOf(variants)).toEqual(["x"]);
  });
});
