import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Detector } from "../web/assets/js/model.js";
import { SAMPLES } from "../web/assets/js/samples.js";
import { review, retrieve } from "../web/assets/js/analysis.js";
const det = new Detector(
  JSON.parse(readFileSync("web/assets/data/model.json")),
);
test("sample scores and formatting sensitivity", () => {
  const r = review(det, SAMPLES.wire);
  if (det.m.version !== "1.0.0") return;
  assert.equal((r.p * 100).toFixed(2), "0.06");
  assert.equal((r.runs[2].p * 100).toFixed(2), "99.96");
  assert.equal(r.unstable, true);
  assert.equal(r.p, review(det, SAMPLES.wire.replaceAll("48", "98")).p);
  assert.equal(r.marks.map((s) => s.text).join(""), SAMPLES.wire);
});
test("withhold estimates and enforce limits", () => {
  for (const s of [
    "A short headline",
    "news ".repeat(100),
    "government ".repeat(100),
    "একটি সংবাদ ".repeat(100),
    "यह एक रिपोर्ट है। ".repeat(100),
  ])
    assert.equal(review(det, s).p, undefined);
  assert.throws(() => review(det, SAMPLES.wire.repeat(500)), /60,000/);
});
test("reference ranking flags figures and negation", () => {
  const results = retrieve(
    "The council approved $48 million for pipes.",
    "A spring market opened today. The council did not approve $98 million for pipes.",
  );
  assert.deepEqual(results[0].missing, ["$48"]);
  assert.equal(results[0].negation, true);
  assert.deepEqual(retrieve("Council repairs", "The weather is cold."), []);
});
test("track classification drift on all fixtures", () => {
  const fx = JSON.parse(readFileSync("tests/fixtures.json"));
  const flips = fx.filter(
    (x) =>
      det.analyze(x.text).p >= 0.5 !==
      det.analyze(x.text.toUpperCase()).p >= 0.5,
  ).length;
  console.log("Case changes:", flips, "of", fx.length);
  if (det.m.version === "1.0.0") assert.equal(flips, 13);
});
