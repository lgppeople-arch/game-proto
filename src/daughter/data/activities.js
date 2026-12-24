// 딸의 한 주 일정과 부모의 한 달 태도. gold는 음수면 비용, 양수면 수입.
export const STATS = {
  body: { name: "체력" },
  courage: { name: "용기" },
  mind: { name: "지혜" },
  magic: { name: "마력" },
  heart: { name: "감성" },
  grace: { name: "품위" },
};

export const ACTIVITIES = {
  sword: { group: "learn", name: "검술 도장", gold: -26, fatigue: 10, gain: { courage: 3.75, body: 1.5 }, img: "pm-act-sword", note: "나무 검을 천 번 휘두른다." },
  study: { group: "learn", name: "글공부", gold: -23, fatigue: 7.5, gain: { mind: 3.75, grace: 0.75 }, img: "pm-act-magic", note: "촛불 아래에서 옛이야기를 읽는다." },
  magic: { group: "learn", name: "마법 수업", gold: -34, fatigue: 10.5, gain: { magic: 4.5, mind: 0.75 }, img: "pm-act-magic", note: "손끝에 작은 빛을 모은다." },
  manners: { group: "learn", name: "예절 교실", gold: -30, fatigue: 7, gain: { grace: 4.5 }, img: "pm-act-grace", note: "걷는 법부터 다시 배운다." },
  music: { group: "learn", name: "노래와 하프", gold: -26, fatigue: 6, gain: { heart: 3.75, grace: 0.75 }, img: "pm-rare-stargaze", note: "마음에 있는 것을 소리로 꺼낸다." },
  healer: { group: "learn", name: "치유사 조수", gold: -11, fatigue: 8, gain: { heart: 2.25, mind: 2.25 }, img: "pm-act-job", note: "붕대를 감고 약초 이름을 외운다." },
  inn: { group: "work", name: "여관 일손", gold: 23, fatigue: 9, gain: { grace: 0.75, body: 0.75 }, img: "pm-act-job", note: "갓 구운 빵을 나른다." },
  farm: { group: "work", name: "농장 일", gold: 29, fatigue: 12, gain: { body: 3 }, img: "pm-vac-forest", note: "흙과 땀의 한 주." },
  courier: { group: "work", name: "약초 배달", gold: 20, fatigue: 8, gain: { courage: 1.5, body: 0.75 }, img: "pm-vac-forest", note: "혼자서 숲길을 걷는다." },
  nap: { group: "rest", name: "집에서 쉬기", gold: 0, fatigue: -21, gain: {}, img: "pm-room-bg", note: "늦잠과 따뜻한 수프." },
  play: { group: "rest", name: "친구와 놀기", gold: 0, fatigue: -11, gain: { heart: 0.75, courage: 0.75 }, img: "pm-vac-forest", note: "해가 질 때까지 뛰어논다." },
  outing: { group: "rest", name: "함께 나들이", gold: -23, fatigue: -20, bond: 4.5, gain: { heart: 0.75 }, img: "pm-vac-beach", note: "둘이서 바람을 쐰다.", needs: "together" },
};

export const WEEKS = 4;

export const GROUPS = { learn: "배우기", work: "일하기", rest: "쉬기" };

export const STANCES = {
  work: { name: "일하러 나간다", gold: 120, bond: -3, chance: 0, desc: "수입 120G. 아이는 저녁마다 혼자 기다린다." },
  half: { name: "반나절만 일한다", gold: 65, bond: 1, chance: 0, desc: "수입 65G. 저녁은 함께 먹는다." },
  together: { name: "곁에 있는다", gold: 0, bond: 6, chance: 8, desc: "수입이 없다. 아이가 더 잘 해내고, 나들이를 갈 수 있다." },
};

export const LIVING_COST = 70;
export const MONTHS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];
export const SEASONS = ["봄", "봄", "여름", "여름", "여름", "가을", "가을", "가을", "겨울", "겨울", "겨울", "봄"];
