import { describe, expect, it } from "vitest";
import { atLeast, buildRegex, EMPTY_SELECTION, MAX_LENGTH, readSaved } from "./regex";

const matches = (min: number, value: number) => new RegExp(atLeast(min)).test(`+${value} to`);

describe("número mínimo", () => {
  it("acha só o que é maior ou igual", () => {
    for (const min of [1, 7, 10, 25, 29, 30, 99, 100, 155, 999]) {
      for (let value = 0; value <= 1200; value += 1) expect(matches(min, value), `${value} >= ${min}`).toBe(value >= min);
    }
  });

  it("zero ou nada vira qualquer número", () => {
    expect(atLeast(0)).toBe("\\d+");
  });

  it("fica curto", () => {
    expect(atLeast(25)).toBe("([3-9]\\d|2[5-9]|\\d{3,})");
    expect(atLeast(10)).toBe("([1-9]\\d|\\d{3,})");
  });
});

describe("regex da busca", () => {
  it("cada termo entre aspas quando precisa de todos", () => {
    const text = buildRegex({ ...EMPTY_SELECTION, wanted: { movement: 30, rare: null } });
    expect(text).toBe('"([3-9]\\d|\\d{3,})% increased mov" "y: rare"');
  });

  it("um grupo só com | quando basta um", () => {
    expect(buildRegex({ ...EMPTY_SELECTION, mode: "any", wanted: { fire: 30, cold: 30 } })).toBe('"([3-9]\\d|\\d{3,})% to fire r|([3-9]\\d|\\d{3,})% to cold r"');
  });

  it("os excluídos vão num grupo com !", () => {
    expect(buildRegex({ ...EMPTY_SELECTION, wanted: { rare: null }, excluded: ["corrupted"] })).toBe('"y: rare" "!corru"');
  });

  it("o texto livre entra sem aspas", () => {
    expect(buildRegex({ ...EMPTY_SELECTION, custom: ' "of the ' })).toBe('"of the"');
  });

  it("vazio é vazio", () => {
    expect(buildRegex(EMPTY_SELECTION)).toBe("");
  });

  it("um conjunto comum cabe na caixa do jogo", () => {
    const text = buildRegex({ ...EMPTY_SELECTION, wanted: { life: 70, fire: 30, cold: 30, lightning: 30, movement: 25 }, excluded: ["corrupted"] });
    expect(text.length).toBeLessThanOrEqual(MAX_LENGTH);
  });
});

describe("regex guardados", () => {
  it("ignora o que não é regex guardado", () => {
    expect(readSaved('[{"id":"a","name":"Botas","text":"\\"mov\\""},{"id":1}]')).toEqual([{ id: "a", name: "Botas", text: '"mov"' }]);
    expect(readSaved("x")).toEqual([]);
  });
});
