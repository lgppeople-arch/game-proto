// 5x Scale Relief-Aligned Variable-Density Voronoi Continent Generator (d3-delaunay, ISC License)
// 12000x8000 | 20 Variable-Size Factions | 60 Duchies | 300 Variable-Size Counties | 900 Baronies
import { Delaunay } from "d3-delaunay";
import { MASK_W, MASK_H, RELIEF_MASK, TERRAIN_BY_CODE, sampleReliefCode } from "./reliefMask.js";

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

// Deterministic signed hash in [-1, 1] for order-independent fractal edge subdivision
function hashPair(ax, ay, bx, by, salt) {
  let h = (ax * 374761393 + ay * 668265263 + bx * 2147483647 + by * 1274126177 + salt * 1664525) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return ((h & 0xffff) / 32767.5) - 1;
}

// Subdivide a straight Voronoi edge into organic fractal segments (order-independent so adjacent polygons interlock!)
function subdivideEdge(x1, y1, x2, y2, depth = 2, amp = 0.14) {
  const reversed = x1 > x2 || (x1 === x2 && y1 > y2);
  const ax = reversed ? x2 : x1, ay = reversed ? y2 : y1;
  const bx = reversed ? x1 : x2, by = reversed ? y1 : y2;

  function rec(p1x, p1y, p2x, p2y, d) {
    if (d <= 0) return [[Math.round(p1x), Math.round(p1y)], [Math.round(p2x), Math.round(p2y)]];
    const dx = p2x - p1x;
    const dy = p2y - p1y;
    const len = Math.hypot(dx, dy);
    if (len < 16) return [[Math.round(p1x), Math.round(p1y)], [Math.round(p2x), Math.round(p2y)]];
    const nx = -dy / len;
    const ny = dx / len;
    const offset = hashPair(Math.round(p1x), Math.round(p1y), Math.round(p2x), Math.round(p2y), d) * len * amp;
    const mx = (p1x + p2x) * 0.5 + nx * offset;
    const my = (p1y + p2y) * 0.5 + ny * offset;
    const left = rec(p1x, p1y, mx, my, d - 1);
    const right = rec(mx, my, p2x, p2y, d - 1);
    return left.slice(0, -1).concat(right);
  }

  const pts = rec(ax, ay, bx, by, depth);
  return reversed ? pts.reverse() : pts;
}

function organicizePoly(poly, depth = 2, amp = 0.14) {
  if (!poly || poly.length < 3) return poly;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const seg = subdivideEdge(a[0], a[1], b[0], b[1], depth, amp);
    for (let k = 0; k < seg.length - 1; k++) out.push(seg[k]);
  }
  return out;
}

function chaikinSmooth(pts, iterations = 2) {
  let cur = pts;
  for (let it = 0; it < iterations; it++) {
    if (cur.length < 3) break;
    const next = [cur[0]];
    for (let i = 0; i < cur.length - 1; i++) {
      const p0 = cur[i], p1 = cur[i + 1];
      next.push([Math.round(p0[0] * 0.75 + p1[0] * 0.25), Math.round(p0[1] * 0.75 + p1[1] * 0.25)]);
      next.push([Math.round(p0[0] * 0.25 + p1[0] * 0.75), Math.round(p0[1] * 0.25 + p1[1] * 0.75)]);
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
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

// Inverted Asia Continent Heightmap (North <-> South flipped):
// - Wide southern Eurasian/Siberian landmass across the bottom
// - Three iconic northern peninsulas jutting upward (Inverted Arabia NW, Inverted India N-Center, Inverted Indochina NE-Center)
// - Northeast peninsula & coastal sea (Inverted East Asia)
// - Two unmistakable inland seas/lakes carved inside the continent (Inverted Caspian Sea & Lake Baikal)
function continentElevation(x, y, phaseA, phaseB) {
  const nx = (x / WORLD_W) * 2 - 1; // -1 (west) .. +1 (east)
  const ny = (y / WORLD_H) * 2 - 1; // -1 (north) .. +1 (south)

  function gauss(cx, cy, rx, ry, h) {
    return h * Math.exp(-(((nx - cx) ** 2) / (rx * rx) + ((ny - cy) ** 2) / (ry * ry)));
  }

  // Broad southern mainland (flipped Siberia + Central Asia + China mainland)
  let e = -0.32;
  e += gauss(0.0,   0.46, 0.96, 0.44, 1.05); // Main wide southern continent
  e += gauss(-0.56, 0.25, 0.42, 0.42, 0.62); // Western steppe mass
  e += gauss(0.54,  0.24, 0.42, 0.44, 0.64); // Eastern mainland mass
  e += gauss(0.05,  0.05, 0.50, 0.34, 0.62); // Central Tibetan/Himalayan plateau spine

  // 3 Iconic Northern Peninsulas (flipped Arabia, India, SE Asia) + NE peninsula
  e += gauss(-0.62, -0.34, 0.22, 0.34, 0.78); // NW Peninsula (Inverted Arabia)
  e += gauss(-0.08, -0.44, 0.20, 0.40, 0.88); // N-Center Triangular Peninsula (Inverted India)
  e += gauss(0.36,  -0.36, 0.17, 0.36, 0.76); // NE-Center Peninsula (Inverted Indochina)
  e += gauss(0.72,  -0.22, 0.16, 0.30, 0.68); // Far NE Peninsula (Inverted Korea/East coast)

  // Deep Northern Seas/Gulfs separating the peninsulas (Inverted Arabian Sea, Bay of Bengal, South China Sea)
  e -= gauss(-0.36, -0.58, 0.15, 0.32, 0.72); // Inverted Arabian Sea gulf
  e -= gauss(0.16,  -0.56, 0.14, 0.34, 0.75); // Inverted Bay of Bengal gulf
  e -= gauss(0.56,  -0.54, 0.14, 0.32, 0.68); // Inverted South China Sea gulf

  // 2 Iconic Inland Seas / Great Lakes carved deeply inside the southern landmass!
  e -= gauss(-0.36,  0.22, 0.13, 0.14, 2.45); // 거울 내해 (Inverted Caspian Sea)
  e -= gauss(0.34,   0.36, 0.11, 0.11, 2.35); // 푸른 내해 (Inverted Lake Baikal)

  // Organic coastline noise
  e += Math.sin(nx * 5.2 + phaseA) * Math.cos(ny * 4.4 + phaseB) * 0.08;
  e += Math.cos((nx * 9.5 - ny * 7.8) + phaseA * 1.5) * 0.04;

  // Keep map border edges cleanly ocean
  const borderFade = Math.max(0, Math.max(Math.abs(nx) - 0.84, Math.abs(ny) - 0.82)) * 3.2;
  return e - borderFade;
}

// Regional County Density (Smaller dense counties in fertile heartlands & free cities; larger frontier counties in mountains/wastelands/deep forests)
function regionTileSpacing(wx, wy, reliefCode) {
  const nx = wx / WORLD_W;
  const ny = wy / WORLD_H;
  // Dense rich heartlands & free cities (Valkra plains, Ironford river valley, Arsen holy plateau, Lowen/Glasscape trade coast)
  if (reliefCode === 1 || reliefCode === 3) {
    if (nx > 0.30 && nx < 0.66 && ny > 0.32 && ny < 0.86) return 225; // Compact rich counties!
    return 305;
  }
  // Ancient elven forest, alpine dwarf mountains, demon volcanic wasteland, SE plague marsh -> sprawling large provinces!
  if (reliefCode === 6 || reliefCode === 5) return 445; // Vast demon wasteland & plague marsh
  if (reliefCode === 4) return 410; // Sprawling alpine mountain passes
  if (reliefCode === 2) return 380; // Deep primeval elven forest
  return 340;
}

export function generateContinent(rng, bookmark) {
  // 1) Collect all painted land & water mask grid pixels from public/ui/continent-relief.jpg
  const landMaskPts = [];
  const coastWaterPts = [];
  const deepWaterPts = [];
  const stepX = WORLD_W / MASK_W;
  const stepY = WORLD_H / MASK_H;

  for (let gy = 0; gy < MASK_H; gy++) {
    for (let gx = 0; gx < MASK_W; gx++) {
      const code = RELIEF_MASK[gy].charCodeAt(gx) - 48;
      const wx = (gx + 0.5) * stepX;
      const wy = (gy + 0.5) * stepY;
      if (code > 0) {
        landMaskPts.push([wx, wy, code]);
      } else {
        // Check if adjacent to land (within 2 mask cells) so water Voronoi barriers hug exact coastlines & lakes!
        let nearLand = false;
        for (let dy = -2; dy <= 2 && !nearLand; dy++) {
          const ny = gy + dy;
          if (ny < 0 || ny >= MASK_H) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = gx + dx;
            if (nx >= 0 && nx < MASK_W && RELIEF_MASK[ny].charCodeAt(nx) - 48 > 0) {
              nearLand = true;
              break;
            }
          }
        }
        if (nearLand) coastWaterPts.push([wx, wy]);
        else if (gx % 4 === 0 && gy % 4 === 0) deepWaterPts.push([wx, wy]);
      }
    }
  }

  // 2) Variable-Density Poisson-like sampling for EXACTLY 300 Land County seeds strictly on painted land!
  const landPts = [];
  const landCodes = [];
  let relaxFactor = 1.0;
  for (let attempt = 0; attempt < 45000 && landPts.length < 300; attempt++) {
    if (attempt > 0 && attempt % 7000 === 0) relaxFactor *= 0.86;
    const pick = landMaskPts[Math.floor(rng.next() * landMaskPts.length)];
    const wx = Math.max(40, Math.min(WORLD_W - 40, pick[0] + (rng.next() - 0.5) * stepX));
    const wy = Math.max(40, Math.min(WORLD_H - 40, pick[1] + (rng.next() - 0.5) * stepY));
    const code = sampleReliefCode(wx, wy, WORLD_W, WORLD_H);
    if (code === 0) continue;

    // Regional spacing controls actual county tile size!
    const minDist = regionTileSpacing(wx, wy, code) * relaxFactor;
    const minD2 = minDist * minDist;
    let tooClose = false;
    for (let j = 0; j < landPts.length; j++) {
      if (dist2(wx, wy, landPts[j][0], landPts[j][1]) < minD2) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      landPts.push([wx, wy]);
      landCodes.push(code);
    }
  }
  // Safety fallback to guarantee exact 300 land seeds
  while (landPts.length < 300) {
    const pick = landMaskPts[Math.floor(rng.next() * landMaskPts.length)];
    landPts.push([pick[0] + (rng.next() - 0.5) * 30, pick[1] + (rng.next() - 0.5) * 30]);
    landCodes.push(pick[2]);
  }

  // 3) Sample ~320 Water Barrier seeds strictly on painted water (hugging coastlines & both sapphire lakes!)
  const waterPts = [];
  const shuffledCoast = coastWaterPts.slice();
  for (let i = shuffledCoast.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const t = shuffledCoast[i]; shuffledCoast[i] = shuffledCoast[j]; shuffledCoast[j] = t;
  }
  for (let i = 0; i < shuffledCoast.length && waterPts.length < 240; i++) {
    const [wx, wy] = shuffledCoast[i];
    let ok = true;
    for (let j = 0; j < waterPts.length; j++) {
      if (dist2(wx, wy, waterPts[j][0], waterPts[j][1]) < 210 * 210) { ok = false; break; }
    }
    if (ok) waterPts.push([wx, wy]);
  }
  deepWaterPts.forEach(([wx, wy]) => {
    if (waterPts.length < 360) waterPts.push([wx, wy]);
  });

  // 4) Build Voronoi on Land(0..299) + Water(300..end) with 1 gentle land-clamped Lloyd pass
  let allPts = landPts.concat(waterPts);
  let delaunay = Delaunay.from(allPts);
  let voronoi = delaunay.voronoi([0, 0, WORLD_W, WORLD_H]);
  for (let i = 0; i < 300; i++) {
    const poly = voronoi.cellPolygon(i);
    if (!poly) continue;
    const [cx, cy] = polyCentroid(poly.slice(0, -1));
    // Blend 45% toward centroid ONLY if still on painted land (keeps variable tile sizes intact!)
    const nx = Math.max(40, Math.min(WORLD_W - 40, allPts[i][0] * 0.55 + cx * 0.45));
    const ny = Math.max(40, Math.min(WORLD_H - 40, allPts[i][1] * 0.55 + cy * 0.45));
    if (sampleReliefCode(nx, ny, WORLD_W, WORLD_H) > 0) {
      allPts[i] = [nx, ny];
    }
  }
  delaunay = Delaunay.from(allPts);
  voronoi = delaunay.voronoi([0, 0, WORLD_W, WORLD_H]);

  // 5) Build cell objects (0..299 = Land Counties strictly on painted land, 300.. = Ocean/Lakes)
  const phaseA = rng.next() * Math.PI * 2;
  const phaseB = rng.next() * Math.PI * 2;
  const cells = allPts.map((p, i) => {
    const rawPoly = voronoi.cellPolygon(i);
    const basePoly = rawPoly ? rawPoly.slice(0, -1).map(([px, py]) => [Math.round(px), Math.round(py)]) : [[p[0], p[1]]];
    const poly = organicizePoly(basePoly, 2, 0.11);
    const [cx, cy] = polyCentroid(basePoly);
    const isLand = i < 300;
    const reliefCode = isLand ? (sampleReliefCode(p[0], p[1], WORLD_W, WORLD_H) || landCodes[i] || 1) : 0;
    const elev = isLand ? (reliefCode === 4 ? 0.92 : reliefCode === 3 ? 0.68 : reliefCode === 6 ? 0.62 : 0.42) : -0.5;
    return {
      idx: i,
      x: Math.round(p[0]),
      y: Math.round(p[1]),
      basePoly,
      poly,
      elev: elev + Math.sin(cx * 0.001 + phaseA) * 0.05 + Math.cos(cy * 0.001 + phaseB) * 0.03,
      reliefCode,
      isLand,
      countyId: null
    };
  });

  const landCells = cells.slice(0, 300);
  const waterCells = cells.slice(300);

  // Flood-fill outer ocean from map boundary cells so inland water cells are classified as Great Lakes / Inland Seas!
  const oceanIdxSet = new Set();
  const queue = [];
  waterCells.forEach((wc) => {
    const onBorder = wc.basePoly.some(([px, py]) => px <= 45 || py <= 45 || px >= WORLD_W - 45 || py >= WORLD_H - 45);
    if (onBorder) {
      oceanIdxSet.add(wc.idx);
      queue.push(wc.idx);
    }
  });
  while (queue.length) {
    const cur = queue.shift();
    for (const nb of delaunay.neighbors(cur)) {
      if (!cells[nb].isLand && !oceanIdxSet.has(nb)) {
        oceanIdxSet.add(nb);
        queue.push(nb);
      }
    }
  }
  const oceanPolygons = [];
  const lakePolygons = [];
  const lakeCenters = [];
  waterCells.forEach((wc) => {
    if (oceanIdxSet.has(wc.idx)) {
      wc.waterKind = "ocean";
      oceanPolygons.push(wc.poly);
    } else {
      wc.waterKind = "lake";
      lakePolygons.push(wc.poly);
      lakeCenters.push({ x: wc.x, y: wc.y });
    }
  });

  // 6) Partition the 300 Land Cells into 20 Variable-Size Factions (proportional to targetCounties, sum = 300) → 60 Duchies!
  const factions = {};
  const duchies = {};
  const counties = {};
  const baronies = {};
  const factionDefs = bookmark.factions;

  const factionAnchors = factionDefs.map((fDef) => ({
    fDef,
    targetCounties: fDef.targetCounties || 15,
    duchyCount: fDef.duchyCount || 3,
    fx: Math.round(fDef.x * WORLD_W),
    fy: Math.round(fDef.y * WORLD_H),
    assigned: []
  }));

  // Proportional weighted expansion: pick whichever faction has lowest (assigned / targetCounties) ratio!
  const unassigned = new Set(landCells.map((c) => c.idx));
  while (unassigned.size > 0) {
    let pickFa = null;
    let lowestRatio = Infinity;
    for (let fi = 0; fi < factionAnchors.length; fi++) {
      const fa = factionAnchors[fi];
      if (fa.assigned.length >= fa.targetCounties) continue;
      const ratio = fa.assigned.length / fa.targetCounties;
      if (ratio < lowestRatio) {
        lowestRatio = ratio;
        pickFa = fa;
      }
    }
    if (!pickFa) {
      // Any leftover goes to nearest faction
      pickFa = factionAnchors[0];
    }

    let ax = pickFa.fx, ay = pickFa.fy;
    if (pickFa.assigned.length > 0) {
      let sx = 0, sy = 0;
      pickFa.assigned.forEach((cell) => { sx += cell.x; sy += cell.y; });
      ax = sx / pickFa.assigned.length * 0.45 + pickFa.fx * 0.55;
      ay = sy / pickFa.assigned.length * 0.45 + pickFa.fy * 0.55;
    }

    let bestIdx = -1;
    let bestScore = Infinity;
    unassigned.forEach((ci) => {
      const cell = cells[ci];
      let d = dist2(ax, ay, cell.x, cell.y);
      if (pickFa.assigned.length > 0) {
        for (const nb of delaunay.neighbors(ci)) {
          if (pickFa.assigned.some((ac) => ac.idx === nb)) {
            d *= 0.22; // Strong contiguity bonus!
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
      pickFa.assigned.push(cells[bestIdx]);
    } else {
      break;
    }
  }

  let dSeq = 0;
  let cSeq = 0;
  let bSeq = 0;

  factionAnchors.forEach(({ fDef, duchyCount, assigned }) => {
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

    // Sort faction's cells by polar angle around centroid & split into variable duchyCount (2..5 duchies per realm!)
    const sortedRealmCells = assigned.slice().sort((a, b) =>
      Math.atan2(a.y - fy, a.x - fx) - Math.atan2(b.y - fy, b.x - fx)
    );

    const nDuchies = Math.max(1, Math.min(duchyCount, sortedRealmCells.length));
    let cursor = 0;
    for (let di = 0; di < nDuchies; di++) {
      const dId = `d_${++dSeq}`;
      const remDuchies = nDuchies - di;
      const remCells = sortedRealmCells.length - cursor;
      const take = Math.ceil(remCells / remDuchies);
      const slice = sortedRealmCells.slice(cursor, cursor + take);
      cursor += take;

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
        const terrain = TERRAIN_BY_CODE[cell.reliefCode] || "plains";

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

  // 5) Extract True Voronoi Topological Adjacency, Shared Borders, Coastlines & Lake Shores!
  const roads = [];
  const roadSet = new Set();
  const sharedEdges = []; // [countyAId, countyBId, x1, y1, x2, y2]
  const coastEdges = [];  // [x1, y1, x2, y2]
  const lakeEdges = [];   // [x1, y1, x2, y2]
  const coastSet = new Set();
  const lakeSet = new Set();

  landCells.forEach((cell) => {
    const cA = counties[cell.countyId];
    for (const nbIdx of delaunay.neighbors(cell.idx)) {
      const nbCell = cells[nbIdx];
      if (!nbCell) continue;
      if (!nbCell.isLand) {
        cA.isCoastal = true;
        const edge = findSharedEdge(cell.basePoly, nbCell.basePoly);
        if (edge) {
          const ek = edge.join(",");
          const orgPts = subdivideEdge(edge[0], edge[1], edge[2], edge[3], 2, 0.14);
          if (nbCell.waterKind === "lake") {
            if (!lakeSet.has(ek)) { lakeSet.add(ek); lakeEdges.push(orgPts); }
          } else {
            if (!coastSet.has(ek)) { coastSet.add(ek); coastEdges.push(orgPts); }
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
        const edge = findSharedEdge(cell.basePoly, nbCell.basePoly);
        if (edge) {
          const orgPts = subdivideEdge(edge[0], edge[1], edge[2], edge[3], 2, 0.14);
          sharedEdges.push([cA.id, cB.id, orgPts]);
        }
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

  // 5-b) Trace 6 Major Continental Rivers flowing downhill from highest peaks to Ocean/Lakes
  const rivers = [];
  const peaks = countyArr.filter((c) => !c.isCoastal).sort((a, b) => b.elevation - a.elevation).slice(0, 45);
  for (let i = 0; i < peaks.length && rivers.length < 6; i++) {
    let cur = peaks[i];
    if (rivers.some((rv) => rv.some((pt) => dist2(pt[0], pt[1], cur.x, cur.y) < 950 * 950))) continue;
    const path = [[cur.x, cur.y]];
    const visited = new Set([cur.id]);
    for (let step = 0; step < 14; step++) {
      if (cur.isCoastal) break;
      let nextC = null;
      let minElev = cur.elevation + 0.015;
      cur.neighbors.forEach((nid) => {
        const nc = counties[nid];
        if (nc && !visited.has(nid) && nc.elevation < minElev) {
          minElev = nc.elevation;
          nextC = nc;
        }
      });
      if (!nextC) break;
      visited.add(nextC.id);
      path.push([nextC.x, nextC.y]);
      cur = nextC;
    }
    if (path.length >= 3) rivers.push(chaikinSmooth(path, 2));
  }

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

  // 7) Generate 42 Battle Brothers-style World Adventure Sites (Bandit Camps, Dungeons, Demon Rifts, Ancient Shrines)
  const SITE_DEFS = [
    { type: "bandit",  prefix: ["붉은 칼날", "까마귀", "검은 숲", "도적왕의", "잿빛 협곡"], suffix: "산적 소굴", danger: "보통", rewardGold: 165, rewardRenown: 22 },
    { type: "dungeon", prefix: ["잊혀진", "저주받은", "고대 왕의", "침묵의", "깊은"], suffix: "지하 던전", danger: "위험", rewardGold: 260, rewardRenown: 36 },
    { type: "rift",    prefix: ["심연의", "피빛", "타오르는", "균열된", "어둠의"], suffix: "마족 균열", danger: "극위험", rewardGold: 340, rewardRenown: 52 },
    { type: "shrine",  prefix: ["여명의", "별빛", "고대 수호자의", "성스러운", "황금"], suffix: "고대 성소", danger: "탐험", rewardGold: 110, rewardRenown: 28 }
  ];
  const nonCapCounties = countyArr.filter((c) => factions[c.factionId]?.capitalCountyId !== c.id);
  const sites = [];
  const usedSiteCounties = new Set();
  for (let i = 0; i < 42 && i < nonCapCounties.length; i++) {
    const c = nonCapCounties[(i * 7 + rng.int(0, 5)) % nonCapCounties.length];
    if (!c || usedSiteCounties.has(c.id)) continue;
    usedSiteCounties.add(c.id);
    const fac = factions[c.factionId];
    let defIdx = i % 4;
    if (fac?.group === "demon") defIdx = 2; // Demon territory gets Rifts!
    else if (c.terrain === "mountain" || c.terrain === "marsh") defIdx = 1; // Dungeons in mountains/marshes!
    else if (c.terrain === "forest") defIdx = (i % 2 === 0 ? 0 : 3); // Bandit camps & shrines in forests!
    const def = SITE_DEFS[defIdx];
    const ang = rng.next() * Math.PI * 2;
    sites.push({
      id: `site_${i + 1}`,
      countyId: c.id,
      type: def.type,
      name: `${def.prefix[i % def.prefix.length]} ${def.suffix}`,
      danger: def.danger,
      rewardGold: def.rewardGold + rng.int(0, 55),
      rewardRenown: def.rewardRenown,
      cleared: false,
      x: Math.round(c.x + Math.cos(ang) * 58),
      y: Math.round(c.y + Math.sin(ang) * 46)
    });
  }

  return {
    width: WORLD_W,
    height: WORLD_H,
    factions,
    duchies,
    counties,
    baronies,
    roads,
    sites,
    oceanPolygons,
    lakePolygons,
    lakeCenters,
    sharedEdges,
    coastEdges,
    lakeEdges,
    rivers
  };
}
