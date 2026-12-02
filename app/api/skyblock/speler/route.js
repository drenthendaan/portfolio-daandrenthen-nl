// Haalt de voortgang van een speler op: Minecraft-naam → UUID (Mojang) → SkyBlock-profielen.
//
// Met HYPIXEL_API_KEY: de officiële Hypixel API (skills, dungeons, slayers, HotM, Kuudra en Garden).
// Zonder sleutel: Soopy's openbare API (api.soopy.dev), die alleen skills en slayers betrouwbaar levert.
// In beide gevallen komt er een `deel` terug: alleen die velden worden in de browser overschreven.
// Antwoorden worden kort gecachet, zodat herhaald klikken de bronnen niet onnodig belast.
import niveaus from "@/data/skyblock/niveaus.json";
import { kiesProfiel, voortgangUitProfiel, voortgangUitSoopy } from "@/lib/skyblock/speler.mjs";

const HYPIXEL = "https://api.hypixel.net/v2/skyblock";
const SOOPY = "https://api.soopy.dev";
const CACHE_SECONDEN = 120;
const USER_AGENT = "SkyblockGearGids/1.0.0 (+https://daandrenthen.nl/skyblock)";

const fout = (status, melding) => Response.json({ fout: melding }, { status });

async function haalJson(url, headers = {}) {
  /** @type {RequestInit & { next?: { revalidate?: number } }} Next.js cachet fetch met `next.revalidate` */
  const init = {
    headers: { "User-Agent": USER_AGENT, ...headers },
    next: { revalidate: CACHE_SECONDEN },
    signal: AbortSignal.timeout(15_000),
  };
  const antwoord = await fetch(url, init);
  return { status: antwoord.status, data: antwoord.status === 204 ? null : await antwoord.json().catch(() => null) };
}

async function viaHypixel(uuid, profielId, sleutel) {
  const headers = { "API-Key": sleutel };
  const profielen = await haalJson(`${HYPIXEL}/profiles?uuid=${uuid}`, headers);
  if (profielen.status === 403) return { fout: [503, "De Hypixel API-sleutel wordt geweigerd (verlopen of ongeldig)."] };
  if (profielen.status === 429) return { fout: [429, "Even te veel verzoeken bij Hypixel; probeer het over een minuut opnieuw."] };
  if (profielen.status !== 200 || !profielen.data?.success) return { fout: [502, "Hypixel antwoordt niet; probeer het zo nog eens."] };
  const lijst = profielen.data.profiles || [];
  const profiel = kiesProfiel(lijst, profielId);
  if (!profiel) return { geen: true };
  const garden = await haalJson(`${HYPIXEL}/garden?profile=${profiel.profile_id}`, headers);
  const { voortgang, ontbreekt } = voortgangUitProfiel(profiel.members?.[uuid], garden.data?.garden ?? null, niveaus);
  return {
    bron: "hypixel",
    profiel: { id: profiel.profile_id, naam: profiel.cute_name },
    profielen: lijst.map((p) => ({ id: p.profile_id, naam: p.cute_name, geselecteerd: Boolean(p.selected) })),
    deel: voortgang,
    ontbreekt,
  };
}

async function viaSoopy(uuid, profielId) {
  const stats = await haalJson(`${SOOPY}/skyblock/stats/${uuid}`);
  if (stats.status !== 200 || !stats.data?.success) return { fout: [502, "Soopy's API antwoordt niet; probeer het zo nog eens."] };
  const lijst = (stats.data.data || []).map((p) => ({ ...p, cute_name: p.profile_name }));
  const profiel = kiesProfiel(lijst, profielId);
  if (!profiel) return { geen: true };
  const lid = (profiel.members || []).find((m) => m.uuid === uuid);
  const { deel, ontbreekt } = voortgangUitSoopy(lid, niveaus);
  return {
    bron: "soopy",
    profiel: { id: profiel.profile_id, naam: profiel.profile_name },
    profielen: lijst.map((p) => ({ id: p.profile_id, naam: p.profile_name, geselecteerd: Boolean(p.selected) })),
    deel,
    ontbreekt,
  };
}

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const naam = (params.get("naam") || "").trim();
  const profielId = params.get("profiel") || undefined;
  if (!/^\w{3,16}$/.test(naam)) return fout(400, "Vul een geldige Minecraft-naam in (3 tot 16 letters, cijfers of _).");
  if (profielId && !/^[0-9a-f-]{32,36}$/i.test(profielId)) return fout(400, "Ongeldig profiel.");

  try {
    const mojang = await haalJson(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(naam)}`);
    if (mojang.status === 404 || mojang.status === 204 || (mojang.status === 200 && !mojang.data?.id)) {
      return fout(404, `Geen Minecraft-account gevonden met de naam ${naam}.`);
    }
    if (mojang.status !== 200) return fout(502, "Mojang antwoordt niet; probeer het zo nog eens.");
    const uuid = mojang.data.id;

    const sleutel = process.env.HYPIXEL_API_KEY;
    const r = sleutel ? await viaHypixel(uuid, profielId, sleutel) : await viaSoopy(uuid, profielId);
    if (r.fout) return fout(r.fout[0], r.fout[1]);
    if (r.geen) return fout(404, `${mojang.data.name} heeft geen SkyBlock-profiel.`);

    return Response.json({ naam: mojang.data.name, ...r }, { headers: { "Cache-Control": `private, max-age=${CACHE_SECONDEN}` } });
  } catch {
    return fout(502, "Ophalen mislukt; probeer het zo nog eens.");
  }
}
