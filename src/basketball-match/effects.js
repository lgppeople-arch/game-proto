// 순간 효과: 덩크, 블록, 3점, 완벽한 슛, 승리. 그림은 pixelfx (MIT)의 도트 효과를 쓴다.
// 경기 화면 위에 같은 크기(960x540)의 투명한 판을 겹쳐 그리므로 게임 규칙과 조명은 건드리지 않는다.
import { createFrame, clearFrame, createFx, composite } from './pixelfx/core/index.js';
import * as critHit from './pixelfx/fx/impacts/crit-hit.js';
import * as hitSpark from './pixelfx/fx/impacts/hit-spark.js';
import * as collectBurst from './pixelfx/fx/pickups/collect-burst.js';
import * as confetti from './pixelfx/fx/ui/confetti.js';
import * as firework from './pixelfx/fx/explosions/firework-burst.js';
import * as landing from './landing.js';

const GOLD = ['#2a1606', '#5e3508', '#a3660c', '#e0981c', '#ffc23d', '#ffe07a', '#fff3c4', '#ffffff'];
const MINT = ['#04241c', '#08503c', '#0c8460', '#34b884', '#6fe0b0', '#b4f5d8', '#e2fff2', '#ffffff'];
const ICE = ['#151a3d', '#2c58aa', '#3a8bd8', '#62c8f4', '#a6ecff', '#dcfbff', '#ffffff'];
const PARTY = ['#ffb03c', '#e88c24', '#ffe08a', '#f4ecd8', '#ffc868', '#fffaea', '#f0703c'];

const MAX_SHAKE = 7;       // 가장 크게 흔들릴 때 몇 도트인지
const SHAKE_DECAY = 1.9;   // 1초에 줄어드는 양 (0~1)
const CALM_GLOW = .3;      // "효과 줄이기"일 때 번쩍임의 세기

/** @param {HTMLCanvasElement} canvas @param {HTMLElement} shaken 함께 흔들릴 그림 @param {{x:number,y:number}} rim */
export function createEffects(canvas, shaken, rim) {
  const ctx = canvas.getContext('2d'), live = [], later = [];
  let calm = false, trauma = 0, time = 0, seed = 1, dirty = false, moved = false;

  function add(mod, x, y, options = {}) {
    const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin, sheet = document.createElement('canvas');
    sheet.width = w; sheet.height = h;
    const g = sheet.getContext('2d');
    live.push({ fx: createFx(mod, { x: ox, y: oy, seed: seed++, light: calm ? CALM_GLOW : 1, ...options }), frame: createFrame(w, h), g, sheet, image: g.createImageData(w, h), x: Math.round(x - ox), y: Math.round(y - oy) });
  }
  const after = (delay, run) => later.push({ at: time + delay, run });
  const shake = (amount) => { if (!calm) trauma = Math.min(1, trauma + amount); };

  return {
    /** 슛 막대를 딱 맞췄을 때, 손 위에서 */
    perfect(x, y) { add(collectBurst, x, y + 14, { palette: MINT }); },
    three() { add(collectBurst, rim.x, rim.y + 24, { palette: GOLD }); shake(.25); },
    dunk() { add(critHit, rim.x, rim.y + 4, { height: 0, palette: GOLD }); shake(.75); },
    /** 덩크한 선수가 바닥에 내려올 때 */
    land(x, y) { add(landing, x, y); shake(.3); },
    block(x, y, toLeft) { add(hitSpark, x, y, { height: 0, palette: ICE, flip: toLeft }); shake(.4); },
    win() {
      [[170, 0], [480, .35], [790, .15]].forEach(([x, t]) => after(t, () => add(confetti, x, 309)));
      [[250, .3], [700, .9], [470, 1.5]].forEach(([x, t]) => after(t, () => add(firework, x, 120, { palette: PARTY })));
    },
    clear() { live.length = later.length = 0; trauma = 0; },
    get calm() { return calm; },
    set calm(on) { calm = on; if (on) trauma = 0; },

    /** 실제 시간으로 돌린다. 경기가 잠깐 멈춰도(타격 정지) 효과는 이어진다 */
    update(dt) {
      time += dt;
      for (let i = later.length - 1; i >= 0; i--) if (later[i].at <= time) later.splice(i, 1)[0].run();
      trauma = Math.max(0, trauma - SHAKE_DECAY * dt);
      const amount = trauma * trauma * MAX_SHAKE, dx = Math.round(Math.sin(time * 51) * amount), dy = Math.round(Math.sin(time * 69) * amount * .7);
      if (amount > 0 || moved) {
        const move = dx || dy ? `translate(${dx / canvas.width * 100}%, ${dy / canvas.height * 100}%)` : '';
        shaken.style.transform = canvas.style.transform = move; moved = Boolean(move);
      }
      if (!live.length && !dirty) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height); dirty = live.length > 0;
      for (let i = 0; i < live.length; i++) {
        const e = live[i]; e.fx.update(dt);
        if (e.fx.done()) { live.splice(i--, 1); continue; }
        clearFrame(e.frame); e.fx.draw(e.frame); composite(e.frame, e.image.data);
        e.g.putImageData(e.image, 0, 0); ctx.drawImage(e.sheet, e.x, e.y);
      }
    },
  };
}
