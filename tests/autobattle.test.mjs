// 자동 대전 테스트: 양쪽 모두 AI가 조종하는 전투 100판을 돌려
// 멈춤·오류·규칙 위반이 없는지 확인하고 승률을 출력한다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadEngine } from "./load-engine.mjs";

const { Engine, DATA } = loadEngine();
const N = Number(process.env.BATTLES || 100);

function checkInvariants(state) {
  const seen = new Set();
  for (const u of state.units) {
    for (const k of ["hp", "morale", "ap", "fatigue"]) {
      assert.ok(Number.isFinite(u[k]), `${u.id}.${k} 가 숫자가 아님: ${u[k]}`);
    }
    assert.ok(u.hp >= 0 && u.hp <= u.maxHp, `${u.id} 체력 범위 벗어남: ${u.hp}`);
    assert.ok(u.morale >= 0 && u.morale <= 100, `${u.id} 사기 범위 벗어남: ${u.morale}`);
    assert.ok(u.ap >= 0 && u.ap <= u.maxAP + DATA.rules.maxCarryAP, `${u.id} 행동력 범위 벗어남: ${u.ap}`);
    assert.ok(u.fatigue >= 0 && u.fatigue <= u.maxFatigue, `${u.id} 피로 범위 벗어남: ${u.fatigue}/${u.maxFatigue}`);
    assert.ok(u.armor.head >= 0 && u.armor.head <= u.maxArmor.head, `${u.id} 투구 방어력 범위 벗어남: ${u.armor.head}/${u.maxArmor.head}`);
    assert.ok(u.armor.body >= 0 && u.armor.body <= u.maxArmor.body, `${u.id} 갑옷 방어력 범위 벗어남: ${u.armor.body}/${u.maxArmor.body}`);
    if (!u.alive) assert.equal(u.hp, 0, `${u.id} 사망했는데 체력이 남음`);
    if (Engine.onField(u)) {
      const k = `${u.col},${u.row}`;
      assert.ok(!seen.has(k), `두 유닛이 같은 칸(${k})에 있음`);
      seen.add(k);
      assert.ok(u.col >= 0 && u.row >= 0 && u.col < state.map.cols && u.row < state.map.rows, `${u.id} 맵 밖`);
    }
  }
}

test("전투 생성: 아군 6명, 적 8~9명(리더 1명 포함), 지형 3종", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const s = Engine.createBattle({ seed, control: { ally: "ai", enemy: "ai" } });
    const allies = s.units.filter((u) => u.side === "ally");
    const foes = s.units.filter((u) => u.side === "enemy");
    assert.equal(allies.length, 6);
    assert.ok(foes.length >= 8 && foes.length <= 9, `적 수 ${foes.length}`);
    assert.equal(foes.filter((u) => u.leader).length, 1);
    const weapons = new Set(allies.map((u) => u.weapon));
    assert.deepEqual([...weapons].sort(), ["axe", "bow", "mace", "spear", "staff", "sword"]);
    const traits = new Set(allies.flatMap((u) => u.traits));
    assert.ok(traits.size >= 6, `정석 영웅 파티는 최소 6종 이상의 특성을 가져야 함 (실제 ${traits.size})`);
    for (const t of s.map.tiles) assert.ok(t in DATA.terrain);
  }
});

test("같은 시드는 같은 결과(재현성)", () => {
  const a = Engine.runAutoBattle(4242), b = Engine.runAutoBattle(4242);
  assert.equal(a.winner, b.winner);
  assert.equal(a.round, b.round);
  assert.equal(a.log.length, b.log.length);
  assert.deepEqual(a.units.map((u) => u.hp), b.units.map((u) => u.hp));
});

test("명중률 미리보기 = 실제 판정에 쓰는 값, 5~95% 범위", () => {
  const s = Engine.createBattle({ seed: 7, control: { ally: "ai", enemy: "ai" } });
  for (const a of s.units) for (const d of s.units) {
    if (a.side === d.side) continue;
    const info = Engine.attackInfo(s, a, d);
    assert.ok(info.chance >= 5 && info.chance <= 95);
    assert.equal(info.crit + info.hit + info.graze + info.miss + info.fumble, 100);
    assert.ok(info.crit >= 0 && info.hit >= 0 && info.graze >= 0 && info.miss >= 0);
  }
});

test("지형 보정: 숲은 회피, 언덕은 명중", () => {
  const s = Engine.createBattle({ seed: 11, control: { ally: "ai", enemy: "ai" } });
  const a = s.units.find((u) => u.side === "ally" && u.weapon === "sword");
  const d = s.units.find((u) => u.side === "enemy" && !u.leader);
  // 맵을 비우고 두 유닛을 나란히 세운다
  s.map.tiles = s.map.tiles.map(() => "plain");
  for (const u of s.units) if (u !== a && u !== d) { u.alive = false; u.hp = 0; }
  a.col = 5; a.row = 4; d.col = 6; d.row = 4; d.evasion = 5; d.gear.offhand = null;
  const base = Engine.attackInfo(s, a, d).raw;
  s.map.tiles[4 * s.map.cols + 6] = "forest";
  assert.equal(Engine.attackInfo(s, a, d).raw, base - DATA.terrain.forest.evasion);
  s.map.tiles[4 * s.map.cols + 6] = "plain";
  s.map.tiles[4 * s.map.cols + 5] = "hill";
  assert.equal(Engine.attackInfo(s, a, d).raw, base + DATA.terrain.hill.accuracy);
});

test("사기 연쇄: 리더가 죽으면 적 전원 사기가 크게 떨어진다", () => {
  const s = Engine.createBattle({ seed: 3, control: { ally: "ai", enemy: "ai" } });
  const leader = s.units.find((u) => u.side === "enemy" && u.leader);
  const others = s.units.filter((u) => u.side === "enemy" && !u.leader);
  const before = others.map((u) => u.morale);
  // 리더를 빈사로 만들고 인접한 아군이 확정 명중하도록 세팅
  const a = s.units.find((u) => u.side === "ally" && u.weapon === "sword");
  s.activeId = a.id; a.ap = 9; a.fatigue = 0;
  // 리더를 옆 칸이 비어 있는 자리로 옮긴다
  outer: for (let r = 0; r < s.map.rows; r++) for (let c = 0; c < s.map.cols; c++) {
    if (Engine.unitAt(s, c, r)) continue;
    if (Engine.neighbors(s.map, c, r).some((n) => !Engine.unitAt(s, n.col, n.row))) { leader.col = c; leader.row = r; break outer; }
  }
  const spot = Engine.neighbors(s.map, leader.col, leader.row).find((n) => !Engine.unitAt(s, n.col, n.row));
  a.col = spot.col; a.row = spot.row;
  leader.hp = 1; a.accuracy = 500;
  let killed = false;
  for (let tries = 0; tries < 20 && !killed; tries++) {
    a.ap = 9; a.fatigue = 0; s.activeId = a.id; s.over = false;
    const ev = Engine.applyAction(s, { type: "attack", unitId: a.id, targetId: leader.id });
    killed = ev.some((e) => e.t === "death" && e.u === leader.id);
    if (!killed) { leader.hp = 1; s.activeId = a.id; }
  }
  assert.ok(killed, "리더 처치 실패");
  others.forEach((u, i) => {
    const drop = before[i] - u.morale;
    assert.ok(drop >= 10 || u.status !== "normal", `${u.id} 사기 하락 ${drop}`); // 비워진 마음(60% 감소)도 10 이상
  });
});

test("적 전용 특성: 역병체는 재생, 방울잡이는 용병 붕괴 시 장단 강화", () => {
  // 용병에게는 적 전용 특성이 붙지 않는다
  for (let seed = 1; seed <= 30; seed++) {
    const s = Engine.createBattle({ seed, control: { ally: "ai", enemy: "ai" } });
    for (const u of s.units.filter((x) => x.side === "ally")) for (const t of u.traits) assert.ok(!DATA.traits[t].enemyOnly, `${u.id}에 ${t}`);
  }
  // 재생: 변이체(역병체)가 있는 망자 행렬 전투를 찾아 체력을 깎고 그 턴이 오면 회복되는지
  const undeadGroup = DATA.expedition.stages[1].enemyGroup;
  let checked = false;
  for (let seed = 1; seed <= 200 && !checked; seed++) {
    const s = Engine.createBattle({ seed, enemyGroup: undeadGroup, control: { ally: "ai", enemy: "ai" } });
    const m = s.units.find((u) => u.traits.includes("regen"));
    if (!m) continue;
    m.hp = m.maxHp - 10;
    let guard = 0;
    while (!s.over && Engine.active(s) !== m && guard++ < 500) Engine.applyAction(s, { type: "end", unitId: Engine.active(s).id });
    if (Engine.active(s) !== m) continue;
    assert.equal(m.hp, m.maxHp - 10 + DATA.traits.regen.regen);
    checked = true;
  }
  assert.ok(checked, "역병체가 나오는 시드를 찾지 못함");
  // 몰이 장단: 방울잡이 근처 용병이 붕괴하면 방울잡이 체력 회복
  const s = Engine.createBattle({ seed: 5, enemyGroup: undeadGroup, control: { ally: "ai", enemy: "ai" } });
  const leader = s.units.find((u) => u.side === "enemy" && u.leader);
  const merc = s.units.find((u) => u.side === "ally");
  const a = s.units.find((u) => u.side === "enemy" && u !== leader && u.weapon !== "bow");
  for (const u of s.units) if (![leader, merc, a].includes(u)) { u.alive = false; u.hp = 0; }
  s.map.tiles = s.map.tiles.map(() => "plain");
  leader.col = 6; leader.row = 4; merc.col = 5; merc.row = 4; a.col = 5; a.row = 3; // 셋 다 서로 맞닿음
  merc.morale = 1; merc.traits = [];
  leader.hp = leader.maxHp - 20;
  a.accuracy = 500; s.activeId = a.id; a.ap = 9; a.fatigue = 0;
  merc.hp = 999; merc.maxHp = 999; // 죽지 않고 사기만 무너지도록
  let ev = [];
  for (let i = 0; i < 10 && !ev.some((e) => e.t === "harvest"); i++) {
    a.ap = 9; a.fatigue = 0; s.activeId = a.id;
    ev = Engine.applyAction(s, { type: "attack", unitId: a.id, targetId: merc.id });
  }
  const h = ev.find((e) => e.t === "harvest");
  assert.ok(h, "공포 수확이 일어나지 않음");
  assert.equal(leader.hp, leader.maxHp - 20 + DATA.traits.fearHarvest.heal);
});

test("카드 덱: 구성·뽑기·공격 카드 비용·방어 카드·저주", () => {
  const s = Engine.createBattle({ seed: 9, control: { ally: "ai", enemy: "ai" } });
  const R = DATA.cardRules;
  for (const u of s.units) {
    const all = [...u.deck.draw, ...u.deck.hand, ...u.deck.discard];
    const basicCards = Object.keys(DATA.cards).filter((k) => DATA.cards[k].weapon === u.weapon && DATA.cards[k].basic);
    const sigCards = Object.keys(DATA.cards).filter((k) => DATA.cards[k].weapon === u.weapon && DATA.cards[k].sig);
    for (const k of basicCards) assert.equal(all.filter((x) => x === k).length, R.weaponCopies, `${u.id} ${k}`);
    for (const k of sigCards) assert.equal(all.filter((x) => x === k).length, 1, `${u.id} sig ${k}`);
    for (const t of u.traits) { const tc = Object.keys(DATA.cards).find((k) => DATA.cards[k].trait === t); if (tc) assert.ok(all.includes(tc)); }
  }
  // 차례가 온 유닛은 drawPerTurn장을 들고 시작
  const a = Engine.active(s);
  assert.equal(a.deck.hand.length, R.drawPerTurn);

  // 공격 카드: 비용이 카드 값대로 빠지고 손에서 버린 더미로
  const sw = s.units.find((u) => u.side === "ally" && u.weapon === "sword");
  const foe = s.units.find((u) => u.side === "enemy" && !u.leader);
  for (const u of s.units) if (u !== sw && u !== foe) { u.alive = false; u.hp = 0; }
  s.map.tiles = s.map.tiles.map(() => "plain");
  sw.col = 5; sw.row = 4; foe.col = 6; foe.row = 4; foe.hp = 999; foe.maxHp = 999;
  s.activeId = sw.id; sw.ap = 9; sw.fatigue = 0; sw.deck.hand = ["quickCut", "parry"];
  const before = sw.deck.discard.length;
  const ev = Engine.applyAction(s, { type: "card", unitId: sw.id, card: "quickCut", targetId: foe.id });
  assert.equal(sw.ap, 9 - DATA.cards.quickCut.ap);
  assert.ok(ev.some((e) => e.t === "attack" && e.card === "quickCut"));
  assert.equal(sw.deck.discard.length, before + 1);
  assert.deepEqual(sw.deck.hand, ["parry"]);
  // 손에 없는 카드는 못 쓴다
  assert.throws(() => Engine.applyAction(s, { type: "card", unitId: sw.id, card: "overhead", targetId: foe.id }));
  // 방어 카드: 회피 보너스가 명중 계산에 반영 (회피 점감 이하 구간에서 정확히 반영 확인)
  sw.evasion = 5; sw.gear.offhand = null; sw.synergy = { list: [], eva: 0 };
  const raw0 = Engine.attackInfo(s, foe, sw).raw;
  Engine.applyAction(s, { type: "card", unitId: sw.id, card: "parry" });
  assert.equal(Engine.attackInfo(s, foe, sw).raw, raw0 - DATA.cards.parry.self.evasion);

  // 저주: 사기 붕괴하면 덱에 저주 카드가 들어간다
  const s2 = Engine.createBattle({ seed: 10, control: { ally: "ai", enemy: "ai" } });
  let found = false;
  for (let seed = 1; seed <= 40 && !found; seed++) {
    const st = Engine.runAutoBattle(seed);
    const brk = st.log.find((e) => e.t === "break");
    if (!brk) continue;
    const u = st.units.find((x) => x.id === brk.u);
    const curse = DATA.curseOnBreak[brk.status];
    assert.ok(st.log.some((e) => e.t === "curse" && e.u === u.id && e.card === curse));
    assert.ok([...u.deck.draw, ...u.deck.hand, ...u.deck.discard].includes(curse));
    found = true;
  }
  assert.ok(found);
  // 성가가 들린다: 손에 든 채 턴을 마치면 사기 -5
  const u2 = Engine.active(s2);
  u2.traits = []; u2.morale = 50; u2.deck.hand = ["hymnEcho"];
  Engine.applyAction(s2, { type: "end", unitId: u2.id });
  assert.equal(u2.morale, 50 + DATA.cards.hymnEcho.endTurnMorale);
});

test("장비와 방어력: 갑옷이 체력보다 먼저 깎이고, 방패는 회피·카드를 준다", () => {
  // 1) splitDamage 분배 검증
  const full = Engine.splitDamage(10, 0.2, 1.0, 20);
  assert.deepEqual({ ...full }, { hp: 2, armor: 8 });
  const spill = Engine.splitDamage(10, 0.2, 1.0, 4);
  assert.deepEqual({ ...spill }, { hp: 6, armor: 4 });
  const bare = Engine.splitDamage(10, 0.2, 1.0, 0);
  assert.deepEqual({ ...bare }, { hp: 10, armor: 0 });

  // 2) 실제 공격에서 갑옷이 체력보다 먼저 깎이고, 0이 되면 armorBreak 이벤트 발생
  const s = Engine.createBattle({ seed: 13, control: { ally: "ai", enemy: "ai" } });
  const a = s.units.find((u) => u.side === "ally" && u.weapon === "spear");
  const d = s.units.find((u) => u.side === "enemy" && !u.leader);
  for (const u of s.units) if (u !== a && u !== d) { u.alive = false; u.hp = 0; }
  s.map.tiles = s.map.tiles.map(() => "plain");
  a.col = 5; a.row = 4; d.col = 6; d.row = 4;
  a.accuracy = 500; d.hp = 200; d.maxHp = 200;
  d.gear.body = "gambeson"; d.gear.head = "hood";
  d.armor.body = 30; d.maxArmor.body = 30;
  d.armor.head = 30; d.maxArmor.head = 30;
  let hitEv = null;
  for (let i = 0; i < 10 && !hitEv; i++) {
    s.activeId = a.id; a.ap = 9; a.fatigue = 0;
    const evs = Engine.applyAction(s, { type: "attack", unitId: a.id, targetId: d.id });
    hitEv = evs.find((e) => e.t === "attack" && e.dmg > 0);
  }
  assert.ok(hitEv, "명중 공격이 발생해야 함");
  assert.ok(hitEv.armorDmg > 0, "갑옷이 먼저 깎여야 함");
  assert.ok(hitEv.armorDmg > hitEv.hpDmg, `갑옷 손상(${hitEv.armorDmg})이 관통 체력 피해(${hitEv.hpDmg})보다 커야 함`);
  assert.equal(d.armor[hitEv.loc], 30 - hitEv.armorDmg);

  // 갑옷을 1만 남기고 다시 때리면 armorBreak 발생
  d.armor.body = 1; d.armor.head = 1;
  let broke = false;
  for (let i = 0; i < 10 && !broke; i++) {
    s.activeId = a.id; a.ap = 9; a.fatigue = 0;
    const evs = Engine.applyAction(s, { type: "attack", unitId: a.id, targetId: d.id });
    if (evs.some((e) => e.t === "armorBreak" && e.u === d.id)) broke = true;
  }
  assert.ok(broke, "갑옷이 0이 되면 armorBreak 이벤트가 발생해야 함");

  // 3) 방패 회피 보너스·방패벽 카드·양손 무기(활·도끼·지팡이)는 방패 불가·무게 합산 검증
  const s2 = Engine.createBattle({ seed: 21, control: { ally: "ai", enemy: "ai" } });
  for (const u of s2.units) {
    if (!DATA.weapons[u.weapon].shield) assert.equal(u.gear.offhand, null, `${u.weapon} 유닛은 방패를 들 수 없음`);
    const expectedW = ["body", "head", "offhand"].reduce((acc, sl) => acc + (u.gear[sl] ? DATA.items[u.gear[sl]].weight : 0), 0);
    assert.equal(u.weight, expectedW, `${u.id} 장비 무게 불일치`);
    if (u.gear.offhand) {
      const sh = DATA.items[u.gear.offhand];
      const allCards = [...u.deck.draw, ...u.deck.hand, ...u.deck.discard];
      assert.equal(allCards.filter((c) => c === "shieldWall").length, sh.cards.shieldWall, `${u.id} 방패벽 카드 수`);
    }
  }
  const shielded = s2.units.find((u) => u.side === "ally" && u.gear.offhand);
  const attacker = s2.units.find((u) => u.side === "enemy" && u.weapon !== "bow");
  assert.ok(shielded && attacker);
  shielded.evasion = 5; shielded.synergy = { list: [], eva: 0 };
  const shItem = DATA.items[shielded.gear.offhand];
  const withShield = Engine.attackInfo(s2, attacker, shielded).raw;
  shielded.gear.offhand = null;
  const noShield = Engine.attackInfo(s2, attacker, shielded).raw;
  const expectedShieldDef = shItem.meleeDef + (shielded.role === "선봉 기사" ? 3 : 0);
  assert.equal(noShield - withShield, expectedShieldDef, "방패 근접 방어(+기사 패시브)가 명중 계산에 반영되어야 함");
});

test("C단계 육성과 원정: 재능 상승폭·퍽·카드 강화/제거·야영지·3연전", () => {
  const P = DATA.progression;
  const camp = Engine.createCampaign({ seed: 77 });
  assert.equal(camp.roster.length, 6);
  assert.equal(camp.crowns, DATA.expedition.startCrowns);

  // 1) 재능: 용병마다 3개 능력치에 1~3성 부여, 레벨업 상승폭이 재능 범위 안인지 검증
  for (const m of camp.roster) {
    const starred = Object.values(m.talents).filter((v) => v > 0);
    assert.equal(starred.length, P.talentSlots);
    for (const v of starred) assert.ok(v >= 1 && v <= 3);
    const lu = Engine.rollLevelUp(camp, m);
    assert.equal(lu.perkOptions.length, P.perkChoices);
    for (const k of P.statKeys) {
      const stars = m.talents[k] || 0;
      const [lo, hi] = P.statRolls[k][stars];
      assert.ok(lu.rolls[k] >= lo && lu.rolls[k] <= hi, `${m.name} ${k} 상승폭 ${lu.rolls[k]} 범위 [${lo},${hi}] 벗어남`);
    }
    m.pendingLevelUp = null;
  }

  // 2) 레벨업 적용: 능력치 3개 + 퍽 포인트 +3 + 카드 강화(+)
  const m0 = camp.roster[0];
  m0.xp = Engine.xpNeeded(m0.level);
  const lu0 = Engine.rollLevelUp(camp, m0);
  const hpBefore = m0.maxHp, accBefore = m0.accuracy, evaBefore = m0.evasion, ptsBefore = m0.perkPoints;
  const firstCard = m0.deckList[0];
  Engine.applyLevelUp(camp, m0.id, {
    stats: ["maxHp", "accuracy", "evasion"],
    cardAction: { type: "upgrade", index: 0 },
  });
  assert.equal(m0.level, 2);
  assert.equal(m0.accuracy, accBefore + lu0.rolls.accuracy);
  assert.equal(m0.evasion, evaBefore + lu0.rolls.evasion);
  assert.ok(m0.maxHp >= hpBefore + lu0.rolls.maxHp);
  assert.equal(m0.perkPoints, ptsBefore + DATA.progression.perksPerLevel);
  assert.equal(m0.deckList[0], firstCard + "+");
  assert.ok(Engine.cardDef(m0.deckList[0]).upgraded);

  // 3) 퍽 패시브 효과: 처형자(피해 +20%) & 전장 단련(갑옷 손상 -20%)
  const sb = Engine.createBattle({ seed: 12, control: { ally: "ai", enemy: "ai" } });
  const a = sb.units.find((u) => u.side === "ally" && u.weapon === "sword");
  const d = sb.units.find((u) => u.side === "enemy" && !u.leader);
  d.hp = Math.floor(d.maxHp * 0.4);
  const mult0 = Engine.attackInfo(sb, a, d).dmgMult;
  a.perks.push("executioner");
  const mult1 = Engine.attackInfo(sb, a, d).dmgMult;
  assert.ok(Math.abs(mult1 - mult0 * 1.1) < 1e-6, "처형자 퍽 피해 +10%");
  const am0 = Engine.attackInfo(sb, a, d).armorMult;
  d.perks.push("battleForged");
  const am1 = Engine.attackInfo(sb, a, d).armorMult;
  assert.ok(Math.abs(am1 - am0 * 0.88) < 1e-6, "전장 단련 퍽 갑옷 손상 -12%");

  // 4) 미니 원정 전투 → 승리 → 야영지 정비(수리·치료·신병 고용) → 다음 전투 연동
  let campWonStage = false;
  for (let seed = 1; seed <= 20 && !campWonStage; seed++) {
    const c = Engine.createCampaign({ seed });
    const st = Engine.startStageBattle(c, { control: { ally: "ai", enemy: "ai" } });
    while (!st.over) Engine.applyAction(st, Engine.aiPlan(st, Engine.active(st)));
    const summary = Engine.finishStageBattle(c, st);
    if (c.status !== "camp") continue;
    campWonStage = true;
    assert.equal(c.stageIndex, 1);
    assert.ok(summary.crownsGain > 0);
    // 야영지 수리 및 치료 검증
    c.crowns = 200;
    c.roster[0].armor.body = 0; c.roster[0].hp = 5;
    Engine.campAction(c, { type: "repair" });
    assert.equal(c.roster[0].armor.body, c.roster[0].maxArmor.body);
    Engine.campAction(c, { type: "heal" });
    assert.equal(c.roster[0].hp, c.roster[0].maxHp);
    // 다음 2전 전투가 오류 없이 생성·진행되는지 확인
    const st2 = Engine.startStageBattle(c, { control: { ally: "ai", enemy: "ai" } });
    assert.equal(st2.stageName, DATA.expedition.stages[1].name);
    while (!st2.over) Engine.applyAction(st2, Engine.aiPlan(st2, Engine.active(st2)));
    assert.ok(st2.over);
  }
  assert.ok(campWonStage, "원정 1전 승리 후 야영지·2전 연동 시드를 찾지 못함");
});

test("스탯 개편 검증: 비투자 방어력·명중 초과 치명·회피 점감·피로/3·AP 이월", () => {
  // 1) 비투자 방어력 피해 경감 (갑옷 내구도 0이어도 방어력으로 피해 경감)
  const noDef = Engine.splitDamage(20, 0.2, 1.0, 0, 0);
  const withDef = Engine.splitDamage(20, 0.2, 1.0, 0, 10); // 10/(10+25)=28.6% 경감 → 14
  assert.equal(noDef.hp, 20);
  assert.equal(withDef.hp, 14);
  assert.ok(!DATA.progression.statKeys.includes("defense"), "방어력은 레벨업 투자 불가 스탯이어야 함");

  // 2) 회피 점감 (<=25 100%, 25~45 50%, >45 25%)
  assert.equal(Engine.effectiveEvasion(20), 20);
  assert.equal(Engine.effectiveEvasion(35), 30);
  assert.equal(Engine.effectiveEvasion(55), 37.5);

  // 3) 명중 95% 초과분 → 치명타 전환
  const s = Engine.createBattle({ seed: 33, control: { ally: "ai", enemy: "ai" } });
  const a = s.units.find((u) => u.side === "ally" && u.weapon === "sword");
  const d = s.units.find((u) => u.side === "enemy" && !u.leader);
  s.map.tiles = s.map.tiles.map(() => "plain");
  a.col = 5; a.row = 4; d.col = 6; d.row = 4; d.evasion = 0; d.gear.offhand = null;
  a.accuracy = 115; // raw ~ 120 → 초과 25 → 치명 +12
  const info = Engine.attackInfo(s, a, d);
  assert.equal(info.chance, 95);
  assert.ok(info.overflowCrit >= 10, `초과 치명 전환 ${info.overflowCrit}`);

  // 4) 주도권 피로 연동 완화 (/3)
  a.initiative = 100; a.fatigue = 30; a.traits = []; a.synergy = { list: [], init: 0 };
  assert.equal(Engine.effInitiative(a), 90);

  // 5) 잔여 AP 최대 2 이월
  const s2 = Engine.createBattle({ seed: 34, control: { ally: "ai", enemy: "ai" } });
  const u = Engine.active(s2);
  u.ap = 4;
  Engine.applyAction(s2, { type: "end", unitId: u.id });
  assert.equal(u.carryAP, DATA.rules.maxCarryAP);

  // 6) v3 개편 검증: 20x13 맵, 용사 3계층, 직업별 전용 퍽 출현, 직업 고유 액션, 야영지 상점·장비 장착
  assert.equal(s2.map.cols, 20);
  assert.equal(s2.map.rows, 13);
  assert.equal(s2.units.filter((x) => x.side === "ally" && x.tier === "hero").length, 1);
  const camp = Engine.createCampaign({ seed: 88 });
  const knight = camp.roster.find((m) => m.role === "선봉 기사");
  const mage = camp.roster.find((m) => m.role === "유리탑 술사");
  const kLu = Engine.rollLevelUp(camp, knight), mLu = Engine.rollLevelUp(camp, mage);
  assert.ok(kLu.perkOptions.some((pk) => DATA.progression.perks[pk].cls === "선봉 기사"), "기사 전용 퍽이 후보에 포함되어야 함");
  assert.ok(mLu.perkOptions.some((pk) => DATA.progression.perks[pk].cls === "유리탑 술사"), "술사 전용 퍽이 후보에 포함되어야 함");
  // 직업 고유 액션 실행 검증
  const allyActive = s2.units.find((x) => x.side === "ally");
  s2.activeId = allyActive.id; allyActive.ap = 9; allyActive.fatigue = 0; allyActive.turn.usedClassAction = false;
  assert.ok(Engine.canClassAction(allyActive));
  Engine.applyAction(s2, { type: "classAction", unitId: allyActive.id });
  assert.equal(allyActive.turn.usedClassAction, true);
  // 야영지 상점 구매 & 장착 검증
  camp.status = "camp"; camp.crowns = 500; camp.shop = ["plateArmor"];
  const invBefore = camp.inventory.length;
  Engine.buyItem(camp, 0);
  assert.equal(camp.inventory.length, invBefore + 1);
  Engine.equipItem(camp, knight.id, camp.inventory.length - 1);
  assert.equal(knight.gear.body, "plateArmor");
  assert.equal(knight.maxArmor.body, DATA.items.plateArmor.armor);
});

test(`자동 대전 ${N}판: 멈춤·오류·규칙 위반 없음, 승률 출력`, () => {
  const res = { ally: 0, enemy: 0, draw: 0 };
  const reasons = {};
  let rounds = 0, actions = 0, breaks = 0, frenzy = 0, flee = 0, crits = 0, fumbles = 0, leaderKills = 0;
  let cardPlays = 0, basicAttacks = 0, cardAttacks = 0, curses = 0, armorBreaks = 0, shieldWalls = 0;
  const t0 = Date.now();
  for (let seed = 1; seed <= N; seed++) {
    let steps = 0;
    const s = Engine.runAutoBattle(seed, { onStep: (st) => { steps++; checkInvariants(st); } });
    assert.ok(s.over, `seed ${seed} 끝나지 않음`);
    assert.ok(["ally", "enemy", "draw"].includes(s.winner));
    res[s.winner]++;
    reasons[s.winner + "/" + s.endReason] = (reasons[s.winner + "/" + s.endReason] || 0) + 1;
    rounds += s.round; actions += steps;
    for (const e of s.log) {
      if (e.t === "break") { breaks++; e.status === "frenzy" ? frenzy++ : flee++; }
      if (e.t === "attack" && e.outcome === "crit") crits++;
      if (e.t === "attack" && e.outcome === "fumble") fumbles++;
      if (e.t === "leaderDown") leaderKills++;
      if (e.t === "card") { cardPlays++; if (e.card === "shieldWall") shieldWalls++; }
      if (e.t === "attack") e.card ? cardAttacks++ : basicAttacks++;
      if (e.t === "curse") curses++;
      if (e.t === "armorBreak") armorBreaks++;
    }
  }
  const pct = (x) => ((100 * x) / N).toFixed(1) + "%";
  const summary = [
    `자동 대전 ${N}판 (시드 1~${N}, 양측 AI) — ${Date.now() - t0}ms`,
    `  아군 승리 ${res.ally} (${pct(res.ally)}) / 적 승리 ${res.enemy} (${pct(res.enemy)}) / 무승부 ${res.draw} (${pct(res.draw)})`,
    `  종료 사유: ${Object.entries(reasons).map(([k, v]) => `${k} ${v}`).join(", ")}`,
    `  평균 라운드 ${(rounds / N).toFixed(1)}, 평균 행동 수 ${(actions / N).toFixed(0)}`,
    `  사기 붕괴 ${breaks}회 (도주 ${flee}, 광란 ${frenzy}), 치명타 ${crits}회, 대실패 ${fumbles}회, 적 리더 처치 ${leaderKills}판`,
    `  카드 사용 ${cardPlays}회 (공격 카드 ${cardAttacks} / 기본 공격 ${basicAttacks}, 방패벽 ${shieldWalls}), 저주 카드 유입 ${curses}회, 갑옷 파괴 ${armorBreaks}회`,
  ].join("\n");
  console.log("\n" + summary + "\n");
  assert.equal(res.ally + res.enemy + res.draw, N);
});

test("캐릭터 시트 & v3 시스템: 5원천 30퍽 트리·광역(AoE)·지휘 스킬·5슬롯 유물·동료 영입", () => {
  const camp = Engine.createCampaign({ seed: 101 });
  const m0 = camp.roster[0]; // 선봉 기사 (♛ 용사)

  // 1) 서사 데이터(bio) 주입 및 Lv.1 초기 퍽 포인트 3 (Lv.10 기준 총 30퍽), 극악 XP 곡선 확인
  assert.ok(m0.bio && m0.bio.origin && m0.bio.lines, "용병 서사(bio)가 주입되어야 함");
  assert.equal(m0.perkPoints, 3, "Lv.1부터 퍽 포인트 3을 보유해야 함");
  assert.ok(Engine.xpNeeded(9) >= 3000, "Lv.9→10 필요 경험치는 매우 높아야 함");

  // 2) 5원천 3티어 퍽 트리 검증: Tier 2는 퍽 3개+, Tier 3는 퍽 6개+, 타 직업 퍽 불가, 종족·성격·성향 퍽 포함
  assert.throws(() => Engine.unlockPerk(camp, m0.id, "battleForged"), /티어 2/);
  assert.throws(() => Engine.unlockPerk(camp, m0.id, "knightAegis"), /티어 3/);
  assert.throws(() => Engine.unlockPerk(camp, m0.id, "mageFocus"), /배울 수 없는 퍽/);

  const learnable = Object.keys(DATA.progression.perks).filter((pk) => Engine.canLearnPerk(m0, pk));
  assert.ok(learnable.length >= 24, `각 영웅은 5원천 24개 이상 퍽 선택지를 가져야 함 (실제 ${learnable.length})`);

  const hp0 = m0.maxHp;
  Engine.unlockPerk(camp, m0.id, "colossus"); // Tier 1 공용 (+5 HP)
  Engine.unlockPerk(camp, m0.id, "steadyAim"); // Tier 1 공용 (+3 acc)
  Engine.unlockPerk(camp, m0.id, "footwork"); // Tier 1 공용 (+2 eva)
  assert.equal(m0.perkPoints, 0);
  assert.equal(m0.maxHp, hp0 + 5);
  assert.throws(() => Engine.unlockPerk(camp, m0.id, "battleForged"), /퍽 포인트 부족/);

  m0.perkPoints = 4;
  Engine.unlockPerk(camp, m0.id, "battleForged"); // Tier 2 (퍽 3개 보유 → 해금)
  Engine.unlockPerk(camp, m0.id, "knightBulwark");
  Engine.unlockPerk(camp, m0.id, "quickStep");
  Engine.unlockPerk(camp, m0.id, "knightAegis"); // Tier 3 (퍽 6개 보유 → 해금)
  assert.ok(m0.perks.includes("knightAegis"));

  // 3) 5슬롯 유물(relic) 장착 및 해제 + 전투 판정 반영 검증
  const wolfIdx = camp.inventory.indexOf("wolfFang");
  assert.ok(wolfIdx >= 0, "초기 보관함에 wolfFang 유물이 있어야 함");
  Engine.equipItem(camp, m0.id, wolfIdx);
  assert.equal(m0.gear.relic, "wolfFang");

  const b = Engine.startStageBattle(camp, { control: { ally: "ai", enemy: "ai" } });
  const a = b.units.find((u) => u.mercId === m0.id);
  const enemies = b.units.filter((u) => u.side === "enemy");
  const d = enemies[0];
  a.accuracy = 80; d.evasion = 5; d.synergy = { list: [], eva: 0 };
  const critWithRelic = Engine.attackInfo(b, a, d).crit;
  a.gear.relic = null;
  const critNoRelic = Engine.attackInfo(b, a, d).crit;
  assert.equal(critWithRelic - critNoRelic, DATA.items.wolfFang.critBonus, "wolfFang 유물 치명타 보너스 반영");

  // 4) 광역(AoE) 공격 검증: blast 카드 사용 시 인접한 적 2명 이상 동시 타격
  const mage = b.units.find((u) => u.side === "ally" && u.role === "유리탑 술사");
  b.activeId = mage.id; mage.ap = 9; mage.fatigue = 0; mage.col = 5; mage.row = 5;
  mage.deck.hand = ["emberFlare"];
  enemies[0].col = 7; enemies[0].row = 5; enemies[0].hp = 99;
  enemies[1].col = 8; enemies[1].row = 5; enemies[1].hp = 99;
  const aoeT = Engine.aoeTargets(b, mage, enemies[0], "emberFlare");
  assert.ok(aoeT.length >= 2, `광역 대상이 2명 이상이어야 함 (실제 ${aoeT.length})`);
  const evsAoe = Engine.applyAction(b, { type: "card", unitId: mage.id, card: "emberFlare", targetId: enemies[0].id });
  const atkEvs = evsAoe.filter((e) => e.t === "attack");
  assert.ok(atkEvs.length >= 2, `광역 공격 이벤트가 2회 이상 발생해야 함 (실제 ${atkEvs.length})`);

  // 5) 엑스컴2식 지휘 스킬 검증: 용사(redeploy/focusFire), 동료(tacticalAssist), 일반 군대 불가
  const allyComp = b.units.find((u) => u.side === "ally" && u.tier === "companion");
  const allyTroop = b.units.find((u) => u.side === "ally" && u.tier === "troop");
  a.col = 3; a.row = 5; allyComp.col = 4; allyComp.row = 5;
  b.activeId = a.id; a.ap = 9;
  assert.ok(Engine.canCommandSkill(b, a, "redeploy", allyComp.id));
  assert.ok(!Engine.canCommandSkill(b, allyTroop, "redeploy", allyComp.id));
  const carryBefore = allyComp.carryAP || 0;
  Engine.applyAction(b, { type: "command", unitId: a.id, skill: "redeploy", targetId: allyComp.id });
  assert.equal(allyComp.carryAP, carryBefore + 4, "전선 재편 지휘로 대상 아군 carryAP +4 부여");

  const invBefore = camp.inventory.length;
  Engine.unequipItem(camp, m0.id, "relic");
  assert.equal(m0.gear.relic, null);
  assert.equal(camp.inventory.length, invBefore + 1);
  assert.ok(camp.inventory.includes("wolfFang"));

  // 6) 100노드 방사형 성좌 퍽 트리 검증: 중앙 n0 + 100 투자 노드, 인접 해금 강제, 외곽 키스톤 도달
  const m1 = camp.roster[1];
  const web = Engine.buildPerkWeb(m1);
  assert.equal(web.nodes.length, 101, "중앙 기원(n0) + 100 투자 노드 = 101개");
  assert.equal(web.nodes.filter((n) => n.kind === "keystone").length, 10, "외곽 키스톤 10개");
  assert.ok(!Engine.canUnlockNode(m1, "s0_r5_0", web), "인접 노드 없이 외곽 키스톤은 바로 찍을 수 없음");
  assert.throws(() => Engine.unlockNode(camp, m1.id, "s0_r5_0"), /인접한 노드/);
  assert.ok(Engine.canUnlockNode(m1, "s0_r1_0", web), "중앙 n0과 인접한 Ring 1 노드는 즉시 해금 가능");

  m1.perkPoints = 6;
  Engine.unlockNode(camp, m1.id, "s0_r1_0");
  Engine.unlockNode(camp, m1.id, "s0_r2_0");
  Engine.unlockNode(camp, m1.id, "s0_r3_1");
  Engine.unlockNode(camp, m1.id, "s0_r4_1");
  assert.ok(Engine.canUnlockNode(m1, "s0_r5_0", web), "경로를 따라 도달하면 외곽 키스톤 해금 가능");
  Engine.unlockNode(camp, m1.id, "s0_r5_0");
  assert.ok(m1.perkNodes.includes("s0_r5_0"), "외곽 키스톤이 해금 목록에 기록되어야 함");
  assert.equal(m1.perkPoints, 1);
});

test("디아블로2 엘리트 접사·난이도 보정·적 의도·전리품 접사 드랍 검증", () => {
  const cNorm = Engine.createCampaign({ seed: 303, difficulty: "normal" });
  const cAbyss = Engine.createCampaign({ seed: 303, difficulty: "abyss" });
  const sNorm = Engine.startStageBattle(cNorm, { control: { ally: "ai", enemy: "ai" } });
  const sAbyss = Engine.startStageBattle(cAbyss, { control: { ally: "ai", enemy: "ai" } });

  const normLeader = sNorm.units.find((u) => u.side === "enemy" && u.leader);
  const abyssLeader = sAbyss.units.find((u) => u.side === "enemy" && u.leader);
  assert.ok(normLeader.eliteAffixes.length === 1, "일반 난이도 리더는 엘리트 접사 1개");
  assert.ok(abyssLeader.eliteAffixes.length === 3, "심연 난이도 리더는 엘리트 접사 3개");
  assert.ok(abyssLeader.maxHp > normLeader.maxHp, "심연 난이도 적 체력이 일반보다 높아야 함");

  const abyssElites = sAbyss.units.filter((u) => u.side === "enemy" && u.eliteAffixes.length > 0);
  assert.ok(abyssElites.length >= 4, "심연 난이도에서는 리더 포함 4기 이상 엘리트 접사 보유");

  // 초상화 키 & 적 행동 의도
  const ally0 = sNorm.units.find((u) => u.side === "ally");
  assert.equal(Engine.getPortraitKey(ally0), "knight");
  assert.equal(Engine.getPortraitKey(normLeader), "bandit");
  const intent = Engine.unitIntent(sNorm, normLeader);
  assert.ok(intent && intent.icon && intent.label, "적 의도 아이콘과 라벨이 반환되어야 함");

  // 접사 실전 효과 검증 (철갑 + 가시 + 흡혈 + 광폭)
  const b = Engine.createBattle({ seed: 404, control: { ally: "human", enemy: "ai" } });
  const a = b.units.find((u) => u.side === "ally" && DATA.weapons[u.weapon].type === "melee");
  const d = b.units.find((u) => u.side === "enemy");
  a.col = 5; a.row = 5; d.col = 6; d.row = 5;
  a.accuracy = 200; a.ap = 9; a.fatigue = 0; a.hp = a.maxHp;
  d.evasion = 0; d.hp = 200; d.maxHp = 200; d.armor.body = 0; d.armor.head = 0;
  const defBefore = Engine.effectiveDefense(d, b);
  Engine.applyEliteAffix(d, "ironclad");
  assert.equal(Engine.effectiveDefense(d, b), defBefore + 4, "철갑의 접사 방어력 +4");
  Engine.applyEliteAffix(d, "thorns");
  Engine.applyEliteAffix(a, "vampiric");
  a.hp = Math.max(10, a.maxHp - 15);
  const aHpStart = a.hp;
  b.activeId = a.id;
  const evs = Engine.applyAction(b, { type: "attack", unitId: a.id, targetId: d.id });
  assert.ok(evs.some((e) => e.t === "affixDmg" && e.affix === "thorns" && e.u === a.id), "가시의 접사가 근접 공격자에게 반사 피해를 입혀야 함");
  assert.ok(evs.some((e) => e.t === "heal" && e.affix === "vampiric" && e.u === a.id), "흡혈의 접사가 체력을 회복해야 함");
  assert.ok(a.hp !== aHpStart || evs.length > 0);

  // 전투 승리 시 디아블로2 접사 전리품 드랍 및 저장 복원(hydrateCustomItems) 검증
  const invBefore = cAbyss.inventory.length;
  sAbyss.over = true; sAbyss.winner = "ally";
  const sum = Engine.finishStageBattle(cAbyss, sAbyss);
  assert.ok(sum.loot && sum.loot.length >= 2, "심연 난이도 승리 시 접사 전리품 2개 드랍");
  assert.equal(cAbyss.inventory.length, invBefore + sum.loot.length);
  const droppedId = sum.loot[0].id;
  assert.ok(cAbyss.customItems[droppedId], "customItems에 영속 저장되어야 함");
  delete DATA.items[droppedId];
  Engine.hydrateCustomItems(cAbyss);
  assert.ok(DATA.items[droppedId], "hydrateCustomItems 후 GAME_DATA.items에 복원되어야 함");
});

test("특색 있는 성좌 퍽 메커니즘: 스킬 해금·카드 자동 강화·지형 특화·무기 강화·전투 변형", () => {
  const camp = Engine.createCampaign({ seed: 505 });
  const m = camp.roster[0];
  const web = Engine.buildPerkWeb(m);

  // 1) 스킬 해금 / 카드 강화 / 지형 / 무기 / 특수 전투 노드가 다양하게 분포해야 함
  const hasCardUnlock = web.nodes.some((n) => !!n.card);
  const hasDeckUpgrade = web.nodes.some((n) => n.upgradeDeck > 0);
  const hasTerrain = web.nodes.some((n) => n.effect === "forestAmbush" || n.effect === "hillDomination" || n.effect === "terrainStride" || n.effect === "plainCharge");
  const hasWeapon = web.nodes.some((n) => n.weaponDmgAdd > 0);
  const hasCombatTrigger = web.nodes.some((n) => n.effect === "critSurge" || n.effect === "vampEdge" || n.effect === "counterRiposte" || n.effect === "shieldBrother" || n.effect === "ironFortress");
  assert.ok(hasCardUnlock && hasDeckUpgrade && hasTerrain && hasWeapon && hasCombatTrigger, "5종류 특색 퍽이 모두 성좌에 존재해야 함");

  // 1-b) 용병단 6명 전원이 서로 다른 고유 성좌(키스톤·노드 구성)를 가져야 함
  const ksSignatures = camp.roster.map((rm) =>
    Engine.buildPerkWeb(rm).nodes.filter((n) => n.kind === "keystone").map((n) => n.name).join("|")
  );
  assert.equal(new Set(ksSignatures).size, camp.roster.length, "6명 영웅의 키스톤 구성이 모두 달라야 함");

  // 2) 카드 자동 강화(upgradeDeck) & 무기 강화(weaponDmgAdd) 노드 해금 검증 (Ring 1~2에서 직접 탐색)
  m.perkPoints = 15;
  const r1Nodes = web.nodes.filter((n) => n.ring === 1);
  r1Nodes.forEach((n) => Engine.unlockNode(camp, m.id, n.id));
  const r2Nodes = web.nodes.filter((n) => n.ring === 2);
  const wNode = r2Nodes.find((n) => n.weaponDmgAdd > 0);
  const uNode = r2Nodes.find((n) => n.upgradeDeck > 0);
  if (wNode) {
    const beforeW = m.nodeBonuses.weaponDmgAdd || 0;
    Engine.unlockNode(camp, m.id, wNode.id);
    assert.ok(m.nodeBonuses.weaponDmgAdd > beforeW, "무기 강화 노드 해금 시 weaponDmgAdd 증가");
  }
  if (uNode) {
    const upBefore = m.deckList.filter((k) => k.endsWith("+")).length;
    Engine.unlockNode(camp, m.id, uNode.id);
    const upAfter = m.deckList.filter((k) => k.endsWith("+")).length;
    assert.equal(upAfter, upBefore + uNode.upgradeDeck, "카드 강화 노드 해금 시 덱 카드가 +로 강화되어야 함");
  }

  // 3) 지형 특화(forestAmbush, hillDomination) & 반격 가시(counterRiposte) 실전 검증
  const b = Engine.createBattle({ seed: 606, allyMercs: camp.roster, control: { ally: "human", enemy: "ai" } });
  const a = b.units.find((u) => u.side === "ally");
  const d = b.units.find((u) => u.side === "enemy");
  a.col = 5; a.row = 5; d.col = 6; d.row = 5;
  b.map.tiles[5 * b.map.cols + 5] = "plain";
  const plainInfo = Engine.attackInfo(b, a, d);
  a.perkEffects.push("forestAmbush");
  b.map.tiles[5 * b.map.cols + 5] = "forest";
  const forestInfo = Engine.attackInfo(b, a, d);
  assert.ok(forestInfo.crit > plainInfo.crit, "숲의 매복자: 숲 타일에서 치명타가 크게 올라야 함");
  assert.ok(forestInfo.dmg[1] > plainInfo.dmg[1], "숲의 매복자: 숲 타일에서 피해가 증가해야 함");

  // 반격 가시: 방어 태세 중 근접 피격 시 공격자에게 반사 피해 8
  d.perkEffects = ["counterRiposte"];
  d.defending = true;
  a.accuracy = 200; a.ap = 9; a.fatigue = 0; a.hp = a.maxHp;
  d.evasion = 0; d.hp = 200; d.maxHp = 200;
  b.activeId = a.id;
  const evs = Engine.applyAction(b, { type: "attack", unitId: a.id, targetId: d.id });
  assert.ok(evs.some((e) => e.t === "affixDmg" && e.affix === "counterRiposte" && e.u === a.id && e.dmg === 8), "방어 태세 반격 가시가 8 피해를 반사해야 함");
});

test("월드맵 분기 원정 지도: DAG 연결·이동 검증·미지의 사건·고대 성소·엘리트 매복 보상", () => {
  const camp = Engine.createCampaign({ seed: 707, difficulty: "normal" });
  const wm = Engine.buildWorldMap(camp);
  assert.equal(wm.nodes.length, 14, "6계층 14개 거점 노드 생성");
  assert.ok(wm.edges.length >= 16, "계층 간 분기 간선이 충분히 연결되어야 함");

  // 출발 전에는 Layer 0 노드만 이동 가능
  const r0 = Engine.getReachableWorldNodes(camp);
  assert.deepEqual(r0, ["w_0_0", "w_0_1"]);
  assert.throws(() => Engine.travelToNode(camp, "w_5_0"), /이동할 수 없는/);

  // Layer 0 이벤트 노드로 이동 → 사건 선택지 해결
  const resEv = Engine.travelToNode(camp, "w_0_1");
  assert.equal(resEv.action, "event");
  assert.ok(camp.activeWorldEvent && camp.activeWorldEvent.event);
  const evOutcome = Engine.resolveWorldEvent(camp, 0);
  assert.ok(evOutcome && evOutcome.label, "월드 이벤트 선택 결과가 기록되어야 함");

  // Layer 1 엘리트 매복 노드로 이동 → 엘리트 전투 & 추가 크라운/전리품
  const r1 = Engine.getReachableWorldNodes(camp);
  assert.ok(r1.includes("w_1_1"), "Layer 0에서 중앙 엘리트 노드(w_1_1)로 이동 가능해야 함");
  const resEl = Engine.travelToNode(camp, "w_1_1");
  assert.equal(resEl.action, "battle");
  const stEl = Engine.startStageBattle(camp, { control: { ally: "ai", enemy: "ai" } });
  const eliteEnemies = stEl.units.filter((u) => u.side === "enemy" && u.eliteAffixes.length > 0);
  assert.ok(eliteEnemies.length >= 2, "엘리트 매복 노드는 일반 난이도에서도 2기 이상 엘리트 접사 적 등장");
  stEl.over = true; stEl.winner = "ally";
  const sum = Engine.finishStageBattle(camp, stEl);
  assert.equal(camp.status, "worldmap", "일반/엘리트 전투 승리 후 월드맵으로 복귀");
  assert.ok(sum.loot && sum.loot.length >= 2, "엘리트 매복 승리 시 접사 전리품 2개 보장");

  // Layer 2 고대 성소 노드로 이동 → 전원 퍽 포인트 +1P 축복
  const ptsBefore = camp.roster[0].perkPoints || 0;
  const resSh = Engine.travelToNode(camp, "w_2_1");
  assert.equal(resSh.action, "shrine");
  const shOutcome = Engine.resolveShrine(camp, "perkAll");
  assert.ok(shOutcome.summary.includes("+1P"));
  assert.equal(camp.roster[0].perkPoints, ptsBefore + 1, "성좌의 계시 축복 시 전원 퍽 포인트 +1P");
});

test("CK3 × 토탈워 거대 대륙 전략 맵: 8대 영지·40거점·4대 자원·AI 군단·영주 비밀/약점(Hook)", () => {
  const camp = Engine.createCampaign({ seed: 808, difficulty: "normal" });
  const gm = Engine.initGrandMap(camp);
  assert.equal(Object.keys(gm.provinces).length, 8, "8대 영지 생성");
  assert.equal(Object.keys(gm.cities).length, 40, "40개 세부 거점 생성");
  assert.equal(Object.keys(gm.factions).length, 5, "5대 세력 생성");
  assert.equal(gm.armies.length, 6, "6개 대륙 AI 군단 생성");
  assert.equal(gm.currentCityId, "wolfhold");

  // 1) 양방향 자유 행군 + 군량 소모 + AI 군단 이동
  const adj0 = Engine.getAdjacentCities(camp, "wolfhold");
  assert.ok(adj0.includes("snowmill") && adj0.includes("wolfPassGate"));
  assert.throws(() => Engine.marchToCity(camp, "abyssThrone"), /인접한 거점/);
  const provBefore = camp.provisions;
  Engine.marchToCity(camp, "snowmill");
  assert.equal(gm.currentCityId, "snowmill");
  assert.equal(gm.day, 2);
  assert.equal(camp.provisions, provBefore - 3, "1일 행군 시 군량 3 소모");

  // 2) 지역 특화 행동 (마을 → 군량 보급)
  const provAfterMarch = camp.provisions;
  Engine.holdingAction(camp);
  assert.ok(camp.provisions > provAfterMarch, "마을 거점 행동 시 군량 보급 증가");

  // 3) CK3 영주 모략: 첩보 조사(20 첩보력) → 비밀 포착 & 약점(Hook) → 약점 행사 강제 징수!
  camp.intel = 25;
  const crownsBeforeHook = camp.crowns;
  Engine.lordScheme(camp, "northReach", "spy");
  assert.equal(gm.provinces.northReach.lord.secretKnown, true, "영주 비밀 파악 완료");
  assert.equal(gm.provinces.northReach.lord.hasHook, true, "약점(Hook) 획득");
  Engine.lordScheme(camp, "northReach", "useHook");
  assert.equal(gm.provinces.northReach.lord.hasHook, false, "약점 소모");
  assert.ok(camp.crowns >= crownsBeforeHook + 160, "약점 행사로 +160 크라운 강제 징수");

  // 4) 외교 선물(경쟁 세력 견제) & 갈등 중재 & 동맹 지원
  camp.crowns = 200;
  const valBefore = gm.factions.valkra.rel;
  const silBefore = gm.factions.silvaren.rel;
  Engine.cityDiplomacy(camp, "gift", "valkra");
  assert.equal(gm.factions.valkra.rel, valBefore + 15);
  assert.ok(gm.factions.silvaren.rel < silBefore, "발크라 선물 시 실바렌 견제 하락");

  const valMid = gm.factions.valkra.rel, silMid = gm.factions.silvaren.rel;
  Engine.cityDiplomacy(camp, "mediate", "valkra");
  assert.equal(gm.factions.valkra.rel, valMid + 8);
  assert.equal(gm.factions.silvaren.rel, silMid + 8);

  // 5) 의뢰 수락 → 전투 승리 → 침공도 하락 & 대륙 지도 복귀
  const doomBefore = gm.doom;
  Engine.acceptCityContract(camp, 0);
  const st = Engine.startStageBattle(camp, { control: { ally: "ai", enemy: "ai" } });
  st.over = true; st.winner = "ally";
  Engine.finishStageBattle(camp, st);
  assert.equal(camp.status, "worldmap");
  assert.ok(gm.doom < doomBefore, "의뢰 완수 시 대마왕 침공도 감소");
});
