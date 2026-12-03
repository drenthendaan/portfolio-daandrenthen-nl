"use client";

import { volgendeUpgrade } from "@/lib/skyblock/regels.mjs";
import { mistLabel } from "./opmaak";
import { SLOT_NAAM } from "./Ladder";
import { relevanteLevels } from "./levels";

/** Startpagina: per skill je level en de eerstvolgende upgrade. Eén regel per skill. */
export default function Overzicht({ sporen, items, voortgang, geladen, kiesSpoor, toonAlles, fairy }) {
  return (
    <div className="sb-overzicht">
      <ul className="sb-skills">
        {sporen
          .filter((s) => s.id !== "accessoires")
          .map((spoor) => {
            const v = geladen ? volgendeUpgrade(spoor, items, voortgang) : null;
            const naam = v ? v.trede.items.map((i) => i.naam).join(v.trede.of ? " of " : ", ") : null;
            return (
              <li key={spoor.id}>
                <button type="button" className="sb-skill" onClick={() => kiesSpoor(spoor.id)}>
                  <span className="sb-skill-kop">
                    <span className="sb-skill-naam">{spoor.naam}</span>
                    <span className="sb-skill-level">{relevanteLevels(spoor.id, voortgang)}</span>
                  </span>
                  <span className="sb-skill-volgende">
                    {!geladen ? (
                      <span className="sb-zacht">…</span>
                    ) : v ? (
                      <>
                        <span className="sb-zacht">
                          Volgende {SLOT_NAAM[v.slot].toLowerCase()}
                          {v.groep ? ` (${v.groep})` : ""}:
                        </span>{" "}
                        <span className="sb-skill-item" data-rarity={v.trede.items.at(-1).rarity}>
                          {naam}
                        </span>
                        {v.trede.mist.length ? <span className="sb-skill-eis"> · {mistLabel(v.trede)}</span> : null}
                      </>
                    ) : (
                      <span className="sb-zacht">Klaar</span>
                    )}
                  </span>
                  <span className="sb-pijltje" aria-hidden="true">
                    →
                  </span>
                </button>
              </li>
            );
          })}
        <li>
          <button type="button" className="sb-skill" onClick={fairy.open}>
            <span className="sb-skill-kop">
              <span className="sb-skill-naam">Fairy Souls</span>
              <span className="sb-skill-level">{geladen ? `${fairy.aantal} / ${fairy.totaal}` : "…"}</span>
            </span>
                        <span className="sb-pijltje" aria-hidden="true">
              →
            </span>
          </button>
        </li>
      </ul>
      <p className="sb-meer-links">
        <button type="button" className="sb-tekstknop" onClick={() => toonAlles("accessoires")}>
          Accessoires
        </button>
        <span aria-hidden="true"> · </span>
        <button type="button" className="sb-tekstknop" onClick={() => toonAlles("")}>
          Alle {items.size} items doorzoeken
        </button>
      </p>
    </div>
  );
}
