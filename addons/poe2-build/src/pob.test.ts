import { describe, expect, it } from "vitest";
import { decodePobCode, encodeParty, MAX_PAYLOAD, parsePob, readParty } from "./pob";
import { encodePobCode, SAMPLE_POB_XML } from "./pob-sample";

describe("código do Path of Building", () => {
  it("volta ao XML a partir do código", async () => {
    const code = await encodePobCode(SAMPLE_POB_XML);
    expect(await decodePobCode(`  ${code}\n`)).toBe(SAMPLE_POB_XML);
  });

  it("recusa o que não é código do PoB", async () => {
    await expect(decodePobCode("olá")).rejects.toThrow("not_pob");
    const notPob = await encodePobCode("<html></html>");
    await expect(decodePobCode(notPob)).rejects.toThrow("not_pob");
  });

  it("resume a build: classe, gemas do principal, itens equipados e números", () => {
    const build = parsePob(SAMPLE_POB_XML);
    expect(build).toMatchObject({ cls: "Ranger", asc: "Deadeye", level: 92, main: "Lightning Arrow", nodes: 12 });
    expect(build.skills[0]).toEqual({
      label: "Principal",
      main: true,
      gems: [
        { name: "Lightning Arrow", level: 20, quality: 20 },
        { name: "Fork", level: 1, quality: 0 },
        { name: "Lightning Penetration", level: 1, quality: 0 },
      ],
    });
    // O grupo desligado fica de fora; o de movimento vem depois do principal.
    expect(build.skills.map((skill) => skill.label)).toEqual(["Principal", "Movimento"]);
    expect(build.items).toEqual([
      { slot: "Weapon 1", name: "Storm Whisper", base: "Dualstring Bow", rarity: "RARE" },
      { slot: "Body Armour", name: "Bramblejack", base: "Rusted Cuirass", rarity: "UNIQUE" },
    ]);
    expect(build.stats).toEqual({ Life: 2311, EnergyShield: 0, Mana: 512, CombinedDPS: 184321, Evasion: 18750, FireResist: 75, ColdResist: 75, LightningResist: 76, ChaosResist: -12 });
  });
});

describe("mensagens da party", () => {
  const build = parsePob(SAMPLE_POB_XML);

  it("vai e volta pela sala sem perder nada", () => {
    expect(readParty(encodeParty({ t: "build", build })!)).toEqual({ t: "build", build });
    expect(readParty(encodeParty({ t: "hello" })!)).toEqual({ t: "hello" });
    expect(readParty(encodeParty({ t: "build", build: null })!)).toEqual({ t: "build", build: null });
  });

  it("corta a build grande até caber no limite do servidor", () => {
    const big = {
      ...build,
      skills: Array.from({ length: 12 }, () => ({ label: "x".repeat(80), main: false, gems: Array.from({ length: 8 }, () => ({ name: "g".repeat(80), level: 20, quality: 20 })) })),
      items: Array.from({ length: 60 }, () => ({ slot: "s".repeat(40), name: "n".repeat(80), base: "b".repeat(80), rarity: "RARE" as const })),
    };
    const text = encodeParty({ t: "build", build: big })!;
    expect(text.length).toBeLessThanOrEqual(MAX_PAYLOAD);
    expect((readParty(text) as { build: { skills: unknown[] } }).build.skills).toHaveLength(4);
  });

  it("recusa o que não tem o formato e limpa o que não conhece", () => {
    expect(readParty("{")).toBeNull();
    expect(readParty(JSON.stringify({ t: "build", build: { v: 2 } }))).toBeNull();
    const odd = readParty(JSON.stringify({ t: "build", build: { ...build, level: 500, stats: { Life: 1, Hack: 9 }, items: [{ slot: "a", name: "b", base: "c", rarity: "EVIL" }] } }));
    expect(odd).toMatchObject({ build: { level: 100, stats: { Life: 1 }, items: [{ rarity: "NORMAL" }] } });
  });
});
