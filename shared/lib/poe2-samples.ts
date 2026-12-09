/**
 * Itens de exemplo no formato que o jogo copia com Ctrl+C: para os testes, a prévia dos painéis e a lista do
 * `npm run dev` ("copiar e apertar o atalho"). As bases são do jogo; os nomes próprios dos raros são inventados.
 */

export const SAMPLE_CURRENCY = `Item Class: Stackable Currency
Rarity: Currency
Divine Orb
--------
Stack Size: 3/20
--------
Randomises the numeric values of the random modifiers on an item
--------
Right click this item then left click a magic, rare or unique item to apply it.`;

export const SAMPLE_WAYSTONE = `Item Class: Waystones
Rarity: Rare
Ashen Crossing
Waystone (Tier 15)
--------
Waystone Tier: 15
Revives Available: 0 (augmented)
Monster Pack Size: +18% (augmented)
Magic Monsters: +32% (augmented)
Item Rarity: +41% (augmented)
--------
Item Level: 80
--------
Monsters deal 26% of Damage as Extra Fire
Players are periodically Cursed with Enfeeble
Monsters have 30% increased Critical Hit Chance
Area has patches of Shocked Ground
Players have 40% less Recovery Rate of Life and Energy Shield
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.`;

export const SAMPLE_TABLET = `Item Class: Tablet
Rarity: Magic
Breach Precursor Tablet of the Hunt
--------
Uses Remaining: 10
--------
Item Level: 79
--------
Adds Breaches to a Map
Map has 25% increased number of Rare Monsters
--------
Can be used in a completed Tower on the Atlas to influence surrounding Maps.`;

export const SAMPLE_RARE = `Item Class: Rings
Rarity: Rare
Storm Coil
Ruby Ring
--------
Requires: Level 44
--------
Item Level: 81
--------
+24% to Fire Resistance (implicit)
--------
+68 to maximum Life
+31% to Cold Resistance
+19% to Lightning Resistance
Adds 4 to 9 Physical Damage to Attacks`;

export const SAMPLE_UNIQUE = `Item Class: Body Armours
Rarity: Unique
Bramblejack
Rusted Cuirass
--------
Armour: 102 (augmented)
--------
Requires: Level 11, 20 Str
--------
Item Level: 34
--------
Gain 238 Physical Thorns damage
+51 to maximum Life
Thorns damage can't be avoided
--------
The best defence is a good offence.`;

export const SAMPLE_GEM = `Item Class: Uncut Skill Gems
Rarity: Currency
Uncut Skill Gem (Level 19)
--------
Level: 19
Stack Size: 1/1
--------
Creates a Skill Gem or Meta Gem with a level up to the level of the Uncut Gem`;

export const SAMPLES: readonly { id: string; label: string; text: string }[] = [
  { id: "currency", label: "Divine Orb (3)", text: SAMPLE_CURRENCY },
  { id: "waystone", label: "Waystone tier 15 (raro)", text: SAMPLE_WAYSTONE },
  { id: "tablet", label: "Precursor Tablet (mágico)", text: SAMPLE_TABLET },
  { id: "rare", label: "Anel raro", text: SAMPLE_RARE },
  { id: "unique", label: "Armadura única", text: SAMPLE_UNIQUE },
  { id: "gem", label: "Gema sem lapidar", text: SAMPLE_GEM },
];
