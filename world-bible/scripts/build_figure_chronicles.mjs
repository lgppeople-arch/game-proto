#!/usr/bin/env node
/**
 * Builds rich per-figure chronicles (up to 15 full chronological events + 3-stage Life Arc + co-occurring Associates)
 * for all 500 historical figures in dynasties_figures.json by mining all 50,000 timeline events.
 * Saves compact per-figure chronicle bundle to world-bible/encyclopedia/figure_chronicles.json
 * and public/world-bible/figure_chronicles.json.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TL_DIR = path.join(ROOT, "timeline");
const ENC_DIR = path.join(ROOT, "encyclopedia");
const PUB_DIR = path.resolve(ROOT, "..", "public", "world-bible");

const figures = JSON.parse(fs.readFileSync(path.join(ENC_DIR, "dynasties_figures.json"), "utf8"));
const figByName = new Map(figures.map((f) => [f.name, f]));

// Index all matching events per figure
const eventsByFig = new Map();
const coActorCounts = new Map();
for (const f of figures) {
  eventsByFig.set(f.name, []);
  coActorCounts.set(f.name, new Map());
}

const files = fs.readdirSync(TL_DIR).filter((f) => f.endsWith(".jsonl")).sort();
for (const fname of files) {
  const full = path.join(TL_DIR, fname);
  for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    let ev;
    try { ev = JSON.parse(line); } catch { continue; }
    const actors = Array.isArray(ev.actors) ? ev.actors : [];
    for (const raw of actors) {
      const nm = String(raw || "").trim();
      if (!figByName.has(nm)) continue;
      eventsByFig.get(nm).push(ev);
      const coMap = coActorCounts.get(nm);
      for (const other of actors) {
        const onm = String(other || "").trim();
        if (onm && onm !== nm && onm.length >= 2) {
          coMap.set(onm, (coMap.get(onm) || 0) + 1);
        }
      }
    }
  }
}

const chronicles = {};
let totalEntries = 0;

for (const f of figures) {
  const all = (eventsByFig.get(f.name) || []).sort((a, b) => a.year - b.year || String(a.id).localeCompare(String(b.id)));
  // Select up to 15 representative milestone events spanning their entire timeline (prioritizing 대사건 + evenly spaced years)
  let picked = [];
  if (all.length <= 15) {
    picked = all;
  } else {
    const majors = all.filter((e) => e.scale === "대사건");
    const chosenIds = new Set();
    const add = (e) => { if (e && !chosenIds.has(e.id)) { chosenIds.add(e.id); picked.push(e); } };
    add(all[0]); // First appearance
    add(all[all.length - 1]); // Final recorded event
    for (const m of majors.slice(0, 6)) add(m);
    const step = Math.max(1, Math.floor(all.length / 12));
    for (let i = 0; i < all.length && picked.length < 15; i += step) add(all[i]);
    picked.sort((a, b) => a.year - b.year);
    picked = picked.slice(0, 15);
  }

  const firstEv = picked[0];
  const peakEv = picked.find((e) => e.scale === "대사건") || picked[Math.floor(picked.length / 2)] || firstEv;
  const lastEv = picked[picked.length - 1] || firstEv;

  const lifeArc = {
    rise: firstEv
      ? `HC ${firstEv.year}년 ${firstEv.regionName}에서 '${firstEv.title}' 사건과 함께 역사에 첫 발자취를 남겼다.`
      : `${f.primaryRegion}을 중심으로 활동하며 명성을 얻었다.`,
    peak: peakEv
      ? `HC ${peakEv.year}년 '${peakEv.title}'에서 결정적 역할을 수행하며 ${f.rank} ${f.archetype}으로서 이름을 떨쳤다.`
      : `다수의 주요 사건에서 핵심 주체로 활약했다.`,
    legacy: lastEv
      ? `HC ${lastEv.year}년 '${lastEv.title}' 이후까지 총 ${all.length}건의 사료에 기록되었으며, ${f.equipment?.relic || "고유 유물"}과 함께 후대에 전해진다.`
      : `아르카디아 대륙 연대기에 길이 남았다.`,
  };

  const associates = [...(coActorCounts.get(f.name)?.entries() || [])]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({ name, count, isIndexed: figByName.has(name) }));

  chronicles[f.id] = {
    figureId: f.id,
    name: f.name,
    totalRecordedEvents: all.length,
    lifeArc,
    associates,
    events: picked.map((e) => ({
      id: e.id,
      year: e.year,
      eraId: e.eraId,
      regionName: e.regionName,
      scale: e.scale,
      category: e.category,
      title: e.title,
      narrative: e.narrative,
      legacyHook: e.legacyHook,
    })),
  };
  totalEntries += picked.length;
}

const outStr = JSON.stringify(chronicles);
fs.writeFileSync(path.join(ENC_DIR, "figure_chronicles.json"), outStr, "utf8");
fs.writeFileSync(path.join(PUB_DIR, "figure_chronicles.json"), outStr, "utf8");

const mb = (Buffer.byteLength(outStr) / (1024 * 1024)).toFixed(2);
console.log(`[Chronicles] Built complete chronicles for ${figures.length} figures (${totalEntries} milestone entries, ${mb} MB)!`);
