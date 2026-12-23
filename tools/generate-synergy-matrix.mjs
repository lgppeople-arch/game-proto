#!/usr/bin/env node
// 종족 × 직업 × 성격 × 성향 × 재능 × 퍽 — 100종 조합 시너지 매트릭스 대량 생성기
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENV_PATH = resolve(ROOT, ".env");
const BIBLE_PATH = resolve(ROOT, "docs/NARRATIVE_BIBLE_SUMMARY.md");
const OUT_PATH = resolve(ROOT, "content/assets/synergy-matrix.json");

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

const VALID = `사용 가능한 정확한 키(반드시 이 목록의 값만 사용):
- race: "인간", "드워프", "오크", "엘프", "구마족"
- role: "선봉 기사", "도끼전사", "창병", "명사수", "여명 성직자", "유리탑 술사"
- personality: "냉정", "충동", "헌신", "의심", "탐욕", "유쾌", "오만", "비관"
- ethos(성향): "여명", "진흙", "심연", "혈맹", "자유", "장부"
- talent(재능 1성 이상): "maxHp", "accuracy", "evasion", "maxFatigue", "initiative", "morale"
- perk: "executioner", "colossus", "brawny", "battleForged", "rallyCry", "feint"
- effect 숫자 필드(필요한 1~3개만 0 아닌 값): { "acc": 0, "crit": 0, "dmgPct": 0, "def": 0, "eva": 0, "init": 0, "moraleStart": 0, "armorPct": 0, "piercePct": 0 }`;

const PACKS = [
  {
    key: "race_role",
    label: "종족 × 직업 시너지",
    prompt: `종족과 직업의 조합 시너지 20개를 만들어라. 각 항목은 정확히 1개의 race와 1개의 role 조합 조건을 가진다(20개 모두 서로 다른 조합).
${VALID}
순수 JSON만 출력:
{ "items": [ { "id": "rr_01", "scope": "self", "category": "종족×직업", "name": "시너지명", "when": { "race": "드워프", "role": "도끼전사" }, "effect": { "armorPct": 20, "def": 2 }, "desc": "1줄 직관 효과", "flavor": "세계관 1줄" } ] }`,
  },
  {
    key: "pers_ethos",
    label: "성격 × 성향 시너지",
    prompt: `성격(personality)과 성향(ethos)의 조합 시너지 20개를 만들어라. 각 항목은 정확히 1개의 personality와 1개의 ethos 조합 조건을 가진다(20개 모두 서로 다른 조합).
${VALID}
순수 JSON만 출력:
{ "items": [ { "id": "pe_01", "scope": "self", "category": "성격×성향", "name": "시너지명", "when": { "personality": "헌신", "ethos": "여명" }, "effect": { "moraleStart": 8, "def": 1 }, "desc": "1줄 직관 효과", "flavor": "세계관 1줄" } ] }`,
  },
  {
    key: "talent_perk",
    label: "재능 × 퍽 각성 시너지",
    prompt: `재능(talent)과 퍽(perk)의 각성 시너지 20개를 만들어라. 각 항목은 정확히 1개의 talent와 1개의 perk 조합 조건을 가진다(20개 모두 서로 다른 조합).
${VALID}
순수 JSON만 출력:
{ "items": [ { "id": "tp_01", "scope": "self", "category": "재능×퍽", "name": "시너지명", "when": { "talent": "accuracy", "perk": "executioner" }, "effect": { "crit": 10, "dmgPct": 8 }, "desc": "1줄 직관 효과", "flavor": "세계관 1줄" } ] }`,
  },
  {
    key: "party_combo",
    label: "파티 조합 시너지",
    prompt: `파티 안에 특정 조합이 함께 편성되었을 때 아군 전체 또는 해당 유닛들에게 발동하는 파티 시너지 20개를 만들어라.
when.partyAll 배열에 2개의 조건 객체(예: [{"role":"선봉 기사"},{"role":"여명 성직자"}] 또는 [{"race":"오크"},{"race":"구마족"}] 또는 [{"ethos":"장부"},{"personality":"탐욕"}])를 넣어라. 20개 모두 서로 다른 조합.
${VALID}
순수 JSON만 출력:
{ "items": [ { "id": "pt_01", "scope": "party", "category": "파티 조합", "name": "시너지명", "when": { "partyAll": [ { "role": "선봉 기사" }, { "role": "여명 성직자" } ] }, "effect": { "def": 2, "moraleStart": 5 }, "desc": "1줄 직관 효과", "flavor": "세계관 1줄" } ] }`,
  },
  {
    key: "clash_tradeoff",
    label: "불화·트레이드오프 역시너지",
    prompt: `파티 내 성격/성향/종족 충돌로 인해 불이익과 강력한 보상이 동시에 생기는 트레이드오프 시너지 20개를 만들어라(다키스트 던전·CK3 맛).
when.partyAll 배열에 충돌하는 2개의 조건 객체(예: [{"ethos":"여명"},{"ethos":"심연"}] 또는 [{"personality":"오만"},{"personality":"의심"}] 또는 [{"race":"엘프"},{"race":"드워프"}])를 넣어라. effect에는 음수 1개와 양수 1~2개를 반드시 섞어라.
${VALID}
순수 JSON만 출력:
{ "items": [ { "id": "cl_01", "scope": "party", "category": "충돌·대가", "name": "시너지명", "when": { "partyAll": [ { "ethos": "여명" }, { "ethos": "심연" } ] }, "effect": { "moraleStart": -6, "crit": 8, "dmgPct": 10 }, "desc": "1줄 직관 효과", "flavor": "세계관 1줄" } ] }`,
  },
];

async function callLLM(provider, system, user) {
  const isDS = provider === "deepseek";
  const url = isDS ? "https://api.deepseek.com/chat/completions" : "https://api.openai.com/v1/chat/completions";
  const key = process.env[isDS ? "DEEPSEEK_API_KEY" : "OPENAI_API_KEY"];
  const model = process.env[isDS ? "DEEPSEEK_MODEL" : "OPENAI_MODEL"] || (isDS ? "deepseek-chat" : "gpt-4o-mini");
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model, temperature: 0.85, max_tokens: 8000, response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
  });
  if (!res.ok) throw new Error(`${provider} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const d = await res.json();
  const u = d.usage || { prompt_tokens: 0, completion_tokens: 0 };
  const cost = isDS ? (u.prompt_tokens / 1e6) * 0.27 + (u.completion_tokens / 1e6) * 1.10 : (u.prompt_tokens / 1e6) * 0.15 + (u.completion_tokens / 1e6) * 0.60;
  return { parsed: JSON.parse(d.choices[0].message.content), cost };
}

async function main() {
  loadEnv();
  const bible = existsSync(BIBLE_PATH) ? readFileSync(BIBLE_PATH, "utf8") : "";
  const sys = `너는 「심장을 벤 자」의 수석 시스템 디자이너다. 아래 정본 바이블과 정확한 키 규칙을 엄격히 따라라.\n\n${bible}`;
  console.log("100종 조합 시너지 매트릭스 생성 시작 (DeepSeek 초안 → OpenAI 검수, 5팩 병렬)...");
  const res = await Promise.all(PACKS.map(async (p) => {
    const draft = await callLLM("deepseek", sys, p.prompt);
    const polished = await callLLM("openai", sys, `아래 시너지 JSON의 한국어 이름·효과 설명·로어를 직관적이고 멋지게 다듬되, when 조건 키와 effect 숫자 키는 절대 바꾸지 말고 순수 JSON만 출력하라.\n\n${JSON.stringify(draft.parsed)}`);
    const items = polished.parsed.items || [];
    const cost = draft.cost + polished.cost;
    console.log(`✔ [${p.key}] ${p.label} ${items.length}건 (~$${cost.toFixed(4)})`);
    return { items, cost };
  }));
  const all = res.flatMap((r) => r.items);
  const totalCost = res.reduce((s, r) => s + r.cost, 0);
  mkdirSync(dirname(OUT_PATH), { recursive: true });
  writeFileSync(OUT_PATH, JSON.stringify({ total: all.length, items: all }, null, 2), "utf8");
  console.log(`\n=== 완료: 총 ${all.length}종 시너지 생성 → ${OUT_PATH} (총 예상 비용 ~$${totalCost.toFixed(4)}) ===`);
}

main().catch((e) => { console.error("오류:", e.message); process.exit(1); });
