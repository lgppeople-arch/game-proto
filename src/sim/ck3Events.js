// 15 Rich CK3 x Battle Brothers Narrative Events + 217 DeepSeek/GPT Camp & Journey Events = 232 Live Events!
import { GAME_DATA } from "../data/gameData.js";

export const CK3_EVENTS = [
  {
    id: "ev_001",
    category: "road",
    badge: "🏴 도로 사건",
    title: "무너진 변경백령 관문의 탈영병들",
    desc: "북부 변경백령의 낡은 석조 관문을 발크라 왕국 탈영병 패거리가 막아서고 통행세를 요구합니다. 녹슨 창끝 너머로 굶주림과 광기가 번뜩이며, 우회로는 늪지대로 끊겨 있습니다.",
    choices: [
      { id: "c1", label: "대열을 갖추고 강행 돌파를 명한다 (전투 개시, 명성 +15, 스트레스 +10)", tone: "primary", effects: { crowns: 0, provisions: 0, renown: 15, intel: 0, stress: 10, morale: 0, startBattle: true } },
      { id: "c2", label: "금화와 건빵 몇 자루를 던져 주고 길을 연다 (금화 -60, 군량 -12, 스트레스 -5)", tone: "normal", effects: { crowns: -60, provisions: -12, renown: 0, intel: 0, stress: -5, morale: -5, startBattle: false } },
      { id: "c3", label: "부관의 서명을 훔친 위조 통행장을 내밀며 협박한다 (첩보 +12, 명성 -8, 스트레스 +8)", tone: "normal", effects: { crowns: 0, provisions: 0, renown: -8, intel: 12, stress: 8, morale: 0, startBattle: false } }
    ]
  },
  {
    id: "ev_002",
    category: "road",
    badge: "🏴 도로 사건",
    title: "안개 낀 서부 해안의 순례 마차",
    desc: "진흙탕에 바퀴가 박힌 회색 순례 수도회의 마차 주변으로 굶주린 들개 떼가 어슬렁거립니다. 늙은 수도사는 성도 아르센 본산으로 향하는 성유물을 지켜 달라며 젖은 소매를 붙듭니다.",
    choices: [
      { id: "c1", label: "병사들을 시켜 마차를 끌어 올리고 식량을 나눠 준다 (군량 -15, 명성 +18, 사기 +8)", tone: "primary", effects: { crowns: 0, provisions: -15, renown: 18, intel: 0, stress: 0, morale: 8, startBattle: false } },
      { id: "c2", label: "호위 비용을 선불로 받아 챙긴 뒤 길을 열어 준다 (금화 +85, 명성 -10, 사기 -4)", tone: "normal", effects: { crowns: 85, provisions: 0, renown: -10, intel: 0, stress: 0, morale: -4, startBattle: false } },
      { id: "c3", label: "수도사의 짐 속에서 교단 비밀 서신만 빼돌리고 떠난다 (첩보 +18, 명성 -15, 스트레스 +12)", tone: "danger", effects: { crowns: 0, provisions: 0, renown: -15, intel: 18, stress: 12, morale: 0, startBattle: false } }
    ]
  },
  {
    id: "ev_003",
    category: "road",
    badge: "🏴 도로 사건",
    title: "가시장막 경계의 붉은 화살 표식",
    desc: "실바렌 외곽 가시장막 숲길 어귀에 하얀 깃털 화살 세 발이 바닥에 꽂혀 있습니다. 달가지 정찰대의 경고임을 알면서도 이 샛길을 버리면 사흘 치 군량을 더 태워야 합니다.",
    choices: [
      { id: "c1", label: "경고를 무시하고 방패벽을 세워 숲길을 강행한다 (군량 +10, 전투 개시, 사기 -8)", tone: "primary", effects: { crowns: 0, provisions: 10, renown: 0, intel: 0, stress: 0, morale: -8, startBattle: true } },
      { id: "c2", label: "숲 밖으로 크게 돌아가며 엘프 정찰 흔적을 기록한다 (군량 -20, 첩보 +15, 스트레스 -5)", tone: "normal", effects: { crowns: 0, provisions: -20, renown: 0, intel: 15, stress: -5, morale: 0, startBattle: false } },
      { id: "c3", label: "경계석에 은화를 올리고 통행 허가를 청한다 (금화 -75, 명성 +10, 사기 +5)", tone: "normal", effects: { crowns: -75, provisions: 0, renown: 10, intel: 0, stress: 0, morale: 5, startBattle: false } }
    ]
  },
  {
    id: "ev_004",
    category: "trade",
    badge: "⚖️ 상단 교역",
    title: "칸돌 철장부의 검은 강철 밀수 수레",
    desc: "심부 모루의 각인이 지워진 드워프 강철 주괴를 실은 밀수 상단이 야영지 외곽에 은밀히 멈춰 섰습니다. 서리곡괭이 추격대가 뒤쫓고 있다며 헐값에 물건을 넘기거나 호위를 맡아 달라고 속삭입니다.",
    choices: [
      { id: "c1", label: "강철 주괴를 사들여 병사들의 무구를 보수한다 (금화 -120, 사기 +14, 명성 -6)", tone: "normal", effects: { crowns: -120, provisions: 0, renown: -6, intel: 0, stress: 0, morale: 14, startBattle: false } },
      { id: "c2", label: "추격대에 밀수꾼의 위치를 밀고하고 포상금을 챙긴다 (금화 +110, 첩보 +10, 명성 -12, 스트레스 +8)", tone: "danger", effects: { crowns: 110, provisions: 0, renown: -12, intel: 10, stress: 8, morale: 0, startBattle: false } },
      { id: "c3", label: "추격대를 직접 막아 주고 상단의 보답을 받는다 (금화 +180, 명성 +10, 전투 개시)", tone: "primary", effects: { crowns: 180, provisions: 0, renown: 10, intel: 0, stress: 0, morale: 0, startBattle: true } }
    ]
  },
  {
    id: "ev_005",
    category: "trade",
    badge: "⚖️ 상단 교역",
    title: "오스테리아 기근 지대의 곡물 상단",
    desc: "로웬 자유시 상단이 흉년이 든 오스테리아 공국 영지민에게 평소의 다섯 배 값으로 밀가루를 팔고 있습니다. 굶주린 농민들이 쇠스랑을 들고 몰려들자 상단주가 금화를 흔들며 진압을 청합니다.",
    choices: [
      { id: "c1", label: "상단 편에 서서 농민들을 무력으로 해산시킨다 (금화 +150, 명성 -20, 사기 -10, 스트레스 +12)", tone: "danger", effects: { crowns: 150, provisions: 0, renown: -20, intel: 0, stress: 12, morale: -10, startBattle: false } },
      { id: "c2", label: "상단주의 폭리를 꺾고 시세대로 곡물을 풀게 한다 (금화 -50, 군량 +25, 명성 +22, 사기 +10)", tone: "primary", effects: { crowns: -50, provisions: 25, renown: 22, intel: 0, stress: 0, morale: 10, startBattle: false } },
      { id: "c3", label: "혼란을 틈타 곡물 마차 한 대를 빼돌려 행군을 이어간다 (군량 +35, 명성 -14, 첩보 -5)", tone: "normal", effects: { crowns: 0, provisions: 35, renown: -14, intel: -5, stress: 0, morale: 0, startBattle: false } }
    ]
  },
  {
    id: "ev_006",
    category: "trade",
    badge: "⚖️ 상단 교역",
    title: "유리곶 마도 공국의 봉인된 약병",
    desc: "검은 밀랍으로 봉인된 유리병을 든 유리곶 출신 연금 상인이 모닥불 곁으로 다가옵니다. 피로와 공포를 씻어 주는 비약이라지만, 코끝을 찌르는 시큼한 냄새가 심연의 오염을 연상시킵니다.",
    choices: [
      { id: "c1", label: "비약을 사들여 지친 대원들에게 나눠 마시게 한다 (금화 -90, 스트레스 -18, 사기 +12, 명성 -8)", tone: "primary", effects: { crowns: -90, provisions: 0, renown: -8, intel: 0, stress: -18, morale: 12, startBattle: false } },
      { id: "c2", label: "약병 대신 상인이 적어 둔 마도 공국 출납 장부를 산다 (금화 -110, 첩보 +25, 스트레스 +5)", tone: "normal", effects: { crowns: -110, provisions: 0, renown: 0, intel: 25, stress: 5, morale: 0, startBattle: false } },
      { id: "c3", label: "이단 물품이라며 약병을 깨뜨리고 상인을 쫓아낸다 (명성 +12, 사기 -6, 첩보 -8)", tone: "normal", effects: { crowns: 0, provisions: 0, renown: 12, intel: -8, stress: 0, morale: -6, startBattle: false } }
    ]
  },
  {
    id: "ev_007",
    category: "squad",
    badge: "⚔️ 용병단 갈등",
    title: "노장의 무릎과 신병의 칼날",
    desc: "은퇴를 앞둔 백전노장 검사가 재능 넘치는 젊은 신병의 거만한 대련 태도를 꾸짖다 주먹다짐 직전까지 치달았습니다. 야영지 대원들이 두 패로 갈려 숨을 죽인 채 단장의 처분을 기다립니다.",
    choices: [
      { id: "c1", label: "노장에게 정식 교관 수당을 얹어 주고 신병의 전담 훈련을 맡긴다 (금화 -65, 사기 +14, 명성 +8)", tone: "primary", effects: { crowns: -65, provisions: 0, renown: 8, intel: 0, stress: 0, morale: 14, startBattle: false } },
      { id: "c2", label: "목검으로 끝장을 보게 해 실력으로 서열을 가린다 (사기 +10, 스트레스 +12, 군량 -8)", tone: "normal", effects: { crowns: 0, provisions: -8, renown: 0, intel: 0, stress: 12, morale: 10, startBattle: false } },
      { id: "c3", label: "둘 모두에게 밤새 보초와 무기 손질 벌칙을 내린다 (사기 -8, 스트레스 -6, 첩보 +8)", tone: "normal", effects: { crowns: 0, provisions: 0, renown: 0, intel: 8, stress: -6, morale: -8, startBattle: false } }
    ]
  },
  {
    id: "ev_008",
    category: "squad",
    badge: "⚔️ 용병단 갈등",
    title: "붉은 주사위와 밤샘 도박판",
    desc: "급여일 다음 날 새벽, 보급병이 사기 주사위로 동료들의 몫을 싹쓸이한 사실이 들통나 천막이 아수라장이 되었습니다. 칼을 뽑아 든 대원들의 눈에는 피로와 분노가 뒤섞여 있습니다.",
    choices: [
      { id: "c1", label: "판돈을 전부 몰수해 용병단 공동 술잔치로 돌려 버린다 (금화 -40, 군량 -10, 사기 +16, 스트레스 -10)", tone: "primary", effects: { crowns: -40, provisions: -10, renown: 0, intel: 0, stress: -10, morale: 16, startBattle: false } },
      { id: "c2", label: "보급병에게 태형을 가하고 속임수 빚을 원금만 돌려준다 (명성 +10, 사기 -6, 스트레스 +8)", tone: "normal", effects: { crowns: 0, provisions: 0, renown: 10, intel: 0, stress: 8, morale: -6, startBattle: false } },
      { id: "c3", label: "보급병의 손재주를 눈감아 주는 대신 첩보원으로 부린다 (첩보 +18, 사기 -12, 명성 -8)", tone: "danger", effects: { crowns: 0, provisions: 0, renown: -8, intel: 18, stress: 0, morale: -12, startBattle: false } }
    ]
  },
  {
    id: "ev_009",
    category: "squad",
    badge: "⚔️ 용병단 갈등",
    title: "전사한 동료의 낡은 사슬갑옷",
    desc: "지난 전투에서 숨진 방패병의 피 묻은 사슬갑옷과 은반지가 모닥불 앞에 놓였습니다. 고향에 남은 가족에게 보내자는 목소리와, 당장 내일 살아남을 전열 신병에게 입히자는 현실론이 맞섭니다.",
    choices: [
      { id: "c1", label: "위로금까지 보태 유품을 고향 가족에게 정중히 보낸다 (금화 -80, 명성 +16, 사기 +12)", tone: "primary", effects: { crowns: -80, provisions: 0, renown: 16, intel: 0, stress: 0, morale: 12, startBattle: false } },
      { id: "c2", label: "갑옷은 용병단 창고에 귀속시키고 반지만 팔아 군량을 산다 (금화 +45, 군량 +15, 사기 -12, 스트레스 +10)", tone: "danger", effects: { crowns: 45, provisions: 15, renown: 0, intel: 0, stress: 10, morale: -12, startBattle: false } },
      { id: "c3", label: "고인이 아끼던 후임에게 갑옷을 물려주고 추모 의식을 연다 (군량 -12, 사기 +10, 스트레스 -8)", tone: "normal", effects: { crowns: 0, provisions: -12, renown: 0, intel: 0, stress: -8, morale: 10, startBattle: false } }
    ]
  },
  {
    id: "ev_010",
    category: "intrigue",
    badge: "🗡️ 영주 음모",
    title: "철하 연맹 백작의 밀봉된 암살 청부",
    desc: "철하 연맹의 한 백작이 보낸 사자가 검은 밀랍 인장이 찍힌 편지와 무거운 금화 주머니를 내밉니다. 이웃 남작의 사냥 행렬을 산적 소행으로 꾸며 덮쳐 달라는 은밀한 제안입니다.",
    choices: [
      { id: "c1", label: "청부를 수락하고 사냥터 길목에 매복한다 (금화 +220, 명성 -22, 스트레스 +14, 전투 개시)", tone: "danger", effects: { crowns: 220, provisions: 0, renown: -22, intel: 0, stress: 14, morale: 0, startBattle: true } },
      { id: "c2", label: "밀서를 이웃 남작에게 넘겨 두 영주의 약점을 쥔다 (금화 +90, 첩보 +22, 명성 -6)", tone: "primary", effects: { crowns: 90, provisions: 0, renown: -6, intel: 22, stress: 0, morale: 0, startBattle: false } },
      { id: "c3", label: "편지를 불태우고 사자를 빈손으로 돌려보낸다 (명성 +14, 스트레스 -8, 첩보 -10)", tone: "normal", effects: { crowns: 0, provisions: 0, renown: 14, intel: -10, stress: -8, morale: 0, startBattle: false } }
    ]
  },
  {
    id: "ev_011",
    category: "intrigue",
    badge: "🗡️ 영주 음모",
    title: "오스테리아 연회장의 독 묻은 술잔",
    desc: "오스테리아 공국 성채 연회장에서 하녀가 공작의 후계자에게 건넬 포도주에 하얀 가루를 타는 장면을 목격했습니다. 그 뒤편 기둥 그림자에는 공작의 동생이 차가운 미소로 서 있습니다.",
    choices: [
      { id: "c1", label: "즉시 술잔을 쳐내 후계자를 구하고 음모를 폭로한다 (명성 +25, 스트레스 +12, 첩보 -8)", tone: "primary", effects: { crowns: 0, provisions: 0, renown: 25, intel: -8, stress: 12, morale: 0, startBattle: false } },
      { id: "c2", label: "침묵을 지키는 대가로 공작의 동생에게 묵직한 입막음 비용을 받는다 (금화 +200, 첩보 +15, 명성 -18, 스트레스 +15)", tone: "danger", effects: { crowns: 200, provisions: 0, renown: -18, intel: 15, stress: 15, morale: 0, startBattle: false } },
      { id: "c3", label: "하녀만 조용히 가로막고 증거 약병을 빼돌려 훗날을 기약한다 (첩보 +26, 스트레스 +10, 금화 -30)", tone: "normal", effects: { crowns: -30, provisions: 0, renown: 0, intel: 26, stress: 10, morale: 0, startBattle: false } }
    ]
  },
  {
    id: "ev_012",
    category: "intrigue",
    badge: "🗡️ 영주 음모",
    title: "발크라 세리관의 이중 장부",
    desc: "발크라 왕국 국경 요새의 세리관이 군량 조달 대금을 빼돌린 이중 장부가 우리 정찰병 손에 떨어졌습니다. 요새 사령관에게 고발하면 환심을 살 수 있지만, 세리관은 은밀한 뒷거래를 제안합니다.",
    choices: [
      { id: "c1", label: "장부를 덮어 주는 대가로 요새 군량 창고 열쇠를 받아 낸다 (군량 +40, 금화 +70, 명성 -14)", tone: "danger", effects: { crowns: 70, provisions: 40, renown: -14, intel: 0, stress: 0, morale: 0, startBattle: false } },
      { id: "c2", label: "요새 사령관에게 장부를 바치고 정식 포상을 받는다 (명성 +18, 금화 +95, 첩보 -12)", tone: "primary", effects: { crowns: 95, provisions: 0, renown: 18, intel: -12, stress: 0, morale: 0, startBattle: false } },
      { id: "c3", label: "장부 사본을 떠 두어 세리관을 영구적인 내부 첩자로 묶어 둔다 (첩보 +28, 금화 -40, 스트레스 +6)", tone: "normal", effects: { crowns: -40, provisions: 0, renown: 0, intel: 28, stress: 6, morale: 0, startBattle: false } }
    ]
  },
  {
    id: "ev_013",
    category: "crusade",
    badge: "🔥 성전과 전조",
    title: "심문관 성기사단의 검은 재 수색",
    desc: "여명 교단의 심문관 성기사단이 오염의 흔적이 발견되었다며 국경 마을 전체를 봉쇄하고 불을 지르려 합니다. 촌장은 아이들과 노인만이라도 빼내 달라며 무릎을 꿇지만, 우물가에는 검은 재가 떠다니고 있습니다.",
    choices: [
      { id: "c1", label: "성기사단의 정화 작전을 도와 마을 외곽을 봉쇄한다 (금화 +100, 명성 +12, 사기 -12, 스트레스 +16)", tone: "danger", effects: { crowns: 100, provisions: 0, renown: 12, intel: 0, stress: 16, morale: -12, startBattle: false } },
      { id: "c2", label: "밤을 틈타 피난민 일부를 빼돌리고 군량을 나눠 준다 (군량 -22, 명성 -10, 사기 +14, 스트레스 -6)", tone: "primary", effects: { crowns: 0, provisions: -22, renown: -10, intel: 0, stress: -6, morale: 14, startBattle: false } },
      { id: "c3", label: "우물의 검은 재와 심문관의 기록을 몰래 채취해 분석한다 (첩보 +24, 스트레스 +12, 금화 -35)", tone: "normal", effects: { crowns: -35, provisions: 0, renown: 0, intel: 24, stress: 12, morale: 0, startBattle: false } }
    ]
  },
  {
    id: "ev_014",
    category: "crusade",
    badge: "🔥 성전과 전조",
    title: "나흐마 역병이 번진 버려진 예배당",
    desc: "폐허가 된 여명 예배당 안에서 나흐마 역병의 보랏빛 반점이 돋은 피난민들이 앓고 있습니다. 제단 아래에는 40년 전쟁 당시 봉인된 성유물함과 보급 상자가 그대로 남아 있습니다.",
    choices: [
      { id: "c1", label: "감염 위험을 무릅쓰고 제단 아래 보급품과 유물을 회수한다 (금화 +140, 군량 +18, 스트레스 +18, 사기 -10)", tone: "danger", effects: { crowns: 140, provisions: 18, renown: 0, intel: 0, stress: 18, morale: -10, startBattle: false } },
      { id: "c2", label: "예배당 문을 잠그고 화염병으로 역병의 씨앗을 불태운다 (명성 +15, 스트레스 +14, 군량 -10)", tone: "normal", effects: { crowns: 0, provisions: -10, renown: 15, intel: 0, stress: 14, morale: 0, startBattle: false } },
      { id: "c3", label: "역병 발현 양상을 기록하고 성도 아르센 본산에 급보를 보낸다 (첩보 +22, 명성 +10, 금화 -55)", tone: "primary", effects: { crowns: -55, provisions: 0, renown: 10, intel: 22, stress: 0, morale: 0, startBattle: false } }
    ]
  },
  {
    id: "ev_015",
    category: "crusade",
    badge: "🔥 성전과 전조",
    title: "잿빛 화염의 척후와 뿔족의 표식",
    desc: "야영지 북쪽 능선에서 시체들이 원형으로 꺾인 채 대마왕 아자르의 뿔족 문양이 새겨진 현장이 발견되었습니다. 식지 않은 잿빛 화염의 재 너머로 신마족 선봉 척후대가 이쪽을 노려보고 있습니다.",
    choices: [
      { id: "c1", label: "선제 기습으로 신마족 척후대를 섬멸한다 (명성 +28, 첩보 +15, 스트레스 +15, 전투 개시)", tone: "primary", effects: { crowns: 0, provisions: 0, renown: 28, intel: 15, stress: 15, morale: 0, startBattle: true } },
      { id: "c2", label: "교전을 피하고 흔적만 정밀 채집해 후방 영주들에게 경고를 판다 (금화 +130, 첩보 +20, 명성 -12, 사기 -6)", tone: "normal", effects: { crowns: 130, provisions: 0, renown: -12, intel: 20, stress: 0, morale: -6, startBattle: false } },
      { id: "c3", label: "짐 일부를 버리고 야간 강행군으로 오염 지대를 벗어난다 (군량 -25, 사기 -8, 스트레스 -12)", tone: "normal", effects: { crowns: 0, provisions: -25, renown: 0, intel: 0, stress: -12, morale: -8, startBattle: false } }
    ]
  }
];

function convertCampEventsToNarrative() {
  const list = GAME_DATA?.campEvents || [];
  return list.map((ev, idx) => {
    const region = ev.region || "대륙 변경";
    let category = "road";
    if (/마족|심연|균열|화산|황무지/.test(region + ev.title)) category = "crusade";
    else if (/상단|교역|시장|항구|도시/.test(region + ev.title)) category = "trade";
    else if (/야영|용병|동료|훈련/.test(region + ev.title)) category = "squad";
    else if (/궁정|밀서|암살|첩보|귀족/.test(region + ev.title)) category = "intrigue";

    const choices = (ev.choices || []).map((ch, ci) => {
      const ef = ch.effects || {};
      const crowns = Number(ef.crowns) || 0;
      const morale = Number(ef.moraleAll) || 0;
      const heal = Number(ef.healAll) || 0;
      const addCurse = !!ef.addCurse;
      const parts = [];
      if (crowns) parts.push(`금화 ${crowns > 0 ? "+" : ""}${crowns}`);
      if (morale) parts.push(`사기 ${morale > 0 ? "+" : ""}${morale}`);
      if (heal) parts.push(`체력 ${heal > 0 ? "+" : ""}${heal}`);
      if (addCurse) parts.push("저주 주의");
      const suffix = parts.length ? ` (${parts.join(", ")})` : "";
      return {
        id: `c${ci + 1}`,
        label: `${ch.label}${suffix}`,
        resultText: ch.resultText || "",
        tone: ci === 0 ? "primary" : addCurse ? "danger" : "normal",
        effects: {
          crowns,
          provisions: 0,
          renown: morale > 5 ? 6 : 0,
          intel: category === "intrigue" ? 6 : 0,
          stress: morale < 0 ? 6 : morale > 5 ? -5 : 0,
          morale,
          healAll: heal,
          startBattle: false,
        },
      };
    });

    return {
      id: `camp_${ev.id || idx}`,
      category,
      badge: `🏕 여정 사건 · ${region}`,
      title: ev.title,
      desc: ev.text,
      choices: choices.length ? choices : [{ id: "c1", label: "지나친다", tone: "normal", effects: { crowns: 0, provisions: 0, renown: 0, intel: 0, stress: 0, morale: 0, startBattle: false } }],
    };
  });
}

let ALL_EVENTS_CACHE = null;
export function getAllContinentEvents() {
  if (!ALL_EVENTS_CACHE) {
    ALL_EVENTS_CACHE = [...CK3_EVENTS, ...convertCampEventsToNarrative()];
  }
  return ALL_EVENTS_CACHE;
}

export function rollNarrativeEvent(world, countyId, camp, force = false) {
  const c = world?.counties?.[countyId];
  if (!c) return null;
  if (!force && Math.random() > 0.55) return null;

  const allEvents = getAllContinentEvents();
  if (!camp.seenEventIds) camp.seenEventIds = [];
  let pool = allEvents.filter((e) => !camp.seenEventIds.includes(e.id));
  if (pool.length === 0) {
    camp.seenEventIds = [];
    pool = allEvents;
  }

  // Contextual weighting based on region & faction
  const fac = world.factions[c.factionId];
  const preferred = pool.filter((e) => {
    if (fac?.group === "demon" || world.crusade?.phase !== "dormant") return e.category === "crusade" || e.category === "road";
    if (fac?.group === "free") return e.category === "trade" || e.category === "intrigue";
    return true;
  });
  const finalPool = preferred.length ? preferred : pool;
  const pick = finalPool[Math.floor(Math.random() * finalPool.length)];
  camp.seenEventIds.push(pick.id);
  return pick;
}
