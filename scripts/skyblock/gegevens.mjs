// Vaste tabellen voor de SkyBlock-gids: namen van stats, soorten, sporen en eisen.
// Namen uit de game blijven Engels; uitleg is Nederlands.

export const RARITIES = [
  "COMMON",
  "UNCOMMON",
  "RARE",
  "EPIC",
  "LEGENDARY",
  "MYTHIC",
  "DIVINE",
  "SPECIAL",
  "VERY_SPECIAL",
];

// Museum-fases van Hypixel zelf (museum_data.game_stage), van vroeg naar laat
export const FASES = ["STARTER", "AMATEUR", "SKILLED", "INTERMEDIATE", "EXPERT", "PROFESSIONAL", "MASTER"];

export const SPOREN = [
  { id: "combat", naam: "Combat" },
  { id: "slayers", naam: "Slayers" },
  { id: "dungeons", naam: "Dungeons" },
  { id: "mining", naam: "Mining" },
  { id: "farming", naam: "Farming" },
  { id: "foraging", naam: "Foraging" },
  { id: "fishing", naam: "Fishing" },
  { id: "hunting", naam: "Hunting" },
  { id: "accessoires", naam: "Accessoires" },
];

// Hypixel-categorie → plek in de uitrusting
export const SLOT_VAN_CATEGORIE = {
  SWORD: "wapen",
  LONGSWORD: "wapen",
  BOW: "wapen",
  WAND: "wapen",
  PICKAXE: "gereedschap",
  DRILL: "gereedschap",
  GAUNTLET: "gereedschap",
  AXE: "gereedschap",
  SPADE: "gereedschap",
  FARMING_TOOL: "gereedschap",
  SHEARS: "gereedschap",
  FISHING_ROD: "gereedschap",
  CHISEL: "gereedschap",
  VACUUM: "gereedschap",
  WATERING_CAN: "gereedschap",
  FISHING_NET: "gereedschap",
  LASSO: "gereedschap",
  TRAP: "hulpmiddel",
  HELMET: "armor",
  CHESTPLATE: "armor",
  LEGGINGS: "armor",
  BOOTS: "armor",
  NECKLACE: "equipment",
  CLOAK: "equipment",
  BELT: "equipment",
  GLOVES: "equipment",
  BRACELET: "equipment",
  ACCESSORY: "accessoire",
  FISHING_ROD_PART: "onderdeel",
  GARDEN_CHIP: "onderdeel",
  DEPLOYABLE: "hulpmiddel",
  ARROW: "hulpmiddel",
};

export const SLOTS = [
  { id: "wapen", naam: "Wapens" },
  { id: "gereedschap", naam: "Tools" },
  { id: "armor", naam: "Armor" },
  { id: "equipment", naam: "Equipment" },
  { id: "pet", naam: "Pets" },
  { id: "accessoire", naam: "Accessoires" },
  { id: "onderdeel", naam: "Onderdelen" },
  { id: "hulpmiddel", naam: "Hulpmiddelen" },
];

// Weergavenaam van het soort item (Engelse game-term)
export const SOORT_NAAM = {
  SWORD: "Sword",
  LONGSWORD: "Longsword",
  BOW: "Bow",
  WAND: "Wand",
  PICKAXE: "Pickaxe",
  DRILL: "Drill",
  GAUNTLET: "Gauntlet",
  AXE: "Axe",
  SPADE: "Shovel",
  FARMING_TOOL: "Farming Tool",
  SHEARS: "Shears",
  FISHING_ROD: "Fishing Rod",
  CHISEL: "Chisel",
  VACUUM: "Vacuum",
  WATERING_CAN: "Watering Can",
  FISHING_NET: "Fishing Net",
  LASSO: "Lasso",
  TRAP: "Trap",
  HELMET: "Helmet",
  CHESTPLATE: "Chestplate",
  LEGGINGS: "Leggings",
  BOOTS: "Boots",
  NECKLACE: "Necklace",
  CLOAK: "Cloak",
  BELT: "Belt",
  GLOVES: "Gloves",
  BRACELET: "Bracelet",
  ACCESSORY: "Accessory",
  FISHING_ROD_PART: "Rod Part",
  GARDEN_CHIP: "Garden Chip",
  DEPLOYABLE: "Deployable",
  ARROW: "Arrow",
  DRILL_PART: "Drill Part",
  ARMOR_SET: "Armor Set",
  PET: "Pet",
};

// Stat-sleutel → naam zoals in de game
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
  BREAKING_POWER_BONUS: "Breaking Power",
  OVERBLOOM: "Overbloom",
  ACCESSORY_POWER: "Accessory Power",
  HUNTING_FORTUNE: "Hunting Fortune",
  FARMING_WISDOM: "Farming Wisdom",
  MINING_WISDOM: "Mining Wisdom",
  FORAGING_WISDOM: "Foraging Wisdom",
  FISHING_WISDOM: "Fishing Wisdom",
  COMBAT_WISDOM: "Combat Wisdom",
};

// Stats die in de game met een procentteken staan
export const PROCENT_STATS = new Set([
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

// Welke stats per spoor het meest zeggen (voor de korte uitleg en sortering)
export const KERNSTATS = {
  combat: ["DAMAGE", "STRENGTH", "CRITICAL_DAMAGE", "CRITICAL_CHANCE", "FEROCITY", "ATTACK_SPEED", "HEALTH", "DEFENSE", "INTELLIGENCE"],
  slayers: ["DAMAGE", "STRENGTH", "CRITICAL_DAMAGE", "FEROCITY", "HEALTH", "DEFENSE", "TRUE_DEFENSE", "INTELLIGENCE"],
  dungeons: ["DAMAGE", "STRENGTH", "CRITICAL_DAMAGE", "INTELLIGENCE", "HEALTH", "DEFENSE", "WALK_SPEED"],
  mining: ["MINING_SPEED", "MINING_FORTUNE", "BREAKING_POWER", "GEMSTONE_FORTUNE", "PRISTINE", "ORE_FORTUNE", "BLOCK_FORTUNE", "MINING_SPREAD", "HEAT_RESISTANCE", "COLD_RESISTANCE"],
  farming: ["FARMING_FORTUNE", "BONUS_PEST_CHANCE", "WALK_SPEED"],
  foraging: ["FORAGING_FORTUNE", "SWEEP"],
  fishing: ["SEA_CREATURE_CHANCE", "FISHING_SPEED", "TREASURE_CHANCE", "DOUBLE_HOOK_CHANCE", "TROPHY_FISH_CHANCE", "DAMAGE", "STRENGTH"],
  hunting: ["DAMAGE", "STRENGTH", "WALK_SPEED"],
  accessoires: ["ACCESSORY_POWER", "STRENGTH", "CRITICAL_DAMAGE", "INTELLIGENCE", "HEALTH", "MAGIC_FIND", "WALK_SPEED"],
};

export const SKILL_MAX = { combat: 60, mining: 60, farming: 60, foraging: 57, fishing: 50, hunting: 50, social: 25 };

export const SLAYERS = [
  { id: "zombie", naam: "Revenant Horror", kort: "Zombie" },
  { id: "spider", naam: "Tarantula Broodfather", kort: "Spider" },
  { id: "wolf", naam: "Sven Packmaster", kort: "Wolf" },
  { id: "enderman", naam: "Voidgloom Seraph", kort: "Enderman" },
  { id: "blaze", naam: "Inferno Demonlord", kort: "Blaze" },
  { id: "vampire", naam: "Riftstalker Bloodfiend", kort: "Vampire" },
];

// NEU-afkortingen in slayer_req
export const NEU_SLAYER = { ZOMBIE: "zombie", SPIDER: "spider", WOLF: "wolf", EMAN: "enderman", BLAZE: "blaze", VAMPIRE: "vampire" };

export const KUUDRA_TIERS = ["Basic", "Hot", "Burning", "Fiery", "Infernal"];
export const KUUDRA_VAN_HYPIXEL = { NONE: 1, HOT: 2, BURNING: 3, FIERY: 4, INFERNAL: 5 };

export const ROMEINS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"];

export function vanRomeins(tekst) {
  const waarden = { I: 1, V: 5, X: 10, L: 50 };
  let totaal = 0;
  for (let i = 0; i < tekst.length; i++) {
    const nu = waarden[tekst[i]];
    const volgende = waarden[tekst[i + 1]] || 0;
    if (!nu) return NaN;
    totaal += nu < volgende ? -nu : nu;
  }
  return totaal;
}
