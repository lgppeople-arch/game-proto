// 1,000+ Living NPCs, 180+ Dynasties, 40 Rival Hero Mercenary Captains, Aging, Death & Succession

const FIRST_NAMES = [
  "알드릭", "가렌", "로더릭", "발레리우스", "토르그림", "엘라라", "마르쿠스", "하르트만", "카엘", "세라핀",
  "브란", "이솔데", "드레이크", "리안", "오린", "실비아", "고드릭", "베아트리체", "발두르", "테리온",
  "아스트리드", "카시안", "모르가나", "레오나르", "시구르드", "프레야", "에드문드", "클라라", "다리오", "바르가스"
];
const DYNASTY_NAMES = [
  "철심장", "겨울늑대", "여명검", "흑철모루", "밤바람", "회색다리", "붉은매", "황금장부", "수정탑", "가시관",
  "서리방패", "강철서약", "별빛활", "심연감시", "북풍", "돌망치", "은빛강", "왕관바위", "잿빛깃발", "푸른상처",
  "용맹가", "고원가", "성광가", "그림자가", "폭풍가", "불사조가", "백합가", "검은독수리", "황혼가", "철벽가"
];
const PERSONALITIES = ["냉정", "충동", "헌신", "의심", "탐욕", "유쾌", "오만", "비관", "야심", "정의", "잔혹", "신중"];
const HERO_ROLES = ["선봉 기사", "도끼전사", "창병", "명사수", "여명 성직자", "유리탑 술사"];
const SECRETS = [
  "군량 장부를 조작해 막대한 세금을 개인 금고로 빼돌렸다.",
  "적대 세력의 밀사와 비밀리에 불가침 밀약을 맺었다.",
  "선대 영주의 의문사에 은밀히 관여했다는 소문이 있다.",
  "금지된 심연의 고서를 성채 지하에 숨겨두고 연구 중이다.",
  "자유시 암시장 길드의 배후 자금줄 노릇을 하고 있다.",
  "십자군 군자금의 일부를 사병 양성에 유용했다."
];

export function populateCharacters(rng, world) {
  const dynasties = {};
  const characters = {};
  const heroCaptainIds = [];
  let dynSeq = 0;
  let charSeq = 0;

  function makeDynasty(culture, faith, prestige = 100) {
    const id = `dyn_${++dynSeq}`;
    const prefix = DYNASTY_NAMES[(dynSeq * 7) % DYNASTY_NAMES.length];
    const suffix = dynSeq > DYNASTY_NAMES.length ? ` ${Math.ceil(dynSeq / DYNASTY_NAMES.length)}분가` : " 가문";
    dynasties[id] = {
      id,
      name: `${prefix}${suffix}`,
      culture,
      faith,
      prestige: prestige + rng.int(0, 120),
      memberIds: []
    };
    return dynasties[id];
  }

  function makeChar(opts) {
    const id = `ch_${++charSeq}`;
    const traits = [rng.pick(PERSONALITIES), rng.pick(PERSONALITIES), rng.pick(PERSONALITIES)];
    const uniqueTraits = [...new Set(traits)];
    while (uniqueTraits.length < 3) uniqueTraits.push(rng.pick(PERSONALITIES));
    const c = {
      id,
      name: opts.name || `${rng.pick(FIRST_NAMES)}`,
      dynastyId: opts.dynastyId || null,
      culture: opts.culture || "발크라인",
      faith: opts.faith || "여명교",
      factionId: opts.factionId || null,
      age: opts.age ?? rng.int(18, 52),
      alive: true,
      role: opts.role || rng.pick(HERO_ROLES),
      rank: opts.rank || "courtier", // ruler | duke | count | captain | courtier
      isHeroCaptain: !!opts.isHeroCaptain,
      traits: uniqueTraits,
      stats: {
        martial: rng.int(6, 20),
        diplomacy: rng.int(5, 19),
        stewardship: rng.int(5, 19),
        intrigue: rng.int(5, 20),
        learning: rng.int(5, 18),
        prowess: rng.int(8, 24)
      },
      gold: opts.gold ?? rng.int(20, 140),
      renown: opts.renown ?? rng.int(10, 120),
      opinionOfLiege: rng.int(-35, 55),
      opinionOfPlayer: rng.int(-15, 25),
      secret: rng.next() < 0.45 ? rng.pick(SECRETS) : null,
      secretKnownByPlayer: false,
      hookByPlayer: false,
      heldCountyIds: [],
      heldDuchyIds: [],
      fatherId: opts.fatherId || null,
      heirId: null,
      locationCountyId: opts.locationCountyId || null
    };
    characters[id] = c;
    if (c.dynastyId && dynasties[c.dynastyId]) dynasties[c.dynastyId].memberIds.push(id);
    return c;
  }

  // 1) Create 20 Faction Rulers + Heirs (40 chars, 20 royal dynasties)
  Object.values(world.factions).forEach((f) => {
    const dyn = makeDynasty(f.culture, f.faith, 350);
    const ruler = makeChar({
      name: `${f.rulerTitle} ${rng.pick(FIRST_NAMES)}`,
      dynastyId: dyn.id,
      culture: f.culture,
      faith: f.faith,
      factionId: f.id,
      age: rng.int(28, 56),
      rank: "ruler",
      gold: 300,
      renown: 250,
      locationCountyId: f.capitalCountyId
    });
    const heir = makeChar({
      dynastyId: dyn.id,
      culture: f.culture,
      faith: f.faith,
      factionId: f.id,
      age: Math.max(14, ruler.age - rng.int(18, 25)),
      rank: "courtier",
      fatherId: ruler.id,
      locationCountyId: f.capitalCountyId
    });
    ruler.heirId = heir.id;
    f.rulerId = ruler.id;
  });

  // 2) Create 60 Dukes + Heirs (120 chars, 60 ducal dynasties)
  Object.values(world.duchies).forEach((d) => {
    const f = world.factions[d.factionId];
    const dyn = makeDynasty(f.culture, f.faith, 200);
    const capC = d.countyIds[0];
    const duke = makeChar({
      dynastyId: dyn.id,
      culture: f.culture,
      faith: f.faith,
      factionId: f.id,
      age: rng.int(24, 54),
      rank: "duke",
      gold: 160,
      renown: 140,
      locationCountyId: capC
    });
    const heir = makeChar({
      dynastyId: dyn.id,
      culture: f.culture,
      faith: f.faith,
      factionId: f.id,
      age: Math.max(10, duke.age - rng.int(18, 26)),
      rank: "courtier",
      fatherId: duke.id,
      locationCountyId: capC
    });
    duke.heirId = heir.id;
    duke.heldDuchyIds.push(d.id);
    d.dukeId = duke.id;
  });

  // 3) Create 300 Counts + Heirs + 1 Courtier/Commander each (~900 chars, +110 noble dynasties)
  const countyArr = Object.values(world.counties);
  countyArr.forEach((c, idx) => {
    const f = world.factions[c.factionId];
    const dyn = idx % 3 === 0 ? makeDynasty(f.culture, f.faith, 90) : dynasties[`dyn_${(idx % dynSeq) + 1}`];
    const count = makeChar({
      dynastyId: dyn.id,
      culture: c.culture,
      faith: c.faith,
      factionId: f.id,
      age: rng.int(20, 56),
      rank: "count",
      locationCountyId: c.id
    });
    const heir = makeChar({
      dynastyId: dyn.id,
      culture: c.culture,
      faith: c.faith,
      factionId: f.id,
      age: Math.max(6, count.age - rng.int(18, 24)),
      rank: "courtier",
      fatherId: count.id,
      locationCountyId: c.id
    });
    count.heirId = heir.id;
    count.heldCountyIds.push(c.id);
    c.holderId = count.id;

    // 1 additional courtier/commander per county to surpass 1,000+ living NPCs
    makeChar({
      dynastyId: dyn.id,
      culture: c.culture,
      faith: c.faith,
      factionId: f.id,
      age: rng.int(18, 46),
      rank: "courtier",
      locationCountyId: c.id
    });
  });

  // 4) Create 40 Named Rival Hero Mercenary Captains (Landless Adventurers who can become Lords!)
  const nonDemonCounties = countyArr.filter((c) => world.factions[c.factionId].group !== "demon");
  const HERO_EPITHETS = ["검은 칼날", "서리늑대", "여명기사", "피의 도끼", "은빛화살", "유리탑", "철벽", "그림자", "폭풍창", "붉은깃발"];
  for (let i = 0; i < 40; i++) {
    const loc = rng.pick(nonDemonCounties);
    const dyn = makeDynasty(loc.culture, loc.faith, 120);
    const hero = makeChar({
      name: `${HERO_EPITHETS[i % HERO_EPITHETS.length]} ${rng.pick(FIRST_NAMES)}`,
      dynastyId: dyn.id,
      culture: loc.culture,
      faith: loc.faith,
      factionId: null, // Landless independent mercenary captain!
      age: rng.int(20, 38),
      rank: "captain",
      isHeroCaptain: true,
      gold: 180 + rng.int(0, 150),
      renown: 150 + rng.int(0, 150),
      locationCountyId: loc.id
    });
    hero.stats.martial = Math.min(25, hero.stats.martial + 5);
    hero.stats.prowess = Math.min(28, hero.stats.prowess + 6);
    heroCaptainIds.push(hero.id);
  }

  world.dynasties = dynasties;
  world.characters = characters;
  world.heroCaptainIds = heroCaptainIds;
  world.stats = {
    births: 0,
    deaths: 0,
    successions: 0,
    warsStarted: 0,
    rebellions: 0,
    schemesCompleted: 0,
    crusadesTriggered: 0,
    crusadesResolved: 0,
    heroesLanded: 0,
    battlesResolved: 0,
    countiesFlipped: 0
  };
  return { dynasties, characters, heroCaptainIds };
}

export function killAndSucceed(rng, world, charId, cause = "노환") {
  const c = world.characters[charId];
  if (!c || !c.alive) return null;
  c.alive = false;
  c.deathCause = cause;
  world.stats.deaths++;

  const hasTitles = c.heldCountyIds.length > 0 || c.heldDuchyIds.length > 0 || c.rank === "ruler";
  if (!hasTitles) return null;

  // Pick living heir or generate a new kinsman successor
  let heir = c.heirId ? world.characters[c.heirId] : null;
  if (!heir || !heir.alive) {
    const newId = `ch_gen_${Object.keys(world.characters).length + 1}`;
    heir = {
      id: newId,
      name: `${rng.pick(FIRST_NAMES)}`,
      dynastyId: c.dynastyId,
      culture: c.culture,
      faith: c.faith,
      factionId: c.factionId,
      age: rng.int(18, 30),
      alive: true,
      role: c.role,
      rank: c.rank,
      isHeroCaptain: false,
      traits: [rng.pick(PERSONALITIES), rng.pick(PERSONALITIES), rng.pick(PERSONALITIES)],
      stats: { martial: rng.int(7, 18), diplomacy: rng.int(6, 18), stewardship: rng.int(6, 18), intrigue: rng.int(6, 18), learning: rng.int(6, 18), prowess: rng.int(8, 20) },
      gold: Math.round(c.gold * 0.7),
      renown: Math.round(c.renown * 0.5),
      opinionOfLiege: rng.int(-25, 45),
      opinionOfPlayer: rng.int(-10, 20),
      secret: rng.next() < 0.4 ? rng.pick(SECRETS) : null,
      secretKnownByPlayer: false,
      hookByPlayer: false,
      heldCountyIds: [],
      heldDuchyIds: [],
      fatherId: c.id,
      heirId: null,
      locationCountyId: c.locationCountyId
    };
    world.characters[newId] = heir;
    world.stats.births++;
  }

  // Transfer titles
  heir.rank = c.rank;
  heir.gold += Math.round(c.gold * 0.8);
  c.heldCountyIds.forEach((cid) => {
    if (world.counties[cid]) world.counties[cid].holderId = heir.id;
    if (!heir.heldCountyIds.includes(cid)) heir.heldCountyIds.push(cid);
  });
  c.heldDuchyIds.forEach((did) => {
    if (world.duchies[did]) world.duchies[did].dukeId = heir.id;
    if (!heir.heldDuchyIds.includes(did)) heir.heldDuchyIds.push(did);
  });
  if (c.rank === "ruler" && c.factionId && world.factions[c.factionId]) {
    world.factions[c.factionId].rulerId = heir.id;
  }
  c.heldCountyIds = [];
  c.heldDuchyIds = [];
  world.stats.successions++;
  return heir;
}

export function tickAnnualDemographics(rng, world) {
  const all = Object.values(world.characters);
  for (let i = 0; i < all.length; i++) {
    const c = all[i];
    if (!c.alive) continue;
    c.age += 1;
    // Natural mortality curve (higher after 55)
    const deathChance = c.age < 45 ? 0.006 : c.age < 60 ? 0.025 : c.age < 72 ? 0.09 : 0.25;
    if (rng.next() < deathChance) {
      killAndSucceed(rng, world, c.id, c.age >= 55 ? "노환" : "병사");
    }
  }
}

export function promoteHeroToLord(world, heroId, countyId) {
  const hero = world.characters[heroId];
  const county = world.counties[countyId];
  if (!hero || !county) throw new Error("영웅 또는 영지 없음");
  const oldHolder = county.holderId ? world.characters[county.holderId] : null;
  if (oldHolder) {
    oldHolder.heldCountyIds = oldHolder.heldCountyIds.filter((id) => id !== countyId);
  }
  hero.rank = "count";
  hero.isHeroCaptain = true;
  if (!hero.heldCountyIds.includes(countyId)) hero.heldCountyIds.push(countyId);
  county.holderId = hero.id;
  if (hero.factionId) {
    const oldF = world.factions[county.factionId];
    if (oldF) oldF.countyIds = oldF.countyIds.filter((id) => id !== countyId);
    county.factionId = hero.factionId;
    if (world.factions[hero.factionId] && !world.factions[hero.factionId].countyIds.includes(countyId)) {
      world.factions[hero.factionId].countyIds.push(countyId);
    }
  }
  world.stats.heroesLanded++;
  return { hero, county };
}
