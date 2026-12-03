import { test } from "node:test";
import assert from "node:assert/strict";
import { controleerOpslag, leesOpslag } from "./opslag.mjs";

test("geldige opslag wordt opgeschoond", () => {
  const r = controleerOpslag({ fairy: ["the-end", "hub", "hub"], voortgang: { hotm: 99, skills: { combat: 21 } }, extra: 1 });
  assert.deepEqual(r.fairy, ["hub", "the-end"]);
  assert.equal(r.voortgang.hotm, 10);
  assert.equal(r.voortgang.skills.combat, 21);
  assert.equal("extra" in r, false);
});

test("onzin wordt geweigerd", () => {
  assert.equal(controleerOpslag(null), null);
  assert.equal(controleerOpslag({}), null);
  assert.equal(controleerOpslag({ fairy: "hub" }), null);
  assert.equal(controleerOpslag({ fairy: ["<script>"] }), null);
  assert.equal(controleerOpslag({ fairy: ["hub:1"] }), null);
  assert.equal(controleerOpslag({ fairy: Array.from({ length: 41 }, (_, i) => `e${i}`) }), null);
});

test("lezen uit Redis, ook als JSON al geparseerd is", () => {
  assert.deepEqual(leesOpslag(null), { fairy: [], voortgang: null });
  const r = leesOpslag({ fairy: '["hub","hub:1"]', voortgang: { hotm: 4 } });
  assert.deepEqual(r.fairy, ["hub"]);
  assert.equal(r.voortgang.hotm, 4);
});
