// ABL 농구: 픽셀코어 시험 장면. 규칙은 game.js, 선수는 players.js, 경기장은 court.js
import { rampFrom, setFrame, createApp, bakeScene, Z, buildPalette, registerPalette, withUrlEnv, mergeEnv, keyLight, hexToLinear, createReflection, createLife, createWind, createLamp } from './engine/pixelcore.js';
import { createLobes } from './engine/lobes.js';
import { rise } from './engine/lobes/rise.js';
import { tongues } from './engine/lobes/tongues.js';
import { R, ROSTER, createAthlete, createMotion, poseAthlete } from './players.js';
import { W, H, C, LAYERS, STAGES, TORCH, RIM, project, drawCrowd, drawBanners, drawHoop } from './court.js';
import { createGame, BEST } from './game.js';
import { PALETTE } from './palette.js';
import { PALETTES } from './palettes.js';
import { MATCH } from './config.js';
import { toAthlete, lineUp, matchUps, shades, clash } from './league.js';
import { dress, setAwayKit } from './players.js';

setFrame(W, H);
// ---- 단장 게임에서 열렸으면 그 팀과 선수로 바꾼다 ------------------------------------------------------------------
const AWAY = MATCH?.teams[1];
if (AWAY) { const ramp = shades(AWAY.color); setAwayKit(rampFrom(ramp, 6), clash(MATCH.teams[0].color, AWAY.color)); C.greenC = rampFrom(ramp.slice(0, 4), 4); }
const LINES = MATCH?.teams.map((t) => lineUp(t.players));
const TEAM = LINES ? LINES.flatMap((line, n) => line.map((p) => dress(toAthlete(p, n)))) : ROSTER;
const RULES = MATCH ? { roster: TEAM, seconds: MATCH.seconds, base: MATCH.score, marks: matchUps(LINES[0], LINES[1], MATCH.stopperId) } : {};
const FLAT = Object.values(C).flat(), BALL = [0x5c2008, 0xb04c10, 0xe87c24, 0xffb060];
const RAW = globalThis.location?.search.includes('raw=1');
registerPalette('abl', !RAW && (AWAY ? PALETTES[AWAY.id] : PALETTE) || buildPalette({ ramps: [...Object.values(R), BALL], colors: FLAT, merge: .012 }));
const lin = (h) => hexToLinear(h), WARM = lin(0xffe0b0), FIRE = lin(0xff9040), COOL = lin(0x90a8ff);
const ENV = withUrlEnv(mergeEnv({
  palette: 'abl', sky: { top: [.01, .015, .04], bottom: [.03, .04, .09] },
  ambient: { near: [.21, .21, .3], far: [.14, .15, .24], form: .3 },
  sun: { color: [1, .9, .76], intensity: .62 },
  gi: { sky: [.02, .02, .04], emissiveGain: 1 }, litClamp: .86, bloom: { halo: 0, threshold: .9, radius: 7, intensity: 1.1 },
  lights: { dither: .02, wobble: .2, budget: 14, scatter: { gain: .3 } }, air: 'smoke', grade: { contrast: 1.04 },
}, keyLight({ azimuth: 78, elevation: 70, rim: .3, actor: 20 })));
/** 천장 조명 네 개: 아래로 넓게 쏘고, 공기 중에 빛줄기가 보인다 */
const SPOTS = [[150, 1.25], [392, 1.0], [640, .82], [850, .9]];

const POOLS = [[190, 440, .42], [520, 440, .5], [790, 425, .6]];
let G = null, S = null;                                                    // 경기, 화면 상태
const UI = { events: [], input: null, auto: true, hold: Boolean(MATCH) && !globalThis.ABL_MATCH };
globalThis.ABL = { get game() { return G; }, get view() { return S; }, ui: UI, match: MATCH, restart: () => S?.restart(), project };

/** @param {any} app */
function arena(app) {
  const bodies = TEAM.map((d) => createAthlete(d, Z.ACTOR)), P1 = {}, HAND = [0, 0];
  const st = { shake: 0, swish: 0, rim: 0, joy: 0, side: -1, flash: 0, flare: 0, flareTeam: 0, stop: 0, marks: [], seed: app.seed, tick: 0, restart };
  let motions = [], places = [], life = null, floorMirror = null, fires = [], trail = [];
  S = st;
  function on(e, a) {
    UI.events.push([e, a]);
    if (e === 'score') { st.joy = 1; st.side = a.p.team; st.swish = 1; st.rim = a.dunk ? 5 : 0; st.shake = a.dunk ? 7 : 2; st.flash = a.dunk ? 1 : .45; st.flare = 1; st.flareTeam = a.p.team; st.stop = a.dunk ? 7 : 0; }
    if (e === 'rim') { st.rim = 2.5; st.joy = Math.max(st.joy, .3); st.side = -1; }
    if (e === 'block') { st.joy = Math.max(st.joy, .7); st.side = a.p.team; st.shake = 4; st.stop = 4; }
    if (e === 'over') { st.joy = 1; }
  }
  function restart() { st.seed = (st.seed * 7 + 13) | 0; G = createGame({ seed: st.seed, on, ...RULES }); motions = bodies.map(createMotion); trail = []; st.joy = 0; st.t = 0; G.P.forEach((p, i) => { motions[i].yaw = p.yaw; place(p, i, 1, true); }); UI.events.push(['restart', {}]); }

  function place(p, i, dt, force) {
    const b = bodies[i], m = motions[i], held = G.ball.mode === 'held' && G.ball.by === i;
    // 손그림처럼 1초에 15번만 자세를 바꾼다. 여섯 명이 번갈아 바꿔서 무겁지 않다
    m.acc = (m.acc ?? 0) + dt; const busy = p.act && p.act !== 'pass';
    if (force || (st.tick + i) % (busy ? 3 : 4) === 0) { m.dribble = G.time * 1.75 % 1; poseAthlete(b, m, { pose: p.pose, speed: p.speed, air: p.h, yaw: p.yaw, t: G.time, dt: m.acc, H: p.def.H, bounce: held ? Math.cos(m.dribble * 2 * Math.PI) : 0 }); m.acc = 0; }
    const q = places[i] ??= {}; project(p.x, p.d, 0, q); q.px = Math.round(q.x); q.floor = Math.round(q.y); q.py = Math.round(q.y - p.h * q.k); q.zz = q.z - .014;
    if (held) { // 공은 손을 따라간다. 드리블 중에는 손과 바닥 사이를 오간다
      b.hand(0, HAND); const B = G.ball, up = p.act === 'shoot' || p.act === 'dunk'; let hx = q.px + HAND[0], hy = q.py + HAND[1];
      const kk = q.k; B.x = p.x + (hx - q.px) / kk; B.d = p.d + (up ? 0 : .12); B.h = Math.max(.2, p.h + (q.py - hy) / kk + (up ? .14 : 0)); st.dr = up || G.phase === 'scored' ? 1 : .5 + .5 * Math.cos((G.time * 1.75 % 1) * 2 * Math.PI);
      st.handY = hy; st.handX = hx;
    }
  }
  return {
    camera: { x: 0, y: 0 },
    enter() {
      app.renderer.setEnvironment(ENV); app.renderer.preloadPalette('abl');
      app.setLayers(bakeScene({ seed: 7, view: [W, H], size: [W, H], layers: LAYERS, stages: STAGES }));
      life = createLife({ wind: createWind({ x: 8, gust: 10, seed: 3 }), events: app.events, view: [W, H], seed: 3 });
      fires = TORCH.map(([x, y], i) => life.add(createLobes({ moves: rise({ from: [x, y], w: 13, len: 26 }), z: Z.WALL - .03, seed: i + 1, look: tongues({ light: { radius: 96, intensity: .85, gi: .3, color: 0xff7828 } }), colors: C.flame })));
      floorMirror = life.add(createReflection({ x: 0, y: 313, w: W, h: H - 313, still: true, onMat: true, alpha: .55, fade: .8, tint: 0xe0c8b0 }));
      restart();
    },
    update(dt) {
      st.tick++; st.t = (st.t ?? 0) + dt;
      if (st.stop > 0) { st.stop--; return; }
      if (UI.hold) { life.update(dt, { x: 0, y: 0 }); return; }
      const slow = G.phase === 'scored' && G.t < .5 && st.rim > 1 ? .5 : 1, inp = UI.input?.() ?? null;
      G.step(dt * slow, UI.auto ? null : inp);
      for (let i = 0; i < 6; i++) place(G.P[i], i, dt * slow, false);
      const D = (v, r) => v * Math.exp(-dt * r); st.shake = D(st.shake, 9); st.swish = D(st.swish, 3.2); st.rim = D(st.rim, 5); st.flash = D(st.flash, 6); st.flare = D(st.flare, .9); st.joy = G.over ? 1 : D(st.joy, .8);
      for (const f of fires) f.level = 1 + st.flare * .5;
      if (inp) for (const k of ['shootDown', 'shootUp', 'passDown']) inp[k] = false;
      const B = G.ball; if (B.mode === 'shot') { project(B.x, B.d, B.h, P1); trail.push([P1.x, P1.y, 0]); } for (const q of trail) q[2] += dt; while (trail.length && trail[0][2] > .3) trail.shift();
      life.update(dt, { x: 0, y: 0 });
    },
    render(r) {
      const sh = st.shake > .6 ? Math.round(Math.sin(st.tick * 1.9) * st.shake * .5) : 0, b = r.batch, fx = r.fx;
      drawBanners(b, r.time); drawCrowd(b, st.t ?? r.time, st.joy, st.side); life.draw(b, 0, r.camera);
      drawHoop(b, st.swish, Math.sin(st.tick * .9) * st.rim + sh);
      // 받침대: 횃불
      for (const [x, y] of TORCH) { b.style({ z: Z.WALL - .02, occ: 0, emis: 0, emisGI: 0, outline: null, shade: 'flat', mat: 0 }); b.poly([x - 9, y, x + 9, y, x + 5, y + 8, x - 5, y + 8], C.steel[1]); b.rect(x - 10, y - 1, 20, 3, C.steel[3]); b.rect(x - 2, y + 8, 4, 16, C.steel[1]); }
      const order = [0, 1, 2, 3, 4, 5].sort((a, c) => places[a].floor - places[c].floor);
      for (const i of order) {
        const q = places[i], p = G.P[i], w = p.def.H * .24 * (1 - Math.min(.4, p.h * .3));
        // 발밑 그림자 (천장 조명이라 바로 아래로 진다)
        fx.style({ blend: 'alpha', lit: false, gain: 1, z: q.z - .006, on: null }); fx.ellipse(q.px, q.floor, w * 1.15, w * .3, 0x0a0608, .28); fx.ellipse(q.px, q.floor, w * .75, w * .18, 0x0a0608, .4);
        if (i === G.user && !UI.auto) { const c = 0xffecb0; fx.ring(q.px, q.floor, w * 1.35, 2, c, .0); for (let a = 0; a < 40; a++) { const t = a / 40 * 6.283; if ((a + (st.tick >> 3)) % 5 < 3) fx.rect(Math.round(q.px + Math.cos(t) * w * 1.4), Math.round(q.floor + Math.sin(t) * w * .42), 3, 2, c, .95); } }
        bodies[i].draw(r, q.px + 0, q.py, q.zz); floorMirror.stand(q.px, q.floor, Math.round(p.def.H * .9), Math.round(p.def.H * 1.1), q.zz);
      }
      drawBall(r); life.draw(b, 1);
      // 슛 막대: 초록 칸에서 손을 떼면 가장 잘 들어간다
      if (G.meter >= 0) { const q = places[G.user], x = q.px + (q.px > 860 ? -46 : 34), y = q.py - 96, h = 72; fx.style({ blend: 'alpha', lit: false, gain: 1, z: 0, on: null }); fx.rect(x - 2, y - 2, 12, h + 4, 0x0a0c16, .9); fx.rect(x, y, 8, h, 0x2c3450, 1); const lo = Math.round(h * (1 - BEST - G.zone)), hi = Math.round(h * (1 - BEST + G.zone)); fx.rect(x, y + lo, 8, hi - lo, 0x34b884, 1); const m = Math.round(h * (1 - G.meter)); fx.rect(x, y + m, 8, h - m, 0xffecb0, .55); fx.rect(x - 4, y + m - 1, 16, 3, 0xfffaea, 1); } life.drawFx(fx);
      // 슛 궤적
      fx.style({ blend: 'add', lit: false, gain: 1, z: 0, on: null }); for (const [x, y, a] of trail) fx.circle(Math.round(x), Math.round(y), 5 * (1 - a / .3), 0xff9040, .18 * (1 - a / .3));
      for (const [x, k] of SPOTS) r.addLight({ kind: 'spot', x, y: -70, dir: Math.PI / 2 + (480 - x) * .0005, color: WARM, intensity: .42 * k + st.flash * .2, radius: 470, width: .66, soft: true, scatter: .6, gi: .15, important: true });
      for (const [x, y, k] of POOLS) r.addLight({ kind: 'point', soft: true, x, y, color: WARM, intensity: k + st.flash * .3, radius: 250, aspect: .42, gi: .1, important: true });
      const tc = lin(st.flareTeam ? 0x40ffa8 : 0xffa030); if (st.flare > .1) r.addLight({ kind: 'point', soft: true, x: RIM.x, y: RIM.y, color: tc, intensity: .9 * st.flare, radius: 150, gi: .3 });
      life.lights(r); life.areas(ENV);
    },
    inspect: () => ({ score: G.score, phase: G.phase, over: G.over }),
    boxes: () => G.P.map((p, i) => ({ name: p.def.id, x: places[i].px - p.def.H * .3, y: places[i].py - p.def.H, w: p.def.H * .6, h: p.def.H })),
  };
  function drawBall(r) {
    const B = G.ball, b = r.batch; let x, y, q = P1; project(B.x, B.d, B.h, q); x = q.x; y = q.y; const fl = project(B.x, B.d, 0, {}); let z = q.z - .013;
    const held = B.mode === 'held'; if (held) { const p = places[B.by]; z = p.zz - .012; const lo = fl.y - 7; x = st.handX; y = st.dr >= 1 ? st.handY : st.handY + 5 + (lo - st.handY - 5) * (1 - st.dr); if (Math.cos(motions[B.by].yaw) < 0 && Math.abs(Math.cos(motions[B.by].yaw)) > .3 && st.dr >= 1) z = p.zz - .012; }
    if (B.mode === 'net') { x = RIM.x; z = RIM.z - .01; if (B.h < 2.3) z = RIM.z - .02; }
    x = Math.round(x); y = Math.round(y);
    r.fx.style({ blend: 'alpha', lit: false, gain: 1, z: fl.z - .006, on: null }); const k = Math.max(.35, 1 - B.h * .13); r.fx.ellipse(Math.round(fl.x + (held ? x - fl.x : 0)), Math.round(fl.y), 9 * k, 3 * k, 0x0a0608, .5 * k);
    b.style({ z, occ: 0, emis: 0, emisGI: 0, outline: null, shade: 'flat', mat: 0 });
    b.circle(x, y, 8, 0x1c0c0a); b.circle(x, y, 7, BALL[1]); b.circle(x - 0, y - 1, 6, BALL[2]); b.circle(x - 1, y - 3, 3, BALL[3]);
    const a = Math.floor(B.spin * 1.3) % 4 * Math.PI / 4; b.line(x - Math.cos(a) * 6, y - Math.sin(a) * 6, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 1, BALL[0]); b.line(x + Math.sin(a) * 6, y - Math.cos(a) * 6, x - Math.sin(a) * 6, y + Math.cos(a) * 6, 1, BALL[0]);
    st.ballX = x; st.ballY = y;
  }
}
const app = await createApp({ canvas: document.getElementById('view'), width: W, height: H, seed: 3, scenes: { arena }, initial: 'arena' });
globalThis.ABL.app = app; app.renderer.setAutoQuality?.(true);
globalThis.dispatchEvent?.(new Event('abl-ready'));
app.start();
