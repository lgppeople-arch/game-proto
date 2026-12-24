// 이야기 장면. 이름 뒤 조사는 {name:이/가}처럼 쓰면 받침에 맞게 바뀐다. {parent}는 부르는 말(아빠/엄마).
// fx: 능력치, gold, fatigue(피로), bond(신뢰), bold(당돌함 +/얌전함 -), kind(다정함 +/야무짐 -)
// check: { by: { 능력치: 가중치 }, dc: 기준값 } → 성공(win) 또는 실패(lose)

import { MORE_POOL, MORE_MINI, MORE_TALKS } from "./scenes-more.js";

// ---- 정해진 달에 일어나는 큰 이야기 (키는 0=4월 ... 11=3월)
export const STORY = {
  0: {
    id: "first_night", img: "pm-room-bg", title: "첫날 밤",
    text: ["전쟁이 끝난 지 한 달. 불탄 마을에서 데려온 아이는 저녁 내내 한마디도 하지 않았다.", "아이는 침대 끝에 앉아 그을린 남색 리본을 꼭 쥐고 있다. \"이거... 버려야 해요?\""],
    choices: [
      { label: "\"네 거야. 평생 가지고 있어도 돼.\"", fx: { bond: 6, heart: 3, fatigue: 8 }, flag: "ribbonKept", memory: "리본을 버리지 않아도 된다고 했던 첫날 밤", reply: "아이는 고개를 끄덕이고, 그날 밤 처음으로 소리 내어 울었다. 눈이 붓도록 울고 나서야 잠들었다." },
      { label: "\"새 리본을 사 줄게. 새로 시작하자.\"", fx: { gold: -30, grace: 3, courage: 3, bond: 1 }, flag: "ribbonNew", memory: "새 리본을 사 준 날", reply: "다음 날 아이는 새 리본을 맸다. 낡은 리본은 어디에 두었는지 말하지 않았다." },
      { label: "묻지 않고 등불만 켜 둔다", fx: { bond: 3, bold: 1 }, memory: "밤새 꺼지지 않던 등불", reply: "한밤중에 보니 아이가 등불 곁으로 자리를 옮겨 자고 있었다." },
    ],
  },
  3: {
    id: "summer_lake", img: "pm-vac-beach", title: "여름 호수의 내기",
    text: ["마을 아이들이 호수 건너 바위까지 헤엄치기 내기를 한다. 여관집 토비가 {name:을/를} 보며 말했다.", "\"전쟁터에서 온 애는 물도 무서워한다며?\" {name}의 귀가 빨개졌다."],
    choices: [
      { label: "\"다녀와. 여기서 보고 있을게.\"", check: { by: { body: 0.7, courage: 0.7 }, dc: 32 }, fx: { fatigue: 12 },
        win: { fx: { courage: 5, bold: 1 }, flag: "tobiFriend", memory: "호수 건너 바위에서 손을 흔들던 일", reply: "{name:은/는} 꼴찌로 출발해 첫 번째로 바위에 올랐다. 토비가 먼저 손을 내밀었다." },
        lose: { fx: { courage: 2, bond: 3, fatigue: 8 }, flag: "tobiFriend", memory: "물을 잔뜩 먹고도 웃었던 여름", reply: "반도 못 가서 물을 먹었다. 건져 준 것은 토비였다. 둘은 기침을 하다가 같이 웃었다." } },
      { label: "\"안 해도 괜찮아. 가자.\"", fx: { bond: 4, courage: -3, kind: 1 }, flag: "tobiCold", memory: "호수에서 그냥 돌아선 날", reply: "돌아오는 길에 {name:이/가} 물었다. \"나... 겁쟁이예요?\" 손을 잡은 힘이 조금 셌다." },
      { label: "토비를 따끔하게 혼낸다", fx: { bond: 6, grace: -2, bold: 1 }, flag: "tobiCold", memory: "내 편을 들어 준 여름날", reply: "토비는 도망갔다. {name:은/는} 뒤에 숨어서 몰래 웃었지만, 그 뒤로 아이들이 말을 걸지 않았다." },
    ],
  },
  4: {
    id: "old_comrade", img: "camp-bg", title: "옛 전우의 술잔",
    text: ["함께 싸웠던 병사가 찾아왔다. 술이 몇 잔 돌자 그가 불쑥 말했다.", "\"그때 후퇴 명령만 아니었어도, 그 마을은...\" 문틈에서 마룻널이 삐걱였다. {name:이/가} 듣고 있었을까?"],
    choices: [
      { label: "말을 끊고 그를 돌려보낸다", fx: { bond: 1 }, flag: "hidSecret", memory: "문틈으로 들은 이상한 이야기", reply: "문을 열어 보니 복도에는 아무도 없었다. 아이의 방문이 조금 열려 있을 뿐이었다." },
      { label: "그의 이야기를 끝까지 듣는다", fx: { fatigue: 6, mind: 3, bond: -4 }, flag: "heardSecret", memory: "후퇴 명령이라는 말", reply: "다음 날 아침 {name:이/가} 물었다. \"후퇴가 뭐예요?\" 당신은 대답을 찾지 못했다." },
      { label: "여비를 쥐여 주며 입단속을 부탁한다", fx: { gold: -50, bond: 2 }, flag: "hidSecret", memory: "그날 밤 떠난 손님", reply: "그는 돈을 받지 않으려다 받았다. \"언젠가는 직접 말해 줘야 할 거야.\"" },
    ],
  },
  6: {
    id: "harvest", img: "pm-festival-bg", title: "수확제", maxChecks: 3,
    text: ["광장에 깃발이 걸렸다. 열 살부터 나갈 수 있는 어린이 무대에 {name}의 이름을 올릴 수 있다.", "무엇을 보여 줄까? 이긴 아이는 상금 120G와 수확의 관을 받는다."],
    choices: [
      { label: "검술 시범", check: { by: { courage: 1, body: 0.4 }, dc: 58 }, fx: { fatigue: 10 },
        win: { fx: { gold: 120, bold: 1, courage: 3 }, flag: "festWin", memory: "나무 검으로 받은 수확의 관", reply: "마지막 베기가 멈춘 자리에 낙엽 한 장이 둘로 갈라졌다. 광장이 조용해졌다가 터져 나갔다." },
        lose: { fx: { courage: 2, bond: 2 }, memory: "검을 놓친 수확제", reply: "결승에서 검을 놓쳤다. {name:은/는} 울지 않고 검을 주워 인사했다. 노병 하나가 모자를 벗었다." } },
      { label: "노래와 하프", check: { by: { heart: 1, grace: 0.4 }, dc: 58 }, fx: { fatigue: 8 },
        win: { fx: { gold: 120, kind: 1, heart: 3 }, flag: "festWin", memory: "광장을 울린 노래", reply: "아무도 모르는 노래였다. 어디서 배웠느냐고 묻자 {name:이/가} 말했다. \"원래 알고 있었어요.\"" },
        lose: { fx: { heart: 2, bond: 2 }, memory: "끝까지 부른 노래", reply: "목소리가 떨려 가사를 놓쳤다. 그래도 끝까지 불렀다. 맨 앞줄 할머니가 눈물을 닦았다." } },
      { label: "글짓기 낭독", check: { by: { mind: 1, heart: 0.4 }, dc: 58 }, fx: { fatigue: 8 },
        win: { fx: { gold: 120, mind: 3 }, flag: "festWin", memory: "직접 쓴 글로 받은 수확의 관", reply: "제목은 '등불을 끄지 않는 집'이었다. 당신은 끝까지 고개를 들지 못했다." },
        lose: { fx: { mind: 2, bond: 2 }, memory: "너무 어려웠던 글", reply: "낱말이 너무 어려워 아이들이 하품했다. 촌장만이 원고를 베껴 가도 되느냐고 물었다." } },
      { label: "마법 등불", check: { by: { magic: 1, mind: 0.4 }, dc: 58 }, fx: { fatigue: 12 },
        win: { fx: { gold: 120, magic: 3 }, flag: "festWin", memory: "밤하늘에 띄운 백 개의 등불", reply: "작은 빛 백 개가 하늘로 올라갔다. {name:은/는} 그중 하나에 누군가의 이름을 속삭였다." },
        lose: { fx: { magic: 2, bond: 2 }, memory: "하나만 떠오른 등불", reply: "등불은 하나만 떠올랐다. 그래도 그 하나는 새벽까지 꺼지지 않았다." } },
      { label: "광장의 춤", check: { by: { grace: 1, body: 0.4 }, dc: 58 }, fx: { fatigue: 10 },
        win: { fx: { gold: 120, grace: 3, bold: 1 }, flag: "festWin", memory: "광장 한가운데서 춘 춤", reply: "음악이 끝났는데도 아무도 움직이지 않았다. {name:이/가} 치맛자락을 놓고 인사하자 그제야 박수가 터졌다." },
        lose: { fx: { grace: 2, bond: 2 }, memory: "신발이 벗겨진 춤", reply: "돌다가 신발이 벗겨졌다. {name:은/는} 남은 한 짝도 벗어 던지고 맨발로 마저 췄다." } },
      { label: "언덕 달리기", check: { by: { body: 1, courage: 0.4 }, dc: 60 }, fx: { fatigue: 14 },
        win: { fx: { gold: 120, body: 3 }, flag: "festWin", memory: "언덕을 가장 먼저 넘은 날", reply: "언덕 너머에서 가장 먼저 나타난 것은 은빛 머리였다. {name:은/는} 결승선을 지나 당신에게까지 달려왔다." },
        lose: { fx: { body: 2, bond: 2 }, memory: "넘어진 아이를 일으킨 달리기", reply: "앞서 달리다 넘어진 아이를 일으켜 세우느라 늦었다. 둘이 손을 잡고 들어왔다." } },
      { label: "무대에 서지 않고 함께 구경한다", fx: { gold: -20, fatigue: -18, bond: 7 }, memory: "구운 사과를 나눠 먹은 수확제", reply: "구운 사과를 반으로 나눴다. {name:이/가} 큰 쪽을 당신에게 주었다." },
    ],
  },
  8: {
    id: "where_from", img: "pm-room-bg", title: "눈 내리는 밤의 질문",
    text: ["첫눈이 내린다. 난롯가에서 {name:이/가} 고개를 들었다.", "\"{parent:은/는} 그날 왜 거기 있었어요? 우리 마을이 불탄 날.\"", "후퇴 명령을 내린 것은 당신이었다. 군대는 살았고, 마을은 남겨졌다."],
    choices: [
      { label: "사실대로 말한다", fx: { bond: -14, fatigue: 14, mind: 3, courage: 3 }, flag: "truthTold", memory: "눈 오던 밤에 들은 진실", reply: "{name:은/는} 오래 난로만 보았다. \"...자러 갈게요.\" 방문이 닫혔다. 그날 밤 당신도 잠들지 못했다." },
      { label: "\"조금 더 크면 전부 말해 줄게.\"", fx: { bond: -4, heart: 2 }, flag: "truthPromised", memory: "나중에 말해 준다던 약속", reply: "\"약속이에요.\" {name:이/가} 새끼손가락을 내밀었다. 손가락이 아주 작았다." },
      { label: "\"우연히 지나던 길이었어.\"", fx: { bond: 5 }, flag: "truthLied", memory: "우연히 지나던 길이었다는 말", reply: "\"그랬구나.\" {name:이/가} 웃었다. 당신은 장작을 하나 더 넣었다. 불이 잘 붙지 않았다." },
    ],
  },
  9: {
    id: "blizzard", img: "bg-elf", title: "눈보라 속의 아이",
    text: ["눈보라가 사흘째다. 토비가 땔감을 주우러 갔다가 돌아오지 않는다는 소식이 왔다.", "{name:이/가} 벌써 외투를 입고 있다. \"저, 길 알아요. 토비가 어디로 갔을지도요.\""],
    choices: [
      { label: "함께 눈길을 뚫고 나선다", check: { by: { courage: 0.8, body: 0.8 }, dc: 70 }, fx: { fatigue: 20 },
        win: { fx: { bond: 8, courage: 6 }, flag: "savedTobi", memory: "눈보라 속에서 토비를 찾아낸 일", reply: "부러진 나무 밑에서 토비를 찾았다. {name:이/가} 앞장서고 당신이 토비를 업었다. 발자국 셋이 나란히 돌아왔다." },
        lose: { fx: { bond: 3, fatigue: 25, courage: 2 }, flag: "tobiHurt", memory: "길을 잃었던 눈보라", reply: "길을 잃고 헤매다 사냥꾼에게 발견되었다. 토비도 구조되었지만 발가락 두 개를 잃었다. {name:은/는} 며칠을 앓았다." } },
      { label: "등불과 빛으로 신호를 보낸다", check: { by: { magic: 0.9, mind: 0.9 }, dc: 68 }, fx: { fatigue: 14 },
        win: { fx: { magic: 5, bond: 5 }, flag: "savedTobi", memory: "눈보라를 뚫고 켜 둔 빛", reply: "{name}의 빛이 지붕 위에서 여섯 시간을 버텼다. 새벽에 토비가 그 빛을 보고 걸어왔다." },
        lose: { fx: { magic: 2, fatigue: 12 }, flag: "tobiHurt", memory: "꺼져 버린 빛", reply: "빛은 한 시간 만에 꺼졌다. 토비는 다음 날 사냥꾼이 찾았다. 살았지만, 오래 다리를 절 것이다." } },
      { label: "마을 사람들을 설득해 수색대를 꾸린다", check: { by: { grace: 0.8, heart: 0.8 }, dc: 68 }, fx: { fatigue: 10 },
        win: { fx: { grace: 5, bond: 4, kind: 1 }, flag: "savedTobi", memory: "어른 스무 명을 움직인 목소리", reply: "열 살 아이의 부탁에 어른 스무 명이 횃불을 들었다. 토비는 그날 밤 안에 돌아왔다." },
        lose: { fx: { grace: 2, bond: 2 }, flag: "tobiHurt", memory: "아무도 나서지 않던 밤", reply: "다들 눈이 그치면 가자고 했다. 토비는 이틀 뒤에 발견되었다. {name:은/는} 그 뒤로 그 집들 앞을 지나지 않는다." } },
      { label: "문을 잠그고 {name:을/를} 붙잡는다", fx: { bond: -12, fatigue: -6, bold: -1, kind: -1 }, flag: "tobiHurt", memory: "잠긴 문", reply: "\"{parent:은/는} 이번에도 두고 가는 거예요?\" {name}의 말에 당신의 손에서 힘이 빠졌다." },
    ],
  },
};

// 3월의 마지막 밤. 12월의 대답에 따라 달라진다.
export const FINALE = {
  truthTold: {
    id: "finale_truth", img: "pm-rare-stargaze", title: "열한 번째 봄",
    text: ["집에 온 지 꼭 한 해. 생일을 모르는 아이를 위해 오늘을 생일로 정했다.", "{name:이/가} 촛불을 끄기 전에 말했다. \"그날 이야기, 계속 생각했어요. 두고 간 것도 {parent}고, 돌아온 것도 {parent}예요.\""],
    choices: [
      { label: "\"미안하다. 정말 미안하다.\"", fx: { bond: 22, heart: 4 }, memory: "생일 촛불 앞에서 들은 사과", reply: "\"용서하는 건 아직 잘 모르겠어요. 그래도 여기가 집이에요.\" 촛불이 꺼지고, 아이가 먼저 안겼다." },
      { label: "\"돌아가길 잘했다고, 매일 생각한다.\"", fx: { bond: 16, courage: 5 }, memory: "돌아가길 잘했다는 말", reply: "{name:은/는} 한참 있다가 촛불을 껐다. \"무슨 소원 빌었어?\" \"내년에도 여기서 끄게 해 달라고요.\"" },
    ],
  },
  truthPromised: {
    id: "finale_promise", img: "pm-rare-stargaze", title: "열한 번째 봄",
    text: ["집에 온 지 꼭 한 해. 생일을 모르는 아이를 위해 오늘을 생일로 정했다.", "{name:이/가} 새끼손가락을 내밀었다. \"저 한 살 더 컸어요. 약속.\""],
    choices: [
      { label: "약속대로 전부 말한다", fx: { bond: 4, courage: 4, fatigue: 10 }, memory: "약속을 지킨 생일", reply: "이야기가 끝났을 때 초는 다 녹아 있었다. \"말해 줘서 고마워요.\" 아이는 웃지 않았지만, 손을 놓지도 않았다." },
      { label: "\"아직은 안 돼.\"", fx: { bond: -12, mind: 3 }, memory: "지켜지지 않은 약속", reply: "\"...네.\" {name:은/는} 혼자 촛불을 껐다. 어른스러운 대답이었고, 그것이 마음에 걸렸다." },
    ],
  },
  truthLied: {
    id: "finale_lie", img: "pm-rare-stargaze", title: "열한 번째 봄",
    text: ["집에 온 지 꼭 한 해. 생일을 모르는 아이를 위해 오늘을 생일로 정했다.", "촛불 앞에서 {name:이/가} 편지 한 장을 꺼냈다. 지난여름 다녀간 전우의 글씨였다. \"우연이 아니었네요.\""],
    choices: [
      { label: "무릎을 꿇고 처음부터 다시 말한다", fx: { bond: -8, heart: 4, courage: 3 }, memory: "너무 늦게 들은 진실", reply: "\"처음부터 말해 줬으면 덜 아팠을 거예요.\" 그래도 아이는 방문을 잠그지 않았다." },
      { label: "편지를 난로에 넣는다", fx: { bond: -30, mind: 4, kind: -2 }, memory: "불타 버린 편지", reply: "종이는 금방 재가 되었다. {name:은/는} 아무 말도 하지 않았다. 그날부터 존댓말이 조금 더 깍듯해졌다." },
    ],
  },
};

// ---- 나머지 달에 하나씩 뽑히는 사건 (한 해에 한 번씩만)
export const POOL = [
  { id: "stray_dog", months: [1, 2, 5], img: "pm-vac-forest", title: "빗속의 강아지",
    text: ["{name:이/가} 젖은 외투 안에 무언가를 숨기고 들어왔다. 외투가 낑낑거린다."],
    choices: [
      { label: "키우게 해 준다", fx: { gold: -25, bond: 7, kind: 1, fatigue: 5 }, flag: "dog", memory: "강아지 '숯'을 데려온 날", reply: "이름은 '숯'이 되었다. 한 달에 먹이값 8G가 든다. {name:은/는} 새벽마다 먼저 일어난다." },
      { label: "새 주인을 함께 찾아 준다", fx: { heart: 3, grace: 2, fatigue: 6, bond: -2 }, memory: "강아지와 헤어진 날", reply: "이틀을 돌아다녀 방앗간 할아버지에게 맡겼다. 돌아오는 길에 {name:은/는} 여러 번 뒤를 봤다." },
      { label: "\"우리 형편에는 안 돼.\"", fx: { mind: 3, bond: -6, kind: -1 }, memory: "문밖에 두고 온 강아지", reply: "\"알아요. 말해 본 거예요.\" 아이는 너무 빨리 이해했다." },
    ] },
  { id: "dog_lost", months: [7, 10], flag: "dog", img: "bg-elf", title: "숯이 돌아오지 않는다",
    text: ["저녁이 되어도 숯이 보이지 않는다. {name:이/가} 숲 쪽을 보며 떨고 있다."],
    choices: [
      { label: "밤새 함께 찾는다", fx: { fatigue: 18, bond: 9, courage: 3 }, memory: "숯을 찾아 숲을 헤맨 밤", reply: "새벽녘 여우 굴 앞에서 숯을 찾았다. {name:은/는} 당신 등에 업힌 채 잠들었다." },
      { label: "사냥꾼에게 돈을 주고 맡긴다", fx: { gold: -45, bond: 1 }, memory: "사냥꾼이 데려온 숯", reply: "숯은 돌아왔다. {name:은/는} 사냥꾼에게 여러 번 인사하고, 당신에게는 한 번 했다." },
      { label: "\"제 발로 돌아올 거야. 자자.\"", fx: { bond: -7, courage: 4, bold: 1 }, memory: "혼자 숲에 들어간 밤", reply: "아침에 보니 {name:이/가} 흙투성이로 숯을 안고 문 앞에 앉아 있었다. 혼자 다녀온 것이다." },
    ] },
  { id: "broken_vase", months: [1, 2, 5, 7], img: "pm-act-grace", title: "깨진 꽃병",
    text: ["예절 선생의 꽃병이 깨졌다. {name:이/가} 자기가 했다고 말한다. 그런데 손에 상처가 있는 것은 옆의 아이다."],
    choices: [
      { label: "모른 척 꽃병값을 문다", fx: { gold: -40, kind: 1, bond: 5 }, memory: "대신 물어 준 꽃병", reply: "돌아오는 길에 {name:이/가} 말했다. \"걔네 집은 갚을 돈이 없대요.\" \"알고 있었다.\"" },
      { label: "\"사실을 말해야 해.\"", fx: { mind: 3, courage: 3, bond: -5, kind: -1 }, memory: "거짓말이 들통난 날", reply: "옆의 아이가 울면서 자백했다. {name:은/는} 옳은 일이라는 것을 알면서도 입술을 깨물었다." },
    ] },
  { id: "night_market", months: [2, 5], img: "pm-festival-bg", title: "야시장의 유리구슬",
    text: ["{name:이/가} 노점 앞에서 멈췄다. 안에 작은 불꽃이 든 유리구슬. 값은 40G."],
    choices: [
      { label: "사 준다", fx: { gold: -40, bond: 6, magic: 3 }, flag: "orb", memory: "불꽃이 든 유리구슬", reply: "그날부터 {name}의 방에서는 밤마다 작은 불빛이 새어 나왔다." },
      { label: "\"스스로 벌어서 사 보자.\"", fx: { fatigue: 12, body: 3, mind: 2, bold: 1 }, memory: "스스로 번 돈으로 산 구슬", reply: "{name:은/는} 보름 동안 우물물을 길어 날랐다. 구슬을 쥔 손에 물집이 잡혀 있었다." },
      { label: "못 본 척 지나간다", fx: { bond: -4, grace: 2 }, memory: "사 달라고 말하지 않은 구슬", reply: "사 달라는 말은 없었다. 다만 그 노점이 있던 자리를 지날 때마다 걸음이 느려졌다." },
    ] },
  { id: "bad_dream", months: [1, 2, 5, 7, 10], img: "pm-room-bg", title: "불타는 꿈",
    text: ["한밤중에 비명이 들렸다. {name:이/가} 땀에 젖어 앉아 있다. \"또 그 꿈이에요. 종소리가 나는데 아무도 안 와요.\""],
    choices: [
      { label: "아침까지 곁에 앉아 있는다", fx: { bond: 8, gold: -35 }, memory: "아침까지 손을 잡아 준 밤", reply: "당신은 다음 날 일을 나가지 못했다. {name:은/는} 오랜만에 늦잠을 잤다." },
      { label: "종소리를 그림으로 그려 보게 한다", fx: { heart: 5, fatigue: 8 }, keep: "drawing", memory: "꿈을 그린 그림", reply: "그림 속 종탑 옆에는 작은 사람이 서 있었다. 투구를 쓰고 있었다." },
      { label: "\"너는 강한 아이야.\"", fx: { courage: 5, bond: -4, bold: 1 }, memory: "울지 않기로 한 밤", reply: "{name:은/는} 눈물을 닦았다. 그 뒤로는 비명이 들리지 않았다. 꿈을 꾸지 않는 것인지는 알 수 없다." },
    ] },
  { id: "sword_master", months: [5, 7, 10], minStat: { courage: 28 }, img: "pm-act-sword", title: "떠돌이 검사의 제안",
    text: ["흉터투성이 검사가 {name}의 자세를 보고 멈춰 섰다. \"이 아이, 한 달만 내게 맡기시오.\""],
    choices: [
      { label: "맡긴다", fx: { courage: 9, body: 4, fatigue: 24, bond: -6 }, memory: "떠돌이 검사와 보낸 새벽들", reply: "{name:은/는} 매일 멍이 들어 돌아왔다. 그리고 매일 더 일찍 나갔다." },
      { label: "정중히 거절한다", fx: { bond: 4, grace: 2 }, memory: "검사를 돌려보낸 날", reply: "검사가 웃었다. \"아이보다 부모가 먼저 겁을 먹었군.\" {name:은/는} 그 뒷모습을 오래 보았다." },
    ] },
  { id: "tower_letter", months: [5, 7, 10], minStat: { magic: 28 }, img: "pm-act-magic", title: "마탑에서 온 편지",
    text: ["푸른 밀랍으로 봉한 편지. \"그대의 아이가 지난밤 우리 탑의 별시계를 움직였소. 시험을 청하오.\""],
    choices: [
      { label: "시험을 보게 한다", check: { by: { magic: 1, mind: 0.5 }, dc: 45 }, fx: { fatigue: 14 },
        win: { fx: { magic: 8, gold: 60 }, flag: "tower", memory: "별시계를 움직인 시험", reply: "탑의 노인은 장학금을 주며 말했다. \"열세 살이 되면 다시 오시오.\"" },
        lose: { fx: { magic: 4, bond: 3 }, memory: "별시계 앞에서의 실수", reply: "별시계는 움직이지 않았다. {name:이/가} 투덜댔다. \"어젯밤엔 됐는데.\"" } },
      { label: "편지를 숨긴다", fx: { bond: -3, fatigue: -8, heart: 2 }, flag: "hidLetter", memory: "사라진 푸른 편지", reply: "{name:은/는} 며칠 동안 우편함을 들여다보았다. 당신은 서랍을 잠갔다." },
    ] },
  { id: "noble_visit", months: [5, 7, 10], minStat: { grace: 26 }, img: "pm-act-grace", title: "백작 부인의 차 모임",
    text: ["예의 바른 고아 소녀의 소문을 들은 백작 부인이 초대장을 보냈다. 입고 갈 옷이 없다."],
    when: [{ own: "silk", text: "예의 바른 고아 소녀의 소문을 들은 백작 부인이 초대장을 보냈다. {name:이/가} 옷장 앞으로 달려갔다. 비단 드레스가 걸려 있다." }],
    choices: [
      { label: "아껴 둔 비단 드레스를 꺼낸다", own: "silk", dress: "silk", fx: { grace: 9, courage: 2, bold: 1 }, flag: "patron", memory: "비단 드레스를 입고 간 차 모임", reply: "{name:이/가} 들어서자 이야기 소리가 멈췄다. 부인이 옆자리의 방석을 두드렸다." },
      { label: "비단옷을 급히 지어 입힌다", lack: "silk", give: "silk", fx: { gold: -90, grace: 6, bold: 1 }, flag: "patron", memory: "처음 입어 본 비단옷", reply: "{name:은/는} 찻잔을 한 번도 부딪치지 않았다. 부인이 다음 달 초대장을 직접 건넸다." },
      { label: "깨끗이 빤 평상복으로 간다", check: { by: { grace: 1, courage: 0.5 }, dc: 40 }, fx: { fatigue: 8 },
        win: { fx: { grace: 7, courage: 4 }, flag: "patron", memory: "빤 옷을 입고 간 차 모임", reply: "누군가 옷을 보고 웃자 {name:이/가} 말했다. \"제 옷은 제가 빨아요.\" 부인이 먼저 손뼉을 쳤다." },
        lose: { fx: { grace: 2, bond: 3 }, memory: "웃음거리가 된 차 모임", reply: "비웃음 속에서도 끝까지 앉아 있었다. 돌아오는 마차에서야 당신 소매에 얼굴을 묻었다." } },
      { label: "거절 편지를 쓴다", fx: { mind: 3, bond: 3 }, memory: "가지 않은 차 모임", reply: "둘이서 정중한 거절 편지를 세 번 고쳐 썼다. 세 번째 편지는 꽤 멋졌다." },
    ] },
  { id: "plague_child", months: [2, 5, 7], img: "pm-act-job", title: "열병이 도는 골목",
    text: ["강 건너 골목에 열병이 돈다. 치유사가 일손을 구한다. {name:이/가} 손을 들었다."],
    choices: [
      { label: "함께 간다", fx: { fatigue: 22, heart: 5, mind: 4, bond: 5, kind: 1, gold: -20 }, keep: "stone", memory: "열병 골목의 일주일", reply: "일주일 뒤 골목의 아이 하나가 {name}에게 돌멩이를 선물했다. 아이가 가진 가장 예쁜 돌이었다." },
      { label: "약값만 보낸다", fx: { gold: -45, grace: 3 }, memory: "강 건너로 보낸 약값", reply: "치유사가 감사 편지를 보냈다. {name:은/는} 편지를 읽고 물었다. \"돈이 없었으면 어떡했을까요?\"" },
      { label: "문을 닫고 지나가길 기다린다", fx: { fatigue: -12, bond: -4, kind: -1 }, memory: "닫아 둔 창문", reply: "병은 우리 집을 지나갔다. 골목에서는 세 집의 불이 꺼졌다." },
    ] },
  { id: "tobi_gift", months: [5, 7], flag: "tobiFriend", img: "pm-vac-forest", title: "토비의 비밀 기지",
    text: ["토비가 나무 위 오두막에 {name:을/를} 초대했다. 하룻밤 자고 오고 싶다고 한다."],
    choices: [
      { label: "허락한다", fx: { fatigue: -16, courage: 3, heart: 3, bond: -3, bold: 1 }, memory: "나무 위에서 본 별", reply: "아침에 돌아온 {name}의 머리에 나뭇잎이 붙어 있었다. 하루 만에 할 이야기가 산더미였다." },
      { label: "해가 지기 전에 돌아오게 한다", fx: { bond: 2, grace: 2, bold: -1 }, memory: "일찍 돌아온 저녁", reply: "{name:은/는} 정확히 해 질 녘에 돌아왔다. 그리고 창가에서 숲을 보았다." },
    ] },
  { id: "tobi_fight", months: [5, 7], flag: "tobiCold", img: "pm-festival-bg", title: "찢어진 소매",
    text: ["{name:이/가} 찢어진 소매로 돌아왔다. 토비와 싸웠다고 한다. \"먼저 때린 건 저예요.\""],
    choices: [
      { label: "이유를 먼저 묻는다", fx: { bond: 6, heart: 3, fatigue: 5 }, flag: "tobiFriend", memory: "먼저 이유를 물어봐 준 일", reply: "\"{parent} 욕을 했어요.\" 다음 날 토비가 쭈뼛거리며 사과하러 왔다. {name}도 사과했다." },
      { label: "토비네 집에 데려가 사과시킨다", fx: { grace: 5, bond: -7 }, flag: "tobiFriend", memory: "억울했던 사과", reply: "{name:은/는} 똑바로 서서 사과했다. 돌아오는 길에는 세 걸음 뒤에서 걸었다." },
      { label: "제대로 싸우는 법을 가르친다", fx: { courage: 6, grace: -4, bold: 1 }, memory: "주먹 쥐는 법", reply: "\"엄지는 밖으로.\" 당신은 이것이 옳은 일인지 확신하지 못했다. {name:은/는} 확신하는 듯했다." },
    ] },
  { id: "tax_collector", months: [1, 2, 7, 10], img: "pm-crest", title: "전쟁세 징수관",
    text: ["징수관이 문을 두드렸다. 밀린 전쟁세 60G. {name:이/가} 문 뒤에서 자기 저금통을 안고 있다."],
    choices: [
      { label: "당신이 전부 낸다", fx: { gold: -60, bond: 4 }, memory: "저금통을 돌려받은 날", reply: "\"이건 네 것이다.\" {name:은/는} 저금통을 침대 밑이 아니라 식탁 위에 올려 두었다." },
      { label: "저금통을 빌린다", fx: { gold: -25, bond: -5, mind: 4 }, memory: "빌려준 저금통", reply: "{name:은/는} 차용증을 쓰자고 했다. 이자까지 적혀 있었다." },
      { label: "공훈 증서를 보여 주며 깎는다", check: { by: { grace: 0.7, mind: 0.7 }, dc: 30 }, fx: { fatigue: 4 },
        win: { fx: { grace: 3, mind: 2 }, memory: "징수관을 돌려보낸 말솜씨", reply: "{name:이/가} 증서의 조항을 또박또박 읽었다. 징수관은 모자를 고쳐 쓰고 돌아갔다." },
        lose: { fx: { gold: -75 }, memory: "더 비싸진 세금", reply: "징수관은 연체료를 붙였다. {name:이/가} 중얼거렸다. \"글씨가 작아서 못 봤어요.\"" } },
    ] },
  ...MORE_POOL,
];

// ---- 일정 도중 벌어지는 작은 일 (그 달에 그 일정을 넣었을 때만)
export const MINI = [
  { act: "sword", id: "m_sword", img: "pm-act-sword", title: "부러진 나무 검", text: ["대련 중에 {name}의 검이 부러졌다. 상대는 두 살 위. 사범이 멈출지 묻는다."],
    choices: [{ label: "계속하게 한다", fx: { courage: 5, fatigue: 10 }, reply: "반 토막 난 검으로 끝까지 버텼다. 졌지만 상대가 먼저 고개를 숙였다." }, { label: "멈추게 한다", fx: { mind: 2, bond: 2, fatigue: -4 }, reply: "\"질 것 같아서가 아니라 다칠 것 같아서죠?\" {name:이/가} 확인하듯 물었다." }] },
  { act: "study", id: "m_study", img: "pm-act-magic", title: "금지된 책장", text: ["{name:이/가} 잠긴 책장 앞에 서 있다. 전쟁 기록이 꽂힌 칸이다."],
    choices: [{ label: "열쇠를 준다", fx: { mind: 6, bond: -4, fatigue: 6 }, flag: "warBook", reply: "사흘 뒤 책은 제자리에 돌아왔다. 한 쪽이 접혀 있었다. 불탄 마을의 이름이 적힌 쪽이었다." }, { label: "다른 책을 골라 준다", fx: { heart: 4, bond: 1 }, reply: "바다를 건너는 고래 이야기였다. {name:은/는} 두 번 읽었다." }] },
  { act: "magic", id: "m_magic", img: "pm-act-magic", title: "푸른 불꽃", text: ["가르친 적 없는 푸른 불꽃이 {name}의 손에서 피었다. 선생의 얼굴이 굳었다."],
    choices: [{ label: "더 키워 보게 한다", fx: { magic: 7, fatigue: 14, bold: 1 }, reply: "불꽃이 천장까지 닿았다가 꺼졌다. 그을음 속에서 {name:이/가} 웃고 있었다." }, { label: "불꽃을 끄는 법부터 배우게 한다", fx: { magic: 2, mind: 4 }, reply: "켜는 것보다 끄는 것이 세 배는 어려웠다. {name:은/는} 결국 해냈다." }] },
  { act: "manners", id: "m_manners", img: "pm-act-grace", title: "발을 밟힌 춤", text: ["춤 연습 짝이 일부러 {name}의 발을 밟는다."],
    choices: [{ label: "웃으며 끝까지 추게 한다", fx: { grace: 5, fatigue: 8, bold: -1 }, reply: "마지막 인사까지 완벽했다. 집에 와서야 신발을 벗고 부은 발을 보여 주었다." }, { label: "되밟아도 된다고 한다", fx: { courage: 4, grace: -2, bold: 1 }, reply: "딱 한 번, 아주 우아하게 밟았다고 한다." }] },
  { act: "music", id: "m_music", img: "pm-rare-stargaze", title: "모르는 자장가", text: ["{name:이/가} 처음 듣는 자장가를 흥얼거린다. 선생이 악보로 적어도 되느냐고 물었다."],
    choices: [{ label: "적게 한다", fx: { gold: 35, heart: 3, bond: -2 }, reply: "노래는 마을에 퍼졌다. {name:은/는} 조금 자랑스럽고 조금 서운한 얼굴이었다." }, { label: "둘만의 노래로 남겨 둔다", fx: { bond: 5, heart: 2, fatigue: 3 }, reply: "그날 밤 당신은 자장가의 두 번째 소절을 배웠다." }] },
  { act: "healer", id: "m_healer", img: "pm-act-job", title: "적국의 병사", text: ["숨어 있던 적국 병사가 실려 왔다. 다친 손이 {name}의 소매를 잡았다."],
    choices: [{ label: "치료하게 한다", fx: { heart: 5, kind: 1, fatigue: 10 }, reply: "\"아픈 건 똑같네요.\" 붕대를 감는 손이 끝까지 떨리지 않았다." }, { label: "경비대에 알린다", fx: { gold: 40, mind: 2, kind: -1 }, reply: "포상금이 나왔다. {name:은/는} 그 돈을 세어 보고 서랍에 넣었다." }] },
  { act: "inn", id: "m_inn", img: "pm-act-job", title: "손님이 두고 간 지갑", text: ["{name:이/가} 묵직한 지갑을 주웠다. 주인은 이미 마을을 떠났다."],
    choices: [{ label: "쫓아가서 돌려준다", fx: { body: 3, kind: 1, fatigue: 9 }, reply: "다음 마을까지 뛰었다. 손님은 지갑보다 {name}의 신발을 보고 놀랐다." }, { label: "살림에 보탠다", fx: { gold: 55, kind: -1, bond: -2 }, reply: "식탁에 고기가 올랐다. {name:은/는} 맛있다고 두 번 말했다." }] },
  { act: "farm", id: "m_farm", img: "pm-vac-forest", title: "도망친 황소", text: ["황소가 울타리를 부쉈다. {name:이/가} 길 한가운데 서 있다."],
    choices: [{ label: "\"눈을 피하지 마!\"", fx: { courage: 5, body: 2, fatigue: 9 }, reply: "황소가 한 뼘 앞에서 멈췄다. {name:은/는} 이마를 쓰다듬고 나서야 주저앉았다." }, { label: "몸을 던져 끌어낸다", fx: { bond: 7, gold: -30 }, reply: "당신은 갈비뼈에 금이 갔다. 약값이 들었지만 {name:이/가} 일주일 내내 죽을 끓였다." }] },
  { act: "courier", id: "m_courier", img: "bg-elf", title: "두 갈래 숲길", text: ["급한 약이다. 지름길은 늑대가 나오는 숲이다."],
    choices: [{ label: "지름길로 간다", check: { by: { courage: 0.8, body: 0.6 }, dc: 24 }, fx: { fatigue: 8 }, win: { fx: { courage: 5, gold: 35 }, reply: "약은 제때 닿았다. 늑대는 두 마리였다고, 나중에야 말했다." }, lose: { fx: { fatigue: 14, courage: 1 }, reply: "나무 위에서 밤을 새웠다. 약병은 품 안에서 무사했다." } }, { label: "돌아가는 길로 간다", fx: { fatigue: 5, mind: 2 }, reply: "하루 늦었지만 환자는 기다려 주었다. {name:은/는} 길가 약초의 이름을 다섯 개 더 외웠다." }] },
  { act: "nap", id: "m_nap", img: "pm-room-bg", title: "늦은 아침", text: ["해가 중천이다. {name:은/는} 이불 속에서 책을 읽고 있다."],
    choices: [{ label: "하루 더 쉬게 한다", fx: { fatigue: -12, bold: -1 }, reply: "이불 속에서 웃음소리가 났다. 책이 아주 재미있는 모양이다." }, { label: "함께 집을 고친다", fx: { body: 3, bond: 4, fatigue: 8 }, reply: "지붕 위에서 먹은 점심이 그달의 가장 좋은 일이 되었다." }] },
  { act: "play", id: "m_play", img: "pm-vac-forest", title: "대장 뽑기", text: ["아이들이 대장을 뽑는다. {name:이/가} 당신을 힐끗 본다."],
    choices: [{ label: "나서 보라고 눈짓한다", fx: { courage: 3, grace: 2, bold: 1, fatigue: 5 }, reply: "첫 명령은 \"제일 작은 애부터 간식 먹기\"였다." }, { label: "모른 척한다", fx: { heart: 3, bond: -1 }, reply: "{name:은/는} 부대장이 되었다. 대장보다 바빠 보였다." }] },
  { act: "outing", id: "m_outing", img: "pm-vac-beach", title: "조개껍데기 두 개", text: ["{name:이/가} 조개껍데기 두 개를 주웠다. 하나는 예쁘고 하나는 깨졌다. \"하나 골라요.\""],
    choices: [{ label: "예쁜 것을 고른다", fx: { bond: 3, heart: 2 }, reply: "\"그럴 줄 알았어요. 제일 예쁜 걸 주고 싶었거든요.\"" }, { label: "깨진 것을 고른다", fx: { bond: 6, kind: 1, courage: -1 }, reply: "{name:은/는} 한참 조개를 보다가 말했다. \"저도 그렇게 골랐어요?\"" }] },
  ...MORE_MINI,
];

// ---- 저녁의 대화 (한 달에 하나)
export const TALKS = [
  { id: "t_name", max: 3, text: "\"{parent:이라고/라고} 불러도... 돼요?\"",
    choices: [{ label: "\"언제든지.\"", fx: { bond: 6, bold: -1 }, reply: "그날 {name:은/는} 볼일도 없이 세 번이나 불렀다." }, { label: "\"편할 때, 네가 부르고 싶을 때.\"", fx: { bond: 3, mind: 2, bold: 1 }, reply: "{name:은/는} 고개를 끄덕였다. 일주일 뒤, 문득 자연스럽게 불렀다." }] },
  { id: "t_strong", text: "\"강한 사람은 안 울어요?\"",
    choices: [{ label: "\"강한 사람도 운단다.\"", fx: { heart: 4, bond: 2, courage: -1 }, reply: "\"{parent}도요?\" \"나도.\" 아이가 조금 놀란 얼굴을 했다." }, { label: "\"울 시간에 한 걸음 더 가는 거야.\"", fx: { courage: 4, bond: -2 }, reply: "{name:은/는} 그 말을 공책에 적었다." }] },
  { id: "t_money", poor: true, text: "\"우리 돈 없어요? 저 빵 하나만 먹어도 돼요.\"",
    choices: [{ label: "\"그런 걱정은 어른이 하는 거야.\"", fx: { bond: 4, gold: -15 }, reply: "그날 저녁은 일부러 빵을 세 개 구웠다." }, { label: "장부를 함께 펼친다", fx: { mind: 5, fatigue: 5 }, reply: "{name:은/는} 장부에서 틀린 덧셈을 하나 찾아냈다. 당신 것이었다." }] },
  { id: "t_tired", tired: true, text: "\"저 안 힘들어요. 진짜예요.\" 눈 밑이 까맣다.",
    choices: [{ label: "내일 하루를 통째로 비운다", fx: { fatigue: -16, gold: -20, bond: 3 }, reply: "{name:은/는} 점심때까지 자고 일어나 배고프다고 했다." }, { label: "\"장하다. 조금만 더 하자.\"", fx: { fatigue: 6, courage: 3, bond: -3 }, reply: "\"네!\" 대답이 너무 빨랐다." }] },
  { id: "t_future", text: "\"저는 커서 뭐가 돼요?\"",
    choices: [{ label: "\"뭐든 될 수 있어.\"", fx: { heart: 2, bond: 3 }, reply: "\"뭐든은 너무 많은데...\" {name:은/는} 손가락을 꼽기 시작했다." }, { label: "\"지금 제일 잘하는 걸 해 보렴.\"", fx: { best: 4, bond: -1 }, reply: "{name:은/는} 진지하게 고개를 끄덕였다. 다음 날 아침 일찍 일어났다." }] },
  { id: "t_ribbon", flag: "ribbonKept", text: "{name:이/가} 그을린 리본을 내민다. \"이거, 묶어 줄 수 있어요?\"",
    choices: [{ label: "서툴게라도 묶어 준다", give: "ribbon_old", fx: { bond: 7, grace: -1 }, reply: "리본은 비뚤어졌다. {name:은/는} 하루 종일 풀지 않았다." }, { label: "묶는 법을 가르쳐 준다", fx: { grace: 4, bond: 1 }, reply: "세 번 만에 혼자 해냈다. 거울을 보는 얼굴이 조금 어른스러웠다." }] },
  { id: "t_ribbon2", flag: "ribbonNew", text: "{name}의 베개 밑에서 그을린 옛 리본이 나왔다.",
    choices: [{ label: "제자리에 돌려놓는다", fx: { bond: 4 }, reply: "다음 날 {name:은/는} 옛 리본과 새 리본을 함께 매고 나왔다." }, { label: "꿰매어 말없이 건넨다", fx: { bond: 6, fatigue: 4, heart: 1 }, reply: "\"...버린 거 아니었어요.\" \"알아.\"" }] },
  { id: "t_dog", flag: "dog", text: "숯이 {name}의 신발을 물어뜯었다. {name:이/가} 숯을 숨기고 있다.",
    choices: [{ label: "새 신발을 산다", fx: { gold: -25, bond: 4 }, reply: "숯은 새 신발 상자에 들어가 잤다." }, { label: "신발을 직접 꿰매게 한다", fx: { mind: 2, body: 2, bond: -1 }, reply: "삐뚤빼뚤한 바늘땀 사이로 발가락이 보였다. {name:은/는} 마음에 들어 했다." }] },
  { id: "t_fest", flag: "festWin", text: "수확의 관을 만지작거리던 {name:이/가} 말했다. \"다음에도 이겨야 해요?\"",
    choices: [{ label: "\"아니. 재미있었으면 됐어.\"", fx: { bond: 5, fatigue: -5, bold: -1 }, reply: "{name:은/는} 관을 숯검정 묻은 냄비 위에 걸어 두었다. 꽤 어울렸다." }, { label: "\"이길 수 있다면 이겨야지.\"", fx: { best: 5, bond: -3, bold: 1 }, reply: "\"그럼 내일부터 다시 할래요.\" 눈빛이 달라졌다." }] },
  { id: "t_war", min: 4, text: "\"전쟁에서 사람을... 죽여 봤어요?\"",
    choices: [{ label: "\"그래.\"", fx: { courage: 3, mind: 2, bond: -3 }, reply: "긴 침묵 끝에 {name:이/가} 물었다. \"꿈에 나와요?\" \"그래.\" \"저도 꿈꿔요.\"" }, { label: "\"그 이야기는 하지 말자.\"", fx: { bond: -1, grace: 2 }, reply: "{name:은/는} 더 묻지 않았다. 대신 당신의 찻잔을 채워 주었다." }] },
  { id: "t_hurt", flag: "tobiHurt", text: "\"제가 더 잘했으면 토비가 안 다쳤을까요?\"",
    choices: [{ label: "\"네 탓이 아니야.\"", fx: { bond: 6, kind: 1 }, reply: "{name:은/는} 대답 대신 당신 어깨에 머리를 기댔다." }, { label: "\"다음에는 할 수 있게 준비하자.\"", fx: { best: 4, fatigue: 5 }, reply: "{name:이/가} 고개를 들었다. 울음은 멈춰 있었다." }] },
  { id: "t_saved", flag: "savedTobi", text: "\"토비네 엄마가 저를 안아 줬어요. 냄새가... 우리 엄마랑 비슷했어요.\"",
    choices: [{ label: "엄마 이야기를 들려 달라고 한다", fx: { heart: 4, bond: 4, fatigue: 5 }, reply: "빵 냄새, 노래, 남색 리본. {name:은/는} 새벽까지 이야기했다." }, { label: "말없이 안아 준다", fx: { bond: 6 }, reply: "\"{parent} 냄새는 가죽 냄새예요.\" \"싫어?\" \"아니요.\"" }] },
  { id: "t_star", text: "\"별은 누가 켜요?\"",
    choices: [{ label: "이야기를 지어낸다", fx: { heart: 3, magic: 1 }, reply: "별을 켜는 거인 이야기였다. 거인의 이름은 {name:이/가} 지었다." }, { label: "별자리를 가르친다", fx: { mind: 3, magic: 2, fatigue: 4 }, reply: "{name:은/는} 북쪽 별을 기준으로 집을 찾는 법을 외웠다." }] },
  { id: "t_letter", flag: "hidLetter", text: "\"파란 편지... 서랍에 있던 거, 봤어요.\"",
    choices: [{ label: "사과하고 돌려준다", fx: { bond: 3, magic: 4 }, reply: "\"무서웠어요? 제가 떠날까 봐?\" 당신은 고개를 끄덕였다." }, { label: "\"너를 위해서였다.\"", fx: { bond: -8, bold: 1 }, reply: "\"저한테 물어보지도 않고요?\" 처음 듣는 목소리였다." }] },
  { id: "t_cook", text: "{name:이/가} 차린 저녁은 까맣게 탔다. \"먹지 마세요...\"",
    choices: [{ label: "끝까지 먹는다", fx: { bond: 6, fatigue: 2, gold: -10 }, reply: "배탈이 났다. 그래도 {name:은/는} 밤새 웃음을 참지 못했다." }, { label: "다시 함께 만든다", fx: { mind: 2, body: 1, bond: 2 }, reply: "두 번째 스튜는 먹을 만했다. 세 번째는 맛있을 것 같다." }] },
  { id: "t_friend", text: "\"친구는 어떻게 만들어요?\"",
    choices: [{ label: "\"먼저 이름을 물어봐.\"", fx: { heart: 2, bold: 1, courage: 1 }, reply: "다음 날 {name:은/는} 이름을 네 개나 알아 왔다." }, { label: "\"좋은 사람이면 저절로 생긴단다.\"", fx: { grace: 3, bold: -1 }, reply: "{name:은/는} 우물가에 가만히 앉아 있었다. 해 질 녘에 한 아이가 옆에 앉았다." }] },
  ...MORE_TALKS,
];

export const ENDINGS = {
  courage: { title: "검을 쥔 아이", img: "pm-act-sword", text: "열한 살 {name}의 손에는 굳은살이 박였다. 지키고 싶은 것이 생긴 사람의 손이다." },
  mind: { title: "불을 끄지 않는 아이", img: "pm-act-magic", text: "{name}의 방에서는 늦도록 책장 넘기는 소리가 난다. 질문은 매일 하나씩 더 어려워진다." },
  magic: { title: "별을 움직이는 아이", img: "pm-act-magic", text: "{name:이/가} 창가에 서면 별빛이 조금 가까워진다. 아직 아무도 그 이유를 모른다." },
  grace: { title: "고개를 숙이지 않는 아이", img: "pm-act-grace", text: "{name:이/가} 방에 들어서면 어른들이 자세를 고친다. 아이는 그것을 알고 있다." },
  heart: { title: "노래를 기억하는 아이", img: "pm-rare-stargaze", text: "{name}의 노래에는 돌아오지 못한 사람들이 산다. 듣는 이는 누구나 한 사람쯤 떠올린다." },
  body: { title: "들판을 달리는 아이", img: "pm-vac-forest", text: "{name:은/는} 이 마을에서 가장 빨리, 가장 멀리 달린다. 이제는 무엇에게서 도망치는 것이 아니다." },
  balanced: { title: "모든 문 앞에 선 아이", img: "pm-vac-beach", text: "{name:은/는} 무엇 하나 특별하지 않다고 투덜댄다. 당신은 그 말이 모든 문이 열려 있다는 뜻임을 안다." },
  healer: { title: "작은 치유사", img: "pm-act-job", text: "다친 새도, 우는 아이도 {name}에게 온다. 아이는 아픈 곳을 묻기 전에 먼저 곁에 앉는다." },
  frail: { title: "앓아누운 봄", img: "pm-room-bg", text: "{name:은/는} 창가 침대에서 열한 살을 맞았다. 너무 많은 것을 너무 빨리 해내려 했던 한 해였다. 봄볕 아래에서, 이제 천천히 숨을 고른다." },
  closed: { title: "방문을 닫은 아이", img: "pm-room-bg", text: "{name:은/는} 예의 바르고, 손이 가지 않는다. 방문은 언제나 닫혀 있다. 당신은 문 앞에서 노크할 말을 고른다." },
};
