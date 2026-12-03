// Gedeelde opslag voor de SkyBlock-gids: eilanden waar alle Fairy Souls gevonden zijn, en handmatige levels,
// zodat ze op elk apparaat hetzelfde zijn. Pure controle van de invoer; de Redis-kant staat in de route.

import { leesVoortgang } from "./regels.mjs";

export const OPSLAG_KEY = "skyblock:opslag";
// "fairy" bevat de id's van eilanden die helemaal af zijn (bijv. "hub", "the-end")
const MAX_EILANDEN = 40;
const EILAND_ID = /^[a-z0-9-]{2,24}$/;

/**
 * Controleert wat de browser wil bewaren. Onbekende velden vallen weg; levels worden begrensd.
 * @returns {{ fairy?: string[], voortgang?: object } | null}
 */
export function controleerOpslag(body) {
  if (!body || typeof body !== "object") return null;
  const uit = {};
  if ("fairy" in body) {
    if (!Array.isArray(body.fairy) || body.fairy.length > MAX_EILANDEN) return null;
    if (!body.fairy.every((s) => typeof s === "string" && EILAND_ID.test(s))) return null;
    uit.fairy = [...new Set(body.fairy)].sort();
  }
  if ("voortgang" in body) {
    if (!body.voortgang || typeof body.voortgang !== "object") return null;
    uit.voortgang = leesVoortgang(body.voortgang);
  }
  return Object.keys(uit).length ? uit : null;
}

/** Redis-hash naar het antwoord voor de browser. */
export function leesOpslag(hash) {
  const lees = (w) => {
    if (w == null) return null;
    if (typeof w === "object") return w; // Upstash parseert JSON soms al
    try {
      return JSON.parse(w);
    } catch {
      return null;
    }
  };
  const fairy = lees(hash?.fairy);
  const voortgang = lees(hash?.voortgang);
  return {
    fairy: Array.isArray(fairy) ? fairy.filter((s) => typeof s === "string" && EILAND_ID.test(s)) : [],
    voortgang: voortgang ? leesVoortgang(voortgang) : null,
  };
}
