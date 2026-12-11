#!/usr/bin/env node
/**
 * Mines the 50,000-event 10,000-year timeline (world-bible/timeline/era_01..10.jsonl)
 * into a structured, cross-linked World-Bible Encyclopedia:
 *   - dynasties_figures.json (500 key historical figures & dynasties)
 *   - legendary_relics.json  (500 legendary artifacts, weapons & relics)
 *   - dungeon_origins.json   (200 dungeon, crypt, ruin & abyssal rift origins)
 *   - world_overview.json    (master 10 eras + 12 regions + turning points + stats)
 * Also syncs compact wiki assets to public/world-bible/ for the live Web Wiki viewer.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TL_DIR = path.join(ROOT, "timeline");
const ENC_DIR = path.join(ROOT, "encyclopedia");
const PUB_DIR = path.resolve(ROOT, "..", "public", "world-bible");

fs.mkdirSync(ENC_DIR, { recursive: true });
fs.mkdirSync(PUB_DIR, { recursive: true });

const BIBLE = JSON.parse(fs.readFileSync(path.join(ROOT, "master_bible.json"), "utf8"));
const CANON = JSON.parse(fs.readFileSync(path.join(ROOT, "canonical_turning_points.json"), "utf8"));

const GENERIC_ACTORS = new Set([
  "미상의 세력", "주민들", "농민들", "상인들", "병사들", "탈영병", "탈영병 무리", "탈영병 집단",
  "수비대", "경비대", "기사단", "용병단", "시민들", "피난민", "마을 주민", "어부들",
]);

function extractQuotedName(str) {
  if (!str) return null;
  const m = str.match(/['‘「『]([^'’」』]{3,36})['’」』]/);
  return m ? m[1].trim() : null;
}

const allEvents = [];
const files = fs.readdirSync(TL_DIR).filter((f) => f.endsWith(".jsonl")).sort();
for (const f of files) {
  const full = path.join(TL_DIR, f);
  for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      allEvents.push(JSON.parse(line));
    } catch {}
  }
}
allEvents.sort((a, b) => a.year - b.year || String(a.id).localeCompare(String(b.id)));
console.log(`[Encyclopedia] Loaded ${allEvents.length} total timeline events.`);

// 1) Extract 500 Key Historical Figures & Dynasties
const actorMap = new Map();
for (const ev of allEvents) {
  const actors = Array.isArray(ev.actors) ? ev.actors : [];
  for (const rawName of actors) {
    const name = String(rawName || "").trim();
    if (name.length < 3 || name.length > 34 || GENERIC_ACTORS.has(name)) continue;
    let rec = actorMap.get(name);
    if (!rec) {
      rec = {
        name,
        count: 0,
        majorCount: 0,
        firstYear: ev.year,
        lastYear: ev.year,
        eraCounts: {},
        regionCounts: {},
        catCounts: {},
        events: [],
      };
      actorMap.set(name, rec);
    }
    rec.count++;
    if (ev.scale === "대사건") rec.majorCount++;
    if (ev.year < rec.firstYear) rec.firstYear = ev.year;
    if (ev.year > rec.lastYear) rec.lastYear = ev.year;
    rec.eraCounts[ev.eraId] = (rec.eraCounts[ev.eraId] || 0) + 1;
    rec.regionCounts[ev.regionName] = (rec.regionCounts[ev.regionName] || 0) + 1;
    rec.catCounts[ev.category] = (rec.catCounts[ev.category] || 0) + 1;
    if (rec.events.length < 5) {
      rec.events.push({
        id: ev.id,
        year: ev.year,
        eraId: ev.eraId,
        regionName: ev.regionName,
        title: ev.title,
        aftermath: ev.narrative?.aftermath || "",
      });
    }
  }
}

const topKey = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
const isDynastyOrFaction = (name) => /왕국|공국|연맹|클랜|교단|길드|수도회|군단|의회|본산|백작령|변경백령|가문|왕실|유격령|맹약/.test(name);

// Score figures balancing prominence + diversity across all 10 eras
const scoredFigures = [...actorMap.values()]
  .map((r) => ({
    name: r.name,
    kind: isDynastyOrFaction(r.name) ? "세력·가문" : "역사 인물",
    appearances: r.count,
    majorEvents: r.majorCount,
    span: `${r.firstYear}년 ~ ${r.lastYear}년`,
    firstYear: r.firstYear,
    lastYear: r.lastYear,
    primaryEraId: Number(topKey(r.eraCounts)) || 1,
    primaryRegion: topKey(r.regionCounts),
    primaryCategory: topKey(r.catCounts),
    notableEvents: r.events,
    score: r.count * 2 + r.majorCount * 5 + (isDynastyOrFaction(r.name) ? -1 : 3),
  }))
  .sort((a, b) => b.score - a.score);

// Pick 500 with balanced era representation (up to 65 per era + top overall)
const figures500 = [];
const eraFigCap = {};
for (const fig of scoredFigures) {
  if (figures500.length >= 500) break;
  const e = fig.primaryEraId;
  if ((eraFigCap[e] || 0) >= 65 && figures500.length < 440) continue;
  eraFigCap[e] = (eraFigCap[e] || 0) + 1;
  figures500.push({ id: `FIG_${String(figures500.length + 1).padStart(4, "0")}`, ...fig });
}

// 2) Extract 500 Legendary Relics, Weapons & Artifacts
const relicCandidates = [];
const relicRe = /유물|성유물|검|도끼|창|갑옷|방패|왕관|반지|지팡이|수정|서판|고서|설계도|비약|룬|파편|보석|성배|천구의|나침반|대포|망치|부적|화살/;
for (const ev of allEvents) {
  const hook = ev.legacyHook || "";
  const txt = `${ev.title} ${hook}`;
  const isRelicCat = ev.category === "던전·유물" || ev.category === "교역·발명" || ev.category === "마법·심연";
  if (!isRelicCat && !relicRe.test(txt)) continue;
  const quoted = extractQuotedName(hook) || extractQuotedName(ev.title);
  const score =
    (ev.category === "던전·유물" ? 8 : 0) +
    (ev.scale === "대사건" ? 5 : 0) +
    (quoted ? 6 : 0) +
    (relicRe.test(hook) ? 5 : 0) +
    (relicRe.test(ev.title) ? 4 : 0);
  if (score < 9) continue;
  relicCandidates.push({ ev, quoted, score });
}
relicCandidates.sort((a, b) => b.score - a.score || a.ev.year - b.ev.year);

const relics500 = [];
const seenRelicNames = new Set();
const eraRelicCap = {};
for (const cand of relicCandidates) {
  if (relics500.length >= 500) break;
  const { ev, quoted } = cand;
  if ((eraRelicCap[ev.eraId] || 0) >= 58 && relics500.length < 460) continue;
  const name = quoted || ev.title;
  if (seenRelicNames.has(name)) continue;
  seenRelicNames.add(name);
  eraRelicCap[ev.eraId] = (eraRelicCap[ev.eraId] || 0) + 1;
  relics500.push({
    id: `REL_${String(relics500.length + 1).padStart(4, "0")}`,
    name,
    originYear: ev.year,
    eraId: ev.eraId,
    regionId: ev.regionId,
    regionName: ev.regionName,
    category: ev.category,
    rarity: ev.scale === "대사건" ? "신화·전설" : cand.score >= 16 ? "영웅·유물" : "희귀·비보",
    creators: ev.actors,
    lore: `${ev.narrative.origin} ${ev.narrative.climax} ${ev.narrative.aftermath}`,
    legacyHook: ev.legacyHook,
    sourceEventId: ev.id,
  });
}

// 3) Extract 200 Dungeon, Crypt, Ruin & Abyssal Rift Origins
const dungeonRe = /던전|납골당|유적|균열|성소|폐허|지하|동굴|미궁|화구|소굴|탑|무덤|신전|갱도|수로/;
const dungeonCandidates = [];
for (const ev of allEvents) {
  const txt = `${ev.title} ${ev.legacyHook || ""} ${ev.narrative?.aftermath || ""}`;
  if (!dungeonRe.test(txt)) continue;
  const quoted = extractQuotedName(ev.title) || extractQuotedName(ev.legacyHook || "");
  const score =
    (ev.category === "던전·유물" ? 10 : 0) +
    (ev.category === "마법·심연" ? 4 : 0) +
    (ev.scale === "대사건" ? 5 : 0) +
    (quoted ? 5 : 0) +
    (/던전|납골당|균열|성소|유적/.test(ev.title) ? 6 : 0);
  if (score < 8) continue;
  dungeonCandidates.push({ ev, quoted, score });
}
dungeonCandidates.sort((a, b) => b.score - a.score || a.ev.year - b.ev.year);

const dungeons200 = [];
const seenDun = new Set();
const regDunCap = {};
for (const cand of dungeonCandidates) {
  if (dungeons200.length >= 200) break;
  const { ev, quoted } = cand;
  if ((regDunCap[ev.regionId] || 0) >= 20 && dungeons200.length < 180) continue;
  const name = quoted || ev.title;
  if (seenDun.has(name)) continue;
  seenDun.add(name);
  regDunCap[ev.regionId] = (regDunCap[ev.regionId] || 0) + 1;
  const dtype = /균열|화구|심연/.test(name + ev.title)
    ? "마족 균열"
    : /납골당|무덤|지하/.test(name + ev.title)
    ? "지하 납골당"
    : /성소|신전|탑/.test(name + ev.title)
    ? "고대 성소"
    : /소굴|산적/.test(name + ev.title)
    ? "산적·무법 소굴"
    : "고대 유적 던전";
  dungeons200.push({
    id: `DUN_${String(dungeons200.length + 1).padStart(4, "0")}`,
    name,
    dungeonType: dtype,
    foundingYear: ev.year,
    eraId: ev.eraId,
    regionId: ev.regionId,
    regionName: ev.regionName,
    dangerTier: ev.scale === "대사건" ? 3 : cand.score >= 16 ? 2 : 1,
    actors: ev.actors,
    lore: `${ev.narrative.origin} ${ev.narrative.climax} ${ev.narrative.aftermath}`,
    legacyHook: ev.legacyHook,
    sourceEventId: ev.id,
  });
}

// 4) Build World Overview & Stats
const stats = JSON.parse(fs.readFileSync(path.join(ROOT, "timeline_stats.json"), "utf8"));
const overview = {
  worldName: BIBLE.worldName,
  calendarSystem: BIBLE.calendarSystem,
  totalEvents: allEvents.length,
  coveredYears: stats.coveredYears,
  completionPct: stats.completionPct,
  byAuthor: stats.byAuthor,
  byEra: stats.byEra,
  byRegion: stats.byRegion,
  eras: BIBLE.eras,
  regions: BIBLE.regions,
  canonicalTurningPoints: CANON,
  encyclopediaCounts: {
    figures: figures500.length,
    relics: relics500.length,
    dungeons: dungeons200.length,
  },
};

function writeBoth(filename, data) {
  const s = JSON.stringify(data, null, 2);
  fs.writeFileSync(path.join(ENC_DIR, filename), s, "utf8");
  fs.writeFileSync(path.join(PUB_DIR, filename), s, "utf8");
}

writeBoth("dynasties_figures.json", figures500);
writeBoth("legendary_relics.json", relics500);
writeBoth("dungeon_origins.json", dungeons200);
writeBoth("world_overview.json", overview);

// Copy the 10 split Era JSONL files into public/world-bible/ for lazy on-demand loading in the Web Wiki!
for (const f of files) {
  fs.copyFileSync(path.join(TL_DIR, f), path.join(PUB_DIR, f));
}

console.log(`[Encyclopedia] DONE! Extracted ${figures500.length} figures, ${relics500.length} relics, ${dungeons200.length} dungeons + synced 10 era files to public/world-bible/`);
