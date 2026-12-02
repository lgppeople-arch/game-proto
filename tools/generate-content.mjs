#!/usr/bin/env node
// 「심장을 벤 자」 로컬 콘텐츠 대량 생성 파이프라인 (DeepSeek + OpenAI API)
// 사용 예:
//   node tools/generate-content.mjs --type camp-events --count 10 --provider both
//   node tools/generate-content.mjs --type whispers --count 10 --provider deepseek
//   node tools/generate-content.mjs --type merc-bios --count 12 --provider openai
//   node tools/generate-content.mjs --type camp-events --count 3 --dry-run

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENV_PATH = resolve(ROOT, ".env");
const BIBLE_PATH = resolve(ROOT, "docs/NARRATIVE_BIBLE_SUMMARY.md");
const OUT_DIR = resolve(ROOT, "content/generated");

// 1) .env 파일 로더 (외부 패키지 불필요)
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
  const args = { type: "camp-events", count: 5, provider: "both", dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--type") args.type = argv[++i];
    else if (a === "--count") args.count = Math.max(1, Math.min(50, Number(argv[++i] || 5)));
    else if (a === "--provider") args.provider = argv[++i]; // deepseek | openai | both
    else if (a === "--dry-run") args.dryRun = true;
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
    label: "야영지 모닥불 사건",
    instruction: (n) => `북부 변경 피난길 야영지(모닥불)에서 벌어지는 짧은 선택지 사건 ${n}개를 만들어라.
규칙:
- 톤: 회색의 비극에 작은 온기(진흙과 빵, 피난민, 굶주림, 오래된 풍습, 가벼운 유머). 설교 금지.
- 각 사건은 선택지 2~3개, 선택지마다 대가가 있거나 결과가 다름.
- 반드시 아래 JSON 형식만 출력 (마크다운 코드블록 없이 순수 JSON):
{
  "items": [
    {
      "id": "ev_01",
      "title": "짧은 사건 제목",
      "region": "북부 변경",
      "text": "2~3문장의 현장 묘사",
      "choices": [
        {
          "label": "선택지 버튼 문구",
          "resultText": "1~2문장 결과 묘사",
          "effects": { "crowns": 0, "moraleAll": 0, "healAll": 0, "addCurse": false }
        }
      ]
    }
  ]
}`,
    sample: {
      items: [
        {
          id: "ev_sample_01",
          title: "젖은 장작과 피난민의 수프",
          region: "북부 변경",
          text: "눈비가 그친 야영지 끝에서 피난민 노파가 덜 마른 솔가지로 불을 피우려 애쓴다. 솥 안에는 감자 두 알과 눈 녹인 물뿐이다.",
          choices: [
            { label: "우리 식량과 마른 장작을 나눈다 (크라운 -15)", resultText: "모닥불이 살아나자 동료들의 얼굴에도 온기가 돈다. 노파는 낡은 은단추 하나를 남기고 떠났다.", effects: { crowns: -15, moraleAll: 8, healAll: 6, addCurse: false } },
            { label: "우리 먹을 것도 빠듯하다. 못 본 척한다", resultText: "밤새 바람 소리만 길었다. 동료 하나가 말없이 자기 빵을 반으로 쪼갰다.", effects: { crowns: 0, moraleAll: -5, healAll: 0, addCurse: false } },
          ],
        },
      ],
    },
  },
  whispers: {
    label: "심장의 속삭임 선택지",
    instruction: (n) => `「심장을 벤 자」의 '심장의 속삭임' 이벤트 ${n}개를 만들어라.
다섯 목소리(메네스=교만, 타라크=분노·복수, 아이하=달콤한 체념, 오르마즈=굶주림, 카르나스=후회·진실·하오체)를 골고루 섞어라.
- 합창(4명의 왕)은 해라체, 카르나스만 하오체.
- 반드시 아래 JSON 형식만 출력:
{
  "items": [
    {
      "id": "wh_01",
      "voice": "카르나스",
      "situation": "전투 전 또는 야영 중 상황 한 줄",
      "whisper": "귓가에 들리는 1~2문장 속삭임",
      "accept": { "label": "따른다", "effect": "다음 전투 피해 +15%, 타락 +1", "corruption": 1, "dmgBonus": 0.15, "morale": -5 },
      "reject": { "label": "떨쳐 낸다", "effect": "사기 +5", "corruption": 0, "dmgBonus": 0, "morale": 5 }
    }
  ]
}`,
    sample: {
      items: [
        {
          id: "wh_sample_01",
          voice: "카르나스",
          situation: "회색 다리 앞, 마지막 피난 수레가 아직 강을 건너지 못했다.",
          whisper: "기다리시오. 다리를 지금 태우면 오늘 밤은 편하겠으나, 다음 달에 저 얼굴들이 다시 걸어올 것이오.",
          accept: { label: "수레를 기다린다", effect: "전투 시작 사기 +8", corruption: 0, dmgBonus: 0, morale: 8 },
          reject: { label: "먼저 다리를 끊는다", effect: "다음 전투 적 수 -1, 타락 +1", corruption: 1, dmgBonus: 0, morale: -6 },
        },
      ],
    },
  },
  "merc-bios": {
    label: "용병 배경·전투 대사",
    instruction: (n) => `「심장을 벤 자」 정석 6직업(선봉 기사, 도끼전사, 창병, 명사수, 여명 성직자, 유리탑 술사)의 용병 배경 및 짧은 전투 대사 ${n}개를 만들어라.
- 진흙과 빵 톤, 거창한 영웅담보다 생활감·상처·유머.
- 반드시 아래 JSON 형식만 출력:
{
  "items": [
    {
      "id": "bio_01",
      "role": "선봉 기사",
      "epithet": "별명",
      "name": "이름",
      "background": "2문장 출신 배경",
      "lines": { "start": "전투 시작 대사", "crit": "치명타 대사", "lowMorale": "사기 저하 대사" }
    }
  ]
}`,
    sample: {
      items: [
        {
          id: "bio_sample_01",
          role: "선봉 기사",
          epithet: "녹슨 방패",
          name: "고트",
          background: "벨그림 요새에서 급료가 석 달 밀린 뒤 도망쳐 나온 옛 하사. 방패 안쪽에 빚진 선술집 이름을 빼곡히 적어 두었다.",
          lines: { start: "방패 들어라. 죽으면 외상값도 못 갚는다.", crit: "갑옷 값 제대로 치렀군!", lowMorale: "…종소리가 너무 가까워." },
        },
      ],
    },
  },
};

async function callLLM(providerKey, systemPrompt, userPrompt) {
  const cfg = PROVIDERS[providerKey];
  const apiKey = process.env[cfg.keyEnv];
  if (!apiKey || apiKey.includes("여기에_")) {
    throw new Error(`${cfg.name} API 키가 없습니다. 프로젝트 루트의 .env 파일에 ${cfg.keyEnv} 를 넣어 주세요.`);
  }
  const model = process.env[cfg.modelEnv] || cfg.defaultModel;
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.8,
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

async function main() {
  loadEnv();
  const args = parseArgs(process.argv.slice(2));
  const schema = SCHEMAS[args.type];
  if (!schema) {
    console.error(`지원하지 않는 --type: ${args.type} (가능: ${Object.keys(SCHEMAS).join(", ")})`);
    process.exit(1);
  }
  const bible = existsSync(BIBLE_PATH) ? readFileSync(BIBLE_PATH, "utf8") : "";
  const systemPrompt = `너는 다크 판타지 전술 RPG 「심장을 벤 자」의 수석 시나리오 작가다. 아래 정본 서사 바이블 요약을 엄격히 따른다.\n\n${bible}`;
  mkdirSync(OUT_DIR, { recursive: true });
  const outPath = resolve(OUT_DIR, `${args.type}.json`);

  if (args.dryRun) {
    writeFileSync(outPath, JSON.stringify(schema.sample, null, 2), "utf8");
    console.log(`[DRY-RUN] ${schema.label} 샘플 생성 완료 → ${outPath} (${schema.sample.items.length}건)`);
    return;
  }

  let totalCost = 0;
  let resultJson;

  if (args.provider === "both") {
    console.log(`1단계: DeepSeek으로 ${schema.label} ${args.count}건 초안 생성 중...`);
    const draft = await callLLM("deepseek", systemPrompt, schema.instruction(args.count));
    totalCost += draft.cost;
    console.log(`  DeepSeek 완료 (${draft.model}, tokens ${draft.usage.prompt_tokens}/${draft.usage.completion_tokens}, ~$${draft.cost.toFixed(5)})`);

    console.log(`2단계: OpenAI로 한국어 문체 다듬기 및 JSON 검수 중...`);
    const polishPrompt = `아래 초안 JSON을 「심장을 벤 자」의 '회색의 비극 + 작은 온기' 톤에 맞게 한국어 문장을 매끄럽고 날카롭게 다듬어라. 구조(키 이름)와 항목 개수는 그대로 유지하고 순수 JSON만 출력하라.\n\n${JSON.stringify(draft.parsed)}`;
    const polished = await callLLM("openai", systemPrompt, polishPrompt);
    totalCost += polished.cost;
    console.log(`  OpenAI 완료 (${polished.model}, tokens ${polished.usage.prompt_tokens}/${polished.usage.completion_tokens}, ~$${polished.cost.toFixed(5)})`);
    resultJson = polished.parsed;
  } else {
    console.log(`${PROVIDERS[args.provider].name}로 ${schema.label} ${args.count}건 생성 중...`);
    const res = await callLLM(args.provider, systemPrompt, schema.instruction(args.count));
    totalCost += res.cost;
    console.log(`  완료 (${res.model}, tokens ${res.usage.prompt_tokens}/${res.usage.completion_tokens}, ~$${res.cost.toFixed(5)})`);
    resultJson = res.parsed;
  }

  writeFileSync(outPath, JSON.stringify(resultJson, null, 2), "utf8");
  console.log(`저장 완료: ${outPath} (${resultJson.items?.length || 0}건, 총 예상 비용 ~$${totalCost.toFixed(5)})`);
}

main().catch((err) => {
  console.error("오류:", err.message);
  process.exit(1);
});
