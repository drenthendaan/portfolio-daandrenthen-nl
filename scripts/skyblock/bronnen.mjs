// Ophalen en cachen van de bronnen voor de SkyBlock-gids.
//
// - NotEnoughUpdates-REPO: shallow clone in scripts/skyblock/.cache/neu-repo
// - Hypixel API, resources-endpoints (openbaar, geen sleutel nodig): items, collections
// - Community-wiki (MediaWiki-API): wikitext van itempagina's en overzichtspagina's
//
// Alles komt in .cache (staat in .gitignore). Zonder --ververs gebruikt het script wat er al ligt,
// zodat een build reproduceerbaar is en de wiki niet bij elke run wordt bevraagd.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import path from "node:path";

export const CACHE = path.join(import.meta.dirname, ".cache");
const NEU_MAP = path.join(CACHE, "neu-repo");
const HYPIXEL_MAP = path.join(CACHE, "hypixel");
const WIKI_MAP = path.join(CACHE, "wiki");

const NEU_URL = "https://github.com/NotEnoughUpdates/NotEnoughUpdates-REPO.git";
const HYPIXEL_URL = "https://api.hypixel.net/v2/resources/skyblock";
export const WIKI_BASIS = "https://hypixelskyblock.minecraft.wiki";
const WIKI_API = `${WIKI_BASIS}/api.php`;
// Algemene naam, zonder persoonlijke gegevens
const USER_AGENT = "skyblock-gear-guide-build/1.0 (static site generator)";

const leesJson = (bestand) => JSON.parse(readFileSync(bestand, "utf8"));

/** Clone de NEU-REPO (of haal hem bij met --ververs) en geef commit-informatie terug. */
export function zorgVoorNeu(ververs) {
  mkdirSync(CACHE, { recursive: true });
  if (!existsSync(NEU_MAP)) {
    console.log("NEU-REPO clonen (shallow)…");
    execFileSync("git", ["clone", "--depth", "1", NEU_URL, NEU_MAP], { stdio: "inherit" });
  } else if (ververs) {
    console.log("NEU-REPO bijwerken…");
    execFileSync("git", ["-C", NEU_MAP, "fetch", "--depth", "1", "origin"], { stdio: "inherit" });
    execFileSync("git", ["-C", NEU_MAP, "reset", "--hard", "origin/HEAD"], { stdio: "inherit" });
  }
  const [commit, datum] = execFileSync("git", ["-C", NEU_MAP, "log", "-1", "--format=%H %cI"], {
    encoding: "utf8",
  })
    .trim()
    .split(" ");
  return { commit, datum };
}

/** Lees alle NEU-items in een map op interne naam. */
export function leesNeuItems() {
  const map = path.join(NEU_MAP, "items");
  const items = {};
  for (const bestand of readdirSync(map)) {
    if (!bestand.endsWith(".json")) continue;
    const item = leesJson(path.join(map, bestand));
    items[item.internalname] = item;
  }
  return items;
}

export function leesNeuConstant(naam) {
  return leesJson(path.join(NEU_MAP, "constants", `${naam}.json`));
}

async function haal(url, opties = {}) {
  for (let poging = 1; ; poging++) {
    try {
      const antwoord = await fetch(url, {
        ...opties,
        headers: { "User-Agent": USER_AGENT, ...(opties.headers || {}) },
        signal: AbortSignal.timeout(60_000),
      });
      if (!antwoord.ok) throw new Error(`${antwoord.status} ${antwoord.statusText}`);
      return await antwoord.json();
    } catch (fout) {
      if (poging >= 3) throw new Error(`Ophalen mislukt (${url}): ${fout.message}`);
      await new Promise((klaar) => setTimeout(klaar, 1500 * poging));
    }
  }
}

/** Hypixel resources: items en collections. */
export async function zorgVoorHypixel(ververs) {
  mkdirSync(HYPIXEL_MAP, { recursive: true });
  const uit = {};
  for (const naam of ["items", "collections"]) {
    const bestand = path.join(HYPIXEL_MAP, `${naam}.json`);
    if (ververs || !existsSync(bestand)) {
      console.log(`Hypixel ${naam} ophalen…`);
      const data = await haal(`${HYPIXEL_URL}/${naam}`);
      if (!data.success) throw new Error(`Hypixel ${naam}: geen success`);
      writeFileSync(bestand, JSON.stringify(data));
    }
    uit[naam] = leesJson(bestand);
  }
  return uit;
}

/** Hypixel resources: skill-levels met de XP per level (openbaar, geen sleutel). */
export async function zorgVoorHypixelSkills(ververs) {
  mkdirSync(HYPIXEL_MAP, { recursive: true });
  const bestand = path.join(HYPIXEL_MAP, "skills.json");
  if (ververs || !existsSync(bestand)) {
    console.log("Hypixel skills ophalen…");
    const data = await haal(`${HYPIXEL_URL}/skills`);
    if (!data.success) throw new Error("Hypixel skills: geen success");
    writeFileSync(bestand, JSON.stringify(data));
  }
  return leesJson(bestand);
}

/**
 * Wikitext ophalen voor een lijst paginatitels, 50 per verzoek, met redirects.
 * Resultaat: { titel: { doel, tekst } } waarbij doel de titel na redirect is.
 */
export async function zorgVoorWiki(titels, ververs) {
  mkdirSync(WIKI_MAP, { recursive: true });
  const bestand = path.join(WIKI_MAP, "paginas.json");
  const cache = existsSync(bestand) ? leesJson(bestand) : { opgehaald: null, paginas: {} };
  const nodig = [...new Set(titels)].filter((t) => ververs || !(t in cache.paginas));
  if (nodig.length) console.log(`Wiki: ${nodig.length} pagina's ophalen…`);

  for (let i = 0; i < nodig.length; i += 50) {
    const groep = nodig.slice(i, i + 50);
    const body = new URLSearchParams({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      redirects: "1",
      format: "json",
      formatversion: "2",
      titles: groep.join("|"),
    });
    const data = await haal(WIKI_API, {
      method: "POST",
      body,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    const q = data.query || {};
    const naar = new Map();
    for (const n of q.normalized || []) naar.set(n.from, n.to);
    const redirect = new Map();
    for (const r of q.redirects || []) redirect.set(r.from, r.to);
    const inhoud = new Map();
    for (const p of q.pages || []) {
      inhoud.set(p.title, p.missing ? null : p.revisions?.[0]?.slots?.main?.content ?? null);
    }
    for (const titel of groep) {
      let doel = naar.get(titel) || titel;
      doel = redirect.get(doel) || doel;
      cache.paginas[titel] = { doel, tekst: inhoud.get(doel) ?? null };
    }
    // Rustig aan richting de wiki
    await new Promise((klaar) => setTimeout(klaar, 400));
  }
  if (nodig.length) {
    cache.opgehaald = new Date().toISOString();
    writeFileSync(bestand, JSON.stringify(cache));
  }
  return cache;
}
