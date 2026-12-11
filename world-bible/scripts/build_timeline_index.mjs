#!/usr/bin/env node
/**
 * Deduplicates, sorts, and summarizes all generated World-Bible timeline JSONL files.
 * Writes world-bible/timeline_stats.json
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TL_DIR = path.join(ROOT, "timeline");
fs.mkdirSync(TL_DIR, { recursive: true });

const files = fs.readdirSync(TL_DIR).filter((f) => f.endsWith(".jsonl")).sort();
const byEra = {};
const byRegion = {};
const byCategory = {};
const byAuthor = {};
const uniqueYears = new Set();
let totalEvents = 0;

for (const f of files) {
  const full = path.join(TL_DIR, f);
  const seen = new Map();
  for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const ev = JSON.parse(line);
      if (!ev.id || !ev.year) continue;
      seen.set(ev.id, ev);
    } catch {}
  }
  const sorted = [...seen.values()].sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
  // Rewrite deduplicated, sorted JSONL cleanly
  fs.writeFileSync(full, sorted.map((e) => JSON.stringify(e)).join("\n") + (sorted.length ? "\n" : ""), "utf8");

  for (const ev of sorted) {
    totalEvents++;
    uniqueYears.add(ev.year);
    byEra[`era_${String(ev.eraId).padStart(2, "0")}`] = (byEra[`era_${String(ev.eraId).padStart(2, "0")}`] || 0) + 1;
    byRegion[ev.regionName || ev.regionId] = (byRegion[ev.regionName || ev.regionId] || 0) + 1;
    byCategory[ev.category || "기타"] = (byCategory[ev.category || "기타"] || 0) + 1;
    byAuthor[ev.author || "unknown"] = (byAuthor[ev.author || "unknown"] || 0) + 1;
  }
}

const stats = {
  updatedAt: new Date().toISOString(),
  targetEvents: 50000,
  totalEvents,
  completionPct: Number(((totalEvents / 50000) * 100).toFixed(2)),
  coveredYears: uniqueYears.size,
  byAuthor,
  byEra,
  byCategory,
  byRegion,
};

fs.writeFileSync(path.join(ROOT, "timeline_stats.json"), JSON.stringify(stats, null, 2), "utf8");
console.log(JSON.stringify(stats, null, 2));
