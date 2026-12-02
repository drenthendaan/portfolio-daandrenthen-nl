"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { status, voldoet, gebruikseisen } from "@/lib/skyblock/regels.mjs";
import ItemKnop from "./ItemKnop";
import { RARITY_NAAM, RARITY_VOLGORDE, eisLabel } from "./opmaak";

const PER_KEER = 60;

const normaliseer = (t) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export default function Catalogus({ data, beginSpoor = "", items, slotNaam, voortgang, geladen, openItem }) {
  const [zoek, zetZoek] = useState("");
  const [spoor, zetSpoor] = useState(beginSpoor);
  const [slot, zetSlot] = useState("");
  const [rarity, zetRarity] = useState("");
  const [filterStatus, zetFilterStatus] = useState("");
  const [sortering, zetSortering] = useState("voortgang");
  const [aantal, zetAantal] = useState(PER_KEER);
  const uitgesteld = useDeferredValue(zoek);

  const spoorNaam = useMemo(() => Object.fromEntries(data.sporen.map((s) => [s.id, s.naam])), [data]);
  const zoekIndex = useMemo(() => new Map(data.items.map((i) => [i.id, normaliseer(`${i.naam} ${i.soort}`)])), [data]);

  const resultaat = useMemo(() => {
    const termen = normaliseer(uitgesteld).split(" ").filter(Boolean);
    const lijst = data.items.filter((i) => {
      if (spoor && i.spoor !== spoor && !i.tags?.includes(spoor)) return false;
      if (slot && i.slot !== slot) return false;
      if (rarity && i.rarity !== rarity) return false;
      if (filterStatus && geladen) {
        const st = status(i, voortgang);
        if (filterStatus === "ja" && st === "nee") return false;
        if (filterStatus === "nee" && st !== "nee") return false;
      }
      if (termen.length) {
        const tekst = zoekIndex.get(i.id);
        if (!termen.every((t) => tekst.includes(t))) return false;
      }
      return true;
    });
    if (sortering === "naam") lijst.sort((a, b) => a.naam.localeCompare(b.naam, "nl"));
    if (sortering === "rarity") lijst.sort((a, b) => RARITY_VOLGORDE.indexOf(b.rarity) - RARITY_VOLGORDE.indexOf(a.rarity) || a.naam.localeCompare(b.naam, "nl"));
    return lijst;
  }, [data, uitgesteld, spoor, slot, rarity, filterStatus, sortering, geladen, voortgang, zoekIndex]);

  const zichtbaar = resultaat.slice(0, aantal);
  const wis = () => {
    zetZoek("");
    zetSpoor("");
    zetSlot("");
    zetRarity("");
    zetFilterStatus("");
    zetAantal(PER_KEER);
  };
  const filterActief = zoek || spoor || slot || rarity || filterStatus;

  return (
    <div className="sb-catalogus">
      <form className="sb-filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="sb-zoek">
          <span className="sb-verborgen">Zoek op naam</span>
          <input
            type="search"
            placeholder="Zoek op naam, bijv. Hyperion of drill"
            value={zoek}
            onChange={(e) => {
              zetZoek(e.target.value);
              zetAantal(PER_KEER);
            }}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <div className="sb-filterrij">
          <label>
            <span>Spoor</span>
            <select value={spoor} onChange={(e) => zetSpoor(e.target.value)}>
              <option value="">Alle</option>
              {data.sporen.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.naam}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Soort</span>
            <select value={slot} onChange={(e) => zetSlot(e.target.value)}>
              <option value="">Alle</option>
              {data.slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.naam}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Rarity</span>
            <select value={rarity} onChange={(e) => zetRarity(e.target.value)}>
              <option value="">Alle</option>
              {RARITY_VOLGORDE.map((r) => (
                <option key={r} value={r}>
                  {RARITY_NAAM[r]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Voor jou</span>
            <select value={filterStatus} onChange={(e) => zetFilterStatus(e.target.value)}>
              <option value="">Alles</option>
              <option value="ja">Kan ik gebruiken</option>
              <option value="nee">Nog niet</option>
            </select>
          </label>
          <label>
            <span>Volgorde</span>
            <select value={sortering} onChange={(e) => zetSortering(e.target.value)}>
              <option value="voortgang">Van vroeg naar laat</option>
              <option value="naam">Naam</option>
              <option value="rarity">Rarity</option>
            </select>
          </label>
        </div>
      </form>

      <div className="sb-resultaatkop">
        <p aria-live="polite">
          {resultaat.length} {resultaat.length === 1 ? "item" : "items"}
        </p>
        {filterActief ? (
          <button type="button" className="sb-tekstknop" onClick={wis}>
            Filters wissen
          </button>
        ) : null}
      </div>

      {zichtbaar.length ? (
        <ul className="sb-lijst">
          {zichtbaar.map((i) => {
            const eisen = gebruikseisen(i);
            return (
              <li key={i.id} className="sb-rij">
                <ItemKnop item={i} voortgang={voortgang} geladen={geladen} openItem={openItem} />
                <span className="sb-rij-soort">
                  {i.soort}
                  {i.stukken ? ` · ${i.stukken} stukken` : ""}
                </span>
                <span className="sb-rij-spoor">{spoorNaam[i.spoor]}</span>
                <span className="sb-rij-eisen">
                  {eisen.length ? (
                    eisen.map((e, n) => {
                      const ok = geladen ? voldoet(e, voortgang) : null;
                      return (
                        <span key={n} className="sb-eis" data-ok={ok === null ? undefined : String(ok)}>
                          {eisLabel(e)}
                        </span>
                      );
                    })
                  ) : (
                    <span className="sb-leeg">Geen eis</span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="sb-geen">Niets gevonden. Probeer een kortere zoekterm of wis de filters.</p>
      )}

      {resultaat.length > aantal ? (
        <button type="button" className="sb-knop sb-meerladen" onClick={() => zetAantal((n) => n + PER_KEER * 2)}>
          Toon meer ({resultaat.length - aantal} over)
        </button>
      ) : null}
    </div>
  );
}
