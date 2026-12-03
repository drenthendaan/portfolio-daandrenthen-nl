"use client";

import { useEffect, useRef, useState } from "react";
import { leesVoortgang } from "@/lib/skyblock/regels.mjs";

/**
 * Houdt voortgang en afgevinkte Fairy Soul-eilanden gelijk met de database (/api/skyblock/opslag),
 * zodat ze op elk apparaat hetzelfde zijn. Zonder token: iedereen met de link mag dit aanpassen.
 *
 * status: "laden" | "opgeslagen" | "bezig" | "fout"
 */
export function useSync({ geladen, voortgang, zetVoortgang, fairy, zetFairy }) {
  const [status, zetStatus] = useState("laden");
  const [klaar, zetKlaar] = useState(false);
  const timer = useRef(null);

  // 1. Na het laden uit de browser: wat er in de database staat erbij halen
  useEffect(() => {
    if (!geladen) return;
    let actief = true;
    fetch("/api/skyblock/opslag", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!actief || !data) return;
        if (data.voortgang) zetVoortgang(leesVoortgang(data.voortgang));
        // De database is de bron; alleen als die nog leeg is, wordt wat lokaal staat de beginstand
        zetFairy((oud) => (data.fairy?.length || !oud.size ? new Set(data.fairy || []) : oud));
      })
      .catch(() => {})
      .finally(() => actief && zetKlaar(true));
    return () => {
      actief = false;
    };
  }, [geladen, zetVoortgang, zetFairy]);

  // 2. Daarna elke wijziging wegschrijven (even wachten, zodat snel klikken één verzoek wordt)
  useEffect(() => {
    if (!klaar) return;
    zetStatus("bezig");
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const antwoord = await fetch("/api/skyblock/opslag", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ voortgang, fairy: [...fairy] }),
        });
        zetStatus(antwoord.ok ? "opgeslagen" : "fout");
      } catch {
        zetStatus("fout");
      }
    }, 700);
    return () => clearTimeout(timer.current);
  }, [klaar, voortgang, fairy]);

  return { status, klaar };
}

/** Alleen iets tonen als opslaan misgaat; als het goed gaat is stilte genoeg. */
export function Opslagstatus({ sync }) {
  if (sync.status !== "fout") return null;
  return <p className="sb-opslag" data-status="fout">Opslaan mislukt; je wijzigingen staan alleen op dit apparaat.</p>;
}
