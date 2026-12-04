// 5x Scale Azgaar-Style Voronoi Continent Generator (d3-delaunay, ISC License)
// 12000x8000 | 20 Factions | 60 Duchies | 300 Interlocking Voronoi Counties | 900 Baronies | Real Coastlines
import { Delaunay } from "d3-delaunay";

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

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function polyCentroid(poly) {
  if (!poly || !poly.length) return [WORLD_W / 2, WORLD_H / 2];
  let sx = 0, sy = 0;
  for (let i = 0; i < poly.length; i++) {
    sx += poly[i][0];
    sy += poly[i][1];
  }
  return [sx / poly.length, sy / poly.length];
}

// Find shared edge segment between two adjacent Voronoi polygons
function findSharedEdge(polyA, polyB) {
  if (!polyA || !polyB) return null;
  const matches = [];
  for (let i = 0; i < polyA.length; i++) {
    const [ax, ay] = polyA[i];
    for (let j = 0; j < polyB.length; j++) {
      const [bx, by] = polyB[j];
      if (Math.abs(ax - bx) < 1.5 && Math.abs(ay - by) < 1.5) {
        if (!matches.some((m) => Math.abs(m[0] - ax) < 1.5 && Math.abs(m[1] - ay) < 1.5)) {
          matches.push([Math.round(ax), Math.round(ay)]);
        }
      }
    }
  }
  return matches.length >= 2 ? [matches[0][0], matches[0][1], matches[1][0], matches[1][1]] : null;
}

// Multi-frequency organic continental heightmap (sculpts bays, peninsulas, mountain ridges, and ocean perimeter)
function continentElevation(x, y, phaseA, phaseB) {
  const nx = (x / WORLD_W) * 2 - 1; // -1..1
  const ny = (y / WORLD_H) * 2 - 1; // -1..1
  // Elliptical landmass falloff
  const edgeDist = Math.sqrt(nx * nx * 1.08 + ny * ny * 1.18);
  const wave1 = Math.sin(nx * 3.1 + phaseA) * Math.cos(ny * 2.6 + phaseB) * 0.24;
  const wave2 = Math.sin((nx * 5.8 - ny * 4.2) + phaseB * 1.7) * 0.13;
  const wave3 = Math.cos((nx * 9.4 + ny * 8.1) + phaseA * 2.3) * 0.06;
  // Carve a dramatic southern gulf & northern fjord
  const southGulf = Math.exp(-((nx - 0.06) ** 2 / 0.08 + (ny - 0.78) ** 2 / 0.12)) * 0.42;
  const northFjord = Math.exp(-((nx + 0.22) ** 2 / 0.07 + (ny + 0.82) ** 2 / 0.1)) * 0.34;
  return 1.0 - edgeDist + wave1 + wave2 + wave3 - southGulf - northFjord;
}

export function generateContinent(rng, bookmark) {
  // 1) Generate 460 jittered seed points across 12000x8000 (23 x 20)
  const cols = 23;
  const rows = 20;
  const cellW = WORLD_W / cols;
  const cellH = WORLD_H / rows;
  let pts = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = Math.max(40, Math.min(WORLD_W - 40, (c + 0.18 + rng.next() * 0.64) * cellW));
      const py = Math.max(40, Math.min(WORLD_H - 40, (r + 0.18 + rng.next() * 0.64) * cellH));
      pts.push([px, py]);
    }
  }

  // 2) Two passes of Lloyd relaxation for organic, CK3-style balanced polygons
  let delaunay, voronoi;
  for (let pass = 0; pass < 2; pass++) {
    delaunay = Delaunay.from(pts);
    voronoi = delaunay.voronoi([0, 0, WORLD_W, WORLD_H]);
    pts = pts.map((p, i) => {
      const poly = voronoi.cellPolygon(i);
      if (!poly) return p;
      const [cx, cy] = polyCentroid(poly.slice(0, -1));
      return [Math.max(40, Math.min(WORLD_W - 40, cx)), Math.max(40, Math.min(WORLD_H - 40, cy))];
    });
  }
  delaunay = Delaunay.from(pts);
  voronoi = delaunay.voronoi([0, 0, WORLD_W, WORLD_H]);

  // 3) Evaluate continental elevation & select top 300 cells as Land Counties (remaining ~160 = Ocean!)
  const phaseA = rng.next() * Math.PI * 2;
  const phaseB = rng.next() * Math.PI * 2;
  const cells = pts.map((p, i) => {
    const rawPoly = voronoi.cellPolygon(i);
    const poly = rawPoly ? rawPoly.slice(0, -1).map(([px, py]) => [Math.round(px), Math.round(py)]) : [[p[0], p[1]]];
    const [cx, cy] = polyCentroid(poly);
    const elev = continentElevation(cx, cy, phaseA, phaseB);
    return { idx: i, x: Math.round(cx), y: Math.round(cy), poly, elev, isLand: false, countyId: null };
  });

  const sortedByElev = cells.slice().sort((a, b) => b.elev - a.elev);
  const landCells = sortedByElev.slice(0, 300);
  landCells.forEach((c) => { c.isLand = true; });
  const oceanPolygons = sortedByElev.slice(300).map((c) => c.poly);

  // 4) Partition the 300 Land Cells into 20 Factions (15 Counties each) → 60 Duchies (5 Counties each)
  const factions = {};
  const duchies = {};
  const counties = {};
  const baronies = {};
  const factionDefs = bookmark.factions;

  const factionAnchors = factionDefs.map((fDef) => ({
    fDef,
    fx: Math.round(1100 + fDef.x * (WORLD_W - 2200)),
    fy: Math.round(800 + fDef.y * (WORLD_H - 1600)),
    assigned: []
  }));

  // Balanced geographic greedy assignment: round-robin pick nearest unassigned land cell (keeps contiguous realms!)
  const unassigned = new Set(landCells.map((c) => c.idx));
  for (let round = 0; round < 15; round++) {
    for (let fi = 0; fi < factionAnchors.length; fi++) {
      const fa = factionAnchors[fi];
      // Anchor pulls toward its centroid once it has cells so realms stay organically contiguous
      let ax = fa.fx, ay = fa.fy;
      if (fa.assigned.length > 0) {
        let sx = 0, sy = 0;
        fa.assigned.forEach((cell) => { sx += cell.x; sy += cell.y; });
        ax = sx / fa.assigned.length;
        ay = sy / fa.assigned.length;
      }
      let bestIdx = -1;
      let bestScore = Infinity;
      unassigned.forEach((ci) => {
        const cell = cells[ci];
        let d = dist2(ax, ay, cell.x, cell.y);
        // Strong contiguity bonus if directly adjacent to an already-assigned cell of this faction
        if (fa.assigned.length > 0) {
          for (const nb of delaunay.neighbors(ci)) {
            if (fa.assigned.some((ac) => ac.idx === nb)) {
              d *= 0.28;
              break;
            }
          }
        }
        if (d < bestScore) {
          bestScore = d;
          bestIdx = ci;
        }
      });
      if (bestIdx >= 0) {
        unassigned.delete(bestIdx);
        fa.assigned.push(cells[bestIdx]);
      }
    }
  }

  let dSeq = 0;
  let cSeq = 0;
  let bSeq = 0;

  factionAnchors.forEach(({ fDef, assigned }) => {
    let fxSum = 0, fySum = 0;
    assigned.forEach((cell) => { fxSum += cell.x; fySum += cell.y; });
    const fx = Math.round(fxSum / Math.max(1, assigned.length));
    const fy = Math.round(fySum / Math.max(1, assigned.length));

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
      relations: {},
      atWarWith: []
    };
    factions[faction.id] = faction;

    // Sort faction's 15 cells by polar angle around centroid so each 5-cell slice forms a compact Duchy!
    const sortedRealmCells = assigned.slice().sort((a, b) =>
      Math.atan2(a.y - fy, a.x - fx) - Math.atan2(b.y - fy, b.x - fx)
    );

    for (let di = 0; di < 3; di++) {
      const dId = `d_${++dSeq}`;
      const slice = sortedRealmCells.slice(di * 5, di * 5 + 5);
      let dxSum = 0, dySum = 0;
      slice.forEach((cell) => { dxSum += cell.x; dySum += cell.y; });
      const dx = Math.round(dxSum / Math.max(1, slice.length));
      const dy = Math.round(dySum / Math.max(1, slice.length));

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

      slice.forEach((cell, ci) => {
        const cId = `c_${++cSeq}`;
        cell.countyId = cId;
        const good = rng.pick(TRADE_GOODS);
        const terrain = cell.elev > 0.78 ? "mountain"
          : cell.elev > 0.62 ? "hill"
          : fDef.group === "elf" ? "forest"
          : cell.y < 1900 ? "tundra"
          : rng.next() < 0.35 ? "forest" : "plain";

        const county = {
          id: cId,
          cellIdx: cell.idx,
          name: `${COUNTY_PREFIX[(cSeq * 5 + ci) % COUNTY_PREFIX.length]}${COUNTY_SUFFIX[cSeq % COUNTY_SUFFIX.length]}`,
          duchyId: dId,
          factionId: faction.id,
          originalFactionId: faction.id,
          holderId: null,
          x: cell.x,
          y: cell.y,
          polygon: cell.poly,
          elevation: +cell.elev.toFixed(3),
          isCoastal: false,
          terrain,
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

        // 3 Baronies placed cleanly inside the county's Voronoi cell
        for (let bi = 0; bi < 3; bi++) {
          const bId = `b_${++bSeq}`;
          const bMeta = bi === 0 ? BARONY_TYPES[0] : bi === 1 ? BARONY_TYPES[1] : BARONY_TYPES[2 + ((bSeq + ci) % 4)];
          const vtx = cell.poly[(bi * 2) % cell.poly.length] || [cell.x, cell.y];
          const bx = Math.round(cell.x + (vtx[0] - cell.x) * 0.44);
          const by = Math.round(cell.y + (vtx[1] - cell.y) * 0.44);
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
        duchy.countyIds.push(cId);
        faction.countyIds.push(cId);
      });
    }

    // Capital is the county closest to the faction centroid
    let capId = faction.countyIds[0];
    let bestCapD = Infinity;
    faction.countyIds.forEach((cid) => {
      const c = counties[cid];
      const d = dist2(fx, fy, c.x, c.y);
      if (d < bestCapD) { bestCapD = d; capId = cid; }
    });
    faction.capitalCountyId = capId;
  });

  // 5) Extract True Voronoi Topological Adjacency, Shared Borders, and Coastlines!
  const roads = [];
  const roadSet = new Set();
  const sharedEdges = []; // [countyAId, countyBId, x1, y1, x2, y2]
  const coastEdges = [];  // [x1, y1, x2, y2]
  const coastSet = new Set();

  landCells.forEach((cell) => {
    const cA = counties[cell.countyId];
    for (const nbIdx of delaunay.neighbors(cell.idx)) {
      const nbCell = cells[nbIdx];
      if (!nbCell) continue;
      if (!nbCell.isLand) {
        cA.isCoastal = true;
        const edge = findSharedEdge(cell.poly, nbCell.poly);
        if (edge) {
          const ek = edge.join(",");
          if (!coastSet.has(ek)) {
            coastSet.add(ek);
            coastEdges.push(edge);
          }
        }
        continue;
      }
      const cB = counties[nbCell.countyId];
      if (!cB || cA.id === cB.id) continue;
      const k = cA.id < cB.id ? `${cA.id}|${cB.id}` : `${cB.id}|${cA.id}`;
      if (!roadSet.has(k)) {
        roadSet.add(k);
        roads.push([cA.id, cB.id]);
        cA.neighbors.push(cB.id);
        cB.neighbors.push(cA.id);
        const edge = findSharedEdge(cell.poly, nbCell.poly);
        if (edge) sharedEdges.push([cA.id, cB.id, edge[0], edge[1], edge[2], edge[3]]);
      }
    }
  });

  // Ensure zero isolated island counties (connect strait sea-lane if needed)
  const countyArr = Object.values(counties);
  countyArr.forEach((c) => {
    if (c.neighbors.length > 0) return;
    let best = null, bestD = Infinity;
    countyArr.forEach((o) => {
      if (o.id === c.id) return;
      const d = dist2(c.x, c.y, o.x, o.y);
      if (d < bestD) { bestD = d; best = o; }
    });
    if (best) {
      c.neighbors.push(best.id);
      best.neighbors.push(c.id);
      roads.push([c.id, best.id]);
    }
  });

  // 6) Pairwise faction relations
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
    roads,
    oceanPolygons,
    sharedEdges,
    coastEdges
  };
}
