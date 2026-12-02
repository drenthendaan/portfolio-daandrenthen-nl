"use client";

import { useEffect, useRef, useState } from "react";
import { voldoet } from "@/lib/skyblock/regels.mjs";
import ItemKnop from "./ItemKnop";
import { EIS_SOORT, RARITY_NAAM, bronRegel, eisLabel, statNaam, statWaarde, wikiUrl } from "./opmaak";

// Details per spoor als losse, statische chunks: pas laden als je een item opent
const LADERS = {
  combat: () => import("@/data/skyblock/details/combat.json"),
  slayers: () => import("@/data/skyblock/details/slayers.json"),
  dungeons: () => import("@/data/skyblock/details/dungeons.json"),
  mining: () => import("@/data/skyblock/details/mining.json"),
  farming: () => import("@/data/skyblock/details/farming.json"),
  foraging: () => import("@/data/skyblock/details/foraging.json"),
  fishing: () => import("@/data/skyblock/details/fishing.json"),
  hunting: () => import("@/data/skyblock/details/hunting.json"),
  accessoires: () => import("@/data/skyblock/details/accessoires.json"),
};
const cache = new Map();
function laadDetails(spoor) {
  if (!cache.has(spoor)) cache.set(spoor, LADERS[spoor]().then((m) => m.default));
  return cache.get(spoor);
}

const FASE_NAAM = {
  STARTER: "Starter",
  AMATEUR: "Amateur",
  SKILLED: "Skilled",
  INTERMEDIATE: "Intermediate",
  EXPERT: "Expert",
  PROFESSIONAL: "Professional",
  MASTER: "Master",
};

const naamZonderCoins = (n) => (n === "SKYBLOCK_COIN" ? "Coins" : n);

/** Volledig upgradepad door een item heen: eerst terug naar de basis, dan vooruit. */
function upgradePad(item, items) {
  const terug = [];
  let cur = item;
  const gezien = new Set([item.id]);
  while (cur.van?.length) {
    const vorige = items.get(cur.van[0]);
    if (!vorige || gezien.has(vorige.id)) break;
    gezien.add(vorige.id);
    terug.unshift(vorige);
    cur = vorige;
  }
  const vooruit = [];
  cur = item;
  while (cur.naar?.length === 1) {
    const volgende = items.get(cur.naar[0]);
    if (!volgende || gezien.has(volgende.id)) break;
    gezien.add(volgende.id);
    vooruit.push(volgende);
    cur = volgende;
  }
  const vertakking = cur.naar?.length > 1 ? cur.naar.map((id) => items.get(id)).filter(Boolean) : [];
  return { terug, vooruit, vertakking };
}

function Sluitknop({ onClick }) {
  return (
    <button type="button" className="sb-sluit" onClick={onClick} aria-label="Sluiten">
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M3.5 3.5l9 9m0-9l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </svg>
    </button>
  );
}

export default function Detail({ item, items, voortgang, geladen, sluit, openItem }) {
  const dialoog = useRef(null);
  const [details, zetDetails] = useState(null);
  const [fout, zetFout] = useState(false);

  useEffect(() => {
    const d = dialoog.current;
    if (!d) return;
    if (item && !d.open) d.showModal();
    if (!item && d.open) d.close();
  }, [item]);

  useEffect(() => {
    if (!item) return;
    let actief = true;
    zetDetails(null);
    zetFout(false);
    laadDetails(item.spoor)
      .then((alles) => actief && zetDetails(alles[item.id] || {}))
      .catch(() => actief && zetFout(true));
    dialoog.current?.querySelector(".sb-detail-inhoud")?.scrollTo({ top: 0 });
    return () => {
      actief = false;
    };
  }, [item]);

  const eisen = item?.eisen || [];
  const pad = item ? upgradePad(item, items) : null;

  return (
    <dialog
      ref={dialoog}
      className="sb-detail"
      aria-labelledby="sb-detail-titel"
      onClose={sluit}
      onClick={(e) => {
        // Klik op de achtergrond sluit het paneel
        if (e.target === dialoog.current) sluit();
      }}
    >
      {item ? (
        <div className="sb-detail-inhoud" data-rarity={item.rarity}>
          <header className="sb-detail-kop">
            <div>
              <p className="sb-detail-soort">
                <span className="sb-rarity">{RARITY_NAAM[item.rarity] || item.rarity}</span> {item.soort}
              </p>
              <h2 id="sb-detail-titel">{item.naam}</h2>
            </div>
            <Sluitknop onClick={sluit} />
          </header>

          <section>
            <h3>Eisen</h3>
            {eisen.length ? (
              <ul className="sb-eisenlijst">
                {eisen.map((e, i) => {
                  const ok = geladen && e.soort !== "recept" ? voldoet(e, voortgang) : null;
                  const teken = ok === true ? "Gehaald" : ok === false ? "Nog niet" : e.soort === "recept" ? "Recept" : "Zelf controleren";
                  return (
                    <li key={i} data-ok={ok === null ? undefined : String(ok)}>
                      <span className="sb-eis-teken">{teken}</span>
                      <span>
                        <strong>{eisLabel(e)}</strong> <span className="sb-zacht">{EIS_SOORT[e.soort]}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="sb-zacht">Geen eis in de data: bruikbaar zodra je het hebt.</p>
            )}
          </section>

          {fout ? <p className="sb-zacht">Details konden niet geladen worden.</p> : null}
          {!details && !fout ? <p className="sb-zacht sb-laden">Laden…</p> : null}

          {details ? (
            <>
              <section>
                <h3>Hoe kom je eraan</h3>
                <p>{details.uitleg?.hoe}</p>
              </section>
              <section>
                <h3>Waarom</h3>
                <p>{details.uitleg?.waarom}</p>
                {details.notitie ? <p className="sb-notitie">{details.notitie}</p> : null}
              </section>
            </>
          ) : null}

          {pad && (pad.terug.length || pad.vooruit.length || pad.vertakking.length) ? (
            <section>
              <h3>Upgradepad</h3>
              <ol className="sb-keten sb-keten-detail">
                {[...pad.terug, item, ...pad.vooruit].map((p, i) => (
                  <li key={p.id}>
                    {i > 0 ? (
                      <span className="sb-pijl" aria-hidden="true">
                        →
                      </span>
                    ) : null}
                    {p.id === item.id ? (
                      <span className="sb-item sb-item-huidig" data-rarity={p.rarity} aria-current="true">
                        <span className="sb-markering" aria-hidden="true" />
                        <span className="sb-item-naam">{p.naam}</span>
                      </span>
                    ) : (
                      <ItemKnop item={p} voortgang={voortgang} geladen={geladen} openItem={openItem} />
                    )}
                  </li>
                ))}
              </ol>
              {pad.vertakking.length ? (
                <p className="sb-vertakking">
                  Splitst daarna in:{" "}
                  {pad.vertakking.map((v) => (
                    <ItemKnop key={v.id} item={v} voortgang={voortgang} geladen={geladen} openItem={openItem} />
                  ))}
                </p>
              ) : null}
            </section>
          ) : null}

          {details?.stats ? (
            <section>
              <h3>{item.stukken ? "Stats (volledige set)" : item.slot === "pet" ? "Stats op level 100" : "Stats"}</h3>
              <dl className="sb-stats">
                {Object.entries(details.stats).map(([s, w]) => (
                  <div key={s}>
                    <dt>{statNaam(s)}</dt>
                    <dd data-negatief={w < 0 || undefined}>{statWaarde(s, w)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {details?.bonussen?.length || details?.abilities?.length ? (
            <section>
              <h3>In de game</h3>
              <div className="sb-ingame">
                {[...(details.bonussen || []), ...(details.abilities || [])].map((b, i) => (
                  <div key={i}>
                    <p className="sb-ingame-naam">
                      {b.soort ? <span className="sb-zacht">{b.soort}: </span> : item.slot === "pet" ? null : b.naam !== "Effect" ? <span className="sb-zacht">Ability: </span> : null}
                      {b.naam}
                    </p>
                    {b.tekst ? <p lang="en">{b.tekst}</p> : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {details?.stukken ? (
            <section>
              <h3>Stukken</h3>
              <ul className="sb-stukken">
                {details.stukken.map((s) => (
                  <li key={s.id}>
                    {s.naam} <span className="sb-zacht">{s.soort}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {details?.rarities ? (
            <section>
              <h3>Rarities</h3>
              <p>{details.rarities.map((r) => RARITY_NAAM[r]).join(", ")}</p>
            </section>
          ) : null}

          {details?.bronnen?.length ? (
            <section>
              <h3>Alle bronnen</h3>
              <dl className="sb-bronnen">
                {details.bronnen.map((b, i) => {
                  const r = bronRegel(b, naamZonderCoins);
                  return r ? (
                    <div key={i}>
                      <dt>{r.soort}</dt>
                      <dd>{r.tekst}</dd>
                    </div>
                  ) : null;
                })}
              </dl>
            </section>
          ) : null}

          <footer className="sb-detail-voet">
            {item.fase ? (
              <p className="sb-zacht">
                {details?.faseBron ? "Fase" : "Museum-fase"}: {FASE_NAAM[item.fase]}
                {details?.faseBron === "eis" ? " (afgeleid van de eisen)" : details?.faseBron === "pad" ? " (afgeleid van het upgradepad)" : ""}
              </p>
            ) : null}
            {details?.wiki ? (
              <a href={wikiUrl(details.wiki)} target="_blank" rel="noopener noreferrer">
                Op de wiki
                <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
                  <path d="M4 2h6v6M10 2L3 9" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
                </svg>
                <span className="sb-verborgen"> (opent in een nieuw tabblad)</span>
              </a>
            ) : null}
          </footer>
        </div>
      ) : null}
    </dialog>
  );
}
