// 옷, 장신구, 살림, 선물, 추억. months는 장터에 나오는 달(0=4월 ... 11=3월), 없으면 일 년 내내 있다.
// help: 입고 있을 때 { chance: { 일정: 성공률 % }, check: { 능력치: 겨루기 % }, tire: 일정마다 피로 }
// flag: 사는 것이 아니라 이야기 속에서 얻는 것

export const OUTFITS = {
  play: { name: "평상복", price: 0, help: {}, desc: "처음 이 집에 온 다음 날 지어 준 옷." },
  apron: { name: "약초 앞치마", price: 40, help: { chance: { healer: 8, inn: 8, farm: 8 } }, desc: "주머니가 깊어서 약초도 빵도 들어간다.",
    first: "{name:은/는} 주머니에 손을 넣어 보더니, 한참 동안 빼지 않았다. \"여기 다 들어가요.\"" },
  training: { name: "가죽 훈련복", price: 48, help: { chance: { sword: 8, courier: 8 }, check: { courage: 5 } }, desc: "팔꿈치를 덧댄 조끼와 손목 끈.",
    first: "손목 끈을 묶어 주자 {name:이/가} 주먹을 쥐었다 폈다. \"이거 입으면 안 져요?\" \"덜 다친다.\"" },
  school: { name: "남색 학생복", price: 52, help: { chance: { study: 8, manners: 5 }, check: { mind: 5 } }, desc: "하얀 깃에 붉은 매듭. 도시 아이들이 입는 옷.",
    first: "{name:은/는} 거울 앞에서 깃을 세 번 고쳤다. \"저, 진짜 학생 같아요?\"" },
  festival: { name: "수확제 드레스", price: 75, months: [3, 4, 5, 6], help: { chance: { music: 8 }, check: { heart: 6, body: 3 } }, desc: "치맛단에 별을 수놓은 축제 옷.",
    first: "{name:이/가} 한 바퀴 돌았다. 치맛단의 별이 함께 돌았다. 그러고는 한 바퀴를 더 돌았다." },
  winter: { name: "털 망토", price: 62, months: [6, 7, 8, 9, 10], help: { tire: { months: [7, 8, 9, 10], less: 2 }, check: { body: 6 } }, desc: "겨울바람이 들지 않는다. 11월부터 2월까지 일정마다 피로가 2 덜 쌓인다.",
    first: "망토를 둘러 주자 {name}의 얼굴이 털 속에 반쯤 묻혔다. \"따뜻해요.\" 목소리도 묻혔다." },
  star: { name: "별밤 로브", price: 90, months: [3, 4, 5, 6, 7, 8, 9, 10], help: { chance: { magic: 10 }, check: { magic: 7 } }, desc: "밤이 되면 수놓은 별이 희미하게 빛난다.",
    first: "불을 끄자 옷의 별이 하나씩 켜졌다. {name:은/는} 그날 밤 옷을 입은 채 잠들었다." },
  silk: { name: "비단 드레스", price: 105, months: [4, 5, 6, 7, 8, 9, 10], help: { chance: { manners: 8 }, check: { grace: 9 } }, desc: "금실 덩굴을 수놓았다. 걸으면 물소리가 난다.",
    first: "{name:은/는} 앉지도 못하고 서 있었다. \"구겨질까 봐요.\" 앉아도 된다고 세 번 말해 주었다." },
};

export const WEARS = {
  ribbon_old: { name: "그을린 리본", flag: "ribbonKept", help: { check: { heart: 4 } }, desc: "불탄 마을에서 쥐고 나온 것. 끝이 까맣다." },
  ribbon_new: { name: "남색 리본", flag: "ribbonNew", help: { check: { courage: 4 } }, desc: "새로 시작하자며 사 준 리본." },
  crown: { name: "수확의 관", flag: "festWin", help: { check: { courage: 3, grace: 3 } }, desc: "밀 이삭과 단풍으로 엮은 우승자의 관." },
  flower: { name: "들꽃 화관", price: 15, months: [0, 1, 2, 3, 4, 11], help: { check: { heart: 4 } }, desc: "시들지 않게 마법을 걸었다고 한다.",
    first: "{name:이/가} 고개를 숙였다. 화관을 씌워 주자 천천히, 아주 조심스럽게 고개를 들었다." },
  beret: { name: "빨간 베레모", price: 26, months: [5, 6, 7, 8, 9, 10], help: { check: { mind: 4 } }, desc: "화가 할아버지가 쓰던 것과 똑같이 생겼다.",
    first: "\"이렇게요? 아니면 이렇게?\" {name:은/는} 모자를 열두 번 고쳐 썼다." },
  pin: { name: "은별 머리핀", price: 40, months: [2, 3, 4, 5, 6, 7, 8, 9], help: { check: { magic: 5 } }, desc: "별똥별이 떨어진 자리에서 캔 은이라고 한다.",
    first: "\"진짜 별이에요?\" 장사꾼은 진짜라고 했다. {name:은/는} 반만 믿는 얼굴로 꼭 쥐었다." },
};

// 한 번 사면 계속 쓰는 살림. grow: 그 일정에서 능력치가 15% 더 는다. less: 피로가 그만큼 덜 쌓이거나 더 풀린다
export const TOOLS = {
  blanket: { name: "거위털 이불", icon: "nap", price: 42, less: { nap: 5 }, desc: "집에서 쉴 때 피로가 5 더 풀린다.",
    first: "{name:이/가} 이불 속에서 얼굴만 내밀었다. \"구름을 산 거예요?\"" },
  boots: { name: "튼튼한 장화", icon: "courier", price: 38, less: { farm: 2, courier: 2 }, desc: "농장 일과 배달의 피로가 2씩 덜 쌓인다.",
    first: "비가 오지 않는 날이었지만 {name:은/는} 일부러 웅덩이를 찾아다녔다." },
  lamp: { name: "책상 등불", icon: "study", price: 45, grow: ["study"], desc: "글공부로 능력이 15% 더 는다.",
    first: "그날 밤 {name}의 방에서 불빛이 오래 새어 나왔다. 책장은 세 쪽 넘어가 있었다." },
  woodsword: { name: "참나무 목검", icon: "sword", price: 45, grow: ["sword"], desc: "검술 도장에서 능력이 15% 더 는다.",
    first: "{name:은/는} 목검에 이름을 붙였다. 무슨 이름인지는 비밀이라고 했다." },
  harp: { name: "작은 하프", icon: "music", price: 55, grow: ["music"], desc: "노래와 하프로 능력이 15% 더 는다.",
    first: "첫 줄을 튕기자 {name}의 눈이 커졌다. 저녁 내내 같은 음을 튕겼다. 조금 시끄러웠다." },
  starmap: { name: "별 지도", icon: "magic", price: 55, grow: ["magic"], desc: "마법 수업으로 능력이 15% 더 는다.",
    first: "지도를 천장에 붙였다. {name:은/는} 누워서 별을 세다가 서른일곱에서 잠들었다." },
  teaset: { name: "꽃무늬 찻잔", icon: "manners", price: 45, grow: ["manners"], desc: "예절 교실에서 능력이 15% 더 는다.",
    first: "\"차 드시겠어요?\" 새끼손가락을 세운 {name:이/가} 맹물을 따라 주었다." },
  herbal: { name: "약초 도감", icon: "healer", price: 35, grow: ["healer"], desc: "치유사 조수 일로 능력이 15% 더 는다.",
    first: "{name:은/는} 마당의 풀을 전부 뽑아 왔다. 도감과 맞춰 보니 전부 잡초였다." },
};

// 한 달에 하나, 바로 건네는 선물. 같은 선물은 되풀이할수록 덜 기뻐한다
export const GIFTS = {
  tart: { name: "사과 타르트", price: 15, fx: { bond: 3, fatigue: -4 }, desc: "갓 구워 아직 뜨겁다.",
    say: ["{name:은/는} 반을 잘라 당신 접시에 올렸다. 입가에 부스러기가 묻어 있었다.", "\"또 타르트예요?\" 말은 그렇게 했지만 접시는 비어 있었다."] },
  tea: { name: "꿀차", price: 18, fx: { fatigue: -13 }, desc: "목과 어깨가 풀린다.",
    say: ["두 손으로 잔을 감싼 {name}의 어깨가 천천히 내려갔다.", "{name:은/는} 이제 꿀을 몇 숟갈 넣어야 하는지 안다."] },
  salve: { name: "약초 찜질", price: 32, fx: { fatigue: -22, bond: 1 }, desc: "치유사가 달인 진한 약초.",
    say: ["\"냄새나요...\" 투덜대던 {name:은/는} 5분 만에 잠들었다.", "냄새에는 이제 익숙해진 모양이다."] },
  book: { name: "모험 이야기책", price: 30, fx: { mind: 2, heart: 1, bond: 1 }, desc: "고래를 타고 바다를 건너는 이야기.",
    say: ["\"다음 권은요?\" 책을 준 지 이틀 만에 {name:이/가} 물었다.", "{name:은/는} 이번 이야기의 결말이 마음에 들지 않는다며 새로 썼다."] },
  doll: { name: "나무 인형", price: 35, fx: { heart: 1.5, bond: 4 }, desc: "팔다리가 움직인다. 얼굴은 비어 있다.",
    say: ["{name:은/는} 인형에 얼굴을 그려 넣었다. 투구를 쓴 얼굴이었다.", "인형이 둘이 되었다. 창가에 나란히 앉아 밖을 본다."] },
  kite: { name: "제비 연", price: 28, fx: { courage: 1.5, body: 1, bond: 2 }, months: [0, 1, 5, 6, 7, 11], desc: "바람 부는 언덕에서 날려 보자.",
    say: ["연은 두 번 떨어지고 세 번째에 날았다. {name:이/가} 소리쳤다. \"놓치지 마요!\"", "이번에는 {name:이/가} 줄을 잡는 법을 당신에게 가르쳐 주었다."] },
  candy: { name: "별사탕 한 봉지", price: 20, fx: { magic: 1.5, bond: 2 }, desc: "혀에 닿으면 반짝인다.",
    say: ["{name:이/가} 혀를 내밀어 보였다. 정말로 반짝거렸다.", "{name:은/는} 색깔별로 나눠 놓고 파란 것부터 먹었다."] },
};

// 이야기의 선택이 남기는 물건. 사고팔 수 없고 추억 상자에 모인다
export const KEEPSAKES = {
  orb: { name: "불꽃이 든 유리구슬", icon: "magic", flag: "orb", text: "흔들면 안에서 작은 불꽃이 뒤척인다. 아직 한 번도 꺼지지 않았다." },
  bluewax: { name: "푸른 밀랍 봉인", icon: "study", flag: "tower", text: "마탑의 문장이 찍혀 있다. \"열세 살이 되면 다시 오시오.\"" },
  invite: { name: "백작 부인의 초대장", icon: "manners", flag: "patron", text: "장미 냄새가 난다. {name:은/는} 이 냄새를 어려워한다." },
  collar: { name: "숯의 첫 목줄", icon: "play", flag: "dog", text: "벌써 작아졌다. 숯은 매달 조금씩 큰다." },
  stone: { name: "골목 아이의 돌멩이", icon: "healer", text: "물에 적시면 무지개색이 된다. 열병이 돌던 골목에서 받았다." },
  shell: { name: "호숫가의 조개", icon: "outing", flag: "tobiFriend", text: "토비가 말없이 쥐여 준 것. 귀에 대면 여름 소리가 난다." },
  drawing: { name: "종탑을 그린 그림", icon: "heart", text: "종탑 옆에 투구를 쓴 작은 사람이 서 있다. 가까이 보면 울고 있다." },
  scarf: { name: "비뚤배뚤한 목도리", icon: "nap", text: "당신 목에는 짧고 {name}의 목에는 길다. 둘 다 한 번씩 매 보았다." },
  portrait: { name: "둘의 초상화", icon: "heart", text: "둘 다 어색하게 웃고 있다. 화가는 이 표정이 제일 좋다고 했다." },
  key: { name: "녹슨 열쇠", icon: "retry", text: "불탄 마을에서 가져온 것. 맞는 문은 이제 없다. 그래도 버리지 않는다." },
  seed: { name: "이름 모를 씨앗", icon: "farm", text: "떠돌이 상인은 마음을 준 만큼 자란다고 했다. 창가에 심어 두었다." },
  coin: { name: "첫 품삯", icon: "coin", text: "쓰지 않기로 한 동전 한 닢. {name}의 이가 난 자국이 있다. 진짜인지 깨물어 보았다고 한다." },
  medal: { name: "녹인 훈장", icon: "sword", text: "훈장이던 쇠로 만든 작은 종. 흔들면 맑은 소리가 난다." },
  letter: { name: "부치지 못한 편지", icon: "study", text: "받는 사람 자리에 '엄마'라고 적혀 있다. 봉투는 풀로 단단히 붙였다." },
  wish: { name: "소원을 적은 별종이", icon: "moon", text: "무엇을 적었는지 물으면 {name:은/는} 귀가 빨개진다." },
};

// ---- 마을의 부탁: 그달에 정해진 일정을 제대로 해내면 보상을 받는다 (안 해도 벌은 없다)
export const REQUESTS = [
  { id: "r_bread", who: "여관집 아주머니", act: "inn", n: 2, gold: 30, fx: { bond: 1 }, ask: "손님이 몰려서 손이 모자라. {name:이/가} 두 주만 도와주면 좋겠는데.", done: "아주머니는 품삯에 빵 한 덩이를 얹어 주었다. 빵이 동전보다 무거웠다." },
  { id: "r_fence", who: "방앗간 할아버지", act: "farm", n: 2, gold: 20, item: "boots", ask: "울타리가 무너졌어. 튼튼한 아이가 하나 필요하구먼.", done: "할아버지가 손녀가 신던 장화를 내주었다. \"발이 딱 맞네. 그 애도 좋아할 거야.\"" },
  { id: "r_herb", who: "치유사 마르타", act: "courier", n: 2, gold: 25, item: "herbal", ask: "고개 너머 환자에게 약을 보내야 해. 길눈이 밝은 아이가 있다며?", done: "마르타가 낡은 약초 도감을 건넸다. 여백마다 작은 글씨가 가득했다." },
  { id: "r_ward", who: "치유사 마르타", act: "healer", n: 2, gold: 45, ask: "환절기라 침대가 모자라. 겁내지 않는 손이 필요해.", done: "마르타는 {name}의 손을 보며 말했다. \"좋은 손이야. 떨지 않아.\"" },
  { id: "r_song", who: "촌장", act: "music", n: 2, gold: 35, fx: { bond: 1 }, ask: "마을 어른 생신에 노래가 필요하네. 연습할 시간은 넉넉히 주지.", done: "여든 살 생신상 앞에서 {name:이/가} 노래했다. 다시 불러 달라는 소리가 네 번 나왔다." },
  { id: "r_copy", who: "글방 선생", act: "study", n: 2, gold: 20, item: "lamp", ask: "빗물에 젖은 책을 베껴 써야 하네. 글씨가 또박또박한 아이면 좋겠군.", done: "선생이 쓰던 등불을 주었다. \"눈이 나빠지기 전에 진작 쓸 것을.\"" },
  { id: "r_guard", who: "도장의 사범", act: "sword", n: 2, gold: 20, item: "woodsword", ask: "어린 애들 대련 상대가 필요하다. 살살 할 줄 아는 녀석으로.", done: "사범이 참나무 목검을 던져 주었다. \"상대를 안 다치게 하는 게 더 어려운 거다.\"" },
  { id: "r_lantern", who: "등대지기 노파", act: "magic", n: 2, gold: 60, ask: "호숫가 등불이 자꾸 꺼져. 빛을 다루는 아이가 있다고 들었는데.", done: "호숫가에 다시 불이 켜졌다. 노파는 등불에 {name}의 이름을 붙였다." },
  { id: "r_table", who: "백작가의 집사", act: "manners", n: 2, gold: 25, item: "teaset", ask: "연회에서 꽃을 들 아이를 찾습니다. 걸음걸이가 고와야 합니다.", done: "집사가 이가 살짝 나간 찻잔 한 벌을 싸 주었다. \"흠은 벽 쪽으로 두시면 됩니다.\"" },
  { id: "r_kids", who: "우물가 아이들", act: "play", n: 2, gold: 0, fx: { heart: 2, bond: 2 }, item: "flower", ask: "술래가 없어요! {name}도 같이 해요. 두 번은 와야 해요!", done: "아이들이 들꽃을 엮어 {name}의 머리에 씌웠다. 삐뚤었지만 아무도 고치지 않았다." },
  { id: "r_wool", who: "양치기 부부", act: "farm", n: 1, gold: 15, item: "blanket", months: [5, 6, 7, 8], ask: "겨울 전에 거위 우리를 손봐야 해요. 한 주면 됩니다.", done: "부부가 거위털 이불을 지고 왔다. 문을 겨우 통과했다." },
  { id: "r_snow", who: "우편배달부", act: "courier", n: 2, gold: 55, months: [8, 9, 10], ask: "눈 때문에 편지가 밀렸어. 가까운 집만 부탁할게.", done: "마지막 집 할머니가 문 앞에서 편지를 읽어 달라고 했다. {name:은/는} 두 번 읽어 주었다." },
];
