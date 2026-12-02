"use client";

import { status } from "@/lib/skyblock/regels.mjs";
import { RARITY_NAAM } from "./opmaak";

const STATUS_TEKST = { ja: "kun je gebruiken", nee: "nog niet bruikbaar", controleer: "controleer de eisen zelf" };

/** Klikbare itemnaam met rarity-markering en status. */
export default function ItemKnop({ item, voortgang, geladen, openItem, toonKern = false, extra = null, accent = false }) {
  const st = geladen ? status(item, voortgang) : null;
  return (
    <button
      type="button"
      className="sb-item"
      data-rarity={item.rarity}
      data-status={st || undefined}
      data-accent={accent || undefined}
      onClick={() => openItem(item.id)}
      aria-label={`${item.naam}, ${RARITY_NAAM[item.rarity] || item.rarity}${st ? `, ${STATUS_TEKST[st]}` : ""}`}
    >
      <span className="sb-markering" aria-hidden="true" />
      <span className="sb-item-tekst">
        <span className="sb-item-naam">{item.naam}</span>
        {toonKern && item.kern?.length ? <span className="sb-item-kern">{item.kern.join(" · ")}</span> : null}
        {extra}
      </span>
    </button>
  );
}
