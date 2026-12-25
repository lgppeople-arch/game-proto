import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as L from "../src/daughter/logic.js";
import { ACTIVITIES, STATS } from "../src/daughter/data/activities.js";
import { OUTFITS, WEARS, TOOLS, GIFTS, KEEPSAKES, REQUESTS } from "../src/daughter/data/items.js";
import { ITEM_ART, NPC_ART } from "../src/daughter/data/artManifest.js";
import { STORY, FINALE, POOL, MINI, TALKS, ENDINGS } from "../src/daughter/data/scenes.js";

// 정해진 씨앗으로 한 해를 끝까지 진행한다. pickFor는 (상태) → [네 주의 일정, 태도]
function play(seed, pickFor, { choice = 0, onStep = () => {}, seenBefore } = {}) {
  let s = L.newGame({ name: "소연", seed, seenBefore });
  for (let guard = 0; s.phase !== "ending"; guard++) {
    assert.ok(guard < 400, "한 해가 끝나지 않음");
    if (s.phase === "plan") {
      const [plan, stance] = pickFor(s);
      s = L.setStance(s, stance);
      plan.forEach((id, i) => { s = L.setPlan(s, i, L.canPick(s, id, L.activeStance(s)) && L.canAfford(s, i, id) ? id : "nap"); });
      s = L.beginMonth(s);
    } else if (s.view.type === "scene" && s.view.picked === null) {
      const options = L.visibleChoices(s, L.sceneById(s.view.id));
      s = L.choose(s, options[(seed + choice) % options.length].index);
    } else s = L.next(s);
    onStep(s);
  }
  return s;
}
const calm = (s) => [s.fatigue > 45 ? ["nap", "study", "music", "nap"] : ["study", "sword", "inn", "play"], "half"];

test("한 해는 끝까지 진행되고 같은 장면이 되풀이되지 않는다", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const s = play(seed, calm, { choice: seed >> 2, onStep: (x) => {
      for (const v of [...Object.values(x.stats), x.bond, x.fatigue]) assert.ok(v >= 0 && v <= 100);
      assert.ok(Number.isInteger(x.gold), `돈이 정수가 아님: ${x.gold}`);
    } });
    assert.equal(new Set(s.seen).size, s.seen.length);
    assert.ok(s.seen.length >= 20, `장면이 너무 적음: ${s.seen.length}`);
    assert.ok(ENDINGS[s.ending.id]);
    assert.equal(s.ending.memories.length, 3);
  }
});

test("아이를 키우는 방식이 다르면 결말도 달라진다", () => {
  const tally = (id) => {
    const count = {};
    for (let seed = 1; seed <= 40; seed++) {
      const e = play(seed, (s) => [s.fatigue > 50 ? ["nap", id, id, "play"] : [id, id, "play", id], s.gold < 150 ? "work" : "together"], { choice: seed >> 2 }).ending.id;
      count[e] = (count[e] || 0) + 1;
    }
    return count;
  };
  for (const [act, ending] of [["sword", "courage"], ["study", "mind"], ["magic", "magic"], ["manners", "grace"], ["music", "heart"], ["farm", "body"]]) {
    const c = tally(act);
    assert.ok((c[ending] || 0) >= 16, `${act}: ${JSON.stringify(c)}`);
  }
});

test("중간에 저장했다가 불러와도 결과가 똑같다", () => {
  let s = L.newGame({ name: "리아", seed: 77 });
  ["study", "sword", "nap", "inn"].forEach((id, i) => { s = L.setPlan(s, i, id); });
  s = L.beginMonth(s);
  let copy = L.restore(JSON.stringify(s));
  while (s.phase === "run") {
    const go = (x) => (x.view.type === "scene" && x.view.picked === null ? L.choose(x, 0) : L.next(x));
    s = go(s);
    copy = L.restore(JSON.stringify(go(copy)));
  }
  assert.deepEqual(copy, s);
  assert.equal(L.restore("{망가진 저장"), null);
  assert.equal(L.restore({ v: 99 }), null);
});

test("한 번 고른 선택은 바꿀 수 없고, 고르기 전에는 넘어가지 않는다", () => {
  let s = L.beginMonth({ ...L.newGame({ name: "리아", seed: 5 }), plan: ["nap", "play", "nap", "nap"] });
  while (s.view.type !== "scene") s = L.next(s);
  assert.equal(L.next(s), s);
  const picked = L.choose(s, 0);
  assert.equal(L.choose(picked, 1), picked);
});

test("돈이 없으면 수업을 고를 수 없고, 빚을 지면 다음 달은 일을 나간다", () => {
  const poor = { ...L.newGame({ name: "리아", seed: 5 }), gold: 10, stance: "together", plan: ["magic", "nap", "nap", "nap"] };
  assert.equal(L.canAfford(poor, 0, "magic"), false);
  assert.equal(L.beginMonth(poor), poor);
  let s = L.beginMonth({ ...poor, plan: ["nap", "nap", "nap", "nap"] });
  while (s.phase === "run") s = s.view.type === "scene" && s.view.picked === null ? L.choose(s, 0) : L.next(s);
  assert.ok(s.gold < 0 && s.forcedWork);
  assert.equal(L.setStance(s, "together").stance, "work");
});

test("한 주가 끝나면 남은 주의 일정만 바꿀 수 있다", () => {
  for (let seed = 1; seed <= 40; seed++) {
    let s = L.beginMonth({ ...L.newGame({ name: "리아", seed }), month: 1, plan: ["nap", "sword", "sword", "sword"] });
    assert.deepEqual(L.weeksLeft(s), [1, 2, 3]);
    assert.equal(L.replan(s, 0, "study"), s);
    assert.equal(L.replan({ ...s, gold: 0 }, 1, "magic").plan[1], "sword");
    assert.equal(L.replan(s, 1, "outing"), s);
    for (const i of [1, 2, 3]) s = L.replan(s, i, "nap");
    assert.ok(!s.queue.some((q) => q.id === "m_sword"), "바꾼 일정의 작은 일이 남아 있음");
    const done = [];
    while (s.view.type !== "summary") { if (s.view.type === "slot") done.push(s.view.id); s = s.view.type === "scene" && s.view.picked === null ? L.choose(s, 0) : L.next(s); }
    assert.deepEqual(done, ["nap", "nap", "nap", "nap"]);
  }
});

test("한 달이 세 칸이던 예전 저장도 이어서 할 수 있다", () => {
  const old = L.restore({ ...L.newGame({ name: "리아", seed: 3 }), plan: ["nap", null, null] });
  assert.deepEqual(old.plan, ["nap", null, null, null]);
  let mid = { ...L.newGame({ name: "리아", seed: 3 }), plan: ["nap", "study", "nap"] };
  mid = L.restore(JSON.stringify(L.beginMonth(mid)));
  while (mid.phase === "run") mid = mid.view.type === "scene" && mid.view.picked === null ? L.choose(mid, 0) : L.next(mid);
  assert.equal(mid.plan.length, 4);
});

test("이름의 받침에 맞게 조사가 붙는다", () => {
  assert.equal(L.fill("{name:이/가} {name:은/는} {parent:을/를}", { name: "소연", parent: "아빠" }), "소연이 소연은 아빠를");
  assert.equal(L.fill("{name:이/가} {name}", { name: "리아", parent: "엄마" }), "리아가 리아");
});

test("장면 자료: 그림 파일이 있고, 모든 선택이 서로 다른 결과를 가진다", () => {
  const scenes = [...Object.values(STORY), ...Object.values(FINALE), ...POOL, ...MINI, ...TALKS];
  assert.equal(new Set(scenes.map((x) => x.id)).size, scenes.length);
  const known = new Set([...Object.keys(STATS), "gold", "fatigue", "bond", "bold", "kind", "best"]);
  for (const x of [...scenes, ...Object.values(ENDINGS), ...Object.values(ACTIVITIES)]) {
    if (x.img) assert.ok(fs.existsSync(new URL(`../public/pixel/${x.img}.png`, import.meta.url)), x.img);
  }
  for (const x of scenes) {
    assert.ok(x.choices.length >= 2, x.id);
    assert.equal(new Set(x.choices.map((c) => JSON.stringify([c.fx, c.win, c.lose]))).size, x.choices.length, x.id);
    for (const c of x.choices) {
      for (const o of [c, c.win, c.lose].filter(Boolean)) for (const k of Object.keys(o.fx || {})) assert.ok(known.has(k), `${x.id}: ${k}`);
      if (c.check) assert.ok(c.win.reply && c.lose.reply, x.id); else assert.ok(c.reply, x.id);
    }
  }
});

test("옷과 물건: 산 것은 옷장에 남고 입은 옷이 일정에 도움을 준다", () => {
  let s = L.newGame({ name: "리아", seed: 9 });
  const before = L.activityChance(s, "study");
  s = L.setPlan(s, 0, "magic");
  s = L.buy({ ...s, gold: 60 }, "school");
  assert.equal(s.gold, 60 - OUTFITS.school.price);
  assert.equal(s.outfit, "school");
  assert.equal(L.activityChance(s, "study"), before + 8);
  assert.equal(s.plan[0], null, "낼 돈이 없어진 수업이 남아 있음");
  assert.equal(L.buy(s, "school"), s, "같은 옷을 두 번 삼");
  assert.equal(L.buy({ ...s, gold: 999 }, "crown").wear, null, "이야기로만 얻는 장식을 삼");
  assert.equal(L.activityChance(L.dress(s, "play"), "study"), before);
  assert.equal(L.dress(s, "silk"), s, "없는 옷을 입음");
});

test("선물은 한 달에 하나이고, 같은 선물은 덜 기뻐한다", () => {
  let s = { ...L.newGame({ name: "리아", seed: 9 }), gold: 500 };
  const first = L.giveGift(s, "doll");
  assert.equal(L.giveGift(first, "tart"), first);
  const again = L.giveGift({ ...first, month: 1 }, "doll");
  assert.ok(again.bond - first.bond < first.bond - s.bond);
});

test("부탁을 들어주면 한 번만 보답을 받는다", () => {
  let hit = 0;
  for (let seed = 1; seed <= 30; seed++) {
    let s = { ...L.newGame({ name: "리아", seed }), request: "r_fence", plan: ["farm", "farm", "farm", "nap"] };
    s = L.beginMonth(s);
    while (s.view.type !== "summary") s = s.view.type === "scene" && s.view.picked === null ? L.choose(s, L.visibleChoices(s, L.sceneById(s.view.id))[0].index) : L.next(s);
    const ok = s.monthLog.filter((x) => x.id === "farm" && ["good", "great"].includes(x.grade)).length >= 2;
    assert.equal(Boolean(s.view.helped), ok);
    assert.equal(L.owns(s, "boots"), ok);
    if (ok) { hit++; assert.notEqual(L.next(s).request, "r_fence"); }
  }
  assert.ok(hit > 15);
});

test("옷이 없던 예전 저장도 이어지고, 이야기에서 얻은 리본은 옷장에 있다", () => {
  const { own, outfit, wear, keep, gifts, giftMonth, wish, request, helped, got, ...old } = { ...L.newGame({ name: "리아", seed: 3 }), flags: { ribbonKept: true, orb: true } };
  const s = L.restore(JSON.stringify(old));
  assert.equal(s.outfit, "play");
  assert.ok(L.owns(s, "ribbon_old") && L.hasKeep(s, "orb"));
  assert.equal(L.dress(s, "ribbon_old").wear, "ribbon_old");
});

test("옷 자료: 그림이 낮과 밤 모두 있고, 장면이 가리키는 물건이 실제로 있다", () => {
  const ids = [OUTFITS, WEARS, TOOLS, GIFTS, KEEPSAKES].flatMap(Object.keys);
  assert.equal(new Set(ids).size, ids.length, "이름표가 겹치는 물건이 있음");
  const has = (f) => assert.ok(fs.existsSync(new URL(`../public/pixel/${f}.png`, import.meta.url)), f);
  for (const t of ["day", "night"]) {
    for (const id of Object.keys(OUTFITS)) if (id !== "play") has(`outfit-${id}-${t}`);
    for (const id of Object.keys(WEARS)) has(`wear-${id}-${t}`);
  }
  for (const x of [...Object.values(STORY), ...POOL, ...MINI, ...TALKS]) {
    for (const o of [x, ...x.choices, ...x.choices.flatMap((c) => [c.win, c.lose].filter(Boolean)), ...(x.when || [])]) {
      for (const k of ["own", "lack", "give", "dress", "on"]) if (o[k]) assert.ok(L.GOODS[o[k]], `${x.id}: ${o[k]}`);
      if (o.keep) assert.ok(KEEPSAKES[o.keep], `${x.id}: ${o.keep}`);
    }
    assert.ok(x.choices.filter((c) => !c.own && !c.lack).length >= 2, x.id);
  }
  for (const r of REQUESTS) { assert.ok(ACTIVITIES[r.act], r.id); if (r.item) assert.ok(L.GOODS[r.item], r.id); }
});

test("아트 매니페스트: 등록된 물건·인물 도트 파일이 실제로 존재한다", () => {
  const validItems = new Set([...Object.keys(TOOLS), ...Object.keys(GIFTS), ...Object.keys(KEEPSAKES)]);
  for (const id of ITEM_ART) {
    assert.ok(validItems.has(id), `알 수 없는 물건 도트 ID: ${id}`);
    assert.ok(fs.existsSync(new URL(`../public/pixel/item-${id}.png`, import.meta.url)), `item-${id}.png`);
  }
  for (const id of NPC_ART) {
    for (const t of ["day", "night"]) {
      assert.ok(fs.existsSync(new URL(`../public/pixel/npc-${id}-${t}.png`, import.meta.url)), `npc-${id}-${t}.png`);
    }
  }
});
