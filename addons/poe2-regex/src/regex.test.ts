import { describe, expect, it } from "vitest";
import { atLeast, between, buildModRegex, buildRegex, buildWaystoneRegex, EMPTY_PICK, EMPTY_SELECTION, EMPTY_WAYSTONE, MAX_LENGTH, mergeTerms, readSaved, type WaystoneMod } from "./regex";

/** O regex bate na linha como a busca do jogo: sem diferença de maiúscula. */
const hits = (regex: string, line: string) => new RegExp(regex, "i").test(line);

describe("número mínimo", () => {
  it("acha só o que é maior ou igual, com letra fixa depois", () => {
    for (const min of [1, 7, 10, 15, 25, 29, 30, 99, 100, 155, 999]) {
      const regex = `${atLeast(min)} to`;
      for (let value = 0; value <= 999; value += 1) expect(hits(regex, `+${value} to maximum Life`), `${value} >= ${min}`).toBe(value >= min);
    }
  });

  it("sem três dígitos quando a linha não passa de 99", () => {
    expect(atLeast(30, 99)).toBe("[3-9].");
    expect(atLeast(25, 99)).toBe("([3-9].|2[5-9])");
  });

  it("zero ou nada vira qualquer número", () => {
    expect(atLeast(0)).toBe("\\d+");
  });

  it("fica curto", () => {
    expect(atLeast(30)).toBe("([3-9].|\\d..)");
    expect(atLeast(25)).toBe("([3-9].|2[5-9]|\\d..)");
    expect(atLeast(150)).toBe("([2-9]..|1[5-9].)");
  });
});

describe("faixa de números", () => {
  it("acha só os de dentro", () => {
    for (const [low, high] of [
      [1, 16],
      [15, 16],
      [3, 12],
      [10, 10],
    ] as const) {
      const regex = `er ${between(low, high)}\\)`;
      for (let tier = 1; tier <= 16; tier += 1) expect(hits(regex, `Waystone (Tier ${tier})`), `${tier} em ${low}-${high}`).toBe(tier >= low && tier <= high);
    }
  });

  it("fica curto", () => {
    expect(between(15, 16)).toBe("1[5-6]");
    expect(between(1, 16)).toBe("([1-9]|1[0-6])");
  });
});

describe("junção", () => {
  it("junta os de mesmo começo e fim e deixa o resto", () => {
    expect(
      mergeTerms([
        { text: "re res", join: ["", "re", " res"] },
        { text: "x" },
        { text: "ld res", join: ["", "ld", " res"] },
      ]),
    ).toEqual(["(re|ld) res", "x"]);
  });
});

describe("regex dos itens", () => {
  it("cada termo entre aspas quando precisa de todos", () => {
    expect(buildRegex({ ...EMPTY_SELECTION, wanted: { movement: 30, rare: null } })).toBe('"y: r" "[3-9].% i.+mov"');
  });

  it("raridade e tipo de item sempre num trecho só", () => {
    expect(buildRegex({ ...EMPTY_SELECTION, wanted: { rare: null, magic: null, boots: null, gloves: null } })).toBe('"y: (r|m)" "s: (boo|gl)"');
  });

  it("resistência sem mínimo junta com as outras quando basta um", () => {
    expect(buildRegex({ ...EMPTY_SELECTION, mode: "any", wanted: { fire: 0, cold: 0, lightning: 0 } })).toBe('"(re|ld|ng) res"');
  });

  it("os excluídos vão num grupo com !", () => {
    expect(buildRegex({ ...EMPTY_SELECTION, wanted: { rare: null }, excluded: ["corrupted"] })).toBe('"y: r" "!corr"');
  });

  it("o texto livre entra sem aspas", () => {
    expect(buildRegex({ ...EMPTY_SELECTION, custom: ' "of the ' })).toBe('"of the"');
  });

  it("vazio é vazio", () => {
    expect(buildRegex(EMPTY_SELECTION)).toBe("");
  });

  it("os termos acham a linha do jogo", () => {
    const cases: [Record<string, number | null>, string][] = [
      [{ life: 70 }, "+85 to maximum Life"],
      [{ fire: 30 }, "+34% to Fire Resistance"],
      [{ movement: 25 }, "30% increased Movement Speed"],
      [{ str: 15 }, "+18 to Strength"],
      [{ dex: 15 }, "+16 to all Attributes"],
      [{ spirit: 30 }, "+42 to Spirit"],
      [{ itemLevel: 75 }, "Item Level: 81"],
      [{ crit: 20 }, "25% increased Critical Hit Chance"],
      [{ boots: null }, "Item Class: Boots"],
    ];
    for (const [wanted, line] of cases) {
      const text = buildRegex({ ...EMPTY_SELECTION, wanted });
      expect(hits(text.slice(1, -1), line), `${text} em ${line}`).toBe(true);
    }
  });

  it("um conjunto comum cabe na caixa do jogo", () => {
    const text = buildRegex({ ...EMPTY_SELECTION, wanted: { life: 70, fire: 30, cold: 30, lightning: 30, movement: 25, rare: null, boots: null }, excluded: ["corrupted"] });
    expect(text.length).toBeLessThanOrEqual(130);
    expect(text.length).toBeLessThanOrEqual(MAX_LENGTH);
  });
});

const MODS: WaystoneMod[] = [
  { id: "fire", text: "Monsters deal #% of Damage as Extra Fire", prefix: true, short: "a f" },
  { id: "resist", text: "#% maximum Player Resistances", prefix: false, short: "m p" },
  { id: "life", text: "#% more Monster Life", prefix: true, short: "r l" },
];

describe("regex dos waystones", () => {
  it("tier, números, raridade e mods", () => {
    const text = buildWaystoneRegex({ ...EMPTY_WAYSTONE, tierMin: 15, rarity: 50, packSize: 20, rarities: ["rare"], avoid: ["resist", "life"], want: ["fire"] }, MODS);
    expect(text).toBe('"er 1[5-6]\\)" "m rar.*([5-9].|\\d..)%" "k s.*([2-9].|\\d..)%" "y: r" "a f" "!m p|r l"');
  });

  it("sem filtro é vazio", () => {
    expect(buildWaystoneRegex(EMPTY_WAYSTONE, MODS)).toBe("");
  });

  it("sem corrompidos entra no grupo do !", () => {
    expect(buildWaystoneRegex({ ...EMPTY_WAYSTONE, corrupted: "no", avoid: ["life"] }, MODS)).toBe('"!r l|corr"');
  });

  it("precisa de todos os mods quando pede", () => {
    expect(buildWaystoneRegex({ ...EMPTY_WAYSTONE, wantMode: "all", want: ["fire", "life"] }, MODS)).toBe('"a f" "r l"');
  });
});

describe("regex dos tablets e relíquias", () => {
  const mods = [
    { id: "a", text: "#% increased Rarity of Items found in Map", prefix: true, short: "ty of i" },
    { id: "b", text: "# additional Rare Monsters", prefix: true, short: "e s" },
    { id: "c", text: "Map has # additional Essences", prefix: false, short: "esse" },
  ];

  it("junta os que quer (um deles ou todos) e tira os que não pode ter", () => {
    expect(buildModRegex({ avoid: ["c"], want: ["a", "b"], wantMode: "any" }, mods)).toBe('"ty of i|e s" "!esse"');
    expect(buildModRegex({ avoid: [], want: ["a", "b"], wantMode: "all" }, mods)).toBe('"ty of i" "e s"');
    expect(buildModRegex(EMPTY_PICK, mods)).toBe("");
    expect(buildModRegex({ avoid: ["sumiu"], want: [], wantMode: "any" }, mods)).toBe("");
  });
});

describe("regex guardados", () => {
  it("ignora o que não é regex guardado", () => {
    expect(readSaved('[{"id":"a","name":"Botas","text":"\\"mov\\""},{"id":1}]')).toEqual([{ id: "a", name: "Botas", text: '"mov"' }]);
    expect(readSaved("x")).toEqual([]);
  });
});
