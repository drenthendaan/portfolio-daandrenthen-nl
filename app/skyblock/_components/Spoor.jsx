"use client";

import { ladders } from "@/lib/skyblock/regels.mjs";
import Ladder, { EQUIPMENT_SLOTS, SLOT_VOLGORDE } from "./Ladder";
import { relevanteLevels } from "./levels";

/** Pets hebben geen eisen: een overzicht van vroeg naar endgame, met waar elke pet goed voor is. */
function Pets({ pets, items, openItem }) {
  if (!pets?.length) return null;
  return (
    <section className="sb-ladder sb-pets">
      <h3>Pets</h3>
      <ol>
        {pets.map(({ id, rol }) => {
          const item = items.get(id);
          if (!item) return null;
          return (
            <li key={id} className="sb-pet">
              <span className="sb-trede-punt" data-rarity={item.rarity} aria-hidden="true" />
              <button type="button" className="sb-naam" data-rarity={item.rarity} onClick={() => openItem(id)}>
                {item.naam.replace(/ Pet$/, "")}
              </button>
              <span className="sb-pet-rol">{rol}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Eén skill: per slot een ladder met waar je nu staat en wat je volgende stap is. */
export default function Spoor({ spoor, items, voortgang, geladen, openItem, terug, toonAlles }) {
  const lijst = geladen ? ladders(spoor, items, voortgang) : [];
  if (!spoor.onafhankelijk) lijst.sort((a, b) => SLOT_VOLGORDE.indexOf(a.slot) - SLOT_VOLGORDE.indexOf(b.slot));

  // Equipment (vier slots) als één blok met vier kleine ladders; per slayer-boss blijft het per boss
  const blokken = [];
  for (const l of lijst) {
    const vorige = blokken.at(-1);
    if (EQUIPMENT_SLOTS.has(l.slot) && vorige?.equipment && vorige.groep === l.groep) vorige.ladders.push(l);
    else if (EQUIPMENT_SLOTS.has(l.slot)) blokken.push({ equipment: true, groep: l.groep, ladders: [l] });
    else blokken.push({ ladder: l });
  }

  return (
    <div className="sb-spoor">
      <button type="button" className="sb-terug" onClick={terug}>
        ← Overzicht
      </button>
      <h2 className="sb-spoor-titel">{spoor.naam}</h2>
      <p className="sb-spoor-levels">{relevanteLevels(spoor.id, voortgang)}</p>
      <p className="sb-intro">{spoor.intro}</p>

      {!geladen ? <p className="sb-zacht">Laden…</p> : null}
      <div className="sb-ladders">
        {blokken.map((b, i) =>
          b.equipment ? (
            <section key={`eq-${b.groep || ""}-${i}`} className="sb-equipment">
              <h3>
                Equipment
                {b.groep ? <span className="sb-zacht"> · {b.groep}</span> : null}
              </h3>
              <div className="sb-equipment-raster">
                {b.ladders.map((l) => (
                  <Ladder key={l.slot} ladder={{ ...l, groep: undefined }} openItem={openItem} klein />
                ))}
              </div>
            </section>
          ) : (
            <Ladder key={`${b.ladder.groep || ""}-${b.ladder.slot}`} ladder={b.ladder} openItem={openItem} />
          ),
        )}
        <Pets pets={spoor.pets} items={items} openItem={openItem} />
      </div>

      <p className="sb-meer-links">
        <button type="button" className="sb-tekstknop" onClick={() => toonAlles(spoor.id)}>
          Andere opties en alle items in {spoor.naam}
        </button>
      </p>
    </div>
  );
}
