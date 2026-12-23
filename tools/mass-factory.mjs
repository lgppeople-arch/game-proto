#!/usr/bin/env node
// 「심장을 벤 자」 2,050건 대규모 병렬 에셋 팩토리 (DeepSeek + OpenAI 분산 병렬 · 자동 체크포인트 · 중복 제거)
// 사용 예:
//   node tools/mass-factory.mjs                 # 전체 10개 카테고리 (~2,050건)
//   node tools/mass-factory.mjs --only items    # 특정 카테고리만 실행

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

const REGIONS_9 = ["북부 변경(발크라)", "서리 고원", "중부 평원(아르센·로웬)", "서부 대삼림(실바렌)", "서남 산맥(돌망치)", "동부 초원(잿빛 초원)", "남부 해안(메르카·유리탑)", "그늘골(녹셀)", "서쪽 군도(세레스)", "심연 경계(거울호 균열)"];

const CATEGORIES = [
  {
    key: "camp-events", label: "야영지·여정 사건", perShard: 20, nameField: "title",
    shards: REGIONS_9,
    prompt: (theme, n) => `지역/테마 [${theme}]에서 벌어지는 야영지·여정 선택지 사건 ${n}개를 만들어라. 각 사건은 완전히 다른 상황·인물·딜레마여야 하며 선택지 2~3개와 트레이드오프 효과를 포함하라.
순수 JSON만 출력: { "items": [ { "id": "ev_01", "title": "제목", "region": "${theme}", "text": "2문장 묘사", "choices": [ { "label": "선택지", "resultText": "1문장 결과", "effects": { "crowns": 0, "moraleAll": 0, "healAll": 0, "addCurse": false } } ] } ] }`,
  },
  {
    key: "whispers", label: "심장의 속삭임", perShard: 15, nameField: "whisper",
    shards: [
      "메네스(교만·해라체) - 1~2단계 유혹", "메네스(교만·해라체) - 3~5단계 지배",
      "타라크(분노·해라체) - 1~2단계 복수", "타라크(분노·해라체) - 3~5단계 학살",
      "아이하(체념·해라체) - 1~2단계 위로", "아이하(체념·해라체) - 3~5단계 포기",
      "오르마즈(굶주림·해라체) - 1~2단계 탐욕", "오르마즈(굶주림·해라체) - 3~5단계 포식",
      "카르나스(후회·하오체) - 1~2단계 경고", "카르나스(후회·하오체) - 3~5단계 진실"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 심장의 속삭임 [${theme}] 테마로 ${n}개를 만들어라. 합창(메네스·타라크·아이하·오르마즈)은 해라체, 카르나스만 하오체.
순수 JSON만 출력: { "items": [ { "id": "wh_01", "voice": "목소리주인", "stage": "타락단계", "situation": "상황 1줄", "whisper": "1~2문장 속삭임", "accept": { "label": "따른다", "effect": "효과", "corruption": 1, "dmgBonus": 0.15, "morale": -5 }, "reject": { "label": "떨쳐 낸다", "effect": "사기 +5", "corruption": 0, "dmgBonus": 0, "morale": 5 } } ] }`,
  },
  {
    key: "items", label: "무기·방어구·유물·소모품", perShard: 25, nameField: "name",
    shards: [
      "검·대검 무기군", "창·미늘창 무기군", "도끼·전투망치 무기군", "철퇴·성휘 지팡이 무기군", "활·석궁·투척 무기군",
      "수정 지팡이·마도구 무기군", "경갑·중갑·판금 몸통 갑옷", "두건·투구·가면 머리 방어구", "방패·고유 유물·반지", "연금 소모품·기름·감정 병·식량"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 카테고리의 아이템 ${n}종을 만들어라 (일반·희귀·고유 등급 고루 분배). 비투자 방어력(def), 갑옷 내구도(armor), 무게(weight), 가격(crowns), 직관적 효과와 1줄 로어 포함.
순수 JSON만 출력: { "items": [ { "id": "it_01", "category": "${theme}", "slot": "weapon|body|head|offhand|relic|consumable", "rarity": "일반|희귀|고유", "name": "이름", "armor": 0, "def": 0, "weight": 0, "crowns": 50, "effect": "효과 1줄", "lore": "로어 1줄" } ] }`,
  },
  {
    key: "perks", label: "공용 + 10직업 전용 퍽 트리", perShard: 20, nameField: "name",
    shards: [
      "공용 생존·방어 퍽", "공용 전술·기동·사기 퍽", "선봉 기사 전용 퍽", "도끼전사 전용 퍽", "창병 전용 퍽",
      "명사수 전용 퍽", "여명 성직자 전용 퍽", "유리탑 술사 전용 퍽", "그늘골 암살자·오크 전사 전용 퍽", "드워프 룬대장장이·실바렌 숲지기 전용 퍽"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 퍽 ${n}종을 만들어라 (티어 1~3 고루 분배, 서로 다른 빌드 시너지 유도).
순수 JSON만 출력: { "items": [ { "id": "pk_01", "class": "${theme}", "tier": 1, "type": "패시브|카드 추가|반응형", "name": "퍽 이름", "effect": "직관적 수치 효과 1줄", "synergy": "연계 빌드 1줄" } ] }`,
  },
  {
    key: "characters", label: "영웅·용병 캐릭터", perShard: 20, nameField: "name",
    shards: [
      "북부 발크라 출신 용병", "중부 아르센·여명교회 출신", "서남 산맥 드워프 출신", "동부 초원 오크 출신", "서부 대삼림 엘프 출신",
      "그늘골 구마족 출신", "남부 메르카 상인·용병 출신", "유리탑 학자·술사 출신", "서쪽 군도 뱃사람·해적 출신", "서리 고원 뼈 캐는 자·도적 출신"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 개성 있는 용병/영웅 캐릭터 ${n}명을 만들어라. 서로 겹치지 않는 이름·별명·성격·성향·결함·생활감 있는 대사 4종 포함.
순수 JSON만 출력: { "items": [ { "id": "ch_01", "originGroup": "${theme}", "role": "선봉 기사|도끼전사|창병|명사수|여명 성직자|유리탑 술사|암살자|룬대장장이", "race": "인간|드워프|오크|엘프|구마족", "personality": "냉정|충동|헌신|의심|탐욕|유쾌|오만|비관", "ethos": "여명|진흙|심연|혈맹|자유|장부", "epithet": "별명", "name": "이름", "flaw": "없음 또는 결함", "background": "1~2문장", "lines": { "start": "대사", "crit": "대사", "lowMorale": "대사", "camp": "대사" } } ] }`,
  },
  {
    key: "skills", label: "직관적 스킬·카드", perShard: 25, nameField: "name",
    shards: [
      "검술 기초·고급 스킬", "창술·방진 스킬", "도끼·둔기 파괴 스킬", "궁술·저격·덫 스킬", "여명 성직 치유·정화·축복 스킬",
      "유리탑 수정술·서리·화염 스킬", "암살·독·출혈·은신 스킬", "드워프 룬·갑옷 보강 스킬", "오크·엘프 종족 고유 스킬", "심장의 속삭임·타락·저주 카드"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 카드/스킬 ${n}종을 만들어라. 기초 스킬은 이름만 보고 1초 만에 이해되게 직관적으로, 특수 스킬은 전술적 변주를 넣어라.
순수 JSON만 출력: { "items": [ { "id": "sk_01", "school": "${theme}", "tier": "기초|특수|궁극|저주", "name": "스킬명", "kind": "attack|buff|control|heal|curse", "ap": 4, "fatigue": 10, "effect": "1줄 직관 효과", "upgradedEffect": "강화(+) 효과" } ] }`,
  },
  {
    key: "monsters", label: "몬스터 & 짜증 기믹", perShard: 20, nameField: "name",
    shards: [
      "산적단·탈영병·용병 경쟁단", "고르두의 망자 행렬·뼈족", "자하르·그롬 신마족 주력군", "모르그 짐승족·바엘 날개족", "이스카 그림자족·나흐마 역병군",
      "오염이 낳은 짐승·식물 마물", "땅에 붙은 민담·매듭 괴물", "회색 망토 심문단·광신도", "유리탑 실패작·수정 골렘", "서리 고원·심연 보스급 거대 마물"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 적 몬스터 ${n}종을 만들어라. 플레이어가 짜증나지만 대응하는 재미가 있는 고유 전술 기믹 + 대응법 + 사냥꾼 군힐드 1줄 메모 필수!
순수 JSON만 출력: { "items": [ { "id": "mon_01", "faction": "${theme}", "name": "적 이름", "rank": "일반|특수|정예|보스", "hp": 55, "accuracy": 58, "evasion": 12, "defense": 4, "annoyingGimmick": "짜증나는 고유 스킬/행동", "counterplay": "대응법", "hunterNote": "군힐드 메모 1줄" } ] }`,
  },
  {
    key: "regions", label: "아홉 지역 세부 거점·도시 & 상호작용", perShard: 15, nameField: "place",
    shards: REGIONS_9,
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 안의 세부 마을·요새·유적·던전·교역소 ${n}곳을 만들어라. 각 장소마다 고유 상호작용 2개와 특산 의뢰 포함.
순수 JSON만 출력: { "items": [ { "id": "reg_01", "region": "${theme}", "place": "장소명", "type": "도시|마을|요새|유적|던전|교역소", "atmosphere": "1줄 분위기", "interactions": [ { "name": "상호작용명", "cost": "비용", "effect": "효과" } ], "localContract": "대표 의뢰 1줄" } ] }`,
  },
  {
    key: "synergy-matrix", label: "6축 조합 시너지 매트릭스", perShard: 30, nameField: "name",
    shards: [
      "인간·드워프 종족×직업 조합", "오크·엘프·구마족 종족×직업 조합", "냉정·헌신·유쾌 성격×성향 조합", "충동·의심·탐욕·오만·비관 성격×성향 조합",
      "체력·적중·회피 재능×퍽 각성", "피로·주도권·사기 재능×퍽 각성", "전열·탱커·힐러 파티 조합 시너지", "원거리·마법·기동 파티 조합 시너지",
      "종족·성향 연대 파티 시너지", "성격·성향·종족 충돌 트레이드오프 역시너지"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 조합 시너지 ${n}종을 만들어라.
정확한 키만 사용: race("인간","드워프","오크","엘프","구마족"), role("선봉 기사","도끼전사","창병","명사수","여명 성직자","유리탑 술사"), personality("냉정","충동","헌신","의심","탐욕","유쾌","오만","비관"), ethos("여명","진흙","심연","혈맹","자유","장부"), talent("maxHp","accuracy","evasion","maxFatigue","initiative","morale"), perk("executioner","colossus","brawny","battleForged","rallyCry","feint").
scope는 "self"(when에 조건 객체) 또는 "party"(when.partyAll에 조건 객체 2개 배열).
순수 JSON만 출력: { "items": [ { "id": "sy_01", "scope": "self|party", "category": "${theme}", "name": "시너지명", "when": {}, "effect": { "acc": 0, "crit": 0, "dmgPct": 0, "def": 0, "eva": 0, "init": 0, "moraleStart": 0, "armorPct": 0, "piercePct": 0 }, "desc": "1줄 효과", "flavor": "1줄 서사" } ] }`,
  },
  {
    key: "traits-flaws", label: "특성·버릇·결함·영구 부상", perShard: 15, nameField: "name",
    shards: [
      "전투 공격 긍정 특성", "생존·방어·회복 긍정 특성", "정신·사기·리더십 긍정 특성", "출신·생활·경제 긍정 특성",
      "공포·광기·심연 부정 버릇", "전투 습관·성격 부정 버릇", "고용 시 선천 결함(등가 -6pt)", "전투 중 중상·영구 부상(머리·눈)",
      "전투 중 중상·영구 부상(팔·다리·흉부)", "각성·전설 희귀 기질"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] ${n}종을 만들어라. 스탯 가치(체력0.5/적중1.0/회피1.2/피로0.4/주도권0.4/사기0.6)를 고려해 균형 잡힌 수치와 서사를 넣어라.
순수 JSON만 출력: { "items": [ { "id": "tf_01", "group": "${theme}", "polarity": "긍정|부정|부상|각성", "name": "이름", "effect": "직관적 수치 효과 1줄", "trigger": "획득/발동 조건 1줄", "cure": "치료/제거 방법(해당 시)" } ] }`,
  },
];

async function callLLM(provider, system, user, retries = 2) {
  const isDS = provider === "deepseek";
  const url = isDS ? "https://api.deepseek.com/chat/completions" : "https://api.openai.com/v1/chat/completions";
  const key = process.env[isDS ? "DEEPSEEK_API_KEY" : "OPENAI_API_KEY"];
  const model = process.env[isDS ? "DEEPSEEK_MODEL" : "OPENAI_MODEL"] || (isDS ? "deepseek-chat" : "gpt-4o-mini");
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model, temperature: 0.9, max_tokens: 8000, response_format: { type: "json_object" },
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
        }),
      });
      if (!res.ok) throw new Error(`${provider} HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`);
      const d = await res.json();
      const u = d.usage || { prompt_tokens: 0, completion_tokens: 0 };
      const cost = isDS ? (u.prompt_tokens / 1e6) * 0.27 + (u.completion_tokens / 1e6) * 1.10 : (u.prompt_tokens / 1e6) * 0.15 + (u.completion_tokens / 1e6) * 0.60;
      const parsed = JSON.parse(d.choices[0].message.content);
      return { items: Array.isArray(parsed.items) ? parsed.items : [], cost };
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
}

async function runCategory(cat, sys) {
  const outPath = resolve(OUT_DIR, `${cat.key}.json`);
  let existing = [];
  if (existsSync(outPath)) {
    try { existing = JSON.parse(readFileSync(outPath, "utf8")).items || []; } catch {}
  }
  const seen = new Set(existing.map((x) => (x[cat.nameField] || x.name || x.title || "").trim()).filter(Boolean));
  let catCost = 0, added = 0;

  // 5개 샤드씩 병렬 처리 (짝수는 DeepSeek, 홀수는 OpenAI로 양쪽 API 균등·고속 분산!)
  for (let i = 0; i < cat.shards.length; i += 5) {
    const batch = cat.shards.slice(i, i + 5);
    const results = await Promise.all(batch.map((theme, j) => {
      const provider = (i + j) % 2 === 0 ? "deepseek" : "openai";
      return callLLM(provider, sys, cat.prompt(theme, cat.perShard)).then((r) => ({ ...r, theme, provider })).catch((e) => {
        console.error(`  [재시도 실패] ${cat.key}/${theme}: ${e.message}`);
        return { items: [], cost: 0, theme, provider };
      });
    }));
    for (const r of results) {
      catCost += r.cost;
      for (const it of r.items) {
        const nm = (it[cat.nameField] || it.name || it.title || "").trim();
        if (!nm || seen.has(nm)) continue;
        seen.add(nm);
        it.id = `${cat.key.slice(0, 3)}_${String(existing.length + 1).padStart(4, "0")}`;
        existing.push(it);
        added++;
      }
    }
    // 배치마다 체크포인트 저장
    writeFileSync(outPath, JSON.stringify({ category: cat.label, total: existing.length, items: existing }, null, 2), "utf8");
  }
  console.log(`✔ [${cat.key}] ${cat.label}: +${added}건 신규 → 총 ${existing.length}건 (~$${catCost.toFixed(4)})`);
  return { key: cat.key, total: existing.length, added, cost: catCost };
}

async function main() {
  loadEnv();
  mkdirSync(OUT_DIR, { recursive: true });
  const onlyIdx = process.argv.indexOf("--only");
  const only = onlyIdx >= 0 ? process.argv[onlyIdx + 1] : null;
  const targets = only ? CATEGORIES.filter((c) => c.key === only) : CATEGORIES;
  const bible = existsSync(BIBLE_PATH) ? readFileSync(BIBLE_PATH, "utf8") : "";
  const sys = `너는 다크 판타지 전술 로그라이크 RPG 「심장을 벤 자」의 수석 게임 디자이너다. 톤: 회색의 비극 + 작은 온기(진흙과 빵). 중복 없이 창의적이고 실전적인 JSON 에셋만 생성하라.\n\n${bible}`;

  console.log(`=== 대규모 에셋 팩토리 가동: ${targets.length}개 카테고리 (DeepSeek + OpenAI 동시 병렬 분산) ===`);
  const summary = [];
  for (const cat of targets) {
    summary.push(await runCategory(cat, sys));
  }
  const grandTotal = summary.reduce((s, x) => s + x.total, 0);
  const grandCost = summary.reduce((s, x) => s + x.cost, 0);
  console.log(`\n🎉 === 전체 완료: ${summary.length}개 카테고리, 총 ${grandTotal}건 에셋 확보, 총 예상 비용 ~$${grandCost.toFixed(4)} ===`);
}

main().catch((e) => { console.error("치명 오류:", e.message); process.exit(1); });
