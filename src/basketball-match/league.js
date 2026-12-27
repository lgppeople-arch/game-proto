// 단장 게임의 선수(능력치 38~99)를 경기장 선수로 바꾼다. 화면과 무관해서 그림 없이 시험할 수 있다.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** 능력치 40 → a, 99 → b */
const lerp = (stat, a, b) => a + (b - a) * clamp((stat - 40) / 59, 0, 1);

const RACE = {
  human: { name: '인간', badge: '인', H: 112 }, elf: { name: '엘프', badge: '엘', H: 116 }, dwarf: { name: '드워프', badge: '드', H: 87 },
  horned: { name: '뿔족', badge: '뿔', H: 121 }, scaled: { name: '비늘족', badge: '비', H: 132 }, arcane: { name: '유리마도', badge: '마', H: 109 },
};
const TALL = { PG: -4, SG: -2, SF: 0, PF: 4, C: 6 };

export function toAthlete(p, team) {
  const r = RACE[p.race] ?? RACE.human, is = (race) => (p.race === race ? 1 : 0);
  return {
    id: p.id, name: p.name, race: RACE[p.race] ? p.race : 'human', raceName: r.name, badge: r.badge, no: p.jersey, pos: p.pos, team, look: p.id,
    H: r.H + (TALL[p.pos] ?? 0) + (p.id * 7) % 5 - 2,
    spd: lerp(p.ath, 4.1, 5.5),
    three: lerp(p.t3, .16, .56) + is('elf') * .03,
    mid: lerp(p.mid, .28, .62),
    fin: lerp(p.fin, .40, .80) + is('horned') * .04,
    blk: lerp(p.idef, .08, .52) + is('scaled') * .06,
    guard: lerp(p.pdef, .2, .9),
    hands: lerp(p.hdl, .2, .9),
    pass: lerp(p.pas, .2, .9),
    reb: lerp(p.reb, .2, .9) + is('scaled') * .05,
    dunk: is('horned') || (p.race !== 'dwarf' && p.fin + p.ath >= 140) ? 1 : 0,
    stm: p.stm ?? 100, tire: is('dwarf') ? .65 : 1,
  };
}

/** 공을 가장 잘 다루는 선수가 맨 앞에서 공격을 시작한다 */
export const lineUp = (players) => [...players].sort((a, b) => (b.hdl + b.pas) - (a.hdl + a.pas));

/** 수비수 자리마다 맡을 상대의 자리. 전담 수비수(stopperId)를 정했으면 상대 에이스에게 붙인다 */
export function matchUps(mine, foes, stopperId) {
  const marks = [0, 1, 2], stopper = mine.findIndex((p) => p.id === stopperId);
  if (stopper < 0) return marks;
  const ace = foes.reduce((best, p, i) => (p.ovr > foes[best].ovr ? i : best), 0);
  [marks[stopper], marks[ace]] = [ace, marks[stopper]];
  return marks;
}

// ---- 유니폼 색 ----------------------------------------------------------------------------------------------------
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (c, to, k) => c.map((v, i) => Math.round(v + (to[i] - v) * k)).reduce((n, v) => n * 256 + v, 0);
export function shades(hex) { const c = rgb(hex), ink = [14, 10, 22], sun = [255, 246, 226]; return [mix(c, ink, .78), mix(c, ink, .48), mix(c, ink, .16), mix(c, sun, .24), mix(c, sun, .62)]; }
function hue(hex) { const [r, g, b] = rgb(hex), M = Math.max(r, g, b), d = M - Math.min(r, g, b); if (d < 50) return null; const h = M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d; return (h * 60 + 360) % 360; }
/** 두 팀 색이 비슷하면 상대는 흰 윗옷을 입는다 */
export function clash(a, b) { const x = hue(a), y = hue(b); if (x === null || y === null) return false; const d = Math.abs(x - y); return Math.min(d, 360 - d) < 36; }
