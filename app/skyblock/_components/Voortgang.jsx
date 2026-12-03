"use client";

import { useCallback, useEffect, useState } from "react";
import { KUUDRA, SKILLS, SLAYERS, legeVoortgang, romeins } from "@/lib/skyblock/regels.mjs";
import { voegSamen } from "@/lib/skyblock/speler.mjs";
import { Opslagstatus } from "./sync";

// De gids is voor één speler; zijn levels worden bij het openen opgehaald
export const SPELER = "biervantap";

const ONTBREEKT_TEKST = {
  skills: "skills staan in-game niet open voor de API (SkyBlock Menu → Settings → API Settings)",
  hunting: "Hunting",
  hotm: "HotM",
  dungeons: "Catacombs en floors",
  kuudra: "Kuudra",
  garden: "Garden",
};

/**
 * Haalt bij het openen de voortgang van SPELER op via /api/skyblock/speler en legt die over de
 * bestaande voortgang heen. Velden die de bron niet kent, blijven zoals je ze zelf invulde.
 */
export function useOphalen(wijzig, start = true) {
  const [bezig, zetBezig] = useState(false);
  const [melding, zetMelding] = useState(null);
  const [profielen, zetProfielen] = useState([]);
  const [profielId, zetProfielId] = useState("");

  const haal = useCallback(
    async (profiel = "") => {
      zetBezig(true);
      try {
        const query = new URLSearchParams({ naam: SPELER, ...(profiel ? { profiel } : {}) });
        const antwoord = await fetch(`/api/skyblock/speler?${query}`);
        const data = await antwoord.json().catch(() => ({}));
        if (!antwoord.ok) {
          zetMelding({ soort: "fout", tekst: data.fout || "Ophalen mislukt." });
          return;
        }
        wijzig((oud) => voegSamen(oud, data.deel));
        zetProfielen(data.profielen);
        zetProfielId(data.profiel.id);
        const skillsDicht = data.ontbreekt?.includes("skills");
        const zelf = (data.ontbreekt || []).filter((o) => o !== "skills").map((o) => ONTBREEKT_TEKST[o]);
        const tijd = new Intl.DateTimeFormat("nl-NL", { hour: "2-digit", minute: "2-digit" }).format(new Date());
        zetMelding({
          soort: skillsDicht ? "let-op" : "ok",
          tekst: `Profiel ${data.profiel.naam} · bijgewerkt ${tijd}`,
          let: skillsDicht ? `Let op: ${ONTBREEKT_TEKST.skills}.` : null,
          zelf: zelf.length ? `Zelf invullen: ${zelf.join(", ")}` : null,
        });
      } catch {
        zetMelding({ soort: "fout", tekst: "Geen verbinding; je ingevulde levels blijven staan." });
      } finally {
        zetBezig(false);
      }
    },
    [wijzig],
  );

  useEffect(() => {
    if (start) haal();
  }, [haal, start]);

  return { bezig, melding, profielen, profielId, haal, kiesProfiel: (id) => (zetProfielId(id), haal(id)) };
}

function Getal({ label, waarde, max, wijzig }) {
  return (
    <label className="sb-veld">
      <span>{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        value={waarde}
        onChange={(e) => {
          const n = Math.round(Number(e.target.value));
          wijzig(Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0);
        }}
        onFocus={(e) => e.target.select()}
      />
    </label>
  );
}

function Keuze({ label, waarde, opties, wijzig }) {
  return (
    <label className="sb-veld">
      <span>{label}</span>
      <select value={waarde} onChange={(e) => wijzig(Number(e.target.value))}>
        {opties.map((o, i) => (
          <option key={o} value={i}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Voortgang({ voortgang: v, wijzig, ophalen, sync }) {
  const [open, zetOpen] = useState(false);
  const zet = (pad, waarde) =>
    wijzig((oud) => {
      const nieuw = structuredClone(oud);
      if (pad.length === 2) nieuw[pad[0]][pad[1]] = waarde;
      else nieuw[pad[0]] = waarde;
      return nieuw;
    });

  const floors = ["Geen", ...Array.from({ length: 7 }, (_, i) => `Floor ${romeins(i + 1)}`)];
  const mm = ["Geen", ...Array.from({ length: 7 }, (_, i) => `M${i + 1}`)];
  const { bezig, melding, profielen, profielId, haal, kiesProfiel } = ophalen;

  return (
    <section className="sb-profiel" aria-label="Jouw levels">
      <div className="sb-profiel-regel">
        <p>
          <strong>{SPELER}</strong>{" "}
          <span className="sb-zacht" role="status">
            {bezig ? "levels ophalen…" : melding?.soort === "fout" ? melding.tekst : melding?.tekst || ""}
          </span>
        </p>
        <div className="sb-profiel-acties">
          <button type="button" className="sb-tekstknop" disabled={bezig} onClick={() => haal(profielId)}>
            Vernieuwen
          </button>
          <button type="button" className="sb-tekstknop" aria-expanded={open} onClick={() => zetOpen(!open)}>
            {open ? "Klaar" : "Levels aanpassen"}
          </button>
        </div>
      </div>

      {open ? (
        <div className="sb-profiel-paneel">
          <Opslagstatus sync={sync} />
          {melding?.let || melding?.zelf ? <p className="sb-profiel-noot">{[melding.let, melding.zelf].filter(Boolean).join(" ")}</p> : null}
          {profielen.length > 1 ? (
            <label className="sb-veld sb-veld-profiel">
              <span>Profiel</span>
              <select value={profielId} disabled={bezig} onChange={(e) => kiesProfiel(e.target.value)}>
                {profielen.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.naam}
                    {p.geselecteerd ? " (actief)" : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="sb-voortgang-velden">
            <fieldset>
              <legend>Skills</legend>
              {SKILLS.map((s) => (
                <Getal key={s.id} label={s.naam} waarde={v.skills[s.id]} max={s.max} wijzig={(n) => zet(["skills", s.id], n)} />
              ))}
            </fieldset>
            <fieldset>
              <legend>Mining, Garden en Kuudra</legend>
              <Getal label="HotM-tier" waarde={v.hotm} max={10} wijzig={(n) => zet(["hotm"], n)} />
              <Getal label="Garden-level" waarde={v.garden} max={15} wijzig={(n) => zet(["garden"], n)} />
              <Keuze label="Kuudra-tier" waarde={v.kuudra} opties={KUUDRA} wijzig={(n) => zet(["kuudra"], n)} />
            </fieldset>
            <fieldset>
              <legend>Dungeons</legend>
              <Getal label="Catacombs" waarde={v.cata} max={50} wijzig={(n) => zet(["cata"], n)} />
              <Keuze label="Hoogste floor" waarde={v.floor} opties={floors} wijzig={(n) => zet(["floor"], n)} />
              <Keuze label="Master Mode" waarde={v.mm} opties={mm} wijzig={(n) => zet(["mm"], n)} />
            </fieldset>
            <fieldset>
              <legend>Slayers</legend>
              {SLAYERS.map((s) => (
                <Getal key={s.id} label={s.naam} waarde={v.slayer[s.id]} max={s.max || 9} wijzig={(n) => zet(["slayer", s.id], n)} />
              ))}
            </fieldset>
          </div>
          <p className="sb-profiel-noot">
            <button type="button" className="sb-tekstknop" onClick={() => wijzig(legeVoortgang())}>
              Alles op 0
            </button>
          </p>
        </div>
      ) : null}
    </section>
  );
}
