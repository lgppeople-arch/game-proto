import { restore } from "./logic.js";

const SAVE = "arcadia_daughter_year1";
const META = "arcadia_daughter_year1_meta";

// 사생활 보호 모드처럼 저장이 막힌 브라우저에서도 게임은 계속되어야 한다
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };

export const loadGame = () => restore(read(SAVE));
export const saveGame = (s) => write(SAVE, JSON.stringify(s));
export const clearGame = () => { try { localStorage.removeItem(SAVE); } catch { /* 저장이 막힌 환경 */ } };

export function loadMeta() {
  const base = { endings: [], seen: [], muted: false, runs: 0 };
  try {
    const m = JSON.parse(read(META)) || {};
    return { ...base, ...m, endings: Array.isArray(m.endings) ? m.endings : [], seen: Array.isArray(m.seen) ? m.seen : [] };
  } catch { return base; }
}
export const saveMeta = (m) => write(META, JSON.stringify(m));
