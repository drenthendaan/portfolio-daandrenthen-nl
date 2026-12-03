// Opslag van de SkyBlock-gids (afgevinkte eilanden voor Fairy Souls en handmatige levels), gedeeld
// tussen apparaten. Bewust zonder token: iedereen met de link mag dit aanpassen. De invoer wordt wel
// streng gecontroleerd (alleen eiland-id's en begrensde levels).
import { getRedis } from "@/lib/kv";
import { OPSLAG_KEY, controleerOpslag, leesOpslag } from "@/lib/skyblock/opslag.mjs";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const fout = (bericht, status) => Response.json({ fout: bericht }, { status, headers: NO_STORE });

export async function GET() {
  const redis = getRedis({ alleenLezen: true });
  if (!redis) return fout("Geen database ingesteld", 503);
  try {
    return Response.json(leesOpslag(await redis.hgetall(OPSLAG_KEY)), { headers: NO_STORE });
  } catch {
    return fout("Database niet bereikbaar", 502);
  }
}

export async function PUT(request) {
  const body = controleerOpslag(await request.json().catch(() => null));
  if (!body) return fout("Ongeldige gegevens", 400);
  const redis = getRedis();
  if (!redis) return fout("Geen database ingesteld", 503);
  try {
    const velden = {};
    if (body.fairy) velden.fairy = JSON.stringify(body.fairy);
    if (body.voortgang) velden.voortgang = JSON.stringify(body.voortgang);
    await redis.hset(OPSLAG_KEY, velden);
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch {
    return fout("Database niet bereikbaar", 502);
  }
}
