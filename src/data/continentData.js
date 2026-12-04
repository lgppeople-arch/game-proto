// 4000x2600 CK3 × Total War Continent Data: 8 Great Provinces × 5 Sub-Holdings = 40 Locations + 8 Lords + AI Armies

export const CONTINENT_W = 4000;
export const CONTINENT_H = 2600;

export const PROVINCES = [
  {
    id: "northReach", name: "북부 변경령", faction: "valkra", cx: 560, cy: 620,
    poly: [[140, 220], [1040, 180], [1160, 960], [640, 1120], [180, 980]],
    lord: {
      id: "lord_garen", name: "변경백 가렌", title: "늑대목 수호자", portrait: "knight",
      personality: "헌신", ambition: "변경 방어선 사수", opinion: 25,
      secret: "겨울 군량 장부를 조작해 피난민에게 몰래 식량을 나눠주었다.",
      hookReward: "crowns"
    }
  },
  {
    id: "frostHighlands", name: "서리 고원령", faction: "kandol", cx: 1580, cy: 500,
    poly: [[1040, 180], [2180, 160], [2240, 880], [1160, 960]],
    lord: {
      id: "lord_torgrim", name: "대장로 토르그림", title: "칸돌 철장부 수장", portrait: "axe",
      personality: "탐욕", ambition: "대륙 강철 독점", opinion: 15,
      secret: "신마족 변경 상인에게도 암암리에 흑철을 팔아 막대한 이윤을 챙겼다.",
      hookReward: "loot"
    }
  },
  {
    id: "silvarenWoods", name: "실바렌 대숲령", faction: "silvaren", cx: 660, cy: 1840,
    poly: [[180, 980], [640, 1120], [1280, 1520], [1220, 2420], [200, 2360]],
    lord: {
      id: "lord_elara", name: "밤바람 의장 엘라라", title: "실바렌 성림 수호자", portrait: "bow",
      personality: "의심", ambition: "숲의 독립과 왕국 견제", opinion: 5,
      secret: "발크라 왕실 세작을 숲 깊숙한 곳에 비밀리에 감금하고 있다.",
      hookReward: "perks"
    }
  },
  {
    id: "ironRiver", name: "철하 유역령", faction: "valkra", cx: 1560, cy: 1440,
    poly: [[1160, 960], [2120, 920], [2160, 1860], [1280, 1520]],
    lord: {
      id: "lord_roderic", name: "강변백 로더릭", title: "회색 다리 관문장", portrait: "spear",
      personality: "냉정", ambition: "철하 통행세 장악", opinion: 10,
      secret: "회색 다리 통행세의 절반을 왕실이 아닌 사병 양성에 빼돌렸다.",
      hookReward: "provisions"
    }
  },
  {
    id: "arsenDomain", name: "성도 아르센령", faction: "arsen", cx: 2620, cy: 620,
    poly: [[2180, 160], [3120, 200], [3140, 1080], [2240, 880]],
    lord: {
      id: "lord_valerius", name: "대주교 발레리우스", title: "여명 성교 최고사제", portrait: "cleric",
      personality: "오만", ambition: "대륙 신정 일치", opinion: 10,
      secret: "성당 지하 서고에 400년 전 심연의 금서를 몰래 보관하며 연구 중이다.",
      hookReward: "purify"
    }
  },
  {
    id: "centralPlains", name: "중부 자유령", faction: "kandol", cx: 1860, cy: 2140,
    poly: [[1280, 1520], [2160, 1860], [2680, 2440], [1220, 2420]],
    lord: {
      id: "lord_marcus", name: "대상인 마르쿠스", title: "로웬 자유시 의장", portrait: "mage",
      personality: "유쾌", ambition: "전시 자유무역 패권", opinion: 20,
      secret: "로웬 암시장 길드의 진짜 배후이자 밀수품 경매를 주관하고 있다.",
      hookReward: "intel"
    }
  },
  {
    id: "hartenCrown", name: "하르텐 왕도령", faction: "valkra", cx: 2680, cy: 1640,
    poly: [[2120, 920], [3140, 1080], [3180, 2240], [2680, 2440], [2160, 1860]],
    lord: {
      id: "lord_hartmann", name: "섭정공 하르트만", title: "발크라 왕국 섭정", portrait: "knight",
      personality: "냉정", ambition: "왕권 강화와 귀족 숙청", opinion: 15,
      secret: "병든 국왕을 대신해 대마왕 군단과 임시 휴전 밀서를 주고받은 적이 있다.",
      hookReward: "crowns"
    }
  },
  {
    id: "abyssEast", name: "심연 동부령", faction: "demonLord", cx: 3560, cy: 1320,
    poly: [[3120, 200], [3880, 260], [3880, 2360], [3180, 2240], [3140, 1080]],
    lord: {
      id: "lord_azar", name: "대마왕 아자르", title: "심연의 왕좌 군주", portrait: "demon",
      personality: "충동", ambition: "여명의 종말과 대륙 정복", opinion: -100,
      secret: "400년 전 봉인된 심장의 파편이 왕좌 지하 제단에 묶여 있다.",
      hookReward: "doom"
    }
  }
];

// 8 Provinces × 5 Sub-Holdings = 40 Interactive Locations
// holdingType: capital | fortress | village | mine | abbey | market | ruin | citadel
export const HOLDINGS = [
  // 1. 북부 변경령 (northReach)
  { id: "wolfhold",       province: "northReach", name: "늑대목 요새",     type: "capital",  x: 480,  y: 560,  stageIdx: 0, desc: "북부 변경의 중심 성채. 용병단 원정의 출발지." },
  { id: "snowmill",       province: "northReach", name: "눈방아 마을",     type: "village",  x: 310,  y: 390,  stageIdx: 0, desc: "곡물 창고가 남은 변경 농촌. 군량 보급에 최적." },
  { id: "wolfPassGate",   province: "northReach", name: "늑대목 관문",     type: "fortress", x: 850,  y: 410,  stageIdx: 0, desc: "서리 고원으로 통하는 산악 관문." },
  { id: "frozenWatch",    province: "northReach", name: "얼어붙은 감시탑", type: "ruin",     x: 880,  y: 780,  stageIdx: 0, desc: "산적과 첩보원이 숨어드는 폐허 망루." },
  { id: "winterChapel",   province: "northReach", name: "겨울 기도처",     type: "abbey",    x: 410,  y: 860,  stageIdx: 0, desc: "피난민들이 모이는 작은 여명 예배당." },

  // 2. 서리 고원령 (frostHighlands)
  { id: "kandolKeep",     province: "frostHighlands", name: "칸돌 철광성",     type: "capital",  x: 1580, y: 450,  stageIdx: 0, desc: "드워프 철장부 연맹의 산악 본성." },
  { id: "deepVein",       province: "frostHighlands", name: "심부 흑철광산",   type: "mine",     x: 1320, y: 310,  stageIdx: 0, desc: "최상급 강철과 크라운이 쏟아지는 광맥." },
  { id: "anvilMarket",    province: "frostHighlands", name: "모루 교역소",     type: "market",   x: 1940, y: 340,  stageIdx: 1, desc: "무기 밀매와 대륙 첩보가 오가는 산악 시장." },
  { id: "frostGate",      province: "frostHighlands", name: "서리바위 관문",   type: "fortress", x: 1960, y: 720,  stageIdx: 1, desc: "성도 아르센으로 이어지는 고원 요충지." },
  { id: "iceCairn",       province: "frostHighlands", name: "왕관 바위 유적",  type: "ruin",     x: 1320, y: 740,  stageIdx: 0, desc: "옛 왕의 메아리가 들리는 고대 돌무덤." },

  // 3. 실바렌 대숲령 (silvarenWoods)
  { id: "silvarenGlade",  province: "silvarenWoods", name: "실바렌 성림",     type: "capital",  x: 560,  y: 1780, stageIdx: 1, desc: "숲의 맹약 본거지. 엘프 궁수와 첩보망의 심장." },
  { id: "pinewatch",      province: "silvarenWoods", name: "서리솔 감시촌",   type: "village",  x: 460,  y: 1320, stageIdx: 0, desc: "북부 변경과 맞닿은 숲 입구 사냥꾼 마을." },
  { id: "moonGrove",      province: "silvarenWoods", name: "달빛 성소",       type: "abbey",    x: 340,  y: 2120, stageIdx: 1, desc: "고대 정령의 힘이 깃든 숲속 치유 성소." },
  { id: "shadowHollow",   province: "silvarenWoods", name: "그림자 밀회처",   type: "market",   x: 960,  y: 1620, stageIdx: 1, desc: "대륙 전역의 비밀을 거래하는 첩보원 은신처." },
  { id: "thornFort",      province: "silvarenWoods", name: "가시덩굴 보루",   type: "fortress", x: 980,  y: 2160, stageIdx: 1, desc: "중부 평원 방면을 막아서는 천연 숲 요새." },

  // 4. 철하 유역령 (ironRiver)
  { id: "grayBridge",     province: "ironRiver", name: "회색 다리 관문",   type: "capital",  x: 1580, y: 1380, stageIdx: 1, desc: "철하를 가로지르는 대륙 중앙의 핵심 교두보." },
  { id: "riverMill",      province: "ironRiver", name: "강변 곡창촌",      type: "village",  x: 1320, y: 1180, stageIdx: 1, desc: "철하 유역의 비옥한 식량 보급지." },
  { id: "saltQuarry",     province: "ironRiver", name: "소금 채석장",      type: "mine",     x: 1920, y: 1120, stageIdx: 1, desc: "군량 보존에 필수적인 암염과 은광." },
  { id: "mistFerry",      province: "ironRiver", name: "안개 나루터",      type: "market",   x: 1440, y: 1640, stageIdx: 1, desc: "밀수선과 떠돌이 용병들이 모이는 강변 주점." },
  { id: "sunkenCrypt",    province: "ironRiver", name: "가라앉은 납골당",  type: "ruin",     x: 1940, y: 1580, stageIdx: 1, desc: "뼈 방울잡이와 망자 행렬이 출몰하는 고대 묘지." },

  // 5. 성도 아르센령 (arsenDomain)
  { id: "arsenAbbey",     province: "arsenDomain", name: "성도 아르센",      type: "capital",  x: 2640, y: 560,  stageIdx: 1, desc: "여명 교단의 거대한 백색 대성당." },
  { id: "dawnSanctum",    province: "arsenDomain", name: "여명 치유원",      type: "abbey",    x: 2360, y: 360,  stageIdx: 1, desc: "부상자와 저주받은 자를 정화하는 성지." },
  { id: "titheVillage",   province: "arsenDomain", name: "십일조 장원",      type: "village",  x: 2940, y: 380,  stageIdx: 1, desc: "교단에 군량과 성금을 바치는 풍요로운 장원." },
  { id: "inquisitorKeep", province: "arsenDomain", name: "심문관 요새",      type: "fortress", x: 2920, y: 840,  stageIdx: 2, desc: "동부 마족 전선을 감시하는 성기사단 전초기지." },
  { id: "relicVault",     province: "arsenDomain", name: "성유물 지하서고",  type: "ruin",     x: 2420, y: 820,  stageIdx: 1, desc: "금서와 성유물이 봉인된 비밀 서고." },

  // 6. 중부 자유령 (centralPlains)
  { id: "lowenMarket",    province: "centralPlains", name: "로웬 자유시",      type: "capital",  x: 1860, y: 2120, stageIdx: 1, desc: "대륙 최대의 상업·용병 자유도시." },
  { id: "wheatPlains",    province: "centralPlains", name: "황금밀 평원촌",    type: "village",  x: 1480, y: 2020, stageIdx: 1, desc: "대륙 최고의 군량 생산지." },
  { id: "blackBazaar",    province: "centralPlains", name: "로웬 암시장",      type: "market",   x: 2220, y: 2040, stageIdx: 1, desc: "귀족의 비밀과 희귀 장비를 거래하는 지하 시장." },
  { id: "silverPit",      province: "centralPlains", name: "은빛 노천광",      type: "mine",     x: 1620, y: 2340, stageIdx: 1, desc: "자유시의 막대한 크라운을 대는 은광산." },
  { id: "oldArena",       province: "centralPlains", name: "옛 검투장 유적",   type: "ruin",     x: 2360, y: 2320, stageIdx: 2, desc: "전설의 용병들이 실력을 겨루던 투기장." },

  // 7. 하르텐 왕도령 (hartenCrown)
  { id: "hartenGate",     province: "hartenCrown", name: "하르텐 왕도",      type: "capital",  x: 2680, y: 1560, stageIdx: 2, desc: "발크라 왕국의 수도. 대륙 방어의 최후 보루." },
  { id: "royalGranary",   province: "hartenCrown", name: "왕실 군량고",      type: "village",  x: 2360, y: 1320, stageIdx: 2, desc: "왕국 군대의 식량을 비축한 요새화 창고." },
  { id: "ironFoundry",    province: "hartenCrown", name: "왕도 대장간 지구", type: "mine",     x: 2940, y: 1340, stageIdx: 2, desc: "최상급 강철 판금과 공성 병기를 제작하는 구역." },
  { id: "duskShrine",     province: "hartenCrown", name: "황혼의 고대 제단", type: "abbey",    x: 2560, y: 1960, stageIdx: 2, desc: "옛 왕의 성좌가 깃든 신비의 제단." },
  { id: "eastWallFort",   province: "hartenCrown", name: "하르텐 동부 성벽", type: "fortress", x: 3000, y: 1840, stageIdx: 2, desc: "심연 동부령과 직접 맞닿은 최전방 방벽." },

  // 8. 심연 동부령 (abyssEast — Demon Lord Territory)
  { id: "abyssThrone",    province: "abyssEast", name: "심연의 왕좌",        type: "citadel",  x: 3680, y: 1300, stageIdx: 2, desc: "[최종 결전] 대마왕 아자르의 흑요석 왕좌." },
  { id: "ashBastion",     province: "abyssEast", name: "잿빛 보루",          type: "fortress", x: 3360, y: 680,  stageIdx: 2, desc: "[마족 점령지] 북동부 침공군 전초기지." },
  { id: "bloodForge",     province: "abyssEast", name: "피의 용광로",        type: "mine",     x: 3640, y: 820,  stageIdx: 2, desc: "[마족 점령지] 흑요석 갑주를 벼리는 마족 공방." },
  { id: "scarredKeep",    province: "abyssEast", name: "푸른 상처 성채",     type: "fortress", x: 3380, y: 1820, stageIdx: 2, desc: "[마족 점령지] 뿔족 백부장의 남동부 요새." },
  { id: "boneAltar",      province: "abyssEast", name: "해골 합창 제단",     type: "ruin",     x: 3640, y: 1980, stageIdx: 2, desc: "[마족 점령지] 대륙의 사기를 갉아먹는 저주 제단." }
];

// Bidirectional Road Network connecting all 40 Holdings (Intra-Province + Cross-Province Highways)
export const HOLDING_ROADS = [
  // North Reach internal
  ["wolfhold", "snowmill"], ["wolfhold", "wolfPassGate"], ["wolfhold", "frozenWatch"], ["wolfhold", "winterChapel"],
  ["snowmill", "wolfPassGate"], ["winterChapel", "frozenWatch"],
  // North Reach <-> Neighbors
  ["wolfPassGate", "deepVein"], ["wolfPassGate", "iceCairn"], ["frozenWatch", "iceCairn"], ["frozenWatch", "riverMill"],
  ["winterChapel", "pinewatch"],
  // Frost Highlands internal
  ["kandolKeep", "deepVein"], ["kandolKeep", "anvilMarket"], ["kandolKeep", "frostGate"], ["kandolKeep", "iceCairn"],
  ["anvilMarket", "frostGate"],
  // Frost Highlands <-> Neighbors
  ["anvilMarket", "dawnSanctum"], ["frostGate", "relicVault"], ["frostGate", "saltQuarry"], ["iceCairn", "riverMill"],
  // Silvaren Woods internal
  ["silvarenGlade", "pinewatch"], ["silvarenGlade", "moonGrove"], ["silvarenGlade", "shadowHollow"], ["silvarenGlade", "thornFort"],
  ["pinewatch", "shadowHollow"], ["moonGrove", "thornFort"],
  // Silvaren <-> Neighbors
  ["shadowHollow", "mistFerry"], ["thornFort", "wheatPlains"],
  // Iron River internal
  ["grayBridge", "riverMill"], ["grayBridge", "saltQuarry"], ["grayBridge", "mistFerry"], ["grayBridge", "sunkenCrypt"],
  ["riverMill", "saltQuarry"], ["mistFerry", "sunkenCrypt"],
  // Iron River <-> Neighbors
  ["saltQuarry", "relicVault"], ["sunkenCrypt", "royalGranary"], ["mistFerry", "wheatPlains"], ["sunkenCrypt", "blackBazaar"],
  // Arsen Domain internal
  ["arsenAbbey", "dawnSanctum"], ["arsenAbbey", "titheVillage"], ["arsenAbbey", "inquisitorKeep"], ["arsenAbbey", "relicVault"],
  ["titheVillage", "inquisitorKeep"],
  // Arsen <-> Neighbors
  ["relicVault", "royalGranary"], ["inquisitorKeep", "ironFoundry"], ["inquisitorKeep", "ashBastion"], ["titheVillage", "ashBastion"],
  // Central Plains internal
  ["lowenMarket", "wheatPlains"], ["lowenMarket", "blackBazaar"], ["lowenMarket", "silverPit"], ["lowenMarket", "oldArena"],
  ["wheatPlains", "silverPit"], ["blackBazaar", "oldArena"],
  // Central Plains <-> Neighbors
  ["blackBazaar", "duskShrine"], ["oldArena", "duskShrine"],
  // Harten Crown internal
  ["hartenGate", "royalGranary"], ["hartenGate", "ironFoundry"], ["hartenGate", "duskShrine"], ["hartenGate", "eastWallFort"],
  ["royalGranary", "ironFoundry"], ["duskShrine", "eastWallFort"],
  // Harten <-> Abyss East
  ["ironFoundry", "ashBastion"], ["eastWallFort", "scarredKeep"], ["hartenGate", "scarredKeep"],
  // Abyss East internal
  ["ashBastion", "bloodForge"], ["ashBastion", "abyssThrone"], ["bloodForge", "abyssThrone"],
  ["scarredKeep", "boneAltar"], ["scarredKeep", "abyssThrone"], ["boneAltar", "abyssThrone"]
];

export const INITIAL_AI_ARMIES = [
  { id: "army_valkra",   name: "발크라 왕실 선봉대", faction: "valkra",    holdingId: "hartenGate",    strength: 120 },
  { id: "army_arsen",    name: "아르센 성기사단",    faction: "arsen",     holdingId: "inquisitorKeep",strength: 110 },
  { id: "army_kandol",   name: "칸돌 강철 수비대",   faction: "kandol",    holdingId: "kandolKeep",    strength: 105 },
  { id: "army_silvaren", name: "실바렌 밤바람 유격대",faction: "silvaren",  holdingId: "silvarenGlade", strength: 95 },
  { id: "army_demon_n",  name: "신마족 북부 침공군", faction: "demonLord", holdingId: "ashBastion",    strength: 150 },
  { id: "army_demon_s",  name: "뿔족 남부 파괴군",   faction: "demonLord", holdingId: "scarredKeep",   strength: 150 }
];
