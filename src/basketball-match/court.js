// 밤 경기장: 마루, 관중석, 아치, 골대. 색과 모양만 정하고 빛은 엔진이 계산한다.
import { rampFrom, Z, valueNoise, zToByte, materialId } from './engine/pixelcore.js';
export const W = 960, H = 540;

// ---- 1. 원근 (미터 → 화면) ------------------------------------------------------------------------------------
const VX = 480, VY = -380, Y1 = 308, M = 51.3, X0 = 7.35;
/** 먼 쪽 1에 가깝고 앞으로 올수록 작다 */
const sOf = (d) => .969 - .205 * d / 15;
export function project(x, d, h, out) { const s = sOf(d); out.k = M / s; out.x = VX + (x - X0) * out.k; out.y = VY + (Y1 - VY) / s - h * out.k; out.z = zAt(s); return out; }
/** 바닥 행의 깊이: 뒤 .55, 앞 .33 */
const zAt = (s) => .55 - (1 - s) / .25 * .22;
const NIGHT = rampFrom([0x060814, 0x0e1430, 0x1c2654, 0x34427c, 0x5a6ca8], 8);
export const C = {
  floor: rampFrom([0x34180e, 0x643a22, 0x96643c, 0xbc8a58, 0xdcb888], 9),
  key: rampFrom([0x0a1028, 0x142456, 0x223c80, 0x3c60ac], 6),
  line: rampFrom([0x8c7c68, 0xd8ccb0, 0xfffaea], 4),
  stone: rampFrom([0x10101c, 0x242434, 0x3e3c50, 0x605a6c, 0x8c8490], 8),
  night: NIGHT,
  board: rampFrom([0x0a0c16, 0x141a2c, 0x243050], 4),
  gold: rampFrom([0x4a2c0c, 0x946020, 0xe5b95c, 0xffecb0], 6),
  steel: rampFrom([0x14161e, 0x343a48, 0x687284, 0xa8b2c0, 0xe8eef4], 7),
  flame: [0xa82c0c, 0xe8641c, 0xffb03c, 0xfff0b0],
  moon: [0xb8c4e0, 0xe4ecfa],
  orangeC: rampFrom([0x3c1408, 0x9c400c, 0xe88c24], 4), greenC: rampFrom([0x04241c, 0x0c7454, 0x34b884], 4),
  cloth: [0x2a2238, 0x3c2c3c, 0x2c3848, 0x40384c, 0x4c3430, 0x343044, 0x584038],
  faces: [0x7a5040, 0x9a6c50, 0x5c3a30, 0x8c4438, 0x5c5080, 0x50808c, 0xa88468],
};
// 도트 글자 (굵은 5x7): 코트와 전광판에 쓴다
const GL = { A: ['01110', '11011', '11011', '11111', '11011', '11011', '11011'], B: ['11110', '11011', '11011', '11110', '11011', '11011', '11110'], L: ['11000', '11000', '11000', '11000', '11000', '11000', '11111'],
  R: ['11110', '11011', '11011', '11110', '11110', '11011', '11011'], C: ['01111', '11000', '11000', '11000', '11000', '11000', '01111'], D: ['11110', '11011', '11011', '11011', '11011', '11011', '11110'], I: ['1111', '0110', '0110', '0110', '0110', '0110', '1111'], P: ['11110', '11011', '11011', '11110', '11000', '11000', '11000'], O: ['01110', '11011', '11011', '11011', '11011', '11011', '01110'], ' ': ['00', '00', '00', '00', '00', '00', '00'], '*': ['00000', '00100', '01110', '11111', '01110', '00100', '00000'] };
export function text(str, put) { let x = 0; for (const c of str) { const g = GL[c] ?? GL[' ']; g.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '1') put(x + i, j); }); x += g[0].length + 1; } return x - 1; }

const h2 = (a, b) => { let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

const LOGO = new Set(); text('ABL', (i, j) => LOGO.add(i * 8 + j));
// ---- 2. 마루 ---------------------------------------------------------------------------------------------------
function paintFloor(P) {
  const HX = 12.42, HD = 7.5, keep = { ...P };
  P.brush({ z: Z.WALL, occ: 0, emis: 0, mat: { reflect: .75, receive: .8 } });
  for (let y = 312; y < H; y++) {
    const s = (Y1 - VY) / (y + .5 - VY), d = (.969 - s) / .205 * 15, mx = s / M, md = s * s / (Y1 - VY) / .205 * 15;   // px 하나가 몇 미터인지
    P.zb = zToByte(zAt(s)); P.nx = 128; P.ny = Math.round(128 - .72 * 127);
    for (let x = 0; x < W; x++) {
      const X = X0 + (x + .5 - VX) * mx, inside = X > 0 - .05 && X < 14 && d > 0 && d < 15;
      // 마루 널: 가로로 길게, 줄마다 엇갈린다
      const rw = Math.floor(d / .42 + 100), off = h2(rw, 7) * 3, col = Math.floor((X + 20 + off) / 2.6), f = h2(rw, col), jointD = (d / .42 + 100) % 1 < md / .42, jointX = ((X + 20 + off) / 2.6) % 1 < mx / 2.6;
      let ramp = C.floor, st = 4 + (f < .2 ? -1 : f > .8 ? 1 : 0);
      if (valueNoise(X * 1.1, d * 9, 5) > .72) st -= 1;
      if (jointX) st -= 2; else if (jointD) st -= 1;
      if (!inside) { ramp = C.board; st = (d < 0 ? 1 : 2) + (jointD ? -1 : 0); if (X >= 14 || d >= 15 || d <= 0) { ramp = C.key; st = 1 + (f > .6 ? 1 : 0); } }
      const inKey = X > 14 - 5.8 && X < 14 && Math.abs(d - HD) < 2.45;
      if (inside && inKey) { ramp = C.key; st = 2 + (f > .7 ? 1 : 0) - (jointX || jointD ? 1 : 0); }
      const rc = Math.hypot(X, d - HD); if (inside && rc < 1.8) { ramp = C.key; st = 2 + (jointX ? -1 : 0); }
      // 선: 화면에서 1~2 px 굵기가 되도록 기울기로 나눈다
      const ring = (cx, cd, r, w) => { const ex = X - cx, ed = d - cd, l = Math.hypot(ex, ed) || 1, g = Math.hypot(ex / l * mx, ed / l * md); return Math.abs(l - r) / g < w; };
      let ln = false; const on = (v, m, w) => Math.abs(v) / m < w;
      if (inside || X < 14.06 && d > -.12 && d < 15.12) {
        ln ||= on(X - 14, mx, 1.4) || on(d, md, 1) || on(d - 15, md, 1.1) || on(X, mx, 1.4);
        ln ||= inside && (ring(0, HD, 1.8, 1.1) || (X < HX - 1.41 ? ring(HX, HD, 6.75, 1.1) : on(Math.abs(d - HD) - 6.6, md, .9)));
        ln ||= X > 8.2 - mx && (on(Math.abs(d - HD) - 2.45, md, .9) || on(X - 8.2, mx, 1.2) && Math.abs(d - HD) < 2.45);
        ln ||= X < 8.2 && ring(8.2, HD, 1.8, 1) || X < HX && ring(HX, HD, 1.25, .9) && X > 11;
        for (const t of [9.5, 10.5, 11.5, 12.7]) ln ||= Math.abs(X - t) < .09 && Math.abs(Math.abs(d - HD) - 2.65) < .2;
      }
      const gx = Math.floor((X - 1.75) / .26), gy = Math.floor((d - 10.4) / .42);         // 바닥에 칠한 ABL
      if (!ln && gx >= 0 && gy >= 0 && gy < 7 && LOGO.has(gx * 8 + gy)) { ramp = C.key; st = 3 + (f > .7 ? 1 : 0) - (jointX || jointD ? 1 : 0); }
      if (ln) { ramp = C.line; st = jointX || jointD ? 1 : 2; }
      P.put(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, st))]);
    }
  }
  Object.assign(P, { nx: keep.nx, ny: keep.ny, zb: keep.zb }); P.brush({ mat: 0 });
}

// ---- 3. 관중석과 아치 ------------------------------------------------------------------------------------------
export const TORCH = [96, 288, 480, 672, 864].map((x) => [x, 92]);
export const TIERS = [270, 246, 222, 199, 177];                            // 줄마다 발판 높이 (앞 → 뒤)
function paintStands(P) {
  P.brush({ z: Z.WALL, occ: 0, emis: 0, mat: { receive: .7 } }); const S = C.stone;
  // 아치 벽. 아치 안쪽은 비워 두어 뒤의 밤하늘이 보인다
  for (let y = 0; y < 160; y++) for (let x = 0; x < W; x++) {
    const u = ((x + 96) % 192) - 96, cx = Math.abs(u), top = 66, open = y > 20 && cx < 58 && (y > top || Math.hypot(cx, (y - top) * 1.25) < 58) && y < 150;
    if (open) continue;
    const edge = y > 14 && cx < 67 && (y > top || Math.hypot(cx, (y - top) * 1.2) < 67), rw = Math.floor(y / 11), cl = Math.floor((x + (rw % 2) * 13) / 26), f = h2(rw, cl);
    let st = 3 + (f < .25 ? -1 : f > .8 ? 1 : 0); if (y % 11 === 0 || (x + (rw % 2) * 13) % 26 === 0) st -= 1;
    if (edge) { const a = Math.atan2(y - top, cx || 1), sg = y > top ? Math.floor(y / 9) : Math.floor(a * 6); st = 4 + (sg & 1); }
    if (y < 14) st = y > 10 ? 5 : 2;
    P.nx = edge ? Math.round(128 + (u > 0 ? -60 : 60)) : 128; P.ny = edge ? 90 : 128;
    P.put(x, y, S[st]);
  }
  // 난간과 계단식 좌석
  for (let i = TIERS.length - 1; i >= 0; i--) {
    const y = TIERS[i], h = i ? TIERS[i - 1] - y : 20; P.nx = 128;
    for (let x = 0; x < W; x++) for (let j = -2; j < h; j++) { const aisle = Math.abs(((x + 60) % 240) - 120) < 9; P.ny = j < 1 ? 60 : 128; const st = (j < 1 ? 4 : 1) + (aisle ? 2 : 0) + (aisle && j % 6 < 2 ? 1 : 0); P.put(x, y + j, S[st]); }
  }
  for (let x = 0; x < W; x++) for (let j = 0; j < 9; j++) { P.ny = j < 2 ? 50 : 128; P.put(x, 150 + j, S[j < 2 ? 6 : 3]); }
  // 광고판 (전광판): 글자가 스스로 빛난다
  P.nx = 128; P.ny = 128; P.brush({ z: Z.WALL - .008, occ: 0, emis: 0 });
  P.rect(0, 286, W, 27, C.board[1]); P.rect(0, 286, W, 2, C.steel[3]); P.rect(0, 311, W, 2, C.board[0]);
  for (let x = 0; x < W; x += 160) P.rect(x, 288, 2, 23, C.board[0]);
  const msg = ['ABL PRO', '* * *', 'ARCADIA', 'ABL PRO', '* * *', 'ARCADIA'];
  msg.forEach((m, n) => { const col = n % 3 === 1 ? C.orangeC[3] : n % 3 === 0 ? C.gold[4] : C.greenC[3], px = []; const w = text(m, (i, j) => px.push([i, j])); P.brush({ z: Z.WALL - .012, occ: 0, emis: 95 }); for (const [i, j] of px) P.rect(n * 160 + 81 - w + i * 2, 293 + j * 2, 2, 2, col); });
  P.brush({ emis: 0 });
  // 팀 깃발: 아치 기둥에 건다
  [[192, 0], [384, 1], [576, 0], [768, 1]].forEach(([x, t]) => { void x; void t; });
}

function paintSky(F) {
  F.brush({ z: 1, occ: 0 });
  for (let y = 0; y < 170; y++) for (let x = 0; x < W; x++) { const v = 1 + y / 170 * 4.2 + (valueNoise(x * .008, y * .03, 3) - .5) * 1.4; F.put(x, y, C.night[Math.max(0, Math.min(7, Math.floor(v)))]); }
  for (let i = 0; i < 90; i++) { const x = Math.floor(h2(i, 1) * W), y = Math.floor(h2(i, 2) * 110); F.rect(x, y, h2(i, 3) > .8 ? 2 : 1, h2(i, 3) > .8 ? 2 : 1, C.night[h2(i, 4) > .5 ? 7 : 6]); }
  F.disc(601, 62, 21.5, C.moon[1]); F.disc(594, 57, 5, C.moon[0]); F.disc(608, 70, 4, C.moon[0]); F.disc(605, 54, 2.5, C.moon[0]);
  // 먼 산과 탑
  for (let x = 0; x < W; x++) { const t = 118 + Math.round((valueNoise(x * .02, 1, 9) - .5) * 34); F.rect(x, t, 1, 60, C.night[1]); }
  for (const [x, w, y] of [[180, 9, 84], [196, 6, 98], [372, 8, 92], [398, 12, 76], [770, 10, 82], [790, 6, 96]]) { F.rect(x, y, w, 70, C.night[1]); F.tri(x - 2, y, x + w + 2, y, x + w / 2, y - 12, C.night[1]); F.rect(x + (w >> 1), y + 12, 2, 3, C.gold[4]); }
}
export const LAYERS = [{ name: 'sky', z: 1, parallax: .05 }, { name: 'play', z: Z.WALL, parallax: 1, finish: false }];
export const STAGES = [{ name: 'sky', paint(c) { paintSky(c.layers.sky); } }, { name: 'stands', paint(c) { paintStands(c.layers.play); } }, { name: 'floor', paint(c) { paintFloor(c.layers.play); } }];

// ---- 4. 매 순간 그리는 것: 관중, 깃발, 골대 --------------------------------------------------------------------
const FANS = [];
TIERS.forEach((y, row) => { for (let i = 0; i < 46; i++) { const x = 10 + i * 21 + (row % 2) * 10 + Math.floor(h2(i, row) * 6), aisle = Math.abs(((x + 60) % 240) - 120) < 14; if (aisle || h2(i, row + 50) < .07 || x > W + 8) continue; const r = h2(i, row + 9); FANS.push({ x, y, row, r, cloth: r < .3 ? 'o' : r < .55 ? 'g' : C.cloth[Math.floor(h2(i, row + 20) * 7)], face: C.faces[Math.floor(h2(i, row + 30) * 7)], kind: Math.floor(h2(i, row + 40) * 6), ph: h2(i, row + 60) * 6.28 }); } });
const DIM = [.62, .55, .46, .38, .32].map((receive) => materialId({ receive }));
const base = { occ: 0, emis: 0, emisGI: 0, outline: null, shade: 'flat', mat: 0 };

/** joy: 0~1 관중이 얼마나 들떴나, side: 어느 팀 팬이 뛰나 (-1 모두) */
export function drawCrowd(b, t, joy, side) {
  let row = -1;
  const f8 = Math.floor(t * 8) / 8;
  for (let n = FANS.length - 1; n >= 0; n--) {
    const f = FANS[n]; if (f.row !== row) { row = f.row; b.style({ ...base, z: Z.WALL - .004, mat: DIM[row] }); }
    const mine = side < 0 || f.cloth === (side ? 'g' : 'o') || (f.cloth !== 'o' && f.cloth !== 'g'), up = mine ? joy : 0;
    const hop = Math.max(0, Math.sin(f8 * 13 + f.ph)) * 5 * up + (Math.sin(f8 * 1.7 + f.ph) > .75 ? 1 : 0), x = f.x, y = Math.round(f.y - hop), dim = Math.min(1, f.row >> 1);
    const cl = f.cloth === 'o' ? C.orangeC[2 - dim] : f.cloth === 'g' ? C.greenC[2 - dim] : f.cloth, w = f.kind === 1 ? 14 : f.kind === 4 ? 15 : 12;
    b.rect(x - (w >> 1), y - 9, w, 10, cl); b.rect(x - (w >> 1) + 1, y - 11, w - 2, 2, cl);
    if (up > .25 && f.ph > 2.2) { const a = Math.floor(f8 * 6 + f.ph) & 1; b.rect(x - (w >> 1) - 2, y - 19 - a * 2, 3, 10, f.face); b.rect(x + (w >> 1) - 1, y - 20 + a * 2, 3, 10, f.face); }
    const hy = y - 19 + (f.kind === 1 ? 3 : 0); b.rect(x - 4, hy, 8, 8, f.face); b.rect(x - 3, hy + 8, 6, 1, f.face);
    if (f.kind !== 3) b.rect(x - 4, hy - 1, 8, 3, f.kind === 2 ? 0x8a6c34 : 0x1c1620); else { b.rect(x - 5, hy - 4, 2, 5, 0x9c8c70); b.rect(x + 3, hy - 4, 2, 5, 0x9c8c70); }
    if (f.kind === 2) { b.rect(x - 6, hy + 3, 2, 2, f.face); b.rect(x + 4, hy + 3, 2, 2, f.face); }
    if (f.kind === 1) b.rect(x - 3, hy + 5, 6, 5, 0x6a3418);
  }
}
/** 아치 기둥의 깃발 */
export function drawBanners(b, t) {
  for (const [x, tm] of [[192 - 96 + 96, 0], [384, 1], [576, 0], [768, 1]]) {
    const ramp = tm ? C.greenC : C.orangeC;
    for (let i = 0; i < 14; i++) { const w = Math.round(Math.sin(t * 1.6 + i * .5 + x) * (i / 14) * 2.4), L = 66 - Math.abs(i - 6.5) * 1.6; b.style({ ...base, z: Z.WALL - .02 }); b.rect(x - 14 + i * 2, 28 + w, 2, L | 0, ramp[1 + ((Math.sin(t * 1.6 + i * .9 + x) > .2) ? 1 : 0)]); b.rect(x - 14 + i * 2, 36 + w, 2, 2, C.gold[3]); }
    b.style({ ...base, z: Z.WALL - .024 }); b.rect(x - 17, 26, 34, 3, C.steel[2]);
    b.poly([x, 50, x + 7, 57, x, 68, x - 7, 57], C.gold[3]);
  }
}
const A = {}, B = {}, D = {}, E = {};
export const RIM = {}; project(12.42, 7.5, 3.05, RIM); export const RX = 19, RY = 6;
/** 골대. swish: 0~1 그물이 출렁이는 정도, shake: 림 흔들림(px) */
export function drawHoop(b, swish, shake) {
  const S = C.steel, zr = RIM.z; const yk = Math.round(shake);
  // 기둥과 팔 (골라인 뒤)
  project(14.9, 7.5, 0, A); b.style({ ...base, z: A.z + .004, shade: 'flat', occ: 0 });
  const bx = Math.round(A.x), by = Math.round(A.y);
  b.rect(bx - 22, by - 12, 58, 14, S[1]); b.rect(bx - 22, by - 12, 58, 3, S[3]); b.rect(bx - 22, by - 2, 58, 4, S[0]);
  b.capsule(bx + 12, by - 10, bx + 4, by - 170, 7, 6, S[1]); b.capsule(bx + 9, by - 12, bx + 1, by - 168, 2, 2, S[3]);
  b.capsule(bx + 4, by - 168, RIM.x + 34, RIM.y - 16 + yk, 6, 4, S[1]); b.capsule(bx + 4, by - 171, RIM.x + 34, RIM.y - 19 + yk, 1.5, 1.5, S[3]);
  b.line(bx + 6, by - 120, RIM.x + 36, RIM.y + 4 + yk, 3, S[2]);
  // 완충재 (주황)
  b.rect(bx - 2, by - 78, 20, 66, C.orangeC[1]); b.rect(bx - 2, by - 78, 5, 66, C.orangeC[2]);
  // 백보드: 옆에서 본 얇은 유리판
  project(12.86, 5.9, 2.9, A); project(12.86, 9.1, 2.9, B); project(12.86, 9.1, 4.0, D); project(12.86, 5.9, 4.0, E); for (const q of [A, B, D, E]) { q.x = Math.round(q.x); q.y = Math.round(q.y + shake * .6); }
  b.style({ ...base, z: zr + .006, emis: 0 });
  b.poly([A.x, A.y, B.x, B.y, D.x, D.y, E.x, E.y], C.key[5]);
  b.line(E.x, E.y, D.x, D.y, 3, S[6]); b.line(A.x, A.y, B.x, B.y, 3, S[5]); b.line(D.x, D.y, B.x, B.y, 3, S[6]); b.line(E.x, E.y, A.x, A.y, 2, S[4]);
  const mx = (A.x + B.x) / 2; b.line(mx - 2, (A.y + B.y) / 2 - 12, mx + 2, (A.y + B.y) / 2 - 30, 2, C.orangeC[3]);
  // 림: 뒤쪽 절반은 공보다 뒤, 앞쪽 절반은 공보다 앞
  const cx = Math.round(RIM.x), cy = Math.round(RIM.y) + yk, N = 18;
  b.style({ ...base, z: zr + .003 }); b.rect(cx + RX - 2, cy - 2, 12, 5, C.orangeC[2]);
  for (let half = 0; half < 2; half++) {
    b.style({ ...base, z: zr + (half ? -.026 : .003), emis: 20 });
    for (let i = 0; i < N; i++) { const a0 = half * Math.PI + Math.PI + i / N * Math.PI, a1 = a0 + Math.PI / N; b.line(cx + Math.cos(a0) * RX, cy + Math.sin(a0) * RY, cx + Math.cos(a1) * RX, cy + Math.sin(a1) * RY, 3, C.orangeC[half ? 3 : 2]); }
    // 그물: 다이아몬드 매듭
    b.style({ ...base, z: zr + (half ? -.024 : .004) }); const n = 7, L = 30 + swish * 7, rows = 4;
    const rad = (j) => 1 - .5 * (j / rows) + Math.sin(j / rows * Math.PI) * swish * .3;
    const kn = (i, j) => { const a = half * Math.PI + Math.PI + (i + (j % 2) * .5) / n * Math.PI; return [cx + Math.cos(a) * (RX - 1) * rad(j) + Math.sin(j * 2 + swish * 9) * swish * 2, cy + 1 + Math.sin(a) * RY * rad(j) + L * j / rows]; };
    for (let j = 0; j < rows; j++) for (let i = 0; i <= n - (j % 2); i++) { const p = kn(i, j), odd = j % 2; for (const di of odd ? [0, 1] : [-1, 0]) { const ii = i + di; if (ii < 0 || ii > n - ((j + 1) % 2)) continue; const q = kn(ii, j + 1); b.line(p[0], p[1], q[0], q[1], 1, C.line[half ? 3 : 1]); } }
  }
}
