// 프로시저럴 Web Audio 효과음 엔진 (외부 음원 파일 없이 즉각 타격감 제공)
let audioCtx = null;
let enabled = true;

export function isSfxEnabled() {
  return enabled;
}

export function setSfxEnabled(val) {
  enabled = !!val;
}

export function playSfx(kind) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const now = audioCtx.currentTime;

    function tone(type, f1, f2, dur, vol, delay = 0) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, now + delay);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + delay + dur);
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start(now + delay);
      o.stop(now + delay + dur + 0.02);
    }

    if (kind === "hit") {
      tone("sawtooth", 215, 65, 0.13, 0.14);
      tone("triangle", 640, 220, 0.08, 0.08);
    } else if (kind === "crit") {
      tone("sawtooth", 330, 52, 0.25, 0.22);
      tone("sine", 880, 440, 0.22, 0.14, 0.03);
    } else if (kind === "aoe") {
      tone("sawtooth", 145, 36, 0.35, 0.22);
      tone("triangle", 430, 88, 0.28, 0.14, 0.04);
    } else if (kind === "heal") {
      tone("sine", 440, 660, 0.22, 0.1);
      tone("sine", 660, 880, 0.25, 0.08, 0.09);
    } else if (kind === "command") {
      tone("triangle", 330, 495, 0.18, 0.12);
      tone("triangle", 495, 660, 0.22, 0.1, 0.1);
    } else if (kind === "death") {
      tone("sawtooth", 130, 40, 0.4, 0.18);
    } else if (kind === "card") {
      tone("triangle", 520, 320, 0.07, 0.07);
    } else {
      tone("sine", 380, 240, 0.05, 0.05);
    }
  } catch {
    // Ignore autoplay restrictions before first user gesture
  }
}
