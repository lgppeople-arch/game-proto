// ABL 도트 경기 시험판: 자동 경기를 60번 돌려 끝까지 가는지, 값이 깨지지 않는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/basketball-match/game.js';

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
