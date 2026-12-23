// 파일 없이 브라우저에서 바로 만드는 소리. 첫 클릭 뒤에만 시작된다.
let ctx = null, master = null, musicBus = null, timer = null, season = "봄", beat = 0, nextAt = 0, muted = false;

const hz = (n) => 440 * 2 ** ((n - 69) / 12);

function start() {
  if (ctx) return ctx.state === "suspended" ? ctx.resume() : undefined;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return undefined;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0.32;
  // 짧은 메아리로 하프 같은 여운을 만든다
  const delay = ctx.createDelay(1), feedback = ctx.createGain(), wet = ctx.createGain();
  delay.delayTime.value = 0.38; feedback.gain.value = 0.32; wet.gain.value = 0.35;
  musicBus.connect(master); musicBus.connect(delay); delay.connect(feedback); feedback.connect(delay); delay.connect(wet); wet.connect(master);
  nextAt = ctx.currentTime + 0.2;
  timer = setInterval(schedule, 200);
  return undefined;
}

function note(n, at, { dur = 1.2, vol = 0.2, type = "triangle", bus = master } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = hz(n);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(bus);
  o.start(at); o.stop(at + dur + 0.05);
}

function rustle(at, dur, freq, vol) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / d.length);
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buf; f.type = "bandpass"; f.frequency.value = freq; g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(at);
}

// 계절마다 다른 화음과 빠르기
const SONGS = {
  봄: { step: 0.36, chords: [[60, 64, 67, 72], [57, 60, 64, 69], [65, 69, 72, 77], [55, 59, 62, 67]] },
  여름: { step: 0.3, chords: [[62, 66, 69, 74], [59, 62, 66, 71], [67, 71, 74, 79], [57, 61, 64, 69]] },
  가을: { step: 0.42, chords: [[57, 60, 64, 69], [65, 69, 72, 76], [60, 64, 67, 71], [64, 67, 71, 74]] },
  겨울: { step: 0.52, chords: [[62, 65, 69, 76], [58, 62, 65, 69], [65, 69, 72, 76], [60, 64, 67, 74]] },
};
const PATTERN = [0, 2, 1, 3, 2, 1, null, 2];

function schedule() {
  if (!ctx || ctx.state !== "running") return;
  if (document.hidden) { nextAt = ctx.currentTime + 0.3; return; }
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.1;
  const song = SONGS[season];
  while (nextAt < ctx.currentTime + 0.6) {
    const chord = song.chords[Math.floor(beat / 8) % 4], i = PATTERN[beat % 8];
    if (beat % 8 === 0) note(chord[0] - 12, nextAt, { dur: song.step * 8, vol: 0.22, type: "sine", bus: musicBus });
    if (i !== null) note(chord[i], nextAt, { dur: 1.6, vol: 0.13, bus: musicBus });
    if (beat % 16 === 10) note(chord[(beat >> 4) % 4] + 12, nextAt, { dur: 2.4, vol: 0.09, type: "sine", bus: musicBus });
    nextAt += song.step; beat++;
  }
}

const EFFECTS = {
  tap: (t) => note(84, t, { dur: 0.09, vol: 0.09 }),
  page: (t) => rustle(t, 0.28, 2600, 0.35),
  coin: (t) => { note(88, t, { dur: 0.16, vol: 0.12 }); note(93, t + 0.07, { dur: 0.3, vol: 0.12 }); },
  good: (t) => [72, 76, 79].forEach((n, i) => note(n, t + i * 0.08, { dur: 0.6, vol: 0.14 })),
  great: (t) => [72, 76, 79, 84, 88].forEach((n, i) => note(n, t + i * 0.08, { dur: 0.9, vol: 0.15 })),
  bad: (t) => [64, 60].forEach((n, i) => note(n, t + i * 0.16, { dur: 0.5, vol: 0.14 })),
  bell: (t) => [76, 83, 88].forEach((n, i) => note(n, t, { dur: 2.2 - i * 0.4, vol: 0.09, type: "sine" })),
};

export const sound = {
  start,
  play(name) { if (ctx && !muted) EFFECTS[name]?.(ctx.currentTime + 0.01); },
  season(name) { season = name; },
  mute(value) { muted = value; if (master) master.gain.setTargetAtTime(value ? 0 : 0.8, ctx.currentTime, 0.05); },
  stop() { clearInterval(timer); ctx?.close(); ctx = null; },
};
