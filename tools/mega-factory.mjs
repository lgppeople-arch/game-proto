#!/usr/bin/env node
// 「심장을 벤 자」 초대규모 22카테고리 에셋 팩토리 (DeepSeek + OpenAI 병렬 분산 · 프로바이더별 $3.90 하드캡 · 체크포인트 자동 저장)
// 사용: node tools/mega-factory.mjs [--ds-cap 3.90] [--oai-cap 3.90]

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENV_PATH = resolve(ROOT, ".env");
const BIBLE_PATH = resolve(ROOT, "docs/NARRATIVE_BIBLE_SUMMARY.md");
const OUT_DIR = resolve(ROOT, "content/assets");
const REPORT_PATH = resolve(OUT_DIR, "_factory_report.json");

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

function argNum(flag, def) {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? Number(process.argv[i + 1]) : def;
}

const DS_CAP = argNum("--ds-cap", 3.90);
const OAI_CAP = argNum("--oai-cap", 3.90);

const budget = {
  deepseek: { spent: 0, calls: 0, tokensIn: 0, tokensOut: 0, cap: DS_CAP },
  openai:   { spent: 0, calls: 0, tokensIn: 0, tokensOut: 0, cap: OAI_CAP },
};

const REGIONS = [
  "북부 변경(발크라)", "서리 고원", "중부 평원(아르센·로웬)", "서부 대삼림(실바렌)",
  "서남 산맥(돌망치)", "동부 초원(잿빛 초원)", "남부 해안(메르카·유리탑)",
  "그늘골(녹셀)", "서쪽 군도(세레스)", "심연 경계(거울호 균열)"
];

// 22개 디아블로2 × 배틀브라더스 × 다키스트던전 × 슬더스 초대형 에셋 카테고리
const CATEGORIES = [
  {
    key: "weapons-diablo", label: "디아블로2급 무기 대백과 (일반/희귀/유니크/세트/룬워드)", perShard: 24, nameField: "name", preferOAI: true,
    shards: [
      "한손검·장검 (일반~유니크)", "양손 대검·처형검 (일반~유니크)", "한손·양손 전투도끼 (일반~유니크)",
      "전투망치·철퇴·모닝스타 (일반~유니크)", "장창·미늘창·파이크 (일반~유니크)", "단검·암살검·투척단검 (일반~유니크)",
      "장궁·합성궁·전쟁활 (일반~유니크)", "경석궁·중석궁·연발석궁 (일반~유니크)", "수정 지팡이·원소 마법봉 (일반~유니크)",
      "성휘 홀·마도서·심연 촉매 (일반~유니크)", "전설 유니크 무기 — 북부·서리·산맥 비보", "전설 유니크 무기 — 심연·유리탑·고대왕 유물"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 디아블로2급 [${theme}] 무기 ${n}종을 만들어라. 일반/마법/희귀/유니크 등급을 고루 섞고, 소켓 수(0~3), 피해 범위, 명중/치명/관통/갑옷파괴 배율, 무게, AP, 고유 특수효과(유니크는 빌드 변경급)와 1줄 로어를 포함하라.
순수 JSON만 출력: { "items": [ { "id": "wp_01", "group": "${theme}", "weaponClass": "sword|greatsword|axe|mace|spear|dagger|bow|crossbow|staff|catalyst", "rarity": "일반|마법|희귀|유니크", "tier": 1, "name": "무기명", "hands": 1, "dmg": [10, 15], "ap": 4, "acc": 5, "crit": 10, "pierce": 0.25, "armorMult": 1.0, "weight": 4, "sockets": 1, "crowns": 120, "specialEffect": "고유 효과 1줄", "lore": "로어 1줄" } ] }`
  },
  {
    key: "armors-relics", label: "방어구·투구·방패·유물·보석/룬", perShard: 24, nameField: "name",
    shards: [
      "경갑·가죽·숲지기 갑옷", "사슬·비늘 중급 갑옷", "강철·드워프 판금 중갑", "유리탑·성직자 로브·예복",
      "두건·투구·가면·왕관", "소형·중형·대형 타워 방패", "반지·목걸이·성물 유물", "심연·고대왕 저주 유물 (하이리스크)",
      "무기·갑옷 장착용 수정 보석", "드워프·고대어 룬 스톤"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 장비/유물/소켓 아이템 ${n}종을 만들어라. 비투자 방어력(def), 갑옷 내구도(armor), 무게, 특수 패시브, 소켓 수(해당 시)와 로어를 포함하라.
순수 JSON만 출력: { "items": [ { "id": "ar_01", "group": "${theme}", "slot": "body|head|offhand|relic|socket", "rarity": "일반|희귀|유니크", "name": "이름", "armor": 20, "def": 3, "weight": 5, "sockets": 0, "crowns": 90, "bonus": { "hp": 0, "acc": 0, "eva": 0, "crit": 0, "morale": 0 }, "specialEffect": "효과 1줄", "lore": "로어 1줄" } ] }`
  },
  {
    key: "item-affixes", label: "디아블로2식 접두사·접미사 (무기/방어구/유물)", perShard: 30, nameField: "name",
    shards: [
      "무기 공격·피해·치명 접두사", "무기 속성·출혈·독·관통 접두사", "무기 속도·AP·흡혈 접미사",
      "방어구 방어·내구·경량 접두사", "방어구 저항·반사·회복 접미사", "유물·장신구 사기·지휘·경험치 접두사",
      "유물·장신구 덱·드로우·시너지 접미사", "저주받은 심연 접두사·접미사 (강력+대가)"
    ],
    prompt: (theme, n) => `디아블로2처럼 장비에 무작위로 붙는 [${theme}] ${n}종을 만들어라. 장비 이름 앞에 붙는 접두사 또는 뒤에 붙는 접미사로, 티어 1~3 수치 범위와 전술적 용도를 명확히 적어라.
순수 JSON만 출력: { "items": [ { "id": "af_01", "group": "${theme}", "position": "prefix|suffix", "appliesTo": ["weapon", "body", "head", "offhand", "relic"], "name": "접사명(예: 잔혹한 / 흡혈의)", "tier": 1, "effect": "직관적 효과 1줄", "valuesByTier": ["+4%", "+8%", "+12%"], "drawback": "없음 또는 대가" } ] }`
  },
  {
    key: "item-sets-runewords", label: "세트 아이템 & 룬워드 조합식", perShard: 16, nameField: "name", preferOAI: true,
    shards: [
      "전선 기사·방진 탱커 세트 (3~4피스)", "광전사·도끼·학살자 세트 (3~4피스)", "명사수·숲지기·추적자 세트 (3~4피스)",
      "여명 성직자·유리탑 술사 세트 (3~4피스)", "심연·구마족·암살자 세트 (3~4피스)", "무기용 2~3소켓 룬워드 조합식",
      "갑옷·방패용 2~3소켓 룬워드 조합식", "전설급 3소켓 유물 룬워드"
    ],
    prompt: (theme, n) => `디아블로2 감성의 [${theme}] ${n}종을 만들어라. 세트는 2피스/3피스/풀세트 보너스를, 룬워드는 필요한 룬 순서와 완성 시 부여되는 게임 체인저급 능력을 포함하라.
순수 JSON만 출력: { "items": [ { "id": "sr_01", "group": "${theme}", "type": "set|runeword", "name": "세트/룬워드명", "piecesOrRunes": ["부위/룬1", "부위/룬2", "부위/룬3"], "bonuses": ["2단계 효과", "3단계 효과", "완성 효과"], "playstyle": "추천 빌드 1줄", "lore": "전설 1줄" } ] }`
  },
  {
    key: "action-trees", label: "직업별 스킬트리(액션트리) & 콤보 카드", perShard: 22, nameField: "name", preferOAI: true,
    shards: [
      "선봉 기사 액션트리 (기초→방패반격→성광진형→궁극)", "도끼전사 액션트리 (기초→갑옷파쇄→광역학살→궁극)",
      "창병 액션트리 (기초→장창견제→관통돌진→궁극)", "명사수 액션트리 (기초→표식저격→화살비→궁극)",
      "여명 성직자 액션트리 (기초→치유정화→심판광역→궁극)", "유리탑 술사 액션트리 (기초→원소공명→대폭발→궁극)",
      "암살자·척후 액션트리 (출혈·독·은신·배후강타)", "드워프 룬대장장이 액션트리 (룬각인·갑옷수리·충격파)",
      "오크 혈맹전사·엘프 숲지기 액션트리", "콤보 아키타입 공용 액션 (드로우·AP환급·버리기 시너지)"
    ],
    prompt: (theme, n) => `슬레이 더 스파이어 × 엑스컴2 감성으로 [${theme}] 스킬/액션 카드 ${n}종을 만들어라. 기초(단순 직관) → 심화 → 광역(AoE) → 궁극으로 이어지는 선행 노드(prereq)와 콤보 시너지를 명시하라.
순수 JSON만 출력: { "items": [ { "id": "at_01", "tree": "${theme}", "tier": "기초|심화|광역|궁극", "prereq": "선행 스킬명 또는 없음", "name": "스킬명", "kind": "attack|aoe|buff|control|heal", "aoeShape": "none|cleave|blast|nova|line", "ap": 4, "fatigue": 10, "effect": "직관적 효과 1줄", "upgradedEffect": "강화(+) 효과", "comboTag": "출혈|방어비례|광역|드로우|표식|사기|관통" } ] }`
  },
  {
    key: "monsters-expanded", label: "몬스터 & 보스 대확장 (지역별 생태계)", perShard: 22, nameField: "name",
    shards: [
      "북부 변경 — 산적·탈영병·폭탄병·용병단", "서리 고원 — 고르두 망자·해골 사술사·뼈 거인",
      "중부 평원 — 회색 망토 심문단·광신도·이단사냥꾼", "서부 대삼림 — 오염된 짐승·가시 정령·광기 드루이드",
      "서남 산맥 — 지하 트롤·골렘·타락한 드워프 기계병", "동부 초원 — 잿빛 약탈 기수·전쟁 늑대·주술사",
      "남부 해안 — 유리탑 실패작·수정 키메라·해적단", "그늘골 — 그림자 암살자·혈족 추격자·공허 마술사",
      "심연 경계 — 자하르·그롬·나흐마 신마족 정예 군단", "월드 보스 — 아홉 지역 최강 보스 & 페이즈 패턴"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 몬스터/보스 ${n}종을 만들어라. 일반/특수/정예/보스 등급과 짜증나지만 전술적 파훼법이 있는 고유 스킬(광역·밀치기·당기기·저주·소환·표식 등), 행동 의도 예고 문구, 사냥꾼 군힐드 메모를 포함하라.
순수 JSON만 출력: { "items": [ { "id": "mx_01", "region": "${theme}", "name": "몬스터명", "rank": "일반|특수|정예|보스", "role": "돌격|원거리|광역|지원|암살|탱커|보스", "hp": 80, "armor": 24, "def": 4, "acc": 66, "eva": 12, "signatureSkill": "고유 스킬명 및 효과", "intentTelegraph": "행동 예고 1줄", "counterplay": "대응법 1줄", "hunterNote": "군힐드 메모 1줄" } ] }`
  },
  {
    key: "elite-affixes", label: "디아블로2식 엘리트 몹 변이 접두사", perShard: 25, nameField: "name", preferOAI: true,
    shards: [
      "공격·광폭·치명·분쇄 엘리트 변이", "방어·철갑·재생·피해반사 엘리트 변이",
      "원소·화염강화·냉기장막·번개방출 엘리트 변이", "정신·저주오라·사기붕괴·공포전염 엘리트 변이",
      "기동·순간이동·분신·소환·사망폭발 엘리트 변이", "심연 최상위 보스급 복합 변이"
    ],
    prompt: (theme, n) => `디아블로2의 엘리트 몬스터 접두사처럼 적에게 붙어 전투 양상을 완전히 뒤바꾸는 [${theme}] ${n}종을 만들어라. 시각적 표시, 발동 기믹, 파훼법, 처치 시 추가 보상 보너스를 포함하라.
순수 JSON만 출력: { "items": [ { "id": "ea_01", "group": "${theme}", "name": "엘리트 접두사명", "minDifficulty": "일반|베테랑|악몽|심연", "visualCue": "시각 표시 1줄", "effect": "전투 기믹 효과 1줄", "counterplay": "파훼법 1줄", "lootBonus": "추가 전리품 보너스" } ] }`
  },
  {
    key: "difficulty-tiers", label: "난이도별 몬스터 변형 & 규칙 차이", perShard: 15, nameField: "name",
    shards: [
      "일반 난이도 (피난길) — 적 구성·규칙·보상", "베테랑 난이도 (피의 겨울) — 적 강화·엘리트 규칙",
      "악몽 난이도 (꺼진 여명) — 이중 접두사·저주·점사 AI", "심연 난이도 (심장의 왕좌) — 극한 변이·보스 페이즈",
      "난이도별 특수 도전 모디파이어 (해골 깃발/서약)"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 난이도 및 도전 규칙 변형 ${n}종을 만들어라. 난이도에 따른 몬스터 HP/명중/방어 배율, 엘리트 접두사 수, 적 AI 점사 패턴, 신규 스킬 해금, 전리품 희귀도 보너스를 구체적으로 설계하라.
순수 JSON만 출력: { "items": [ { "id": "df_01", "tier": "${theme}", "name": "난이도/모디파이어명", "enemyHpMult": 1.25, "enemyAccBonus": 5, "enemyDefBonus": 2, "eliteAffixCount": 2, "aiBehavior": "적 AI 변화 1줄", "newEnemyMechanics": "난이도 전용 적 기믹 1줄", "rewardMult": "크라운/희귀도 보상 배율" } ] }`
  },
  {
    key: "npcs", label: "NPC 대백과 (상인·대장장이·길드장·방랑자·성직자)", perShard: 20, nameField: "name", preferOAI: true,
    shards: [
      "대장장이·방어구 장인·룬 세공사", "무기상·잡화상·암시장 밀수업자",
      "여관주인·용병 소개소장·정보상", "여명교회 성직자·이단심문관·치유사",
      "유리탑 학자·연금술사·점술가", "영주·성주·정규군 장교·세력 대표",
      "수상한 방랑자·구마족 중개인·고대 유물 수집가", "피난민 대표·전쟁 고아·은퇴한 전설 용병"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 세계관에 살아 숨 쉬는 [${theme}] NPC ${n}명을 만들어라. 각 NPC의 거점 지역, 성격, 제공 서비스(거래/수리/의뢰/정보/훈련), 호감도 최대 시 보상, 대표 대사 2줄, 숨겨진 비밀 1줄을 포함하라.
순수 JSON만 출력: { "items": [ { "id": "npc_01", "roleGroup": "${theme}", "name": "NPC 이름", "title": "호칭", "region": "거점 지역", "personality": "성격", "services": ["서비스1", "서비스2"], "trustReward": "신뢰 MAX 보상 1줄", "dialogue": ["첫인사 대사", "핵심 대사"], "secret": "숨겨진 비밀 1줄" } ] }`
  },
  {
    key: "quests", label: "메인·사이드·현상금·호위·토벌 퀘스트", perShard: 20, nameField: "title", preferOAI: true,
    shards: [
      "메인 스토리 원정 퀘스트 (1~3막)", "현상금 사냥·엘리트 토벌 의뢰",
      "피난민·상단 호위 및 방어 의뢰", "고대 유적·던전 탐사 및 유물 회수",
      "세력 간 암투·첩보·배신 분기 퀘스트", "동료 개인 서사·충성도 퀘스트",
      "심장의 속삭임·타락 유혹 금기 퀘스트", "지역별 긴급 위기·재난 대응 퀘스트"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 퀘스트 ${n}종을 만들어라. 의뢰인, 지역, 난이도, 단계별 진행, 도덕적 분기 선택지 2개(각각 다른 보상과 평판/타락 결과), 최종 전리품을 포함하라.
순수 JSON만 출력: { "items": [ { "id": "qs_01", "category": "${theme}", "title": "퀘스트명", "giver": "의뢰인", "region": "지역", "difficulty": "일반|어려움|극악", "summary": "줄거리 2문장", "objectives": ["목표1", "목표2"], "branches": [ { "choice": "선택지 A", "outcome": "결과 및 보상" }, { "choice": "선택지 B", "outcome": "결과 및 보상" } ], "rewards": { "crowns": 150, "xp": 120, "item": "보상 아이템/유물" } } ] }`
  },
  {
    key: "terrains-hazards", label: "전술 지형·장애물·위험 타일·날씨", perShard: 20, nameField: "name",
    shards: [
      "기본·고지대·엄폐 전술 지형", "이동 불가 장애물·파괴 가능 엄폐물",
      "화염·독안개·빙판·늪지 위험 타일", "신성·심연·수정 공명 특수 마력 타일",
      "전장 날씨·시간대·환경 재난 효과"
    ],
    prompt: (theme, n) => `전술 육각 맵을 입체적으로 만드는 [${theme}] ${n}종을 만들어라. 이동 비용, 피로, 명중/회피/방어 보정, 턴 시작/종료 시 효과, 파괴/상호작용 방법을 명확히 적어라.
순수 JSON만 출력: { "items": [ { "id": "tr_01", "group": "${theme}", "name": "지형/효과명", "moveCost": 3, "fatigue": 2, "accMod": 0, "evaMod": 0, "defMod": 0, "passable": true, "turnEffect": "턴 효과 1줄", "interaction": "전술 활용/상호작용 1줄" } ] }`
  },
  {
    key: "synergies-refined", label: "희소 고밀도 시너지 (발동 조건 엄격화 + 상세 설명)", perShard: 24, nameField: "name", preferOAI: true,
    shards: [
      "3축 개인 각성 시너지 (종족+직업+성격)", "3축 신념 각성 시너지 (직업+성향+재능)",
      "4축 전설 각성 시너지 (종족+직업+성격+성향 — 극희소)", "파티 3인 전술 진형 시너지 (엄격한 조합)",
      "파티 종족·성향 연대 희소 시너지", "고위험 역시너지·갈등 (강한 보상 + 뚜렷한 대가)"
    ],
    prompt: (theme, n) => `시너지가 남발되지 않도록 **최소 3개 이상 조건이 동시에 맞아야 발동하는 희소 시너지** [${theme}] ${n}종을 만들어라.
정확한 키 사용: race("인간","드워프","오크","엘프","구마족"), role("선봉 기사","도끼전사","창병","명사수","여명 성직자","유리탑 술사"), personality("냉정","충동","헌신","의심","탐욕","유쾌","오만","비관"), ethos("여명","진흙","심연","혈맹","자유","장부"), talent("maxHp","accuracy","evasion","maxFatigue","initiative","morale").
특히 **왜 이 조합이 시너지를 내는지 상세 설명(detailedDesc)**과 **발동 조건 요약(conditionText)**을 풍성하게 써라!
순수 JSON만 출력: { "items": [ { "id": "sr_01", "scope": "self|party", "rarity": "희귀|영웅|전설", "category": "${theme}", "name": "시너지명", "when": {}, "conditionText": "발동 조건 1줄 요약", "effect": { "acc": 0, "crit": 0, "dmgPct": 0, "def": 0, "eva": 0, "init": 0, "moraleStart": 0 }, "detailedDesc": "수치와 전술적 의미를 포함한 2문장 상세 설명", "flavor": "세계관 서사 1줄" } ] }`
  },
  {
    key: "personalities-ethos", label: "성격·성향 확장 카탈로그", perShard: 20, nameField: "name",
    shards: [
      "이성·전략·냉철 계열 성격", "열정·광기·충동·투쟁 계열 성격",
      "헌신·신앙·동료애·명예 계열 성격", "생존·탐욕·의심·냉소 계열 성격",
      "질서·여명·장부·혈맹 계열 성향", "혼돈·심연·자유·진흙·야생 계열 성향"
    ],
    prompt: (theme, n) => `캐릭터가 '하나의 세계'처럼 느껴지게 만드는 [${theme}] ${n}종을 만들어라. 전투 패시브, 사기 변동 특성, 야영지 이벤트 반응, 충돌/친화 성격, 전용 퍽 1개, 대표 어록을 포함하라.
순수 JSON만 출력: { "items": [ { "id": "pe_01", "axis": "personality|ethos", "group": "${theme}", "name": "성격/성향명", "combatTrait": "전투 특성 1줄", "moraleBehavior": "사기 반응 1줄", "campBehavior": "야영지 행동 1줄", "clashWith": "충돌하는 성격/성향", "exclusivePerk": "전용 퍽 1줄", "quote": "대표 대사 1줄" } ] }`
  },
  {
    key: "races-talents", label: "종족 확장 & 재능 특성 대백과", perShard: 20, nameField: "name",
    shards: [
      "인간·드워프·오크 세부 혈통·부족 아종", "엘프·구마족·혼혈·변이 아종",
      "전투·무기·신체 천부적 재능 특성", "마법·수정·신성·심연 감응 재능 특성",
      "지휘·전술·생존·야영지 생활 재능 특성", "희귀 각성·전설 혈통 재능 특성"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] ${n}종을 만들어라. 종족/아종 또는 재능 특성의 고유 스탯 보정, 해금되는 성좌 노드 방향, 세계관 배경을 포함하라.
순수 JSON만 출력: { "items": [ { "id": "rt_01", "kind": "subrace|talent", "group": "${theme}", "name": "이름", "statMod": "스탯 보정 1줄", "passive": "고유 패시브 1줄", "perkBranch": "추천 성좌 방향", "lore": "배경 1줄" } ] }`
  },
  {
    key: "roster-archetypes", label: "4계층 아군 (정규군·용병·동료·영웅/용사)", perShard: 20, nameField: "name", preferOAI: true,
    shards: [
      "일반 정규군 병과 (발크라 보병·궁병·창병·수비대)", "정규군 정예 병과 (왕실 근위대·공성병·기병)",
      "자유 용병 아키타입 (각 지역 고용 가능 용병)", "네임드 동료 — 전열·근접 핵심 영웅",
      "네임드 동료 — 원거리·마법·성직 핵심 영웅", "주인공급 용사(영웅) 클래스 & 기원 스토리"
    ],
    prompt: (theme, n) => `「심장을 벤 자」의 4계층 병력 구조(정규군 / 용병 / 네임드 동료 / 영웅·용사) 중 [${theme}] ${n}종을 만들어라. 계층별 유지비/고용비, 지휘 스킬 보유 여부, 고유 패시브, 시작 장비, 서사를 포함하라.
순수 JSON만 출력: { "items": [ { "id": "ra_01", "tier": "regular|mercenary|companion|hero", "group": "${theme}", "name": "이름/병과명", "role": "직업", "hireCost": 60, "upkeep": 8, "passive": "고유 패시브 1줄", "commandSkill": "지휘 스킬(동료/영웅만, 없으면 없음)", "startingGear": "초기 장비", "story": "서사 2문장" } ] }`
  },
  {
    key: "command-skills", label: "XCOM2식 지휘 스킬 & 협동 전술", perShard: 20, nameField: "name",
    shards: [
      "용사(영웅) 전용 광역 오라·돌격 지휘 스킬", "용사(영웅) 전용 턴/AP 조작·재배치 지휘 스킬",
      "동료 전용 2인 협공·지원 지휘 스킬", "정규군 장교·기수 전용 진형 지휘 스킬"
    ],
    prompt: (theme, n) => `엑스컴2의 지휘/유대 스킬 감성으로 [${theme}] ${n}종을 만들어라. 전투당 사용 횟수, AP 비용, 사거리, 전세를 뒤집는 전술적 효과를 명확히 적어라.
순수 JSON만 출력: { "items": [ { "id": "cs_01", "tier": "hero|companion|officer", "group": "${theme}", "name": "지휘 스킬명", "ap": 2, "usesPerBattle": 1, "range": 4, "target": "ally|aura|enemy", "effect": "전술 효과 1줄", "tacticalUse": "최적 사용 타이밍 1줄" } ] }`
  },
  {
    key: "injuries-curses-quirks", label: "부상·트라우마·심연 저주·기벽", perShard: 20, nameField: "name",
    shards: [
      "전투 중 일시적 중상 (열상·골절·뇌진탕·화상)", "영구 부상·흉터 (외눈·절뚝임·폐 손상 — 트레이드오프)",
      "정신 붕괴·트라우마·공포증 (다키스트 던전식)", "심장의 속삭임 심연 저주 카드 & 타락 변이",
      "용병단 생활 기벽·버릇 (긍정/부정 혼합)"
    ],
    prompt: (theme, n) => `다키스트 던전 × 배틀 브라더스 감성의 [${theme}] ${n}종을 만들어라. 발동 조건, 전투 패널티(또는 숨겨진 장점), 치료/정화 방법과 비용, 서사 묘사를 포함하라.
순수 JSON만 출력: { "items": [ { "id": "ic_01", "group": "${theme}", "severity": "일시|영구|저주|기벽", "name": "이름", "effect": "수치 효과 1줄", "trigger": "발생 조건 1줄", "cure": "치료/해제 방법", "flavor": "묘사 1줄" } ] }`
  },
  {
    key: "camp-upgrades-doctrines", label: "야영지 시설 업그레이드 & 용병단 교리", perShard: 20, nameField: "name",
    shards: [
      "야영지 시설 — 대장간·병기고·룬 작업대", "야영지 시설 — 의무막사·성소·훈련장·감시탑",
      "용병단 교리(Doctrine) — 공격·기동·약탈 특화", "용병단 교리(Doctrine) — 방어·생존·사기·경제 특화"
    ],
    prompt: (theme, n) => `용병단 전체를 성장시키는 [${theme}] ${n}종을 만들어라. 건설/채택 비용, 단계별 효과, 트레이드오프(교리의 경우)를 포함하라.
순수 JSON만 출력: { "items": [ { "id": "cu_01", "type": "facility|doctrine", "group": "${theme}", "name": "이름", "cost": 120, "benefit": "핵심 효과 1줄", "drawback": "없음 또는 단점", "upgradePath": "상위 단계 효과 1줄" } ] }`
  },
  {
    key: "factions-cities", label: "세력 평판·도시 시설·암시장", perShard: 18, nameField: "name",
    shards: [
      "발크라 북부·여명교회·드워프 길드 세력", "실바렌 엘프·오크 혈맹·메르카 상인연합 세력",
      "유리탑 학파·그늘골 구마족·자유 용병길드 세력", "암시장·밀수 조직·심연 이교도 세력"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 [${theme}] 세력 및 주요 도시 거점 ${n}종을 만들어라. 우호/동맹 시 해금되는 전용 장비·용병, 적대 시 습격 부대, 고유 시장 특성을 포함하라.
순수 JSON만 출력: { "items": [ { "id": "fc_01", "group": "${theme}", "name": "세력/도시명", "region": "지역", "alliedPerk": "동맹 혜택 1줄", "hostileThreat": "적대 시 위협 1줄", "specialty": "특산품/고유 병종 1줄", "lore": "배경 1줄" } ] }`
  },
  {
    key: "battle-events-ambushes", label: "전투 중 돌발 이벤트·매복·기상 급변", perShard: 20, nameField: "title",
    shards: [
      "적 증원·측면 매복·함정 발동 이벤트", "제3세력 난입·야생 마물 출현 이벤트",
      "전장 기상 급변·화재·붕괴 이벤트", "아군 지원군·피난민 구출·전장 유물 발견 이벤트"
    ],
    prompt: (theme, n) => `전투 도중 특정 라운드에 터져 판도를 흔드는 [${theme}] ${n}종을 만들어라. 발동 조건, 전장 변화, 플레이어 대응 선택지 또는 보상을 포함하라.
순수 JSON만 출력: { "items": [ { "id": "be_01", "group": "${theme}", "title": "사건명", "triggerRound": "3~6라운드 등", "effect": "전장 변화 1줄", "counterplay": "대응 전략 1줄", "bonusReward": "극복 시 보상 1줄" } ] }`
  },
  {
    key: "consumables-alchemy", label: "전투 소모품·연금 물약·무기 기름·투척 폭탄", perShard: 22, nameField: "name",
    shards: [
      "체력·피로·사기 회복 물약 및 응급 도구", "무기 도포용 독·화염·성수·관통 기름",
      "투척용 화염병·연막탄·섬광탄·산성병", "전술 나팔·깃발·마법 스크롤·심연 촉매"
    ],
    prompt: (theme, n) => `전투 중 AP를 써서 판을 뒤집는 [${theme}] ${n}종을 만들어라. AP 비용, 가격, 지속 턴, 직관적 효과와 조합 활용법을 적어라.
순수 JSON만 출력: { "items": [ { "id": "cn_01", "group": "${theme}", "name": "소모품명", "rarity": "일반|희귀|유니크", "ap": 2, "crowns": 35, "effect": "직관적 효과 1줄", "comboTip": "활용 팁 1줄" } ] }`
  },
  {
    key: "lore-codex", label: "세계관 도감·연대기·전설 비화", perShard: 20, nameField: "title",
    shards: [
      "고대 다섯 왕과 심장을 벤 날의 진실", "아홉 지역의 민담·금기·전쟁사",
      "전설 무기·유물 탄생 비화", "사냥꾼 군힐드의 마물 해부 도감"
    ],
    prompt: (theme, n) => `「심장을 벤 자」 게임 내 도감(Codex)에 수록될 [${theme}] 항목 ${n}편을 만들어라. 해금 조건, 3문장 이내의 묵직한 다크 판타지 문체, 게임플레이 힌트 1줄을 포함하라.
순수 JSON만 출력: { "items": [ { "id": "lc_01", "group": "${theme}", "title": "도감 제목", "unlockCondition": "해금 조건 1줄", "entry": "2~3문장 본문", "gameplayHint": "실전 힌트 1줄" } ] }`
  }
];

function providerAvailable(provider) {
  const b = budget[provider];
  const hasKey = Boolean(process.env[provider === "deepseek" ? "DEEPSEEK_API_KEY" : "OPENAI_API_KEY"]);
  return hasKey && b.spent < b.cap;
}

async function callLLM(provider, system, user, useFlagship = false, retries = 3) {
  const isDS = provider === "deepseek";
  const url = isDS ? "https://api.deepseek.com/chat/completions" : "https://api.openai.com/v1/chat/completions";
  const key = process.env[isDS ? "DEEPSEEK_API_KEY" : "OPENAI_API_KEY"];
  // OpenAI는 플래그십 카테고리에서 gpt-4o (고품질), 일반 카테고리는 gpt-4o-mini 사용 → 품질 극대화 + $4 균형 소진
  const model = isDS
    ? (process.env.DEEPSEEK_MODEL || "deepseek-chat")
    : (useFlagship ? "gpt-4o" : (process.env.OPENAI_MODEL || "gpt-4o-mini"));

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        signal: AbortSignal.timeout(95000),
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model, temperature: 0.92, max_tokens: 7500, response_format: { type: "json_object" },
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
        }),
      });
      if (!res.ok) {
        const txt = (await res.text()).slice(0, 200);
        if (res.status === 429 || res.status >= 500) throw new Error(`RETRY ${provider} HTTP ${res.status}: ${txt}`);
        throw new Error(`${provider} HTTP ${res.status}: ${txt}`);
      }
      const d = await res.json();
      const u = d.usage || { prompt_tokens: 0, completion_tokens: 0 };
      let cost = 0;
      if (isDS) cost = (u.prompt_tokens / 1e6) * 0.27 + (u.completion_tokens / 1e6) * 1.10;
      else if (model === "gpt-4o") cost = (u.prompt_tokens / 1e6) * 2.50 + (u.completion_tokens / 1e6) * 10.00;
      else cost = (u.prompt_tokens / 1e6) * 0.15 + (u.completion_tokens / 1e6) * 0.60;

      budget[provider].spent += cost;
      budget[provider].calls += 1;
      budget[provider].tokensIn += u.prompt_tokens;
      budget[provider].tokensOut += u.completion_tokens;

      const parsed = JSON.parse(d.choices[0].message.content);
      const items = Array.isArray(parsed.items) ? parsed.items : [];
      return { items, cost, model };
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
  }
}

function saveReport(stats, pass) {
  const totalAssets = Object.values(stats).reduce((s, x) => s + x.total, 0);
  const report = {
    updatedAt: new Date().toISOString(),
    pass,
    totalCategories: Object.keys(stats).length,
    totalAssets,
    budget: {
      deepseek: { spent: +budget.deepseek.spent.toFixed(4), cap: budget.deepseek.cap, calls: budget.deepseek.calls },
      openai:   { spent: +budget.openai.spent.toFixed(4), cap: budget.openai.cap, calls: budget.openai.calls },
      combined: +(budget.deepseek.spent + budget.openai.spent).toFixed(4)
    },
    categories: stats
  };
  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");
}

async function runPass(passNum, sys, stats) {
  const passFlavor = passNum === 1
    ? ""
    : `\n[확장 라운드 #${passNum}]: 이전과 완전히 다른 독창적인 이름·컨셉·희귀 조합으로 만들어라. 기존 흔한 표현을 절대 반복하지 마라.`;

  for (const cat of CATEGORIES) {
    if (!providerAvailable("deepseek") && !providerAvailable("openai")) return false;
    const outPath = resolve(OUT_DIR, `${cat.key}.json`);
    let existing = [];
    if (existsSync(outPath)) {
      try { existing = JSON.parse(readFileSync(outPath, "utf8")).items || []; } catch {}
    }
    const seen = new Set(existing.map((x) => (x[cat.nameField] || x.name || x.title || "").trim()).filter(Boolean));
    let added = 0;

    // 8샤드씩 고속 병렬 실행
    for (let i = 0; i < cat.shards.length; i += 8) {
      if (!providerAvailable("deepseek") && !providerAvailable("openai")) break;
      const batch = cat.shards.slice(i, i + 8);
      const tasks = batch.map((theme, j) => {
        let provider = (i + j) % 2 === 0 ? "deepseek" : "openai";
        if (cat.preferOAI && (i + j) % 3 !== 0 && providerAvailable("openai")) provider = "openai";
        if (!providerAvailable(provider)) provider = provider === "deepseek" ? "openai" : "deepseek";
        if (!providerAvailable(provider)) return Promise.resolve({ items: [], cost: 0, skipped: true });
        const useFlagship = provider === "openai" && !!cat.preferOAI;
        return callLLM(provider, sys, cat.prompt(theme, cat.perShard) + passFlavor, useFlagship)
          .catch((e) => {
            console.error(`  [실패] ${cat.key}/${theme} (${provider}): ${e.message.slice(0, 120)}`);
            return { items: [], cost: 0 };
          });
      });

      const results = await Promise.all(tasks);
      for (const r of results) {
        for (const it of r.items || []) {
          const nm = (it[cat.nameField] || it.name || it.title || "").trim();
          if (!nm || seen.has(nm)) continue;
          seen.add(nm);
          it.id = `${cat.key.replace(/-/g, "").slice(0, 4)}_${String(existing.length + 1).padStart(4, "0")}`;
          existing.push(it);
          added++;
        }
      }
      writeFileSync(outPath, JSON.stringify({ category: cat.label, total: existing.length, items: existing }, null, 2), "utf8");
      stats[cat.key] = { label: cat.label, total: existing.length };
      saveReport(stats, passNum);
    }
    console.log(`[Pass ${passNum}] ✔ ${cat.key}: +${added} → 총 ${existing.length}건 | DS $${budget.deepseek.spent.toFixed(3)}/$${DS_CAP} · OAI $${budget.openai.spent.toFixed(3)}/$${OAI_CAP}`);
  }
  return providerAvailable("deepseek") || providerAvailable("openai");
}

async function main() {
  loadEnv();
  mkdirSync(OUT_DIR, { recursive: true });
  const bible = existsSync(BIBLE_PATH) ? readFileSync(BIBLE_PATH, "utf8") : "";
  const sys = `너는 디아블로2 × 배틀 브라더스 × 다키스트 던전 × 슬레이 더 스파이어급 깊이를 지닌 다크 판타지 전술 로그라이크 RPG 「심장을 벤 자」의 수석 게임 디자이너다.
톤: 회색의 비극 + 작은 온기(진흙과 빵). 모든 항목은 이름이 겹치지 않고, 수치가 직관적이며, 실제 게임 시스템에 즉시 투입 가능한 고품질 순수 JSON만 출력하라.\n\n${bible}`;

  console.log(`=== 초대규모 22카테고리 에셋 팩토리 가동 ===`);
  console.log(`예산 하드캡: DeepSeek $${DS_CAP.toFixed(2)} + OpenAI $${OAI_CAP.toFixed(2)} (최종 검수용 예비 예산 보존)`);

  const stats = {};
  for (let pass = 1; pass <= 10; pass++) {
    const keepGoing = await runPass(pass, sys, stats);
    if (!keepGoing) break;
  }

  saveReport(stats, "DONE");
  const totalAssets = Object.values(stats).reduce((s, x) => s + x.total, 0);
  console.log(`\n🎉 === 초대규모 에셋 구축 완료 ===`);
  console.log(`총 22개 카테고리, 누적 ${totalAssets}건 에셋 저장 (${OUT_DIR})`);
  console.log(`최종 소진: DeepSeek $${budget.deepseek.spent.toFixed(4)} (${budget.deepseek.calls}콜) + OpenAI $${budget.openai.spent.toFixed(4)} (${budget.openai.calls}콜)`);
}

main().catch((e) => { console.error("치명 오류:", e.message); process.exit(1); });
