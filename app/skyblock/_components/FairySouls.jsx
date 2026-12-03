"use client";

import { useEffect, useState } from "react";
import { Opslagstatus } from "./sync";

export const FAIRY_OPSLAG = "skyblock-gids:fairy-eilanden:v1";

/** Afgevinkte eilanden uit de browser; leeg als opslag niet werkt. */
export function leesGevonden() {
  try {
    const ruw = JSON.parse(localStorage.getItem(FAIRY_OPSLAG) || "[]");
    return new Set(Array.isArray(ruw) ? ruw.filter((x) => typeof x === "string" && /^[a-z0-9-]+$/.test(x)) : []);
  } catch {
    return new Set();
  }
}

export function bewaarGevonden(gevonden) {
  try {
    localStorage.setItem(FAIRY_OPSLAG, JSON.stringify([...gevonden]));
  } catch {
    // Opslaan in de browser lukt niet; de database houdt het wel bij
  }
}

function Eiland({ eiland, af, zet }) {
  const [open, zetOpen] = useState(false);
  return (
    <li className="sb-fs-eiland" data-klaar={af || undefined}>
      <div className="sb-fs-rij">
        <label>
          <input type="checkbox" checked={af} onChange={() => zet(eiland.id, !af)} />
          <span className="sb-fs-naam">{eiland.naam}</span>
        </label>
        <span className="sb-fs-teller">{eiland.souls.length}</span>
        <button type="button" className="sb-tekstknop sb-fs-toon" aria-expanded={open} onClick={() => zetOpen(!open)}>
          {open ? "Verberg locaties" : "Locaties"}
        </button>
      </div>
      {open ? (
        <ol className="sb-fs-locaties">
          {eiland.souls.map((s) => (
            <li key={s.nr}>
              <span className="sb-fs-beschrijving" lang={eiland.id === "overig" ? "nl" : "en"}>
                {s.beschrijving || s.plek}
              </span>
              <span className="sb-fs-meta">
                {Number.isFinite(s.x) ? (
                  <code>
                    {s.x}, {s.y}, {s.z}
                  </code>
                ) : null}
                {s.plek && s.beschrijving ? <span>{s.plek}</span> : null}
                {s.lopend === false ? <span>niet lopend</span> : null}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}

/** Fairy Souls per eiland: vink een eiland af als je daar alle souls hebt. */
export default function FairySouls({ terug, gevonden, zet, sync }) {
  const [data, zetData] = useState(null);

  useEffect(() => {
    import("@/data/skyblock/fairy-souls.json").then((m) => zetData(m.default));
  }, []);

  const aantal = data ? data.eilanden.filter((e) => gevonden.has(e.id)).reduce((n, e) => n + e.souls.length, 0) : 0;

  return (
    <div className="sb-spoor">
      <button type="button" className="sb-terug" onClick={terug}>
        ← Overzicht
      </button>
      <h2 className="sb-spoor-titel">Fairy Souls</h2>
      <p className="sb-spoor-levels">{data ? `${aantal} / ${data.totaal}` : "…"}</p>
      <Opslagstatus sync={sync} />
      {data ? (
        <ul className="sb-fs-lijst">
          {data.eilanden.map((e) => (
            <Eiland key={e.id} eiland={e} af={gevonden.has(e.id)} zet={zet} />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
