import { test } from "node:test";
import assert from "node:assert/strict";
import { cumulatief, kiesProfiel, levelUitTotaal, voegSamen, voortgangUitProfiel, voortgangUitSoopy } from "./speler.mjs";
import { legeVoortgang } from "./regels.mjs";

/** @type {any} Kleine tabellen, zelfde vorm als data/skyblock/niveaus.json */
const niveaus = {
  skills: {
    combat: { max: 60, totaal: [50, 175, 375, 675] },
    mining: { max: 60, totaal: [50, 175, 375, 675] },
    farming: { max: 60, totaal: [50, 175] },
    foraging: { max: 57, totaal: [50] },
    fishing: { max: 50, totaal: [50] },
    hunting: { max: 50, totaal: [50] },
  },
  catacombs: [50, 75, 110, 160],
  hotm: [0, 3000, 9000, 25000],
  garden: [0, 70, 70, 140],
  slayer: { zombie: [5, 15, 200], spider: [5, 15, 200], wolf: [10, 30], enderman: [10, 30], blaze: [10, 30], vampire: [20, 75] },
};

test("levels uit XP", () => {
  assert.equal(levelUitTotaal(0, [50, 175]), 0);
  assert.equal(levelUitTotaal(50, [50, 175]), 1);
  assert.equal(levelUitTotaal(10_000, [50, 175], 1), 1);
  assert.deepEqual(cumulatief([0, 3000, 9000]), [0, 3000, 12000]);
});

test("profiel naar voortgang", () => {
  const lid = {
    player_data: { experience: { SKILL_COMBAT: 400, SKILL_MINING: 180, SKILL_FARMING: 10 } },
    dungeons: {
      dungeon_types: {
        catacombs: { experience: 240, tier_completions: { 0: 3, 1: 5, 2: 2, total: 10 } },
        master_catacombs: { tier_completions: {} },
      },
    },
    slayer: { slayer_bosses: { zombie: { xp: 20 }, wolf: { xp: 5 } } },
    mining_core: { experience: 13_000 },
    nether_island_player_data: { kuudra_completed_tiers: { none: 4, hot: 1, highest_wave_hot: 9 } },
  };
  const { voortgang: v, ontbreekt } = voortgangUitProfiel(lid, { garden_experience: 150 }, niveaus);
  assert.equal(v.skills.combat, 3);
  assert.equal(v.skills.mining, 2);
  assert.equal(v.skills.farming, 0);
  assert.equal(v.cata, 3);
  assert.equal(v.floor, 2);
  assert.equal(v.mm, 0);
  assert.equal(v.slayer.zombie, 2);
  assert.equal(v.slayer.wolf, 0);
  assert.equal(v.hotm, 3);
  assert.equal(v.kuudra, 2);
  assert.equal(v.garden, 3);
  assert.deepEqual(ontbreekt, []);
});

test("zonder Skills API en zonder garden", () => {
  const { voortgang: v, ontbreekt } = voortgangUitProfiel({ player_data: {} }, null, niveaus);
  assert.equal(v.skills.combat, 0);
  assert.deepEqual(ontbreekt, ["skills", "garden"]);
});

test("geselecteerd profiel kiezen", () => {
  const p = [{ profile_id: "a" }, { profile_id: "b", selected: true }];
  assert.equal(kiesProfiel(p).profile_id, "b");
  assert.equal(kiesProfiel(p, "a").profile_id, "a");
  assert.equal(kiesProfiel([], undefined), null);
});

test("Soopy: skills en slayers uit XP, de rest blijft staan", () => {
  const lid = {
    skills: { levels: { Combat: { xp: 400, level: 3 }, Mining: { xp: 60, level: 1 }, Taming: { xp: 9 } } },
    slayer: { zombie: { xp: 20, level: 0 }, wolf: { xp: 35, level: 0 } },
    dungeons: {},
  };
  const { deel, ontbreekt } = voortgangUitSoopy(lid, niveaus);
  assert.deepEqual(deel.skills, { combat: 3, mining: 1 });
  assert.equal(deel.slayer.zombie, 2);
  assert.equal(deel.slayer.wolf, 2);
  assert.ok(ontbreekt.includes("hotm") && !ontbreekt.includes("skills"));

  const eerder = { ...legeVoortgang(), hotm: 4, cata: 12 };
  const samen = voegSamen(eerder, deel);
  assert.equal(samen.skills.combat, 3);
  assert.equal(samen.skills.farming, 0);
  assert.equal(samen.hotm, 4);
  assert.equal(samen.cata, 12);
});
