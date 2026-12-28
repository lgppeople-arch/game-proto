// 점수판, 조작, 소리, 그리고 비교용 "지금 화면". 게임 규칙과 도트 그림은 건드리지 않는다.
import './main.js';
import { HOOP } from './game.js';
import { MATCH, send } from './config.js';
import { shades } from './league.js';
import { RIM } from './court.js';
import { createEffects } from './effects.js';
import { createSamples } from './sounds.js';
const A = globalThis.ABL, LEAGUE = Boolean(MATCH), $ = (id) => document.getElementById(id), stage = $('stage');

// ---- 화면 크기: 도트가 고르게 보이도록 정수 배율을 먼저 고른다 ------------------------------------------------
const canvas = $('view');
function fit() {
  const w = stage.clientWidth, dpr = devicePixelRatio || 1, dev = Math.round(w * dpr), n = Math.floor(dev / 960);
  const k = n >= 1 && dev - n * 960 < 64 ? n : dev / 960;
  A.app.renderer.setScale?.(k); if (n >= 1) { canvas.style.width = '100%'; }
}
new ResizeObserver(fit).observe(stage); fit();

// ---- 조작 ---------------------------------------------------------------------------------------------------------
const held = new Set(), IN = { x: 0, y: 0, shoot: false, shootDown: false, shootUp: false, passDown: false }, stick = { x: 0, y: 0 };
const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'shoot', KeyK: 'shoot', KeyX: 'pass', KeyJ: 'pass' };
const press = (a) => { if (held.has(a)) return; held.add(a); if (a === 'shoot') { IN.shoot = true; IN.shootDown = true; } if (a === 'pass') IN.passDown = true; };
const lift = (a) => { held.delete(a); if (a === 'shoot') { IN.shoot = false; IN.shootUp = true; } };
addEventListener('keydown', (e) => { const a = KEY[e.code]; if (!a || e.ctrlKey || e.metaKey) return; if (e.target.closest?.('button') && e.code === 'Space' && A.ui.auto) return; e.preventDefault(); sound.wake(); if (A.ui.auto) { play(true); return; } press(a); });
addEventListener('keyup', (e) => { const a = KEY[e.code]; if (a) { lift(a); if (!A.ui.auto) e.preventDefault(); } });
addEventListener('blur', () => { for (const a of [...held]) lift(a); });
A.ui.input = () => { IN.x = (held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0) + stick.x; IN.y = (held.has('d') ? 1 : 0) - (held.has('u') ? 1 : 0) + stick.y; return IN; };
const pad = $('pad'), nub = $('nub'); let pid = null;
const padMove = (e) => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; if (Math.hypot(stick.x, stick.y) < .18) stick.x = stick.y = 0; nub.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`; };
pad.addEventListener('pointerdown', (e) => { pid = e.pointerId; pad.setPointerCapture(pid); padMove(e); });
pad.addEventListener('pointermove', (e) => { if (e.pointerId === pid) padMove(e); });
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { pid = null; stick.x = stick.y = 0; nub.style.transform = ''; });
for (const [id, a] of [['tShoot', 'shoot'], ['tPass', 'pass']]) { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(a); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => lift(a)); }
function play(mine) {
  A.ui.auto = !mine; document.body.classList.toggle('playing', mine); $('start').hidden = true; $('mode').textContent = mine ? '자동 경기로 보기' : '직접 해 보기';
  if (LEAGUE) { A.ui.hold = false; document.body.classList.remove('waiting'); } else A.restart();                          // 단장 게임의 경기는 다시 시작할 수 없다
  if (mine) { canvas.focus(); say('경기 시작', 'gold'); }
}
$('go').onclick = () => { sound.wake(); play(true); }; $('watch').onclick = () => { sound.wake(); play(false); }; $('mode').onclick = () => { sound.wake(); if (LEAGUE && A.ui.hold) return; play(A.ui.auto); $('mode').blur(); };
$('again').onclick = () => { if (LEAGUE) { send('abl-close'); return; } $('end').hidden = true; play(!A.ui.auto); };

// ---- 소리: 짧고 부드러운 소리만 쓴다 ----------------------------------------------------------------------------
const sound = (() => {
  let ac = null, out = null, on = true, noise = null, sample = () => false;
  const hit = (name, v) => on && ac && sample(name, v);
  const wake = () => { if (ac || !(globalThis.AudioContext)) { ac?.resume?.(); return; } ac = new AudioContext(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); sample = createSamples(ac, out); noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; };
  const tone = (f0, f1, t, v, type = 'sine') => { if (!ac || !on) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + t); o.connect(g).connect(out); o.start(n); o.stop(n + t); };
  const hush = (f, t, v, rise = .02) => { if (!ac || !on) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime; s.buffer = noise; s.loop = true; b.type = 'lowpass'; b.frequency.value = f; g.gain.setValueAtTime(.001, n); g.gain.linearRampToValueAtTime(v, n + rise); g.gain.exponentialRampToValueAtTime(.001, n + t); s.connect(b).connect(g).connect(out); s.start(n, Math.random()); s.stop(n + t); };
  return { wake, bounce: (v = .3) => { if (!hit('bounce', v * 2)) tone(150, 62, .11, v); }, swish: () => hush(1500, .28, .16), rim: () => { if (!hit('rim', .4)) tone(150, 80, .12, .2); }, caught: () => { hit('caught', .22); }, land: () => { hit('land', .8); }, cheer: (v) => hush(620, 1.9, v, .25), dunk: () => { if (!hit('thud', .9)) tone(110, 40, .3, .7); hit('slam', .35); }, block: () => { if (!hit('block', .8)) tone(190, 70, .14, .5); }, end: () => { tone(392, 392, .5, .16, 'triangle'); setTimeout(() => tone(523, 523, .8, .16, 'triangle'), 260); }, toggle: () => (on = !on) };
})();
$('snd').onclick = () => { sound.wake(); const v = sound.toggle(); $('snd').textContent = v ? '소리 켜짐' : '소리 꺼짐'; $('snd').blur(); };

// ---- 순간 효과 -----------------------------------------------------------------------------------------------------
const fx = createEffects($('fx'), canvas, RIM), spot = {};
const at = (p, h) => A.project(p.x, p.d, h, spot);
function setCalm(on) { fx.calm = on; $('calm').textContent = on ? '화면 효과 약하게' : '화면 효과 보통'; $('calm').setAttribute('aria-pressed', on); }
$('calm').onclick = () => { setCalm(!fx.calm); $('calm').blur(); };
setCalm(matchMedia('(prefers-reduced-motion: reduce)').matches);

// ---- 점수판과 알림 ------------------------------------------------------------------------------------------------
const TEAM = LEAGUE ? MATCH.teams.map((t) => t.name) : ['그리핀즈', '딥쓰리스']; let sayT = 0;
function say(t, c) { const s = $('say'); s.textContent = t; s.className = 'say ' + (c ?? ''); void s.offsetWidth; s.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => s.classList.remove('on'), 1150); }
let lastDr = 1;
const mmss = (s) => { const n = Math.ceil(s); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
if (LEAGUE) {
  document.body.classList.add('league', 'waiting');
  document.querySelector('.t0').textContent = TEAM[0]; document.querySelector('.t1').textContent = TEAM[1];
  const [deep, dark] = shades(MATCH.teams[1].color).slice(0, 2).map((n) => `#${n.toString(16).padStart(6, '0')}`);
  document.querySelector('.t1').style.background = dark; $('s1').style.background = deep;
  const [mine, foe] = MATCH.score, gap = mine === foe ? '동점' : mine > foe ? `${mine - foe}점 앞섬` : `${foe - mine}점 뒤짐`;
  $('startT').textContent = `${MATCH.label}, ${gap}`;
  $('startS').textContent = '주황 팀이 우리 선수입니다. 시간이 끝났을 때 동점이면 다음 골을 넣는 팀이 이깁니다.';
  $('left').hidden = false; $('again').textContent = '구단으로 돌아가기';
}
/** 단장 게임에 지금까지의 기록을 알린다. 중간에 창을 닫아도 이 기록은 남는다 */
function report(over) {
  const g = A.game;
  send('abl-progress', { over, left: g.left, sudden: g.sudden, score: [...g.score], players: g.P.map((p) => ({ id: p.def.id, stm: Math.round(p.stm), box: { ...p.box } })) });
}
let sentAt = 0, drawnAt = performance.now();
function frame() {
  const g = A.game, v = A.view; requestAnimationFrame(frame); if (!g) return;
  const now = performance.now(); fx.update(Math.min(.05, (now - drawnAt) / 1000)); drawnAt = now;
  for (const [e, a] of A.ui.events.splice(0)) {
    const mine = a.p && a.p.team === 0, col = mine ? 'orange' : 'green';
    if (e === 'score') { if (a.dunk) { fx.dunk(); say(`${a.p.def.name} 덩크!`, col); sound.dunk(); } else { if (a.val === 3) fx.three(); say(a.val === 3 ? `${a.p.def.name} 3점!` : `${a.p.def.name} 득점`, col); sound.swish(); } sound.cheer(a.dunk || a.val === 3 ? .22 : .13); }
    if (e === 'block') { at(a.p, a.p.h + 2.1); fx.block(spot.x, spot.y, true); say(`${a.p.def.name} 블록!`, col); sound.block(); } if (e === 'steal') say(`${a.p.def.name} 가로채기!`, col);
    if (e === 'land') { at(a.p, 0); fx.land(spot.x, spot.y); sound.land(); }
    if (e === 'caught') sound.caught();
    if (e === 'rim') sound.rim(); if (e === 'bounce') sound.bounce(Math.min(.35, a.v * .06)); if (e === 'violation') say('14초 초과! 공격권이 넘어갑니다', 'gold');
    if (e === 'quality' && a.q > .8 && v) fx.perfect(v.handX, v.handY);
    if (e === 'quality' && a.q >= 0) say(a.q > .8 ? '딱 좋은 타이밍!' : a.k < .72 ? '조금 빨랐어요' : '조금 늦었어요', a.q > .8 ? 'gold' : '');
    if (e === 'sudden') say('동점! 다음 골이 승리', 'gold');
    if (e === 'over') { if (LEAGUE) { report(true); document.body.classList.add('waiting'); } if (a.team === 0 || (A.ui.auto && !LEAGUE)) fx.win(); sound.end(); setTimeout(() => { $('endT').textContent = `${TEAM[a.team]} 승리`; $('endS').textContent = `${g.score[0]} : ${g.score[1]}`; const m = [...g.P].sort((x, y) => y.box.pts - x.box.pts)[0]; $('endM').textContent = `${LEAGUE ? '승부처 ' : ''}최다 득점 ${m.def.name} (${m.def.raceName}) ${m.box.pts}점`; $('end').hidden = false; }, 1500); }
    if (e === 'restart') { fx.clear(); $('end').hidden = true; }
  }
  if (LEAGUE && !A.ui.hold && !g.over && g.time - sentAt > 1) { sentAt = g.time; report(false); }
  if (LEAGUE) { $('left').textContent = g.sudden ? '연장' : mmss(g.left); $('left').classList.toggle('hot', g.left <= 10); }
  $('s0').textContent = g.score[0]; $('s1').textContent = g.score[1]; const c = Math.max(0, Math.ceil(g.clock)); $('clock').textContent = c; $('clock').classList.toggle('hot', c <= 4); $('scoreboard').dataset.off = g.off;
  const u = g.P[g.user]; if (u && !A.ui.auto) $('who').textContent = `#${u.def.no} ${u.def.name} · ${u.def.raceName}${LEAGUE ? ` · 체력 ${Math.round(u.stm)}` : ''}`; else $('who').textContent = A.ui.hold ? '경기 준비' : '자동 경기';
  const dr = v?.dr ?? 1; if (g.ball.mode === 'held' && lastDr > .06 && dr <= .06) sound.bounce(.2); lastDr = dr;
  if (document.body.dataset.v !== 'new') classic(g);
}

// ---- 지금 화면: public/basketball.html 의 renderCourt 를 그대로 옮긴 것. 같은 경기를 예전 방식으로 그린다 --------
const old = $('old'), ctx = old.getContext('2d'), emblem = $('emblem'), COL = ['#d97706', '#059669'];
function classic(g) {
  const X = (x) => 400 + x / HOOP.x * 342, Y = (d) => 20 + d / 15 * 400;
  ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, 800, 440);
  const grad = ctx.createLinearGradient(24, 20, 24, 420); grad.addColorStop(0, '#b8793e'); grad.addColorStop(.5, '#d89c5e'); grad.addColorStop(1, '#a96b32'); ctx.fillStyle = grad; ctx.fillRect(24, 20, 752, 400);
  for (let y = 20; y < 420; y += 16) { ctx.fillStyle = Math.floor(y / 16) % 2 === 0 ? 'rgba(255,244,214,0.06)' : 'rgba(68,32,8,0.08)'; ctx.fillRect(24, y, 752, 16); }
  const spot = ctx.createRadialGradient(400, 220, 40, 400, 220, 380); spot.addColorStop(0, 'rgba(255,248,225,0.18)'); spot.addColorStop(1, 'rgba(10,14,24,0.22)'); ctx.fillStyle = spot; ctx.fillRect(24, 20, 752, 400);
  ctx.strokeStyle = 'rgba(255,250,238,0.92)'; ctx.lineWidth = 2.6; ctx.strokeRect(24, 20, 752, 400); ctx.beginPath(); ctx.moveTo(400, 20); ctx.lineTo(400, 420); ctx.stroke();
  ctx.beginPath(); ctx.arc(400, 220, 56, 0, 7); ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fill();
  if (emblem.complete && emblem.naturalWidth) { ctx.save(); ctx.beginPath(); ctx.arc(400, 220, 53, 0, 7); ctx.clip(); ctx.globalAlpha = .82; ctx.drawImage(emblem, 347, 167, 106, 106); ctx.restore(); }
  ctx.beginPath(); ctx.arc(400, 220, 56, 0, 7); ctx.strokeStyle = '#e5b95c'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,250,238,0.9)'; ctx.lineWidth = 2.4; ctx.fillStyle = 'rgba(15,23,42,0.58)'; for (const x of [24, 640]) { ctx.fillRect(x, 146, 136, 148); ctx.strokeRect(x, 146, 136, 148); }
  ctx.beginPath(); ctx.arc(160, 220, 48, -Math.PI / 2, Math.PI / 2); ctx.stroke(); ctx.beginPath(); ctx.arc(640, 220, 48, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(58, 220, 185, -1.18, 1.18); ctx.stroke(); ctx.beginPath(); ctx.arc(742, 220, 185, Math.PI - 1.18, Math.PI + 1.18); ctx.stroke();
  ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(44, 198); ctx.lineTo(44, 242); ctx.moveTo(756, 198); ctx.lineTo(756, 242); ctx.stroke();
  for (const hx of [58, 742]) { ctx.strokeStyle = '#f97316'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(hx, 220, 10, 0, 7); ctx.stroke(); }
  ctx.textAlign = 'center';
  g.P.forEach((p, i) => {
    const x = X(p.x), y = Y(p.d); ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(x, y + 15, 13, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = COL[p.team]; ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fill(); ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 16.5, -Math.PI / 2, Math.PI * 1.36); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 11px sans-serif'; ctx.fillText(p.def.badge, x, y + 4); ctx.fillStyle = 'rgba(10,16,28,0.82)'; ctx.fillRect(x - 15, y + 17, 30, 11); ctx.fillStyle = '#f8fafc'; ctx.font = '700 8.5px sans-serif'; ctx.fillText(['PG', 'SG', 'C'][i % 3], x, y + 25.5);
  });
  const b = g.ball, bx = X(b.x), by = Y(b.d), z = Math.max(0, b.h - 1) * 18; ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(bx, by + 8, 7, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(bx, by - z, 7.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#431407'; ctx.lineWidth = 1.4; ctx.stroke();
}
for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => { document.body.dataset.v = b.dataset.view; for (const o of document.querySelectorAll('[data-view]')) o.setAttribute('aria-pressed', o === b); b.blur(); fit(); };
$('load').hidden = true; frame(); send('abl-shown');
