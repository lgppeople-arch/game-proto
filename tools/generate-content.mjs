#!/usr/bin/env node
// 「심장을 벤 자」 풀 스케일 게임 에셋 대량 생성 팩토리 (DeepSeek 초안 → OpenAI 검수)
// 사용 예:
//   node tools/generate-content.mjs --all --provider both
//   node tools/generate-content.mjs --type monsters --count 20 --provider both
//   node tools/generate-content.mjs --type camp-events --count 3 --dry-run

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENV_PATH = resolve(ROOT, ".env");
const BIBLE_PATH = resolve(ROOT, "docs/NARRATIVE_BIBLE_SUMMARY.md");
const OUT_DIR = resolve(ROOT, "content/assets");

function loadEnv() {
  if (!existsSync(ENV_PATH)) return;
  for (const raw of readFileSync(ENV_PATH, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

function parseArgs(argv) {
  const args = { type: "camp-events", count: null, provider: "both", dryRun: false, all: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--type") args.type = argv[++i];
    else if (a === "--count") args.count = Math.max(1, Math.min(60, Number(argv[++i] || 10)));
    else if (a === "--provider") args.provider = argv[++i];
    else if (a === "--dry-run") args.dryRun = true;
    else if (a === "--all") args.all = true;
  }
  return args;
}

const PROVIDERS = {
  deepseek: {
    name: "DeepSeek",
    url: "https://api.deepseek.com/chat/completions",
    keyEnv: "DEEPSEEK_API_KEY",
    modelEnv: "DEEPSEEK_MODEL",
    defaultModel: "deepseek-chat",
    priceInPer1M: 0.27,
    priceOutPer1M: 1.10,
  },
  openai: {
    name: "OpenAI",
    url: "https://api.openai.com/v1/chat/completions",
    keyEnv: "OPENAI_API_KEY",
    modelEnv: "OPENAI_MODEL",
    defaultModel: "gpt-4o-mini",
    priceInPer1M: 0.15,
    priceOutPer1M: 0.60,
  },
};

const SCHEMAS = {
  "camp-events": {
    label: "야영지·여정 사건",
    defaultCount: 20,
    instruction: (n) => `「심장을 벤 자」 북부 변경·서리 고원·중부 평원·그늘골 피난길 야영지(모닥불)에서 벌어지는 선택지 사건 ${n}개를 만들어라.
톤: 회색의 비극 + 작은 온기(진흙과 빵, 피난민, 오래된 풍습, 가벼운 유머). 선택지마다 2~3개, 명확한 트레이드오프.
순수 JSON만 출력:
{ "items": [ { "id": "ev_01", "title": "제목", "region": "북부 변경", "text": "2~3문장 묘사", "choices": [ { "label": "선택지", "resultText": "1~2문장 결과", "effects": { "crowns": 0, "moraleAll": 0, "healAll": 0, "addCurse": false } } ] } ] }`,
  },
  whispers: {
    label: "심장의 속삭임",
    defaultCount: 16,
    instruction: (n) => `「심장을 벤 자」 '심장의 속삭임' 이벤트 ${n}개를 만들어라.
다섯 목소리(메네스=교만, 타라크=분노, 아이하=체념, 오르마즈=굶주림 — 해라체 / 카르나스=후회·진실 — 하오체)를 고루 배치.
순수 JSON만 출력:
{ "items": [ { "id": "wh_01", "voice": "카르나스", "situation": "상황 한 줄", "whisper": "1~2문장 속삭임", "accept": { "label": "따른다", "effect": "효과 요약", "corruption": 1, "dmgBonus": 0.15, "morale": -5 }, "reject": { "label": "떨쳐 낸다", "effect": "사기 +5", "corruption": 0, "dmgBonus": 0, "morale": 5 } } ] }`,
  },
  items: {
    label: "무기·방어구·고유 유물·소모품",
    defaultCount: 24,
    instruction: (n) => `「심장을 벤 자」 세계관의 장비와 유물·소모품 ${n}종을 만들어라 (무기 6, 갑옷 5, 투구 4, 방패 3, 고유 유물 3, 소모품 3).
비투자 방어력(def: 0~6), 갑옷 내구도(armor: 0~34), 무게(weight: 0~10), 가격(crowns), 특수 효과와 1줄 로어 포함.
순수 JSON만 출력:
{ "items": [ { "id": "it_01", "slot": "weapon|body|head|offhand|relic|consumable", "rarity": "일반|희귀|고유", "name": "이름", "armor": 0, "def": 0, "weight": 0, "crowns": 50, "effect": "직관적 효과 1줄", "lore": "세계관 1줄" } ] }`,
  },
  perks: {
    label: "공용 + 6직업 전용 퍽",
    defaultCount: 24,
    instruction: (n) => `「심장을 벤 자」 퍽 ${n}종을 만들어라 (공용 6종 + 선봉 기사·도끼전사·창병·명사수·여명 성직자·유리탑 술사 각 3종씩).
서로 퍽이 겹치지 않게 직업 정체성과 시너지를 극대화하라.
순수 JSON만 출력:
{ "items": [ { "id": "pk_01", "class": "공용|선봉 기사|도끼전사|창병|명사수|여명 성직자|유리탑 술사", "tier": 1, "type": "패시브|카드 추가", "name": "퍽 이름", "effect": "직관적 수치 효과 1줄", "synergy": "시너지 설명 1줄" } ] }`,
  },
  characters: {
    label: "영웅·용병 캐릭터",
    defaultCount: 18,
    instruction: (n) => `「심장을 벤 자」의 개성 있는 용병/영웅 ${n}명을 만들어라.
6직업(선봉 기사·도끼전사·창병·명사수·여명 성직자·유리탑 술사)과 인간·드워프·오크·엘프·구마족 출신을 섞고, 각자 뚜렷한 성격·재능·결함·생활감 있는 대사를 넣어라.
순수 JSON만 출력:
{ "items": [ { "id": "ch_01", "role": "선봉 기사", "race": "인간", "origin": "출신 배경", "personality": "냉정|충동|헌신|의심|탐욕|유쾌", "epithet": "별명", "name": "이름", "talentFocus": ["maxHp","evasion"], "flaw": "없음 또는 결함명", "background": "2문장 배경", "lines": { "start": "전투 시작", "crit": "치명타", "lowMorale": "사기 저하", "camp": "야영지 한마디" } } ] }`,
  },
  synergies: {
    label: "성격·관계·진형·종족 시너지",
    defaultCount: 20,
    instruction: (n) => `「심장을 벤 자」의 성격 8종과 전투/관계/진형/종족 시너지 12종(합계 ${n}건)을 설계하라.
예: 전우(3전 생존), 불화(성격 상극), 방패벽+창병, 성직자+기사, 구마족+심장의 속삭임 등.
순수 JSON만 출력:
{ "items": [ { "id": "syn_01", "category": "성격|관계 시너지|진형 시너지|종족 시너지", "name": "이름", "condition": "발동 조건 1줄", "effect": "전투/사기 수치 효과 1줄", "flavor": "연출/서사 1줄" } ] }`,
  },
  skills: {
    label: "직관적 스킬·카드",
    defaultCount: 24,
    instruction: (n) => `「심장을 벤 자」의 직관적인 기초·특수 스킬 카드 ${n}종을 만들어라 (6무기군 × 4종씩).
규칙: 누구나 이름만 보고 1초 만에 이해할 수 있어야 함. AP(2~6), 피로(5~18), 명확한 효과 + 강화(+) 효과.
순수 JSON만 출력:
{ "items": [ { "id": "sk_01", "weapon": "sword|spear|axe|mace|bow|staff", "tier": "기초|특수", "name": "직관적 스킬명", "kind": "attack|buff|control", "ap": 4, "fatigue": 10, "effect": "1줄 직관 효과", "upgradedEffect": "강화(+) 효과" } ] }`,
  },
  monsters: {
    label: "5대 세력·민담·오염 몬스터 & 짜증 기믹",
    defaultCount: 20,
    instruction: (n) => `「심장을 벤 자」의 적 몬스터 ${n}종을 만들어라 (산적단 4, 고르두 망자 행렬 4, 신마족 선봉 4, 오염 마물 4, 땅의 민담/회색 망토 4).
핵심: 플레이어가 "아 얘 진짜 짜증나네!" 하고 전술적으로 대응하게 만드는 고유 기믹(곰덫, 치고 빠지기, 재기립, 사망 폭발, 연막 암살, 저주 화살 등) + 사냥꾼 군힐드의 1줄 메모 포함!
순수 JSON만 출력:
{ "items": [ { "id": "mon_01", "faction": "세력명", "region": "출현 지역", "name": "적 이름", "rank": "일반|특수|정예|리더", "hp": 55, "accuracy": 58, "evasion": 12, "defense": 4, "annoyingGimmick": "짜증나는 고유 스킬/행동", "counterplay": "플레이어 대응법", "hunterNote": "군힐드의 사냥꾼 메모 1줄" } ] }`,
  },
  regions: {
    label: "아홉 지역 거점·도시 & 상호작용",
    defaultCount: 15,
    instruction: (n) => `「심장을 벤 자」 대륙 에른가르트 아홉 지역의 주요 도시·거점 및 상호작용 ${n}개를 만들어라 (하르텐, 회색 다리, 늑대목 고개, 왕관 바위, 성도 아르센, 엘라린, 칸돌, 대천막, 메르카, 유리탑, 녹셀, 세레스 등).
각 장소마다 방문 시 할 수 있는 고유 상호작용(대장간 수리·룬 제련·그늘 시장·신전 정화·소식지 정보·용병 고용 등)과 특산 의뢰를 넣어라.
순수 JSON만 출력:
{ "items": [ { "id": "reg_01", "region": "권역명", "place": "도시/거점명", "faction": "지배 세력", "atmosphere": "1줄 분위기", "interactions": [ { "name": "상호작용명", "cost": "비용/조건", "effect": "효과" } ], "localContract": "대표 의뢰 1줄" } ] }`,
  },
};

async function callLLM(providerKey, systemPrompt, userPrompt) {
  const cfg = PROVIDERS[providerKey];
  const apiKey = process.env[cfg.keyEnv];
  if (!apiKey || apiKey.includes("여기에_")) {
    throw new Error(`${cfg.name} API 키가 없습니다. .env 파일에 ${cfg.keyEnv} 를 넣어 주세요.`);
  }
  const model = process.env[cfg.modelEnv] || cfg.defaultModel;
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.85,
      max_tokens: 8000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${cfg.name} API 오류 (${res.status}): ${errText.slice(0, 300)}`);
  }
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || "";
  const usage = data.usage || { prompt_tokens: 0, completion_tokens: 0 };
  const cost = (usage.prompt_tokens / 1e6) * cfg.priceInPer1M + (usage.completion_tokens / 1e6) * cfg.priceOutPer1M;
  return { parsed: JSON.parse(content), model, usage, cost };
}

async function generateOne(typeKey, countOverride, provider, dryRun, systemPrompt) {
  const schema = SCHEMAS[typeKey];
  const count = countOverride || schema.defaultCount;
  const outPath = resolve(OUT_DIR, `${typeKey}.json`);
  if (dryRun) {
    writeFileSync(outPath, JSON.stringify({ items: [{ id: `${typeKey}_dry`, label: schema.label }] }, null, 2), "utf8");
    return { typeKey, count: 1, cost: 0, outPath };
  }
  let cost = 0, resultJson;
  if (provider === "both") {
    const draft = await callLLM("deepseek", systemPrompt, schema.instruction(count));
    cost += draft.cost;
    const polishPrompt = `아래 초안 JSON을 「심장을 벤 자」의 '회색의 비극 + 작은 온기' 톤에 맞게 한국어 표현을 날카롭고 직관적으로 다듬어라. JSON 키 구조와 항목 개수는 그대로 유지하고 순수 JSON만 출력하라.\n\n${JSON.stringify(draft.parsed)}`;
    const polished = await callLLM("openai", systemPrompt, polishPrompt);
    cost += polished.cost;
    resultJson = polished.parsed;
  } else {
    const res = await callLLM(provider, systemPrompt, schema.instruction(count));
    cost += res.cost;
    resultJson = res.parsed;
  }
  writeFileSync(outPath, JSON.stringify(resultJson, null, 2), "utf8");
  const n = Array.isArray(resultJson.items) ? resultJson.items.length : 0;
  console.log(`✔ [${typeKey}] ${schema.label} ${n}건 완료 (~$${cost.toFixed(4)}) → ${outPath}`);
  return { typeKey, count: n, cost, outPath };
}

async function main() {
  loadEnv();
  const args = parseArgs(process.argv.slice(2));
  const bible = existsSync(BIBLE_PATH) ? readFileSync(BIBLE_PATH, "utf8") : "";
  const systemPrompt = `너는 다크 판타지 전술 로그라이크 RPG 「심장을 벤 자」의 수석 게임 디자이너이자 시나리오 작가다. 아래 정본 서사 바이블을 엄격히 따른다.\n\n${bible}`;
  mkdirSync(OUT_DIR, { recursive: true });

  const types = args.all ? Object.keys(SCHEMAS) : [args.type];
  for (const t of types) {
    if (!SCHEMAS[t]) {
      console.error(`지원하지 않는 --type: ${t} (가능: ${Object.keys(SCHEMAS).join(", ")})`);
      process.exit(1);
    }
  }

  console.log(`에셋 생성 시작: ${types.length}개 팩 (provider=${args.provider}${args.dryRun ? ", DRY-RUN" : ""})`);
  // 3개씩 병렬 실행해 빠르게 생성
  const results = [];
  for (let i = 0; i < types.length; i += 3) {
    const batch = types.slice(i, i + 3);
    const batchRes = await Promise.all(batch.map((t) => generateOne(t, args.all ? null : args.count, args.provider, args.dryRun, systemPrompt)));
    results.push(...batchRes);
  }
  const totalItems = results.reduce((s, r) => s + r.count, 0);
  const totalCost = results.reduce((s, r) => s + r.cost, 0);
  console.log(`\n=== 전체 완료: ${results.length}개 에셋 팩, 총 ${totalItems}건 생성, 총 예상 비용 ~$${totalCost.toFixed(4)} ===`);
}

main().catch((err) => {
  console.error("오류:", err.message);
  process.exit(1);
});
