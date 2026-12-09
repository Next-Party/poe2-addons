import { describe, expect, it } from "vitest";
import { CHAOS, type CxHour, type CxMarket, DIVINE, EXALTED, isPublicLeague, leagueList, leagueSlug, priceHour, summarizeLeague } from "./poe2-cx";

const ESSENCE = "Metadata/Items/Currency/CurrencyEssencePhysical";
const OMEN = "Metadata/Items/Currency/OmenOnExaltAddSuffixes";

const market = (league: string, a: string, va: number, b: string, vb: number): CxMarket => ({
  league,
  market_pair: [a, b],
  volume_traded: { [a]: va, [b]: vb },
});

describe("priceHour", () => {
  it("dá o valor em Exalted pelo que foi trocado nos pares diretos", () => {
    const hour = priceHour([market("Standard", DIVINE, 10, EXALTED, 4000), market("Standard", CHAOS, 100, EXALTED, 1500)]);
    expect(hour.Standard?.[DIVINE]?.ex).toBeCloseTo(400);
    expect(hour.Standard?.[CHAOS]?.ex).toBeCloseTo(15);
    expect(hour.Standard?.[EXALTED]).toEqual({ ex: 1, vol: 5500 });
  });

  it("precifica pelo Divine quem não foi trocado direto por Exalted", () => {
    const hour = priceHour([market("Standard", DIVINE, 10, EXALTED, 4000), market("Standard", ESSENCE, 28, DIVINE, 7)]);
    // 28 essências por 7 Divine: 0,25 Divine cada, e o Divine vale 400.
    expect(hour.Standard?.[ESSENCE]?.ex).toBeCloseTo(100);
  });

  it("junta várias estimativas numa média geométrica pesada pelo volume", () => {
    const hour = priceHour([
      market("Standard", DIVINE, 1, EXALTED, 400),
      market("Standard", OMEN, 1, EXALTED, 100),
      market("Standard", OMEN, 3, EXALTED, 3 * 400),
    ]);
    // Uma troca a 100 e três a 400: exp((ln 100 + 3 ln 400) / 4).
    expect(hour.Standard?.[OMEN]?.ex).toBeCloseTo(Math.exp((Math.log(100) + 3 * Math.log(400)) / 4));
    expect(hour.Standard?.[OMEN]?.vol).toBe(4);
  });

  it("ignora par sem troca e separa as ligas", () => {
    const hour = priceHour([market("Standard", DIVINE, 0, EXALTED, 10), market("Hardcore", CHAOS, 2, EXALTED, 20)]);
    expect(hour.Standard?.[DIVINE]).toBeUndefined();
    expect(hour.Hardcore?.[CHAOS]?.ex).toBeCloseTo(10);
  });

  it("não inventa valor para quem só trocou entre itens sem valor", () => {
    const hour = priceHour([market("Standard", ESSENCE, 5, OMEN, 1)]);
    expect(hour.Standard).toEqual({});
  });

  it("dá a faixa da hora pelas taxas e o estoque à venda (formato da API de 21/07/2026)", () => {
    // O par real da Standard: 104 Divine por 222884 Exalted, taxas de 1:1000 a 1:5000.
    const real: CxMarket = {
      league: "Standard",
      market_pair: [DIVINE, EXALTED],
      volume_traded: { [DIVINE]: 104, [EXALTED]: 222_884 },
      lowest_stock: { [DIVINE]: 3, [EXALTED]: 1_155_651 },
      highest_stock: { [DIVINE]: 376, [EXALTED]: 1_230_161 },
      lowest_ratio: { [DIVINE]: 1, [EXALTED]: 5000 },
      highest_ratio: { [DIVINE]: 1, [EXALTED]: 1000 },
    };
    const divine = priceHour([real]).Standard![DIVINE]!;
    expect(divine.ex).toBeCloseTo(222_884 / 104);
    expect(divine).toMatchObject({ lo: 1000, hi: 5000, stock: 3 });
  });

  it("lê a faixa e o estoque só do par contra a referência, não de quem paga com o item", () => {
    const hour = priceHour([
      {
        ...market("Standard", DIVINE, 100, EXALTED, 200_000),
        lowest_stock: { [DIVINE]: 40, [EXALTED]: 1_000_000 },
        lowest_ratio: { [DIVINE]: 1, [EXALTED]: 2500 },
        highest_ratio: { [DIVINE]: 1, [EXALTED]: 1500 },
      },
      // O Mirror pago em Divine: 5 milhões de Divine oferecidos e taxa de 13 mil não são do Divine.
      {
        ...market("Standard", "Metadata/Items/Currency/CurrencyDuplicate", 8, DIVINE, 102_054),
        lowest_stock: { "Metadata/Items/Currency/CurrencyDuplicate": 14, [DIVINE]: 5_089_023 },
        lowest_ratio: { "Metadata/Items/Currency/CurrencyDuplicate": 1, [DIVINE]: 12_999 },
        highest_ratio: { "Metadata/Items/Currency/CurrencyDuplicate": 1, [DIVINE]: 12_341 },
      },
    ]);
    expect(hour.Standard![DIVINE]).toMatchObject({ lo: 1500, hi: 2500, stock: 40 });
    const mirror = hour.Standard!["Metadata/Items/Currency/CurrencyDuplicate"]!;
    expect(mirror.lo).toBeCloseTo(12_341 * 2000);
    expect(mirror.stock).toBe(14);
  });

  it("guarda o estoque de par sem troca e não inventa faixa com taxa zero", () => {
    const hour = priceHour([
      market("Standard", DIVINE, 10, EXALTED, 4000),
      { ...market("Standard", ESSENCE, 0, DIVINE, 0), lowest_stock: { [ESSENCE]: 99, [DIVINE]: 0 }, lowest_ratio: { [ESSENCE]: 0, [DIVINE]: 0 } },
    ]);
    expect(Object.keys(hour.Standard![DIVINE]!).sort()).toEqual(["ex", "vol"]);
    expect(hour.Standard![ESSENCE]).toBeUndefined();
  });
});

describe("summarizeLeague", () => {
  const H = 3600;
  const latest = 1_000 * H;
  const hours = new Map<number, CxHour>();
  for (let i = 0; i < 7 * 24; i += 1) {
    // O Divine sobe 1 Exalted por hora até a mais nova (400).
    hours.set(latest - i * H, { Standard: { [DIVINE]: { ex: 400 - i, vol: 10 }, [EXALTED]: { ex: 1, vol: 100 } } });
  }
  // Um omen trocado só há três dias.
  hours.get(latest - 72 * H)!.Standard![OMEN] = { ex: 50, vol: 2 };

  const file = summarizeLeague("Standard", hours, latest)!;

  it("tem o valor das últimas 6 horas, o volume e a variação contra as mesmas horas um dia antes", () => {
    // Média geométrica de 395 a 400, todas com o mesmo volume.
    const recent = Math.exp([400, 399, 398, 397, 396, 395].reduce((sum, value) => sum + Math.log(value), 0) / 6);
    const dayBefore = Math.exp([376, 375, 374, 373, 372, 371].reduce((sum, value) => sum + Math.log(value), 0) / 6);
    expect(file.hour).toBe(latest);
    expect(file.anchors.divine).toBeCloseTo(recent, 0);
    expect(file.items[DIVINE]?.ex).toBeCloseTo(recent, 0);
    expect(file.items[DIVINE]?.vol24).toBe(240);
    expect(file.items[DIVINE]?.change24).toBeCloseTo(recent / dayBefore - 1, 3);
    expect(file.items[DIVINE]?.hist).toHaveLength(24);
    expect(file.items[DIVINE]?.hist.at(-1)).toBe(400);
    expect(file.items[DIVINE]?.week).toHaveLength(7);
  });

  it("usa o último dia com troca para quem não trocou nas últimas 24 horas", () => {
    expect(file.items[OMEN]?.ex).toBe(50);
    expect(file.items[OMEN]?.vol24).toBe(0);
    expect(file.items[OMEN]?.hist.every((value) => value === null)).toBe(true);
  });

  it("leva a faixa e o estoque da hora mais recente com troca", () => {
    const withRange = new Map<number, CxHour>([
      [latest - H, { Standard: { [DIVINE]: { ex: 400, vol: 10, lo: 380, hi: 420, stock: 7 } } }],
      [latest - 2 * H, { Standard: { [DIVINE]: { ex: 390, vol: 10, lo: 350, hi: 410, stock: 9 } } }],
    ]);
    expect(summarizeLeague("Standard", withRange, latest)!.items[DIVINE]).toMatchObject({ lo: 380, hi: 420, stock: 7 });
  });

  it("não mostra faixa longe do valor (o mercado mudou de uma hora para outra)", () => {
    const moved = new Map<number, CxHour>([
      [latest, { Standard: { [CHAOS]: { ex: 2, vol: 50, lo: 2, hi: 2 } } }],
      [latest - H, { Standard: { [CHAOS]: { ex: 40, vol: 900 } } }],
    ]);
    expect(summarizeLeague("Standard", moved, latest)!.items[CHAOS]!.lo).toBeUndefined();
  });

  it("não mostra faixa larga demais (uma ordem avulsa a preço absurdo)", () => {
    const wide = new Map<number, CxHour>([[latest, { Standard: { [CHAOS]: { ex: 200, vol: 50_000, lo: 50, hi: 2000, stock: 4 } } }]]);
    const item = summarizeLeague("Standard", wide, latest)!.items[CHAOS]!;
    expect(item.lo).toBeUndefined();
    expect(item.stock).toBe(4);
  });

  it("nula para liga sem nenhuma hora", () => {
    expect(summarizeLeague("Hardcore", hours, latest)).toBeNull();
  });
});

describe("ligas", () => {
  it("tira as privadas e põe a da temporada antes da Standard e das Hardcore", () => {
    expect(isPublicLeague("Full Release Stallathon (PL88398)")).toBe(false);
    expect(leagueSlug("Dawn of the Hunt")).toBe("dawn-of-the-hunt");
    expect(leagueSlug("Hardcore Dawn of the Hunt")).toBe("hardcore-dawn-of-the-hunt");
    const latest = 100 * 3600;
    const base = { hour: latest, anchors: { divine: null, chaos: null } };
    const item = { ex: 1, vol24: 1, change24: null, hist: [], week: [] };
    const list = leagueList(
      [
        { ...base, league: "Standard", items: { a: item, b: item, c: item } },
        { ...base, league: "HC Dawn of the Hunt", items: { a: item, b: item, c: item } },
        { ...base, league: "Rise (PL1)", items: { a: item, b: item, c: item } },
        { ...base, league: "Dawn of the Hunt", items: { a: item, b: item } },
        // A temporada anterior parou de negociar há dois dias.
        { ...base, hour: latest - 48 * 3600, league: "Old Season", items: { a: item, b: item, c: item, d: item } },
      ],
      latest,
    );
    expect(list.map((entry) => entry.league)).toEqual(["Dawn of the Hunt", "Standard", "HC Dawn of the Hunt", "Old Season"]);
    expect(list.map((entry) => entry.active)).toEqual([true, true, true, false]);
  });
});
