// Paradox-style Era Bookmarks (Base Era + DLC Era)
// Same 12000x8000 Continent Engine, completely different geopolitical eras!
// Realistic variable kingdom/country sizes (total = 300 counties, 60 duchies across 20 factions)

export const BOOKMARKS = {
  dawn_360: {
    id: "dawn_360",
    name: "여명력 360년 · 신마족의 재림",
    startYear: 360,
    isDlc: false,
    crusadeName: "제1차 여명 십자군 (신마족 토벌)",
    crusadeEnemyGroup: "demon",
    desc: "400년 전쟁의 상처 위에 20개 세력이 분열된 시대. 무토지 용병단장으로 시작해 영주 승격을 노리고, 대마왕 아자르의 대침공에 맞서라.",
    factions: [
      // 인간 왕국/공국 5 (합계 92 백작령 · 18 공국)
      { id: "f_valkra",    name: "발크라 왕국",     group: "human",   culture: "발크라인", faith: "여명교", color: "#e6b85c", x: 0.43, y: 0.56, targetCounties: 24, duchyCount: 5, rulerTitle: "국왕" },
      { id: "f_northmark", name: "북부 변경백령",   group: "human",   culture: "북부인",   faith: "여명교", color: "#d49b4b", x: 0.24, y: 0.30, targetCounties: 18, duchyCount: 3, rulerTitle: "변경백" },
      { id: "f_osteria",   name: "오스테리아 공국", group: "human",   culture: "평원인",   faith: "여명교", color: "#c98249", x: 0.55, y: 0.72, targetCounties: 20, duchyCount: 4, rulerTitle: "대공" },
      { id: "f_ironford",  name: "철하 백작 연맹",  group: "human",   culture: "강변인",   faith: "여명교", color: "#b59a68", x: 0.36, y: 0.48, targetCounties: 16, duchyCount: 3, rulerTitle: "맹주" },
      { id: "f_westwatch", name: "서부 해안 왕령",  group: "human",   culture: "해안인",   faith: "여명교", color: "#d9c27e", x: 0.21, y: 0.52, targetCounties: 14, duchyCount: 3, rulerTitle: "공작" },
      // 교단 3분파 (합계 36 백작령 · 7 공국)
      { id: "f_arsen",     name: "성도 아르센 본산", group: "church", culture: "성도인",   faith: "여명교", color: "#8cc4ff", x: 0.55, y: 0.36, targetCounties: 16, duchyCount: 3, rulerTitle: "대주교" },
      { id: "f_inquisit",  name: "심문관 성기사단",  group: "church", culture: "성도인",   faith: "광신교", color: "#6ba4e8", x: 0.62, y: 0.44, targetCounties: 11, duchyCount: 2, rulerTitle: "단장" },
      { id: "f_pilgrim",   name: "회색 순례 수도회", group: "church", culture: "성도인",   faith: "여명교", color: "#a6d4ff", x: 0.46, y: 0.38, targetCounties: 9,  duchyCount: 2, rulerTitle: "원장" },
      // 드워프 3클랜 (합계 38 백작령 · 8 공국)
      { id: "f_kandol",    name: "칸돌 철장부 연맹", group: "dwarf",  culture: "칸돌족",   faith: "장부교", color: "#d98245", x: 0.48, y: 0.24, targetCounties: 15, duchyCount: 3, rulerTitle: "대장로" },
      { id: "f_deepanvil", name: "심부 모루 클랜",   group: "dwarf",  culture: "심부족",   faith: "장부교", color: "#c26c38", x: 0.51, y: 0.16, targetCounties: 13, duchyCount: 3, rulerTitle: "산왕" },
      { id: "f_frostpick", name: "서리곡괭이 길드",  group: "dwarf",  culture: "고원족",   faith: "장부교", color: "#e09a60", x: 0.31, y: 0.38, targetCounties: 10, duchyCount: 2, rulerTitle: "길드장" },
      // 엘프 3성림 (합계 42 백작령 · 9 공국)
      { id: "f_silvaren",  name: "실바렌 성림 의회", group: "elf",    culture: "실바렌",   faith: "성림교", color: "#6ad494", x: 0.19, y: 0.74, targetCounties: 18, duchyCount: 4, rulerTitle: "의장" },
      { id: "f_moonbough", name: "달가지 숲 맹약",   group: "elf",    culture: "달엘프",   faith: "성림교", color: "#4fb87d", x: 0.32, y: 0.80, targetCounties: 14, duchyCount: 3, rulerTitle: "수호자" },
      { id: "f_thornveil", name: "가시장막 유격령",  group: "elf",    culture: "야생엘프", faith: "성림교", color: "#80e0a8", x: 0.27, y: 0.65, targetCounties: 10, duchyCount: 2, rulerTitle: "사령관" },
      // 자유도시 2연맹 (합계 18 백작령 · 4 공국 — 소형 부유 도시국가)
      { id: "f_lowen",     name: "로웬 자유시 연맹", group: "free",   culture: "자유민",   faith: "장부교", color: "#c8a0f0", x: 0.47, y: 0.82, targetCounties: 10, duchyCount: 2, rulerTitle: "집정관" },
      { id: "f_glasscape", name: "유리곶 마도 공국", group: "free",   culture: "술사민",   faith: "비전학", color: "#a57be6", x: 0.63, y: 0.78, targetCounties: 8,  duchyCount: 2, rulerTitle: "대마도사" },
      // 신마족 4대 군단 (합계 74 백작령 · 14 공국 — 광활한 동부 화산·역병 지대)
      { id: "f_azar",      name: "심연의 왕좌(아자르)", group: "demon", culture: "신마족", faith: "심연교", color: "#e03c4e", x: 0.78, y: 0.50, targetCounties: 26, duchyCount: 5, rulerTitle: "대마왕" },
      { id: "f_ashlegion", name: "잿빛 화염 군단",      group: "demon", culture: "신마족", faith: "심연교", color: "#c93232", x: 0.74, y: 0.26, targetCounties: 17, duchyCount: 3, rulerTitle: "군단장" },
      { id: "f_hornclan",  name: "뿔족 철갑 군단",      group: "demon", culture: "뿔족",   faith: "심연교", color: "#b32948", x: 0.70, y: 0.56, targetCounties: 16, duchyCount: 3, rulerTitle: "군단장" },
      { id: "f_plaguehost",name: "나흐마 역병 군단",    group: "demon", culture: "변이체", faith: "심연교", color: "#9c2d6e", x: 0.85, y: 0.78, targetCounties: 15, duchyCount: 3, rulerTitle: "군단장" }
    ]
  },

  old_demon_war: {
    id: "old_demon_war",
    name: "여명력 -40년 (DLC) · 구마족의 대침략",
    startYear: -40,
    isDlc: true,
    crusadeName: "옛 왕 토벌 대연합 성전",
    crusadeEnemyGroup: "demon",
    desc: "[확장 시나리오] 400년 전, 성도 아르센이 세워지기도 전의 전설 시대. 고대 제국과 원시 숲이 '구마족 제국(옛 왕)'의 전면 침략에 맞선다.",
    factions: [
      { id: "f_oldemp",    name: "고대 아르카디아 제국", group: "human",  culture: "고대인",   faith: "태양교", color: "#f0c869", x: 0.42, y: 0.56, targetCounties: 28, duchyCount: 5, rulerTitle: "황제" },
      { id: "f_northtribe",name: "북부 설원 부족연맹",   group: "human",  culture: "설원인",   faith: "고신교", color: "#cc9652", x: 0.24, y: 0.30, targetCounties: 16, duchyCount: 3, rulerTitle: "대족장" },
      { id: "f_rivermark", name: "철하 변경 공국",       group: "human",  culture: "고대인",   faith: "태양교", color: "#d4a65a", x: 0.52, y: 0.72, targetCounties: 18, duchyCount: 4, rulerTitle: "대공" },
      { id: "f_westking",  name: "서해 왕국",            group: "human",  culture: "해안인",   faith: "태양교", color: "#deb976", x: 0.21, y: 0.52, targetCounties: 14, duchyCount: 3, rulerTitle: "국왕" },
      { id: "f_sunorder",  name: "최초 여명 기사단",     group: "church", culture: "고대인",   faith: "여명교", color: "#99d0ff", x: 0.56, y: 0.38, targetCounties: 12, duchyCount: 2, rulerTitle: "초대 단장" },
      { id: "f_prophets",  name: "성광 예언자회",        group: "church", culture: "고대인",   faith: "여명교", color: "#78b8f0", x: 0.47, y: 0.36, targetCounties: 9,  duchyCount: 2, rulerTitle: "대예언자" },
      { id: "f_relicguard",name: "유물 수호단",          group: "church", culture: "고대인",   faith: "태양교", color: "#b3dcff", x: 0.62, y: 0.44, targetCounties: 9,  duchyCount: 2, rulerTitle: "수호장" },
      { id: "f_highdwarf", name: "고대 칸돌 대왕국",     group: "dwarf",  culture: "고대드워프",faith: "조상교", color: "#de8a4b", x: 0.48, y: 0.24, targetCounties: 18, duchyCount: 4, rulerTitle: "하이킹" },
      { id: "f_runesmith", name: "룬대장장이 성채",      group: "dwarf",  culture: "고대드워프",faith: "조상교", color: "#c47139", x: 0.51, y: 0.16, targetCounties: 12, duchyCount: 2, rulerTitle: "대장로" },
      { id: "f_ironvault", name: "강철 금고령",          group: "dwarf",  culture: "고대드워프",faith: "조상교", color: "#e6a468", x: 0.31, y: 0.38, targetCounties: 10, duchyCount: 2, rulerTitle: "영주" },
      { id: "f_primalelf", name: "원시 대숲 왕정",       group: "elf",    culture: "고대엘프", faith: "세계수", color: "#5cd18a", x: 0.19, y: 0.74, targetCounties: 20, duchyCount: 4, rulerTitle: "숲의 왕" },
      { id: "f_starbow",   name: "별빛 궁정",            group: "elf",    culture: "고대엘프", faith: "세계수", color: "#43b574", x: 0.32, y: 0.80, targetCounties: 12, duchyCount: 3, rulerTitle: "여왕" },
      { id: "f_greenwarden",name:"녹색 감시자령",        group: "elf",    culture: "고대엘프", faith: "세계수", color: "#7be3a4", x: 0.27, y: 0.65, targetCounties: 10, duchyCount: 2, rulerTitle: "대장" },
      { id: "f_glassacad", name: "고대 유리탑 학회",     group: "free",   culture: "마도사",   faith: "비전학", color: "#b388f5", x: 0.61, y: 0.78, targetCounties: 9,  duchyCount: 2, rulerTitle: "학장" },
      { id: "f_mercguild", name: "초대 자유 용병연맹",   group: "free",   culture: "자유민",   faith: "장부교", color: "#cca6f2", x: 0.46, y: 0.82, targetCounties: 9,  duchyCount: 2, rulerTitle: "총단장" },
      { id: "f_oldking",   name: "구마족 제국(옛 왕)",   group: "demon",  culture: "구마족",   faith: "심연교", color: "#b8254a", x: 0.78, y: 0.50, targetCounties: 26, duchyCount: 5, rulerTitle: "옛 왕" },
      { id: "f_bloodduke", name: "구마족 혈공국",        group: "demon",  culture: "구마족",   faith: "심연교", color: "#9e1f3e", x: 0.74, y: 0.26, targetCounties: 18, duchyCount: 4, rulerTitle: "혈공작" },
      { id: "f_obsidian",  name: "흑요석 근위군단",      group: "demon",  culture: "구마족",   faith: "심연교", color: "#cf3456", x: 0.69, y: 0.56, targetCounties: 18, duchyCount: 3, rulerTitle: "대장군" },
      { id: "f_shadowhost",name: "그늘골 침공군",        group: "demon",  culture: "구마족",   faith: "심연교", color: "#8a2458", x: 0.80, y: 0.72, targetCounties: 16, duchyCount: 3, rulerTitle: "군단장" },
      { id: "f_abyssgate", name: "심연의 균열 수호군",   group: "demon",  culture: "구마족",   faith: "심연교", color: "#d9456b", x: 0.87, y: 0.78, targetCounties: 16, duchyCount: 3, rulerTitle: "심연주" }
    ]
  }
};


// Playable Starting Heroes per Era (CK3 Roads to Power: Landless Mercenary Captains + Landed Lords!)
export const STARTING_HEROES = {
  dawn_360: [
    {
      id: "h_garen",
      name: "가렌 철심장",
      epithet: "검은 늑대 용병단장",
      role: "knight",
      portrait: "./portraits/knight.jpg",
      isLanded: false,
      startFactionId: "f_valkra",
      startDiff: "normal",
      startDiffLabel: "보통",
      startDiffReason: "균형 잡힌 무토지 용병단 · 중부 평원 출발",
      startRosterSize: 4,
      bonus: { crowns: 190, provisions: 55, intel: 25, renown: 85 },
      traits: ["용감함", "전술가", "의리파"],
      desc: "발크라 왕국에서 기병대를 이끌고 출정하는 정통 무토지 용병단장. 높은 명성과 균형 잡힌 전력으로 영주 승격을 노린다."
    },
    {
      id: "h_lianna",
      name: "리안나 달그림자",
      epithet: "성림 유격대장",
      role: "bow",
      portrait: "./portraits/bow.jpg",
      isLanded: false,
      startFactionId: "f_silvaren",
      startDiff: "extreme",
      startDiffLabel: "극한",
      startDiffReason: "소수 정예 3인 맨손 출발 · 적은 군자금 · 첩보 특화",
      startRosterSize: 3,
      bonus: { crowns: 130, provisions: 42, intel: 65, renown: 70 },
      traits: ["음모가", "기민함", "냉철함"],
      desc: "실바렌 성림에서 출발하는 첩보·기습 특화 용병단장. 시작부터 막대한 첩보력(65)으로 영주들의 비밀을 캐고 약점을 쥔다."
    },
    {
      id: "h_kaldrik",
      name: "칼드릭 룬모루",
      epithet: "황금 도끼 용병상단장",
      role: "axe",
      portrait: "./portraits/axe.jpg",
      isLanded: false,
      startFactionId: "f_kandol",
      startDiff: "easy",
      startDiffLabel: "쉬움",
      startDiffReason: "풍부한 초기 군자금(380G)과 5인 정예 상단",
      startRosterSize: 5,
      bonus: { crowns: 380, provisions: 60, intel: 20, renown: 65 },
      traits: ["근면함", "탐욕", "강인함"],
      desc: "칸돌 드워프 연맹에서 거액의 군자금(360G)을 쥐고 시작하는 부유한 용병단장. 초반 성채 매입과 영주 승격에 가장 유리하다."
    },
    {
      id: "h_aldric",
      name: "알드릭 발크라",
      epithet: "발크라 변경 백작 (영주)",
      role: "knight",
      portrait: "./portraits/spear.jpg",
      isLanded: true,
      startFactionId: "f_valkra",
      startDiff: "easy",
      startDiffLabel: "쉬움",
      startDiffReason: "강대국 직할 영지 + 6인 완편 부대 + 안정 세수",
      startRosterSize: 6,
      bonus: { crowns: 260, provisions: 65, intel: 30, renown: 120 },
      traits: ["정의로움", "지휘관", "야망가"],
      desc: "시작부터 발크라 왕국의 직할 백작령을 보유한 봉토 영주. 영지 세수·건물 건설과 정치 모략으로 왕좌를 노린다."
    },
    {
      id: "h_seraphina",
      name: "심문관 세라피나",
      epithet: "성도 아르센 수도원장 (영주)",
      role: "cleric",
      portrait: "./portraits/cleric.jpg",
      isLanded: true,
      startFactionId: "f_arsen",
      startDiff: "normal",
      startDiffLabel: "보통",
      startDiffReason: "교단 영지 보유 · 동부 마족 전선 인접 위험",
      startRosterSize: 5,
      bonus: { crowns: 210, provisions: 55, intel: 45, renown: 140 },
      traits: ["광신적", "카리스마", "결단력"],
      desc: "성도 아르센 본산의 직할 영지를 다스리는 교단 영주. 대마왕 아자르에 맞선 여명 십자군의 선봉장이 되기에 최적화."
    },
    {
      id: "h_bella",
      name: "대마도사 벨라",
      epithet: "유리곶 마도 백작 (영주)",
      role: "mage",
      portrait: "./portraits/mage.jpg",
      isLanded: true,
      startFactionId: "f_glasscape",
      startDiff: "hard",
      startDiffLabel: "어려움",
      startDiffReason: "소형 마도 공국 · 남동 역병 군단 직면 · 4인 부대",
      startRosterSize: 4,
      bonus: { crowns: 290, provisions: 45, intel: 55, renown: 110 },
      traits: ["천재", "계략가", "신비주의"],
      desc: "남부 유리곶 자유 해안의 마도 공국 영주. 부유한 교역 세수와 강력한 첩보망으로 대륙의 막후를 조종한다."
    }
  ],
  old_demon_war: [
    {
      id: "h_kairon",
      name: "초대 단장 카이론",
      epithet: "자유 창병대장",
      role: "spear",
      portrait: "./portraits/spear.jpg",
      isLanded: false,
      startFactionId: "f_mercguild",
      startDiff: "normal",
      startDiffLabel: "보통",
      startDiffReason: "무토지 초대 용병연맹 · 4인 정예 출발",
      startRosterSize: 4,
      bonus: { crowns: 200, provisions: 60, intel: 30, renown: 90 },
      traits: ["불굴", "전술가", "야망가"],
      desc: "400년 전 최초의 자유 용병연맹을 창설한 전설의 무토지 용병단장."
    },
    {
      id: "h_sylvia",
      name: "감시자 실비아",
      epithet: "원시 숲 궁수대장",
      role: "bow",
      portrait: "./portraits/bow.jpg",
      isLanded: false,
      startFactionId: "f_primalelf",
      startDiff: "extreme",
      startDiffLabel: "극한",
      startDiffReason: "구마족 대침공기 3인 유격대 · 극소 군자금",
      startRosterSize: 3,
      bonus: { crowns: 140, provisions: 45, intel: 60, renown: 85 },
      traits: ["기민함", "숲의 수호자", "냉철함"],
      desc: "구마족의 침략에 맞서 원시 대숲을 지키는 유격 용병단장."
    },
    {
      id: "h_marcus",
      name: "선봉장 마르쿠스",
      epithet: "아르카디아 제국 변경백 (영주)",
      role: "knight",
      portrait: "./portraits/knight.jpg",
      isLanded: true,
      startFactionId: "f_oldemp",
      startDiff: "easy",
      startDiffLabel: "쉬움",
      startDiffReason: "고대 제국 직할 성채 + 6인 완편 선봉대",
      startRosterSize: 6,
      bonus: { crowns: 260, provisions: 70, intel: 25, renown: 135 },
      traits: ["용감함", "충성심", "지휘관"],
      desc: "고대 아르카디아 제국의 직할 성채를 수호하는 황실 영주."
    },
    {
      id: "h_orion",
      name: "초대 단장 오리온",
      epithet: "최초 여명 기사단 영주",
      role: "cleric",
      portrait: "./portraits/cleric.jpg",
      isLanded: true,
      startFactionId: "f_sunorder",
      startDiff: "normal",
      startDiffLabel: "보통",
      startDiffReason: "최초 여명 기사단 · 최전방 방어 부담",
      startRosterSize: 5,
      bonus: { crowns: 220, provisions: 55, intel: 40, renown: 150 },
      traits: ["성자", "광신적", "카리스마"],
      desc: "훗날 성도 아르센의 시초가 되는 최초의 여명 기사단 영주."
    },
    {
      id: "h_torin",
      name: "하이킹 토린",
      epithet: "고대 칸돌 산왕 (영주)",
      role: "axe",
      portrait: "./portraits/axe.jpg",
      isLanded: true,
      startFactionId: "f_highdwarf",
      startDiff: "easy",
      startDiffLabel: "쉬움",
      startDiffReason: "고대 드워프 황금 광맥(380G) + 6인 정예",
      startRosterSize: 6,
      bonus: { crowns: 380, provisions: 60, intel: 20, renown: 130 },
      traits: ["강인함", "거부", "고집"],
      desc: "북부 설산의 황금 광맥을 거느린 고대 드워프 대왕국의 영주."
    },
    {
      id: "h_astrid",
      name: "학장 아스트리드",
      epithet: "고대 유리탑 대마도사 (영주)",
      role: "mage",
      portrait: "./portraits/mage.jpg",
      isLanded: true,
      startFactionId: "f_glassacad",
      startDiff: "hard",
      startDiffLabel: "어려움",
      startDiffReason: "소형 마도 학회 · 흑요석 군단 위협 · 4인 부대",
      startRosterSize: 4,
      bonus: { crowns: 300, provisions: 50, intel: 65, renown: 120 },
      traits: ["천재", "비전학자", "계략가"],
      desc: "고대 마법 학회를 이끌며 구마족의 흑요석 군단에 맞서는 영주."
    }
  ]
};
