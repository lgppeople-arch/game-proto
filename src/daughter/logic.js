// 게임 규칙. 화면과 분리된 순수 함수라서 테스트와 균형 측정에 그대로 쓴다.
import { ACTIVITIES, STANCES, STATS, LIVING_COST, MONTHS, WEEKS } from "./data/activities.js";
import { STORY, FINALE, POOL, MINI, TALKS, ENDINGS } from "./data/scenes.js";

export const SAVE_VERSION = 1;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DOG_COST = 8;
const emptyPlan = () => Array(WEEKS).fill(null);

// ---- 난수: 상태 안에 씨앗을 저장해 이어하기 후에도 결과가 같다
function rand(s) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---- 이름과 조사
const hasBatchim = (word) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 !== 0;
};
export function fill(text, s) {
  return text.replace(/\{(name|parent)(?::([^/}]+)\/([^}]+))?\}/g, (_, key, a, b) => {
    const word = s[key];
    return word + (a ? (hasBatchim(word) ? a : b) : "");
  });
}

export function newGame({ name, parent = "아빠", seed = Date.now() | 0, seenBefore = [] }) {
  return {
    v: SAVE_VERSION, seed, name, parent, month: 0,
    gold: 280, fatigue: 20, bond: 38, bold: 0, kind: 0,
    stats: { body: 12, courage: 10, mind: 12, magic: 8, heart: 14, grace: 8 },
    flags: {}, memories: [], seen: [], seenBefore, counts: {},
    plan: emptyPlan(), stance: "half", lastPlan: null,
    phase: "plan", queue: [], view: null, monthLog: [], history: [],
    sickCount: 0, forcedWork: false, ending: null,
  };
}

// ---- 일정
export const masteryOf = (s, id) => { const n = s.counts[id] || 0; return n >= 11 ? 2 : n >= 5 ? 1 : 0; };
export const MASTERY_NAMES = ["서툼", "익숙함", "능숙함"];

const AFFINITY = {
  sword: ["bold", 1], courier: ["bold", 1], magic: ["bold", 1], manners: ["bold", -1], study: ["bold", -1],
  healer: ["kind", 1], music: ["kind", 1], inn: ["kind", 1], farm: ["kind", -1],
};

export function activityChance(s, id, stance = s.stance, fatigue = s.fatigue) {
  const a = ACTIVITIES[id];
  if (a.group === "rest") return 100;
  const [axis, dir] = AFFINITY[id] || [];
  const nature = axis ? clamp(s[axis] * dir, -4, 4) * 2 : 0;
  return Math.round(clamp(84 - Math.max(0, fatigue - 30) * 0.9 + STANCES[stance].chance + masteryOf(s, id) * 5 + nature, 15, 97));
}

const repeatFactor = (plan, i) => [1, 0.85, 0.65, 0.45][plan.slice(0, i).filter((x) => x === plan[i]).length];

export const canPick = (s, id, stance = s.stance) => ACTIVITIES[id].needs !== "together" || stance === "together";
// 이미 지나간 주인지 (한 달이 진행 중일 때만 있다)
const isDone = (s, slot) => s.phase === "run" && !s.queue.some((q) => q.t === "slot" && q.i === slot);
export const weeksLeft = (s) => s.plan.map((_, i) => i).filter((i) => !isDone(s, i));

// 수업료와 나들이 비용은 그때 가진 돈으로만 낼 수 있다
export function canAfford(s, slot, id) {
  let gold = s.gold;
  s.plan.forEach((p, i) => { if (p && i < slot && !isDone(s, i)) gold += ACTIVITIES[p].gold; });
  return ACTIVITIES[id].gold >= 0 || gold + ACTIVITIES[id].gold >= 0;
}
export const planReady = (s) => s.plan.every((p, i) => p && canPick(s, p, activeStance(s)) && canAfford(s, i, p));
export const activeStance = (s) => (s.forcedWork ? "work" : s.stance);

// 계획 화면에 보여 줄 예상치 (사건은 빼고 일정만 계산)
export function forecast(s) {
  const st = activeStance(s);
  let gold = s.gold, fatigue = s.fatigue, risk = false;
  const chances = s.plan.map((id, i) => {
    if (!id) return null;
    if (fatigue >= 85) risk = true;
    const c = activityChance(s, id, st, fatigue);
    gold += ACTIVITIES[id].gold;
    const f = ACTIVITIES[id].fatigue;
    fatigue = clamp(fatigue + (f > 0 ? f : f * repeatFactor(s.plan, i)), 0, 100);
    return c;
  });
  gold += STANCES[st].gold - LIVING_COST - (s.flags.dog ? DOG_COST : 0);
  return { chances, gold: Math.round(gold), fatigue: Math.round(fatigue), risk: risk || fatigue >= 85 };
}

export function setPlan(state, slot, id) {
  const s = structuredClone(state);
  s.plan[slot] = id;
  return s;
}
export function setStance(state, id) {
  const s = structuredClone(state);
  if (s.forcedWork) return s;
  s.stance = id;
  s.plan = s.plan.map((p) => (p && canPick(s, p, id) ? p : null));
  return s;
}

// ---- 효과 적용. 실제로 바뀐 값만 돌려준다
function apply(s, fx = {}) {
  const out = [];
  for (const [k, v] of Object.entries(fx)) {
    if (!v) continue;
    if (k === "gold") { s.gold += v; out.push([k, v]); continue; }
    const key = k === "best" ? topStat(s) : k;
    if (key in s.stats) {
      // 잘할수록 조금씩 더디게 는다
      const gain = v > 0 ? v * clamp(1.15 - s.stats[key] / 90, 0.35, 1) : v;
      const next = clamp(s.stats[key] + gain, 0, 100);
      const d = Math.round(next) - Math.round(s.stats[key]);
      s.stats[key] = next;
      if (d) out.push([key, d]);
    } else if (key === "bold" || key === "kind") {
      s[key] = clamp(s[key] + v, -8, 8); out.push([key, v]);
    } else {
      const next = clamp(s[key] + v, 0, 100);
      const d = Math.round(next) - Math.round(s[key]);
      s[key] = next;
      if (d) out.push([key, d]);
    }
  }
  return out;
}

export const topStat = (s) => Object.keys(STATS).reduce((a, b) => (s.stats[b] > s.stats[a] ? b : a));

export function checkChance(s, check) {
  const power = Object.entries(check.by).reduce((t, [k, w]) => t + s.stats[k] * w, 0);
  const tired = Math.max(0, s.fatigue - 50) * 0.5;
  return Math.round(clamp(55 + (power - check.dc) * 2 - tired, 8, 95));
}

// ---- 한 달의 흐름: 네 주의 일정 → (작은 일) → 이달의 사건 → 저녁 대화 → 결산
export function beginMonth(state) {
  if (state.phase !== "plan" || !planReady(state)) return state;
  const s = structuredClone(state);
  s.stance = activeStance(s);
  s.phase = "run";
  s.before = { gold: s.gold, stats: { ...s.stats }, bond: s.bond, fatigue: s.fatigue };
  s.monthLog = [];
  s.queue = s.plan.map((_, i) => ({ t: "slot", i }));
  // 작은 일은 정해진 달(큰 이야기)에는 절반만 일어난다
  if (rand(s) < (STORY[s.month] ? 0.45 : 0.75)) {
    const open = s.plan.map((id, i) => ({ i, m: MINI.find((m) => m.act === id && !s.seen.includes(m.id)) })).filter((x) => x.m);
    if (open.length) {
      const hit = open[Math.floor(rand(s) * open.length)];
      s.queue.splice(hit.i + 1, 0, { t: "scene", id: hit.m.id });
    }
  }
  s.queue.push({ t: "event" }, { t: "talk" }, { t: "summary" });
  return step(s);
}

// 한 주가 끝난 뒤, 아직 오지 않은 주의 일정을 바꾼다
export function replan(state, slot, id) {
  if (state.phase !== "run" || state.view?.type !== "slot" || isDone(state, slot)) return state;
  if (!canPick(state, id) || !canAfford(state, slot, id)) return state;
  const s = structuredClone(state);
  s.plan[slot] = id;
  // 바뀐 일정에 딸린 작은 일은 일어나지 않는다
  const at = s.queue.findIndex((q) => q.t === "slot" && q.i === slot) + 1;
  if (s.queue[at]?.t === "scene" && sceneById(s.queue[at].id).act !== id) s.queue.splice(at, 1);
  return s;
}

function runSlot(s, i) {
  const id = s.plan[i], a = ACTIVITIES[id];
  if (s.fatigue >= 85) {
    s.sickCount++;
    const fx = apply(s, { fatigue: -30, gold: -15, bond: s.stance === "together" ? 3 : -2 });
    s.monthLog.push({ id, grade: "sick" });
    return { type: "slot", i, id, grade: "sick", fx, img: "pm-room-bg" };
  }
  const chance = activityChance(s, id);
  const roll = rand(s) * 100;
  const grade = a.group === "rest" ? "rest" : roll < chance * 0.15 ? "great" : roll < chance ? "good" : "bad";
  const mult = { great: 1.5, good: 1, rest: 1, bad: 0.4 }[grade] * repeatFactor(s.plan, i);
  const fx = { ...Object.fromEntries(Object.entries(a.gain).map(([k, v]) => [k, v * mult])) };
  fx.gold = a.gold > 0 ? Math.round(a.gold * (grade === "bad" ? 0.5 : grade === "great" ? 1.3 : 1)) : a.gold;
  fx.fatigue = a.fatigue > 0 ? a.fatigue + (grade === "bad" ? 3 : 0) : a.fatigue * repeatFactor(s.plan, i);
  if (a.bond) fx.bond = a.bond * repeatFactor(s.plan, i);
  const before = masteryOf(s, id);
  s.counts[id] = (s.counts[id] || 0) + 1;
  const levelUp = a.group !== "rest" && masteryOf(s, id) > before ? masteryOf(s, id) : 0;
  s.monthLog.push({ id, grade });
  return { type: "slot", i, id, grade, fx: apply(s, fx), levelUp, img: a.img };
}

const ALL_SCENES = [...Object.values(STORY), ...Object.values(FINALE), ...POOL, ...MINI];
export const sceneById = (id) => ALL_SCENES.find((x) => x.id === id) || TALKS.find((x) => x.id === id);

// 이번 판에서 본 것은 빼고, 지난 판에서 본 것은 뒤로 미룬다
function pick(s, list) {
  const open = list.filter((x) => !s.seen.includes(x.id));
  const fresh = open.filter((x) => !s.seenBefore.includes(x.id));
  const from = fresh.length ? fresh : open;
  // 조건이 있는 장면(예전 선택이 부른 장면)을 먼저 보여 준다
  const tied = from.filter((x) => x.flag || x.minStat || x.poor || x.tired);
  const bag = tied.length && rand(s) < 0.7 ? tied : from;
  return bag.length ? bag[Math.floor(rand(s) * bag.length)] : null;
}

function pickEvent(s) {
  if (s.month === 11) return FINALE[["truthTold", "truthPromised", "truthLied"].find((f) => s.flags[f])];
  if (STORY[s.month]) return STORY[s.month];
  return pick(s, POOL.filter((e) => e.months.includes(s.month) && (!e.flag || s.flags[e.flag])
    && Object.entries(e.minStat || {}).every(([k, v]) => s.stats[k] >= v)));
}

function pickTalk(s) {
  return pick(s, TALKS.filter((t) => (!t.flag || s.flags[t.flag]) && (t.max === undefined || s.month <= t.max)
    && (t.min === undefined || s.month >= t.min) && (!t.poor || s.gold < 60) && (!t.tired || s.fatigue >= 65)));
}

// 겨루기가 많은 장면은 아이가 가장 잘할 수 있는 것 몇 개만 보여 준다. 원래 번호를 함께 돌려준다
export function visibleChoices(s, scene) {
  const all = scene.choices.map((c, index) => ({ c, index, chance: c.check ? checkChance(s, c.check) : null }));
  if (!scene.maxChecks) return all;
  const keep = new Set(all.filter((x) => x.c.check).sort((a, b) => b.chance - a.chance).slice(0, scene.maxChecks).map((x) => x.index));
  return all.filter((x) => !x.c.check || keep.has(x.index));
}

function sceneView(s, scene, kind) {
  s.seen.push(scene.id);
  return { type: "scene", kind, id: scene.id, picked: null };
}

function step(s) {
  const next = s.queue.shift();
  if (!next) return s;
  if (next.t === "slot") s.view = runSlot(s, next.i);
  else if (next.t === "scene") s.view = sceneView(s, sceneById(next.id), "mini");
  else if (next.t === "event") {
    const e = pickEvent(s);
    if (!e) return step(s);
    s.view = sceneView(s, e, "event");
  } else if (next.t === "talk") {
    const t = pickTalk(s);
    if (!t || s.month === 11) return step(s);
    s.view = sceneView(s, t, "talk");
  } else if (next.t === "summary") s.view = settle(s);
  return s;
}

function settle(s) {
  const st = STANCES[s.stance];
  const lines = [["벌어 온 돈", st.gold], ["생활비", -LIVING_COST]];
  if (s.flags.dog) lines.push(["숯의 먹이", -DOG_COST]);
  s.gold += lines.reduce((t, [, v]) => t + v, 0);
  apply(s, { bond: st.bond });
  // 잠을 자며 조금 회복한다
  apply(s, { fatigue: -8 });
  s.gold = Math.round(s.gold);
  s.forcedWork = s.gold < 0;
  if (s.forcedWork) apply(s, { bond: -2 });
  return {
    type: "summary", lines, gold: s.gold, goldChange: s.gold - s.before.gold,
    stats: Object.keys(STATS).map((k) => [k, Math.round(s.stats[k]) - Math.round(s.before.stats[k])]).filter(([, d]) => d),
    bond: Math.round(s.bond) - Math.round(s.before.bond), fatigue: Math.round(s.fatigue) - Math.round(s.before.fatigue),
    log: s.monthLog, debt: s.forcedWork,
  };
}

export function choose(state, index) {
  if (state.view?.type !== "scene" || state.view.picked !== null) return state;
  const s = structuredClone(state);
  const c = sceneById(s.view.id).choices[index];
  if (!c) return state;
  const fx = apply(s, c.check ? {} : c.fx);
  let out = c, win = null;
  if (c.check) {
    win = rand(s) * 100 < checkChance(s, c.check);
    out = win ? c.win : c.lose;
    fx.push(...apply(s, c.fx), ...apply(s, out.fx));
  }
  if (out.flag) setFlag(s, out.flag);
  const memory = out.memory;
  if (memory) s.memories.push({ month: s.month, text: memory, big: s.view.kind === "event" && Boolean(STORY[s.month] || s.month === 11) });
  s.view = { ...s.view, picked: index, win, fx: merge(fx), reply: out.reply };
  return s;
}

const EXCLUSIVE = [["tobiFriend", "tobiCold"]];
function setFlag(s, flag) {
  for (const group of EXCLUSIVE) if (group.includes(flag)) group.forEach((f) => delete s.flags[f]);
  s.flags[flag] = true;
}

function merge(fx) {
  const m = new Map();
  for (const [k, v] of fx) m.set(k, (m.get(k) || 0) + v);
  return [...m].filter(([, v]) => v);
}

export function next(state) {
  if (state.phase !== "run" || (state.view.type === "scene" && state.view.picked === null)) return state;
  const s = structuredClone(state);
  if (s.view.type !== "summary") return step(s);
  s.history.push({ month: s.month, gold: s.gold });
  s.view = null;
  if (s.month === 11) {
    s.phase = "ending";
    s.ending = judge(s);
    return s;
  }
  s.month++;
  s.phase = "plan";
  s.lastPlan = s.plan;
  s.plan = emptyPlan();
  if (s.forcedWork) s.stance = "work";
  return s;
}

// ---- 한 해의 끝: 가장 잘 맞는 하나를 고른다
export function judge(s) {
  const values = Object.values(s.stats);
  const spread = Math.max(...values) - Math.min(...values);
  let id = topStat(s);
  if (spread < 20) id = "balanced";
  if ((s.counts.healer || 0) >= 9 && s.kind >= 1) id = "healer";
  if (s.sickCount >= 5) id = "frail";
  if (s.bond < 25) id = "closed";
  const lines = [];
  lines.push(s.bond >= 75 ? "둘 사이에는 이제 설명이 필요 없는 침묵이 있다." : s.bond >= 50 ? "아이는 저녁이면 당신 옆자리에 앉는다. 묻지 않아도 하루 이야기를 한다." : s.bond >= 25 ? "아직 서로에게 조심스럽다. 그래도 같은 식탁에 앉는다." : "같은 집에 살지만, 식탁은 넓고 조용하다.");
  if (s.flags.truthTold) lines.push("그날의 진실은 둘 사이에 놓여 있다. 치우지 않고, 가끔 함께 바라본다.");
  if (s.flags.truthPromised) lines.push("새끼손가락을 걸었던 약속을, 두 사람 모두 기억한다.");
  if (s.flags.truthLied) lines.push("우연이라던 말은 끝내 우연으로 남지 못했다.");
  if (s.flags.savedTobi) lines.push("토비는 어디서든 {name}의 이야기를 한다. 할 때마다 눈보라가 조금씩 더 커진다.");
  if (s.flags.tobiHurt) lines.push("{name:은/는} 지금도 토비와 걸을 때 걸음을 늦춘다.");
  if (s.flags.dog) lines.push("숯은 문 앞에서 잔다. 누가 와도 짖지 않지만, 누가 떠나려 하면 짖는다.");
  const nature = `${s.bold >= 2 ? "당돌하고" : s.bold <= -2 ? "차분하고" : "제 속도가 있고"} ${s.kind >= 2 ? "다정한" : s.kind <= -2 ? "야무진" : "생각이 많은"} 아이`;
  const big = s.memories.filter((m) => m.big), small = s.memories.filter((m) => !m.big);
  const memories = [big[0], big.at(-1), small[Math.floor(small.length / 2)] || big[1]].filter(Boolean).sort((a, b) => a.month - b.month);
  return { id, title: ENDINGS[id].title, lines, nature, memories };
}

// ---- 저장 파일 확인. 모르는 판이거나 망가졌으면 null
export function restore(raw) {
  try {
    const s = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!s || s.v !== SAVE_VERSION || !s.stats || !(s.month in MONTHS)) return null;
    if (s.view?.type === "scene" && !sceneById(s.view.id)) return null;
    // 한 달이 세 칸이던 예전 저장도 이어서 할 수 있게 빈 주를 채운다
    if (s.phase === "plan") while (s.plan.length < WEEKS) s.plan.push(null);
    return { ...newGame({ name: "리아", seed: 1 }), ...s };
  } catch { return null; }
}
