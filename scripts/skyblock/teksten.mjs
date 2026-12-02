// Nederlandse uitleg per item, opgebouwd uit de data zelf (recepten, shops, drops, stats).
// Geen verzonnen getallen: alles wat hier in een zin komt, staat in de bronnen.

import { KERNSTATS, STAT_NAAM, PROCENT_STATS } from "./gegevens.mjs";

const nl = new Intl.NumberFormat("nl-NL");

/** 50000000 → "50M", 250000 → "250k", 1500 → "1.500" */
export function kortGetal(n) {
  if (n >= 1_000_000) return `${nl.format(Math.round(n / 100_000) / 10)}M`;
  if (n >= 100_000) return `${nl.format(Math.round(n / 1000))}k`;
  return nl.format(n);
}

function opsomming(delen) {
  const d = delen.filter(Boolean);
  if (d.length <= 1) return d.join("");
  return `${d.slice(0, -1).join(", ")} en ${d.at(-1)}`;
}

function duur(seconden) {
  if (seconden < 60) return `${seconden} seconden`;
  if (seconden < 3600) return `${Math.round(seconden / 60)} minuten`;
  const uren = seconden / 3600;
  if (uren < 48) return `${nl.format(Math.round(uren * 10) / 10)} uur`;
  return `${nl.format(Math.round((uren / 24) * 10) / 10)} dagen`;
}

function ingredienten(lijst, naamVan, max = 4) {
  const delen = lijst.map(([id, n]) => {
    if (id === "SKYBLOCK_COIN") return `${kortGetal(n)} coins`;
    return n ? `${nl.format(n)}× ${naamVan(id)}` : naamVan(id);
  });
  const extra = delen.length - max;
  return extra > 0 ? `${delen.slice(0, max).join(", ")} en nog ${extra} andere` : opsomming(delen);
}

const FLOOR = (f) => {
  const mm = f.startsWith("M");
  return `${mm ? "M" : "F"}${f.slice(1)}`;
};

// Kopjes onder "Obtaining" op de wiki → soort bron (om dubbelingen te voorkomen) en Nederlandse omschrijving
export function wikiKopNaarBron(kop) {
  const k = kop.toLowerCase();
  if (/crafting|recipe/.test(k)) return { dekt: "recept", label: "via een recept" };
  if (/forg/.test(k)) return { dekt: "forge", label: "in The Forge" };
  if (/shop|purchas|merchant|buy|sold/.test(k)) return { dekt: "npc", label: "te koop bij een NPC" };
  if (/dungeon|catacombs|reward chest|chest loot/.test(k)) return { dekt: "dungeon", label: "uit dungeon reward chests" };
  if (/boss collection/.test(k)) return { dekt: "bosscoll", label: "als beloning uit een boss collection" };
  if (/kuudra/.test(k)) return { dekt: "kuudra", label: "uit Kuudra reward chests" };
  if (/slayer/.test(k)) return { dekt: "slayer", label: "als slayer-drop" };
  if (/sea creature|fishing/.test(k)) return { dekt: "drop", label: "met vissen (sea creatures of treasure)" };
  if (/drop|mob|loot/.test(k)) return { dekt: "drop", label: "als drop" };
  if (/quest|mission|reward|achievement/.test(k)) return { dekt: "quest", label: "als beloning van een quest" };
  if (/trade|exchange|barter/.test(k)) return { dekt: "ruil", label: "door te ruilen" };
  if (/upgrad|prestige|evolv/.test(k)) return { dekt: "prestige", label: "door een ander item te upgraden" };
  if (/bits/.test(k)) return { dekt: "bits", label: "in de Bits Shop" };
  return { dekt: `wiki:${k}`, label: kop };
}

// Veelvoorkomende Engelse bijzinnen in Hypixel-teksten
function vertaalRest(zin) {
  return zin
    .replace(/ when Mayor (\w+) is in office/g, " zolang Mayor $1 in functie is")
    .replace(/ during the first week of each month/g, " in de eerste week van elke maand")
    .replace(/ during (?:the )?([A-Z][\w' ]+?)s?(?= in |\)|\.|$)/g, " tijdens de $1")
    .replace(/ in late October/g, " eind oktober")
    .replace(/ (?:during|in) December/g, " in december")
    .replace(/ in June/g, " in juni");
}

/** Hypixel-obtainment (Engels, met {npc:…}-tokens) naar een korte Nederlandse zin. */
export function maakObtainmentNederlands(tekst, naamVan) {
  const zonderOpmaak = tekst.replace(/%%[a-z_]+%%/g, "");
  const metTokens = zonderOpmaak.replace(/\{([a-z_]+):([^}]+)\}/g, (_, soort, waarde) => {
    if (soort === "recipe_unlock" || soort === "item") return naamVan(waarde.toUpperCase());
    return waarde
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  });
  // Meervoudsmarkering uit Hypixel-tokens: "Pork|S" → "Porks", "Box|Es" → "Boxes"
  const tokens = metTokens.replace(/\|(Es|S)\b/g, (_, m) => m.toLowerCase());
  /** @type {[RegExp, any][]} */
  const regels = [
    [/^Recipe unlocked from (.+)\.$/, "Het recept speel je vrij via $1."],
    [/^Upgrade unlocked from (.+)\.$/, "Het upgrade-recept speel je vrij via $1."],
    [/^Upgraded by reaching higher tiers of the (.+)\.$/, "Wordt sterker naarmate je hogere tiers haalt in de $1."],
    [/^Upgraded using more (.+)\.$/, "Upgrade je met meer $1."],
    [/^Upgraded using (.+)\.$/, "Upgrade je met $1."],
    [/^Upgraded by progressing through (.+) quest in (.+)\.$/, "Upgrade je door verder te komen in de $1-quest ($2)."],
    [/^Found in (.+)\.$/, "Te vinden in $1."],
    [/^Purchased from the (.+)\.$/, "Te koop bij de $1."],
    [/^Purchased at the (.+)\.$/, "Te koop bij de $1."],
    [/^Purchased from (.+) (?:in|on) (?:the )?(.+)\.$/, "Te koop bij $1 ($2)."],
    [/^Purchased from (.+)\.$/, "Te koop bij $1."],
    [/^Upgrade purchased from (?:the )?(.+?) (?:in|on) (?:the )?(.+)\.$/, "De upgrade koop je bij $1 ($2)."],
    [/^Upgrade purchased from (?:the )?(.+)\.$/, "De upgrade koop je bij $1."],
    [/^Earned by talking to (.+?) (?:in|on) (?:the )?(.+)\.$/, "Krijg je door met $1 te praten ($2)."],
    [/^Earned through (.+) on the (.+)\.$/, "Verdien je met $1 op de $2."],
    [/^Upgrade earned through (.+) on the (.+)\.$/, "Upgrade verdien je met $1 op de $2."],
    [/^Dropped from the (.+)\.$/, "Dropt van de $1."],
    [/^Dropped rarely from (.+?) during the (.+)\.$/, "Dropt zelden van $1 tijdens de $2."],
    [/^Dropped rarely from (.+)\.$/, "Dropt zelden van $1."],
    [/^Dropped from (.+)\.$/, "Dropt van $1."],
    [/^Obtained rarely from (.+)\.$/, "Zeldzaam te vinden in $1."],
    [/^Earned upon reaching (.+?)(?: and talking to (.+))?\.$/, (_, a, b) => `Krijg je bij ${a}${b ? `, via ${b}` : ""}.`],
    [/^Earned upon completing (.+)\.$/, "Krijg je na het voltooien van $1."],
    [/^Earned by speaking to (.+?) in (?:the )?(.+)\.$/, "Krijg je door met $1 te praten ($2)."],
    [/^Purchased during the (.+)\.$/, "Te koop tijdens de $1."],
    [/^Crafted using (.+)\.$/, "Craft je met $1."],
    [/^Upgrade earned (?:upon|by) reaching (.+)\.$/, "De upgrade krijg je bij $1."],
    [/^Earned by reaching (.+)\.$/, "Krijg je bij $1."],
    [/^Earned by progressing through (.+?)'s quest in (.+)\.$/, "Krijg je via de quest van $1 ($2)."],
    [/^Earned by completing (.+)\.$/, "Krijg je door $1 te voltooien."],
    [/^Can be fixed using (.+)\.$/, "Te repareren met $1."],
    [/^Found rarely in (.+)\.$/, "Zeldzaam te vinden in $1."],
    [/^Dropped rarely by killing (.+?) on the (.+)\.$/, "Dropt zelden van $1 ($2)."],
  ];
  for (const [patroon, vervanging] of regels) {
    if (patroon.test(tokens)) return vertaalRest(tokens.replace(patroon, vervanging));
  }
  // Geen bekend patroon: originele game-tekst laten staan, duidelijk als citaat
  return `Hypixel: “${tokens}”`;
}

function zinVoorBron(b, e, naamVan, entries) {
  switch (b.t) {
    case "recept": {
      const vanId = e.van?.[0];
      const vanNaam = vanId ? entries.get(vanId)?.naam : null;
      if (b.in.every(([, n]) => n === null)) return `Craft je per stuk uit ${ingredienten(b.in, naamVan)}.`;
      return vanNaam && b.in.some(([id]) => naamVan(id) === vanNaam || entries.get(vanId)?.stukken?.some((s) => s.id === id))
        ? `Craft je uit ${ingredienten(b.in, naamVan)}.`
        : `Craft je met ${ingredienten(b.in, naamVan)}.`;
    }
    case "forge":
      return `Smeed je in The Forge${b.duur ? ` (${duur(b.duur)})` : ""} met ${ingredienten(b.in, naamVan)}.`;
    case "npc": {
      const kosten = b.in?.length ? ` voor ${ingredienten(b.in, naamVan, 3)}` : "";
      return `Te koop bij ${b.npc}${b.plek ? ` (${b.plek})` : ""}${kosten}.`;
    }
    case "drop":
      return null; // samengevoegd hieronder
    case "dungeon": {
      const f = b.floors.map(FLOOR);
      return `Komt uit de reward chests van ${opsomming(f)} en zit in de RNG Meter van ${f.length > 1 ? "die floors" : "die floor"}.`;
    }
    case "slayer":
      return `Zeldzame drop van ${opsomming(b.bazen)} (staat in de RNG Meter).`;
    case "skymart":
      return `Te koop in SkyMart in de Garden voor ${kortGetal(b.prijs)} ${b.valuta === "copper" ? "Copper" : "coins"}.`;
    case "kat":
      return "Een hogere rarity krijg je door de pet bij Kat te upgraden.";
    case "ruil":
      return `Te ruilen voor ${ingredienten(b.in, naamVan)}.`;
    case "prestige":
      return `Krijg je door ${b.van} te prestigen bij een Blacksmith.`;
    case "tekst":
      // "Het recept speel je vrij via <dit item zelf>" zegt niets
      return b.tekst.includes(`via ${e.naam}.`) ? null : b.tekst;
    case "wiki":
      return `Volgens de wiki: ${opsomming(b.kopjes)}.`;
    default:
      return null;
  }
}

export function statTekst(sleutel, waarde) {
  const naam = STAT_NAAM[sleutel] || sleutel.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  if (sleutel === "BREAKING_POWER") return `Breaking Power ${waarde}`;
  return `+${nl.format(waarde)}${PROCENT_STATS.has(sleutel) ? "%" : ""} ${naam}`;
}

export function maakUitleg(e, { naamVan, entries }) {
  // Hoe kom je eraan
  const zinnen = [];
  const volgorde = ["prestige", "recept", "forge", "npc", "skymart", "dungeon", "slayer", "ruil", "kat", "tekst", "wiki"];
  const gezien = new Set();
  for (const soort of volgorde) {
    for (const b of e.bronnen.filter((x) => x.t === soort)) {
      // Eén recept, forge-recept of shop is genoeg voor de samenvatting; de rest staat in de details
      if (["recept", "forge", "npc"].includes(soort) && gezien.has(soort)) continue;
      // Dubbelingen: SkyMart staat vaak ook als NPC-shop; "Craft je met …" zegt een recept al
      if (soort === "skymart" && e.bronnen.some((x) => x.t === "npc" && x.npc === "SkyMart")) continue;
      if (soort === "tekst" && gezien.has("recept") && b.tekst.startsWith("Craft je")) continue;
      if (soort === "tekst" && gezien.has("npc") && /^(Te koop|De upgrade koop)/.test(b.tekst)) continue;
      const zin = zinVoorBron(b, e, naamVan, entries);
      if (zin) {
        zinnen.push(zin);
        gezien.add(soort);
      }
    }
  }
  const drops = e.bronnen.filter((b) => b.t === "drop");
  if (drops.length) {
    const delen = drops.slice(0, 3).map((d) => `${d.bron}${d.kans ? ` (${d.kans})` : ""}`);
    zinnen.splice(Math.min(1, zinnen.length), 0, `Dropt van ${opsomming(delen)}.`);
  }
  const hoe = zinnen.slice(0, 3).join(" ") || "Hoe je hieraan komt staat niet in de data; kijk op de wiki.";

  // Waarom wil je het
  const delen = [];
  const kern = KERNSTATS[e.spoor] || KERNSTATS.combat;
  const stats = Object.entries(e.stats || {})
    .filter(([s, v]) => v > 0 && STAT_NAAM[s])
    .sort((a, b) => {
      const ia = kern.indexOf(a[0]);
      const ib = kern.indexOf(b[0]);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    })
    .slice(0, 3)
    .map(([s, v]) => statTekst(s, v));
  if (stats.length) delen.push(`${e.slot === "pet" ? "Op level 100: " : e.stukken ? "Als volledige set: " : "Geeft "}${opsomming(stats)}.`);
  const bonus = e.bonussen?.find((b) => b.soort === "Full Set Bonus" || b.soort === "Tiered Bonus" || b.soort === "Set Bonus");
  if (bonus) delen.push(`${bonus.soort === "Tiered Bonus" ? "Tiered bonus" : "Set bonus"}: ${bonus.naam}.`);
  const ability = e.abilities?.find((a) => a.naam !== "Effect");
  if (ability && e.slot !== "pet") delen.push(`Ability: ${ability.naam}.`);
  if (e.slot === "pet" && e.abilities?.length) delen.push(`Perks: ${opsomming(e.abilities.slice(0, 3).map((a) => a.naam))}.`);
  if (e.slot === "accessoire" && !e.stats?.ACCESSORY_POWER) delen.push("Telt in je Accessory Bag mee voor je Accessory Power.");
  const vanNamen = (e.van || []).map((id) => entries.get(id)?.naam).filter(Boolean);
  const naarNamen = (e.naar || []).map((id) => entries.get(id)?.naam).filter(Boolean);
  if (vanNamen.length) delen.push(`Upgrade van ${opsomming(vanNamen.slice(0, 2))}.`);
  if (naarNamen.length) delen.push(`Daarna: ${opsomming(naarNamen.slice(0, 3))}.`);
  const waarom = delen.join(" ") || "Geen stats of bonussen in de data.";

  return { hoe, waarom };
}
