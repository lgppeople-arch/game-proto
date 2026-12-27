import test from "node:test";
import assert from "node:assert/strict";
import { createWorld, stepDays } from "../src/sim/simulation.js";
import { serializeWorld, restoreWorld } from "../src/sim/worldSave.js";

const snapshot = (w) => JSON.stringify(serializeWorld(w));

test("대륙 저장: 이어하기 뒤에도 날짜·영토·던전이 그대로이고, 이후 진행도 같다", () => {
  const world = createWorld({ seed: 777 });
  stepDays(world, 800);
  world.sites[0].cleared = true;
  const saved = snapshot(world);
  assert.ok(saved.length < 2_500_000, `저장 크기가 브라우저 한도보다 충분히 작아야 한다 (${saved.length})`);

  const restored = restoreWorld(JSON.parse(saved), { seed: 777 });
  assert.equal(restored.day, 801);
  assert.equal(restored.sites[0].cleared, true);
  assert.equal(snapshot(restored), saved);
  assert.equal(restored.roads.length, world.roads.length);

  stepDays(world, 400);
  stepDays(restored, 400);
  assert.equal(snapshot(restored), snapshot(world));
});

test("대륙 저장: 세계가 없는 예전 저장 파일도 열린다", () => {
  const world = restoreWorld(undefined, { seed: 5, bookmarkId: "dawn_360" });
  assert.equal(world.day, 1);
});
