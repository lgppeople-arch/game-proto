import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "./load-page.mjs";

const pick = (page, code) => JSON.parse(page.run(`JSON.stringify(${code})`));

// ---------------------------------------------------------------- 심연 탈출
const GEAR = `{ id: 901, slot: "weapon", rar: "mythic", plus: 0, name: "신화검", icon: "", bonus: { might: 0.4 }, statTxt: "", val: 1200 }`;

test("심연 탈출: 다시 접속해도 아이템 번호가 겹치지 않는다", () => {
  let page = openPage("survivors");
  for (let i = 0; i < 3; i++) {
    page.run(`META.stash.push(generateLootItem(3, true), generateLootItem(3, true)); saveMeta();`);
    page = page.reload();
  }
  const ids = pick(page, "META.stash.map((x) => x.id)");
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(page.errors, []);
  page.close();
});

test("심연 탈출: 예전 저장의 겹친 번호를 고쳐, 누른 아이템만 분해된다", () => {
  let page = openPage("survivors");
  page.run(`META.stash = [{ ...${GEAR}, id: 200 }, { ...${GEAR}, id: 200, rar: "common", name: "잡템" }]; saveMeta();`);
  page = page.reload();
  page.win.document.querySelectorAll("[data-salvage]")[1].click();
  assert.deepEqual(pick(page, "META.stash.map((x) => x.name)"), ["신화검"]);
  page.close();
});

test("심연 탈출: 레이드 도중 새로고침하면 장착 장비를 잃고, 한 번만 처리된다", () => {
  let page = openPage("survivors");
  page.run(`META.loadout.weapon = ${GEAR}; saveMeta(); startRaid();`);
  page = page.reload();
  assert.equal(page.run("META.loadout.weapon"), null);
  assert.ok(page.win.document.getElementById("endOverlay").classList.contains("show"));
  page.run(`META.loadout.weapon = ${GEAR}; saveMeta();`);
  page = page.reload();
  assert.equal(page.run("META.loadout.weapon.name"), "신화검");
  page.close();
});

test("심연 탈출: 정상 탈출하면 장비가 남고 다음 접속에도 그대로다", () => {
  let page = openPage("survivors");
  page.run(`META.loadout.weapon = ${GEAR}; saveMeta(); startRaid(); finishRaid(true);`);
  page = page.reload();
  assert.equal(page.run("META.loadout.weapon.name"), "신화검");
  page.close();
});

test("심연 탈출: 보스를 잡은 순간 레벨업해도 유물 상자가 이어서 열린다", () => {
  const page = openPage("survivors");
  const shown = (id) => page.win.document.getElementById(id).classList.contains("show");
  page.run(`startRaid(); G.p.invuln = 99; spawnBoss(1); G.boss.hp = 1; damageEnemy(G.boss, 99); queueRaidModal(triggerLevelUp); update(1 / 30);`);
  assert.ok(shown("levelOverlay"));
  assert.ok(!shown("artifactOverlay"));
  page.win.document.querySelector("#levelOverlay .up-card").click();
  page.run(`G.enemies = []; for (let i = 0; i < 40 && !G.paused; i++) { G.hitstop = 0; update(1 / 30); }`);
  assert.ok(shown("artifactOverlay"));
  assert.ok(!shown("levelOverlay"));
  page.close();
});

test("심연 탈출: 반지를 강화하면 치명타와 쿨감이 오르고 접두어 표기가 남는다", () => {
  const page = openPage("survivors");
  page.run(`META.gold = 9999; META.scrap = 99; META.stash = [{ id: 900, slot: "ring", rar: "rare", plus: 0, name: "반지", icon: "", bonus: { crit: 0.07, haste: 0.06 }, statTxt: "치명 +7%, 쿨감 +6% · [흡혈 +2%]", val: 125 }]; renderHideoutUI();`);
  page.win.document.querySelector("[data-enhance]").click();
  const ring = pick(page, "META.stash[0]");
  assert.ok(ring.bonus.crit > 0.07 && ring.bonus.haste > 0.06);
  assert.match(ring.statTxt, /^치명 \+7\.8%, 쿨감 \+6\.7% · \[흡혈 \+2%\]$/);
  page.close();
});

// ---------------------------------------------------------------- ABL 농구
const PLAY = `(() => { let n = 0; while (!MATCH.finished && n++ < 3000) resolvePossessionCore(true); if (!MATCH.finished) throw new Error("경기가 끝나지 않음"); })();`;

test("ABL 농구: 경기 뒤 새로고침하면 같은 경기를 다시 치르지 않고 다음 주로 간다", () => {
  let page = openPage("basketball");
  page.run(PLAY);
  page = page.reload();
  assert.deepEqual(pick(page, "[LEAGUE.week, getPlayerTeam().w + getPlayerTeam().l, MATCH.finished]"), [2, 1, false]);
  assert.deepEqual(page.errors, []);
  page.close();
});

test("ABL 농구: 결승 우승 뒤 새로고침을 반복해도 반지는 하나이고, 드래프트가 이어진다", () => {
  let page = openPage("basketball");
  page.run(`LEAGUE.phase = "po_final"; LEAGUE.seriesWins = 2; LEAGUE.seriesLosses = 0; LEAGUE.seriesOppId = "lowen"; loadNextMatch(); MATCH.homeScore = MATCH.home.isPlayer ? 200 : 1; MATCH.awayScore = MATCH.home.isPlayer ? 1 : 200; finishMatch(true);`);
  for (let i = 0; i < 3; i++) page = page.reload();
  assert.equal(page.run("LEAGUE.rings"), 1);
  assert.equal(page.run("OFFSEASON_STAGE"), "awards");

  page.click("btnStartLottery");
  const order = pick(page, "DRAFT_ORDER");
  page = page.reload();
  assert.deepEqual(pick(page, "DRAFT_ORDER"), order);

  page.click("btnEnterDraftRoom");
  page.run(`while (DRAFT_CURSOR < DRAFT_ORDER.length) { const t = getTeam(DRAFT_ORDER[DRAFT_CURSOR].ownerTeamId); if (t.isPlayer) document.querySelector("[data-pick-rookie]").click(); else { executeAiDraftPick(); renderDraftRoom(); } }`);
  page = page.reload();
  page.click("btnFinishDraft");
  page = page.reload();
  assert.deepEqual(pick(page, "[LEAGUE.season, LEAGUE.week, LEAGUE.rings, OFFSEASON_STAGE]"), [2, 1, 1, null]);
  assert.deepEqual(page.errors, []);
  page.close();
});

test("ABL 농구: 4위로 올라가 1위를 이기면 서부 파이널 상대는 2위나 3위다", () => {
  const page = openPage("basketball");
  for (let i = 0; i < 20; i++) {
    const [first, rest, cf] = pick(page, `(() => {
      const others = LEAGUE.teams.filter((t) => t.conf === "west" && !t.isPlayer);
      others.forEach((t, i) => { t.w = 28 - i * 3; t.l = 30 - t.w; });
      const my = getPlayerTeam(); my.w = 20; my.l = 10;
      LEAGUE.phase = "regular"; LEAGUE.week = 30;
      advanceSchedule(true); const first = LEAGUE.seriesOppId;
      LEAGUE.seriesWins = 3; advanceSchedule(true);
      return [first, [others[1].id, others[2].id], LEAGUE.seriesOppId];
    })()`);
    assert.notEqual(cf, first);
    assert.ok(rest.includes(cf));
  }
  page.close();
});

// ---------------------------------------------------------------- 카드 통치
test("카드 통치: 새로고침해도 통치 연도·게이지·예약된 뒷이야기가 이어진다", () => {
  let page = openPage("reigns");
  page.run(`STATE.year = 33; STATE.gauges.faith = 71; STATE.queuedCards.push({ dueTurn: 999, card: CORE_CARDS[0] }); nextCard();`);
  const before = pick(page, "[STATE.year, STATE.gauges, STATE.turn, STATE.card.text, STATE.queuedCards.length]");
  page = page.reload();
  assert.deepEqual(pick(page, "[STATE.year, STATE.gauges, STATE.turn, STATE.card.text, STATE.queuedCards.length]"), before);
  assert.deepEqual(page.errors, []);
  page.close();
});

test("카드 통치: 몰락한 통치는 되살아나지 않는다", async () => {
  let page = openPage("reigns");
  page.run(`STATE.year = 2; STATE.gauges.faith = 1; STATE.card = { ...STATE.card, left: { label: "", fx: { faith: -50 } } }; applyChoice("left");`);
  await new Promise((r) => setTimeout(r, 400));
  page = page.reload();
  assert.equal(page.run("STATE.year"), 0);
  page.close();
});

// ---------------------------------------------------------------- 아르카디아의 딸
test("아르카디아의 딸: 이어하기는 항상 가장 최근 저장을 불러온다", () => {
  let page = openPage("princess");
  page.click("btnConfirmStart");
  page.run("S.monthIdx = 5; saveGame();");
  page = page.reload();
  page.run("localStorage.setItem(SAVE_KEY, JSON.stringify({ ...readSave(), monthIdx: 40 }));");
  page.click("btnContinueSave");
  assert.equal(page.run("S.monthIdx"), 40);
  assert.deepEqual(page.errors, []);
  page.close();
});

test("아르카디아의 딸: 도중에 새 게임을 눌러도 취소하면 그대로 이어진다", () => {
  const page = openPage("princess");
  page.click("btnConfirmStart");
  page.run("S.monthIdx = 40;");
  page.click("btnNewGame");
  assert.equal(page.win.document.getElementById("btnContinueSave").style.display, "none");
  page.click("btnCancelStart");
  assert.equal(page.run("S.monthIdx"), 40);
  assert.ok(!page.win.document.getElementById("startOverlay").classList.contains("show"));
  page.close();
});
