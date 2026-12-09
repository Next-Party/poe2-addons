import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { toPlannerBuild } from "./build-planner";
import { allocationOrder, decodeTreeCode, encodeTreeCode, readPobTree, startNodes, type TreeFile, treeUrl } from "./tree-data";

const file = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../public/data/tree.json"), "utf8")) as TreeFile;

/** O exemplo da doc da GGG (pathofexile.com/developer/docs/reference#extra): Monk, cinco nós, três com Destreza. */
const DOC_EXAMPLE = "AAAABwoAAAXO9AAArTcAAjpP1-wAAjpPNGMAAjpPvEYAAA==";

const MONK_XML = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build level="40" className="Monk" ascendClassName="None"/>
  <Tree activeSpec="1">
    <Spec title="Campanha" classInternalId="10" nodes="52980,44343,55276,13411,48198">
      <Overrides><AttributeOverride strNodes="" dexNodes="44343,55276,13411" intNodes=""/></Overrides>
      <Notes><Note nodeId="48198">Pegar antes do Ato 3</Note></Notes>
    </Spec>
  </Tree>
  <Skills activeSkillSet="1">
    <SkillSet id="1">
      <Skill enabled="true">
        <Gem gemId="Metadata/Items/Gems/SkillGemTempestFlurry" nameSpec="Tempest Flurry" enabled="true"/>
        <Gem gemId="Metadata/Items/Gems/SupportGemFastForward" nameSpec="Fast Forward" enabled="true"/>
        <Gem gemId="Metadata/Items/Gems/SupportGemOff" nameSpec="Desligada" enabled="false"/>
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">
Rarity: UNIQUE
Bramblejack
Rusted Cuirass
    </Item>
    <Item id="2">
Rarity: RARE
Storm Whisper
Ashen Staff
    </Item>
    <ItemSet id="1">
      <Slot name="Body Armour" itemId="1"/>
      <Slot name="Weapon 1" itemId="2"/>
      <Slot name="Flask 1" itemId="2"/>
    </ItemSet>
  </Items>
</PathOfBuilding2>`;

describe("árvore de passivas", () => {
  it("o arquivo tem as classes, os inícios e os nós de atributo", () => {
    expect(file.classes.map((item) => item.name)).toContain("Monk");
    expect(file.attributes.dex).toBe(14927);
    expect(file.nodes["52980"]?.[2]).toBe("evasion_and_energy_shield1");
  });

  it("lê o exemplo da doc da GGG", () => {
    const tree = decodeTreeCode(DOC_EXAMPLE);
    expect(tree).toMatchObject({ cls: 10, asc: 0 });
    expect(tree?.entries).toHaveLength(5);
    expect(tree?.entries.filter((entry) => entry.override === 14927)).toHaveLength(3);
  });

  it("gera o mesmo link que o exemplo da doc a partir do PoB", () => {
    const tree = readPobTree(MONK_XML);
    expect(tree?.attributes[44343]).toBe("dex");
    // A doc lista os nós na ordem do PoB do autor; aqui saem em ordem crescente, então compara pelo conteúdo.
    const code = encodeTreeCode(tree!, file)!;
    const ours = decodeTreeCode(code)!;
    const theirs = decodeTreeCode(DOC_EXAMPLE)!;
    expect(ours.cls).toBe(theirs.cls);
    expect([...ours.entries].sort((a, b) => a.hash - b.hash)).toEqual([...theirs.entries].sort((a, b) => a.hash - b.hash));
    expect(treeUrl(code)).toMatch(/^https:\/\/pathofexile2\.com\/game\/passive-skill-tree\/AAAABwo/);
  });

  it("recusa o que não é link da versão 7", () => {
    expect(decodeTreeCode("olá")).toBeNull();
    expect(decodeTreeCode("AAAABgo=")).toBeNull();
  });

  it("guarda o conjunto de arma de cada nó", () => {
    const xml = MONK_XML.replace("</Spec>", `<WeaponSet2 nodes="48198"/></Spec>`);
    const decoded = decodeTreeCode(encodeTreeCode(readPobTree(xml)!, file)!)!;
    expect(decoded.entries.find((entry) => entry.hash === 48198)?.weaponSet).toBe(2);
  });

  it("põe os nós na ordem a partir do início da classe", () => {
    const [start] = startNodes(file, 10, 0);
    expect(start).toBeDefined();
    const order = allocationOrder([52980, 44343, 55276, 13411, 48198], file, 10, 0);
    expect(new Set(order)).toEqual(new Set([52980, 44343, 55276, 13411, 48198]));
  });
});

describe("planejador de build do jogo", () => {
  const labels = { description: "Exportada pela NextParty.", attribute: { str: "Força", dex: "Destreza", int: "Inteligência" } };

  it("monta o arquivo .build a partir do PoB", () => {
    const build = toPlannerBuild(MONK_XML, file, labels)!;
    expect(build.name).toBe("Campanha");
    expect(build.ascendancy).toBeUndefined();
    expect(build.passives).toHaveLength(5);
    expect(build.passives).toContainEqual({ id: "dexterity1", additional_text: "<green>{Destreza}" });
    expect(build.passives).toContainEqual({ id: "shadow_monk_notable2", additional_text: "<grey>{Pegar antes do Ato 3}" });
    expect(build.skills).toEqual([{ id: "Metadata/Items/Gems/SkillGemTempestFlurry", support_skills: ["Metadata/Items/Gems/SupportGemFastForward"] }]);
    expect(build.inventory_slots).toEqual([
      { inventory_id: "BodyArmour1", unique_name: "Bramblejack", additional_text: "<unique>{Bramblejack}" },
      { inventory_id: "Weapon1", additional_text: "<silver>{Ashen Staff}" },
    ]);
  });

  it("leva a ascensão pelo id do jogo", () => {
    const xml = MONK_XML.replace('ascendClassName="None"', 'ascendClassName="Invoker"');
    expect(toPlannerBuild(xml, file, labels)?.ascendancy).toBe("Monk2");
  });

  it("recusa classe que a árvore não tem", () => {
    expect(toPlannerBuild(MONK_XML.replace('className="Monk"', 'className="Nada"').replace(' classInternalId="10"', ""), file, labels)).toBeNull();
  });
});
