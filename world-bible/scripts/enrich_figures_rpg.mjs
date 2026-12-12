#!/usr/bin/env node
/**
 * Enriches all 500 historical figures & dynasties in world-bible/encyclopedia/dynasties_figures.json
 * with full lore-consistent RPG character sheets:
 *   - race, archetype/class, rank (신화급 / 전설급 / 영웅급 / 명장급)
 *   - 6 core attributes (might, tactics, diplomacy, intrigue, arcana, command: 1..100) + powerRating
 *   - 3-slot signature equipment (weapon, armor, relic) cross-linked with legendary_relics.json
 *   - 3 innate star talents (★ ~ ★★★)
 *   - 2~3 CK3/Darkest-Dungeon style traits + 1 flaw
 * Syncs updated JSON to both world-bible/encyclopedia/ and public/world-bible/.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ENC_DIR = path.join(ROOT, "encyclopedia");
const PUB_DIR = path.resolve(ROOT, "..", "public", "world-bible");

const figures = JSON.parse(fs.readFileSync(path.join(ENC_DIR, "dynasties_figures.json"), "utf8"));
const relics = JSON.parse(fs.readFileSync(path.join(ENC_DIR, "legendary_relics.json"), "utf8"));

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed) {
  let x = (seed >>> 0) || 123456789;
  return () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17; x >>>= 0;
    x ^= x << 5; x >>>= 0;
    return (x >>> 0) / 4294967296;
  };
}

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

function inferRace(f) {
  const txt = `${f.name} ${f.primaryRegion}`;
  if (/거인|태고신|정령/.test(txt)) return "태고 거인·정령";
  if (/나흐마|역병|세균술사|포자/.test(txt)) return "나흐마 역병족";
  if (/아자르|마족|뿔족|잿빛 화염|심연의 왕좌|흑요석/.test(txt) || f.primaryRegion.includes("동부 심연")) return "신마족";
  if (/실바렌|엘프|달가지|가시장막|숲지킴이|성림/.test(txt) || f.primaryRegion.includes("실바렌")) return "엘프";
  if (/칸돌|드워프|심부 모루|서리곡괭이|철장부|대장장이|석공|제련/.test(txt) || f.primaryRegion.includes("칸돌") || f.primaryRegion.includes("심부 모루")) return "드워프";
  return "인간";
}

function inferArchetype(f, race, rng) {
  const txt = `${f.name} ${f.primaryCategory}`;
  if (f.kind === "세력·가문") {
    if (race === "드워프") return "드워프 대클랜 · 길드";
    if (race === "엘프") return "성림 의회 · 맹약단";
    if (race === "신마족") return "심연 대군단";
    if (race === "나흐마 역병족") return "역병 군단";
    if (/교황|성도|수도회|심문/.test(txt)) return "신성 교단 · 기사단";
    if (/자유시|상인|길드|은행/.test(txt)) return "상업 연맹 · 길드";
    return "봉건 대가문 · 왕조";
  }
  if (/교황|대성녀|추기경|심문관|성기사|수도원장|사제/.test(txt)) return "성기사 · 대심문관";
  if (/마도사|학회|천문|연금|세균술사|마법/.test(txt)) return "대마도사 · 성좌술사";
  if (/대장장이|제련|석공|기술자|장인/.test(txt)) return "룬 대장장이 · 공학자";
  if (/탈영병|도적|산적|용병|밀수|해적/.test(txt)) return "자유 용병단장 · 약탈왕";
  if (/궁수|정찰|수색|유격/.test(txt)) return "정찰 명사수 · 유격대장";
  if (/상인|길드장|은행|재상/.test(txt)) return "대상단주 · 궁정 모사";
  if (/암살|첩보|밀정/.test(txt)) return "그림자 암살자 · 첩보장";
  if (/왕|황제|공작|백작|변경백|군주|족장/.test(txt)) return "전선 영주 · 철혈 지휘관";
  return pick(["선봉 기사", "전선 영주 · 철혈 지휘관", "자유 용병단장 · 약탈왕", "성기사 · 대심문관", "대마도사 · 성좌술사"], rng);
}

const WEAPONS_BY_RACE = {
  인간: ["서리 강철 장검", "왕실 롱소드", "여명 전쟁망치", "철하 미늘창", "강철 석궁", "은도금 기병창", "용병단 대검"],
  엘프: ["별빛 주목 장궁", "월광 쌍단검", "세계수 가지 지팡이", "은빛 잎날 세검", "가시장막 사냥궁"],
  드워프: ["검은 강철 양손도끼", "심부 모루 룬 워해머", "서리곡괭이 전투곡괭이", "용광로 화염 총통", "미스릴 방패창"],
  신마족: ["흑요석 대도", "용암 균열 철퇴", "뿔족 사슬 대형도끼", "재의 지옥창", "심연 불꽃 채찍"],
  "나흐마 역병족": ["부패의 대낫", "독포자 향로 철퇴", "역병 뼈창", "오염된 수도사 지팡이"],
  "태고 거인·정령": ["화강암 산맥 곤봉", "태고 청동 대창", "지각 분쇄 거대 망치"],
};

const ARMORS_BY_RACE = {
  인간: ["북부 모피 판금갑옷", "발크라 기사 중갑", "성도 백은 성기사갑", "오스테리아 경갑 사슬", "로웬 암시장 가죽코트"],
  엘프: ["은빛 나뭇잎 사슬갑", "안개빛 유격 망토", "별빛 수호자 경갑", "세계수 수피 흉갑"],
  드워프: ["칸돌 룬 중판금갑", "심부 모루 내화 강철갑", "화강암 석공 흉갑", "미스릴 고리 사슬갑"],
  신마족: ["흑요석 가시 중갑", "뿔족 강철 쇄사슬갑", "잿빛 화염 뼈갑옷"],
  "나흐마 역병족": ["역병 수도사 누더기 로브", "포자 경화 골갑", "녹슨 늪지 철갑"],
  "태고 거인·정령": ["태고 화강암 외피", "청동 룬 거신갑"],
};

const TALENT_POOLS = {
  전투: ["검술 천재", "방패벽 지배", "돌격 돌파", "장궁 명사수", "치명타 감각", "갑옷 분쇄", "근접 백병전"],
  전략: ["공성전 대가", "산악 기동전", "야간 기습전", "보급선 장악", "강행군 통솔", "방어선 구축"],
  정치: ["궁정 암투", "외교 수사학", "첩보망 구축", "상권 독점", "세금 징수술", "용병 계약 협상"],
  마법: ["성좌 마도 적성", "여명 신성력", "룬 각인 장인", "심연 화염 저항", "연금술 제조", "자연 치유 감응"],
};

const POSITIVE_TRAITS = [
  "철벽의 의지", "냉혈한 지휘관", "민중의 수호자", "검은 강철의 축복", "선봉 돌격광",
  "불굴의 노장", "치밀한 모략가", "황금의 눈", "전장의 생존자", "여명의 신실함",
  "별빛의 가호", "광산의 지혜", "용병들의 우상", "피의 맹세자", "공성 파괴자",
];

const FLAWS = [
  "만성 편집증", "오만한 귀족주의", "심연의 속삭임", "지독한 인색함", "전쟁 트라우마",
  "복수심에 눈멂", "불같은 다혈질", "과도한 광신", "고립주의적 불신", "만성 고질 부상",
];

function clampStat(v) {
  return Math.max(25, Math.min(99, Math.round(v)));
}

const enriched = figures.map((f, idx) => {
  const rng = makeRng(hashStr(`${f.id}_${f.name}_${f.firstYear}`));
  const race = inferRace(f);
  const archetype = inferArchetype(f, race, rng);

  // Crisp percentile rank distribution: Top 30 신화급, 31-120 전설급, 121-300 영웅급, 301-500 명장급
  const rank =
    idx < 30
      ? "신화급"
      : idx < 120
      ? "전설급"
      : idx < 300
      ? "영웅급"
      : "명장급";

  const baseFloor = rank === "신화급" ? 72 : rank === "전설급" ? 62 : rank === "영웅급" ? 54 : 46;
  const stats = {
    might: baseFloor + Math.floor(rng() * 24),
    tactics: baseFloor + Math.floor(rng() * 24),
    diplomacy: baseFloor - 4 + Math.floor(rng() * 26),
    intrigue: baseFloor - 4 + Math.floor(rng() * 26),
    arcana: baseFloor - 8 + Math.floor(rng() * 26),
    command: baseFloor + Math.floor(rng() * 24),
  };

  // Race & archetype stat tuning
  if (race === "드워프") { stats.might += 9; stats.tactics += 6; stats.diplomacy -= 4; }
  else if (race === "엘프") { stats.arcana += 12; stats.tactics += 7; stats.might -= 3; }
  else if (race === "신마족") { stats.might += 14; stats.arcana += 8; stats.diplomacy -= 12; }
  else if (race === "나흐마 역병족") { stats.arcana += 10; stats.intrigue += 8; stats.diplomacy -= 15; }
  else if (race === "태고 거인·정령") { stats.might += 18; stats.arcana += 14; stats.intrigue -= 10; }

  if (/마도사|성좌|심문|성기사/.test(archetype)) { stats.arcana += 13; stats.diplomacy += 5; }
  if (/영주|지휘관|대가문|군단/.test(archetype)) { stats.command += 11; stats.tactics += 8; }
  if (/상단|모사|암살|연맹/.test(archetype)) { stats.intrigue += 13; stats.diplomacy += 10; }
  if (/용병|명사수|대장장이/.test(archetype)) { stats.might += 8; stats.tactics += 6; }

  for (const k of Object.keys(stats)) stats[k] = clampStat(stats[k]);
  const powerRating = Math.round(
    stats.might * 0.22 + stats.tactics * 0.2 + stats.command * 0.2 +
    stats.arcana * 0.14 + stats.intrigue * 0.12 + stats.diplomacy * 0.12
  );

  // Pick signature 3-slot equipment (cross-linking a real relic from legendary_relics.json by era/region!)
  const eraRelics = relics.filter((r) => r.eraId === f.primaryEraId || r.regionName === f.primaryRegion);
  const linkedRelic = eraRelics.length ? pick(eraRelics, rng) : pick(relics, rng);
  const prefix = rank === "신화급" ? "신화의 " : rank === "전설급" ? "전설의 " : rank === "영웅급" ? "명품 " : "단련된 ";
  const equipment = {
    weapon: `${prefix}${pick(WEAPONS_BY_RACE[race] || WEAPONS_BY_RACE.인간, rng)}`,
    armor: `${prefix}${pick(ARMORS_BY_RACE[race] || ARMORS_BY_RACE.인간, rng)}`,
    relic: linkedRelic ? `${linkedRelic.name} (${linkedRelic.rarity})` : "고대 가문의 인장 반지",
    relicId: linkedRelic?.id || null,
  };

  // Pick 3 star talents
  const tKeys = Object.keys(TALENT_POOLS);
  const usedT = new Set();
  const talents = [];
  for (let i = 0; i < 3; i++) {
    const pool = TALENT_POOLS[tKeys[(i + Math.floor(rng() * 4)) % tKeys.length]];
    let tName = pick(pool, rng);
    while (usedT.has(tName)) tName = pick(pool, rng);
    usedT.add(tName);
    const stars = rank === "신화급" ? (i === 0 ? 3 : 2 + Math.floor(rng() * 2)) :
                  rank === "전설급" ? (i === 0 ? 3 : 1 + Math.floor(rng() * 2)) :
                  1 + Math.floor(rng() * 3);
    talents.push({ name: tName, stars: Math.min(3, stars) });
  }

  // Pick 2~3 positive traits + 1 flaw
  const usedTr = new Set();
  const traits = [];
  const tCount = rank === "신화급" || rank === "전설급" ? 3 : 2;
  for (let i = 0; i < tCount; i++) {
    let tr = pick(POSITIVE_TRAITS, rng);
    while (usedTr.has(tr)) tr = pick(POSITIVE_TRAITS, rng);
    usedTr.add(tr);
    traits.push(tr);
  }
  const flaw = pick(FLAWS, rng);

  return {
    ...f,
    race,
    archetype,
    rank,
    powerRating,
    stats,
    equipment,
    talents,
    traits,
    flaw,
  };
});

const jsonStr = JSON.stringify(enriched, null, 2);
fs.writeFileSync(path.join(ENC_DIR, "dynasties_figures.json"), jsonStr, "utf8");
fs.writeFileSync(path.join(PUB_DIR, "dynasties_figures.json"), jsonStr, "utf8");

// Quick summary check
const byRank = {};
const byRace = {};
for (const e of enriched) {
  byRank[e.rank] = (byRank[e.rank] || 0) + 1;
  byRace[e.race] = (byRace[e.race] || 0) + 1;
}
console.log(`[Enrich] Enriched ${enriched.length} figures with RPG stats, gear, talents & traits!`);
console.log("By Rank:", byRank);
console.log("By Race:", byRace);
console.log("Sample #1:", JSON.stringify(enriched[0], null, 2));
