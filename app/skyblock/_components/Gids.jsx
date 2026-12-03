"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { legeVoortgang, leesVoortgang } from "@/lib/skyblock/regels.mjs";
import Voortgang, { useOphalen } from "./Voortgang";
import Overzicht from "./Overzicht";
import Spoor from "./Spoor";
import Catalogus from "./Catalogus";
import Detail from "./Detail";
import FairySouls, { bewaarGevonden, leesGevonden } from "./FairySouls";
import { useSync } from "./sync";

const OPSLAG = "skyblock-gids:voortgang:v1";

/** Weergave uit de hash: "" = overzicht, "#mining" = een skill, "#alles" of "#alles/mining" = catalogus. */
function leesHash(sporen) {
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash === "alles" || hash.startsWith("alles/")) return { weergave: "alles", filter: hash.split("/")[1] || "" };
  if (hash === "fairy-souls") return { weergave: "fairy-souls", filter: "" };
  if (sporen.some((s) => s.id === hash)) return { weergave: hash, filter: "" };
  return { weergave: "overzicht", filter: "" };
}

/**
 * @param {{ data: { sporen: any[], slots: { id: string, naam: string }[], items: any[] }, fairyTotaal: number, fairyEilanden: { id: string, aantal: number }[] }} props
 */
export default function Gids({ data, fairyTotaal, fairyEilanden }) {
  const items = useMemo(() => new Map(data.items.map((i) => [i.id, i])), [data]);
  const slotNaam = useMemo(() => Object.fromEntries(data.slots.map((s) => [s.id, s.naam])), [data]);
  const [voortgang, zetVoortgang] = useState(legeVoortgang);
  const [geladen, zetGeladen] = useState(false);
  const [weergave, zetWeergave] = useState({ weergave: "overzicht", filter: "" });
  const [openId, zetOpenId] = useState(null);
  const [fairy, zetFairy] = useState(() => new Set());
  // Volgorde: browser → database → Soopy, zodat verse skills niet door oudere opgeslagen waarden worden overschreven
  const sync = useSync({ geladen, voortgang, zetVoortgang, fairy, zetFairy });
  const ophalen = useOphalen(zetVoortgang, sync.klaar);

  // Voortgang en weergave pas in de browser ophalen (localStorage en de hash bestaan alleen daar).
  // Het automatisch ophalen komt later binnen (netwerk) en legt zich hier overheen.
  useEffect(() => {
    try {
      const ruw = localStorage.getItem(OPSLAG);
      if (ruw) zetVoortgang(leesVoortgang(JSON.parse(ruw)));
    } catch {
      // Geen opslag beschikbaar: dan begint de gids op 0 en vult het ophalen aan
    }
    zetFairy(leesGevonden());
    const bijHash = () => zetWeergave(leesHash(data.sporen));
    bijHash();
    window.addEventListener("hashchange", bijHash);
    zetGeladen(true);
    return () => window.removeEventListener("hashchange", bijHash);
  }, [data]);

  useEffect(() => {
    if (geladen) bewaarGevonden(fairy);
  }, [fairy, geladen]);

  const zetEiland = useCallback((id, af) => {
    zetFairy((oud) => {
      const nieuw = new Set(oud);
      if (af) nieuw.add(id);
      else nieuw.delete(id);
      return nieuw;
    });
  }, []);
  const fairyAantal = fairyEilanden.filter((e) => fairy.has(e.id)).reduce((n, e) => n + e.aantal, 0);

  useEffect(() => {
    if (!geladen) return;
    try {
      localStorage.setItem(OPSLAG, JSON.stringify(voortgang));
    } catch {
      // Opslaan lukt niet; de pagina werkt gewoon door
    }
  }, [voortgang, geladen]);

  // Navigeren via de hash, zodat de terugknop van de browser werkt
  const ga = useCallback((hash) => {
    if (hash) location.hash = hash;
    else history.pushState(null, "", location.pathname);
    zetWeergave(leesHash(data.sporen));
    window.scrollTo({ top: 0 });
  }, [data]);

  const spoor = data.sporen.find((s) => s.id === weergave.weergave);

  return (
    <div className="sb-gids" data-geladen={geladen ? "ja" : "nee"}>
      <Voortgang voortgang={voortgang} wijzig={zetVoortgang} ophalen={ophalen} sync={sync} />

      <div className="sb-paneel" key={`${weergave.weergave}/${weergave.filter}`}>
        {weergave.weergave === "fairy-souls" ? (
          <FairySouls terug={() => ga("")} gevonden={fairy} zet={zetEiland} sync={sync} />
        ) : weergave.weergave === "alles" ? (
          <>
            <button type="button" className="sb-terug" onClick={() => ga(weergave.filter && weergave.filter !== "accessoires" ? weergave.filter : "")}>
              ← {weergave.filter && weergave.filter !== "accessoires" ? "Terug" : "Overzicht"}
            </button>
            <h2 className="sb-spoor-titel">{weergave.filter === "accessoires" ? "Accessoires" : "Alle items"}</h2>
            <Catalogus
              data={data}
              beginSpoor={weergave.filter}
              items={items}
              slotNaam={slotNaam}
              voortgang={voortgang}
              geladen={geladen}
              openItem={zetOpenId}
            />
          </>
        ) : spoor ? (
          <Spoor
            spoor={spoor}
            items={items}
            voortgang={voortgang}
            geladen={geladen}
            openItem={zetOpenId}
            terug={() => ga("")}
            toonAlles={(id) => ga(`alles/${id}`)}
          />
        ) : (
          <Overzicht
            sporen={data.sporen}
            items={items}
            voortgang={voortgang}
            geladen={geladen}
            kiesSpoor={(id) => ga(id)}
            fairy={{ aantal: fairyAantal, totaal: fairyTotaal, open: () => ga("fairy-souls") }}
            toonAlles={(id) => ga(id ? `alles/${id}` : "alles")}
          />
        )}
      </div>

      <Detail item={openId ? items.get(openId) : null} items={items} voortgang={voortgang} geladen={geladen} sluit={() => zetOpenId(null)} openItem={zetOpenId} />
    </div>
  );
}
