import { describe, expect, it } from "vitest";
import { decodePobCode, encodeParty, levelRange, MAX_PAYLOAD, parsePhases, parsePob, phaseFor, phaseKey, previousPhase, readParty, treeChange } from "./pob";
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

describe("fases da build", () => {
  it("lê a faixa de nível dos títulos que os guias usam", () => {
    expect(levelRange("Level 1-12 Leveling")).toEqual({ min: 1, max: 12 });
    expect(levelRange("Lvl 30+ (Act 3)")).toEqual({ min: 30, max: null });
    expect(levelRange("12-24")).toEqual({ min: 12, max: 24 });
    expect(levelRange("Act 2")).toEqual({ min: 15, max: 29 });
    expect(levelRange("Acts 1-2")).toEqual({ min: 1, max: 29 });
    expect(levelRange("Act 3+")).toEqual({ min: 29, max: null });
    expect(levelRange("Interludes")).toEqual({ min: 55, max: 65 });
    expect(levelRange("Endgame - Mapping")).toEqual({ min: 65, max: null });
    expect(levelRange("Early Campaign")).toEqual({ min: 1, max: null });
    expect(levelRange("Main")).toEqual({ min: null, max: null });
  });

  it("escolhe a fase que começou mais perto do nível", () => {
    const list = [
      { title: "Endgame", min: 65, max: null },
      { title: "1-12", min: 1, max: 12 },
      { title: "12-30", min: 12, max: 30 },
      { title: "Sem nível", min: null, max: null },
    ];
    expect(phaseFor(list, 1)?.title).toBe("1-12");
    expect(phaseFor(list, 12)?.title).toBe("12-30");
    expect(phaseFor(list, 50)?.title).toBe("12-30");
    expect(phaseFor(list, 90)?.title).toBe("Endgame");
    expect(phaseFor([{ title: "Só uma", min: null, max: null }], 40)?.title).toBe("Só uma");
    expect(phaseFor([{ title: "a", min: null, max: null }, { title: "b", min: null, max: null }], 40)).toBeNull();
  });

  it("lê todas as árvores, conjuntos de gemas e de itens do código", () => {
    const xml = `<PathOfBuilding2>
  <Build level="40" className="Ranger" mainSocketGroup="1"/>
  <Tree activeSpec="2"><Spec title="Level 1-25" nodes="1,2,3"/><Spec title="Level 25+" nodes="1,2,3,4,5"/></Tree>
  <Skills activeSkillSet="1">
    <SkillSet id="1" title="Act 1"><Skill label="A"><Gem nameSpec="Lightning Arrow" level="5"/></Skill></SkillSet>
    <SkillSet id="2" title="Act 3"><Skill label="B"><Gem nameSpec="Tornado Shot" level="12"/><Gem nameSpec="Fork" level="1"/></Skill></SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">Rarity: UNIQUE
Quill Rain
Crude Bow</Item>
    <ItemSet id="1" title="Leveling"><Slot name="Weapon 1" itemId="1"/></ItemSet>
  </Items>
</PathOfBuilding2>`;
    const phases = parsePhases(xml);
    expect(phases.trees).toEqual([
      { title: "Level 1-25", min: 1, max: 25, nodes: 3, hashes: [1, 2, 3] },
      { title: "Level 25+", min: 25, max: null, nodes: 5, hashes: [1, 2, 3, 4, 5] },
    ]);
    // Da primeira árvore para a segunda: pegar o 4 e o 5, nada a tirar.
    const now = phaseFor(phases.trees, 30)!;
    expect(previousPhase(phases.trees, now)?.title).toBe("Level 1-25");
    expect(treeChange(previousPhase(phases.trees, now), now)).toEqual({ take: [4, 5], drop: [] });
    expect(treeChange({ ...now, hashes: [1, 9] }, now)).toEqual({ take: [2, 3, 4, 5], drop: [9] });
    expect(previousPhase(phases.trees, phaseFor(phases.trees, 1))).toBeNull();
    expect(phases.skills.map((set) => [set.title, set.min, set.main])).toEqual([
      ["Act 1", 1, "Lightning Arrow"],
      ["Act 3", 29, "Tornado Shot"],
    ]);
    expect(phases.items[0]).toMatchObject({ title: "Leveling", items: [{ slot: "Weapon 1", name: "Quill Rain", rarity: "UNIQUE" }] });
    expect(phaseKey(phases, 10)).toBe("Level 1-25|Act 1|Leveling");
    expect(phaseKey(phases, 30)).toBe("Level 25+|Act 3|Leveling");
  });

  it("o código antigo, sem conjuntos, vira uma fase só", () => {
    const phases = parsePhases(SAMPLE_POB_XML);
    expect(phases.trees).toHaveLength(1);
    expect(phaseFor(phases.skills, 50)?.main).toBe("Lightning Arrow");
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
