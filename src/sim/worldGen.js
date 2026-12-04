// 5x Scale Continent Generator: 12000x8000 | 20 Factions | 60 Duchies | 300 Counties | 900 Baronies | 50 Buildings | 12 Trade Goods

export const WORLD_W = 12000;
export const WORLD_H = 8000;

export const TRADE_GOODS = [
  { id: "grain",    name: "겨울밀(군량)", basePrice: 12, foodBonus: 15 },
  { id: "iron",     name: "북부 강철",    basePrice: 22, levyBonus: 12 },
  { id: "timber",   name: "서리 소나무",  basePrice: 14, buildDiscount: 0.08 },
  { id: "salt",     name: "암염",         basePrice: 18, foodBonus: 10 },
  { id: "silver",   name: "은광석",       basePrice: 32, taxBonus: 20 },
  { id: "gems",     name: "흑요석 보석",  basePrice: 40, taxBonus: 28 },
  { id: "herbs",    name: "푸른 약초",    basePrice: 20, healBonus: 10 },
  { id: "horses",   name: "변경 군마",    basePrice: 28, levyBonus: 18 },
  { id: "crystal",  name: "유리탑 수정",  basePrice: 36, intelBonus: 8 },
  { id: "furs",     name: "설원 모피",    basePrice: 16, taxBonus: 12 },
  { id: "wine",     name: "성도 포도주",  basePrice: 19, opinionBonus: 5 },
  { id: "relics",   name: "고대 성유물",  basePrice: 45, pietyBonus: 15 }
];

// 50 Building Definitions (10 categories x 5 tiers)
const BLD_ARCHETYPES = [
  { key: "keep",      name: "성채 요새",   slot: "castle", tax: 4,  levy: 80,  fort: 2, food: 0,  intel: 0, baseCost: 120 },
  { key: "barracks",  name: "상비군 병영", slot: "castle", tax: 0,  levy: 130, fort: 1, food: 0,  intel: 0, baseCost: 110 },
  { key: "stables",   name: "기사단 마구간",slot: "castle", tax: 2, levy: 110, fort: 0, food: 0,  intel: 1, baseCost: 130 },
  { key: "granary",   name: "영지 군량고", slot: "city",   tax: 3,  levy: 10,  fort: 0, food: 22, intel: 0, baseCost: 85 },
  { key: "market",    name: "자유 교역장", slot: "city",   tax: 14, levy: 0,   fort: 0, food: 6,  intel: 3, baseCost: 100 },
  { key: "guildhall", name: "장인 길드홀", slot: "city",   tax: 18, levy: 20,  fort: 0, food: 0,  intel: 2, baseCost: 140 },
  { key: "mine",      name: "심부 광산",   slot: "mine",   tax: 20, levy: 15,  fort: 0, food: 0,  intel: 0, baseCost: 125 },
  { key: "spyweb",    name: "첩보원 은신처",slot: "market", tax: 4, levy: 10,  fort: 0, food: 0,  intel: 9, baseCost: 95 },
  { key: "cathedral", name: "여명 대성당", slot: "temple", tax: 8,  levy: 45,  fort: 1, food: 4,  intel: 2, baseCost: 135 },
  { key: "watchtower",name: "국경 감시탑", slot: "ruin",   tax: 2,  levy: 50,  fort: 2, food: 0,  intel: 5, baseCost: 90 }
];

export const BUILDINGS = {};
BLD_ARCHETYPES.forEach((b) => {
  for (let tier = 1; tier <= 5; tier++) {
    const id = `${b.key}_t${tier}`;
    BUILDINGS[id] = {
      id,
      archetype: b.key,
      tier,
      name: `${b.name} ${["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ"][tier - 1]}`,
      slot: b.slot,
      cost: Math.round(b.baseCost * (1 + (tier - 1) * 0.65)),
      tax: Math.round(b.tax * (1 + (tier - 1) * 0.55)),
      levy: Math.round(b.levy * (1 + (tier - 1) * 0.55)),
      fort: b.fort * tier,
      food: Math.round(b.food * (1 + (tier - 1) * 0.5)),
      intel: Math.round(b.intel * (1 + (tier - 1) * 0.5))
    };
  }
});

const DUCHY_PREFIX = [
  "서리", "늑대", "회색", "철하", "여명", "황혼", "그늘", "수정", "검은", "붉은",
  "백색", "가시", "달빛", "왕관", "옛", "심연", "바람", "바위", "모루", "성광"
];
const DUCHY_SUFFIX = ["공국", "변경령", "고원령", "대숲령", "유역령", "성채령"];
const COUNTY_PREFIX = [
  "하르텐", "아르센", "칸돌", "실바렌", "로웬", "녹셀", "발크라", "그레이", "모르", "카른",
  "드라크", "벨린", "오스텐", "토른", "엘든", "브람", "케른", "솔렌", "바렌", "칼드",
  "미르", "펜", "달", "호른", "스칼", "리벤", "노르", "웨스트", "이스트", "하임"
];
const COUNTY_SUFFIX = ["성", "관문", "요새", "계곡", "평원", "숲", "고개", "나루", "보루", "언덕"];
const BARONY_TYPES = [
  { type: "castle", label: "성채" },
  { type: "city",   label: "자유촌" },
  { type: "temple", label: "수도원" },
  { type: "mine",   label: "광산" },
  { type: "market", label: "교역소" },
  { type: "ruin",   label: "유적" }
];
const TERRAINS = ["plain", "forest", "hill", "mountain", "marsh", "tundra"];

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function generateContinent(rng, bookmark) {
  const factions = {};
  const duchies = {};
  const counties = {};
  const baronies = {};
  const countyList = [];
  const roads = [];
  const roadSet = new Set();

  let dSeq = 0;
  let cSeq = 0;
  let bSeq = 0;

  // 20 Factions → 60 Duchies (3 each) → 300 Counties (5 each) → 900 Baronies (3 each)
  bookmark.factions.forEach((fDef) => {
    const fx = Math.round(600 + fDef.x * (WORLD_W - 1200));
    const fy = Math.round(500 + fDef.y * (WORLD_H - 1000));
    const faction = {
      id: fDef.id,
      name: fDef.name,
      group: fDef.group,
      culture: fDef.culture,
      faith: fDef.faith,
      color: fDef.color,
      rulerTitle: fDef.rulerTitle,
      x: fx,
      y: fy,
      rulerId: null,
      capitalCountyId: null,
      duchyIds: [],
      countyIds: [],
      treasury: 300 + rng.int(0, 250),
      provisions: 120 + rng.int(0, 80),
      intel: 20 + rng.int(0, 25),
      relations: {}, // factionId -> -100..100
      atWarWith: []
    };
    factions[faction.id] = faction;

    for (let di = 0; di < 3; di++) {
      const dId = `d_${++dSeq}`;
      const angle = (di * 2 * Math.PI) / 3 + rng.next() * 0.7;
      const rad = 420 + rng.int(0, 320);
      const dx = Math.max(300, Math.min(WORLD_W - 300, Math.round(fx + Math.cos(angle) * rad)));
      const dy = Math.max(300, Math.min(WORLD_H - 300, Math.round(fy + Math.sin(angle) * rad)));

      const duchy = {
        id: dId,
        name: `${DUCHY_PREFIX[(dSeq * 7 + di) % DUCHY_PREFIX.length]} ${DUCHY_SUFFIX[dSeq % DUCHY_SUFFIX.length]}`,
        factionId: faction.id,
        dukeId: null,
        x: dx,
        y: dy,
        countyIds: []
      };
      duchies[dId] = duchy;
      faction.duchyIds.push(dId);

      for (let ci = 0; ci < 5; ci++) {
        const cId = `c_${++cSeq}`;
        const cAngle = (ci * 2 * Math.PI) / 5 + rng.next() * 0.45;
        const cRad = ci === 0 ? 0 : 180 + rng.int(0, 150);
        const cx = Math.max(160, Math.min(WORLD_W - 160, Math.round(dx + Math.cos(cAngle) * cRad)));
        const cy = Math.max(160, Math.min(WORLD_H - 160, Math.round(dy + Math.sin(cAngle) * cRad)));
        const good = rng.pick(TRADE_GOODS);

        const county = {
          id: cId,
          name: `${COUNTY_PREFIX[(cSeq * 5 + ci) % COUNTY_PREFIX.length]}${COUNTY_SUFFIX[cSeq % COUNTY_SUFFIX.length]}`,
          duchyId: dId,
          factionId: faction.id,
          originalFactionId: faction.id,
          holderId: null,
          x: cx,
          y: cy,
          terrain: fDef.group === "elf" ? "forest" : fDef.group === "dwarf" ? "mountain" : rng.pick(TERRAINS),
          culture: fDef.culture,
          faith: fDef.faith,
          tradeGood: good.id,
          development: 5 + rng.int(0, 14),
          control: 80 + rng.int(0, 20),
          taxRate: 1.0,
          monthlyTax: 10,
          monthlyFood: 8,
          monthlyIntel: 1,
          maxLevies: 240,
          levies: 240,
          besiegedByArmyId: null,
          siegeProgress: 0,
          baronyIds: [],
          neighbors: []
        };

        // 3 Baronies per County = 900 Baronies total
        for (let bi = 0; bi < 3; bi++) {
          const bId = `b_${++bSeq}`;
          const bMeta = bi === 0 ? BARONY_TYPES[0] : bi === 1 ? BARONY_TYPES[1] : BARONY_TYPES[2 + ((bSeq + ci) % 4)];
          const bAngle = (bi * 2 * Math.PI) / 3 + 0.3;
          const bx = Math.max(80, Math.min(WORLD_W - 80, Math.round(cx + Math.cos(bAngle) * 58)));
          const by = Math.max(80, Math.min(WORLD_H - 80, Math.round(cy + Math.sin(bAngle) * 58)));
          const initBld = bMeta.type === "castle" ? ["keep_t1", "barracks_t1"]
            : bMeta.type === "city" ? ["granary_t1", "market_t1"]
            : bMeta.type === "mine" ? ["mine_t1"]
            : bMeta.type === "temple" ? ["cathedral_t1"]
            : bMeta.type === "market" ? ["spyweb_t1"]
            : ["watchtower_t1"];

          baronies[bId] = {
            id: bId,
            countyId: cId,
            name: `${county.name} ${bMeta.label}`,
            type: bMeta.type,
            x: bx,
            y: by,
            slots: 6,
            buildings: initBld
          };
          county.baronyIds.push(bId);
        }

        counties[cId] = county;
        countyList.push(county);
        duchy.countyIds.push(cId);
        faction.countyIds.push(cId);
        if (!faction.capitalCountyId) faction.capitalCountyId = cId;
      }
    }
  });

  // Connect each County to its 3 nearest neighbors (guarantees dense continental road graph)
  for (let i = 0; i < countyList.length; i++) {
    const a = countyList[i];
    const nearest = [];
    for (let j = 0; j < countyList.length; j++) {
      if (i === j) continue;
      const d = dist2(a, countyList[j]);
      if (nearest.length < 4) {
        nearest.push({ id: countyList[j].id, d });
        nearest.sort((u, v) => u.d - v.d);
      } else if (d < nearest[3].d) {
        nearest[3] = { id: countyList[j].id, d };
        nearest.sort((u, v) => u.d - v.d);
      }
    }
    nearest.forEach((n) => {
      const k = a.id < n.id ? `${a.id}|${n.id}` : `${n.id}|${a.id}`;
      if (!roadSet.has(k)) {
        roadSet.add(k);
        roads.push([a.id, n.id]);
        a.neighbors.push(n.id);
        counties[n.id].neighbors.push(a.id);
      }
    });
  }

  // Initialize pairwise faction relations (group affinity + demon hostility)
  const fIds = Object.keys(factions);
  fIds.forEach((aId) => {
    const fa = factions[aId];
    fIds.forEach((bId) => {
      if (aId === bId) return;
      const fb = factions[bId];
      let rel = 0;
      if (fa.group === "demon" && fb.group === "demon") rel = 55 + rng.int(-10, 15);
      else if (fa.group === "demon" || fb.group === "demon") rel = -85 + rng.int(-15, 10);
      else if (fa.group === fb.group) rel = 20 + rng.int(-25, 25);
      else rel = rng.int(-30, 25);
      fa.relations[bId] = Math.max(-100, Math.min(100, rel));
    });
  });

  return {
    width: WORLD_W,
    height: WORLD_H,
    factions,
    duchies,
    counties,
    baronies,
    roads
  };
}
