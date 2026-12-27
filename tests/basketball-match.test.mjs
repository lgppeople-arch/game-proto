// ABL 도트 경기 시험판: 자동 경기를 60번 돌려 끝까지 가는지, 값이 깨지지 않는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/basketball-match/game.js';
import { clash, lineUp, matchUps, toAthlete } from '../src/basketball-match/league.js';

const GAMES = 60;
const MAX_SECONDS = 600;

test('3대3 자동 경기 60번이 모두 끝나고 두 팀 다 이길 수 있다', () => {
  const wins = [0, 0];
  for (let seed = 1; seed <= GAMES; seed++) {
    const game = createGame({ seed, on: () => {} });
    for (let t = 0; !game.over && t < MAX_SECONDS; t += 1 / 60) {
      game.step(1 / 60, null);
      // 공을 손에 붙이는 일은 화면(main.js)이 하므로, 여기서는 대신 옮겨 준다.
      const holder = game.handler();
      if (holder) {
        game.ball.x = holder.x + 0.4;
        game.ball.d = holder.d;
        game.ball.h = 1 + holder.h + (holder.act ? 1 : 0);
      }
      for (const p of game.P) assert.ok(Number.isFinite(p.x + p.d + p.h), `seed ${seed}: 선수 위치가 깨짐`);
    }
    assert.ok(game.over, `seed ${seed}: 경기가 끝나지 않음`);
    wins[game.score[0] > game.score[1] ? 0 : 1]++;
  }
  assert.ok(Math.min(...wins) >= GAMES * 0.2, `한 팀만 이김: ${wins}`);
});

// ---- 단장 게임과 연결 -------------------------------------------------------------------------------------------

const STATS = ['t3', 'mid', 'fin', 'pas', 'hdl', 'pdef', 'idef', 'reb', 'ath'];
const RACES = ['human', 'elf', 'dwarf', 'horned', 'scaled', 'arcane'];
const player = (id, level) => ({ id, name: `선수${id}`, race: RACES[id % 6], pos: ['PG', 'SF', 'C'][id % 3], jersey: id % 100, ovr: level, stm: 80, ...Object.fromEntries(STATS.map((k) => [k, level])) });

function playClutch(seed, mine, foe) {
  const roster = [mine, foe].flatMap((level, team) => lineUp([0, 1, 2].map((i) => player(seed * 7 + team * 3 + i, level))).map((p) => toAthlete(p, team)));
  const game = createGame({ seed, on: () => {}, roster, seconds: 90, base: [100, 100] });
  for (let t = 0; !game.over && t < MAX_SECONDS; t += 1 / 60) {
    game.step(1 / 60, null);
    const holder = game.handler();
    if (holder) Object.assign(game.ball, { x: holder.x + 0.4, d: holder.d, h: 1 + holder.h + (holder.act ? 1 : 0) });
  }
  return game;
}

test('승부처 경기는 동점 없이 끝나고, 선수 득점 합이 점수판과 같다', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const game = playClutch(seed, 75, 75);
    assert.ok(game.over, `seed ${seed}: 끝나지 않음`);
    assert.notEqual(game.score[0], game.score[1]);
    for (const team of [0, 1]) {
      const sum = game.P.filter((p) => p.team === team).reduce((n, p) => n + p.box.pts, 0);
      assert.equal(sum, game.score[team] - 100, `seed ${seed}: 기록과 점수가 다름`);
    }
  }
});

test('능력치가 높은 팀이 더 자주 이긴다', () => {
  let wins = 0;
  for (let seed = 1; seed <= 60; seed++) { const { score } = playClutch(seed, 88, 70); if (score[0] > score[1]) wins++; }
  assert.ok(wins >= 40, `강팀이 60번 중 ${wins}번만 이김`);
});

test('전담 수비수는 상대 에이스를 맡고, 한 상대를 두 명이 맡지 않는다', () => {
  const mine = [player(1, 70), player(2, 70), player(3, 70)], foes = [player(4, 70), player(5, 90), player(6, 70)];
  const marks = matchUps(mine, foes, 3);
  assert.equal(marks[2], 1);
  assert.deepEqual([...marks].sort(), [0, 1, 2]);
  assert.deepEqual(matchUps(mine, foes, null), [0, 1, 2]);
});

test('우리와 색이 비슷한 팀만 흰 유니폼을 입는다', () => {
  assert.ok(clash('#d97706', '#ea580c'));
  assert.ok(!clash('#d97706', '#2563eb'));
  assert.ok(!clash('#d97706', '#475569'));
});
