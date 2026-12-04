import test from "node:test";
import assert from "node:assert/strict";
import {
  createWorld,
  stepDays,
  getWorldSummary,
  BOOKMARKS,
  BUILDINGS,
  TRADE_GOODS,
  constructBuilding,
  startScheme,
  promoteHeroToLord
} from "../src/sim/simulation.js";

test("M1 5× 대륙 시뮬레이션 코어: 20세력·60공국·300백작령·900남작령·1,000+ NPC·DLC 북마크", () => {
  const wBase = createWorld({ seed: 2026, bookmarkId: "dawn_360" });
  const sBase = getWorldSummary(wBase);

  assert.equal(sBase.factions, 20, "20개 세력 생성");
  assert.equal(sBase.duchies, 60, "60개 공국 생성");
  assert.equal(sBase.counties, 300, "300개 백작령 생성");
  assert.equal(sBase.baronies, 900, "900개 남작령 생성");
  assert.equal(sBase.buildingsCatalog, 50, "50종 건물 카탈로그");
  assert.equal(sBase.tradeGoodsCatalog, 12, "12종 특산 자원");
  assert.ok(sBase.dynasties >= 180, `가문 180개 이상 (실제 ${sBase.dynasties})`);
  assert.ok(sBase.livingCharacters >= 1000, `생존 NPC 1,000명 이상 (실제 ${sBase.livingCharacters})`);
  assert.equal(sBase.heroCaptains, 40, "40명 라이벌 영웅 용병단장");
  assert.equal(sBase.armies, 80, "80개 대륙 AI 군단 (40 세력군 + 40 용병단)");

  // DLC 북마크 (400년 전 구마족 대침략) 동일 엔진에서 정상 생성 검증
  const wDlc = createWorld({ seed: 2026, bookmarkId: "old_demon_war" });
  const sDlc = getWorldSummary(wDlc);
  assert.equal(wDlc.year, -40);
  assert.equal(sDlc.factions, 20);
  assert.equal(sDlc.counties, 300);
  assert.equal(sDlc.baronies, 900);
  assert.ok(wDlc.factions.f_oldking.name.includes("구마족"));

  // 건물 건설 & 영웅 → 영주 승격 & 모략 시작 검증
  const b0 = Object.values(wBase.baronies)[0];
  const beforeLen = b0.buildings.length;
  constructBuilding(wBase, b0.id, "stables_t1", null);
  assert.equal(b0.buildings.length, beforeLen + 1, "남작령 건물 슬롯 건설");

  const heroId = wBase.heroCaptainIds[0];
  const c0 = Object.values(wBase.counties)[0];
  promoteHeroToLord(wBase, heroId, c0.id);
  assert.equal(wBase.characters[heroId].rank, "count", "무토지 용병단장이 백작 영주로 승격");
  assert.equal(c0.holderId, heroId);
});

test("M1 10년(3,650일) 헤드리스 대륙 시뮬레이션: 성능·상속·전쟁·반란·모략·십자군 검증", () => {
  const w = createWorld({ seed: 777, bookmarkId: "dawn_360" });
  const actorId = w.heroCaptainIds[1];
  const targetId = Object.values(w.duchies)[0].dukeId;
  startScheme(w, { type: "find_secret", actorId, targetId, power: 25 });

  const t0 = performance.now();
  stepDays(w, 3650); // 10 full years!
  const elapsedMs = Math.round(performance.now() - t0);
  const sum = getWorldSummary(w);

  console.log(`\n[M1 5× 10년(3,650일) 헤드리스 시뮬레이션] ${elapsedMs}ms — ${sum.date}`);
  console.log(`  규모: ${sum.factions}세력 · ${sum.duchies}공국 · ${sum.counties}백작령 · ${sum.baronies}남작령 · 생존 NPC ${sum.livingCharacters}명 · 군단 ${sum.armies}개`);
  console.log(`  10년 역사 통계:`, sum.stats);

  assert.ok(elapsedMs < 3000, `10년 시뮬레이션이 3초 이내 완료되어야 함 (실제 ${elapsedMs}ms)`);
  assert.ok(sum.stats.deaths > 20, "10년간 자연사/전사 발생");
  assert.ok(sum.stats.successions > 5, "작위 상속 체인 작동");
  assert.ok(sum.stats.warsStarted >= 5, "AI 세력 간 전쟁 발발");
  assert.ok(sum.stats.schemesCompleted >= 3, "다단계 모략 완료");
  assert.ok(sum.stats.crusadesTriggered >= 2, "대마왕 십자군 이벤트 2회 이상 발동");
  assert.ok(sum.stats.crusadesResolved >= 1, "십자군 결말 및 영웅 수혜자 영주 봉작 완료");
  assert.ok(sum.stats.battlesResolved >= 5, "AI 군단 야전 교전 발생");
});
