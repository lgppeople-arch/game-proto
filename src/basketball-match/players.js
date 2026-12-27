// 선수의 몸과 동작. 종족마다 본을 두고, 선수 번호로 머리와 수염을 조금씩 바꾼다. 그림 파일은 없고, 전부 아래 숫자로 그려진다.
import { rampFrom } from './engine/pixelcore.js';
import { createBody } from './engine/body.js';
import { onTwo } from './engine/body/onTwo.js';

const INK = 0x0d0a12;
export const R = {
  skinHuman: rampFrom([0x3a1c18, 0x7a4430, 0xb87850, 0xe0a878, 0xf8d8ac], 6),
  skinDark: rampFrom([0x22100e, 0x4a2618, 0x7c4428, 0xa8683e, 0xd09a66], 6),
  skinElf: rampFrom([0x4a2c2c, 0x946458, 0xcf9c80, 0xf0caa8, 0xfff0d8], 6),
  skinHorned: rampFrom([0x2c0c10, 0x641c1e, 0xa03830, 0xd06048, 0xf0987a], 6),
  skinScaled: rampFrom([0x14122c, 0x322a5c, 0x584a92, 0x8674c0, 0xb8a8e4], 6),
  skinArcane: rampFrom([0x0c2c3c, 0x1c5a70, 0x3c98a8, 0x7cd4d4, 0xd8fff4], 6),
  orange: rampFrom([0x3c1408, 0x7c300c, 0xc05c10, 0xe88c24, 0xffc868], 6),
  green: rampFrom([0x04241c, 0x08503c, 0x0c8460, 0x34b884, 0x9ceec0], 6),
  char: rampFrom([0x140e14, 0x281c22, 0x443038, 0x684c50, 0x947468], 6),
  cream: rampFrom([0x4c4a4c, 0x8c8a80, 0xc4c0a8, 0xf0ecd4], 6),
  bone: rampFrom([0x3c3028, 0x7c6850, 0xb8a480, 0xe8dcb8], 5),
  hairBlack: rampFrom([0x0c0a10, 0x1c1820, 0x342c38, 0x54485a], 4),
  hairGold: rampFrom([0x4a3010, 0x94682a, 0xd4a850, 0xfae49c], 5),
  hairRed: rampFrom([0x34100a, 0x74280e, 0xb44e1c, 0xe48840], 5),
  hairMint: rampFrom([0x144850, 0x3ca0a0, 0x9cecdc, 0xf0fff8], 5),
  shoeW: rampFrom([0x34343e, 0x70707c, 0xb4b4bc, 0xf0f0ec], 5),
  shoeK: rampFrom([0x100e14, 0x24202a, 0x443c48, 0x6c6070], 5),
  white: rampFrom([0x5c5c68, 0xa8a8b0, 0xe4e4e0, 0xffffff], 4),
};

const BARE = { sleeve: 0.0, hem: 0.5, belt: true, tuck: true, pants: 0.52, folds: 2, muscle: 0.7 };
/** 등록 선수. 능력치는 0~1 */
export const ROSTER = [
  { id: 'gareth', name: '가레스', race: 'human', raceName: '인간', badge: '인', no: 7, team: 0, H: 114, spd: 5.0, three: .46, fin: .60, blk: .30,
    row: { ...BARE, build: 1.02, hairCut: { line: [0.31, 0.25, 0.4], grow: [0.03, 0.03, 0.03] }, beard: .12 }, skin: 'skinDark', hair: 'hairBlack', shoes: 'shoeW' },
  { id: 'brok', name: '브로크', race: 'dwarf', raceName: '드워프', badge: '드', no: 33, team: 0, H: 88, spd: 4.5, three: .40, fin: .55, blk: .15,
    row: { ...BARE, head: .225, build: 1.36, beard: .95, moustache: true, belly: .35, muscle: 1, hairCut: { line: [0.3, 0.27, 0.6], grow: [0.05, 0.05, 0.04] }, face: { nose: 1.35, brow: 1.2, thick: true } }, skin: 'skinHuman', hair: 'hairRed', shoes: 'shoeK' },
  { id: 'kargan', name: '카르간', race: 'horned', raceName: '뿔족', badge: '뿔', no: 13, team: 0, H: 124, spd: 4.7, three: .24, fin: .72, blk: .42,
    row: { ...BARE, build: 1.2, muscle: 1, face: { jaw: 1.2, brow: 1.3, stern: true }, hairCut: { line: [0.31, 0.25, 0.4], grow: [0.018, 0.022, 0.012], lines: [] } }, skin: 'skinHorned', hair: 'hairBlack', shoes: 'shoeK' },
  { id: 'sylv', name: '실리엔', race: 'elf', raceName: '엘프', badge: '엘', no: 3, team: 1, H: 118, spd: 5.2, three: .52, fin: .50, blk: .22,
    row: { ...BARE, build: .9, hairCut: { line: [0.3, 0.29, 0.62], grow: [0.04, 0.045, 0.03], knot: [-0.5, 0.2, 0.1], tail: 1.3 }, face: { nose: .9 } }, skin: 'skinElf', hair: 'hairGold', shoes: 'shoeW' },
  { id: 'vael', name: '바엘', race: 'arcane', raceName: '유리마도', badge: '마', no: 21, team: 1, H: 110, spd: 4.9, three: .43, fin: .52, blk: .25,
    row: { ...BARE, build: .92, hairCut: { line: [0.3, 0.27, 0.9], grow: [0.07, 0.06, 0.05], sides: 0.5, fringe: 0.3 } }, skin: 'skinArcane', hair: 'hairMint', shoes: 'shoeW' },
  { id: 'drax', name: '드락사르', race: 'scaled', raceName: '비늘족', badge: '비', no: 55, team: 1, H: 138, spd: 4.3, three: .22, fin: .70, blk: .55,
    row: { ...BARE, head: .165, build: 1.14, muscle: 1, face: { jaw: 1.3, brow: 1.3, stern: true } }, skin: 'skinScaled', hair: null, shoes: 'shoeK' },
];

// ---- 단장 게임에서 온 선수의 겉모습 -------------------------------------------------------------------------------
const LOOK = Object.fromEntries(ROSTER.map((d) => [d.race, d]));
const TAIL = LOOK.elf.row.hairCut, SHORT = LOOK.human.row.hairCut, HAIRS = ['hairBlack', 'hairRed', 'hairGold'];
const WIDE = { PG: .94, SG: .97, SF: 1, PF: 1.05, C: 1.09 };
export function dress(d) {
  const o = LOOK[d.race], n = d.look, row = { ...o.row, build: o.row.build * (WIDE[d.pos] ?? 1) };
  let { skin, hair } = o;
  if (d.race === 'human') { skin = n % 2 ? 'skinDark' : 'skinHuman'; hair = HAIRS[(n >> 1) % 3]; row.beard = [0, .12, .4][n % 3]; if (n % 5 === 0) { row.hairCut = TAIL; row.beard = 0; } }
  if (d.race === 'dwarf') { hair = HAIRS[n % 3]; row.beard = n % 2 ? .95 : .6; }
  if (d.race === 'elf') { hair = n % 3 ? 'hairGold' : 'hairBlack'; if (n % 4 === 1) row.hairCut = SHORT; }
  if (d.race === 'arcane' && n % 3 === 0) row.hairCut = TAIL;
  return { ...d, row, skin, hair, shoes: n % 2 ? 'shoeW' : 'shoeK' };
}
/** 상대 팀 유니폼. white 면 흰 윗옷에 팀 색 바지 */
const KIT = { away: null };
export function setAwayKit(ramp, white) { R.away = ramp; KIT.away = white ? { top: R.cream, legs: ramp, num: ramp, belt: ramp[3] } : { top: ramp, legs: R.cream, num: R.white, belt: ramp[3] }; }

// 3x5 숫자: 등번호
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001011001111', '101101111001001', '111100111001111', '111100111101111', '111001001010010', '111101111101111', '111101111001111'];

export function createAthlete(d, z) {
  const kit = d.team ? KIT.away ?? { top: R.green, legs: R.cream, num: R.white, belt: 0x34b884 } : { top: R.orange, legs: R.char, num: R.white, belt: 0xe88c24 }, H = d.H, skin = R[d.skin];
  const colors = { skin, top: kit.top, legs: kit.legs, shoes: R[d.shoes], belt: kit.belt };
  if (d.hair) colors.hair = R[d.hair];
  const parts = {
    num: { ramp: kit.num, flat: true, layer: 'body', outline: false },
    horn: { ramp: R.bone, layer: 'head' },
    ear: { ramp: skin, layer: 'head' },
    crest: { ramp: R.skinHorned, layer: 'head' },
    tail: { ramp: skin, layer: 'back' },
  };
  const s = String(d.no), k = Math.max(1, Math.round(H / 62));
  const body = createBody({
    built: onTwo(), row: d.row, size: H, outline: INK, light: [0.25, -0.95], colors, parts, z, name: String(d.id), shadow: false,
    add(fig, J, layer) {
      const P = fig.part, hu = J.headU, hv = J.headV, h = H * (d.row.head ?? .175);
      if (layer === 'head') {
        if (d.race === 'horned') for (const sz of [-1, 1]) {
          fig.z(sz * h * .3);
          fig.capsule(hu - h * .02, hv + h * .34, hu - h * .2, hv + h * .72, h * .13, h * .1, P.horn);
          fig.capsule(hu - h * .2, hv + h * .72, hu + h * .12, hv + h * 1.12, h * .1, h * .03, P.horn);
        }
        if (d.race === 'elf') for (const sz of [-1, 1]) { fig.z(sz * h * .4); fig.capsule(hu - h * .04, hv, hu - h * .5, hv + h * .32, h * .1, h * .02, P.ear); }
        if (d.race === 'scaled') {
          fig.z(0);
          fig.capsule(hu + h * .25, hv - h * .12, hu + h * .68, hv - h * .2, h * .24, h * .17, P.ear);
          for (let i = 0; i < 4; i++) fig.capsule(hu + h * (.1 - i * .2), hv + h * (.42 - i * i * .05), hu - h * (.05 + i * .24), hv + h * (.8 - i * .16), h * .09, h * .03, P.crest);
        }
        fig.z(0);
      }
      if (layer === 'back' && d.race === 'scaled') {
        const w = body.pose.sway ?? 0; fig.z(0);
        fig.capsule(J.hipU - 3, J.hipV - 2, J.hipU - H * .2, J.hipV - H * .16, H * .05, H * .038, P.tail);
        fig.capsule(J.hipU - H * .2, J.hipV - H * .16, J.hipU - H * .4, J.hipV - H * (.2 + .05 * w), H * .038, H * .012, P.tail);
      }
      if (layer === 'body' && Math.abs(fig.front) > .35) {
        // 등번호: 가슴이나 등에 붙는다. 몸통 가로(z) 방향으로 숫자를 놓는다
        const fr = Math.sign(fig.front), u0 = J.chestU + fr * 0, v0 = J.chestV - H * .035, tw = s.length * 4 - 1;
        for (let c = 0; c < s.length; c++) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (DIG[+s[c]][j * 3 + i] === '1') {
          const across = (c * 4 + i - tw / 2 + .5) * k * -fr * (Math.cos(body.heading) < 0 ? -1 : 1);
          fig.z(across); fig.capsule(u0, v0 - (j - 2) * k, u0, v0 - (j - 2) * k, k * .52, k * .52, P.num);
        }
        fig.z(0);
      }
    },
  });
  return body;
}

// ---- 동작 ---------------------------------------------------------------------------------------------------
// near / far: 어깨에서 손까지 [앞, 바깥, 위], 팔 길이의 몇 배인지
const POSES = {
  ready:   { near: [.45, .35, -.55], far: [.45, .35, -.5], bow: .16, crouch: .05 },
  run:     { near: [.3, .1, -.5], far: [.3, .1, -.5], bow: .2, crouch: .035 },
  guard:   { near: [.4, .82, .12], far: [.4, .82, .22], bow: .14, crouch: .085 },
  dribble: { near: [.55, .28, -.5], far: [.45, .3, -.25], bow: .26, crouch: .06 },
  hold:    { near: [.5, -.1, -.1], far: [.5, -.1, -.12], bow: .12, crouch: .06 },
  gather:  { near: [.42, -.08, .28], far: [.42, -.05, .24], bow: .02, crouch: .1 },
  shoot:   { near: [.3, -.1, .92], far: [.3, .0, .66], bow: -.05, crouch: 0 },
  follow:  { near: [.52, -.08, .82], far: [.35, .1, .5], bow: .03, crouch: 0 },
  dunkUp:  { near: [.1, .0, .98], far: [.3, .4, .1], bow: -.12, crouch: 0 },
  dunk:    { near: [.75, .0, .62], far: [.35, .5, .0], bow: .16, crouch: 0 },
  block:   { near: [.24, .1, .97], far: [.1, .4, .4], bow: .0, crouch: 0 },
  pass:    { near: [.96, -.05, .02], far: [.96, -.05, 0], bow: .2, crouch: .03 },
  cheer:   { near: [.1, .35, .92], far: [.1, .35, .92], bow: -.06, crouch: 0 },
  sad:     { near: [.05, .12, -.97], far: [.05, .12, -.97], bow: .24, crouch: .02 },
};

/** 자세 값을 부드럽게 섞기 위한 상태 */
export function createMotion() { return { v: null, yaw: 0, phase: 0 }; }

/**
 * @param {any} body @param {any} m @param {{pose:string, speed:number, air:number, yaw:number, t:number, dt:number, H:number, bounce?:number}} q
 */
export function poseAthlete(body, m, q) {
  const { H } = q, T = POSES[q.pose] ?? POSES.ready, want = [...T.near, ...T.far, T.bow, T.crouch];
  if (q.pose === 'dribble') { want[2] += (q.bounce ?? 0) * .22; }
  const run = Math.min(1, q.speed / 2.2);
  if (q.pose === 'run' || q.pose === 'ready') {
    const sw = Math.sin(m.phase * 2 * Math.PI) * .62 * run;
    if (run > .3) { want[0] = .2 + sw; want[3] = .2 - sw; want[2] = -.42 + Math.max(0, sw) * .55; want[5] = -.42 + Math.max(0, -sw) * .55; want[1] = want[4] = .14; }
  }
  if (!m.v) m.v = want.slice();
  const fast = q.pose === 'shoot' || q.pose === 'dunk' || q.pose === 'block' || q.pose === 'pass' ? 22 : 13, k = 1 - Math.exp(-q.dt * fast);
  for (let i = 0; i < want.length; i++) m.v[i] += (want[i] - m.v[i]) * k;
  let dy = q.yaw - m.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.yaw += dy * (1 - Math.exp(-q.dt * 11));
  m.phase = (m.phase + q.speed * q.dt / (H * .0205)) % 1;
  const v = m.v, p = body.pose;
  body.heading = m.yaw;
  body.set('stand');
  body.set({ near: [v[0], v[1], v[2]], far: [v[3], v[4], v[5]], bow: v[6] + run * .1 }, 1);
  const crouch = v[7] * H;
  p.legs = 'free';
  if (q.air > .06) {                                                     // 공중: 무릎을 접는다
    const tuck = Math.min(1, q.air / .35), dunk = q.pose === 'dunkUp' || q.pose === 'dunk';
    p.feet[0] = -H * (.03 + .06 * tuck); p.feet[1] = H * .09 * tuck; p.feet[2] = H * (dunk ? .14 : -.01); p.feet[3] = H * (dunk ? .2 : .03) * tuck;
    p.crouch = 0; if (p.heel) { p.heel[0] = p.heel[1] = .7; }
  } else if (run > .08) {
    for (let i = 0; i < 2; i++) {
      const a = (m.phase + i * .5) % 1, L = H * .2 * run + H * .04;
      let u, w;
      if (a < .42) { u = L * (1 - 2 * a / .42) + H * .03; w = 0; }       // 땅에 닿은 발은 뒤로
      else { const b = (a - .42) / .58; u = -L + 2 * L * (b * b * (3 - 2 * b)) + H * .03; w = Math.sin(Math.PI * Math.pow(b, .75)) * H * .19 * run; }
      p.feet[i * 2] = u; p.feet[i * 2 + 1] = w;
    }
    p.crouch = crouch + H * .02 - Math.abs(Math.sin(m.phase * 2 * Math.PI)) * H * .02;
    if (p.heel) p.heel[0] = p.heel[1] = 0;
  } else {
    const wide = q.pose === 'guard' || q.pose === 'dribble' ? .12 : .07;
    p.feet[0] = -H * wide * .8; p.feet[1] = 0; p.feet[2] = H * wide; p.feet[3] = 0; p.crouch = crouch;
    if (p.heel) p.heel[0] = p.heel[1] = 0;
  }
  p.sway = Math.round(Math.sin(q.t * 3) * 2) / 2;
  p.breath = Math.sin(q.t * 3.2 + H) > .4 ? 1 : 0;
  p.grip = q.pose === 'dribble' || q.pose === 'guard' || q.pose === 'block' || q.pose === 'cheer' ? ['open', 'open'] : ['rest', 'rest'];
  body.build();
}
