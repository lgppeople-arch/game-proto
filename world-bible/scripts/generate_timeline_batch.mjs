#!/usr/bin/env node
/**
 * 10,000-Year World Bible Parallel Batch Timeline Generator (DeepSeek + OpenAI)
 *
 * Usage:
 *   node world-bible/scripts/generate_timeline_batch.mjs --era 1 --from 1 --to 100 --provider deepseek --concurrency 6
 *   node world-bible/scripts/generate_timeline_batch.mjs --era 6 --from 5001 --to 5100 --provider openai --concurrency 6
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BIBLE = JSON.parse(fs.readFileSync(path.join(ROOT, "master_bible.json"), "utf8"));
const OUT_DIR = path.join(ROOT, "timeline");
fs.mkdirSync(OUT_DIR, { recursive: true });

// Minimal .env loader (never prints key values)
const envPath = path.resolve(ROOT, "..", ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
}

function parseArgs() {
  const args = process.argv.slice(2);
  const out = { era: 1, from: null, to: null, chunk: 3, concurrency: 6, provider: "auto", dryRun: false };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--era") out.era = Number(args[++i]);
    else if (args[i] === "--from") out.from = Number(args[++i]);
    else if (args[i] === "--to") out.to = Number(args[++i]);
    else if (args[i] === "--chunk") out.chunk = Math.max(1, Math.min(10, Number(args[++i])));
    else if (args[i] === "--concurrency") out.concurrency = Math.max(1, Math.min(16, Number(args[++i])));
    else if (args[i] === "--provider") out.provider = args[++i];
    else if (args[i] === "--dry-run") out.dryRun = true;
  }
  const eraObj = BIBLE.eras.find((e) => e.eraId === out.era);
  if (!eraObj) throw new Error(`Invalid --era ${out.era} (must be 1..10)`);
  if (out.from == null) out.from = eraObj.years[0];
  if (out.to == null) out.to = eraObj.years[1];
  return { ...out, eraObj };
}

function resolveProvider(pref) {
  if (pref === "deepseek" || (pref === "auto" && process.env.DEEPSEEK_API_KEY)) {
    return { name: "deepseek", url: "https://api.deepseek.com/v1/chat/completions", model: "deepseek-chat", key: process.env.DEEPSEEK_API_KEY };
  }
  if (pref === "openai" || (pref === "auto" && process.env.OPENAI_API_KEY)) {
    return { name: "openai", url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini", key: process.env.OPENAI_API_KEY };
  }
  return null;
}

function buildPrompt(eraObj, yStart, yEnd) {
  const regionList = BIBLE.regions.map((r) => `${r.id}(${r.name}: ${r.signature})`).join(" / ");
  return [
    `당신은 다크 판타지 대서사 세계관 「심장을 벤 자」의 수석 사관(Historian)입니다.`,
    `시대: ${eraObj.name} (HC ${eraObj.years[0]}~${eraObj.years[1]}년)`,
    `시대 핵심 테마: ${eraObj.theme}`,
    `주요 세력: ${eraObj.dominantPowers.join(", ")}`,
    `시대 전환점: ${eraObj.turningPoint}`,
    `12개 지역 목록: ${regionList}`,
    ``,
    `요청: HC ${yStart}년부터 HC ${yEnd}년까지 매 연도마다 정확히 5개의 서로 다른 사건(총 ${(yEnd - yStart + 1) * 5}건)을 JSON 배열로 작성하세요.`,
    `규칙:`,
    `1. 매 연도 5개 사건은 서로 다른 지역(regionId)에 골고루 배분하고, 대사건 1 + 지역사건 2~3 + 비화·일상 1~2 비율로 다양하게 구성하세요.`,
    `2. 각 사건의 narrative는 반드시 3개의 완결된 한국어 문장(origin: 발단·배경, climax: 전개·충돌, aftermath: 결과·여파)으로 구체적인 고유명사·인물·장소·수치를 담아 작성하세요.`,
    `3. legacyHook은 게임 이벤트·던전·아이템·퀘스트로 바로 쓸 수 있는 1줄 아이디어를 적으세요.`,
    `4. category는 반드시 다음 8개 중 하나만 사용하세요: 전쟁·공성, 왕위·외교, 종교·이단, 재해·기근, 교역·발명, 던전·유물, 인물·암살, 마법·심연`,
    `5. 출력은 반드시 {"events": [...]} 형태의 순수 JSON 객체만 반환하세요. 마크다운 코드펜스 금지.`,
    `스키마 예시: {"events":[{"id":"HC_Y00001_E1","year":1,"eraId":${eraObj.eraId},"regionId":"reg_01_north_marches","regionName":"북부 변경백령","scale":"지역사건","category":"전쟁·공성","title":"...","actors":["..."],"narrative":{"origin":"...","climax":"...","aftermath":"..."},"legacyHook":"..."}]}`,
  ].join("\n");
}

function validateEvents(arr, yStart, yEnd, eraId, provName) {
  if (!Array.isArray(arr)) return [];
  const validRegions = new Set(BIBLE.regions.map((r) => r.id));
  const regionNameMap = new Map(BIBLE.regions.map((r) => [r.id, r.name]));
  const perYearCount = new Map();
  const out = [];
  for (const ev of arr) {
    if (!ev || typeof ev !== "object") continue;
    const yr = Number(ev.year);
    if (!Number.isInteger(yr) || yr < yStart || yr > yEnd) continue;
    if (!validRegions.has(ev.regionId)) continue;
    const n = ev.narrative;
    if (!n || typeof n.origin !== "string" || typeof n.climax !== "string" || typeof n.aftermath !== "string") continue;
    if (n.origin.length < 15 || n.climax.length < 15 || n.aftermath.length < 15) continue;
    const seq = (perYearCount.get(yr) || 0) + 1;
    if (seq > 5) continue;
    perYearCount.set(yr, seq);
    out.push({
      id: `HC_Y${String(yr).padStart(5, "0")}_E${seq}`,
      year: yr,
      eraId,
      regionId: ev.regionId,
      regionName: regionNameMap.get(ev.regionId) || ev.regionName || ev.regionId,
      scale: ev.scale || "지역사건",
      category: ev.category || "전쟁·공성",
      title: String(ev.title || "").slice(0, 80),
      actors: Array.isArray(ev.actors) && ev.actors.length ? ev.actors.slice(0, 4) : ["미상의 세력"],
      narrative: {
        origin: n.origin.trim(),
        climax: n.climax.trim(),
        aftermath: n.aftermath.trim(),
      },
      legacyHook: String(ev.legacyHook || "").trim(),
      author: provName,
    });
  }
  return out;
}

async function callLLM(prov, prompt, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(prov.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${prov.key}` },
        body: JSON.stringify({
          model: prov.model,
          temperature: 0.85,
          max_tokens: 8192,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: "Return ONLY a valid JSON object {\"events\": [...]} of historical world-building events in rich Korean prose. No markdown fences." },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (!res.ok) {
        const msg = await res.text();
        if ((res.status === 429 || res.status >= 500) && attempt < retries) {
          await new Promise((r) => setTimeout(r, 1500 * attempt));
          continue;
        }
        throw new Error(`HTTP ${res.status}: ${msg.slice(0, 160)}`);
      }
      const data = await res.json();
      let txt = data.choices?.[0]?.message?.content || "";
      txt = txt.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
      const parsed = JSON.parse(txt);
      return Array.isArray(parsed) ? parsed : (Array.isArray(parsed.events) ? parsed.events : []);
    } catch (err) {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1200 * attempt));
        continue;
      }
      throw err;
    }
  }
}

async function main() {
  const cfg = parseArgs();
  const outFile = path.join(OUT_DIR, `era_${String(cfg.era).padStart(2, "0")}.jsonl`);

  const doneYears = new Map();
  if (fs.existsSync(outFile)) {
    for (const line of fs.readFileSync(outFile, "utf8").split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const ev = JSON.parse(line);
        doneYears.set(ev.year, (doneYears.get(ev.year) || 0) + 1);
      } catch {}
    }
  }

  const prov = resolveProvider(cfg.provider);
  if (!prov || !prov.key) {
    console.error(`[World-Bible] ERROR: Provider '${cfg.provider}' API key not configured in .env`);
    process.exit(1);
  }

  const chunks = [];
  for (let y = cfg.from; y <= cfg.to; y += cfg.chunk) {
    const yEnd = Math.min(cfg.to, y + cfg.chunk - 1);
    let allDone = true;
    for (let cy = y; cy <= yEnd; cy++) if ((doneYears.get(cy) || 0) < 5) allDone = false;
    if (!allDone) chunks.push([y, yEnd]);
  }

  console.log(`[World-Bible] Era ${cfg.era} (${cfg.eraObj.name}) | ${prov.name}(${prov.model}) | Pending chunks: ${chunks.length} (concurrency=${cfg.concurrency})`);
  if (!chunks.length) {
    console.log(`[World-Bible] Era ${cfg.era} range ${cfg.from}..${cfg.to} already complete!`);
    return;
  }

  let idx = 0, added = 0, failed = 0;
  async function worker() {
    while (idx < chunks.length) {
      const [y, yEnd] = chunks[idx++];
      try {
        const raw = await callLLM(prov, buildPrompt(cfg.eraObj, y, yEnd));
        const clean = validateEvents(raw, y, yEnd, cfg.era, prov.name);
        if (clean.length) {
          fs.appendFileSync(outFile, clean.map((e) => JSON.stringify(e)).join("\n") + "\n", "utf8");
          added += clean.length;
        }
        console.log(`  [${prov.name}] Era ${cfg.era} HC ${y}..${yEnd} -> +${clean.length} events (total +${added})`);
      } catch (err) {
        failed++;
        console.log(`  [${prov.name}] Era ${cfg.era} HC ${y}..${yEnd} FAILED: ${err.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(cfg.concurrency, chunks.length) }, () => worker()));
  console.log(`[World-Bible] FINISHED Era ${cfg.era} (${prov.name}): +${added} validated events, ${failed} failed chunks.`);
}

main();
