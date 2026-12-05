// Football Manager (Squad/Scouting/Wages) × Battle Brothers (Regional Trade & Escort Contracts)
import { TRADE_GOODS } from "./worldGen.js";

const RECRUIT_FIRST = [
  "로한", "바르크", "에리나", "토르발", "셀린", "카스파", "미라", "오르릭",
  "브렌다", "다리오", "이솔데", "가릭", "노아", "프레야", "발터", "시온"
];
const RECRUIT_NICK = [
  "철벽", "붉은매", "은화살", "도끼손", "침묵", "새벽별", "잿빛칼날", "방패부수기",
  "광풍", "성광", "그림자", "강철심장", "사냥개", "유리눈"
];
const RECRUIT_ROLES = [
  { role: "knight", label: "기사", portrait: "./portraits/knight.jpg", baseWage: 9, baseFee: 95, hp: 58, atk: 12, def: 10 },
  { role: "spear",  label: "창병", portrait: "./portraits/spear.jpg",  baseWage: 7, baseFee: 75, hp: 52, atk: 11, def: 8 },
  { role: "axe",    label: "도끼", portrait: "./portraits/axe.jpg",    baseWage: 8, baseFee: 85, hp: 56, atk: 14, def: 7 },
  { role: "bow",    label: "궁수", portrait: "./portraits/bow.jpg",    baseWage: 7, baseFee: 80, hp: 44, atk: 13, def: 5 },
  { role: "cleric", label: "성직", portrait: "./portraits/cleric.jpg", baseWage: 8, baseFee: 90, hp: 48, atk: 9,  def: 7 },
  { role: "mage",   label: "마도", portrait: "./portraits/mage.jpg",   baseWage: 10, baseFee: 110, hp: 42, atk: 15, def: 4 },
];
const FM_TRAITS = [
  "강철멘탈", "급료협상가", "야전전문", "결벽증", "충성심", "약탈선호",
  "호위베테랑", "선봉기질", "냉철함", "교역안목", "부상내성", "대기만성"
];

function detHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export const COUNCIL_ROLES = [
  { key: "chancellor", label: "재상 (외교)", task: "영주 호감도·명성 증진 (+8/월)", bonus: "외교·계약 호감 보너스" },
  { key: "marshal",    label: "원수 (군사)", task: "부대 훈련·사기 회복 (+6%/행군)", bonus: "전투·징집 효율 +15%" },
  { key: "steward",    label: "관리관 (재정)", task: "교역 마진·영지 세수 증대 (+15%)", bonus: "급료 절감 & 세수 증가" },
  { key: "spymaster",  label: "첩보장 (계략)", task: "대륙 첩보망 구축 (첩보 +6/월)", bonus: "비밀 탐색·모략 속도 +25%" },
  { key: "chaplain",   label: "대사제 (신앙)", task: "십자군 기여·스트레스 완화", bonus: "성전 명성 & 사기 보호" },
];

export const CAMP_PURPOSES = [
  { id: "mercenary", label: "⚔ 청부 용병단", desc: "토벌·호위 의뢰 보수 +20%, 군단 참전 계약 수익 증가" },
  { id: "trader",    label: "⚖ 대상단 교역", desc: "지역 교역 시세 이윤 +18%, 화물칸 +6 추가 확보" },
  { id: "explorer",  label: "🗺 유적 탐험대", desc: "던전·산적 소굴·성소 보상 +25%, 도로 매복 회피 유리" },
  { id: "shadow",    label: "🗡 그림자 결사", desc: "첩보력 획득 +30%, 영주 비밀 탐색·암살 모략 효율 상승" },
];

export const FM_MENTALITIES = [
  { id: "defensive", label: "🛡 방패벽 수비", desc: "전열 방어력·피해 감소 중시. 사상자 최소화 & 장기전 특화." },
  { id: "balanced",  label: "⚖ 균형 전술",   desc: "공수 균형과 피로도 관리. 대부분의 야전·호위전에 안정적." },
  { id: "attacking", label: "⚔ 공격적 돌파", desc: "선공 명중·치명타 우선. 적 지휘관 조기 격파 노림." },
  { id: "allout",    label: "🔥 전면 돌격",   desc: "압도적 화력 집중! 빠른 승부, 단 피로·부상 위험 증가." },
];

export const FM_ATTR_GROUPS = [
  {
    id: "tech",
    title: "⚔ 전투 기술 (Technical)",
    attrs: [
      { key: "melee",     label: "근접전",   desc: "검·창·도끼 근접 명중률과 교전 숙련도" },
      { key: "ranged",    label: "사격술",   desc: "활·석궁 원거리 명중률 및 유효 사거리 보정" },
      { key: "shield",    label: "방패술",   desc: "방패 막기 확률 및 근접 회피 보너스" },
      { key: "armor",     label: "갑옷운용", desc: "중갑 착용 시 피로·회피 패널티 경감" },
      { key: "precision", label: "치명타",   desc: "급소 타격 치명타 확률과 추가 피해 배율" },
      { key: "siege",     label: "공성술",   desc: "성채 공성 시 방어선 파괴 속도 가속" },
      { key: "riding",    label: "기마술",   desc: "기병 돌격 위력 및 대륙 행군 효율" },
      { key: "arcana",    label: "비전술",   desc: "마법·성광 치유 위력 및 저주 저항" },
    ],
  },
  {
    id: "mental",
    title: "🧠 정신 · 전술 (Mental)",
    attrs: [
      { key: "bravery",       label: "용기",     desc: "피격·아군 쓰러짐 시 사기 붕괴(도주) 저항" },
      { key: "determination", label: "결단력",   desc: "잠재력(PA) 도달 성장 속도 & 열세 반전력" },
      { key: "tactics",       label: "전술이해", desc: "팀 전술 숙련도 기여 및 매복·반격 대처" },
      { key: "leadership",    label: "리더십",   desc: "주장·참모 임명 시 부대 전체 사기 버프" },
      { key: "teamwork",      label: "팀워크",   desc: "인접 아군 협공 명중 및 시너지 효과" },
      { key: "concentration", label: "집중력",   desc: "전투 후반 실수(대실패) 방지 & 명중 유지" },
      { key: "composure",     label: "침착성",   desc: "적 포위·저주 상황에서도 안정된 판단 유지" },
      { key: "bargaining",    label: "교역협상", desc: "지역 교역 시세 할인·프리미엄 및 계약 보수" },
    ],
  },
  {
    id: "phys",
    title: "💪 신체 · 기량 (Physical)",
    attrs: [
      { key: "stamina",   label: "체력",     desc: "전투 피로도(AP) 유지력 및 장기전 지구력" },
      { key: "strength",  label: "근력",     desc: "근접 물리 피해량 및 상단 화물 적재력" },
      { key: "agility",   label: "민첩성",   desc: "적 공격 회피율 및 험지 기동성" },
      { key: "reflexes",  label: "반사신경", desc: "행동 순서(선공권) 및 즉각 대응 능력" },
      { key: "toughness", label: "강인함",   desc: "최대 체력 및 출혈·독·부상 내성" },
      { key: "recovery",  label: "회복력",   desc: "전투·훈련 후 체력 및 부상 자연 회복 속도" },
      { key: "pace",      label: "행군속도", desc: "대륙 이동·상단 호위 기동 속도" },
      { key: "balance",   label: "균형감",   desc: "넉백·기절·돌격 충격 저항력" },
    ],
  },
];

const ROLE_ATTR_BIAS = {
  knight: { melee: 5, shield: 5, armor: 5, riding: 5, bravery: 4, leadership: 4, strength: 4, toughness: 4 },
  spear:  { melee: 4, shield: 4, tactics: 4, concentration: 4, teamwork: 4, stamina: 4, balance: 4, reflexes: 3 },
  axe:    { melee: 5, precision: 4, siege: 4, bravery: 5, strength: 6, toughness: 5, determination: 4 },
  bow:    { ranged: 6, precision: 5, concentration: 5, composure: 4, agility: 5, reflexes: 5, pace: 4 },
  cleric: { arcana: 4, shield: 3, leadership: 5, teamwork: 5, composure: 5, determination: 4, recovery: 5 },
  mage:   { arcana: 7, precision: 5, tactics: 5, concentration: 5, composure: 4, bargaining: 3 },
};

const ROLE_DEFAULT_WEAPON = {
  knight: "sword",
  spear: "spear",
  axe: "axe",
  bow: "bow",
  cleric: "mace",
  mage: "staff",
};

export function generateFmAttributes(seedStr, role = "knight", stars = 3) {
  const bias = ROLE_ATTR_BIAS[role] || ROLE_ATTR_BIAS.knight;
  const base = 5 + Math.round(stars * 1.9); // 1★ -> ~7, 3★ -> ~11, 5★ -> ~15
  const out = {};
  let idx = 0;
  FM_ATTR_GROUPS.forEach((grp) => {
    grp.attrs.forEach((a) => {
      const h = detHash(`${seedStr}_${a.key}_${idx++}`);
      const jitter = (h % 5) - 2; // -2 .. +2
      const val = base + (bias[a.key] || 0) + jitter;
      out[a.key] = Math.max(1, Math.min(20, val));
    });
  });
  return out;
}

export const FM_TRAININGS = [
  { id: "recovery", label: "🛌 휴식 · 부상 회복", cost: 10, food: 4, desc: "주 1회(7일 쿨) · 전원 체력 +18 · 사기 +8% · 스트레스 -8 (비용 10G · 군량 -4)" },
  { id: "balanced", label: "⚖ 균형 훈련",        cost: 22, food: 6, desc: "주 1회(7일 쿨) · 체력 +8 · 전술 숙련도 +5% · 무작위 능력치 +1 (비용 22G · 군량 -6)" },
  { id: "tactical", label: "🎯 전술 집중",        cost: 28, food: 6, desc: "주 1회(7일 쿨) · 전술 숙련도 +10% · 정신 능력치(전술·집중) +1 (비용 28G · 군량 -6)" },
  { id: "intense",  label: "🔥 지옥 특훈",        cost: 35, food: 8, desc: "주 1회(7일 쿨) · 전투/신체 능력치 +1 · 경험치 +35 (체력 -6 · 사기 -4% · 비용 35G)" },
];

// Ensure every roster member & campaign has Engine-safe fields + FM 24-Attributes + Cooldowns
export function ensureFmFields(camp) {
  if (!camp) return camp;
  if (!camp.cargo) camp.cargo = {};
  if (camp.activeContract === undefined) camp.activeContract = null;
  if (!camp.completedContracts) camp.completedContracts = 0;
  if (camp.stress == null) camp.stress = 18;
  if (!camp.campPurpose) camp.campPurpose = "mercenary";
  if (!camp.council) camp.council = { chancellor: null, marshal: null, steward: null, spymaster: null, chaplain: null };
  if (!camp.tactics) camp.tactics = { mentality: "balanced", familiarity: 68 };
  if (!camp.trainingMode) camp.trainingMode = "balanced";
  if (!camp.cooldowns) camp.cooldowns = {};
  if (!camp.retiredAdvisors) camp.retiredAdvisors = [];
  if (!camp.growthLog) camp.growthLog = [];
  if (!camp.roster) return camp;
  if (!camp.captainId && camp.roster[0]) camp.captainId = camp.roster[0].id;

  camp.roster.forEach((m, idx) => {
    if (!m.equip) m.equip = { head: null, body: null, offhand: null, relic: null };
    if (!m.weapon) m.weapon = ROLE_DEFAULT_WEAPON[m.role] || "sword";
    if (!m.race) m.race = "human";
    if (!m.personality) m.personality = "stoic";
    if (!m.ethos) m.ethos = "order";
    if (!m.perkNodes) m.perkNodes = ["n0"];
    if (!m.perks) m.perks = [];
    if (!m.deck) m.deck = [];
    if (!m.talents) m.talents = { atk: 1, def: 1, hp: 1, acc: 1 };
    if (m.dailyWage == null) m.dailyWage = 6 + (m.level || 1) * 2 + (idx === 0 ? 0 : 2);
    if (m.morale == null) m.morale = 78;
    if (m.contractDays == null) m.contractDays = 60;
    if (m.starter == null) m.starter = idx < 6;
    if (m.stars == null) m.stars = Math.min(5, Math.max(2, Math.round((m.level || 1) + 1.5)));
    if (m.potential == null) m.potential = Math.min(5, Math.max(m.stars, 3 + (idx % 3)));
    if (!m.fmTrait) m.fmTrait = FM_TRAITS[detHash(m.id || m.name || String(idx)) % FM_TRAITS.length];
    if (m.age == null) m.age = 20 + (detHash(m.name || String(idx)) % 17);
    if (!m.fmAttrs) m.fmAttrs = generateFmAttributes(m.id || m.name || String(idx), m.role, m.stars);
    if (m.pa == null) m.pa = Math.min(200, Math.max(computeFmCA(m.fmAttrs) + 12, 85 + m.potential * 22));
    if (!m.focusAttr) m.focusAttr = m.role === "bow" ? "ranged" : m.role === "mage" ? "arcana" : "melee";
  });
  return camp;
}

// Weighted FM Current Ability (CA, 1..200) matching core vs auxiliary attribute weights!
const ATTR_WEIGHTS = {
  melee: 1.8, ranged: 1.8, arcana: 1.8, reflexes: 1.7, determination: 1.6,
  shield: 1.3, armor: 1.3, precision: 1.3, bravery: 1.3, tactics: 1.3, stamina: 1.3, strength: 1.3, agility: 1.3, toughness: 1.3,
  siege: 0.8, riding: 0.8, leadership: 0.9, teamwork: 0.9, concentration: 1.0, composure: 1.0, bargaining: 0.8, recovery: 0.9, pace: 0.9, balance: 0.8,
};

export function computeFmCA(fmAttrs) {
  if (!fmAttrs) return 100;
  let wSum = 0, wTotal = 0;
  Object.entries(ATTR_WEIGHTS).forEach(([k, w]) => {
    wSum += (fmAttrs[k] ?? 10) * w;
    wTotal += 20 * w;
  });
  return Math.max(20, Math.min(200, Math.round((wSum / wTotal) * 200)));
}

// Grow 1 attribute on a mercenary respecting CA < PA ceiling!
export function tryGrowFmAttr(m, attrKey, amount = 1) {
  if (!m || !m.fmAttrs || !attrKey) return false;
  const cur = m.fmAttrs[attrKey] ?? 10;
  if (cur >= 20) return false;
  const ca = computeFmCA(m.fmAttrs);
  const pa = m.pa || 160;
  if (ca >= pa) return false; // Hit FM Potential Ability ceiling!
  m.fmAttrs[attrKey] = Math.min(20, cur + amount);
  return true;
}

// Post-Battle Match Experience Growth (FM Match Exp -> grows focusAttr & role attribute respecting PA!)
export function applyPostBattleFmGrowth(camp, stageName = "야전") {
  if (!camp?.roster) return [];
  ensureFmFields(camp);
  const logs = [];
  const labelMap = {};
  FM_ATTR_GROUPS.forEach((g) => g.attrs.forEach((a) => { labelMap[a.key] = a.label; }));

  camp.roster.forEach((m) => {
    if (!m.starter || !m.fmAttrs || m.hp <= 0) return;
    const det = m.fmAttrs.determination ?? 10;
    const ageFactor = (m.age || 24) <= 26 ? 0.85 : (m.age || 24) <= 32 ? 0.55 : 0.25;
    const chance = Math.min(0.95, ageFactor + (det - 10) * 0.03);
    if (Math.random() <= chance) {
      const targetKey = m.focusAttr || (m.role === "bow" ? "ranged" : m.role === "mage" ? "arcana" : "melee");
      if (tryGrowFmAttr(m, targetKey, 1)) {
        const line = `[${stageName}] ${m.name}: ${labelMap[targetKey] || targetKey} +1 (${m.fmAttrs[targetKey]}/20)`;
        logs.push(line);
        camp.growthLog.unshift(line);
      }
    }
  });
  if (camp.growthLog.length > 30) camp.growthLog.length = 30;
  return logs;
}

// 39세+ Veteran Retirement to Permanent Unpaid Council Advisor/Coach!
export function retireMercToCouncil(camp, mercId) {
  if (!camp?.roster) return null;
  ensureFmFields(camp);
  const idx = camp.roster.findIndex((m) => m.id === mercId);
  if (idx <= 0) return null; // Leader cannot retire via roster button
  const m = camp.roster.splice(idx, 1)[0];
  const advisor = {
    id: `adv_${m.id}`,
    name: `${m.name} (은퇴 교관)`,
    role: m.role,
    age: m.age,
    stars: m.stars,
    fmTrait: m.fmTrait,
    fmAttrs: m.fmAttrs,
    isRetiredAdvisor: true,
  };
  camp.retiredAdvisors.push(advisor);
  // Migrate any existing council assignment to the retired advisor id
  Object.keys(camp.council || {}).forEach((k) => {
    if (camp.council[k] === m.id) camp.council[k] = advisor.id;
  });
  return advisor;
}

// 50-Year Economic & Aging Tick: called whenever world days advance!
export function applyCampaignDailyEconomy(world, camp, daysElapsed = 1) {
  if (!world || !camp || daysElapsed <= 0) return { wagePaid: 0, taxEarned: 0, aged: false };
  ensureFmFields(camp);
  const stewardAssigned = Boolean(camp.council?.steward);
  const dailyWageRaw = getDailyWageTotal(camp);
  const dailyWage = stewardAssigned ? Math.max(0, Math.round(dailyWageRaw * 0.88)) : dailyWageRaw;

  let wagePaid = 0;
  let taxEarned = 0;
  let aged = false;
  const prevDay = world.day - daysElapsed;

  for (let d = prevDay + 1; d <= world.day; d++) {
    // Pay daily wages every 5 days (smooth & transparent)
    if (d % 5 === 0 && dailyWage > 0) {
      const bill = dailyWage * 5;
      if (camp.crowns >= bill) {
        camp.crowns -= bill;
        wagePaid += bill;
      } else {
        wagePaid += camp.crowns;
        camp.crowns = 0;
        camp.stress = Math.min(100, (camp.stress || 18) + 4);
        camp.roster.forEach((m) => { m.morale = Math.max(15, (m.morale || 75) - 6); });
      }
      // Contract days countdown
      camp.roster.forEach((m, i) => {
        if (i > 0 && m.contractDays > 0) m.contractDays = Math.max(0, m.contractDays - 5);
      });
    }
    // Consume provisions every 4 days
    if (d % 4 === 0) {
      if ((camp.provisions || 0) > 0) camp.provisions -= 1;
      else camp.roster.forEach((m) => { m.morale = Math.max(15, (m.morale || 75) - 3); });
    }
    // Monthly tax income from player-held counties + council passive bonuses (every 30 days)
    if (d % 30 === 0) {
      const baseTax = (camp.playerHeldCounties || []).reduce((s, cid) => s + (world.counties[cid]?.monthlyTax || 0), 0);
      const mult = stewardAssigned ? 1.15 : 1.0;
      const netTax = Math.round(baseTax * mult);
      if (netTax > 0) {
        camp.crowns += netTax;
        taxEarned += netTax;
      }
      if (camp.council?.spymaster) camp.intel = (camp.intel || 20) + 6;
      if (camp.council?.chancellor) camp.renown = (camp.renown || 60) + 8;
      if (camp.council?.chaplain) camp.stress = Math.max(0, (camp.stress || 18) - 5);
    }
    // Annual 50-Year Aging & Veteran Curve (every 360 days)
    if (d % 360 === 0) {
      aged = true;
      camp.roster.forEach((m) => {
        m.age = (m.age || 24) + 1;
        if (m.fmAttrs) {
          if (m.age >= 33) {
            // Veterans gain mental wisdom while physical attributes slowly decline (realistic 50-year FM curve!)
            m.fmAttrs.tactics = Math.min(20, (m.fmAttrs.tactics || 10) + 1);
            m.fmAttrs.composure = Math.min(20, (m.fmAttrs.composure || 10) + 1);
            if (m.age >= 35) {
              m.fmAttrs.stamina = Math.max(4, (m.fmAttrs.stamina || 10) - 1);
              m.fmAttrs.pace = Math.max(4, (m.fmAttrs.pace || 10) - 1);
            }
          }
        }
      });
    }
  }
  return { wagePaid, taxEarned, aged };
}

export function getSquadCap(camp) {
  const held = camp?.playerHeldCounties?.length || 0;
  return held > 0 ? 30 : 24;
}

export function getCargoUsed(camp) {
  if (!camp?.cargo) return 0;
  return Object.values(camp.cargo).reduce((s, n) => s + (n || 0), 0);
}

export function getCargoCapacity(camp) {
  const n = camp?.roster?.length || 6;
  const avgStr = camp?.roster?.length
    ? camp.roster.reduce((s, m) => s + (m.fmAttrs?.strength ?? 10), 0) / camp.roster.length
    : 10;
  const purposeBonus = camp?.campPurpose === "trader" ? 6 : 0;
  return Math.max(12, Math.round(12 + n * 3 + (avgStr - 10) * 1.5 + purposeBonus));
}

export function getDailyWageTotal(camp) {
  if (!camp?.roster) return 0;
  // Leader (index 0) doesn't charge daily wage
  return camp.roster.reduce((s, m, i) => s + (i === 0 ? 0 : (m.dailyWage || 6)), 0);
}

// BFS shortest road path across 300-county graph
export function findCountyPath(world, startId, endId, maxDepth = 8) {
  if (!world?.counties?.[startId] || !world?.counties?.[endId]) return [];
  if (startId === endId) return [startId];
  const visited = new Set([startId]);
  const queue = [[startId]];
  while (queue.length) {
    const path = queue.shift();
    if (path.length > maxDepth) continue;
    const last = path[path.length - 1];
    const c = world.counties[last];
    if (!c) continue;
    for (const nb of c.neighbors || []) {
      if (nb === endId) return path.concat(nb);
      if (!visited.has(nb)) {
        visited.add(nb);
        queue.push(path.concat(nb));
      }
    }
  }
  return [];
}

// Battle Brothers-style Dynamic Regional Market Prices (wired to Squad/Steward Bargaining attribute!)
export function getCountyMarket(world, countyId, camp = null) {
  const c = world?.counties?.[countyId];
  if (!c) return [];
  const f = world.factions[c.factionId];
  const monthSeed = `${world.seed}_${c.id}_${world.year}_${world.month}`;
  // Best bargaining attribute in squad (or Steward) improves buy discount & sell premium!
  const bestBargain = camp?.roster?.length
    ? Math.max(...camp.roster.map((m) => m.fmAttrs?.bargaining ?? 10))
    : 10;
  const traderBonus = camp?.campPurpose === "trader" ? 0.06 : 0;
  const bargainEdge = Math.max(-0.04, Math.min(0.14, (bestBargain - 10) * 0.012 + traderBonus));

  return TRADE_GOODS.map((g) => {
    const h = detHash(`${monthSeed}_${g.id}`);
    const noise = ((h % 21) - 10) / 100; // -0.10 .. +0.10
    let mult = 1.0 + noise;
    let tag = "보통";

    // Local specialty is CHEAP to buy!
    if (c.tradeGood === g.id) {
      mult *= 0.68;
      tag = "산지 특가";
    } else if (c.terrain === "mountain" && (g.id === "iron" || g.id === "silver" || g.id === "gems")) {
      mult *= 0.78;
      tag = "광산 공급";
    } else if (c.terrain === "forest" && (g.id === "timber" || g.id === "herbs" || g.id === "furs")) {
      mult *= 0.78;
      tag = "삼림 풍부";
    } else if (c.besiegedByArmyId && (g.id === "grain" || g.id === "iron" || g.id === "herbs")) {
      mult *= 1.55;
      tag = "공성 폭등!";
    } else if (f?.group === "free" && (g.id === "silver" || g.id === "gems" || g.id === "relics" || g.id === "wine")) {
      mult *= 1.35;
      tag = "자유시 고가";
    } else if (f?.group === "demon" && (g.id === "grain" || g.id === "wine" || g.id === "herbs")) {
      mult *= 1.42;
      tag = "물자 부족";
    } else if (mult >= 1.07) {
      mult *= 1.18;
      tag = "수요 높음";
    }

    const buyPrice = Math.max(6, Math.round(g.basePrice * mult * (1 - bargainEdge)));
    const sellPrice = Math.max(5, Math.round(g.basePrice * mult * (0.92 + bargainEdge)));
    const stock = c.tradeGood === g.id ? 8 + (h % 6) : 2 + (h % 5);

    return {
      ...g,
      buyPrice,
      sellPrice,
      stock,
      tag,
      isCheap: mult < 0.85,
      isExpensive: mult > 1.2,
    };
  });
}

// Battle Brothers-style Local Contracts (Escort Caravan / Urgent Delivery / Bounty Hunt)
export function getCountyContracts(world, countyId) {
  const c = world?.counties?.[countyId];
  if (!c) return [];
  const seedKey = `${world.seed}_${c.id}_${world.year}_${world.month}`;

  // Collect candidate destinations 2..4 hops away
  const visited = new Map([[c.id, 0]]);
  const q = [c.id];
  const hop2 = [];
  const hop34 = [];
  while (q.length) {
    const cur = q.shift();
    const d = visited.get(cur);
    if (d >= 4) continue;
    const nbList = world.counties[cur]?.neighbors || [];
    for (const nb of nbList) {
      if (!visited.has(nb)) {
        visited.set(nb, d + 1);
        q.push(nb);
        if (d + 1 === 2) hop2.push(nb);
        if (d + 1 >= 3) hop34.push(nb);
      }
    }
  }

  const contracts = [];
  const h1 = detHash(seedKey + "_escort");
  const escortPool = hop34.length ? hop34 : hop2;
  if (escortPool.length) {
    const destId = escortPool[h1 % escortPool.length];
    const destC = world.counties[destId];
    const path = findCountyPath(world, c.id, destId, 6);
    const hops = Math.max(1, path.length - 1);
    const rewardGold = 95 + hops * 58 + (h1 % 35);
    contracts.push({
      id: `ct_escort_${c.id}_${destId}_${world.month}`,
      type: "escort",
      title: `🐪 상단 호위: ${c.name} → ${destC.name}`,
      employer: `${world.factions[c.factionId]?.name || "상인 길드"} 대상단`,
      fromCountyId: c.id,
      toCountyId: destId,
      path,
      stepIndex: 0,
      hops,
      rewardGold,
      rewardRenown: 18 + hops * 5,
      danger: hops >= 3 ? "높음 (매복 가능)" : "보통",
      desc: `귀중품을 실은 마차 상단을 ${destC.name}까지 안전하게 호위합니다. 이동 경로가 지도에 표시되며, 도중 약탈대 습격이 발생할 수 있습니다.`
    });
  }

  const h2 = detHash(seedKey + "_delivery");
  if (hop2.length) {
    const destId = hop2[h2 % hop2.length];
    const destC = world.counties[destId];
    const path = findCountyPath(world, c.id, destId, 5);
    const hops = Math.max(1, path.length - 1);
    contracts.push({
      id: `ct_deliv_${c.id}_${destId}_${world.month}`,
      type: "delivery",
      title: `📦 긴급 군수품 운송: → ${destC.name}`,
      employer: `${c.name} 수비대장`,
      fromCountyId: c.id,
      toCountyId: destId,
      path,
      stepIndex: 0,
      hops,
      rewardGold: 75 + hops * 36,
      rewardProvisions: 14,
      rewardRenown: 12,
      danger: "낮음",
      desc: `군량과 봉인 서신을 ${destC.name} 성채로 신속 배달합니다. 완료 시 금화와 군량을 함께 받습니다.`
    });
  }

  const h3 = detHash(seedKey + "_bounty");
  contracts.push({
    id: `ct_bounty_${c.id}_${world.month}`,
    type: "bounty",
    title: `⚔ 약탈대 토벌: ${c.name} 외곽`,
    employer: `${c.name} 백작 영주`,
    fromCountyId: c.id,
    toCountyId: c.id,
    path: [c.id],
    stepIndex: 0,
    hops: 0,
    rewardGold: 135 + (h3 % 65),
    rewardRenown: 24,
    danger: "전투 필수",
    desc: `${c.name} 교역로를 위협하는 약탈대를 전술 전투로 격파합니다. 승리 시 즉시 현상금과 명성을 수령합니다.`
  });

  return contracts;
}

// Football Manager-style Local Tavern/Guild Mercenary Scouting Pool
export function getLocalRecruits(world, countyId) {
  const c = world?.counties?.[countyId];
  if (!c) return [];
  const baseKey = `${world.seed}_${c.id}_${world.year}_${world.month}`;
  const out = [];

  for (let i = 0; i < 5; i++) {
    const h = detHash(`${baseKey}_rec_${i}`);
    const roleMeta = RECRUIT_ROLES[(h >> 2) % RECRUIT_ROLES.length];
    const stars = 1 + ((h >> 5) % 5); // 1..5 stars (FM Current Ability)
    const potential = Math.min(5, stars + ((h >> 8) % 2)); // FM Potential Ability
    const age = 18 + ((h >> 10) % 18);
    const name = `${RECRUIT_FIRST[h % RECRUIT_FIRST.length]} '${RECRUIT_NICK[(h >> 4) % RECRUIT_NICK.length]}'`;
    const fmTrait = FM_TRAITS[(h >> 7) % FM_TRAITS.length];
    const level = Math.max(1, stars - 1);
    const signingFee = Math.round(roleMeta.baseFee * (0.65 + stars * 0.34));
    const dailyWage = Math.round(roleMeta.baseWage * (0.7 + stars * 0.28));

    out.push({
      id: `rec_${c.id}_${world.month}_${i}`,
      name,
      role: roleMeta.role,
      roleLabel: roleMeta.label,
      portrait: roleMeta.portrait,
      age,
      stars,
      potential,
      level,
      fmTrait,
      signingFee,
      dailyWage,
      maxHp: roleMeta.hp + stars * 5,
      atk: roleMeta.atk + stars * 2,
      def: roleMeta.def + Math.floor(stars * 1.4),
      acc: 68 + stars * 4,
      eva: 8 + stars * 2,
      fmAttrs: generateFmAttributes(`rec_${c.id}_${world.month}_${i}`, roleMeta.role, stars),
    });
  }
  return out;
}


// Battle Brothers-style Road & Travel Events triggered when marching across the continent!
export function rollRoadEvent(world, countyId, force = false) {
  const c = world?.counties?.[countyId];
  if (!c) return null;
  const h = detHash(`${world.seed}_${c.id}_${world.day}_${world.month}`);
  // ~48% chance of an exciting road encounter on march
  if (!force && (h % 100) > 48) return null;

  const events = [
    {
      id: "ev_bandit_ambush",
      badge: "🏴 도로 매복",
      title: `${c.name} 협곡의 산적 매복!`,
      desc: `행군 도중 무장한 산적 무리가 마차 길을 가로막았습니다. 통행세를 요구하며 무기를 겨누고 있습니다.`,
      choices: [
        { id: "fight", label: "⚔ 전술 전투로 격파 (전리품 · 명성+15)", tone: "primary" },
        { id: "bribe", label: "🪙 통행료 45G 지불 후 안전 통과", tone: "normal" },
        { id: "evade", label: "🏃 우회 기동 (군량 -6, 전투 회피)", tone: "normal" },
      ]
    },
    {
      id: "ev_hidden_crypt",
      badge: "💀 고대 던전 발견",
      title: `${c.name} 외곽의 봉인된 납골당`,
      desc: `정찰병이 무너진 석조 아치 아래로 이어지는 고대 지하 던전 입구를 발견했습니다. 안에서 냉기와 보물의 기운이 느껴집니다.`,
      choices: [
        { id: "dungeon_fight", label: "💀 던전 탐험 전투 (보물 +180G · 명성+25)", tone: "primary" },
        { id: "loot_edge", label: "🔦 입구만 수색 (+45G · 첩보+8)", tone: "normal" },
        { id: "ignore", label: "지나친다", tone: "normal" },
      ]
    },
    {
      id: "ev_merchant_wreck",
      badge: "🐪 조난 상단",
      title: `바퀴가 부러진 대상단의 구조 요청`,
      desc: `귀중품을 실은 상인 마차가 진흙탕에 빠져 약탈의 위협에 처해 있습니다. 상단주가 다급히 도움을 청합니다.`,
      choices: [
        { id: "help", label: "🛡 수리 및 호위 지원 (+75G · 명성+12 · 군량+6)", tone: "primary" },
        { id: "extort", label: "🗡 보호비 강탈 (+140G · 명성-18)", tone: "danger" },
      ]
    },
    {
      id: "ev_wandering_knight",
      badge: "⚔ 떠돌이 용병",
      title: `길가의 베테랑 방랑 검객`,
      desc: `전쟁터를 떠돌던 숙련된 용병이 모닥불 옆에서 당신의 깃발을 알아보고 합류나 대련을 제안합니다.`,
      choices: [
        { id: "spar", label: "⚔ 모의 대련 훈련 (전원 사기 +10% · 명성+10)", tone: "primary" },
        { id: "intel", label: "👁 대륙 첩보 구매 (-25G · 첩보+18)", tone: "normal" },
        { id: "pass", label: "정중히 작별한다", tone: "normal" },
      ]
    }
  ];

  return events[(h >> 3) % events.length];
}
