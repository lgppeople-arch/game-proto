// 덩크 뒤 착지 먼지. pixelfx 의 heavy-landing 에서 마루에 어울리지 않는 돌과 금을 빼고 먼지만 남겼다 (MIT).
import { Particles, P, Rng, hex, ease, WHITE, TAU } from './pixelfx/core/index.js';
import { dustRing } from './pixelfx/fx/impacts/_lib.js';

export const meta = { name: 'Court Landing', size: [150, 60], origin: [75, 46], duration: .95, loop: false, options: { dust: '#ead8b8', seed: 14 } };
const RINGS = [{ from: .01, lasts: .42, reach: 50, width: 5, strength: .8 }, { from: .1, lasts: .8, reach: 34, width: 6, strength: .7 }];

export function create(o) {
  const dust = hex(o.dust), R = new Rng(o.seed), puffs = new Particles({ rng: R, ground: () => 0 });
  for (let i = 0; i < 26; i++) {
    const angle = R.range(0, TAU), speed = R.range(60, 150);
    puffs.spawn(P.DUST, Math.cos(angle) * 5, Math.sin(angle) - 1, Math.cos(angle) * speed, Math.sin(angle) * speed * .16 - R.range(4, 22), R.range(.4, .8), dust, R.range(2, 4), R.range(0, .06));
  }
  let t = 0;
  return {
    update(dt) { t += dt; puffs.update(dt); },
    draw(p) {
      for (const r of RINGS) {
        const g = (t - r.from) / r.lasts; if (g <= 0 || g >= 1) continue;
        dustRing(p, 0, 0, 6 + r.reach * ease.outCubic(g), r.width * (1 + g), r.strength * (1 - g) ** 1.2, dust, { sy: .2, ph: r.from * 10, brk: g * .8 });
      }
      puffs.draw(p);
      if (t < .035) p.ellipse(0, 0, 14, 2.5, WHITE);
    },
  };
}
