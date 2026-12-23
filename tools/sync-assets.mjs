#!/usr/bin/env node
// content/assets/*.json (camp-events, whispers, synergy-matrix, characters) 을 index.html 데이터 블록에 자동 주입한다.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = resolve(ROOT, "index.html");
const campEvents = JSON.parse(readFileSync(resolve(ROOT, "content/assets/camp-events.json"), "utf8")).items;
const whispers = JSON.parse(readFileSync(resolve(ROOT, "content/assets/whispers.json"), "utf8")).items;
const synergies = JSON.parse(readFileSync(resolve(ROOT, "content/assets/synergy-matrix.json"), "utf8")).items;
const chars = JSON.parse(readFileSync(resolve(ROOT, "content/assets/characters.json"), "utf8")).items.slice(0, 36);

const html = readFileSync(htmlPath, "utf8");
const block = `// /* ASSETS_START */\n  campEvents: ${JSON.stringify(campEvents)},\n  whispers: ${JSON.stringify(whispers)},\n  synergies: ${JSON.stringify(synergies)},\n  charBios: ${JSON.stringify(chars)}\n  // /* ASSETS_END */`;
const updated = html.replace(/\/\/ \/\* ASSETS_START \*\/[\s\S]*?\/\/ \/\* ASSETS_END \*\//, block);
if (updated === html) throw new Error("index.html 에서 ASSETS_START / ASSETS_END 마커를 찾지 못함");
writeFileSync(htmlPath, updated, "utf8");
console.log(`index.html 주입 완료: 사건 ${campEvents.length}, 속삭임 ${whispers.length}, 시너지 ${synergies.length}, 캐릭터 서사 ${chars.length}`);
