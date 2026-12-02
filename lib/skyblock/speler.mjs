// Van een Hypixel SkyBlock-profiel naar de voortgang van de gids (skills, HotM, dungeons, slayers, Kuudra, Garden).
// Puur rekenwerk, zonder netwerk: zo is het los te testen. De XP-tabellen komen uit data/skyblock/niveaus.json.

import { SKILLS, SLAYERS, legeVoortgang, leesVoortgang } from "./regels.mjs";

/**
 * @typedef {{ skills: Record<string, { max: number, totaal: number[] }>, catacombs: number[], hotm: number[],
 *   garden: number[], slayer: Record<string, number[]> }} Niveaus
 */

/** Level bij cumulatieve drempels: [50, 175, …] → hoeveel drempels haal je. */
export function levelUitTotaal(xp, totaal, max = totaal.length) {
  let level = 0;
  for (const drempel of totaal) {
    if (xp >= drempel) level++;
    else break;
  }
  return Math.min(level, max);
}

/** Per-level stappen ([50, 75, 110, …]) omzetten naar cumulatieve drempels. */
export function cumulatief(stappen) {
  let som = 0;
  return stappen.map((s) => (som += s));
}

const KUUDRA_VOLGORDE = ["none", "hot", "burning", "fiery", "infernal"];

/**
 * Voortgang uit één profiellid (members[uuid]) plus, als die er is, de garden van het profiel.
 * Geeft ook terug welke onderdelen ontbreken (bijv. omdat de Skills API in-game uit staat).
 * @param {any} lid
 * @param {any} garden
 * @param {Niveaus} niveaus
 */
export function voortgangUitProfiel(lid, garden, niveaus) {
  const v = legeVoortgang();
  const ontbreekt = [];

  const xp = lid?.player_data?.experience;
  if (xp && Object.keys(xp).length) {
    for (const s of SKILLS) {
      const tabel = niveaus.skills[s.id];
      const waarde = xp[`SKILL_${s.id.toUpperCase()}`];
      if (tabel && typeof waarde === "number") v.skills[s.id] = levelUitTotaal(waarde, tabel.totaal, tabel.max);
    }
  } else {
    ontbreekt.push("skills");
  }

  const cata = lid?.dungeons?.dungeon_types?.catacombs;
  if (cata) {
    v.cata = levelUitTotaal(cata.experience || 0, cumulatief(niveaus.catacombs), 50);
    const hoogste = (voltooid) =>
      Math.max(0, ...Object.entries(voltooid || {}).filter(([f, n]) => /^\d+$/.test(f) && n > 0).map(([f]) => Number(f)));
    v.floor = Math.min(7, hoogste(cata.tier_completions));
    v.mm = Math.min(7, hoogste(lid.dungeons.dungeon_types.master_catacombs?.tier_completions));
  }

  const bazen = lid?.slayer?.slayer_bosses;
  if (bazen) {
    for (const s of SLAYERS) {
      const tabel = niveaus.slayer[s.id];
      if (tabel) v.slayer[s.id] = levelUitTotaal(bazen[s.id]?.xp || 0, tabel);
    }
  }

  // HotM tier 1 heb je vanaf 0 XP zodra je de Dwarven Mines hebt bezocht; zonder mining_core blijft hij 0
  const core = lid?.mining_core;
  if (core && typeof core.experience === "number") v.hotm = levelUitTotaal(core.experience, cumulatief(niveaus.hotm), 10);

  const kuudra = lid?.nether_island_player_data?.kuudra_completed_tiers;
  if (kuudra) {
    KUUDRA_VOLGORDE.forEach((tier, i) => {
      if ((kuudra[tier] || 0) > 0) v.kuudra = Math.max(v.kuudra, i + 1);
    });
  }

  if (garden && typeof garden.garden_experience === "number") {
    // De eerste stap in de tabel is 0: Garden level 1 heb je zodra je de Garden hebt
    v.garden = levelUitTotaal(garden.garden_experience, cumulatief(niveaus.garden), 15);
  } else {
    ontbreekt.push("garden");
  }

  return { voortgang: leesVoortgang(v), ontbreekt };
}

/** Het profiel dat de speler nu gebruikt, of het profiel met de gevraagde id. */
export function kiesProfiel(profielen, id) {
  if (!Array.isArray(profielen) || !profielen.length) return null;
  if (id) return profielen.find((p) => p.profile_id === id) || null;
  return profielen.find((p) => p.selected) || profielen[0];
}

/**
 * Soopy's API (api.soopy.dev, zonder sleutel) levert per profiellid skill-XP en slayer-XP.
 * Dungeons komen daar leeg terug en HotM, Garden, Kuudra en Hunting ontbreken; die blijven dus buiten beschouwing.
 * Slayer-levels rekenen we zelf uit de XP (Soopy's eigen level-veld staat op 0).
 * @returns {{ deel: { skills: Record<string, number>, slayer: Record<string, number> }, ontbreekt: string[] }}
 */
export function voortgangUitSoopy(lid, niveaus) {
  const deel = { skills: {}, slayer: {} };
  const ontbreekt = ["hunting", "hotm", "dungeons", "kuudra", "garden"];
  const levels = lid?.skills?.levels || {};
  for (const s of SKILLS) {
    const bron = Object.entries(levels).find(([k]) => k.toLowerCase() === s.id)?.[1];
    const tabel = niveaus.skills[s.id];
    if (bron && typeof bron.xp === "number" && tabel) deel.skills[s.id] = levelUitTotaal(bron.xp, tabel.totaal, tabel.max);
  }
  if (!Object.keys(deel.skills).length) ontbreekt.unshift("skills");
  for (const s of SLAYERS) {
    const xp = lid?.slayer?.[s.id]?.xp;
    if (typeof xp === "number" && niveaus.slayer[s.id]) deel.slayer[s.id] = levelUitTotaal(xp, niveaus.slayer[s.id]);
  }
  return { deel, ontbreekt };
}

/** Een (gedeeltelijke) voortgang over de bestaande heen leggen: alleen wat bekend is wordt vervangen. */
export function voegSamen(oud, deel) {
  const nieuw = structuredClone(oud);
  for (const [sleutel, waarde] of Object.entries(deel || {})) {
    if (waarde && typeof waarde === "object") Object.assign(nieuw[sleutel], waarde);
    else if (typeof waarde === "number") nieuw[sleutel] = waarde;
  }
  return leesVoortgang(nieuw);
}
