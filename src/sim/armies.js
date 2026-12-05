// 60-100 Living AI Armies (20 Faction Hosts + 40 Rival Hero Mercenary Companies) marching, besieging & battling

export function initArmies(rng, world) {
  const armies = [];
  let seq = 0;

  // 1) 20 Faction Main Armies (2 per faction = 40 faction armies)
  Object.values(world.factions).forEach((f) => {
    for (let i = 0; i < 2; i++) {
      const startC = i === 0 ? f.capitalCountyId : rng.pick(f.countyIds);
      armies.push({
        id: `arm_${++seq}`,
        name: i === 0 ? `${f.name} 주력군` : `${f.name} 변경군`,
        factionId: f.id,
        commanderId: f.rulerId,
        isMercenary: false,
        countyId: startC,
        fromCountyId: startC,
        toCountyId: startC,
        moveProgress: 1,
        strength: f.group === "demon" ? 650 + rng.int(0, 200) : 420 + rng.int(0, 180),
        maxStrength: f.group === "demon" ? 850 : 600,
        provisions: 60
      });
    }
  });

  // 2) 40 Rival Hero Mercenary Companies (total = 80 roaming AI armies!)
  world.heroCaptainIds.forEach((hid) => {
    const h = world.characters[hid];
    if (!h) return;
    armies.push({
      id: `arm_${++seq}`,
      name: `${h.name} 용병단`,
      factionId: h.factionId, // null when independent
      commanderId: h.id,
      isMercenary: true,
      countyId: h.locationCountyId,
      fromCountyId: h.locationCountyId,
      toCountyId: h.locationCountyId,
      moveProgress: 1,
      strength: 180 + rng.int(0, 140),
      maxStrength: 340,
      provisions: 45
    });
  });

  world.armies = armies;

  // 3) 30 Living Continental Trade Caravans gliding along county roads!
  const countyIds = Object.keys(world.counties);
  const caravans = [];
  const GOOD_LABELS = ["겨울밀", "북부 강철", "은광석", "암염", "성도 포도주", "유리탑 수정", "설원 모피", "푸른 약초"];
  for (let i = 0; i < 30; i++) {
    const startId = rng.pick(countyIds);
    const curC = world.counties[startId];
    const nextId = curC?.neighbors?.length ? rng.pick(curC.neighbors) : startId;
    caravans.push({
      id: `car_${i + 1}`,
      name: `${GOOD_LABELS[i % GOOD_LABELS.length]} 상단`,
      goodLabel: GOOD_LABELS[i % GOOD_LABELS.length],
      fromCountyId: startId,
      toCountyId: nextId,
      progress: rng.next(),
      speed: 0.22 + rng.next() * 0.14,
      value: 90 + rng.int(0, 140),
      guards: 12 + rng.int(0, 24)
    });
  }
  world.caravans = caravans;
  return armies;
}

export function tickCaravans(rng, world) {
  if (!world.caravans) return;
  for (let i = 0; i < world.caravans.length; i++) {
    const cv = world.caravans[i];
    cv.progress += cv.speed;
    if (cv.progress >= 1) {
      cv.progress -= 1;
      const prev = cv.fromCountyId;
      cv.fromCountyId = cv.toCountyId;
      const curC = world.counties[cv.fromCountyId];
      if (curC && curC.neighbors && curC.neighbors.length) {
        const fwd = curC.neighbors.filter((n) => n !== prev);
        cv.toCountyId = fwd.length ? rng.pick(fwd) : rng.pick(curC.neighbors);
      }
    }
  }
}

export function tickArmies(rng, world) {
  // Smooth daily road interpolation for zoomed-in visibility!
  for (let i = 0; i < world.armies.length; i++) {
    const a = world.armies[i];
    if (a.moveProgress != null && a.moveProgress < 1) {
      a.moveProgress = Math.min(1, a.moveProgress + 0.2);
    }
  }
  tickCaravans(rng, world);

  // Choose new destinations & resolve sieges/battles every 5 days
  if (world.day % 5 !== 0) return;

  const armiesByCounty = new Map();

  for (let i = 0; i < world.armies.length; i++) {
    const a = world.armies[i];
    const cur = world.counties[a.countyId];
    if (!cur || !cur.neighbors.length) continue;

    // Replenish when on friendly soil
    if (a.factionId && cur.factionId === a.factionId && a.strength < a.maxStrength) {
      a.strength = Math.min(a.maxStrength, a.strength + 25);
    }

    const f = a.factionId ? world.factions[a.factionId] : null;
    // Choose next county: if at war, prefer enemy adjacent county; else patrol
    let nextId = null;
    if (f && f.atWarWith.length) {
      const enemyAdj = cur.neighbors.filter((nid) => f.atWarWith.includes(world.counties[nid]?.factionId));
      if (enemyAdj.length) nextId = rng.pick(enemyAdj);
    }
    if (!nextId) {
      nextId = rng.pick(cur.neighbors);
    }

    // If besieging an enemy county, stay and push siege progress!
    if (f && f.atWarWith.includes(cur.factionId)) {
      cur.besiegedByArmyId = a.id;
      cur.siegeProgress += 25 + rng.int(0, 20);
      if (cur.siegeProgress >= 100) {
        // County captured! Flip ownership dynamically!
        const oldF = world.factions[cur.factionId];
        if (oldF) oldF.countyIds = oldF.countyIds.filter((id) => id !== cur.id);
        cur.factionId = f.id;
        cur.besiegedByArmyId = null;
        cur.siegeProgress = 0;
        cur.control = 40;
        if (!f.countyIds.includes(cur.id)) f.countyIds.push(cur.id);
        world.stats.countiesFlipped++;
        // Update warScore
        world.wars.forEach((w) => {
          if (!w.active) return;
          if (w.attackerId === f.id && w.defenderId === oldF?.id) w.warScore = Math.min(100, w.warScore + 25);
          if (w.defenderId === f.id && w.attackerId === oldF?.id) w.warScore = Math.max(-100, w.warScore - 25);
        });
      }
    } else {
      a.fromCountyId = a.countyId;
      a.toCountyId = nextId;
      a.moveProgress = 0.05;
      a.countyId = nextId;
      if (a.isMercenary && world.characters[a.commanderId]) {
        world.characters[a.commanderId].locationCountyId = nextId;
      }
    }

    if (!armiesByCounty.has(a.countyId)) armiesByCounty.set(a.countyId, []);
    armiesByCounty.get(a.countyId).push(a);
  }

  // Resolve field battles when hostile armies meet in the same county
  armiesByCounty.forEach((list) => {
    if (list.length < 2) return;
    const a1 = list[0];
    const a2 = list[1];
    if (!a1.factionId || !a2.factionId || a1.factionId === a2.factionId) return;
    const f1 = world.factions[a1.factionId];
    if (!f1 || !f1.atWarWith.includes(a2.factionId)) return;

    const p1 = a1.strength * (0.85 + rng.next() * 0.3);
    const p2 = a2.strength * (0.85 + rng.next() * 0.3);
    if (p1 >= p2) {
      a1.strength = Math.max(80, Math.round(a1.strength * 0.82));
      a2.strength = Math.max(50, Math.round(a2.strength * 0.52));
    } else {
      a2.strength = Math.max(80, Math.round(a2.strength * 0.82));
      a1.strength = Math.max(50, Math.round(a1.strength * 0.52));
    }
    world.stats.battlesResolved++;
  });
}
