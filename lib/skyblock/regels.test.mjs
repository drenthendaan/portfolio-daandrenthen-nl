import { test } from "node:test";
import assert from "node:assert/strict";
import { legeVoortgang, leesVoortgang, voldoet, status, ontbrekend, nuEnVolgende, huidigeFase } from "./regels.mjs";

const v = (aanpassing) => ({ ...legeVoortgang(), ...aanpassing });

test("leesVoortgang begrenst en vult aan", () => {
  const r = leesVoortgang({ skills: { mining: 99, combat: "12" }, hotm: -3, slayer: { zombie: 4 } });
  assert.equal(r.skills.mining, 60);
  assert.equal(r.skills.combat, 12);
  assert.equal(r.skills.fishing, 0);
  assert.equal(r.hotm, 0);
  assert.equal(r.slayer.zombie, 4);
  assert.deepEqual(leesVoortgang(null), legeVoortgang());
});

test("floor-eis: Master Mode telt als Floor VII gehaald", () => {
  assert.equal(voldoet({ t: "floor", v: 7, soort: "gebruik" }, v({ floor: 5 })), false);
  assert.equal(voldoet({ t: "floor", v: 7, soort: "gebruik" }, v({ mm: 1 })), true);
  assert.equal(voldoet({ t: "floor", v: 3, mm: true, soort: "gebruik" }, v({ floor: 7, mm: 2 })), false);
});

test("onbekende eisen geven 'controleer', recepteisen tellen niet", () => {
  const item = { spoor: "fishing", eisen: [{ t: "coll", k: "Lotus", v: 5, soort: "gebruik" }, { t: "hotm", v: 9, soort: "recept" }] };
  assert.equal(status(item, legeVoortgang()), "controleer");
});

test("dungeon-only eisen tellen alleen voor dungeon-gear", () => {
  const eisen = [{ t: "skill", k: "combat", v: 20, soort: "gebruik" }, { t: "cata", v: 14, soort: "dungeon" }];
  const speler = v({ skills: { ...legeVoortgang().skills, combat: 20 } });
  assert.equal(status({ spoor: "combat", eisen }, speler), "ja");
  assert.equal(status({ spoor: "dungeons", eisen }, speler), "nee");
  assert.deepEqual(ontbrekend({ spoor: "dungeons", eisen }, speler), [eisen[1]]);
});

test("nu en volgende per slot", () => {
  /** @type {Map<string, any>} */
  const items = new Map(
    [
      { id: "A", eisen: [] },
      { id: "B", eisen: [{ t: "hotm", v: 2, soort: "gebruik" }] },
      { id: "C", eisen: [{ t: "hotm", v: 5, soort: "gebruik" }] },
      { id: "X", eisen: [{ t: "hotm", v: 1, soort: "gebruik" }] },
    ].map((i) => [i.id, { naam: i.id, rarity: "COMMON", soort: "Pickaxe", slot: "gereedschap", score: 0, ...i, spoor: "mining" }]),
  );
  const spoor = {
    fases: [
      { id: "f1", stappen: [{ slot: "gereedschap", items: ["A", "B"] }, { slot: "gereedschap", items: ["X"], optioneel: true }] },
      { id: "f2", stappen: [{ slot: "gereedschap", items: ["C"] }] },
    ],
  };
  const [r] = nuEnVolgende(spoor, items, v({ hotm: 3 }));
  assert.equal(r.nu.item.id, "B");
  assert.equal(r.volgende.item.id, "C");
  assert.equal(r.volgende.mist[0].v, 5);
  assert.equal(huidigeFase(spoor, items, v({ hotm: 3 })), "f1");
  assert.equal(huidigeFase(spoor, items, v({ hotm: 6 })), "f2");
});

test("ladder: parallelle ketens worden één trede, met staat per trede", async () => {
  const { ladders, volgendeUpgrade } = await import("./regels.mjs");
  /** @returns {[string, any]} */
  const mk = (id, hotm) => [id, { id, naam: id, rarity: "COMMON", soort: "x", slot: "equipment", spoor: "mining", score: hotm * 10, eisen: hotm ? [{ t: "hotm", v: hotm, soort: "gebruik" }] : [] }];
  /** @type {Map<string, any>} */
  const items = new Map([mk("MN", 2), mk("MC", 2), mk("TN", 3), mk("TC", 3), mk("D", 6)]);
  const spoor = {
    fases: [
      { id: "a", stappen: [{ slot: "equipment", items: ["MN", "TN"] }, { slot: "equipment", items: ["MC", "TC"] }] },
      { id: "b", stappen: [{ slot: "equipment", items: ["D"] }] },
    ],
  };
  const [l] = ladders(spoor, items, v({ hotm: 2 }));
  assert.deepEqual(l.treden.map((t) => t.items.map((i) => i.id).join("+")), ["MN+MC", "TN+TC", "D"]);
  assert.deepEqual(l.treden.map((t) => t.staat), ["nu", "volgende", "later"]);
  assert.equal(l.treden[1].mist[0].v, 3);
  assert.equal(volgendeUpgrade(spoor, items, v({ hotm: 2 })).trede.items[0].id, "TN");
});
