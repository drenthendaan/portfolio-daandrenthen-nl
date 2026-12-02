// Regels voor de SkyBlock gear-gids: eisen toetsen aan de voortgang van de speler
// en per spoor bepalen wat je nu kunt gebruiken en wat de volgende stap is.

/**
 * @typedef {{ t: string, k?: string, v?: number, mm?: boolean, label?: string, soort: "gebruik" | "dungeon" | "recept" }} Eis
 * @typedef {{ id: string, naam: string, rarity: string, soort: string, slot: string, spoor: string, score: number,
 *   fase?: string, tags?: string[], eisen?: Eis[], van?: string[], naar?: string[], kern?: string[], aanrader?: boolean, stukken?: number }} Item
 * @typedef {{ slot: string, items: string[], optioneel?: boolean, los?: boolean, of?: boolean, label?: string }} Stap
 * @typedef {{ id: string, naam?: string, sub?: string, stappen: Stap[] }} Fase
 * @typedef {{ fases: Fase[], onafhankelijk?: boolean }} SpoorDef
 * @typedef {{ skills: Record<string, number>, slayer: Record<string, number>, cata: number, floor: number, mm: number,
 *   hotm: number, garden: number, kuudra: number }} Voortgang
 */

export const SKILLS = [
  { id: "combat", naam: "Combat", max: 60 },
  { id: "mining", naam: "Mining", max: 60 },
  { id: "farming", naam: "Farming", max: 60 },
  { id: "foraging", naam: "Foraging", max: 57 },
  { id: "fishing", naam: "Fishing", max: 50 },
  { id: "hunting", naam: "Hunting", max: 50 },
];

export const SLAYERS = [
  { id: "zombie", naam: "Zombie" },
  { id: "spider", naam: "Spider" },
  { id: "wolf", naam: "Wolf" },
  { id: "enderman", naam: "Enderman" },
  { id: "blaze", naam: "Blaze" },
  { id: "vampire", naam: "Vampire", max: 5 },
];

export const KUUDRA = ["Geen", "Basic", "Hot", "Burning", "Fiery", "Infernal"];
const ROMEINS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"];
export const romeins = (n) => ROMEINS[n] || String(n);

/** @returns {Voortgang} */
export function legeVoortgang() {
  return {
    skills: Object.fromEntries(SKILLS.map((s) => [s.id, 0])),
    slayer: Object.fromEntries(SLAYERS.map((s) => [s.id, 0])),
    cata: 0,
    floor: 0,
    mm: 0,
    hotm: 0,
    garden: 0,
    kuudra: 0,
  };
}

const getal = (w, max) => {
  const n = Math.round(Number(w));
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
};

/** Opgeslagen voortgang inlezen; alles wat niet klopt valt terug op 0. */
export function leesVoortgang(ruw) {
  const leeg = legeVoortgang();
  if (!ruw || typeof ruw !== "object") return leeg;
  for (const s of SKILLS) leeg.skills[s.id] = getal(ruw.skills?.[s.id], s.max);
  for (const s of SLAYERS) leeg.slayer[s.id] = getal(ruw.slayer?.[s.id], s.max || 9);
  leeg.cata = getal(ruw.cata, 50);
  leeg.floor = getal(ruw.floor, 7);
  leeg.mm = getal(ruw.mm, 7);
  leeg.hotm = getal(ruw.hotm, 10);
  leeg.garden = getal(ruw.garden, 15);
  leeg.kuudra = getal(ruw.kuudra, 5);
  return leeg;
}

/**
 * Voldoe je aan één eis? true / false, of null als de gids het niet kan weten
 * (collections, reputatie en andere eisen vul je hier niet in).
 * @param {Eis} eis
 * @param {Voortgang} v
 */
export function voldoet(eis, v) {
  switch (eis.t) {
    case "skill":
      return eis.k in v.skills ? v.skills[eis.k] >= eis.v : null;
    case "cata":
      return v.cata >= eis.v;
    case "floor":
      // Master Mode vrijgespeeld betekent dat Floor VII ook gehaald is
      return eis.mm ? v.mm >= eis.v : Math.max(v.floor, v.mm > 0 ? 7 : 0) >= eis.v;
    case "hotm":
      return v.hotm >= eis.v;
    case "garden":
      return v.garden >= eis.v;
    case "slayer":
      return eis.k in v.slayer ? v.slayer[eis.k] >= eis.v : null;
    case "kuudra":
      return v.kuudra >= eis.v;
    default:
      return null;
  }
}

/** Eisen die meetellen om het item te gebruiken. Dungeon-only eisen alleen voor dungeon-gear. */
export function gebruikseisen(item) {
  return (item.eisen || []).filter((e) => e.soort === "gebruik" || (e.soort === "dungeon" && item.spoor === "dungeons"));
}

/**
 * Status van een item voor deze speler.
 * "ja": alle bekende eisen gehaald · "nee": minstens één eis niet · "controleer": er zijn eisen die de gids niet kent
 * @returns {"ja" | "nee" | "controleer"}
 */
export function status(item, v) {
  let onbekend = false;
  for (const e of gebruikseisen(item)) {
    const ok = voldoet(e, v);
    if (ok === false) return "nee";
    if (ok === null) onbekend = true;
  }
  return onbekend ? "controleer" : "ja";
}

/** Eisen die je nog niet haalt. */
export function ontbrekend(item, v) {
  return gebruikseisen(item).filter((e) => voldoet(e, v) === false);
}

/**
 * Per slot de hoofdlijn van een spoor: alle niet-optionele stappen, in volgorde van de fases.
 * @param {{ fases: Fase[] }} spoor
 */
export function hoofdlijnPerSlot(spoor) {
  /** @type {Map<string, { id: string, fase: string }[]>} */
  const lijn = new Map();
  for (const fase of spoor.fases) {
    for (const stap of fase.stappen) {
      if (stap.optioneel) continue;
      if (!lijn.has(stap.slot)) lijn.set(stap.slot, []);
      for (const id of stap.items) lijn.get(stap.slot).push({ id, fase: fase.id });
    }
  }
  return lijn;
}

/**
 * Status voor het pad: naast gebruikseisen ook recepteisen die de gids kan toetsen (HotM, slayer, skill).
 * Een recept dat je nog niet kunt craften is in de praktijk ook nog niet je volgende "nu".
 */
export function padStatus(item, v) {
  const st = status(item, v);
  if (st === "nee") return st;
  const recept = (item.eisen || []).filter((e) => e.soort === "recept");
  return recept.some((e) => voldoet(e, v) === false) ? "nee" : st;
}

/** Ontbrekende eisen voor het pad (gebruik én toetsbare recepteisen). */
export function padOntbrekend(item, v) {
  return [...ontbrekend(item, v), ...(item.eisen || []).filter((e) => e.soort === "recept" && voldoet(e, v) === false)];
}

/** In welke fase van een spoor zit de speler: de laatste fase waarin hij een item met eisen van de hoofdlijn haalt. */
export function huidigeFase(spoor, items, v) {
  let huidig = spoor.fases[0]?.id ?? null;
  for (const fase of spoor.fases) {
    const hoofd = fase.stappen.filter((s) => !s.optioneel).flatMap((s) => s.items);
    const gehaald = hoofd.some((id) => {
      const item = items.get(id);
      // Alleen eisen die je aantoonbaar haalt tellen: een onbekende collection-eis zegt niets over je fase
      const aantoonbaar = (item.eisen || []).some((e) => (e.soort !== "dungeon" || item.spoor === "dungeons") && voldoet(e, v) === true);
      return item && aantoonbaar && padStatus(item, v) !== "nee";
    });
    if (gehaald) huidig = fase.id;
  }
  return huidig;
}

/**
 * Wat kun je nu gebruiken en wat is de volgende stap, per slot.
 * De hoofdlijn wordt op volgorde afgelopen tot het eerste item dat je nog niet kunt gebruiken of craften,
 * of dat in een latere fase ligt dan waar je nu zit. Het item daarvoor is "nu", dat item is "volgende".
 * @param {SpoorDef} spoor
 * @param {Map<string, Item>} items
 * @param {Voortgang} v
 * @returns {{ slot: string, fase?: string, nu: any, volgende: any }[]}
 */
export function nuEnVolgende(spoor, items, v) {
  // Sporen met onafhankelijke fases (slayers: één per boss) krijgen een rij per fase en slot
  if (spoor.onafhankelijk) {
    return spoor.fases.flatMap((fase) =>
      nuEnVolgende({ fases: [fase] }, items, v).map((r) => ({ ...r, fase: fase.naam })),
    );
  }
  const faseIndex = new Map(spoor.fases.map((f, i) => [f.id, i]));
  const huidig = faseIndex.get(huidigeFase(spoor, items, v)) ?? 0;
  const uit = [];
  for (const [slot, lijn] of hoofdlijnPerSlot(spoor)) {
    let nu = null;
    let volgende = null;
    for (const { id, fase } of lijn) {
      const item = items.get(id);
      if (!item) continue;
      if (faseIndex.get(fase) > huidig || padStatus(item, v) === "nee") {
        volgende = { item, fase, mist: padOntbrekend(item, v) };
        break;
      }
      nu = { item, fase };
    }
    uit.push({ slot, nu, volgende });
  }
  return uit;
}

/**
 * Ladder per slot: de hoofdlijn van een spoor als reeks treden. Een trede is één item, of een groep die je
 * samen haalt (losse keuzes, of parallelle ketens zoals Mithril Necklace/Cloak/Belt/Gauntlet).
 * Elke trede krijgt een staat: "gehad" (achter je), "nu", "volgende" of "later".
 * @param {SpoorDef} spoor
 * @param {Map<string, Item>} items
 * @param {Voortgang} v
 * @returns {{ slot: string, groep?: string, treden: { items: Item[], fase: string, of?: boolean, staat: string, mist: Eis[], mistOf: Eis[][] | null }[] }[]}
 */
export function ladders(spoor, items, v) {
  if (spoor.onafhankelijk) {
    return spoor.fases.flatMap((fase) => ladders({ fases: [fase] }, items, v).map((l) => ({ ...l, groep: fase.naam })));
  }
  const faseIndex = new Map(spoor.fases.map((f, i) => [f.id, i]));
  const huidig = faseIndex.get(huidigeFase(spoor, items, v)) ?? 0;

  /** @type {Map<string, { items: Item[], fase: string, of?: boolean }[]>} */
  const perSlot = new Map();
  for (const fase of spoor.fases) {
    const slots = [...new Set(fase.stappen.filter((s) => !s.optioneel).map((s) => s.slot))];
    for (const slot of slots) {
      const stappen = fase.stappen.filter((s) => !s.optioneel && s.slot === slot);
      const ketens = stappen.filter((s) => !s.los && !s.of).map((s) => s.items.map((id) => items.get(id)).filter(Boolean));
      const treden = [];
      // Parallelle ketens per positie samennemen: [Mithril Necklace, Mithril Cloak, …] → [Titanium Necklace, …]
      const lengte = Math.max(0, ...ketens.map((k) => k.length));
      for (let i = 0; i < lengte; i++) {
        const groep = ketens.map((k) => k[i]).filter(Boolean);
        if (groep.length) treden.push({ items: groep, fase: fase.id });
      }
      for (const s of stappen.filter((x) => x.los || x.of)) {
        const groep = s.items.map((id) => items.get(id)).filter(Boolean);
        if (groep.length) treden.push({ items: groep, fase: fase.id, of: Boolean(s.of) });
      }
      // "of"-treden staan op hun plek in de fase: vóór de ketens die erop volgen
      treden.sort((a, b) => Number(Boolean(b.of)) - Number(Boolean(a.of)));
      if (!perSlot.has(slot)) perSlot.set(slot, []);
      perSlot.get(slot).push(...treden);
    }
  }

  const uit = [];
  for (const [slot, treden] of perSlot) {
    const dicht = (t) => (t.of ? t.items.every((i) => padStatus(i, v) === "nee") : t.items.some((i) => padStatus(i, v) === "nee"));
    let stop = treden.findIndex((t) => faseIndex.get(t.fase) > huidig || dicht(t));
    if (stop < 0) stop = treden.length;
    uit.push({
      slot,
      treden: treden.map((t, i) => {
        const staat = i < stop - 1 ? "gehad" : i === stop - 1 ? "nu" : i === stop ? "volgende" : "later";
        const mist = [];
        // Bij een "of"-trede telt wat je mist voor de makkelijkste van de twee
        const teToetsen = t.of ? [[...t.items].sort((a, b) => (a.score || 0) - (b.score || 0))[0]] : t.items;
        for (const item of teToetsen) {
          for (const e of padOntbrekend(item, v)) {
            const sleutel = `${e.t}|${e.k}|${e.mm}`;
            const oud = mist.find((m) => `${m.t}|${m.k}|${m.mm}` === sleutel);
            if (!oud) mist.push(e);
            else if ((e.v ?? 0) > (oud.v ?? 0)) mist[mist.indexOf(oud)] = e;
          }
        }
        // "of"-trede: per item wat je mist, zodat de pagina "Floor V of Kuudra Basic" kan tonen
        const mistOf = t.of && t.items.every((i) => padStatus(i, v) === "nee") ? t.items.map((i) => padOntbrekend(i, v)) : null;
        return { ...t, staat, mist, mistOf };
      }),
    });
  }
  return uit;
}

// Welk slot het belangrijkst is: daar zoekt het overzicht eerst de volgende upgrade
const SLOT_VOORRANG = ["wapen", "gereedschap", "armor", "necklace", "cloak", "belt", "gloves", "equipment", "onderdeel", "hulpmiddel", "pet", "accessoire"];

/**
 * De volgende upgrade van een spoor voor het overzicht: in het belangrijkste slot dat nog een volgende stap
 * heeft (eerst wapen of tool, dan armor, pets als laatste). Bij slayers de eerste boss met een open stap.
 */
export function volgendeUpgrade(spoor, items, v) {
  const lijst = ladders(spoor, items, v);
  const groepen = [...new Set(lijst.map((l) => l.groep))];
  for (const groep of groepen) {
    const inGroep = lijst.filter((l) => l.groep === groep).sort((a, b) => SLOT_VOORRANG.indexOf(a.slot) - SLOT_VOORRANG.indexOf(b.slot));
    for (const l of inGroep) {
      const t = l.treden.find((x) => x.staat === "volgende");
      if (t) return { slot: l.slot, groep: l.groep, trede: t };
    }
  }
  return null;
}
