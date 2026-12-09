import { parseItem } from "@shared/lib/poe2-item";
import { SAMPLE_CURRENCY, SAMPLE_GEM, SAMPLE_RARE, SAMPLE_TABLET, SAMPLE_UNIQUE, SAMPLE_WAYSTONE } from "@shared/lib/poe2-samples";
import { describe, expect, it } from "vitest";
import { dangerousMods, itemKind, pushHistory, toggleDanger, tradeUrl } from "./item";

const item = (text: string) => parseItem(text)!;

describe("consulta do item", () => {
  it("escolhe o que mostrar pelo item", () => {
    expect(itemKind(item(SAMPLE_CURRENCY), "Metadata/Items/Currency/CurrencyModValues")).toBe("exchange");
    expect(itemKind(item(SAMPLE_WAYSTONE), null)).toBe("map");
    expect(itemKind(item(SAMPLE_TABLET), null)).toBe("map");
    expect(itemKind(item(SAMPLE_RARE), null)).toBe("trade");
    expect(itemKind(item(SAMPLE_UNIQUE), null)).toBe("trade");
    expect(itemKind(item(SAMPLE_GEM), null)).toBe("other");
  });

  it("acha os mods perigosos pelo modelo, com qualquer valor", () => {
    const danger = ["Monsters deal #% of Damage as Extra Fire", "Players are periodically Cursed with Enfeeble"];
    const hits = dangerousMods(item(SAMPLE_WAYSTONE).mods, danger);
    expect(hits.map((mod) => mod.text)).toEqual(["Monsters deal 26% of Damage as Extra Fire", "Players are periodically Cursed with Enfeeble"]);
    expect(dangerousMods(item(SAMPLE_WAYSTONE).mods, [])).toEqual([]);
  });

  it("marca e desmarca sem repetir", () => {
    const once = toggleDanger([], "B #");
    expect(toggleDanger(once, "A #")).toEqual(["A #", "B #"]);
    expect(toggleDanger(["A #", "B #"], "A #")).toEqual(["B #"]);
  });

  it("monta a busca do site oficial: único pelo nome, raro pela base, mágico sem busca", () => {
    const unique = tradeUrl(item(SAMPLE_UNIQUE), "Forbidden Rites")!;
    expect(unique.startsWith("https://www.pathofexile.com/trade2/search/poe2/Forbidden%20Rites?q=")).toBe(true);
    expect(JSON.parse(decodeURIComponent(unique.split("?q=")[1]!))).toEqual({ query: { status: { option: "online" }, name: "Bramblejack", type: "Rusted Cuirass" } });
    const rare = tradeUrl(item(SAMPLE_RARE), "Standard")!;
    expect(JSON.parse(decodeURIComponent(rare.split("?q=")[1]!)).query.type).toBe("Ruby Ring");
    expect(tradeUrl(item(SAMPLE_TABLET), "Standard")).toBeNull();
  });

  it("guarda as últimas consultas na frente, sem repetir o mesmo item", () => {
    const first = pushHistory([], { text: "a", at: "1" });
    const second = pushHistory(first, { text: "b", at: "2" });
    expect(pushHistory(second, { text: "a", at: "3" })).toEqual([
      { text: "a", at: "3" },
      { text: "b", at: "2" },
    ]);
  });
});
