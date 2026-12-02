"use client";

import { useState } from "react";
import { mistLabel } from "./opmaak";

export const SLOT_NAAM = {
  wapen: "Wapen",
  gereedschap: "Tool",
  armor: "Armor",
  equipment: "Equipment",
  necklace: "Necklace",
  cloak: "Cloak",
  belt: "Belt",
  gloves: "Gloves / Bracelet",
  pet: "Pet",
  accessoire: "Accessoires",
  onderdeel: "Onderdelen",
  hulpmiddel: "Hulpmiddel",
};
export const SLOT_VOLGORDE = ["wapen", "gereedschap", "armor", "necklace", "cloak", "belt", "gloves", "equipment", "onderdeel", "hulpmiddel", "pet", "accessoire"];
export const EQUIPMENT_SLOTS = new Set(["necklace", "cloak", "belt", "gloves"]);

/**
 * Namen van een trede als klikbare stukjes. Bij een groep met hetzelfde eerste woord wordt dat niet herhaald:
 * "Mithril Necklace, Cloak, Belt en Gauntlet".
 */
export function TredeNamen({ items, openItem, of = false }) {
  const eerste = items.map((i) => i.naam.split(" ")[0]);
  const gedeeld = !of && items.length > 1 && eerste.every((w) => w === eerste[0]);
  return (
    <span className="sb-trede-namen">
      {items.map((item, i) => {
        const label = gedeeld && i > 0 ? item.naam.split(" ").slice(1).join(" ") : item.naam;
        const scheiding = i === 0 ? "" : i === items.length - 1 ? (of ? " of " : " en ") : ", ";
        return (
          <span key={item.id}>
            {scheiding}
            <button type="button" className="sb-naam" data-rarity={item.rarity} onClick={() => openItem(item.id)}>
              {label}
            </button>
          </span>
        );
      })}
    </span>
  );
}

const STAAT_LABEL = { nu: "Nu", volgende: "Volgende" };

function Trede({ trede, openItem }) {
  const { items, staat, mist } = trede;
  return (
    <li className="sb-trede" data-staat={staat}>
      <span className="sb-trede-staat">{STAAT_LABEL[staat] || ""}</span>
      <span className="sb-trede-punt" data-rarity={items.at(-1).rarity} aria-hidden="true" />
      <TredeNamen items={items} openItem={openItem} of={trede.of} />
      {staat === "volgende" || staat === "later" ? (
        <span className="sb-trede-eis" data-kan={!mist.length || undefined}>
          {mist.length ? mistLabel(trede) : staat === "volgende" ? "Kan al" : ""}
        </span>
      ) : null}
    </li>
  );
}

/** Eén slot als ladder: eerdere stappen en verre stappen ingeklapt, rond "nu" de volgende twee. */
export default function Ladder({ ladder, openItem, klein = false }) {
  const [alles, zetAlles] = useState(false);
  const { treden } = ladder;
  const nu = treden.findIndex((t) => t.staat === "nu");
  const volgende = treden.findIndex((t) => t.staat === "volgende");
  const begin = nu >= 0 ? nu : Math.max(0, volgende);
  const einde = volgende >= 0 ? Math.min(treden.length, volgende + 2) : treden.length;
  const zichtbaar = alles ? treden : treden.slice(begin, einde);
  const eerder = alles ? 0 : begin;
  const later = alles ? 0 : treden.length - einde;

  return (
    <section className="sb-ladder" data-klein={klein || undefined}>
      <h3>
        {SLOT_NAAM[ladder.slot]}
        {ladder.groep ? <span className="sb-zacht"> · {ladder.groep}</span> : null}
      </h3>
      {eerder ? (
        <button type="button" className="sb-inklap" onClick={() => zetAlles(true)}>
          {eerder} {eerder === 1 ? "eerdere stap" : "eerdere stappen"}
        </button>
      ) : null}
      <ol>
        {zichtbaar.map((t, i) => (
          <Trede key={i} trede={t} openItem={openItem} />
        ))}
      </ol>
      {later ? (
        <button type="button" className="sb-inklap" onClick={() => zetAlles(true)}>
          Nog {later} {later === 1 ? "stap" : "stappen"}, tot {treden.at(-1).items.at(-1).naam}
        </button>
      ) : alles && (begin > 0 || einde < treden.length) ? (
        <button type="button" className="sb-inklap" onClick={() => zetAlles(false)}>
          Minder tonen
        </button>
      ) : null}
    </section>
  );
}
