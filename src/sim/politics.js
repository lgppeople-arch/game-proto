// CK3-Style Politics: Faction Wars, Vassal Rebellions, Multi-Stage Schemes, and Great Crusade (십자군)
import { killAndSucceed, promoteHeroToLord } from "./characters.js";

export function logHistory(world, text) {
  world.chronicle.unshift({ day: world.day, year: world.year, month: world.month, text });
  if (world.chronicle.length > 120) world.chronicle.length = 120;
}

export function initPolitics(world, bookmark) {
  world.wars = [];
  world.schemes = [];
  world.crusade = {
    name: bookmark.crusadeName || "대륙 성전",
    enemyGroup: bookmark.crusadeEnemyGroup || "demon",
    phase: "dormant", // dormant | preparing | active
    triggerDay: 240,  // First Great Crusade triggers around Month 8!
    endDay: 0,
    targetDuchyId: null,
    pledgedFactionIds: [],
    contributions: {}, // heroId -> score
    warScore: 0,       // -100..+100
    count: 0
  };
}

export function startScheme(world, { type, actorId, targetId, power = 14 }) {
  const id = `sch_${world.schemes.length + 1}_${world.day}`;
  const sch = {
    id,
    type, // assassinate | find_secret | sway | fabricate_claim
    actorId,
    targetId,
    progress: 0,
    power,
    active: true
  };
  world.schemes.push(sch);
  return sch;
}

export function pledgeCrusade(world, heroOrFactionId, isHero = false) {
  const cr = world.crusade;
  if (!cr || cr.phase === "dormant") return false;
  if (isHero) {
    if (cr.contributions[heroOrFactionId] == null) cr.contributions[heroOrFactionId] = 10;
  } else if (!cr.pledgedFactionIds.includes(heroOrFactionId)) {
    cr.pledgedFactionIds.push(heroOrFactionId);
  }
  return true;
}

export function declareWar(world, attackerFactionId, defenderFactionId, cb = "영토 분쟁") {
  if (attackerFactionId === defenderFactionId) return null;
  const fa = world.factions[attackerFactionId];
  const fd = world.factions[defenderFactionId];
  if (!fa || !fd) return null;
  if (fa.atWarWith.includes(defenderFactionId)) return null;
  fa.atWarWith.push(defenderFactionId);
  fd.atWarWith.push(attackerFactionId);
  const war = {
    id: `war_${world.wars.length + 1}_${world.day}`,
    attackerId: attackerFactionId,
    defenderId: defenderFactionId,
    cb,
    warScore: 0,
    startDay: world.day,
    active: true
  };
  world.wars.push(war);
  world.stats.warsStarted++;
  logHistory(world, `[개전] ${fa.name}이(가) ${fd.name}에 '${cb}' 명분으로 선전포고!`);
  return war;
}

export function tickMonthlyPolitics(rng, world) {
  // 1) Multi-stage Schemes progression
  for (let i = world.schemes.length - 1; i >= 0; i--) {
    const s = world.schemes[i];
    if (!s.active) continue;
    const actor = world.characters[s.actorId];
    const target = world.characters[s.targetId];
    if (!actor || !actor.alive || !target || !target.alive) {
      s.active = false;
      continue;
    }
    s.progress += Math.max(8, s.power + Math.round((actor.stats.intrigue - target.stats.intrigue) * 0.8));
    if (s.progress >= 100) {
      s.active = false;
      world.stats.schemesCompleted++;
      if (s.type === "find_secret") {
        target.secretKnownByPlayer = true;
        target.hookByPlayer = true;
        logHistory(world, `[모략 성공] ${actor.name}이(가) ${target.name}의 비밀과 약점(Hook)을 포착했다.`);
      } else if (s.type === "sway") {
        target.opinionOfPlayer = Math.min(100, target.opinionOfPlayer + 20);
        target.opinionOfLiege = Math.min(100, target.opinionOfLiege + 15);
      } else if (s.type === "assassinate") {
        if (rng.next() < 0.65) {
          killAndSucceed(rng, world, target.id, "암살");
          logHistory(world, `[암살!] ${target.name}이(가) 정체불명의 자객에게 암살당했다!`);
        } else {
          target.opinionOfLiege -= 25;
        }
      }
    }
  }

  // 2) AI-initiated Schemes (living court intrigue!)
  if (world.schemes.filter((s) => s.active).length < 18 && rng.next() < 0.6) {
    const dukes = Object.values(world.duchies).map((d) => world.characters[d.dukeId]).filter((c) => c && c.alive);
    if (dukes.length >= 2) {
      const a = rng.pick(dukes);
      const b = rng.pick(dukes);
      if (a.id !== b.id) {
        startScheme(world, { type: rng.next() < 0.35 ? "assassinate" : "sway", actorId: a.id, targetId: b.id, power: 16 });
      }
    }
  }

  // 3) Vassal Factions & Rebellions (disgruntled dukes revolt against their faction!)
  const dukes = Object.values(world.duchies);
  for (let i = 0; i < dukes.length; i++) {
    const d = dukes[i];
    const duke = world.characters[d.dukeId];
    if (!duke || !duke.alive) continue;
    duke.opinionOfLiege = Math.max(-100, Math.min(100, duke.opinionOfLiege + rng.int(-6, 5)));
    if (duke.opinionOfLiege <= -55 && rng.next() < 0.08) {
      duke.opinionOfLiege = 15;
      world.stats.rebellions++;
      // Spawn a rebel host or flip a county to a rival faction
      const f = world.factions[d.factionId];
      logHistory(world, `[봉신 반란] ${d.name}의 ${duke.name}이(가) ${f?.name}에 반기를 들었다!`);
      break;
    }
  }

  // 4) Pairwise AI Wars (keep continent dynamic, max 8 concurrent wars)
  const activeWars = world.wars.filter((w) => w.active);
  if (activeWars.length < 7 && rng.next() < 0.45) {
    const fList = Object.values(world.factions).filter((f) => f.countyIds.length > 0);
    const fa = rng.pick(fList);
    // Find a neighbor faction via county adjacency
    const neighborFactions = new Set();
    fa.countyIds.forEach((cid) => {
      const c = world.counties[cid];
      if (!c) return;
      c.neighbors.forEach((nid) => {
        const nc = world.counties[nid];
        if (nc && nc.factionId !== fa.id) neighborFactions.add(nc.factionId);
      });
    });
    const candidates = [...neighborFactions].filter((fid) => (fa.relations[fid] ?? 0) < 10 && !fa.atWarWith.includes(fid));
    if (candidates.length) {
      declareWar(world, fa.id, rng.pick(candidates), fa.group === "demon" ? "심연 정복" : "변경 영토 분쟁");
    }
  }

  // Resolve stale wars (> 360 days)
  activeWars.forEach((w) => {
    if (world.day - w.startDay > 320 || Math.abs(w.warScore) >= 100) {
      w.active = false;
      const fa = world.factions[w.attackerId];
      const fd = world.factions[w.defenderId];
      if (fa) fa.atWarWith = fa.atWarWith.filter((id) => id !== w.defenderId);
      if (fd) fd.atWarWith = fd.atWarWith.filter((id) => id !== w.attackerId);
      logHistory(world, `[강화 조약] ${fa?.name}과(와) ${fd?.name}의 전쟁이 종결되었다.`);
    }
  });

  // 5) CK3 Great Crusade (십자군 / 대침공) Lifecycle
  const cr = world.crusade;
  if (cr.phase === "dormant" && world.day >= cr.triggerDay) {
    const demonDuchies = Object.values(world.duchies).filter((d) => world.factions[d.factionId]?.group === cr.enemyGroup);
    if (demonDuchies.length) {
      cr.phase = "preparing";
      cr.count++;
      cr.targetDuchyId = rng.pick(demonDuchies).id;
      cr.pledgedFactionIds = [];
      cr.contributions = {};
      cr.warScore = 0;
      cr.endDay = world.day + 90; // 90-day preparation & pledging window
      world.stats.crusadesTriggered++;

      // Allied factions decide whether to pledge or stay opportunistic!
      Object.values(world.factions).forEach((f) => {
        if (f.group !== cr.enemyGroup && rng.next() < 0.65) cr.pledgedFactionIds.push(f.id);
      });
      // Rival Hero Mercenary Captains join the Crusade for land & glory!
      world.heroCaptainIds.forEach((hid) => {
        const h = world.characters[hid];
        if (h && h.alive && rng.next() < 0.55) cr.contributions[hid] = rng.int(15, 50);
      });
      logHistory(world, `[십자군 선포!] 제${cr.count}차 ${cr.name} 선포! 목표: ${world.duchies[cr.targetDuchyId].name} (${cr.pledgedFactionIds.length}개 세력 참전 서약)`);
    }
  } else if (cr.phase === "preparing" && world.day >= cr.endDay) {
    cr.phase = "active";
    cr.endDay = world.day + 360; // Up to 1 year of Crusade war
    logHistory(world, `[십자군 개전!] 연합군과 용병단장들이 ${world.duchies[cr.targetDuchyId]?.name} 해방을 위해 진격했다!`);
  } else if (cr.phase === "active") {
    // Active Crusade contribution & warScore ticks
    Object.keys(cr.contributions).forEach((hid) => {
      const h = world.characters[hid];
      if (h && h.alive) cr.contributions[hid] += rng.int(5, 22) + Math.round(h.stats.martial * 0.6);
    });
    cr.warScore = Math.max(-100, Math.min(100, cr.warScore + rng.int(-12, 24)));

    if (cr.warScore >= 85 || cr.warScore <= -85 || world.day >= cr.endDay) {
      const won = cr.warScore >= 0;
      const targetDuchy = world.duchies[cr.targetDuchyId];
      if (won && targetDuchy) {
        // Award top-contributing Hero Captain with Landed Lordship (CK3 Beneficiary!)
        const ranked = Object.entries(cr.contributions).sort((a, b) => b[1] - a[1]);
        const winnerHeroId = ranked.length ? ranked[0][0] : world.heroCaptainIds[0];
        const hero = world.characters[winnerHeroId];
        const targetCountyId = targetDuchy.countyIds[0];
        if (hero && targetCountyId) {
          hero.factionId = cr.pledgedFactionIds[0] || Object.keys(world.factions)[0];
          promoteHeroToLord(world, hero.id, targetCountyId);
          logHistory(world, `[십자군 대승!] 기여도 1위 용병단장 '${hero.name}'이(가) ${world.counties[targetCountyId].name} 영주로 봉해졌다!`);
        }
      } else {
        logHistory(world, `[십자군 패배] 신마족 군단이 공세를 막아내고 동부 패권을 굳혔다.`);
      }
      world.stats.crusadesResolved++;
      cr.phase = "dormant";
      cr.triggerDay = world.day + 540; // Next Crusade in ~1.5 years
    }
  }
}
