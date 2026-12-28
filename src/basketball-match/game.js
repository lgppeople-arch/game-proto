// 3대3 경기 규칙. 화면과 무관하게 돌아가므로 그림 없이도 시험할 수 있다.
// 선수 능력치는 league.js 가 단장 게임에서 옮겨 온다. 없는 값은 BASE 로 채운다.
// 단위는 미터와 초. x: 하프라인 0 → 골라인 14, d: 먼 사이드라인 0 → 가까운 사이드라인 15, h: 높이
import { ROSTER } from './players.js';

export const HOOP = { x: 12.42, d: 7.5, h: 3.05 }, ARC = 6.75, GOAL = 11, G = 9.8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.d - b.d);
const toHoop = (p) => Math.hypot(p.x - HOOP.x, p.d - HOOP.d);
const SPOTS = [[4.6, 7.5], [7.6, 2.6], [8.6, 12.2]];                      // 공격 자리: 정면, 왼쪽, 오른쪽

/** 씨앗이 같으면 같은 경기 */
function rngOf(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** 시험판 선수에게 없는 능력치. .5 가 보통 */
const BASE = { guard: .5, hands: .5, pass: .5, reb: .5, stm: 100, tire: 1 };
const complete = (d) => ({ ...BASE, mid: (d.three + d.fin) / 2 + .04, dunk: d.id === 'brok' ? 0 : 1, ...d });
/** 슛 막대의 초록 칸: 슛이 좋은 선수일수록 넓다 */
export const BEST = .72;
const zoneOf = (skill) => clamp(.02 + skill * .2, .05, .15);

/**
 * seconds 를 주면 남은 시간 안에 겨루고(동점이면 다음 골이 승리), 안 주면 먼저 GOAL 점을 넣는 쪽이 이긴다.
 * marks: 우리 수비수마다 맡을 상대의 자리
 */
export function createGame({ seed = 1, on = () => {}, roster = ROSTER, seconds = 0, base = [0, 0], marks = [0, 1, 2] } = {}) {
  const rnd = rngOf(seed), rand = (a, b) => a + (b - a) * rnd();
  const P = roster.map(complete).map((d, i) => ({ i, def: d, team: d.team, stm: d.stm, from: null, got: -9, box: { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0 }, x: 6, d: 7, h: 0, vx: 0, vd: 0, vh: 0, yaw: 0, pose: 'ready', act: null, at: 0, cd: 0, tx: 6, td: 7, think: 0, speed: 0 }));
  const ball = { mode: 'held', by: 0, x: 0, d: 0, h: 1, vx: 0, vd: 0, vh: 0, t: 0, T: 1, from: null, to: null, will: null, spin: 0, last: 0, val: 2 };
  const g = { P, ball, score: [...base], left: seconds, sudden: false, zone: .11, off: 0, phase: 'reset', t: 0, clock: 14, user: 0, time: 0, over: false, meter: -1, log: null, stat: { shots: 0, made: 0, dunks: 0, blocks: 0, steals: 0, threes: 0 } };
  const team = (n) => P.filter((p) => p.team === n), handler = () => (ball.mode === 'held' ? P[ball.by] : null);
  const reach = (p) => p.def.H / 60;                                        // 키(m)
  const tired = (p) => p.stm < 48, topSpeed = (p) => p.def.spd * (tired(p) ? .92 : 1);
  const skillAt = (p, r) => (r > ARC ? p.def.three : r < 3 ? p.def.fin + .08 : p.def.mid);

  function startPossession(n, why) {
    g.off = n; g.phase = 'reset'; g.t = 0; g.clock = 14; g.meter = -1;
    const o = team(n), e = team(1 - n);
    o.forEach((p, k) => { p.tx = SPOTS[k][0]; p.td = SPOTS[k][1]; }); e.forEach((p, k) => { const s = SPOTS[k]; p.tx = s[0] + (HOOP.x - s[0]) * .28; p.td = s[1] + (HOOP.d - s[1]) * .28; });
    for (const p of P) { p.act = null; p.think = rand(.3, .8); p.cd = 0; }
    ball.next = o[0].i; g.user = n === 0 ? o[0].i : e[0].i;
    on('possession', { team: n, why });
  }

  function give(p) { ball.mode = 'held'; ball.by = p.i; ball.last = p.i; if (p.team === 0) g.user = p.i; }

  function pass(p, q) {
    p.act = 'pass'; p.at = 0; ball.mode = 'pass'; ball.from = { x: ball.x, d: ball.d, h: 1.35 }; ball.to = q; ball.t = 0; ball.T = clamp(dist(p, q) / (9 + p.def.pass * 4), .16, .8); ball.last = p.i;
    on('pass', { p, q });
  }

  /** 가장 가까운 수비가 얼마나 떨어져 있나 (m) */
  const space = (p) => Math.min(...team(1 - p.team).map((e) => dist(e, p)));

  function beginShot(p) {
    if (p.act || ball.mode !== 'held' || ball.by !== p.i) return;
    const r = toHoop(p);
    g.zone = zoneOf(skillAt(p, r)); p.at = 0; p.shotR = r; p.vx *= .3; p.vd *= .3;
    if (r < 3.3 && p.x < HOOP.x + .3 && p.def.dunk) { p.act = 'dunk'; p.sx = p.x; p.sd = p.d; p.vx = p.vd = 0; on('dunkUp', { p }); } else p.act = 'shoot';
  }

  /** q: 손에서 놓는 순간이 얼마나 좋았나 0~1 */
  function release(p, q) {
    const r = p.shotR, three = r > ARC, foe = team(1 - p.team).sort((a, b) => dist(a, p) - dist(b, p))[0], low = .72 - foe.def.guard * .2, gap = clamp((space(p) - .7) / 1.8, 0, 1);
    let pr = skillAt(p, r) + (g.time - p.got < 1.3 ? (p.from.def.pass - .3) * .1 : 0) - (tired(p) ? .05 : 0) - (three ? Math.max(0, r - 7.6) * .09 : 0);
    pr = clamp(pr * (low + (1.17 - low) * gap) * (.55 + .62 * q), .03, .95);
    const made = rnd() < pr, a = rand(0, 6.28), miss = made ? 0 : rand(.2, .34);
    ball.mode = 'shot'; ball.val = three ? 3 : 2; ball.last = p.i; ball.will = made; ball.t = 0; ball.T = clamp(.62 + r * .085, .7, 1.4);
    ball.from = { x: ball.x, d: ball.d, h: ball.h }; ball.to = { x: HOOP.x + Math.cos(a) * miss, d: HOOP.d + Math.sin(a) * miss * 1.4, h: HOOP.h };
    g.stat.shots++; p.box.fga++; if (three) { g.stat.threes++; p.box.tpa++; }
    on('shot', { p, three, q });
    // 블록
    for (const e of team(1 - p.team)) if (e.act === 'block' && e.h > .15 && dist(e, p) < 1.5 && rnd() < e.def.blk * .6) {
      loose(ball.x, ball.d, ball.h, rand(-3.5, -1.5), rand(-2, 2), 2); ball.last = e.i; g.stat.blocks++; e.box.blk++; on('block', { p: e, q: p }); break;
    }
  }

  function loose(x, d, h, vx, vd, vh) { ball.mode = 'loose'; Object.assign(ball, { x, d, h, vx, vd, vh, t: 0 }); }

  function score(p, val, dunk) {
    g.score[p.team] += val; g.stat.made++; g.phase = 'scored'; g.t = 0; if (dunk) g.stat.dunks++;
    p.box.pts += val; p.box.fgm++; if (val === 3) p.box.tpm++;
    if (p.from && g.time - p.got < 4) p.from.box.ast++;
    on('score', { p, val, dunk });
    if (seconds ? g.left <= 0 && g.score[0] !== g.score[1] : g.score[p.team] >= GOAL) end();
  }
  function end() { const w = g.score[0] > g.score[1] ? 0 : 1; g.over = true; g.off = w; g.phase = 'scored'; g.t = 0; g.meter = -1; on('over', { team: w }); }
  /** 시간이 다 됐다. 이미 던진 공은 끝까지 본다 */
  function buzzer() {
    if (g.sudden || ball.mode === 'shot' || P.some((p) => p.act === 'dunk')) return;
    if (g.score[0] !== g.score[1]) { end(); return; }
    g.sudden = true; on('sudden', {}); startPossession(1 - g.off, 'sudden');
  }

  function go(p, dt, tx, td, top) {
    const dx = tx - p.x, dd = td - p.d, l = Math.hypot(dx, dd), v = l < .12 ? 0 : Math.min(top, l * 4);
    drive(p, dt, l ? dx / l * v : 0, l ? dd / l * v : 0);
  }
  function drive(p, dt, vx, vd) { const k = 1 - Math.exp(-dt * 9); p.vx += (vx - p.vx) * k; p.vd += (vd - p.vd) * k; }

  function thinkOffense(p, dt) {
    const h = handler(), r = toHoop(p), D = p.def;
    p.think -= dt;
    if (h === p) {
      if (p.think <= 0) {
        p.think = rand(.35, .75);
        const sp = space(p), mates = team(p.team).filter((q) => q !== p), open = mates.slice().sort((a, b) => space(b) - space(a))[0];
        const like = r > ARC ? D.three : r < 3.3 ? D.fin + .3 : D.mid * .85;
        if (r < 3.2 || (r < 8 && rnd() < like * clamp(sp / 2.2, .15, 1.1)) || g.clock < 1.6 || (seconds && !g.sudden && g.left < 1.2)) { beginShot(p); return; }
        if (space(open) > sp + .5 && rnd() < .5) { pass(p, open); return; }
        const cut = rnd() < D.fin; p.tx = cut ? HOOP.x - 1.4 : clamp(p.x + rand(-1.5, 2.2), 3.5, 11); p.td = cut ? HOOP.d + rand(-1.4, 1.4) : clamp(p.d + rand(-3, 3), 1.5, 13.5);
      }
      go(p, dt, p.tx, p.td, topSpeed(p) * .86);
    } else {
      if (p.think <= 0) { p.think = rand(1, 2.2); const c = rnd(); if (c < D.fin * .55) { p.tx = HOOP.x - rand(1.4, 2.6); p.td = HOOP.d + rand(-2.6, 2.6); } else { const a = rand(-1.25, 1.25); p.tx = clamp(HOOP.x - Math.cos(a) * 7.1, 3, 13); p.td = clamp(HOOP.d + Math.sin(a) * 7.0, .9, 14.1); } }
      for (const q of team(p.team)) if (q !== p && Math.hypot(q.x - p.tx, q.d - p.td) < 3) p.td = clamp(p.td + (p.d > q.d ? 1.5 : -1.5) * dt * 3, .9, 14.1);
      go(p, dt, p.tx, p.td, topSpeed(p) * .72);
    }
  }

  function thinkDefense(p, dt) {
    const mark = team(1 - p.team)[p.team === 0 ? marks[p.i % 3] : marks.indexOf(p.i % 3)], h = handler(), on1 = h === mark, gap = on1 ? 1.2 - p.def.guard * .5 : 1.9, r = Math.max(.1, toHoop(mark));
    let tx = mark.x + (HOOP.x - mark.x) / r * gap, td = mark.d + (HOOP.d - mark.d) / r * gap;
    if (!on1 && h && toHoop(h) < 3.6 && p.def.blk > .4) { tx = tx * .5 + (HOOP.x - 1) * .5; td = td * .5 + HOOP.d * .5; }     // 도움 수비
    go(p, dt, tx, td, topSpeed(p) * .9);
    if (h && (h.act === 'shoot' || h.act === 'dunk') && h.at < .3 && dist(p, h) < 1.9 && !p.act && rnd() < dt * 5) jump(p);
    if (on1 && !h.act && dist(p, h) < 1.1 && rnd() < dt * .05 * grab(p, h)) steal(p, h);
  }
  /** 수비 손질과 공 다루는 솜씨의 차이. 비슷하면 1 */
  const grab = (p, h) => clamp(1 + (p.def.guard - h.def.hands) * 1.8, .3, 2.2);
  function jump(p) { p.act = 'block'; p.at = 0; p.vh = 3.7; }
  function steal(p, h) { p.cd = .8; ball.mode = 'loose'; loose(ball.x, ball.d, 1, (p.x - h.x) * 2 - 1.5, (p.d - h.d) * 2, 2.2); ball.last = p.i; h.cd = .6; g.stat.steals++; p.box.stl++; h.box.tov++; on('steal', { p }); }

  /** 사람의 조작. inp: { x, y (-1..1), shoot (누르는 중), shootDown, shootUp, passDown } 또는 null이면 자동 */
  function control(p, dt, inp) {
    const h = handler(), off = g.off === p.team, l = Math.hypot(inp.x, inp.y) || 1, v = topSpeed(p) * (h === p ? .94 : 1.04);
    if (!p.act) drive(p, dt, inp.x / Math.max(1, l) * v, inp.y / Math.max(1, l) * v);
    if (off && h === p) {
      if (inp.shootDown) beginShot(p);
      else if (inp.passDown && !p.act) {
        const c = team(p.team).filter((q) => q !== p).map((q) => ({ q, s: ((q.x - p.x) * inp.x + (q.d - p.d) * inp.y) / (dist(p, q) || 1) + (l > 1e-6 && (inp.x || inp.y) ? 0 : space(q) * .3) })).sort((a, b) => b.s - a.s);
        pass(p, c[0].q);
      }
    } else if (!off) {
      if (inp.shootDown && !p.act) { jump(p); if (h && !h.act && p.cd <= 0 && dist(p, h) < 1.35 && rnd() < .3 * grab(p, h)) steal(p, h); p.cd = .5; }
      if (inp.passDown) { const c = team(p.team).filter((q) => q !== p).sort((a, b) => dist(a, ball) - dist(b, ball)); g.user = c[0].i; }
    }
  }

  function acts(p, dt, inp) {
    p.at += dt; p.cd -= dt;
    if (p.act === 'shoot') {
      const mine = inp && p.i === g.user, UP = .22;                         // 0.22초 웅크리고 뛰어오른다
      if (p.at >= UP && p.at - dt < UP) p.vh = 3.1;
      drive(p, dt, 0, 0);
      if (ball.mode === 'held' && ball.by === p.i) {
        const k = clamp((p.at - .1) / .66, 0, 1); if (mine) g.meter = k;    // 막대: 0.72 근처가 가장 좋다
        const q = Math.max(0, 1 - Math.max(0, Math.abs(k - BEST) - g.zone * .4) / (.12 + g.zone * 1.6));
        if (mine ? (!inp.shoot && p.at > .3) || k >= 1 : p.at > .53) { g.meter = -1; release(p, mine ? q : rand(.55, .95)); on('quality', { p, q: mine ? q : -1, k }); }
      } else if (p.at > .55 && p.h <= 0) p.act = null;
    } else if (p.act === 'dunk') {
      const T = .62, k = clamp(p.at / T, 0, 1), ax = HOOP.x - .55, e = k * k * (3 - 2 * k);
      p.x = p.sx + (ax - p.sx) * e; p.d = p.sd + (HOOP.d + .08 - p.sd) * e; p.h = Math.sin(Math.min(1, k * 1.0) * Math.PI / 2) * Math.max(.5, 3.12 - reach(p) * 1.28); p.vh = 0; p.speed = 0;
      if (p.at - dt < .4 && p.at >= .4) for (const q of team(1 - p.team)) if (q.act === 'block' && dist(q, { x: ax, d: HOOP.d }) < 1.7 && rnd() < q.def.blk * .4) { loose(p.x, p.d, 2.9, -3, rand(-2, 2), 2); ball.last = q.i; p.act = 'fall'; p.at = 0; g.stat.blocks++; q.box.blk++; p.box.fga++; on('block', { p: q, q: p }); return; }
      if (k >= 1 && ball.by === p.i && ball.mode === 'held') {
        g.stat.shots++; p.box.fga++;
        if (rnd() < p.def.fin + .3) { ball.mode = 'net'; ball.t = 0; Object.assign(ball, { x: HOOP.x, d: HOOP.d, h: 3.0, vh: -4, vx: 0, vd: 0 }); score(p, 2, true); } else { loose(HOOP.x, HOOP.d, 3.3, rand(-4, -2), rand(-2, 2), 4); ball.miss = true; on('rim', {}); }
        p.act = 'hang'; p.at = 0;
      }
    } else if (p.act === 'hang') { if (p.at > .34) { p.act = 'fall'; p.at = 0; p.vh = 0; } } else if (p.act === 'fall') { if (p.h <= 0) { p.act = null; on('land', { p }); } } else if (p.act === 'block') { drive(p, dt, p.vx * .9, p.vd * .9); if (p.at > .2 && p.h <= 0) p.act = null; } else if (p.act === 'pass' && p.at > .26) p.act = null;
    if (p.act !== 'dunk' && p.act !== 'hang') { if (p.h > 0 || p.vh > 0) { p.vh -= G * dt; p.h += p.vh * dt; if (p.h <= 0) { p.h = 0; p.vh = 0; } } p.x = clamp(p.x + p.vx * dt, .4, 13.7); p.d = clamp(p.d + p.vd * dt, .4, 14.6); p.speed = Math.hypot(p.vx, p.vd); }
  }

  function updateBall(dt) {
    const b = ball; b.t += dt; b.spin += dt * 9;
    if (b.mode === 'held') return;                                         // 손 위치는 화면 쪽에서 정한다 (hand)
    if (b.mode === 'pass') {
      const k = Math.min(1, b.t / b.T), q = b.to; b.x = b.from.x + (q.x - b.from.x) * k; b.d = b.from.d + (q.d - b.from.d) * k; b.h = b.from.h + (1.3 - b.from.h) * k + Math.sin(k * Math.PI) * .25;
      if (k >= 1) { q.from = P[b.last]; q.got = g.time; give(q); on('caught', { p: q }); q.think = rand(.15, .5); }
    } else if (b.mode === 'shot') {
      const k = Math.min(1, b.t / b.T), A = .9 + b.T * 1.15; b.x = b.from.x + (b.to.x - b.from.x) * k; b.d = b.from.d + (b.to.d - b.from.d) * k; b.h = b.from.h + (b.to.h - b.from.h) * k + 4 * A * k * (1 - k);
      if (k >= 1) {
        if (b.will) { b.mode = 'net'; b.t = 0; b.vh = -3.2; b.vx = b.vd = 0; score(P[b.last], b.val, false); } else { const a = Math.atan2(b.d - HOOP.d, b.x - HOOP.x); loose(b.x, b.d, 3.12, Math.cos(a) * rand(1, 2.2) - rand(.6, 2.4), Math.sin(a) * rand(1.2, 3), rand(2, 3.8)); b.miss = true; on('rim', {}); }
      }
    } else {
      b.vh -= G * dt; b.h += b.vh * dt; b.x += b.vx * dt; b.d += b.vd * dt;
      if (b.h < .12) { b.h = .12; if (b.vh < -1) on('bounce', { v: -b.vh }); b.vh = -b.vh * .62; b.vx *= .8; b.vd *= .8; }
      if (b.x > 13.6) { b.x = 13.6; b.vx = -Math.abs(b.vx) * .6; } if (b.d < .3 || b.d > 14.7) { b.vd *= -.6; b.d = clamp(b.d, .3, 14.7); } if (b.x < .3) { b.x = .3; b.vx = Math.abs(b.vx) * .5; }
      if (b.mode === 'loose' && b.t > .22 && g.phase === 'live') for (const p of P) if (p.cd <= 0 && (!p.act || p.act === 'block') && Math.hypot(p.x - b.x, p.d - b.d) < .6 + p.def.reb * .3 && b.h < reach(p) * 1.15 + p.h) {
        p.act = null; p.box.reb += b.miss ? 1 : 0; b.miss = false; p.from = null; give(p); on('rebound', { p }); if (p.team !== g.off) { startPossession(p.team, 'rebound'); ball.next = p.i; } else { g.clock = Math.max(g.clock, 8); p.think = .35; } break;
      }
    }
  }

  function step(dt, inp) {
    g.time += dt; g.t += dt;
    if (seconds && g.phase === 'live') { g.left = Math.max(0, g.left - dt); if (g.left <= 0) buzzer(); }
    if (g.phase === 'live') for (const p of P) p.stm = Math.max(18, p.stm - dt * p.speed * .05 * p.def.tire);
    if (g.phase === 'live') { g.clock -= dt; if (g.clock <= 0 && ball.mode === 'held' && !P[ball.by].act) { P[ball.by].box.tov++; on('violation', {}); startPossession(1 - g.off, 'clock'); } }
    if (g.phase === 'reset') {
      const b = ball, n = P[b.next];
      for (const p of P) if (p.act !== 'dunk' && p.act !== 'hang') go(p, dt, p.tx, p.td, topSpeed(p) * 1.12);
      if (b.mode !== 'pass' && !(b.mode === 'held' && b.by === n.i) && g.t > .5) { if (b.mode === 'held') pass(P[b.by], n); else { b.mode = 'pass'; b.from = { x: b.x, d: b.d, h: b.h }; b.to = n; b.t = 0; b.T = .7; } }
      const far = Math.hypot(n.x - n.tx, n.d - n.td); if (b.mode === 'held' && b.by === n.i && (far < .9 || g.t > 3.4) && g.t > .8) { g.phase = 'live'; g.t = 0; }
    } else if (g.phase === 'scored') {
      for (const p of P) { if (!p.act) drive(p, dt, 0, 0); }
      if (g.t > (g.over ? 1e9 : 1.7)) startPossession(1 - g.off, 'score');
    } else {
      const lb = ball.mode === 'loose' || (ball.mode === 'shot' && !ball.will && ball.t > .3);
      const chase = lb ? [0, 1].map((n) => team(n).filter((p) => !p.act).sort((a, b) => dist(a, ball) - dist(b, ball))[0]) : [];
      if (g.user >= 0 && ball.mode === 'loose' && chase[0] && !inp?.x && !inp?.y) g.user = chase[0].i;
      for (const p of P) {
        if (p.act && p.act !== 'pass') continue;
        if (inp && p.i === g.user) { control(p, dt, inp); continue; }
        if (chase.includes(p)) { const l = ball.mode === 'shot' ? HOOP : ball; go(p, dt, l.x - (ball.mode === 'shot' ? 1.2 : 0), l.d, topSpeed(p) * 1.1); if (ball.h > 2.2 && ball.h < 3.2 && ball.mode === 'loose' && dist(p, ball) < 1 && !p.act) { p.act = 'block'; p.at = 0; p.vh = 3; } continue; }
        if (p.team === g.off) thinkOffense(p, dt); else thinkDefense(p, dt);
      }
    }
    for (const p of P) acts(p, dt, inp);
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const a = P[i], b = P[j], l = dist(a, b), m = .95; if (l < m && l > .001 && a.h < .4 && b.h < .4) { const k = (m - l) / l * .5; a.x -= (b.x - a.x) * k; a.d -= (b.d - a.d) * k; b.x += (b.x - a.x) * k; b.d += (b.d - a.d) * k; } }
    updateBall(dt);
    for (const p of P) look(p);
  }

  function look(p) {
    const b = ball, held = b.mode === 'held' && b.by === p.i, off = p.team === g.off, faceTo = (o) => Math.atan2((o.d - p.d) * .75, o.x - p.x);
    p.pose = p.act === 'shoot' ? (held ? (p.at < .24 ? 'gather' : 'shoot') : 'follow') : p.act === 'dunk' ? 'dunkUp' : p.act === 'hang' ? 'dunk' : p.act === 'block' ? 'block' : p.act === 'pass' ? 'pass' : held ? 'dribble'
      : g.phase === 'scored' ? (p.team === g.off ? 'cheer' : 'sad') : !off && g.phase === 'live' && p.speed < 2.6 ? 'guard' : p.speed > .8 ? 'run' : 'ready';
    if (p.act === 'pass' && b.to?.def) p.yaw = faceTo(b.to); else if (p.act || held && p.speed < 1) p.yaw = p.act === 'block' && !off ? faceTo(b) : faceTo(HOOP);
    else if (g.phase === 'scored') p.yaw = p.team === g.off ? 1.2 : 1.9; else if (p.pose === 'guard') p.yaw = faceTo(b); else if (p.speed > .8) p.yaw = Math.atan2(p.vd * .8, p.vx); else p.yaw = faceTo(b);
    if (Math.abs(Math.cos(p.yaw)) < .2) p.yaw += .22;                      // 정면만 보면 납작해 보인다
  }

  P.forEach((p, i) => { const s = SPOTS[i % 3]; p.x = s[0] + (p.team ? 1.4 : 0); p.d = s[1]; });
  ball.x = P[0].x; ball.d = P[0].d; give(P[0]); startPossession(0, 'start');
  return Object.assign(g, { step, handler });
}
