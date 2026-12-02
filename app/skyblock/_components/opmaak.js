// Weergave-hulpjes: labels voor eisen, stats en bronnen. Termen uit de game blijven Engels.
import { KUUDRA, romeins } from "@/lib/skyblock/regels.mjs";

const nl = new Intl.NumberFormat("nl-NL");
export const getal = (n) => nl.format(n);

export const RARITY_NAAM = {
  COMMON: "Common",
  UNCOMMON: "Uncommon",
  RARE: "Rare",
  EPIC: "Epic",
  LEGENDARY: "Legendary",
  MYTHIC: "Mythic",
  DIVINE: "Divine",
  SPECIAL: "Special",
  VERY_SPECIAL: "Very Special",
};
export const RARITY_VOLGORDE = Object.keys(RARITY_NAAM);

const SKILL_NAAM = { combat: "Combat", mining: "Mining", farming: "Farming", foraging: "Foraging", fishing: "Fishing", hunting: "Hunting", social: "Social" };
const SLAYER_NAAM = { zombie: "Zombie", spider: "Spider", wolf: "Wolf", enderman: "Enderman", blaze: "Blaze", vampire: "Vampire" };

/** Korte omschrijving van een eis, zoals in de game ("HotM 7", "Floor VII", "Zombie Slayer 5"). */
export function eisLabel(e) {
  switch (e.t) {
    case "skill":
      return `${SKILL_NAAM[e.k] || e.k} ${e.v}`;
    case "cata":
      return `Catacombs ${e.v}`;
    case "floor":
      return e.mm ? `Master Mode ${romeins(e.v)}` : `Floor ${romeins(e.v)}`;
    case "hotm":
      return `HotM ${e.v}`;
    case "garden":
      return `Garden ${e.v}`;
    case "slayer":
      return `${SLAYER_NAAM[e.k] || e.k} Slayer ${e.v}`;
    case "kuudra":
      return `Kuudra ${KUUDRA[e.v] || e.v}`;
    case "coll":
      return `${e.k} ${romeins(e.v)}`;
    case "rep":
      return `${getal(e.v)} ${e.k} Reputation`;
    default:
      return e.label || e.t;
  }
}

/** Wat je mist voor een trede: "HotM 5", of bij een of-trede "Floor V of Kuudra Basic". */
export function mistLabel(trede) {
  if (trede.mistOf) return trede.mistOf.map((lijst) => lijst.map(eisLabel).join(", ")).join(" of ");
  return trede.mist.map(eisLabel).join(", ");
}

export const EIS_SOORT = {
  gebruik: "om te gebruiken",
  dungeon: "alleen in dungeons",
  recept: "om het recept vrij te spelen",
};

export const STAT_NAAM = {
  DAMAGE: "Damage",
  STRENGTH: "Strength",
  CRITICAL_CHANCE: "Crit Chance",
  CRITICAL_DAMAGE: "Crit Damage",
  ATTACK_SPEED: "Bonus Attack Speed",
  FEROCITY: "Ferocity",
  INTELLIGENCE: "Intelligence",
  ABILITY_DAMAGE_PERCENT: "Ability Damage",
  HEALTH: "Health",
  DEFENSE: "Defense",
  TRUE_DEFENSE: "True Defense",
  WALK_SPEED: "Speed",
  MAGIC_FIND: "Magic Find",
  PET_LUCK: "Pet Luck",
  VITALITY: "Vitality",
  MENDING: "Mending",
  HEALTH_REGENERATION: "Health Regen",
  SWING_RANGE: "Swing Range",
  FEAR: "Fear",
  MINING_SPEED: "Mining Speed",
  MINING_FORTUNE: "Mining Fortune",
  BREAKING_POWER: "Breaking Power",
  GEMSTONE_FORTUNE: "Gemstone Fortune",
  ORE_FORTUNE: "Ore Fortune",
  BLOCK_FORTUNE: "Block Fortune",
  DWARVEN_METAL_FORTUNE: "Dwarven Metal Fortune",
  PRISTINE: "Pristine",
  MINING_SPREAD: "Mining Spread",
  HEAT_RESISTANCE: "Heat Resistance",
  COLD_RESISTANCE: "Cold Resistance",
  PRESSURE_RESISTANCE: "Pressure Resistance",
  FARMING_FORTUNE: "Farming Fortune",
  BONUS_PEST_CHANCE: "Bonus Pest Chance",
  OVERBLOOM: "Overbloom",
  FORAGING_FORTUNE: "Foraging Fortune",
  SWEEP: "Sweep",
  FISHING_SPEED: "Fishing Speed",
  SEA_CREATURE_CHANCE: "Sea Creature Chance",
  TREASURE_CHANCE: "Treasure Chance",
  TROPHY_FISH_CHANCE: "Trophy Fish Chance",
  DOUBLE_HOOK_CHANCE: "Double Hook Chance",
  RESPIRATION: "Respiration",
  PULL: "Pull",
  TRACKING: "Tracking",
  HUNTING_FORTUNE: "Hunting Fortune",
  ACCESSORY_POWER: "Accessory Power",
};

const PROCENT = new Set([
  "CRITICAL_CHANCE",
  "CRITICAL_DAMAGE",
  "ATTACK_SPEED",
  "ABILITY_DAMAGE_PERCENT",
  "SEA_CREATURE_CHANCE",
  "TREASURE_CHANCE",
  "TROPHY_FISH_CHANCE",
  "DOUBLE_HOOK_CHANCE",
  "BONUS_PEST_CHANCE",
]);

export function statNaam(sleutel) {
  return STAT_NAAM[sleutel] || sleutel.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

export function statWaarde(sleutel, waarde) {
  const teken = waarde > 0 && sleutel !== "BREAKING_POWER" ? "+" : "";
  return `${teken}${getal(waarde)}${PROCENT.has(sleutel) ? "%" : ""}`;
}

const kortGetal = (n) => (n >= 1_000_000 ? `${getal(Math.round(n / 100_000) / 10)}M` : n >= 100_000 ? `${getal(Math.round(n / 1000))}k` : getal(n));

/** Ingrediënten: [["Enchanted Diamond", 16], …] → "16× Enchanted Diamond, …" */
export function ingredienten(lijst, namen) {
  return lijst
    .map(([id, n]) => {
      if (id === "SKYBLOCK_COIN") return `${kortGetal(n)} coins`;
      const naam = namen(id);
      return n ? `${getal(n)}× ${naam}` : naam;
    })
    .join(", ");
}

const duur = (s) => (s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : s < 172800 ? `${getal(Math.round((s / 3600) * 10) / 10)} uur` : `${getal(Math.round((s / 86400) * 10) / 10)} dagen`);

/** Eén bron als { soort, tekst } voor de detaillijst. */
export function bronRegel(b, namen) {
  switch (b.t) {
    case "recept":
      return { soort: "Recept", tekst: ingredienten(b.in, namen) };
    case "forge":
      return { soort: "The Forge", tekst: `${ingredienten(b.in, namen)}${b.duur ? ` · ${duur(b.duur)}` : ""}` };
    case "npc":
      return { soort: "NPC-shop", tekst: `${b.npc}${b.plek ? ` (${b.plek})` : ""}${b.in?.length ? ` · ${ingredienten(b.in, namen)}` : ""}` };
    case "drop":
      return { soort: b.soort === "sea creature" ? "Sea creature" : "Drop", tekst: `${b.bron}${b.kans ? ` · ${b.kans}` : ""}${b.rarity ? ` · ${RARITY_NAAM[b.rarity]}` : ""}` };
    case "dungeon":
      return { soort: "Dungeon", tekst: `Reward chests ${b.floors.join(", ")}` };
    case "slayer":
      return { soort: "Slayer", tekst: b.bazen.join(", ") };
    case "skymart":
      return { soort: "SkyMart", tekst: `${getal(b.prijs)} ${b.valuta === "copper" ? "Copper" : "coins"}` };
    case "kat":
      return { soort: "Kat", tekst: "Rarity upgraden bij Kat (Hub)" };
    case "ruil":
      return { soort: "Ruilen", tekst: ingredienten(b.in, namen) };
    case "prestige":
      return { soort: "Prestige", tekst: `Van ${b.van}, bij een Blacksmith` };
    case "tekst":
      return { soort: "Hypixel", tekst: b.tekst.replace(/^Hypixel: /, "") };
    case "wiki":
      return { soort: "Wiki", tekst: b.kopjes.join(", ") };
    default:
      return null;
  }
}

export const wikiUrl = (titel) => `https://hypixelskyblock.minecraft.wiki/w/${encodeURIComponent(titel.replace(/ /g, "_"))}`;
