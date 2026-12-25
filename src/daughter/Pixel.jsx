import { useLayoutEffect, useRef, useState, useEffect } from "react";
import { NPC_ART } from "./data/artManifest.js";

// 그림의 실제 도트 수. tools/pixel-art.py와 맞춘다.
const SCENE = [800, 450], GIRL = [278, 431];
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useBox() {
  const ref = useRef(null);
  const [box, setBox] = useState(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight, d: window.devicePixelRatio || 1 });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box];
}

const images = new Map();
function load(src) {
  if (!images.has(src)) {
    const img = new Image();
    img.src = src;
    images.set(src, img);
  }
  return images.get(src);
}

// 도트를 정수배로 또렷하게 키운 다음 필요한 크기로 살짝 줄인다. 어떤 화면 크기에서도 도트 크기가 고르다.
function Art({ src, size: [w, h], zoom, alt = "", ...rest }) {
  const ref = useRef(null);
  const k = Math.min(4, Math.max(1, Math.ceil(zoom - 0.02)));
  useLayoutEffect(() => {
    const img = load(src);
    const draw = () => {
      const cv = ref.current;
      if (!cv) return;
      cv.width = w * k; cv.height = h * k;
      const g = cv.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, w * k, h * k);
    };
    if (img.complete && img.naturalWidth) { draw(); return; }
    img.addEventListener("load", draw);
    return () => img.removeEventListener("load", draw);
  }, [src, k, w, h]);
  return <canvas ref={ref} {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })} {...rest} />;
}

/* 조명. 위치는 그림의 왼쪽 위를 0, 오른쪽 아래를 1로 본 값이다.
   glow: [x, y, 크기, 색]  /  bits: 떠다니는 점 (area = 태어나는 곳, v = 1초에 움직이는 도트 수) */
const FIRE = "255,140,50", LAMP = "255,196,110";
const EMBER = { colors: ["#ffd98a", "#ff9a3c", "#e2552b"], v: [3, -26], life: 2.6, sway: 7 };
const DUST = { colors: ["#fff3d0", "#ffe2a4"], v: [3, -3], life: 7, sway: 5, dim: 0.6 };
const LIGHTS = {
  "pm-room-bg": { glow: [[0.66, 0.65, 0.3, FIRE]], bits: [{ ...DUST, n: 34, area: [0.14, 0.2, 0.6, 0.85] }, { ...EMBER, n: 5, area: [0.63, 0.62, 0.69, 0.68] }] },
  "pm-room-night": { glow: [[0.66, 0.65, 0.62, FIRE], [0.66, 0.66, 0.2, "255,214,130"]], bits: [{ ...EMBER, n: 20, area: [0.62, 0.6, 0.7, 0.7] }] },
  "pm-act-magic": { glow: [[0.12, 0.43, 0.34, LAMP], [0.31, 0.3, 0.16, LAMP], [0.88, 0.46, 0.2, LAMP], [0.4, 0.55, 0.36, "90,190,255"]], bits: [{ n: 24, area: [0.3, 0.45, 0.55, 0.8], colors: ["#bff0ff", "#ffe9a8", "#7cc8ff"], v: [2, -16], life: 3, sway: 10 }] },
  "act-sword": { bits: [{ ...DUST, n: 30, area: [0, 0.1, 1, 0.95] }] },
  "act-study": { glow: [[0.105, 0.44, 0.5, LAMP], [0.105, 0.42, 0.16, "255,224,150"]], bits: [{ ...DUST, n: 22, area: [0, 0.1, 0.8, 0.9] }] },
  "act-farm": { glow: [[0.14, 0.24, 0.5, LAMP]], bits: [{ n: 30, area: [0, 0.2, 1, 1], colors: ["#ffe9a8", "#ffcf6e"], v: [7, -3], life: 5, sway: 8 }] },
  "act-magic": { glow: [[0.48, 0.54, 0.3, "90,190,255"], [0.185, 0.63, 0.24, LAMP], [0.405, 0.25, 0.18, LAMP], [0.935, 0.45, 0.22, LAMP]], bits: [{ n: 22, area: [0.38, 0.42, 0.58, 0.72], colors: ["#bff0ff", "#ffe9a8", "#7cc8ff"], v: [2, -16], life: 3, sway: 10 }] },
  "act-manners": { glow: [[0.16, 0.3, 0.36, LAMP], [0.38, 0.32, 0.28, LAMP]], bits: [{ ...DUST, n: 26, area: [0.05, 0.1, 0.9, 0.85] }] },
  "act-music": { glow: [[0.15, 0.34, 0.42, LAMP]], bits: [{ ...DUST, n: 26, area: [0.05, 0.15, 0.65, 0.85] }] },
  "act-healer": { glow: [[0.15, 0.35, 0.38, LAMP]], bits: [{ ...DUST, n: 24, area: [0.05, 0.15, 0.7, 0.85] }] },
  "act-inn": { glow: [[0.12, 0.68, 0.38, FIRE], [0.12, 0.65, 0.16, "255,214,130"], [0.44, 0.14, 0.18, LAMP], [0.9, 0.1, 0.18, LAMP]], bits: [{ ...EMBER, n: 10, area: [0.06, 0.58, 0.18, 0.74] }, { ...DUST, n: 14, area: [0.25, 0.15, 0.85, 0.75] }] },
  "act-play": { glow: [[0.84, 0.34, 0.44, LAMP]], bits: [{ n: 26, area: [0, 0.15, 1, 0.9], colors: ["#ffe9a8", "#ffd479", "#f4b961"], v: [9, -4], life: 5, sway: 9 }] },
  "act-courier": { glow: [[0.56, 0.14, 0.42, LAMP]], bits: [{ n: 28, area: [0, 0.1, 1, 0.9], colors: ["#fbffc0", "#d8f28a"], v: [5, -4], life: 5, sway: 9 }] },
  "act-outing": { bits: [{ n: 26, area: [0, 0.42, 0.62, 0.86], colors: ["#ffffff", "#d9fbff"], v: [0, 0], life: 1.5, sway: 0 }] },
  "act-lantern": { glow: [[0.33, 0.12, 0.24, LAMP], [0.81, 0.13, 0.22, LAMP], [0.405, 0.24, 0.16, LAMP]], bits: [{ n: 28, area: [0, 0.1, 1, 0.85], colors: ["#ffd98a", "#ffb45a"], v: [2, -11], life: 5.5, sway: 8 }] },
  "story-summer-lake": { bits: [{ n: 28, area: [0, 0.45, 0.55, 0.95], colors: ["#ffffff", "#d9fbff"], v: [0, 0], life: 1.5, sway: 0 }] },
  "story-harvest": { glow: [[0.15, 0.14, 0.22, LAMP], [0.26, 0.23, 0.18, LAMP], [0.44, 0.26, 0.16, LAMP], [0.85, 0.19, 0.18, LAMP], [0.98, 0.12, 0.2, LAMP]], bits: [{ n: 24, area: [0, -0.05, 1, 0.78], colors: ["#e8792e", "#f2b04a", "#c04a2a"], v: [-12, 22], life: 6, sway: 12 }] },
  "story-blizzard": { glow: [[0.785, 0.37, 0.38, LAMP], [0.785, 0.37, 0.16, "255,224,150"]], bits: [{ n: 38, area: [0, -0.1, 1, 0.95], colors: ["#ffffff", "#d9eeff"], v: [-42, 34], life: 3.2, sway: 12, dim: 0.9 }] },
  "story-birthday": { glow: [[0.44, 0.62, 0.36, LAMP], [0.185, 0.27, 0.2, LAMP], [0.805, 0.24, 0.2, LAMP]], bits: [{ ...DUST, n: 22, area: [0.15, 0.15, 0.85, 0.8] }] },
  "pm-act-job": { glow: [[0.14, 0.53, 0.3, FIRE]], bits: [{ ...EMBER, n: 6, area: [0.12, 0.5, 0.17, 0.55] }, { ...DUST, n: 16, area: [0.3, 0.2, 0.8, 0.8] }] },
  "pm-act-sword": { bits: [{ ...DUST, n: 30, area: [0, 0.1, 1, 0.95] }] },
  "pm-act-grace": { glow: [[0.62, 0.09, 0.4, LAMP]], bits: [{ ...DUST, n: 28, area: [0.05, 0.1, 0.95, 0.9] }] },
  "pm-rare-stargaze": { glow: [[0.79, 0.22, 0.26, LAMP], [0.15, 0.25, 0.2, LAMP]], bits: [{ n: 26, area: [0, 0.3, 1, 1], colors: ["#ffd98a", "#ffb45a"], v: [2, -9], life: 6, sway: 8 }] },
  "pm-vac-forest": { bits: [{ n: 32, area: [0, 0.2, 1, 1], colors: ["#fbffc0", "#d8f28a"], v: [5, -4], life: 5, sway: 9 }] },
  "pm-vac-beach": { bits: [{ n: 30, area: [0.4, 0.55, 1, 0.92], colors: ["#ffffff", "#d9fbff"], v: [0, 0], life: 1.4, sway: 0 }] },
  "pm-festival-bg": { glow: [[0.26, 0.47, 0.14, LAMP], [0.78, 0.5, 0.14, LAMP]], bits: [{ n: 26, area: [0, -0.1, 1, 0.8], colors: ["#e8792e", "#f2b04a", "#c04a2a"], v: [-14, 24], life: 6, sway: 14 }] },
  "camp-bg": { glow: [[0.41, 0.85, 0.22, FIRE], [0.265, 0.5, 0.16, FIRE], [0.67, 0.6, 0.14, FIRE]], bits: [{ ...EMBER, n: 26, area: [0.2, 0.5, 0.7, 0.9] }] },
  "bg-elf": { glow: [[0.19, 0.54, 0.1, LAMP], [0.92, 0.54, 0.1, LAMP]], bits: [{ n: 24, area: [0, 0.4, 1, 1], colors: ["#bfe8d8", "#8fc7e0"], v: [4, -4], life: 6, sway: 10 }] },
  "bg-rain-house": { glow: [[0.64, 0.48, 0.28, LAMP]], bits: [{ n: 36, area: [0, -0.1, 1, 0.85], colors: ["#b9d4ee", "#89aed6"], v: [-12, 95], life: 1.4, sway: 0, dim: 0.7 }] },
  "bg-night-kitchen": { glow: [[0.56, 0.5, 0.36, LAMP]], bits: [{ ...DUST, n: 18, area: [0.25, 0.15, 0.85, 0.85] }] },
  "bg-night-market": { glow: [[0.65, 0.46, 0.34, LAMP], [0.78, 0.52, 0.24, FIRE]], bits: [{ ...EMBER, n: 14, area: [0.5, 0.2, 0.92, 0.78] }] },
  "bg-winter-ball": { glow: [[0.56, 0.18, 0.44, LAMP]], bits: [{ n: 26, area: [0.05, 0, 0.95, 0.85], colors: ["#fff4d6", "#d9ecff"], v: [2, 12], life: 6, sway: 8, dim: 0.75 }] },
  "bg-fever-alley": { glow: [[0.72, 0.46, 0.22, LAMP]], bits: [{ ...DUST, n: 16, area: [0.1, 0.2, 0.9, 0.85] }] },
  "bg-treehouse": { glow: [[0.74, 0.38, 0.36, LAMP]], bits: [{ ...DUST, n: 24, area: [0.1, 0.15, 0.9, 0.85] }] },
  "bg-frozen-pond": { bits: [{ n: 28, area: [0, -0.1, 1, 0.9], colors: ["#ffffff", "#d9f0ff"], v: [-6, 18], life: 5.5, sway: 10, dim: 0.8 }] },
  "bg-backstage": { glow: [[0.7, 0.52, 0.32, LAMP], [0.85, 0.44, 0.26, FIRE]], bits: [{ ...DUST, n: 22, area: [0.2, 0.1, 0.95, 0.85] }] },
  "bg-star-hill": { bits: [{ n: 26, area: [0, 0.05, 1, 0.65], colors: ["#fff4c8", "#c5e4ff"], v: [2, 4], life: 3.5, sway: 4 }] },
  "bg-peddler-fire": { glow: [[0.56, 0.62, 0.34, FIRE]], bits: [{ ...EMBER, n: 22, area: [0.46, 0.48, 0.68, 0.72] }] },
  "pm-crest": { bits: [{ ...DUST, n: 26, area: [0.1, 0.1, 0.9, 0.9] }] },
};

function Bits({ list }) {
  const ref = useRef(null);
  useEffect(() => {
    if (still()) return;
    const cv = ref.current, g = cv.getContext("2d"), [W, H] = SCENE;
    const born = (b, age = 0) => ({ b, age, x: (b.area[0] + Math.random() * (b.area[2] - b.area[0])) * W, y: (b.area[1] + Math.random() * (b.area[3] - b.area[1])) * H, life: b.life * (0.6 + Math.random() * 0.8), turn: Math.random() * 6.3, big: Math.random() < 0.25, color: b.colors[Math.floor(Math.random() * b.colors.length)] });
    const all = list.flatMap((b) => Array.from({ length: b.n }, () => born(b, Math.random() * b.life)));
    let last = 0, raf;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 40) return; // 1초에 25번이면 충분하다
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      g.clearRect(0, 0, W, H);
      all.forEach((p, i) => {
        p.age += dt;
        if (p.age > p.life) { all[i] = born(p.b); return; }
        p.x += (p.b.v[0] + Math.sin(p.turn + p.age * 2) * p.b.sway) * dt;
        p.y += p.b.v[1] * dt;
        g.globalAlpha = Math.sin((p.age / p.life) * Math.PI) * (p.b.dim ?? 1);
        g.fillStyle = p.color;
        const s = p.big ? 2 : 1;
        g.fillRect(Math.round(p.x), Math.round(p.y), s, s);
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [list]);
  return <canvas ref={ref} className="bits" width={SCENE[0]} height={SCENE[1]} aria-hidden="true" />;
}

// 상자를 가득 채우는 배경 그림. x, y는 잘릴 때 남길 위치(0~1), live면 조명이 움직인다.
export function Pixel({ name, className = "", x = 0.5, y = 0.35, live = false }) {
  const [ref, b] = useBox();
  const light = live && LIGHTS[name];
  let frame = null;
  if (b && b.w) {
    const s = Math.max(b.w / SCENE[0], b.h / SCENE[1]), w = SCENE[0] * s, h = SCENE[1] * s;
    frame = (
      <div className="frame" style={{ width: w, height: h, left: (b.w - w) * x, top: (b.h - h) * y }}>
        <Art src={`./pixel/${name}.png`} size={SCENE} zoom={s * b.d} />
        {light?.glow?.map(([gx, gy, r, c], i) => <i key={i} className="glow" style={{ left: `${gx * 100}%`, top: `${gy * 100}%`, width: `${r * 100}%`, "--c": c, animationDelay: `${-i * 0.7}s` }} />)}
        {light?.bits && <Bits list={light.bits} />}
      </div>
    );
  }
  return <div className={`pixel ${className}`} ref={ref}>{frame}</div>;
}

// 아이의 모습. 눈은 언제나 뜨고 있다. spanW x spanH 도트가 상자에 들어오도록 크기를 고른다.
// outfit과 wear는 같은 크기의 투명 그림을 위에 겹친다 (tools/outfits.py).
export function Girl({ mood = "calm", night = false, outfit = "play", wear = null, alt = "", x = 0.5, spanW = GIRL[0], spanH = 300 }) {
  const [ref, b] = useBox();
  const time = night ? "night" : "day";
  const src = (m) => `./pixel/girl-${time}-${m}.png`;
  const worn = [outfit && outfit !== "play" && `outfit-${outfit}`, wear && `wear-${wear}`].filter(Boolean);
  let body = null;
  if (b && b.w) {
    const s = Math.min(b.w / spanW, b.h / spanH), w = GIRL[0] * s, h = GIRL[1] * s;
    const style = { width: w, height: h, left: (b.w - w) * x, top: Math.max(b.h - h, Math.min(8, b.h * 0.03)) };
    body = (
      <>
        <Art src={src(mood)} size={GIRL} zoom={s * b.d} alt={alt} style={style} />
        {worn.map((f) => <Art key={f} src={`./pixel/${f}-${time}.png`} size={GIRL} zoom={s * b.d} style={style} />)}
      </>
    );
  }
  return <div className="girl" ref={ref}>{body}</div>;
}

// 함께 등장하는 인물·강아지 스탠딩. public/pixel/npc-{id}-{day|night}.png 가 있을 때만 표시한다.
export function Npc({ id, night = false, alt = "", x = 0.38, spanW = GIRL[0], spanH = 340 }) {
  const [ref, b] = useBox();
  if (!id || !NPC_ART.has(id)) return null;
  const time = night ? "night" : "day";
  let body = null;
  if (b && b.w) {
    const s = Math.min(b.w / spanW, b.h / spanH), w = GIRL[0] * s, h = GIRL[1] * s;
    const style = { width: w, height: h, left: (b.w - w) * x, top: Math.max(b.h - h, Math.min(8, b.h * 0.03)) };
    body = <Art src={`./pixel/npc-${id}-${time}.png`} size={GIRL} zoom={s * b.d} alt={alt} style={style} />;
  }
  return <div className="npc" ref={ref}>{body}</div>;
}

// 아이콘: Game-icons.net 한 벌에, 작게 쓰는 단순한 모양 몇 개를 더했다. icons/ 폴더의 파일 이름이 곧 아이콘 이름이다.
const ICONS = Object.fromEntries(Object.entries(import.meta.glob("./icons/*.svg", { query: "?raw", import: "default", eager: true }))
  .map(([path, svg]) => [path.slice(8, -4), [...svg.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]).join("")]));
ICONS.close = "M120 80 256 216 392 80 432 120 296 256 432 392 392 432 256 296 120 432 80 392 216 256 80 120z";
ICONS.coin = "M256 40a216 216 0 1 0 0 432 216 216 0 1 0 0-432zm0 44a172 172 0 1 1 0 344 172 172 0 1 1 0-344zm0 52-84 120 84 120 84-120z";
ICONS.home = "M256 56 40 250l32 34 32-28v200h112V328h80v128h112V256l32 28 32-34z";
ICONS.doll = "M256 40a92 92 0 1 0 0 184 92 92 0 1 0 0-184zM176 240 72 344l36 36 68-62v66l-32 88h64l48-88 48 88h64l-32-88v-66l68 62 36-36-104-104z";
ICONS.mute = ICONS.sound;
export function Icon({ name }) {
  return (
    <svg className={`ico ico-${name}`} viewBox="0 0 512 512" aria-hidden="true">
      <path fill="currentColor" d={ICONS[name]} />
      {name === "mute" && <path stroke="currentColor" strokeWidth="44" d="M70 70 442 442" />}
    </svg>
  );
}
