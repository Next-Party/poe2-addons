import { describe, expect, it } from "vitest";
import { categoryOf, convert, filterRows, rowsOf, sortRows } from "./cambio";

const item = (ex: number, vol24: number, change24: number | null) => ({ ex, vol24, change24, hist: [], week: [] });

const file = {
  league: "Standard",
  hour: 1,
  anchors: { divine: 400, chaos: 15 },
  items: {
    div: item(400, 100, 0.05),
    exa: item(1, 9000, null),
    omen: item(80, 3, -0.2),
    unknown: item(5, 5, 0),
  },
};
const names = { div: ["Divine Orb", "StackableCurrency"], exa: ["Exalted Orb", "StackableCurrency"], omen: ["Omen of Light", "Omen"] } as const;

describe("câmbio", () => {
  const rows = rowsOf(file, names);

  it("dá nome e aba a cada item e deixa de fora o que não tem nome", () => {
    expect(rows.map((row) => row.id).sort()).toEqual(["div", "exa", "omen"]);
    expect(rows.find((row) => row.id === "omen")?.category).toBe("omen");
    expect(categoryOf("MapFragment")).toBe("fragment");
    expect(categoryOf("UncutSkillGemStackable")).toBe("gem");
  });

  it("busca sem caixa e por palavras, dentro da aba", () => {
    expect(filterRows(rows, "all", "orb").map((row) => row.id).sort()).toEqual(["div", "exa"]);
    expect(filterRows(rows, "omen", "")).toHaveLength(1);
    expect(filterRows(rows, "all", "divine orb").map((row) => row.id)).toEqual(["div"]);
  });

  it("ordena por valor, pelo negociado no dia (em Exalted) e pela variação", () => {
    expect(sortRows(rows, "value").map((row) => row.id)).toEqual(["div", "omen", "exa"]);
    expect(sortRows(rows, "volume").map((row) => row.id)).toEqual(["div", "exa", "omen"]);
    expect(sortRows(rows, "change").map((row) => row.id)).toEqual(["div", "omen", "exa"]);
  });

  it("converte entre dois itens pelos valores em Exalted", () => {
    expect(convert(2, 400, 15)).toBeCloseTo(53.33, 2);
    expect(convert(1, undefined, 15)).toBeNull();
  });
});
