// Fairy Souls per eiland, uit de wikilijsten (Fairy Souls/List/<eiland>), gecontroleerd tegen de
// coördinaten in de NEU-REPO. Resultaat: data/skyblock/fairy-souls.json.

import { writeFileSync } from "node:fs";
import path from "node:path";
import { zorgVoorWiki } from "./bronnen.mjs";

// Volgorde zoals op de wiki; "neu" = sleutel in constants/fairy_souls.json
const EILANDEN = [
  { id: "hub", naam: "Hub", wiki: "Hub", neu: "hub" },
  { id: "farming", naam: "The Farming Islands", wiki: "The Farming Islands", neu: "farming_1" },
  { id: "gold-mine", naam: "Gold Mine", wiki: "Gold Mine", neu: "mining_1" },
  { id: "deep-caverns", naam: "Deep Caverns", wiki: "Deep Caverns", neu: "mining_2" },
  { id: "dwarven-mines", naam: "Dwarven Mines", wiki: "Dwarven Mines", neu: "mining_3" },
  { id: "spiders-den", naam: "Spider's Den", wiki: "Spider's Den", neu: "combat_1" },
  { id: "crimson-isle", naam: "Crimson Isle", wiki: "Crimson Isle", neu: "crimson_isle" },
  { id: "the-end", naam: "The End", wiki: "The End", neu: "combat_3" },
  { id: "the-park", naam: "The Park", wiki: "The Park", neu: "foraging_1" },
  { id: "moonglade", naam: "Moonglade Marsh", wiki: "Moonglade Marsh", neu: "foraging_2" },
  { id: "torrhus", naam: "Torrhus Canyon", wiki: "Torrhus Canyon", neu: "foraging_3" },
  { id: "safari", naam: "Critter Safari", wiki: "Critter Safari", neu: "safari" },
  { id: "backwater", naam: "Backwater Bayou", wiki: "Backwater Bayou", neu: "fishing_1" },
  { id: "lotus-atoll", naam: "Lotus Atoll", wiki: "Lotus Atoll", neu: "lotus_atoll" },
  { id: "jerrys-workshop", naam: "Jerry's Workshop", wiki: "Jerry's Workshop", neu: "winter" },
  { id: "rift", naam: "Rift Dimension", wiki: "Rift Dimension", neu: null },
  { id: "dungeon-hub", naam: "Dungeon Hub", wiki: "Dungeon Hub", neu: "dungeon_hub" },
  { id: "dungeons", naam: "Dungeons", wiki: "Dungeons", neu: null },
];

// Souls die niet op een vaste plek liggen (wikipagina Fairy Souls, "Miscellaneous Souls")
const OVERIG = [
  { id: "vissen-2", beschrijving: "2e treasure-vangst bij het vissen" },
  { id: "vissen-9", beschrijving: "9e treasure-vangst bij het vissen" },
  { id: "vissen-24", beschrijving: "24e treasure-vangst bij het vissen" },
  { id: "grotto-1", beschrijving: "Kans van 0,5% bij het vissen in een Fairy Grotto (1/2)" },
  { id: "grotto-2", beschrijving: "Kans van 0,5% bij het vissen in een Fairy Grotto (2/2)" },
  { id: "garden-tia", beschrijving: "Eerste order van Tia the Fairy als Garden-visitor" },
  { id: "garden-bruuh", beschrijving: "Eerste order van Bruuh als Garden-visitor" },
  { id: "placeable", beschrijving: "Placeable Fairy Soul op een Private Island" },
  { id: "mineshaft", beschrijving: "Bij de Vanguard Corpse in een Fairy Mineshaft" },
];

/** Splits op | buiten {{…}} en [[…]]. */
function splitsParams(tekst) {
  const delen = [];
  let diepte = 0;
  let huidig = "";
  for (let i = 0; i < tekst.length; i++) {
    const twee = tekst.slice(i, i + 2);
    if (twee === "{{" || twee === "[[") {
      diepte++;
      huidig += twee;
      i++;
    } else if (twee === "}}" || twee === "]]") {
      diepte--;
      huidig += twee;
      i++;
    } else if (tekst[i] === "|" && diepte === 0) {
      delen.push(huidig);
      huidig = "";
    } else huidig += tekst[i];
  }
  delen.push(huidig);
  return delen;
}

/** Wikitekst naar platte tekst: sjablonen en links worden hun leesbare naam. */
export function kaalWiki(tekst = "") {
  let t = String(tekst);
  for (let ronde = 0; ronde < 6 && /\{\{|\[\[/.test(t); ronde++) {
    t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1");
    t = t.replace(/\{\{([^{}]*)\}\}/g, (_, inhoud) => {
      const [naam, ...args] = splitsParams(inhoud).map((s) => s.trim());
      const vrij = args.filter((a) => !a.includes("="));
      if (/^coordinates$/i.test(naam)) return vrij.join(", ");
      if (/^(yes|no)$/i.test(naam)) return naam;
      if (/^(green|red|aqua|gold|gray|grey|yellow|white|blue|dark \w+)$/i.test(naam)) return vrij[0] || "";
      return vrij[0] || naam;
    });
  }
  return t
    .replace(/'''?/g, "")
    .replace(/<br\s*\/?>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function leesRijen(wikitekst) {
  const souls = [];
  // Standaardtabel: {{FairySoulRow|id=…|x=…|y=…|z=…|location=…|description=…|walkable=…}}
  for (const deel of wikitekst.split(/\n\|-/)) {
    const start = deel.indexOf("{{FairySoulRow|");
    if (start < 0) continue;
    const inhoud = deel.slice(start + 15, deel.lastIndexOf("}}"));
    const p = {};
    for (const param of splitsParams(inhoud)) {
      const i = param.indexOf("=");
      if (i > 0) p[param.slice(0, i).trim()] = param.slice(i + 1).trim();
    }
    if (!p.id) continue;
    // {{AHN}}: alleen op de Alpha Hypixel Network-server, nog niet in het echte spel
    if (/\{\{AHN/i.test(deel)) continue;
    souls.push({
      nr: p.id,
      x: Number(p.x),
      y: Number(p.y),
      z: Number(p.z),
      plek: kaalWiki(p.location || ""),
      beschrijving: kaalWiki(p.description || ""),
      lopend: /^yes/i.test(p.walkable || ""),
    });
  }
  return souls;
}

/** Dungeons: geen coördinaten, wel kamernaam en omschrijving; doorgestreepte (verwijderde) rijen overslaan. */
function leesDungeonRijen(wikitekst) {
  const souls = [];
  for (const deel of wikitekst.split(/\n\|-/)) {
    const m = deel.match(/^\s*\n?!\{\{Text anchor\|([^}]+)\}\}\s*\n\|(.+)\n\|([\s\S]+?)\n\|\{\{(Yes|No)\}\}/);
    if (!m) continue;
    souls.push({ nr: m[1], plek: kaalWiki(m[2]), beschrijving: kaalWiki(m[3]), lopend: m[4] === "Yes" });
  }
  return souls;
}

export async function bouwFairySouls({ ververs, neu, uitvoerMap, rapport }) {
  const titels = EILANDEN.map((e) => `Fairy Souls/List/${e.wiki}`);
  const wiki = await zorgVoorWiki(titels, ververs);
  const neuSouls = neu;
  const eilanden = [];
  const meldingen = [];

  for (const e of EILANDEN) {
    const tekst = wiki.paginas[`Fairy Souls/List/${e.wiki}`]?.tekst;
    if (!tekst) {
      meldingen.push(`${e.naam}: geen wikilijst gevonden`);
      continue;
    }
    /** @type {any[]} */
    const souls = e.id === "dungeons" ? leesDungeonRijen(tekst) : leesRijen(tekst);
    // Controle tegen NEU: elke wiki-soul hoort ook in NEU te staan (op een paar blokken na)
    if (e.neu && Array.isArray(neuSouls[e.neu])) {
      const neuPunten = neuSouls[e.neu].map((c) => c.split(",").map(Number));
      const zonder = souls.filter((s) => !neuPunten.some(([x, y, z]) => Math.abs(x - s.x) <= 3 && Math.abs(y - s.y) <= 3 && Math.abs(z - s.z) <= 3));
      if (souls.length !== neuPunten.length || zonder.length) {
        meldingen.push(`${e.naam}: wiki ${souls.length}, NEU ${neuPunten.length}${zonder.length ? `, ${zonder.length} niet in NEU` : ""}`);
      }
    }
    eilanden.push({ id: e.id, naam: e.naam, souls });
  }
  eilanden.push({ id: "overig", naam: "Overig (vissen, Garden, Mineshaft)", souls: OVERIG.map((o) => ({ nr: o.id, beschrijving: o.beschrijving })) });

  const totaal = eilanden.reduce((n, e) => n + e.souls.length, 0);
  writeFileSync(path.join(uitvoerMap, "fairy-souls.json"), JSON.stringify({ totaal, eilanden }));
  rapport(`Fairy Souls: ${totaal} (${eilanden.map((e) => `${e.naam} ${e.souls.length}`).join(", ")})`);
  for (const m of meldingen) rapport(`  let op: ${m}`);
  return totaal;
}
