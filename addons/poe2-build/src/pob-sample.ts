/**
 * Uma build de exemplo no XML do Path of Building, para os testes, a prévia do painel e o `npm run dev`. Classe,
 * gemas e bases são do jogo; o nome do item raro é inventado.
 */
export const SAMPLE_POB_XML = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build level="92" className="Ranger" ascendClassName="Deadeye" mainSocketGroup="2" targetVersion="0_1">
    <PlayerStat stat="Life" value="2311.4"/>
    <PlayerStat stat="EnergyShield" value="0"/>
    <PlayerStat stat="Mana" value="512"/>
    <PlayerStat stat="CombinedDPS" value="184320.7"/>
    <PlayerStat stat="Evasion" value="18750"/>
    <PlayerStat stat="FireResist" value="75"/>
    <PlayerStat stat="ColdResist" value="75"/>
    <PlayerStat stat="LightningResist" value="76"/>
    <PlayerStat stat="ChaosResist" value="-12"/>
    <PlayerStat stat="AverageHit" value="9000"/>
  </Build>
  <Tree activeSpec="1">
    <Spec title="Mapas" nodes="1,2,3,4,5,6,7,8,9,10,11,12"/>
  </Tree>
  <Skills activeSkillSet="1">
    <SkillSet id="1">
      <Skill enabled="true" label="Movimento" mainActiveSkill="1">
        <Gem nameSpec="Escape Shot" level="12" quality="0" enabled="true"/>
      </Skill>
      <Skill enabled="true" label="Principal" mainActiveSkill="1">
        <Gem nameSpec="Lightning Arrow" level="20" quality="20" enabled="true"/>
        <Gem nameSpec="Fork" level="1" quality="0" enabled="true"/>
        <Gem nameSpec="Lightning Penetration" level="1" quality="0" enabled="true"/>
        <Gem nameSpec="Desativada" level="1" quality="0" enabled="false"/>
      </Skill>
      <Skill enabled="false" label="Velha">
        <Gem nameSpec="Rain of Arrows" level="10" quality="0" enabled="true"/>
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">
Rarity: RARE
Storm Whisper
Dualstring Bow
Item Level: 80
    </Item>
    <Item id="2">
Rarity: UNIQUE
Bramblejack
Rusted Cuirass
    </Item>
    <Item id="3">
Rarity: MAGIC
Glowing Life Flask
    </Item>
    <ItemSet id="1">
      <Slot name="Weapon 1" itemId="1"/>
      <Slot name="Body Armour" itemId="2"/>
      <Slot name="Flask 1" itemId="3"/>
      <Slot name="Weapon 1 Swap" itemId="1"/>
      <Slot name="Helmet" itemId="0"/>
    </ItemSet>
  </Items>
</PathOfBuilding2>`;

/** Uma build de exemplo com fases (como as dos guias): árvore, gemas e itens para a campanha e para os mapas. */
export const SAMPLE_PHASED_XML = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build level="70" className="Ranger" ascendClassName="Deadeye" mainSocketGroup="1"/>
  <Tree activeSpec="1">
    <Spec title="Level 1-25" nodes="4,60,65,71,95,97,144,151,178,229,244,270,290,55,94"/>
    <Spec title="Level 25-60" nodes="4,60,65,71,95,97,144,151,178,229,244,270,290,296,315,326,327,328,331,94,116,336,338"/>
    <Spec title="Endgame" nodes="4,60,65,71,95,97,144,151,178,229,244,270,290,296,315,326,327,328,331,354,364,375,419,440,94,116,336,338,261,52"/>
  </Tree>
  <Skills activeSkillSet="1">
    <SkillSet id="1" title="Act 1-2">
      <Skill enabled="true" label="Principal"><Gem nameSpec="Lightning Arrow" level="8"/><Gem nameSpec="Fork" level="1"/></Skill>
      <Skill enabled="true" label="Movimento"><Gem nameSpec="Escape Shot" level="6"/></Skill>
    </SkillSet>
    <SkillSet id="2" title="Act 3+">
      <Skill enabled="true" label="Principal"><Gem nameSpec="Lightning Arrow" level="14"/><Gem nameSpec="Fork" level="1"/><Gem nameSpec="Lightning Penetration" level="1"/></Skill>
      <Skill enabled="true" label="Chefes"><Gem nameSpec="Lightning Rod" level="12"/></Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1">
    <Item id="1">
Rarity: UNIQUE
Quill Rain
Crude Bow
    </Item>
    <Item id="2">
Rarity: RARE
Storm Whisper
Dualstring Bow
    </Item>
    <ItemSet id="1" title="Leveling"><Slot name="Weapon 1" itemId="1"/></ItemSet>
    <ItemSet id="2" title="Level 40+"><Slot name="Weapon 1" itemId="2"/></ItemSet>
  </Items>
</PathOfBuilding2>`;

/** O código do PoB para o XML (o que o PoB copia em "Share"): zlib e base64 com "-" e "_". */
export async function encodePobCode(xml: string): Promise<string> {
  const stream = new Response(xml).body!.pipeThrough(new CompressionStream("deflate"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_");
}
