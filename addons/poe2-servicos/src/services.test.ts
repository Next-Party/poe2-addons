import { describe, expect, it } from "vitest";
import { cleanText, encodeBoard, isCharacterName, readAd, readBoard, whisperFor } from "./services";

const AD = { id: "a1", kind: "offer", category: "boss", title: "Arbiter of Ash kill", price: "1 div", character: "Kaith_Ranger" };

describe("anúncio", () => {
  it("aceita o formato certo", () => {
    expect(readAd(AD)).toEqual(AD);
  });

  it("recusa tipo, categoria ou personagem inválidos", () => {
    expect(readAd({ ...AD, kind: "sell" })).toBeNull();
    expect(readAd({ ...AD, category: "rmt" })).toBeNull();
    expect(readAd({ ...AD, character: "com espaço" })).toBeNull();
    expect(readAd({ ...AD, character: "@Kaith" })).toBeNull();
    expect(readAd({ ...AD, title: "   " })).toBeNull();
  });

  it("tira quebra de linha e corta o texto", () => {
    expect(cleanText("linha\num\n\ttexto", 100)).toBe("linha um texto");
    expect(readAd({ ...AD, title: "x".repeat(200) })?.title).toHaveLength(60);
  });

  it("nome de personagem com acento vale", () => {
    expect(isCharacterName("Ação_23")).toBe(true);
    expect(isCharacterName("ab")).toBe(false);
  });
});

describe("mensagem da sala", () => {
  it("vai e volta", () => {
    expect(readBoard(encodeBoard({ t: "ads", ads: [readAd(AD)!] }))).toEqual({ t: "ads", ads: [AD] });
    expect(readBoard(encodeBoard({ t: "hello" }))).toEqual({ t: "hello" });
  });

  it("joga fora o que não é anúncio e passa de 5", () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ ...AD, id: `a${index}` }));
    expect(readBoard(JSON.stringify({ t: "ads", ads: [...many, { lixo: 1 }] }))).toMatchObject({ ads: { length: 5 } });
    expect(readBoard("nada")).toBeNull();
    expect(readBoard('{"t":"outra"}')).toBeNull();
  });
});

describe("whisper", () => {
  it("começa pelo @personagem", () => {
    expect(whisperFor(AD, 'Hi! About your "{title}" on NextParty.')).toBe('@Kaith_Ranger Hi! About your "Arbiter of Ash kill" on NextParty.');
  });
});
