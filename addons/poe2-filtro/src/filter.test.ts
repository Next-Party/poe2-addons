import { describe, expect, it } from "vitest";
import { buildFilter, encodeFilterMessage, type FilterRule, parseNames, readFilterMessage } from "./filter";

const rule = (over: Partial<FilterRule> = {}): FilterRule => ({ id: "a", names: ["Divine Orb"], action: "show", colour: "red", sound: true, note: "", ...over });

describe("filtro da party", () => {
  it("lê os nomes por linha ou vírgula, sem aspas e sem repetir", () => {
    expect(parseNames('Divine Orb, "Exalted Orb"\nDivine Orb\n\n# comentário')).toEqual(["Divine Orb", "Exalted Orb", "comentário"]);
  });

  it("põe as regras no topo e o filtro de base embaixo, sem mexer nele", () => {
    const base = 'Show\n    Class == "Currency"\n';
    const text = buildFilter({
      mine: [rule(), rule({ id: "b", names: ["Rusted Cuirass"], action: "hide" })],
      party: [{ ...rule({ names: ["Ashen Staff"], colour: "blue", sound: false, note: "craft" }), from: "Bruno" }],
      base,
      title: "Filtro da party",
      date: "2026-12-09",
    });
    expect(text.startsWith("# Filtro da party (NextParty, 2026-12-09)\n# This product isn't affiliated")).toBe(true);
    expect(text).toContain('Show\n    BaseType == "Divine Orb"\n    SetFontSize 45\n    SetTextColor 255 40 40 255');
    expect(text).toContain("PlayAlertSound 6 300");
    expect(text).toContain('Hide\n    BaseType == "Rusted Cuirass"');
    expect(text).toContain('Show # Bruno: craft\n    BaseType == "Ashen Staff"');
    expect(text).toContain("MinimapIcon 0 Blue Star");
    expect(text.indexOf("Ashen Staff")).toBeLessThan(text.indexOf('Class == "Currency"'));
    expect(text.endsWith(base)).toBe(true);
  });

  it("não deixa regra de esconder de outra pessoa entrar", () => {
    const text = buildFilter({ mine: [], party: [{ ...rule({ action: "hide", names: ["Divine Orb"] }), from: "Bruno" }], base: "", title: "Filtro", date: "2026-12-09" });
    expect(text).not.toContain("Divine Orb");
  });

  it("só manda destaque à sala e confere o que chega", () => {
    const payload = encodeFilterMessage({ t: "rules", rules: [rule(), rule({ id: "h", action: "hide" })] })!;
    expect(JSON.parse(payload).rules).toHaveLength(1);
    const forged = JSON.stringify({ t: "rules", rules: [{ names: ['Divine Orb"\nHide', 3], action: "hide", colour: "magenta" }, { names: [] }] });
    expect(readFilterMessage(forged)).toEqual({ t: "rules", rules: [{ id: "0", names: ["Divine Orb Hide"], action: "show", colour: "yellow", sound: false, note: "" }] });
    expect(readFilterMessage("lixo")).toBeNull();
    expect(readFilterMessage('{"t":"hello"}')).toEqual({ t: "hello" });
  });
});
