#!/usr/bin/env node
// Bouwt data/skyblock/gids.json voor de SkyBlock gear-gids.
//
//   npm run skyblock:data              bouwen met de bronnen die al in .cache liggen
//   npm run skyblock:data -- --ververs  eerst NEU-REPO, Hypixel API en wiki opnieuw ophalen
//   npm run skyblock:data -- --verken   extra: per spoor alle items op volgorde printen
//
// Basis is de NotEnoughUpdates-REPO. De Hypixel resources-API levert gestructureerde eisen, stats en
// museum-fases; de wiki vult bronnen en upgradepaden aan waar die twee niets zeggen.

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { zorgVoorNeu, leesNeuItems, leesNeuConstant, zorgVoorHypixel, zorgVoorHypixelSkills, zorgVoorWiki, WIKI_BASIS } from "./bronnen.mjs";
import {
  RARITIES,
  FASES,
  SPOREN,
  SLOTS,
  SLOT_VAN_CATEGORIE,
  SOORT_NAAM,
  STAT_NAAM,
  SKILL_MAX,
  KERNSTATS,
  NEU_SLAYER,
  KUUDRA_VAN_HYPIXEL,
  vanRomeins,
} from "./gegevens.mjs";
import { maakUitleg, wikiKopNaarBron, maakObtainmentNederlands, statTekst } from "./teksten.mjs";
import { PROGRESSIE, NOTITIES, PETS as PET_OVERZICHT } from "./progressie.mjs";
import { bouwFairySouls } from "./fairy-souls.mjs";

const ARGS = new Set(process.argv.slice(2));
const VERVERS = ARGS.has("--ververs");
const VERKEN = ARGS.has("--verken");
const UITVOER = path.join(import.meta.dirname, "..", "..", "data", "skyblock", "gids.json");

// ---------------------------------------------------------------------------------------------
// Bronnen laden

const neuInfo = zorgVoorNeu(VERVERS);
const NEU = leesNeuItems();
const hypixel = await zorgVoorHypixel(VERVERS);
const HYP = new Map(hypixel.items.items.map((i) => [i.id, i]));
const MUSEUM = leesNeuConstant("museum");
const MISC = leesNeuConstant("misc");
const PETS = leesNeuConstant("pets");
const PETNUMS = leesNeuConstant("petnums");
const RNG = leesNeuConstant("rngscore");
const SKYMART = leesNeuConstant("skymart");
const EILANDEN = leesNeuConstant("islands").area_names;

// ---------------------------------------------------------------------------------------------
// Hulpjes

/** Minecraft-kleurcodes (§a) en Hypixel-opmaak (%%gray%%) weghalen. */
export const kaal = (tekst = "") =>
  String(tekst)
    .replace(/§./g, "")
    .replace(/%%[a-z_]+%%/g, "")
    // Glyphs uit het resource pack (private-use-tekens) hebben buiten de game geen betekenis
    .replace(/[-]/g, "")
    .replace(/ {2,}/g, " ")
    .trim();

const neuNaam = (id) => {
  const item = NEU[id];
  if (!item) return null;
  return kaal(item.displayname).replace(/^\[Lvl \{LVL\}\]\s*/, "");
};

/** Displaynaam: altijd de naam uit de game, nooit de NEU-ID. */
function naamVan(id) {
  if (!id) return "";
  if (id === "SKYBLOCK_COIN") return "Coins";
  const basis = id.replace(/:[\d.]+$/, "");
  return (neuNaam(basis) || kaal(HYP.get(basis)?.name) || "").trim() || basis.replace(/[_;]/g, " ").toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase());
}

/**
 * "ENCHANTED_DIAMOND:16" → ["ENCHANTED_DIAMOND", 16]
 * @returns {[string, number]}
 */
function leesIngredient(tekst) {
  const [id, aantal] = String(tekst).split(":");
  return [id, aantal ? Math.round(Number(aantal)) : 1];
}

const rarityIndex = (r) => Math.max(0, RARITIES.indexOf(r || "COMMON"));

const telOp = (map, sleutel, n = 1) => map.set(sleutel, (map.get(sleutel) || 0) + n);

// Collections: id → naam (Hypixel)
const COLLECTIE_NAAM = {};
for (const cat of Object.values(hypixel.collections.collections)) {
  for (const [id, c] of Object.entries(cat.items)) COLLECTIE_NAAM[id] = c.name;
}

// ---------------------------------------------------------------------------------------------
// Rapportage: alles wat buiten de gids valt, met reden

const uitgesloten = new Map(); // reden → [namen]
const sluitUit = (reden, naam) => {
  if (!uitgesloten.has(reden)) uitgesloten.set(reden, []);
  uitgesloten.get(reden).push(naam);
};

// ---------------------------------------------------------------------------------------------
// Stap 1: kandidaten kiezen

const isPet = (id) => /;\d$/.test(id) && /^\[Lvl/.test(kaal(NEU[id]?.displayname));

/** Drill-onderdelen hebben geen Hypixel-categorie; NEU zet "Drill Part" in de lore. */
const isDrillOnderdeel = (id) => (NEU[id]?.lore || []).some((r) => kaal(r) === "Drill Part");

const kandidaten = []; // { id, hyp, neu, categorie, slot }
for (const [id, hyp] of HYP) {
  const categorie = hyp.category;
  const slot = SLOT_VAN_CATEGORIE[categorie];
  if (!slot) continue;
  const naam = kaal(hyp.name);
  if (!NEU[id]) {
    sluitUit("alleen in de Hypixel-API (niet in NEU: verwijderd, admin of event)", naam);
    continue;
  }
  if (hyp.origin === "RIFT" || hyp.rift_transferrable === false) {
    sluitUit("Rift-item (eigen dimensie met eigen stats)", naam);
    continue;
  }
  if (hyp.origin === "BINGO") {
    sluitUit("alleen op Bingo-profielen", naam);
    continue;
  }
  if (id.startsWith("STARRED_")) {
    sluitUit("starred variant (zelfde item met fragments)", naam);
    continue;
  }
  if (/\btest\b/i.test(naam) || naam.includes("Preview") || id.startsWith("TUTORIAL_")) {
    sluitUit("test-, tutorial- of preview-item", naam);
    continue;
  }
  if (MUSEUM.mapped_ids[id] && !id.startsWith("STARRED_")) {
    sluitUit("variant van een ander item (bijv. celebration-editie)", naam);
    continue;
  }
  kandidaten.push({ id, hyp, neu: NEU[id], categorie, slot });
}

// Items zonder Hypixel-categorie: drill-onderdelen, en gear waarvan het soort alleen in de lore staat
const LORE_SOORT = {
  HELMET: "HELMET",
  CHESTPLATE: "CHESTPLATE",
  LEGGINGS: "LEGGINGS",
  BOOTS: "BOOTS",
  GLOVES: "GLOVES",
  BELT: "BELT",
  SHEARS: "SHEARS",
  "DUNGEON PICKAXE": "PICKAXE",
};
for (const id of Object.keys(NEU)) {
  if (HYP.has(id) && SLOT_VAN_CATEGORIE[HYP.get(id).category]) continue;
  if (isDrillOnderdeel(id)) {
    kandidaten.push({ id, hyp: HYP.get(id), neu: NEU[id], categorie: "DRILL_PART", slot: "onderdeel" });
    continue;
  }
  const laatste = kaal(NEU[id].lore?.at(-1) || "");
  const m = laatste.match(/^(?:COMMON|UNCOMMON|RARE|EPIC|LEGENDARY|MYTHIC|DIVINE|SPECIAL|VERY SPECIAL) (.+)$/);
  const categorie = m && LORE_SOORT[m[1]];
  if (!categorie) continue;
  const naam = neuNaam(id);
  if (/Bingo|Bing|Balloon|Abicase|Anniversary/i.test(naam) || HYP.get(id)?.origin) continue;
  if (id.startsWith("STARRED_") || MUSEUM.mapped_ids[id]) continue;
  kandidaten.push({ id, hyp: HYP.get(id), neu: NEU[id], categorie, slot: SLOT_VAN_CATEGORIE[categorie] });
}

// Wat er verder met een eis in de Hypixel-data staat maar geen gear is, voor het rapport
for (const [id, hyp] of HYP) {
  if (SLOT_VAN_CATEGORIE[hyp.category] || isDrillOnderdeel(id)) continue;
  if (!hyp.requirements && !hyp.catacombs_requirements) continue;
  const naam = kaal(hyp.name);
  if (hyp.generator) sluitUit("minion (geen gear)", naam);
  else if (["TRAVEL_SCROLL", "SACK", "COSMETIC", "PORTAL", "MEMENTO"].includes(hyp.category)) sluitUit(`${hyp.category.toLowerCase()} (geen gear)`, naam);
  else if (hyp.furniture) sluitUit("furniture (geen gear)", naam);
  else sluitUit("eis, maar geen uitrusting (consumable, mixin, materiaal of overig)", naam);
}

// ---------------------------------------------------------------------------------------------
// Stap 2: eisen normaliseren
//
// soort "gebruik": nodig om het item te gebruiken (Hypixel requirements)
// soort "recept":  nodig om het recept vrij te spelen (NEU crafttext / slayer_req)

function eisUitHypixel(r) {
  switch (r.type) {
    case "SKILL":
      return { t: "skill", k: r.skill.toLowerCase(), v: r.level };
    case "DUNGEON_SKILL":
      return { t: "cata", v: r.level };
    case "DUNGEON_TIER":
      return { t: "floor", v: r.tier, mm: r.dungeon_type === "MASTER_CATACOMBS" };
    case "SLAYER":
      return { t: "slayer", k: r.slayer_boss_type, v: r.level };
    case "HEART_OF_THE_MOUNTAIN":
      return { t: "hotm", v: r.tier };
    case "GARDEN_LEVEL":
      return { t: "garden", v: r.level };
    case "KUUDRA_COMPLETION":
      return { t: "kuudra", v: KUUDRA_VAN_HYPIXEL[r.kuudra_tier] ?? 1 };
    case "COLLECTION":
      return { t: "coll", k: COLLECTIE_NAAM[r.collection] || naamVan(r.collection), v: r.tier };
    case "CRIMSON_ISLE_REPUTATION":
      return { t: "rep", k: r.faction === "BARBARIANS" ? "Barbarian" : "Mage", v: r.reputation };
    case "TROPHY_FISHING":
      return { t: "anders", label: `Trophy Fishing: ${titel(r.reward)} ${r.trophy_type === "FROG" ? "Frog Collector" : "Trophy Fisher"}` };
    case "TARGET_PRACTICE":
      return { t: "anders", label: `Target Practice ${r.mode}` };
    case "DUNGEON_BOSS_COLLECTION":
      return { t: "anders", label: `Boss collection Floor ${r.tier}: ${r.amount} kills` };
    case "ANY_OF":
    case "ONE_OF": {
      // Meestal "Island-profiel óf HotM X": voor gewone profielen telt de tweede
      const echt = (r.requirements || []).filter((x) => x.type !== "PROFILE_TYPE");
      return echt.length === 1 ? eisUitHypixel(echt[0]) : { t: "anders", label: "Een van meerdere eisen (zie wiki)" };
    }
    case "CHAPTER_TIER":
      return { t: "anders", label: `Hoofdstuk ${titel(r.chapter)} tier ${r.tier}` };
    case "PROFILE_AGE":
      return { t: "anders", label: `Profiel minstens ${r.minimum_age} dagen oud` };
    default:
      return { t: "anders", label: titel(r.type) };
  }
}

function titel(tekst = "") {
  return String(tekst)
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());
}

/** "Requires: Jungle Log VII", "Requires: HotM 5", "Requires: Gemstone X & HotM 6" */
function eisenUitCrafttext(tekst) {
  if (!tekst?.startsWith("Requires: ")) return [];
  const uit = [];
  for (const deel of tekst.slice(10).split(" & ")) {
    let m;
    if ((m = deel.match(/^HotM (\d+)$/))) uit.push({ t: "hotm", v: Number(m[1]) });
    else if ((m = deel.match(/^(Zombie|Spider|Wolf|Enderman|Blaze|Vampire) Slayer (\d+)$/)))
      uit.push({ t: "slayer", k: m[1].toLowerCase(), v: Number(m[2]) });
    else if ((m = deel.match(/^(.+) ([IVXL]+)$/)) && !Number.isNaN(vanRomeins(m[2])))
      uit.push({ t: "coll", k: m[1], v: vanRomeins(m[2]) });
    else if ((m = deel.match(/^(.+) (\d+)$/))) uit.push({ t: "coll", k: m[1], v: Number(m[2]) });
  }
  return uit;
}

function eisenVan(k) {
  const eisen = [];
  for (const r of k.hyp?.requirements || []) eisen.push({ ...eisUitHypixel(r), soort: "gebruik" });
  // catacombs_requirements gelden alleen binnen dungeons
  for (const r of k.hyp?.catacombs_requirements || []) eisen.push({ ...eisUitHypixel(r), soort: "dungeon" });
  for (const r of eisenUitCrafttext(k.neu?.crafttext)) eisen.push({ ...r, soort: "recept" });
  const sl = k.neu?.slayer_req?.match(/^([A-Z]+)_(\d+)$/);
  if (sl && NEU_SLAYER[sl[1]]) eisen.push({ t: "slayer", k: NEU_SLAYER[sl[1]], v: Number(sl[2]), soort: "recept" });
  return ontdubbelEisen(eisen);
}

const eisSleutel = (e) => `${e.t}|${e.k ?? ""}|${e.mm ? "mm" : ""}|${e.label ?? ""}`;

/** Per soort eis de hoogste waarde houden; gebruik gaat voor dungeon, dungeon voor recept. */
const SOORT_GEWICHT = { gebruik: 3, dungeon: 2, recept: 1 };
function ontdubbelEisen(eisen) {
  const per = new Map();
  for (const e of eisen) {
    const s = eisSleutel(e);
    const oud = per.get(s);
    if (!oud) {
      per.set(s, { ...e });
      continue;
    }
    const soort = SOORT_GEWICHT[e.soort] > SOORT_GEWICHT[oud.soort] ? e.soort : oud.soort;
    if ((e.v ?? 0) > (oud.v ?? 0)) per.set(s, { ...e, soort });
    else oud.soort = soort;
  }
  return [...per.values()];
}

/** Voortgangsscore 0–100: hoe ver in het spel je moet zijn. Gebruikt voor sortering en fase. */
function scoreVanEis(e) {
  switch (e.t) {
    case "skill":
      return (e.v / (SKILL_MAX[e.k] || 60)) * 100;
    case "cata":
      return (e.v / 50) * 100;
    case "floor":
      return e.mm ? 72 + (e.v / 7) * 28 : 8 + (e.v / 7) * 64;
    case "hotm":
      return (e.v / 10) * 100;
    case "garden":
      return (e.v / 15) * 100;
    case "slayer":
      return (e.v / 9) * 100;
    case "kuudra":
      return 40 + e.v * 12;
    case "coll":
      return Math.min(60, e.v * 5);
    case "rep":
      return Math.min(80, (e.v / 12000) * 80);
    default:
      return 0;
  }
}

// ---------------------------------------------------------------------------------------------
// Stap 3: stats, abilities en bonussen

const STAT_VAN_NAAM = Object.fromEntries(Object.entries(STAT_NAAM).map(([k, v]) => [v, k]));

function statsVan(k) {
  const uit = {};
  const bron = k.hyp?.stats;
  if (bron) {
    for (const [s, v] of Object.entries(bron)) if (typeof v === "number") uit[s.toUpperCase()] = v;
  }
  if (k.hyp?.tiered_stats) {
    for (const [s, v] of Object.entries(k.hyp.tiered_stats)) uit[s.toUpperCase()] = v[v.length - 1];
  }
  const ap = (k.neu?.lore || []).map(kaal).find((r) => /^Accessory Power: \+\d+/.test(r));
  if (ap) uit.ACCESSORY_POWER = Number(ap.match(/\d+/)[0]);
  if (Object.keys(uit).filter((s) => s !== "ACCESSORY_POWER").length) return uit;
  // NEU-lore: "Mining Speed: +1,800" of "Crit Damage: +50%"
  for (const regel of (k.neu?.lore || []).map(kaal)) {
    const m = regel.match(/^([A-Z][A-Za-z ]+): ([+-][\d,.]+)%?$/);
    if (m && STAT_VAN_NAAM[m[1]]) uit[STAT_VAN_NAAM[m[1]]] = Number(m[2].replace(/,/g, ""));
  }
  const bp = (k.neu?.lore || []).map(kaal).find((r) => /^Breaking Power \d+$/.test(r));
  if (bp && !uit.BREAKING_POWER) uit.BREAKING_POWER = Number(bp.split(" ").pop());
  return uit;
}

const AFKAPPEN = 240;
const kort = (tekst) => (tekst.length > AFKAPPEN ? `${tekst.slice(0, AFKAPPEN - 1).replace(/\s+\S*$/, "")}…` : tekst);

/** Abilities en set-bonussen uit de lore. Tekst is de originele game-tekst (Engels). */
function bonussenVan(lore = []) {
  const regels = lore.map(kaal);
  const abilities = [];
  const bonussen = [];
  for (let i = 0; i < regels.length; i++) {
    const r = regels[i];
    let m;
    const leesTekst = () => {
      const delen = [];
      for (let j = i + 1; j < regels.length && regels[j] !== ""; j++) {
        if (/^(Mana Cost|Cooldown|Soulflow Cost|Health Cost):/.test(regels[j])) break;
        delen.push(regels[j]);
      }
      return kort(delen.join(" ").replace(/\s+/g, " ").trim());
    };
    if ((m = r.match(/^(?:Item )?Ability: (.+?)((?:\s+[A-Z]{2,})+)?$/))) {
      abilities.push({ naam: m[1].trim(), tekst: leesTekst() });
    } else if ((m = r.match(/^(Full Set Bonus|Tiered Bonus|Piece Bonus|Set Bonus): (.+?)(?: \(\d+\/\d+\))?$/))) {
      bonussen.push({ soort: m[1], naam: m[2].trim(), tekst: leesTekst() });
    } else if (r.startsWith("Shortbow: ")) {
      abilities.push({ naam: "Shortbow", tekst: r.slice(10) });
    }
  }
  if (!abilities.length && !bonussen.length) {
    // Accessoires, onderdelen en equipment: de eerste beschrijvende alinea is het effect
    const alineas = [];
    let huidig = [];
    for (const r of regels) {
      if (r === "") {
        if (huidig.length) alineas.push(huidig);
        huidig = [];
      } else huidig.push(r);
    }
    if (huidig.length) alineas.push(huidig);
    const OVERSLAAN =
      /^([A-Z][A-Za-z ]+: [+-]|Gemstones:|This item can be|❣|☠|Works while|Right-click|Click to|Put this item|Apply|Talk to|Drill Part|Rod Part|Farming Tool|Hunting Tool|Gear Score|Breaking Power \d|Accessory Power|COMMON|UNCOMMON|RARE|EPIC|LEGENDARY|MYTHIC|DIVINE|SPECIAL|VERY SPECIAL|Requires|Upgrades? |Combine |Can be |Cannot |Soulbound|Co-op Soulbound|Dungeon Item|Quality|Fuel:|Fuel Tank:|Drill Engine:|Upgrade Module:|Increases fuel capacity|Applies a passive|Ench|[ථꨃ࿉] )/;
    const effect = alineas.find((a) => !OVERSLAAN.test(a[0]) && a.join(" ").length > 12);
    if (effect) abilities.push({ naam: "Effect", tekst: kort(effect.join(" ").replace(/\s+/g, " ")) });
  }
  return { abilities: abilities.slice(0, 3), bonussen: bonussen.slice(0, 2) };
}

// ---------------------------------------------------------------------------------------------
// Stap 4: bronnen (hoe kom je eraan)

// Omgekeerde indexen: wie verkoopt / dropt wat
const npcVerkoop = new Map(); // item → [{npc, plek, kosten}]
const dropsVan = new Map(); // item → [{bron, kans, soort}]
for (const item of Object.values(NEU)) {
  for (const r of item.recipes || []) {
    if (r.type === "npc_shop") {
      const [res] = leesIngredient(r.result);
      if (!npcVerkoop.has(res)) npcVerkoop.set(res, []);
      npcVerkoop.get(res).push({
        npc: kaal(item.displayname).replace(/\s*\(NPC\)$/, ""),
        plek: EILANDEN[item.island] || null,
        kosten: (r.cost || []).map(leesIngredient),
      });
    } else if (r.type === "drops") {
      const bron = kaal(r.name || item.displayname).replace(/\s*\(.*\)$/, "");
      const soort = /_SC$/.test(item.internalname) ? "sea creature" : "mob";
      for (const d of r.drops || []) {
        const [did] = leesIngredient(d.id);
        if (!dropsVan.has(did)) dropsVan.set(did, []);
        dropsVan.get(did).push({ bron, kans: d.chance || null, soort });
      }
    }
  }
}
const rngDungeon = new Map(); // item → [floors]
for (const [floor, items] of Object.entries(RNG.catacombs)) {
  for (const id of Object.keys(items)) {
    if (!rngDungeon.has(id)) rngDungeon.set(id, []);
    rngDungeon.get(id).push(floor);
  }
}
const rngSlayer = new Map(); // item → [bazen]
for (const [baas, items] of Object.entries(RNG.slayer)) {
  for (const id of Object.keys(items)) {
    if (!rngSlayer.has(id)) rngSlayer.set(id, []);
    rngSlayer.get(id).push(baas);
  }
}

/** @returns {any[]} */
function receptenVan(neu) {
  /** @type {any[]} */
  const uit = [];
  const grids = [];
  if (neu?.recipe) grids.push(neu.recipe);
  for (const r of neu?.recipes || []) if (r.type === "crafting") grids.push(r);
  for (const g of grids) {
    const tel = new Map();
    for (const vak of ["A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2", "C3"]) {
      if (!g[vak]) continue;
      const [id, n] = leesIngredient(g[vak]);
      telOp(tel, id, n);
    }
    if (tel.size) uit.push({ t: "recept", in: [...tel] });
  }
  for (const r of neu?.recipes || []) {
    if (r.type === "forge") uit.push({ t: "forge", in: r.inputs.map(leesIngredient), duur: r.duration });
    if (r.type === "trade") uit.push({ t: "ruil", in: [leesIngredient(r.cost)] });
  }
  return uit;
}

function bronnenVan(id, neu, hyp) {
  /** @type {any[]} */
  const bronnen = [...receptenVan(neu)];
  for (const v of npcVerkoop.get(id) || []) bronnen.push({ t: "npc", npc: v.npc, plek: v.plek, in: v.kosten });
  const drops = (dropsVan.get(id) || []).slice();
  if (drops.length) {
    // Hoogste kans eerst, maximaal vier bronnen
    const kansWaarde = (k) => (k ? Number(String(k).replace(/[^\d.]/g, "")) || 0 : 0);
    drops.sort((a, b) => kansWaarde(b.kans) - kansWaarde(a.kans));
    const gezien = new Set();
    for (const d of drops) {
      if (gezien.has(d.bron) || gezien.size >= 4) continue;
      gezien.add(d.bron);
      bronnen.push({ t: "drop", bron: d.bron, kans: d.kans, soort: d.soort });
    }
  }
  if (rngDungeon.has(id)) bronnen.push({ t: "dungeon", floors: rngDungeon.get(id) });
  if (rngSlayer.has(id)) bronnen.push({ t: "slayer", bazen: rngSlayer.get(id) });
  if (SKYMART[id]) bronnen.push({ t: "skymart", prijs: SKYMART[id].price, valuta: SKYMART[id].currency });
  if (hyp?.obtainment) {
    const tekst = maakObtainmentNederlands(hyp.obtainment, naamVan);
    if (tekst) bronnen.push({ t: "tekst", tekst });
  }
  return bronnen;
}

// ---------------------------------------------------------------------------------------------
// Stap 5: sets samenvoegen

const STUK_VOLGORDE = { HELMET: 0, CHESTPLATE: 1, LEGGINGS: 2, BOOTS: 3 };
const setVanStuk = new Map(); // item-id → set-sleutel
for (const [set, stukken] of Object.entries(MUSEUM.sets_to_items)) {
  for (const id of stukken) if (STUK_VOLGORDE[HYP.get(id)?.category] !== undefined) setVanStuk.set(id, set);
}
const setVanEquipment = new Map(); // equipment dat bij een museum-set hoort
for (const [set, stukken] of Object.entries(MUSEUM.sets_to_items)) {
  for (const id of stukken) if (HYP.get(id) && SLOT_VAN_CATEGORIE[HYP.get(id).category] === "equipment") setVanEquipment.set(id, set);
}

/** Set-sleutel voor armor buiten de museum-sets: de ID zonder het stukwoord. */
function afgeleideSet(id) {
  return id
    .replace(/_(HELMET|CHESTPLATE|LEGGINGS|BOOTS|HAT|HOOD|MASK|CAP|CROWN|TUNIC|ROBES|SHOES|SLIPPERS|PANTS|TROUSERS|SANDALS)(?=_|$)/, "")
    .replace(/^(HELMET|CHESTPLATE|LEGGINGS|BOOTS)_OF_THE_/, "ARMOR_OF_THE_");
}

function wikiTitelVan(neu) {
  const url = neu?.info?.find((u) => u.includes("/w/"));
  if (!url) return null;
  return decodeURIComponent(url.split("/w/")[1]).replace(/_/g, " ").split("#")[0];
}

// ---------------------------------------------------------------------------------------------
// Stap 6: entries opbouwen (item, armor-set of pet)

const entries = new Map(); // entry-id → entry
const entryVanItem = new Map(); // item-id → entry-id (stukken wijzen naar hun set)

function museumFase(id) {
  return HYP.get(id)?.museum_data?.game_stage || MUSEUM.itemToStage[id] || null;
}

function museumCategorie(id) {
  return HYP.get(id)?.museum_data?.category || null;
}

// Armor-stukken groeperen
const sets = new Map();
const setNamen = new Map(); // set-id → { delen, wikiTitel }, voor de naamgeving hieronder
const losseKandidaten = [];
for (const k of kandidaten) {
  if (k.slot !== "armor") {
    losseKandidaten.push(k);
    continue;
  }
  const sleutel = setVanStuk.get(k.id) || afgeleideSet(k.id);
  if (!sets.has(sleutel)) sets.set(sleutel, []);
  sets.get(sleutel).push(k);
}

/** @returns {any} */
function basisEntry(k, overschrijf = {}) {
  const { abilities, bonussen } = bonussenVan(k.neu?.lore);
  return {
    id: k.id,
    naam: naamVan(k.id),
    rarity: k.hyp?.tier || rarityUitLore(k.neu) || "COMMON",
    categorie: k.categorie,
    soort: SOORT_NAAM[k.categorie] || titel(k.categorie),
    slot: k.slot,
    eisen: eisenVan(k),
    stats: statsVan(k),
    abilities,
    bonussen,
    bronnen: bronnenVan(k.id, k.neu, k.hyp),
    fase: museumFase(k.id),
    museumCategorie: museumCategorie(k.id),
    dungeon: Boolean(k.hyp?.dungeon_item),
    wikiTitel: wikiTitelVan(k.neu),
    stukken: null,
    ...overschrijf,
  };
}

function rarityUitLore(neu) {
  const laatste = kaal(neu?.lore?.at(-1) || "");
  const r = RARITIES.find((x) => laatste.startsWith(x.replace("_", " ")));
  return r || null;
}

for (const k of losseKandidaten) {
  const e = basisEntry(k);
  if (setVanEquipment.has(k.id)) e.setSleutel = setVanEquipment.get(k.id);
  entries.set(e.id, e);
  entryVanItem.set(k.id, e.id);
}

for (const [sleutel, stukken] of sets) {
  stukken.sort((a, b) => (STUK_VOLGORDE[a.categorie] ?? 9) - (STUK_VOLGORDE[b.categorie] ?? 9));
  if (stukken.length === 1) {
    // Los stuk (bijv. een helm zonder set): blijft een gewoon item
    const e = basisEntry(stukken[0]);
    entries.set(e.id, e);
    entryVanItem.set(stukken[0].id, e.id);
    continue;
  }
  const delen = stukken.map((k) => basisEntry(k));
  const stats = {};
  for (const d of delen) for (const [s, v] of Object.entries(d.stats)) stats[s] = (stats[s] || 0) + v;
  const eersteMetBonus = delen.find((d) => d.bonussen.length) || delen[0];
  const wikiTitel = delen.map((d) => d.wikiTitel).find((t) => t && !delen.some((d) => d.naam === t)) || delen[0].wikiTitel;
  const id = `SET:${sleutel}`;
  setNamen.set(id, { delen, wikiTitel, stukken });
  const fase = delen.map((d) => d.fase).find(Boolean) || MUSEUM.itemToStage[sleutel] || null;
  const bronnen = [];
  const gezien = new Set();
  for (const d of delen) {
    for (const b of d.bronnen) {
      // Recepten per stuk verschillen alleen in aantallen; bij een set tonen we de ingrediënten één keer
      const kopie = b.t === "recept" || b.t === "forge" ? { ...b, in: b.in.map(([i]) => [i, null]) } : b;
      const s = JSON.stringify(kopie);
      if (gezien.has(s)) continue;
      gezien.add(s);
      bronnen.push(kopie);
    }
  }
  const e = {
    ...delen[0],
    id,
    naam: wikiTitel || "",
    rarity: delen.reduce((r, d) => (rarityIndex(d.rarity) > rarityIndex(r) ? d.rarity : r), delen[0].rarity),
    categorie: "ARMOR_SET",
    soort: "Armor Set",
    eisen: ontdubbelEisen(delen.flatMap((d) => d.eisen)),
    stats,
    abilities: delen.flatMap((d) => d.abilities).slice(0, 2),
    bonussen: eersteMetBonus.bonussen,
    bronnen,
    fase,
    museumCategorie: delen.map((d) => d.museumCategorie).find(Boolean) || null,
    dungeon: delen.some((d) => d.dungeon),
    wikiTitel,
    stukken: delen.map((d) => ({ id: d.id, naam: d.naam, soort: d.soort, rarity: d.rarity })),
    setSleutel: sleutel,
  };
  entries.set(id, e);
  for (const k of stukken) entryVanItem.set(k.id, id);
}

// Pets: één entry per pet, met de hoogste rarity die bestaat
const PET_RARITY = ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY", "MYTHIC"];
const petGroepen = new Map();
for (const id of Object.keys(NEU)) {
  if (!isPet(id)) continue;
  const [basis, r] = id.split(";");
  if (!petGroepen.has(basis)) petGroepen.set(basis, []);
  petGroepen.get(basis).push(Number(r));
}
// Pets gebruiken soms andere stat-sleutels dan items
const PET_STAT = {
  SPEED: "WALK_SPEED",
  CRIT_CHANCE: "CRITICAL_CHANCE",
  CRIT_DAMAGE: "CRITICAL_DAMAGE",
  BONUS_ATTACK_SPEED: "ATTACK_SPEED",
  ABILITY_DAMAGE: "ABILITY_DAMAGE_PERCENT",
  TROPHY_CHANCE: "TROPHY_FISH_CHANCE",
};
const PET_SPOOR = { MINING: "mining", FARMING: "farming", FISHING: "fishing", FORAGING: "foraging", COMBAT: "combat", HUNTING: "hunting", GABAGOOL: "combat" };
for (const [basis, alleRarities] of petGroepen) {
  // Type uit pets.json, anders uit de eerste lore-regel ("Combat Pet", "Gabagool Pet, feed to gain XP")
  const eersteRegel = kaal(NEU[`${basis};${alleRarities[0]}`]?.lore?.[0] || "");
  const type = PETS.pet_types[basis] || eersteRegel.match(/^(\w+) Pet\b/)?.[1]?.toUpperCase();
  const rarities = alleRarities.filter((r) => r <= 5);
  if (/rift|fractured/i.test(`${basis} ${eersteRegel}`) || !rarities.length) {
    sluitUit("Rift-pet", naamVan(`${basis};${alleRarities[0]}`));
    continue;
  }
  const spoor = PET_SPOOR[type];
  const hoogste = Math.max(...rarities);
  const id = `${basis};${hoogste}`;
  const naam = naamVan(id);
  if (!spoor) {
    sluitUit(`pet buiten de sporen (${type ? titel(type) : "geen type"})`, naam);
    continue;
  }
  const neu = NEU[id];
  const rarity = PET_RARITY[hoogste];
  const nums = PETNUMS[basis]?.[rarity]?.["100"];
  const stats = {};
  for (const [s, v] of Object.entries(nums?.statNums || {})) stats[PET_STAT[s] || s] = Math.round(v * 10) / 10;
  // Abilities: goudkleurige kopjes in de lore; {0}, {1}… zijn waarden op level 100
  const abilities = [];
  const lore = neu.lore || [];
  for (let i = 0; i < lore.length; i++) {
    // Een perk-kop is goudkleurig en staat na een lege regel; gouden tekst midden in een zin telt niet
    if (!/^§6[^§]/.test(lore[i]) || kaal(lore[i - 1] ?? "") !== "") continue;
    const delen = [];
    for (let j = i + 1; j < lore.length && kaal(lore[j]) !== ""; j++) delen.push(kaal(lore[j]));
    let tekst = delen.join(" ");
    tekst = tekst.replace(/\{(\d+)\}/g, (_, n) => {
      const w = nums?.otherNums?.[Number(n)];
      return w === undefined ? "?" : String(Math.round(w * 100) / 100);
    });
    tekst = tekst.replace(/\{([A-Z_]+)\}/g, (_, s) => (nums?.statNums?.[s] !== undefined ? String(nums.statNums[s]) : "?"));
    abilities.push({ naam: kaal(lore[i]), tekst: kort(tekst) });
  }
  // Bronnen over alle rarities heen
  const bronnen = [];
  const gezien = new Set();
  for (const r of rarities.sort()) {
    const pid = `${basis};${r}`;
    for (const b of bronnenVan(pid, NEU[pid], null)) {
      const s = JSON.stringify(b);
      if (gezien.has(s)) continue;
      gezien.add(s);
      bronnen.push({ ...b, rarity: PET_RARITY[r] });
    }
  }
  const katStappen = rarities.filter((r) => (NEU[`${basis};${r}`]?.recipes || []).some((x) => x.type === "katgrade")).length;
  if (katStappen) bronnen.push({ t: "kat", stappen: katStappen });
  entries.set(id, {
    id,
    naam: `${naam} Pet`,
    rarity,
    categorie: "PET",
    soort: `${titel(type)} Pet`,
    slot: "pet",
    eisen: [],
    stats,
    abilities: abilities.slice(0, 4),
    bonussen: [],
    bronnen: bronnen.filter((b) => b.t !== "kat" || true),
    fase: MUSEUM.itemToStage[basis] || null,
    museumCategorie: null,
    dungeon: false,
    wikiTitel: wikiTitelVan(neu),
    stukken: null,
    rarities: rarities.sort().map((r) => PET_RARITY[r]),
    petSpoor: spoor,
  });
  for (const r of rarities) entryVanItem.set(`${basis};${r}`, id);
}

// ---------------------------------------------------------------------------------------------
// Stap 7: wiki erbij (bronnen en upgradepaden waar NEU/Hypixel niets zeggen)

const wikiTitels = [
  ...[...entries.values()].map((e) => e.wikiTitel),
  ...[...setNamen.values()].flatMap((s) => s.delen.map((d) => d.wikiTitel)),
].filter(Boolean);
const OVERZICHTEN = {
  wapen: ["Swords", "Bows", "Wands", "Longswords"],
  gereedschap: ["Pickaxes", "Drills", "Axes", "Hoes", "Farming Tools", "Fishing Rods", "Shovels"],
  armor: ["Armor"],
  equipment: ["Equipment", "Necklaces", "Cloaks", "Belts", "Gloves", "Bracelets"],
  accessoire: ["Accessories"],
  pet: ["Pets"],
};
const wiki = await zorgVoorWiki([...wikiTitels, ...Object.values(OVERZICHTEN).flat()], VERVERS);

// Setnamen: het stukwoord vervangen door "Armor" ("Perfect Helmet - Tier XIII" → "Perfect Armor - Tier XIII",
// "Helmet of Growth" → "Armor of Growth"). Lukt dat niet eenduidig, dan de wikititel als die uniek is.
const STUKWOORD = /\b(Helmet|Chestplate|Leggings|Boots|Hat|Hood|Mask|Cap|Crown|Tunic|Robes?|Shoes|Slippers|Pants|Trousers|Sandals|Galoshes|Helm|Tiara|Headdress|Head|Vest|Coat|Jacket|Shirt|Sweater|Greaves|Chestguard|Leggings)\b/;
const wikiTelling = new Map();
for (const { wikiTitel } of setNamen.values()) if (wikiTitel) telOp(wikiTelling, wikiTitel);
for (const [id, { delen, wikiTitel, stukken }] of setNamen) {
  const vervangen = delen.map((d) => (STUKWOORD.test(d.naam) ? d.naam.replace(STUKWOORD, "Armor") : null));
  const eenduidig = vervangen.every((v) => v && v === vervangen[0])
    ? vervangen[0].replace(/\bArmor Armor\b/, "Armor").replace(/^Armor of (.+) Armor$/, "Armor of $1")
    : null;
  const wikiUniek = wikiTitel && wikiTelling.get(wikiTitel) === 1 && !STUKWOORD.test(wikiTitel.replace(/ Armor$/, "")) ? wikiTitel : null;
  // Stukpagina's op de wiki redirecten naar de setpagina ("Fig Cap" → "Fig Armor")
  const doelen = delen.map((d) => wiki.paginas[d.wikiTitel]?.doel || null);
  const wikiDoel = doelen.every((d) => d && d === doelen[0]) && !delen.some((d) => d.naam === doelen[0]) ? doelen[0] : null;
  if (eenduidig || wikiUniek || wikiDoel) {
    entries.get(id).naam = eenduidig || wikiDoel || wikiUniek;
    entries.get(id).wikiTitel = wikiDoel || entries.get(id).wikiTitel;
    continue;
  }
  // Geen gemeenschappelijke naam (bijv. een losse verzameling quest-kleding): als losse stukken tonen
  entries.delete(id);
  for (const k of stukken) {
    const e = basisEntry(k);
    entries.set(e.id, e);
    entryVanItem.set(k.id, e.id);
  }
}
// Dubbele namen onderscheiden (bijv. een General's-variant met dezelfde naam)
const naamTelling = new Map();
for (const e of entries.values()) telOp(naamTelling, e.naam);
for (const e of entries.values()) {
  if (naamTelling.get(e.naam) < 2) continue;
  const basisId = e.id.replace(/^SET:/, "");
  if (basisId.startsWith("GENERALS_")) e.naam = `${e.naam} (General's)`;
  else if (/_NEW$/.test(basisId)) e.naam = `${e.naam} (nieuw)`;
  else if (entries.has(`SET:${basisId}_NEW`)) e.naam = `${e.naam} (oud)`;
}


// Opgehaalde pagina's ook vindbaar op hun redirect-doel
const wikiOpDoel = new Map();
for (const p of Object.values(wiki.paginas)) if (p.tekst && !wikiOpDoel.has(p.doel)) wikiOpDoel.set(p.doel, p.tekst);

function wikiTekst(titel) {
  if (!titel) return null;
  return wiki.paginas[titel]?.tekst || wikiOpDoel.get(titel) || null;
}

function infoboxVeld(tekst, veld) {
  const m = tekst.match(new RegExp(`\\|\\s*${veld}\\s*=\\s*([^\\n|]*)`));
  return m ? m[1].replace(/\[\[|\]\]/g, "").trim() : null;
}

/** Kopjes onder "== Obtaining ==" */
function wikiBronKopjes(tekst) {
  const start = tekst.search(/^==\s*Obtaining\s*==\s*$/m);
  if (start < 0) return [];
  const rest = tekst.slice(start).split("\n").slice(1);
  const kopjes = [];
  for (const r of rest) {
    if (/^==[^=]/.test(r)) break;
    const m = r.match(/^===\s*(.+?)\s*===\s*$/);
    if (m) kopjes.push(m[1].replace(/\[\[|\]\]|'''/g, ""));
  }
  return kopjes;
}

/** Geen subkopjes onder Obtaining: de eerste alinea op trefwoorden lezen. */
function wikiBronUitTekst(tekst) {
  const start = tekst.search(/^==\s*Obtaining\s*==\s*$/m);
  if (start < 0) return [];
  const alinea = tekst.slice(start).split("\n").slice(1).join("\n").split(/\n==/)[0].slice(0, 800);
  const kop = [];
  if (/Kuudra/i.test(alinea)) kop.push("Kuudra");
  if (/Catacombs|Dungeon|Floor [IVX]+|reward chest/i.test(alinea) && !/Kuudra/i.test(alinea)) kop.push("Dungeon Reward Chests");
  if (/\bdrop(ped|s)?\b/i.test(alinea)) kop.push("Drops");
  if (/purchas|bought|sold by|\bbuy\b/i.test(alinea)) kop.push("Shop Purchase");
  if (/craft/i.test(alinea)) kop.push("Crafting");
  if (/\bfish(ed|ing)\b/i.test(alinea)) kop.push("Fishing");
  if (/quest|reward(ed)? (for|by|from)|given by/i.test(alinea)) kop.push("Quest");
  return kop;
}

const naamNaarEntry = new Map();
for (const e of entries.values()) {
  naamNaarEntry.set(e.naam.toLowerCase(), e.id);
  for (const s of e.stukken || []) naamNaarEntry.set(s.naam.toLowerCase(), e.id);
}
for (const [itemId, entryId] of entryVanItem) naamNaarEntry.set(naamVan(itemId).toLowerCase(), entryId);

const wikiVan = new Map(); // entry-id → [upgrade-van-namen]
for (const e of entries.values()) {
  const tekst = wikiTekst(e.wikiTitel);
  if (!tekst) continue;
  const kopjes = wikiBronKopjes(tekst);
  const typen = new Set(e.bronnen.map((b) => b.t));
  if (typen.has("tekst")) {
    typen.add("quest");
    if (e.bronnen.some((b) => b.t === "tekst" && b.tekst.startsWith("Te koop"))) typen.add("npc");
  }
  const extra = [];
  for (const kop of kopjes.length ? kopjes : wikiBronUitTekst(tekst)) {
    const b = wikiKopNaarBron(kop);
    if (b && !typen.has(b.dekt)) extra.push(b.label);
  }
  if (extra.length) e.bronnen.push({ t: "wiki", kopjes: [...new Set(extra)] });
  const van = infoboxVeld(tekst, "upgrades_from");
  if (van) wikiVan.set(e.id, van.split(/,|<br\s*\/?>/).map((s) => s.trim()).filter(Boolean));
}

// ---------------------------------------------------------------------------------------------
// Stap 8: upgradepaden

const van = new Map(); // entry-id → Set(entry-ids waar het een upgrade van is)
const bronVanRelatie = new Map();
function relatie(nieuwItem, oudItem, bron) {
  const a = entryVanItem.get(nieuwItem) || (entries.has(nieuwItem) ? nieuwItem : null);
  const b = entryVanItem.get(oudItem) || (entries.has(oudItem) ? oudItem : null);
  if (!a || !b || a === b) return;
  if (!van.has(a)) van.set(a, new Set());
  van.get(a).add(b);
  telOp(bronVanRelatie, bron);
}

// museum.children is de donatie-hiërarchie van het museum, geen upgradepad (Hyperion staat er als
// "kind" van Valkyrie, terwijl beide los uit Necron's Blade komen). Wat er wél een upgrade is, komt
// via recepten of de wiki al binnen; alleen de laatste Perfect-tier staat nergens anders.
relatie("SET:PERFECT_TIER_13", "SET:PERFECT_TIER_12", "museum");
// Talisman-upgrades: lijst loopt op
for (const [laag, hoger] of Object.entries(MISC.talisman_upgrades)) if (hoger[0]) relatie(hoger[0], laag, "talisman");
// Recepten waarin een ander gear-item zit van dezelfde soort
for (const [itemId, entryId] of entryVanItem) {
  const e = entries.get(entryId);
  for (const r of receptenVan(NEU[itemId])) {
    for (const [inId] of r.in) {
      const ander = entries.get(entryVanItem.get(inId));
      if (!ander || ander.id === entryId) continue;
      const zelfdeSoort = ander.slot === e.slot || (["wapen", "gereedschap"].includes(ander.slot) && ["wapen", "gereedschap"].includes(e.slot));
      if (zelfdeSoort) relatie(itemId, inId, "recept");
    }
  }
}
// Prestige (Kuudra-armor): Terror → Hot Terror → …
for (const [id, hyp] of HYP) if (hyp.prestige?.item_id) relatie(hyp.prestige.item_id, id, "prestige");
// Wiki upgrades_from
for (const [entryId, namen] of wikiVan) {
  for (const n of namen) {
    const doel = naamNaarEntry.get(n.toLowerCase()) || naamNaarEntry.get(n.replace(/ Armor$/, "").toLowerCase());
    if (doel) relatie(entryId, doel, "wiki");
  }
}

// Cycli voorkomen (A van B en B van A): de relatie met de lagere eisen wint
for (const [a, set] of van) {
  for (const b of [...set]) {
    if (van.get(b)?.has(a)) {
      const sa = entryScore(entries.get(a));
      const sb = entryScore(entries.get(b));
      if (sa >= sb) van.get(b).delete(a);
      else set.delete(b);
    }
  }
}

const naar = new Map();
for (const [a, set] of van) {
  for (const b of set) {
    if (!naar.has(b)) naar.set(b, new Set());
    naar.get(b).add(a);
  }
}

// Prestige-bron toevoegen aan Kuudra-sets
for (const e of entries.values()) {
  const ouders = [...(van.get(e.id) || [])];
  if (!ouders.length) continue;
  if (!e.bronnen.some((b) => ["recept", "forge"].includes(b.t)) && e.stukken?.some((s) => /^(Hot|Burning|Fiery|Infernal) /.test(s.naam))) {
    e.bronnen.unshift({ t: "prestige", van: entries.get(ouders[0]).naam });
  }
}

// ---------------------------------------------------------------------------------------------
// Stap 9: spoor, score en fase

function entryScore(e) {
  // Dungeon-only eisen tellen alleen mee voor dungeon-gear
  const telt = e.eisen.filter((x) => x.soort !== "dungeon" || e.spoor === "dungeons" || !e.spoor);
  return Math.round(Math.max(0, ...telt.map(scoreVanEis)));
}

/** @type {[string, RegExp][]} */
const STATS_SPOOR = [
  ["mining", /^(MINING_|BREAKING_POWER|GEMSTONE_FORTUNE|ORE_FORTUNE|BLOCK_FORTUNE|PRISTINE|DWARVEN_METAL|HEAT_RES|COLD_RES)/],
  ["farming", /(FARMING_FORTUNE|_FORTUNE$|BONUS_PEST)/],
  ["fishing", /^(SEA_CREATURE|FISHING_SPEED|TREASURE_CHANCE|TROPHY_FISH|DOUBLE_HOOK)/],
  ["foraging", /^(FORAGING_FORTUNE|SWEEP)/],
];

function spoorVan(e) {
  if (e.slot === "pet") return e.petSpoor;
  if (e.slot === "accessoire") return "accessoires";
  const c = e.categorie;
  if (["PICKAXE", "DRILL", "DRILL_PART", "GAUNTLET", "CHISEL"].includes(c)) return "mining";
  if (["FARMING_TOOL", "WATERING_CAN", "VACUUM", "GARDEN_CHIP"].includes(c)) return "farming";
  if (["FISHING_ROD", "FISHING_ROD_PART"].includes(c)) return "fishing";
  if (["LASSO", "TRAP", "FISHING_NET"].includes(c)) return "hunting";
  if (c === "AXE") return /Huntaxe/.test(e.naam) ? "hunting" : "foraging";
  const t = new Set(e.eisen.filter((x) => x.soort === "gebruik").map((x) => x.t));
  const alle = new Set(e.eisen.filter((x) => x.soort !== "dungeon").map((x) => x.t));
  if (t.has("cata") || t.has("floor") || (e.dungeon && !t.has("slayer") && !t.has("skill"))) return "dungeons";
  if (t.has("slayer") || (alle.has("slayer") && !t.size)) return "slayers";
  if (t.has("kuudra")) return "combat";
  if (t.has("hotm")) return "mining";
  if (t.has("garden")) return "farming";
  const skill = e.eisen.find((x) => x.t === "skill" && x.soort === "gebruik");
  if (skill && ["combat", "mining", "farming", "foraging", "fishing", "hunting"].includes(skill.k)) {
    // Een fishing-eis op een wapen of armor betekent bijna altijd fishing-gear
    return skill.k;
  }
  const m = e.museumCategorie;
  if (m === "DUNGEONEERING") return "dungeons";
  if (m && ["MINING", "FARMING", "FORAGING", "FISHING", "HUNTING"].includes(m)) return m.toLowerCase();
  for (const [spoor, patroon] of STATS_SPOOR) if (Object.keys(e.stats).some((s) => patroon.test(s))) return spoor;
  if (alle.has("hotm")) return "mining";
  if (alle.has("slayer")) return "slayers";
  return "combat";
}

/** Extra sporen waar een item ook bij hoort (bijv. een mining-accessoire). */
function tagsVan(e, spoor) {
  const tags = new Set();
  for (const x of e.eisen) {
    if (x.t === "skill" && ["combat", "mining", "farming", "foraging", "fishing", "hunting"].includes(x.k)) tags.add(x.k);
    if (x.t === "hotm") tags.add("mining");
    if (x.t === "garden") tags.add("farming");
    if (x.t === "slayer") tags.add("slayers");
    if (x.t === "cata" || x.t === "floor") tags.add("dungeons");
  }
  const m = e.museumCategorie;
  if (m === "DUNGEONEERING") tags.add("dungeons");
  else if (m && m !== "SPECIAL") tags.add(m.toLowerCase());
  for (const [s, patroon] of STATS_SPOOR) if (Object.keys(e.stats).some((k) => patroon.test(k))) tags.add(s);
  tags.delete(spoor);
  tags.delete("special");
  return [...tags].filter((t) => SPOREN.some((s) => s.id === t));
}

// Een item dat in de handmatige progressie van een spoor staat, hoort bij dat spoor
const PROGRESSIE_SPOOR = new Map();
for (const [spoor, p] of Object.entries(PROGRESSIE)) {
  for (const fase of p.fases || []) {
    for (const stap of fase.stappen) {
      for (const id of stap.items) {
        const eid = entries.has(id) ? id : entryVanItem.get(id);
        if (eid && !PROGRESSIE_SPOOR.has(eid) && !stap.gedeeld) PROGRESSIE_SPOOR.set(eid, spoor);
      }
    }
  }
}

function faseUitScore(score) {
  if (score < 8) return "STARTER";
  if (score < 20) return "AMATEUR";
  if (score < 35) return "SKILLED";
  if (score < 50) return "INTERMEDIATE";
  if (score < 65) return "EXPERT";
  if (score < 82) return "PROFESSIONAL";
  return "MASTER";
}

for (const e of entries.values()) {
  e.spoor = PROGRESSIE_SPOOR.get(e.id) || spoorVan(e);
  e.tags = tagsVan(e, e.spoor);
  e.score = entryScore(e);
  if (e.fase) e.faseBron = "museum";
  else if (e.eisen.some((x) => x.soort === "gebruik" && scoreVanEis(x) > 0)) {
    e.fase = faseUitScore(e.score);
    e.faseBron = "eis";
  }
}
// Zonder museum-fase of eis: fase via het upgradepad (minstens die van de voorganger)
for (let ronde = 0; ronde < 6; ronde++) {
  for (const e of entries.values()) {
    if (e.faseBron === "museum" || e.faseBron === "eis") continue;
    const ouders = [...(van.get(e.id) || [])].map((id) => entries.get(id)).filter((o) => o.fase);
    const kinderen = [...(naar.get(e.id) || [])].map((id) => entries.get(id)).filter((o) => o.fase && o.faseBron !== "pad");
    if (ouders.length) {
      e.fase = FASES[Math.max(...ouders.map((o) => FASES.indexOf(o.fase)))];
      e.faseBron = "pad";
    } else if (kinderen.length) {
      e.fase = FASES[Math.min(...kinderen.map((o) => FASES.indexOf(o.fase)))];
      e.faseBron = "pad";
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Stap 10: handmatige progressie (fases, volgorde, aanraders) toepassen en controleren

const fouten = [];
const naarEntry = (id) => (entries.has(id) ? id : entryVanItem.get(id));
const sporen = SPOREN.map((s) => {
  const p = PROGRESSIE[s.id] || { fases: [] };
  const fases = (p.fases || []).map((fase) => ({
    ...fase,
    stappen: fase.stappen.map((stap) => {
      const items = [];
      for (const id of stap.items) {
        const eid = naarEntry(id);
        if (!eid) {
          fouten.push(`${s.id}/${fase.id}: onbekend item ${id}`);
          continue;
        }
        if (items.includes(eid)) continue;
        items.push(eid);
        const e = entries.get(eid);
        if (!stap.optioneel) e.aanrader = true;
        (e.inProgressie ||= new Set()).add(s.id);
      }
      return { ...stap, items };
    }),
  }));
  // Pets: overzicht per spoor met een korte rol
  const pets = [];
  for (const [id, rol] of PET_OVERZICHT[s.id] || []) {
    const eid = naarEntry(id);
    if (!eid) fouten.push(`${s.id}/pets: onbekende pet ${id}`);
    else {
      pets.push({ id: eid, rol });
      entries.get(eid).aanrader = true;
    }
  }
  return { ...s, intro: p.intro || "", onafhankelijk: Boolean(p.onafhankelijk), fases, pets };
});
for (const [id, notitie] of Object.entries(NOTITIES)) {
  const eid = naarEntry(id);
  if (!eid) fouten.push(`notitie: onbekend item ${id}`);
  else entries.get(eid).notitie = notitie;
}

// Controle: eisen binnen een stap moeten oplopen (anders klopt de volgorde niet)
for (const s of sporen) {
  let vorigeFaseMax = 0;
  for (const fase of s.fases) {
    let max = 0;
    for (const stap of fase.stappen) {
      let vorige = -1;
      let vorigId = null;
      for (const id of stap.items) {
        const sc = entries.get(id).score;
        const bevestigd = vorigId && van.get(id)?.has(vorigId); // upgrade staat in de data: volgorde klopt
        vorigId = id;
        if (stap.los || stap.of || sc === 0 || bevestigd) continue;
        if (sc + 5 < vorige) fouten.push(`${s.id}/${fase.id}: ${entries.get(id).naam} (score ${sc}) staat na een item met hogere eisen (${vorige})`);
        vorige = Math.max(vorige, sc);
        if (!stap.optioneel) max = Math.max(max, sc);
      }
    }
    vorigeFaseMax = Math.max(vorigeFaseMax, max);
  }
}

// ---------------------------------------------------------------------------------------------
// Stap 11: uitleg schrijven en uitvoer opslaan
//
// gids.json: lichte index (alles wat nodig is voor tijdlijn, zoeken en filteren)
// details/<spoor>.json: stats, bronnen, abilities en uitleg; de pagina laadt die per spoor

const lijst = [...entries.values()];
for (const e of lijst) {
  e.van = [...(van.get(e.id) || [])];
  e.naar = [...(naar.get(e.id) || [])];
  e.uitleg = maakUitleg(e, { naamVan, entries });
  e.kern = kernStats(e);
}

function kernStats(e) {
  const kern = KERNSTATS[e.spoor] || KERNSTATS.combat;
  return Object.entries(e.stats || {})
    .filter(([s, v]) => v > 0 && kern.includes(s))
    .sort((a, b) => kern.indexOf(a[0]) - kern.indexOf(b[0]))
    .slice(0, 2)
    .map(([s, v]) => statTekst(s, v));
}

const gesorteerd = lijst.sort(
  (a, b) => a.score - b.score || rarityIndex(a.rarity) - rarityIndex(b.rarity) || a.naam.localeCompare(b.naam),
);

const index = gesorteerd.map((e) => {
  const r = { id: e.id, naam: e.naam, rarity: e.rarity, soort: e.soort, slot: e.slot, spoor: e.spoor, score: e.score };
  if (e.fase) r.fase = e.fase;
  if (e.tags.length) r.tags = e.tags;
  if (e.eisen.length) r.eisen = e.eisen;
  if (e.van.length) r.van = e.van;
  if (e.naar.length) r.naar = e.naar;
  if (e.kern.length) r.kern = e.kern;
  if (e.aanrader) r.aanrader = true;
  if (e.stukken) r.stukken = e.stukken.length;
  return r;
});

const details = {};
for (const e of gesorteerd) {
  const d = { uitleg: e.uitleg };
  if (Object.keys(e.stats).length) d.stats = e.stats;
  if (e.abilities.length) d.abilities = e.abilities;
  if (e.bonussen.length) d.bonussen = e.bonussen;
  // Ingrediënten als displaynaam (coins houden hun sleutel, die worden apart opgemaakt)
  if (e.bronnen.length) d.bronnen = e.bronnen.map((b) => (b.in ? { ...b, in: b.in.map(([id, n]) => [id === "SKYBLOCK_COIN" ? id : naamVan(id), n]) } : b));
  if (e.stukken) d.stukken = e.stukken;
  if (e.rarities) d.rarities = e.rarities;
  if (e.notitie) d.notitie = e.notitie;
  if (e.wikiTitel) d.wiki = e.wikiTitel;
  if (e.faseBron && e.faseBron !== "museum") d.faseBron = e.faseBron;
  (details[e.spoor] ||= {})[e.id] = d;
}

const uit = {
  meta: {
    gebouwd: new Date().toISOString(),
    bronnen: {
      neu: { commit: neuInfo.commit, datum: neuInfo.datum, url: "https://github.com/NotEnoughUpdates/NotEnoughUpdates-REPO" },
      hypixel: { datum: new Date(hypixel.items.lastUpdated).toISOString(), url: "https://api.hypixel.net/v2/resources/skyblock/items" },
      wiki: { datum: wiki.opgehaald, url: WIKI_BASIS },
    },
  },
  sporen: sporen.map((s) => ({ id: s.id, naam: s.naam, intro: s.intro, ...(s.onafhankelijk ? { onafhankelijk: true } : {}), fases: s.fases, pets: s.pets })),
  slots: SLOTS,
  fases: FASES,
  items: index,
};

mkdirSync(path.join(path.dirname(UITVOER), "details"), { recursive: true });
writeFileSync(UITVOER, JSON.stringify(uit));
for (const [spoor, d] of Object.entries(details)) {
  writeFileSync(path.join(path.dirname(UITVOER), "details", `${spoor}.json`), JSON.stringify(d));
}

// XP-tabellen voor /api/skyblock/speler: profiel-XP omrekenen naar levels
const skillsBron = (await zorgVoorHypixelSkills(VERVERS)).skills;
const LEVELING = leesNeuConstant("leveling");
const niveaus = {
  skills: Object.fromEntries(
    ["combat", "mining", "farming", "foraging", "fishing", "hunting"].map((s) => {
      const b = skillsBron[s.toUpperCase()];
      return [s, { max: b.maxLevel, totaal: b.levels.map((l) => l.totalExpRequired) }];
    }),
  ),
  catacombs: LEVELING.catacombs.slice(0, 50), // per level; de gids gaat tot Catacombs 50
  hotm: LEVELING.HOTM, // per tier, tier 1 = 0
  garden: leesNeuConstant("garden").garden_exp, // per level, level 1 = 0
  slayer: LEVELING.slayer_xp, // cumulatief per boss
};
writeFileSync(path.join(path.dirname(UITVOER), "niveaus.json"), JSON.stringify(niveaus));

// Fairy Souls (eigen bestand; rapport volgt hieronder)
const fairyRapport = [];
await bouwFairySouls({
  ververs: VERVERS,
  neu: leesNeuConstant("fairy_souls"),
  uitvoerMap: path.dirname(UITVOER),
  rapport: (r) => fairyRapport.push(r),
});

// ---------------------------------------------------------------------------------------------
// Rapport

const regel = (t = "") => console.log(t);
const kop = (t) => regel(`\n\x1b[1m${t}\x1b[0m`);
kop("SkyBlock gear-gids: rapport");
regel(`NEU-REPO ${neuInfo.commit.slice(0, 7)} (${neuInfo.datum}) · Hypixel items ${uit.meta.bronnen.hypixel.datum} · wiki ${wiki.opgehaald}`);
regel(`${lijst.length} entries (${kandidaten.length} items, armor samengevoegd tot sets) → ${path.relative(process.cwd(), UITVOER)}`);
regel(`Index ${(JSON.stringify(uit).length / 1024).toFixed(0)} kB · details ${Object.entries(details).map(([s, d]) => `${s} ${(JSON.stringify(d).length / 1024).toFixed(0)} kB`).join(", ")}`);

kop("Per categorie");
const perSoort = new Map();
for (const e of lijst) telOp(perSoort, e.soort);
regel([...perSoort].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} ${n}`).join(" · "));

kop("Per spoor");
for (const s of SPOREN) {
  const inSpoor = lijst.filter((e) => e.spoor === s.id);
  const perSlot = new Map();
  for (const e of inSpoor) telOp(perSlot, e.slot);
  regel(`${s.naam.padEnd(12)} ${String(inSpoor.length).padStart(4)}  ${[...perSlot].map(([k, n]) => `${k} ${n}`).join(", ")}`);
}

kop("Upgrade-relaties per bron");
regel([...bronVanRelatie].map(([b, n]) => `${b} ${n}`).join(" · "));

const zonderEis = lijst.filter((e) => !e.eisen.length && e.slot !== "pet");
kop(`Zonder eis (${zonderEis.length}; normaal voor starter-gear, accessoires en NPC-items)`);
regel(zonderEis.map((e) => e.naam).join(", "));

const zonderBron = lijst.filter((e) => !e.bronnen.length);
kop(`Zonder bron (${zonderBron.length})`);
regel(zonderBron.map((e) => e.naam).join(", ") || "geen");

const zonderFase = lijst.filter((e) => !e.fase);
kop(`Zonder fase (${zonderFase.length}; komen in de gids onder "zonder vaste plek")`);
regel(zonderFase.map((e) => e.naam).join(", ") || "geen");

kop("Niet opgenomen");
for (const [reden, namen] of uitgesloten) regel(`- ${reden}: ${namen.length}${namen.length <= 12 ? ` (${namen.join(", ")})` : ""}`);

// Vergelijking met de overzichtspagina's van de wiki
kop("Vergelijking met de wiki-overzichten");
const bekendeNamen = new Set([...naamNaarEntry.keys()]);
const neuNamen = new Map();
for (const id of Object.keys(NEU)) neuNamen.set(naamVan(id).toLowerCase(), id);
for (const [slot, paginas] of Object.entries(OVERZICHTEN)) {
  const missend = new Set();
  for (const p of paginas) {
    const tekst = wikiTekst(p);
    if (!tekst) continue;
    const links = [...tekst.matchAll(/\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]|\{\{(?:Item|Icon)\|([^}|]+)/g)].map((m) => (m[1] || m[2]).trim());
    for (const l of links) {
      const n = l.toLowerCase().replace(/ pet$/, "");
      const naamMetPet = `${n} pet`;
      if (bekendeNamen.has(l.toLowerCase()) || bekendeNamen.has(naamMetPet) || bekendeNamen.has(n)) continue;
      if (!neuNamen.has(n) && !neuNamen.has(l.toLowerCase())) continue; // geen item (mechaniek, NPC, eiland)
      const id = neuNamen.get(n) || neuNamen.get(l.toLowerCase());
      const cat = HYP.get(id)?.category;
      if (cat && !SLOT_VAN_CATEGORIE[cat]) continue; // bewust geen gear (materiaal, cosmetic)
      missend.add(l);
    }
  }
  regel(`${slot}: ${missend.size ? [...missend].join(", ") : "niets gemist"}`);
}

kop("Fairy Souls");
for (const r of fairyRapport) regel(r);

if (fouten.length) {
  kop(`Fouten in progressie.mjs (${fouten.length})`);
  for (const f of fouten) regel(`  ${f}`);
}

if (VERKEN) {
  for (const s of SPOREN) {
    kop(`Verkennen: ${s.naam}`);
    for (const slot of SLOTS) {
      const inSlot = lijst.filter((e) => e.spoor === s.id && e.slot === slot.id).sort((a, b) => FASES.indexOf(a.fase) - FASES.indexOf(b.fase) || a.score - b.score);
      if (!inSlot.length) continue;
      regel(`  [${slot.naam}]`);
      for (const e of inSlot) {
        const eisen = e.eisen.map((x) => `${x.t}${x.k ? `:${x.k}` : ""}${x.mm ? ":mm" : ""}=${x.v ?? x.label}${x.soort === "recept" ? "(r)" : ""}`).join(" ");
        regel(`    ${(e.fase || "-").padEnd(12)} ${String(e.score).padStart(3)} ${e.id.padEnd(34)} ${e.naam} [${e.rarity}] ${eisen} ${e.van.length ? `← ${e.van.join(",")}` : ""}`);
      }
    }
  }
}

if (fouten.length) process.exitCode = 1;
