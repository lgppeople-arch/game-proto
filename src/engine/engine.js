import { GAME_DATA } from "../data/gameData.js";
import { PROVINCES, HOLDINGS, HOLDING_ROADS, INITIAL_AI_ARMIES, CONTINENT_W, CONTINENT_H } from "../data/continentData.js";
const _scope = { GAME_DATA };
(function (window) {
  const globalThis = window;
(function (root) {
  "use strict";
  var D = root.GAME_DATA;
  var R = D.rules, M = D.morale, AR = D.armorRules;

  // ---------- 시드 난수 (mulberry32). 상태는 state.rng에 저장 → 같은 시드 = 같은 전투 ----------
  function rand(state) {
    var t = (state.rng = (state.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function rInt(state, a, b) { return a + Math.floor(rand(state) * (b - a + 1)); }
  function rRange(state, r) { return rInt(state, r[0], r[1]); }
  function shuffle(state, arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rand(state) * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }

  // ---------- 육각 좌표 (odd-r 오프셋, 뾰족한 위쪽) ----------
  var DIRS_EVEN = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  var DIRS_ODD = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
  function toCube(c, r) { var x = c - (r - (r & 1)) / 2; return { x: x, y: -x - r, z: r }; }
  function hexDist(a, b) {
    var A = toCube(a.col, a.row), B = toCube(b.col, b.row);
    return Math.max(Math.abs(A.x - B.x), Math.abs(A.y - B.y), Math.abs(A.z - B.z));
  }
  function inBounds(map, c, r) { return c >= 0 && r >= 0 && c < map.cols && r < map.rows; }
  function neighbors(map, c, r) {
    var dirs = (r & 1) ? DIRS_ODD : DIRS_EVEN, out = [];
    for (var i = 0; i < 6; i++) { var nc = c + dirs[i][0], nr = r + dirs[i][1]; if (inBounds(map, nc, nr)) out.push({ col: nc, row: nr }); }
    return out;
  }
  function key(c, r) { return c + "," + r; }
  function terrainAt(state, c, r) { return state.map.tiles[r * state.map.cols + c]; }
  function T(state, c, r) { return D.terrain[terrainAt(state, c, r)]; }

  // ---------- 전투 생성 ----------
  function generateMap(state) {
    var cols = D.map.cols, rows = D.map.rows, tiles = [];
    for (var i = 0; i < cols * rows; i++) tiles.push("plain");
    state.map = { cols: cols, rows: rows, tiles: tiles, props: [] };
    if (state.isDungeon) {
      // Dedicated Dungeon Chamber Layout: symmetrical nave pillars (cover), elevated central altar dais, braziers & boss chest
      var midR = Math.floor(rows / 2);
      var midC = Math.floor(cols / 2);
      // Symmetrical carved stone pillars (use "forest" cover bonus: evasion +15)
      var pillarCols = [3, 6, cols - 4];
      var pillarRows = [1, rows - 2];
      for (var pi = 0; pi < pillarCols.length; pi++) {
        for (var pj = 0; pj < pillarRows.length; pj++) {
          var pc = pillarCols[pi], pr = pillarRows[pj];
          if (pc >= 2 && pc <= cols - 3 && pr >= 0 && pr < rows) {
            tiles[pr * cols + pc] = "forest";
            state.map.props.push({ col: pc, row: pr, kind: "pillar" });
          }
        }
      }
      // Central elevated stone dais / ritual altar ("hill": accuracy +10)
      for (var dc = -1; dc <= 1; dc++) {
        for (var dr = -1; dr <= 1; dr++) {
          var hc = midC + dc, hr = midR + dr;
          if (hc >= 2 && hc <= cols - 3 && hr >= 0 && hr < rows && Math.abs(dc) + Math.abs(dr) <= 1) {
            tiles[hr * cols + hc] = "hill";
          }
        }
      }
      state.map.props.push({ col: midC, row: midR, kind: "altar" });
      // Flickering wall braziers along the chamber
      state.map.props.push({ col: 2, row: 0, kind: "brazier" });
      state.map.props.push({ col: 2, row: rows - 1, kind: "brazier" });
      state.map.props.push({ col: cols - 3, row: 0, kind: "brazier" });
      state.map.props.push({ col: cols - 3, row: rows - 1, kind: "brazier" });
      // Boss treasure chest in the rear crypt
      state.map.props.push({ col: cols - 1, row: midR, kind: "chest" });
      return;
    }
    function grow(type, clusters) {
      var n = rRange(state, clusters);
      for (var k = 0; k < n; k++) {
        var c = rInt(state, 2, cols - 3), r = rInt(state, 0, rows - 1);
        var size = rRange(state, D.map.clusterSize);
        for (var s = 0; s < size; s++) {
          tiles[r * cols + c] = type;
          var nb = neighbors(state.map, c, r);
          var nx = nb[Math.floor(rand(state) * nb.length)];
          if (nx.col >= 2 && nx.col <= cols - 3) { c = nx.col; r = nx.row; }
        }
      }
    }
    grow("forest", D.map.forestClusters);
    grow("hill", D.map.hillClusters);
  }

  function rollStats(state, s) {
    var o = {};
    for (var k in s) o[k] = rRange(state, s[k]);
    return o;
  }

  // 장비 굴리기: 부위별 후보에서 하나. 방패는 무기가 허락할 때만.
  function rollGear(state, base) {
    var gear = { body: null, head: null, offhand: null, relic: null }, g = base.gear || {};
    ["body", "head", "offhand"].forEach(function (slot) {
      var opts = g[slot];
      if (!opts || !opts.length) return;
      var pick = opts[Math.floor(rand(state) * opts.length)];
      if (!pick) return;
      if (!D.items[pick] || D.items[pick].slot !== slot) throw new Error("장비 데이터 오류: " + slot + " ← " + pick);
      if (slot === "offhand" && !D.weapons[base.weapon].shield) return;
      gear[slot] = pick;
    });
    return gear;
  }
  function gearWeight(gear) {
    var w = 0;
    for (var s in gear) if (gear[s]) w += D.items[gear[s]].weight || 0;
    return w;
  }
  function perkSum(u, field) {
    var total = (u && u.nodeBonuses && u.nodeBonuses[field]) ? u.nodeBonuses[field] : 0;
    var list = u && u.perks;
    if (list && list.length) {
      for (var i = 0; i < list.length; i++) {
        var pk = D.progression.perks[list[i]];
        if (pk && pk[field]) total += pk[field];
      }
    }
    return total;
  }
  // 비투자 스탯 방어력(defense): 방어구·방패·특성·퍽·시너지·기사 인접 오라로만 상승
  function effectiveDefense(u, state) {
    var def = 0, g = u && u.gear;
    if (g) for (var s in g) if (g[s] && D.items[g[s]]) def += D.items[g[s]].def || 0;
    if (u && u.traits) u.traits.forEach(function (k) { if (D.traits[k] && D.traits[k].defBonus) def += D.traits[k].defBonus; });
    def += perkSum(u, "defBonus");
    if (u && u.synergy && u.synergy.def) def += u.synergy.def;
    // 선봉 기사 패시브 '철벽 선봉': 인접 아군 방어력 +2
    if (state && u && u.side === "ally" && friendsOf(state, u).some(function (f) { return f.role === "선봉 기사" && hexDist(f, u) === 1; })) def += 2;
    // 성좌 퍽 방어 메커니즘 (고지대 지배자 / 고독한 늑대 / 밀집 진형)
    if (state && u && u.perkEffects && u.perkEffects.length) {
      if (hasPerkEffect(u, "hillDomination") && terrainAt(state, u.col, u.row) === "hill" && D.weapons[u.weapon] && D.weapons[u.weapon].type === "melee") def += 3;
      if (hasPerkEffect(u, "loneWolf") && friendsOf(state, u).every(function (f) { return hexDist(f, u) > 1; })) def += 2;
      if (hasPerkEffect(u, "shieldBrother")) {
        var adjF = friendsOf(state, u).filter(function (f) { return hexDist(f, u) === 1; }).length;
        def += Math.min(3, adjF) * 2;
      }
    }
    return Math.max(0, def);
  }
  // 6축 조합 시너지 계산 (종족·직업·성격·성향·재능·퍽 × 100종 매트릭스)
  function matchCond(u, c) {
    if (!u || !c) return false;
    if (c.race && u.race !== c.race) return false;
    if (c.role && u.role !== c.role) return false;
    if (c.personality && u.personality !== c.personality) return false;
    if (c.ethos && u.ethos !== c.ethos) return false;
    if (c.talent && !(u.talents && u.talents[c.talent] > 0)) return false;
    if (c.perk && !hasPerk(u, c.perk)) return false;
    return true;
  }
  function computeUnitSynergies(party, u) {
    var agg = { list: [], acc: 0, crit: 0, dmgPct: 0, def: 0, eva: 0, init: 0, moraleStart: 0, armorPct: 0, piercePct: 0 };
    if (!u || (u.side && u.side !== "ally")) return agg;
    var list = D.synergies || [];
    for (var i = 0; i < list.length; i++) {
      var syn = list[i], w = syn.when || {}, hit = false;
      if (syn.scope === "self") {
        hit = matchCond(u, w);
      } else if (syn.scope === "party" && Array.isArray(w.partyAll) && w.partyAll.length) {
        var involved = w.partyAll.some(function (cond) { return matchCond(u, cond); });
        hit = involved && w.partyAll.every(function (cond) { return party.some(function (p) { return (p.alive !== false) && matchCond(p, cond); }); });
      }
      if (!hit) continue;
      if (agg.list.length >= 2) break; // 유닛당 최대 2개 핵심 시너지만 활성화 (희소성·전략성 강화)
      agg.list.push(syn);
      var ef = syn.effect || {};
      ["acc", "crit", "dmgPct", "def", "eva", "init", "moraleStart", "armorPct", "piercePct"].forEach(function (k) {
        if (ef[k]) agg[k] += ef[k];
      });
    }
    return agg;
  }
  function refreshSynergies(state, applyMorale) {
    var allies = state.units.filter(function (u) { return u.side === "ally" && onField(u); });
    allies.forEach(function (u) {
      u.synergy = computeUnitSynergies(allies, u);
      if (applyMorale && u.synergy.moraleStart) {
        u.morale = Math.max(10, Math.min(100, u.morale + u.synergy.moraleStart));
      }
    });
  }
  // 회피 점감 공식(Diminishing Returns): 25 초과분 50%, 45 초과분 25% 효율
  function effectiveEvasion(rawEva) {
    if (rawEva <= 0) return rawEva;
    var c1 = R.evasionSoftCap1, c2 = R.evasionSoftCap2;
    if (rawEva <= c1) return rawEva;
    if (rawEva <= c2) return c1 + (rawEva - c1) * 0.5;
    return c1 + (c2 - c1) * 0.5 + (rawEva - c2) * 0.25;
  }
  // 스탯 밸류 환산점수(pt) 계산
  function statValue(u) {
    var W = D.progression.statWeights;
    return +(u.maxHp * W.maxHp + u.accuracy * W.accuracy + u.evasion * W.evasion +
             u.maxFatigue * W.maxFatigue + u.initiative * W.initiative + (u.startMorale || u.morale) * W.morale).toFixed(1);
  }

  // ---------- 카드 정의 (강화 카드 "key+" 자동 생성) ----------
  var cardCache = {};
  function cardDef(k) {
    if (!k) return null;
    if (D.cards[k]) return D.cards[k];
    if (cardCache[k]) return cardCache[k];
    if (k.slice(-1) === "+") {
      var base = D.cards[k.slice(0, -1)];
      if (!base) return null;
      var up = Object.assign({}, base, { name: base.name + "+", upgraded: true });
      if (base.kind === "attack") {
        up.acc = (base.acc || 0) + 6;
        up.dmgMult = Math.round(((base.dmgMult || 1) * 1.15) * 100) / 100;
        up.desc = base.desc + " [강화: 명중 +6, 피해 ×1.15]";
      } else if (base.kind === "buff") {
        if (base.self) {
          up.self = Object.assign({}, base.self);
          if (up.self.evasion) up.self.evasion += 4;
          if (up.self.morale) up.self.morale += 4;
          if (up.self.heal) up.self.heal += 4;
          if (up.self.nextDmg) up.self.nextDmg = Math.round((up.self.nextDmg + 0.15) * 100) / 100;
        }
        if (base.allies) {
          up.allies = Object.assign({}, base.allies);
          if (up.allies.evasion) up.allies.evasion += 3;
          if (up.allies.morale) up.allies.morale += 3;
          if (up.allies.heal) up.allies.heal += 4;
        }
        up.desc = base.desc + " [강화]";
      }
      cardCache[k] = up;
      return up;
    }
    return null;
  }
  function hasPerk(u, k) { return !!(u && u.perks && u.perks.indexOf(k) >= 0); }
  function buildBaseDeck(weapon, traits, gear, extraCards) {
    var deck = [];
    Object.keys(D.cards).forEach(function (k) {
      var c = D.cards[k];
      if (c.weapon === weapon && c.basic) { for (var i = 0; i < D.cardRules.weaponCopies; i++) deck.push(k); }
      else if (c.weapon === weapon && c.sig) deck.push(k);
      else if (c.trait && traits.indexOf(c.trait) >= 0) deck.push(k);
    });
    if (extraCards && extraCards.length) extraCards.forEach(function (k) { if (D.cards[k]) deck.push(k); });
    for (var slot in gear) {
      var it = gear[slot] && D.items[gear[slot]];
      if (it && it.cards) for (var ck in it.cards) for (var n = 0; n < it.cards[ck]; n++) deck.push(ck);
    }
    return deck;
  }
  function initCmdUses(tier) {
    var uses = {};
    if (!D.commandSkills) return uses;
    Object.keys(D.commandSkills).forEach(function (k) {
      if (D.commandSkills[k].tier === tier) uses[k] = D.commandSkills[k].uses;
    });
    return uses;
  }

  function makeUnit(state, side, base, extra) {
    var s = rollStats(state, base.stats);
    var gear = rollGear(state, base), weight = gearWeight(gear);
    var headMax = gear.head ? D.items[gear.head].armor : 0, bodyMax = gear.body ? D.items[gear.body].armor : 0;
    var u = {
      id: side[0] + (state.units.length + 1), side: side,
      mercId: extra.mercId || null,
      name: extra.name, role: extra.role, tier: extra.tier || base.tier || null, typeKey: extra.typeKey || null,
      race: extra.race || null, personality: extra.personality || null, ethos: extra.ethos || null, talents: extra.talents || null,
      weapon: base.weapon, traits: extra.traits || [], perks: extra.perks || [], level: extra.level || 1,
      eliteAffixes: (extra.eliteAffixes || []).slice(),
      synergy: { list: [], acc: 0, crit: 0, dmgPct: 0, def: 0, eva: 0, init: 0, moraleStart: 0, armorPct: 0, piercePct: 0 },
      leader: !!base.leader || base.tier === "hero",
      gear: gear, weight: weight,
      armor: { head: headMax, body: bodyMax }, maxArmor: { head: headMax, body: bodyMax },
      col: 0, row: 0,
      hp: s.hp, maxHp: s.hp, morale: s.morale, startMorale: s.morale,
      ap: 0, maxAP: R.maxAP, carryAP: 0, fatigue: 0, maxFatigue: s.maxFatigue - weight,
      accuracy: s.accuracy, evasion: s.evasion, initiative: s.initiative - weight,
      status: "normal", statusTurns: 0, alive: true, escaped: false,
      defending: false, fumbled: false, kills: 0, dmgDealt: 0,
      buffEva: 0, buffAcc: 0, nextDmg: 1, slowed: 0, cardsPlayed: 0,
      cmdUses: side === "ally" ? initCmdUses(extra.tier || base.tier) : {},
      turn: { moved: false, retreated: false, actions: 0, usedClassAction: false, attacks: 0 }
    };
    var deck = buildBaseDeck(u.weapon, u.traits, gear, base.extraCards);
    u.deck = { draw: shuffle(state, deck), hand: [], discard: [] };
    state.units.push(u);
    return u;
  }

  function makeUnitFromMerc(state, m) {
    var rl = m.gear && m.gear.relic ? D.items[m.gear.relic] : null;
    var bonusMorale = (rl && rl.moraleBonus) ? rl.moraleBonus : 0;
    var u = {
      id: "a" + (state.units.length + 1), side: "ally", mercId: m.id,
      name: m.name, role: m.role, tier: m.tier || "troop", typeKey: null,
      race: m.race, personality: m.personality, ethos: m.ethos, talents: m.talents,
      weapon: m.weapon, traits: m.traits.slice(), perks: m.perks.slice(), level: m.level,
      perkNodes: (m.perkNodes || ["n0"]).slice(),
      perkEffects: (m.perkEffects || []).slice(),
      nodeBonuses: Object.assign({ defBonus: 0, accBonus: 0, critBonus: 0, dmgPct: 0, weaponDmgAdd: 0, pierceAdd: 0, critMultAdd: 0, extraDraw: 0, extraCmdUse: 0 }, m.nodeBonuses || {}),
      synergy: { list: [], acc: 0, crit: 0, dmgPct: 0, def: 0, eva: 0, init: 0, moraleStart: 0, armorPct: 0, piercePct: 0 },
      leader: m.tier === "hero",
      gear: Object.assign({}, m.gear), weight: m.weight,
      armor: { head: m.armor.head, body: m.armor.body }, maxArmor: { head: m.maxArmor.head, body: m.maxArmor.body },
      col: 0, row: 0,
      hp: m.hp, maxHp: m.maxHp, morale: Math.min(100, m.morale + bonusMorale), startMorale: Math.min(100, m.startMorale + bonusMorale),
      ap: 0, maxAP: R.maxAP, carryAP: 0, fatigue: 0, maxFatigue: m.maxFatigue,
      accuracy: m.accuracy, evasion: m.evasion, initiative: m.initiative,
      status: "normal", statusTurns: 0, alive: true, escaped: false,
      defending: false, fumbled: false, kills: 0, dmgDealt: 0,
      buffEva: 0, buffAcc: 0, nextDmg: 1, slowed: 0, cardsPlayed: 0,
      cmdUses: initCmdUses(m.tier || "troop"),
      turn: { moved: false, retreated: false, actions: 0, usedClassAction: false, attacks: 0 }
    };
    u.deck = { draw: shuffle(state, m.deckList.slice()), hand: [], discard: [] };
    if (u.nodeBonuses.extraCmdUse > 0 && u.cmdUses) {
      Object.keys(u.cmdUses).forEach(function (ck) { u.cmdUses[ck] += u.nodeBonuses.extraCmdUse; });
    }
    if (u.perkEffects.indexOf("ironFortress") >= 0) {
      u.maxArmor.body += 12; u.armor.body += 12;
      u.maxArmor.head += 12; u.armor.head += 12;
    }
    state.units.push(u);
    return u;
  }

  function createBattle(opts) {
    opts = opts || {};
    var seed = (opts.seed == null ? Math.floor(Math.random() * 1e9) : opts.seed) >>> 0;
    var state = {
      seed: seed, rng: seed, round: 0, units: [], order: [], turnIndex: -1, activeId: null,
      over: false, winner: null, endReason: null, log: [], seq: 0, stageName: opts.stageName || null,
      biome: opts.biome || "plains",
      isDungeon: !!opts.isDungeon,
      siteId: opts.siteId || null,
      siteName: opts.siteName || null,
      siteDanger: opts.siteDanger || 1,
      control: { ally: (opts.control && opts.control.ally) || "human", enemy: (opts.control && opts.control.enemy) || "ai" }
    };
    generateMap(state);

    // 아군 (원정 용병 목록이 주어지면 그대로 투입, 아니면 새 용병단 생성)
    if (opts.allyMercs && opts.allyMercs.length) {
      opts.allyMercs.forEach(function (m) { makeUnitFromMerc(state, m); });
    } else {
      var names = shuffle(state, D.allyNames.slice()), epis = shuffle(state, D.allyEpithets.slice());
      var traitKeys = Object.keys(D.traits).filter(function (k) { return !D.traits[k].enemyOnly; });
      var roster = D.allyRoster;
      for (var i = 0; i < roster.length; i++) {
        var tr = roster[i].baseTrait ? [roster[i].baseTrait] : [];
        if (rand(state) < D.allyTraitChance) {
          var extra = traitKeys.filter(function (k) { return tr.indexOf(k) < 0; });
          if (extra.length) tr.push(extra[Math.floor(rand(state) * extra.length)]);
        }
        makeUnit(state, "ally", roster[i], {
          name: epis[i % epis.length] + " " + names[i], role: roster[i].role, traits: tr,
          race: D.races[Math.floor(rand(state) * D.races.length)],
          personality: D.personalities[Math.floor(rand(state) * D.personalities.length)],
          ethos: D.ethosList[Math.floor(rand(state) * D.ethosList.length)],
          talents: rollTalents(state)
        });
      }
    }

    // 적
    var g = opts.enemyGroup || D.enemyGroup, count = rRange(state, g.count);
    var lt = D.enemyTypes[g.leader];
    var leaderName = opts.bossName || lt.name;
    var leaderUnit = makeUnit(state, "enemy", lt, { name: leaderName, role: opts.isDungeon ? "던전 보스" : lt.short, typeKey: g.leader, traits: (lt.traits || []).slice() });
    if (opts.leaderBonusHp) { leaderUnit.maxHp += opts.leaderBonusHp; leaderUnit.hp += opts.leaderBonusHp; }
    if (opts.isDungeon) {
      var danger = Math.max(1, Math.min(4, opts.siteDanger || 1));
      var dBonus = 10 + danger * 8;
      leaderUnit.maxHp += dBonus;
      leaderUnit.hp += dBonus;
      if (leaderUnit.maxArmor && typeof leaderUnit.maxArmor === "object") {
        var bAdd = 10 + danger * 5;
        var hAdd = 6 + danger * 3;
        leaderUnit.maxArmor.body = (leaderUnit.maxArmor.body || 0) + bAdd;
        leaderUnit.maxArmor.head = (leaderUnit.maxArmor.head || 0) + hAdd;
        leaderUnit.armor.body = (leaderUnit.armor.body || 0) + bAdd;
        leaderUnit.armor.head = (leaderUnit.armor.head || 0) + hAdd;
      }
    }
    var totalW = g.pool.reduce(function (a, p) { return a + p[1]; }, 0);
    var tally = {};
    for (var e = 1; e < count; e++) {
      var roll = rand(state) * totalW, pick = g.pool[0][0];
      for (var p = 0; p < g.pool.length; p++) { roll -= g.pool[p][1]; if (roll < 0) { pick = g.pool[p][0]; break; } }
      var et = D.enemyTypes[pick];
      tally[pick] = (tally[pick] || 0) + 1;
      var etr = (et.traits || []).slice();
      if (et.traitChance) for (var tk in et.traitChance) if (rand(state) < et.traitChance[tk]) etr.push(tk);
      makeUnit(state, "enemy", et, { name: et.name + " " + tally[pick], role: et.short, typeKey: pick, traits: etr });
    }

    deploy(state);
    refreshSynergies(state, true);
    emit(state, { t: "start", seed: seed });
    startRound(state);
    return state;
  }

  function deploy(state) {
    var cols = state.map.cols, rows = state.map.rows, mid = Math.floor(rows / 2);
    function slots(front, back) {
      var order = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6], s = { front: [], back: [] };
      order.forEach(function (d) { var r = mid + d; if (r >= 0 && r < rows) { s.front.push({ col: front, row: r }); s.back.push({ col: back, row: r }); } });
      return s;
    }
    function place(side, front, back) {
      var s = slots(front, back), fi = 0, bi = 0;
      state.units.filter(function (u) { return u.side === side; }).forEach(function (u) {
        var isBack = D.weapons[u.weapon].type === "ranged" || u.leader;
        var spot = (isBack && bi < s.back.length) ? s.back[bi++] : (fi < s.front.length ? s.front[fi++] : s.back[bi++]);
        u.col = spot.col; u.row = spot.row;
        state.map.tiles[spot.row * cols + spot.col] = "plain";
      });
    }
    place("ally", 1, 0);
    place("enemy", cols - 2, cols - 1);
  }

  // ---------- 조회 ----------
  function unitById(state, id) { for (var i = 0; i < state.units.length; i++) if (state.units[i].id === id) return state.units[i]; return null; }
  function onField(u) { return u.alive && !u.escaped; }
  function unitAt(state, c, r) {
    for (var i = 0; i < state.units.length; i++) { var u = state.units[i]; if (onField(u) && u.col === c && u.row === r) return u; }
    return null;
  }
  function foesOf(state, u) { return state.units.filter(function (o) { return onField(o) && o.side !== u.side; }); }
  function friendsOf(state, u) { return state.units.filter(function (o) { return onField(o) && o.side === u.side && o !== u; }); }
  function active(state) { return unitById(state, state.activeId); }
  function moraleBand(u) {
    for (var i = 0; i < M.bands.length; i++) if (u.morale >= M.bands[i].min) return M.bands[i];
    return M.bands[M.bands.length - 1];
  }
  function hasTrait(u, k) { return u.traits.indexOf(k) >= 0; }
  function hasAffix(u, k) { return !!(u && u.eliteAffixes && u.eliteAffixes.indexOf(k) >= 0); }
  function hasPerkEffect(u, k) { return !!(u && u.perkEffects && u.perkEffects.indexOf(k) >= 0); }
  function getPortraitKey(u) {
    if (!u) return "knight";
    if (u.side === "ally" || !u.typeKey) {
      var roleMap = { "선봉 기사": "knight", "도끼전사": "axe", "창병": "spear", "명사수": "bow", "여명 성직자": "cleric", "유리탑 술사": "mage" };
      if (roleMap[u.role]) return roleMap[u.role];
    }
    var tk = u.typeKey || "";
    if (/bandit|pickpocket|brigand|trapper|bomber/i.test(tk)) return "bandit";
    if (/priest|cultist|hollow|necro|bonebow/i.test(tk)) return "undead";
    if (/mutant/i.test(tk)) return "mutant";
    if (/horned|shadow|abyss|ironBeast/i.test(tk)) return "demon";
    return u.side === "enemy" ? "bandit" : "knight";
  }
  function unitIntent(state, u) {
    if (!u || !onField(u) || u.side !== "enemy") return null;
    if (u.status === "fleeing") return { icon: "🏃", label: "도주 예정", kind: "flee" };
    var foes = foesOf(state, u);
    if (!foes.length) return { icon: "🛡", label: "대기", kind: "buff" };
    var minD = 99;
    foes.forEach(function (f) { var d = hexDist(u, f); if (d < minD) minD = d; });
    var w = D.weapons[u.weapon] || { range: [1, 1] };
    var hand = (u.deck && u.deck.hand) ? u.deck.hand : [];
    var hasAoe = hand.some(function (k) { var c = cardDef(k); return c && c.kind === "attack" && c.aoe; });
    var hasDread = hand.some(function (k) { var c = cardDef(k); return c && (c.moraleDmg || c.slow); });
    var hasBuff = hand.some(function (k) { var c = cardDef(k); return c && c.kind === "buff"; });
    if (hasAoe && minD <= w.range[1] + 2) return { icon: "🔥", label: "광역 공격", kind: "aoe" };
    if (hasDread && minD <= w.range[1] + 2) return { icon: "☠", label: "사술/공포", kind: "dread" };
    if (minD <= w.range[1] + 2) return { icon: "⚔", label: "공격 예정", kind: "attack" };
    if (hasBuff) return { icon: "🛡", label: "태세 강화", kind: "buff" };
    return { icon: "🐾", label: "전진 예정", kind: "move" };
  }
  function gearBonusSum(u, field) {
    var total = 0, g = u && u.gear;
    if (!g) return 0;
    for (var s in g) { var it = g[s] && D.items[g[s]]; if (it && it[field]) total += it[field]; }
    return total;
  }
  function effInitiative(u) { return u.initiative + (hasTrait(u, "swiftFoot") ? D.traits.swiftFoot.initBonus : 0) + (u.synergy && u.synergy.init || 0) - Math.floor(u.fatigue / R.fatigueInitDiv); }
  function isTired(u) { return u.fatigue >= u.maxFatigue * R.tiredRatio; }
  function isAIControlled(state, u) { return state.control[u.side] === "ai" || u.status !== "normal"; }

  // 적이 붙어 있는 칸(ZoC). 도주 중인 적은 길을 막지 않는다.
  function inZoC(state, u, c, r) {
    var f = foesOf(state, u);
    for (var i = 0; i < f.length; i++) if (f[i].status !== "fleeing" && hexDist(f[i], { col: c, row: r }) === 1) return true;
    return false;
  }

  // ---------- 이동 가능 범위 (다익스트라). 적에게 붙는 칸에 들어가면 그 자리에서 멈춘다 ----------
  function reachable(state, u) {
    var res = {}, startK = key(u.col, u.row);
    res[startK] = { col: u.col, row: u.row, cost: 0, fat: 0, prev: null };
    var open = [res[startK]];
    while (open.length) {
      open.sort(function (a, b) { return a.cost - b.cost || a.fat - b.fat; });
      var cur = open.shift();
      if (cur.prev !== null && inZoC(state, u, cur.col, cur.row)) continue;
      var nb = neighbors(state.map, cur.col, cur.row);
      for (var i = 0; i < nb.length; i++) {
        var n = nb[i], k = key(n.col, n.row);
        if (unitAt(state, n.col, n.row)) continue;
        var t = T(state, n.col, n.row);
        var terrKey = terrainAt(state, n.col, n.row);
        var stepFat = (hasPerkEffect(u, "terrainStride") && (terrKey === "forest" || terrKey === "hill"))
          ? 0
          : Math.max(0, t.fatigue - (hasTrait(u, "swiftFoot") && t.fatigue > 1 ? D.traits.swiftFoot.terrainFatSave : 0));
        var cost = cur.cost + t.moveCost, fat = cur.fat + stepFat;
        if (cost > u.ap || u.fatigue + fat > u.maxFatigue) continue;
        if (res[k] && (res[k].cost < cost || (res[k].cost === cost && res[k].fat <= fat))) continue;
        res[k] = { col: n.col, row: n.row, cost: cost, fat: fat, prev: key(cur.col, cur.row) };
        open.push(res[k]);
      }
    }
    delete res[startK];
    return res;
  }
  function pathTo(reach, u, c, r) {
    var k = key(c, r), path = [];
    while (k && reach[k]) { path.unshift({ col: reach[k].col, row: reach[k].row }); k = reach[k].prev; }
    path.unshift({ col: u.col, row: u.row });
    return path;
  }

  // ---------- 명중 계산 (미리보기와 실제 판정이 같은 함수를 쓴다) ----------
  function handAcc(u) {
    var t = 0;
    (u.deck ? u.deck.hand : []).forEach(function (k) { t += (cardDef(k).handAcc || 0); });
    return t;
  }
  function attackInfo(state, a, d, from, cardKey) {
    from = from || a;
    var w = D.weapons[a.weapon], dist = hexDist(from, d), card = cardKey ? cardDef(cardKey) : null;
    var base = a.accuracy;
    var mods = [];
    function add(label, v) { if (v) mods.push({ label: label, value: v }); }
    add("무기(" + w.name + ")", w.acc);
    if (card) add("카드: " + card.name, card.acc || 0);
    if (a.buffAcc) add("직업 집중", a.buffAcc);
    if (a.side === "ally" && a.tier !== "hero" && friendsOf(state, a).some(function (f) { return f.tier === "hero" && hexDist(f, from) <= 2; })) add("용사 리더 오라", 5);
    var gearAcc = gearBonusSum(a, "accBonus");
    if (gearAcc) add("장비/유물 적중", gearAcc);
    if (a.synergy && a.synergy.acc) add("조합 시너지", a.synergy.acc);
    var pAcc = perkSum(a, "accBonus");
    if (pAcc) add("퍽 적중 보너스", pAcc);
    if (a.role === "창병" && dist === 2) add("장창 견제(2칸)", 10);
    if (w.type === "ranged" && hasTrait(a, "keenEye")) add("매의 눈", D.traits.keenEye.rangedAccBonus);
    if (!hasTrait(a, "coldNerve")) add("저주: 떨리는 왼손", handAcc(a));
    add("고지대", T(state, from.col, from.row).accuracy);
    if (hasPerkEffect(a, "hillDomination") && terrainAt(state, from.col, from.row) === "hill") add("고지대 지배자", 15);
    if (hasPerkEffect(a, "shieldBrother")) {
      var sbAdj = friendsOf(state, a).filter(function (f) { return hexDist(f, from) === 1; }).length;
      if (sbAdj > 0) add("밀집 진형(" + sbAdj + "명)", Math.min(3, sbAdj) * 4);
    }
    var band = moraleBand(a);
    if (a.status === "normal") add("사기: " + band.name, band.acc);
    if (isTired(a) && !hasTrait(a, "coldNerve")) add("지침(피로)", R.tiredAccuracy);
    if (w.type === "ranged") {
      if (dist === 1) add("근접 사격", R.pointBlankPenalty);
      else {
        var perHex = R.rangedPenaltyPerHex;
        if (a.role === "명사수" && a.turn && !a.turn.moved) perHex *= 0.5;
        if (hasPerk(a, "bowQuickdraw")) perHex *= 0.75;
        add("거리 " + dist + "칸", -Math.round(Math.max(0, dist - R.rangedFreeDistance) * perHex));
      }
    } else {
      var flank = 0;
      friendsOf(state, a).forEach(function (f) { if (f.status !== "fleeing" && hexDist(f, d) === 1) flank++; });
      add("포위(" + flank + "명)", Math.min(R.flankBonusMax, flank * R.flankBonusPerAlly));
    }
    // 방어 측 회피 합산 후 점감 공식(Diminishing Returns) 적용
    var def = [], rawEvaSum = 0;
    function sub(label, v) { if (v) { def.push({ label: label, value: -v }); rawEvaSum += v; } }
    sub("대상 회피", d.evasion);
    sub(T(state, d.col, d.row).name + " 엄폐", T(state, d.col, d.row).evasion);
    if (hasPerkEffect(d, "terrainStride") && terrainAt(state, d.col, d.row) === "forest") sub("야전 기동(숲)", 8);
    if (hasPerkEffect(d, "loneWolf") && friendsOf(state, d).every(function (f) { return hexDist(f, d) > 1; })) sub("고독한 늑대", 10);
    if (d.defending) sub("방어 태세", R.defendEvasion + (hasTrait(d, "stalwart") ? D.traits.stalwart.defendBonus : 0) + (hasPerk(d, "knightBulwark") ? 4 : 0));
    if (d.buffEva) sub("방어 효과", d.buffEva);
    if (hasPerk(d, "spearPhalanx") && friendsOf(state, d).some(function (f) { return hexDist(f, d) === 1; })) sub("밀집 방진", 4);
    var gearEva = gearBonusSum(d, "evaBonus");
    if (gearEva) sub("장비/유물 회피", gearEva);
    if (d.synergy && d.synergy.eva) sub("조합 시너지", d.synergy.eva);
    if (d.fumbled) sub("균형 잃음", R.fumbleEvasion);
    var sh = d.gear && d.gear.offhand ? D.items[d.gear.offhand] : null;
    if (sh && d.status !== "fleeing") {
      var shVal = (w.type === "ranged" ? sh.rangedDef : sh.meleeDef) + (d.role === "선봉 기사" ? 3 : 0);
      if (hasPerk(a, "axeShatter")) shVal = Math.round(shVal * 0.7);
      sub("방패(" + sh.name + ")", shVal);
    }
    if (d.status === "frenzy") sub("광란(무방비)", M.frenzyEvasion);
    else if (d.status === "fleeing") sub("도주 중(등을 보임)", M.fleeEvasion);
    else { var db = moraleBand(d); if (db.eva) sub("대상 사기: " + db.name, db.eva); }
    var effEva = Math.round(effectiveEvasion(rawEvaSum));
    if (effEva < rawEvaSum) def.push({ label: "회피 점감 (" + rawEvaSum + "→" + effEva + ")", value: rawEvaSum - effEva });
    var all = mods.concat(def);
    var raw = base + all.reduce(function (s, m) { return s + m.value; }, 0);
    var chance = Math.max(R.hitMin, Math.min(R.hitMax, Math.round(raw)));
    // 명중 상한(95%) 초과분 → 치명타 확률로 전환
    var overflowCrit = raw > R.hitMax ? Math.floor((raw - R.hitMax) * R.hitOverflowToCrit) : 0;
    if (overflowCrit > 0) all.push({ label: "명중 초과→치명 (+" + overflowCrit + "%)", value: 0 });
    var moraleCrit = (a.status === "normal" && band.crit) ? band.crit : 0;
    var classCrit = (a.role === "명사수" && a.turn && !a.turn.moved ? 12 : 0);
    var perkCrit = perkSum(a, "critBonus") + (hasPerk(a, "axeBerserk") && a.hp < a.maxHp * 0.7 ? 4 : 0);
    var relicCrit = gearBonusSum(a, "critBonus");
    var affixCrit = hasAffix(a, "frenzied") ? D.eliteAffixes.frenzied.critAdd : 0;
    var terrainCrit = (hasPerkEffect(a, "forestAmbush") && terrainAt(state, from.col, from.row) === "forest") ? 18 : 0;
    var firstStrikeCrit = (hasPerkEffect(a, "firstStrike") && (!a.turn || (a.turn.attacks || 0) === 0)) ? 12 : 0;
    var crit = Math.min(chance, w.crit + (card && card.crit || 0) + moraleCrit + overflowCrit + classCrit + perkCrit + relicCrit + affixCrit + terrainCrit + firstStrikeCrit + (a.synergy && a.synergy.crit || 0) + (w.type === "ranged" && hasTrait(a, "keenEye") ? D.traits.keenEye.rangedCritBonus : 0));
    var graze = Math.min(R.grazeBand, chance - crit);
    var fumble = 101 - R.fumbleFrom;
    var dmgMult = (a.status === "frenzy" ? M.frenzyDamage : 1) * (card && card.dmgMult || 1) * (a.nextDmg || 1) * (1 + ((a.synergy && a.synergy.dmgPct || 0) + perkSum(a, "dmgPct")) / 100);
    if (hasAffix(a, "frenzied")) dmgMult *= D.eliteAffixes.frenzied.dmgMult;
    if (hasAffix(a, "fireEnchanted")) dmgMult *= D.eliteAffixes.fireEnchanted.dmgMult;
    if (hasPerkEffect(a, "forestAmbush") && terrainAt(state, from.col, from.row) === "forest") dmgMult *= 1.15;
    if (hasPerkEffect(a, "plainCharge") && terrainAt(state, from.col, from.row) === "plain" && a.turn && a.turn.moved) dmgMult *= 1.2;
    if (hasPerkEffect(a, "firstStrike") && (!a.turn || (a.turn.attacks || 0) === 0)) dmgMult *= 1.25;
    if (hasPerkEffect(a, "bloodExecution") && d.hp <= d.maxHp * 0.5) dmgMult *= 1.25;
    if (hasPerkEffect(a, "loneWolf") && friendsOf(state, a).every(function (f) { return hexDist(f, from) > 1; })) dmgMult *= 1.18;
    if (w.type === "melee" && hasTrait(a, "heavyHand")) dmgMult *= D.traits.heavyHand.meleeDmgMult;
    if (a.role === "도끼전사" && a.hp < a.maxHp) dmgMult *= (1 + Math.floor(((a.maxHp - a.hp) / a.maxHp) * 10) * 0.04);
    if (a.role === "유리탑 술사" && a.turn && a.turn.attacks >= 1) dmgMult *= 1.2;
    if (hasPerk(a, "executioner") && d.hp < d.maxHp * 0.5) dmgMult *= 1.1;
    if (hasPerk(a, "axeBerserk") && a.hp < a.maxHp * 0.7) dmgMult *= 1.1;
    var pierce = Math.max(0, Math.min(1, w.pierce + (card && card.pierce || 0) + ((a.synergy && a.synergy.piercePct || 0) / 100) +
      ((a.nodeBonuses && a.nodeBonuses.pierceAdd) || 0) +
      (hasPerk(a, "spearLunge") && a.weapon === "spear" ? 0.1 : 0) +
      (hasPerk(a, "mageMastery") && a.weapon === "staff" ? 0.08 : 0) +
      (a.role === "유리탑 술사" && a.turn && a.turn.attacks >= 1 ? 0.15 : 0)));
    var armorMult = Math.max(0.2, w.armorMult * (card && card.armorMult || 1) * (1 + ((a.synergy && a.synergy.armorPct || 0) / 100)) *
      (w.type === "melee" && hasTrait(a, "heavyHand") ? D.traits.heavyHand.meleeArmorMult : 1) *
      (hasPerk(a, "axeShatter") ? 1.1 : 1) *
      (hasPerkEffect(a, "armorCracker") ? 1.35 : 1) *
      (hasPerkEffect(a, "plainCharge") && terrainAt(state, from.col, from.row) === "plain" && a.turn && a.turn.moved ? 1.25 : 1) *
      (hasTrait(d, "stalwart") ? D.traits.stalwart.armorTakenMult : 1) *
      (hasPerk(d, "battleForged") ? 0.88 : 1));
    var defVal = effectiveDefense(d, state);
    var wDmgAdd = (a.nodeBonuses && a.nodeBonuses.weaponDmgAdd) || 0;
    var critMult = R.critMultiplier + ((a.nodeBonuses && a.nodeBonuses.critMultAdd) || 0);
    // 평균 피해 기준, 맞은 부위별로 체력·갑옷이 얼마나 깎일지 (미리보기와 AI가 같이 쓴다)
    var avgDmg = ((w.dmg[0] + wDmgAdd) + (w.dmg[1] + wDmgAdd)) / 2 * dmgMult;
    var vs = {
      head: splitDamage(Math.round(avgDmg), pierce, armorMult, d.armor ? d.armor.head : 0, defVal),
      body: splitDamage(Math.round(avgDmg), pierce, armorMult, d.armor ? d.armor.body : 0, defVal)
    };
    var hc = AR.headChance / 100;
    return {
      base: base, baseLabel: "적중력", mods: all, raw: raw,
      chance: chance, crit: crit, overflowCrit: overflowCrit, graze: graze, hit: chance - crit - graze, fumble: fumble,
      miss: 100 - chance - fumble, dist: dist, dmgMult: dmgMult, critMult: critMult, wDmgAdd: wDmgAdd, card: cardKey || null,
      pierce: pierce, armorMult: armorMult, defense: defVal, vs: vs,
      expHp: hc * vs.head.hp + (1 - hc) * vs.body.hp, expArmor: hc * vs.head.armor + (1 - hc) * vs.body.armor,
      dmg: [Math.round((w.dmg[0] + wDmgAdd) * dmgMult), Math.round((w.dmg[1] + wDmgAdd) * dmgMult)],
      critDmg: [Math.round((w.dmg[0] + wDmgAdd) * dmgMult * critMult), Math.round((w.dmg[1] + wDmgAdd) * dmgMult * critMult)]
    };
  }

  // ---------- 갑옷 + 비투자 방어력: 피해를 체력과 갑옷으로 나눈 뒤 방어력으로 경감 ----------
  function splitDamage(dmg, pierce, armorMult, armorCur, defense) {
    var direct = Math.round(dmg * pierce), rest = dmg - direct;
    var hpRaw, armDmg;
    if (armorCur <= 0 || rest <= 0) { hpRaw = dmg; armDmg = 0; }
    else {
      var toArmor = rest * armorMult;
      if (armorCur >= toArmor) { hpRaw = direct; armDmg = Math.round(toArmor); }
      else { hpRaw = direct + Math.round(rest * (1 - armorCur / toArmor)); armDmg = armorCur; }
    }
    var hpFinal = hpRaw;
    if (defense && defense > 0 && hpRaw > 0) {
      hpFinal = Math.max(1, Math.round(hpRaw * (1 - defense / (defense + R.defenseScale))));
    }
    return { hp: hpFinal, armor: armDmg };
  }

  function canAttack(state, a, d, from, apLeft, cardKey) {
    from = from || a;
    var w = D.weapons[a.weapon], card = cardKey ? cardDef(cardKey) : null;
    if (card && (card.kind !== "attack" || a.deck.hand.indexOf(cardKey) < 0)) return false;
    var cost = card ? card.ap : w.ap, fat = card ? card.fatigue : w.fatigue;
    if (!d || !onField(d) || d.side === a.side || a.status === "fleeing") return false;
    var dist = hexDist(from, d);
    var maxRange = (a.weapon === "spear" && (a.role === "창병" || hasPerk(a, "spearReach"))) ? 2 : w.range[1];
    if (hasPerkEffect(a, "hillDomination") && w.type === "ranged" && terrainAt(state, from.col, from.row) === "hill") maxRange += 1;
    if (dist < w.range[0] || dist > maxRange) return false;
    if ((apLeft == null ? a.ap : apLeft) < cost) return false;
    if (a.fatigue + fat > a.maxFatigue) return false;
    return true;
  }
  function targetsInRange(state, a, cardKey) { return foesOf(state, a).filter(function (d) { return canAttack(state, a, d, null, null, cardKey); }); }
  // 광역(AoE) 범위 칸 및 대상 목록 계산 (cleave / blast / nova / line)
  function aoeHexes(state, a, d, cardKey) {
    var card = cardKey ? cardDef(cardKey) : null;
    if (!card || !card.aoe || !d) return d ? [{ col: d.col, row: d.row }] : [];
    var out = [], seen = {};
    function push(c, r) { var k = key(c, r); if (!seen[k] && inBounds(state.map, c, r)) { seen[k] = true; out.push({ col: c, row: r }); } }
    if (card.aoe === "blast") {
      push(d.col, d.row);
      neighbors(state.map, d.col, d.row).forEach(function (n) { push(n.col, n.row); });
    } else if (card.aoe === "cleave") {
      push(d.col, d.row);
      neighbors(state.map, a.col, a.row).forEach(function (n) { if (hexDist(n, d) === 1) push(n.col, n.row); });
    } else if (card.aoe === "nova") {
      neighbors(state.map, a.col, a.row).forEach(function (n) { push(n.col, n.row); });
    } else if (card.aoe === "line") {
      push(d.col, d.row);
      var ac = toCube(a.col, a.row), dc = toCube(d.col, d.row);
      var dx = dc.x - ac.x, dy = dc.y - ac.y, dz = dc.z - ac.z;
      var dist = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) || 1;
      var sx = Math.round(dx / dist), sy = Math.round(dy / dist), sz = Math.round(dz / dist);
      for (var step = 1; step <= 2; step++) {
        var cx = ac.x + sx * step, cz = ac.z + sz * step;
        var col = cx + (cz - (cz & 1)) / 2, row = cz;
        push(col, row);
      }
    }
    return out;
  }
  function aoeTargets(state, a, d, cardKey) {
    var hexes = aoeHexes(state, a, d, cardKey), out = [];
    hexes.forEach(function (h) {
      var u = unitAt(state, h.col, h.row);
      if (u && u.side !== a.side && onField(u)) out.push(u);
    });
    return out;
  }
  // 엑스컴2식 지휘 스킬 가능 여부 (용사 2종 / 동료 1종)
  function canCommandSkill(state, u, cmdKey, targetId) {
    var cmd = D.commandSkills && D.commandSkills[cmdKey];
    if (!cmd || !u || u.side !== "ally" || u.status !== "normal") return false;
    if (cmd.tier !== u.tier || !u.cmdUses || (u.cmdUses[cmdKey] || 0) <= 0) return false;
    if (u.ap < cmd.ap) return false;
    if (cmd.target === "ally") {
      if (targetId) {
        var t = unitById(state, targetId);
        return !!(t && t.side === "ally" && onField(t) && t.id !== u.id && hexDist(u, t) <= cmd.range);
      }
      return friendsOf(state, u).some(function (f) { return hexDist(u, f) <= cmd.range; });
    }
    return true;
  }

  // ---------- 카드 ----------
  function drawCards(state, u, n) {
    for (var i = 0; i < n; i++) {
      if (!u.deck.draw.length) {
        if (!u.deck.discard.length) break;
        u.deck.draw = shuffle(state, u.deck.discard); u.deck.discard = [];
      }
      u.deck.hand.push(u.deck.draw.pop());
    }
    while (u.deck.hand.length > D.cardRules.handMax) u.deck.discard.push(u.deck.hand.shift());
  }
  function discardFromHand(u, k) {
    var i = u.deck.hand.indexOf(k);
    if (i < 0) return false;
    u.deck.hand.splice(i, 1); u.deck.discard.push(k);
    return true;
  }
  function canClassAction(u) {
    var ca = u && u.side === "ally" && D.classActions && D.classActions[u.role];
    return !!(ca && u.status === "normal" && !u.turn.usedClassAction && u.ap >= ca.ap && u.fatigue + ca.fatigue <= u.maxFatigue);
  }
  function canPlayBuff(u, k) {
    var c = cardDef(k);
    return c && c.kind === "buff" && u.deck.hand.indexOf(k) >= 0 && u.status === "normal" && u.ap >= c.ap && u.fatigue + c.fatigue <= u.maxFatigue;
  }
  function canDiscardCurse(u, k) {
    var c = cardDef(k);
    return c && c.kind === "curse" && c.discardAP && u.deck.hand.indexOf(k) >= 0 && u.ap >= c.discardAP;
  }
  function applyBuff(state, u, eff, src) {
    if (eff.evasion) u.buffEva += eff.evasion;
    if (eff.nextDmg) u.nextDmg = Math.max(u.nextDmg, eff.nextDmg);
    if (eff.morale) changeMorale(state, u, eff.morale, "card");
    if (eff.heal && u.hp < u.maxHp) {
      var h = Math.min(eff.heal, u.maxHp - u.hp);
      u.hp += h;
      emit(state, { t: "heal", u: u.id, heal: h });
    }
  }
  function playBuff(state, u, k) {
    if (!canPlayBuff(u, k)) throw new Error("카드 사용 불가: " + u.id + " " + k);
    var c = cardDef(k);
    u.ap -= c.ap; u.fatigue += c.fatigue; u.cardsPlayed++;
    discardFromHand(u, k);
    emit(state, { t: "card", u: u.id, card: k });
    if (c.self) {
      if (c.self.accBuff) u.buffAcc = (u.buffAcc || 0) + c.self.accBuff;
      applyBuff(state, u, c.self);
    }
    if (c.allies) friendsOf(state, u).forEach(function (f) {
      if (f.status === "normal" && hexDist(f, u) <= c.allies.range) applyBuff(state, f, c.allies);
    });
    // 여명 성직자 패시브 '성광의 가호': 버프·회복 카드 사용 시 2칸 안 아군 사기 +5
    if (u.role === "여명 성직자") {
      friendsOf(state, u).forEach(function (f) { if (hexDist(f, u) <= 2) changeMorale(state, f, 5, "clericPassive"); });
    }
  }
  function addCurse(state, u, k) {
    var resist = moraleBand(u).curseResist || 0;
    if (resist > 0 && rand(state) < resist) return;
    var pos = Math.floor(rand(state) * (u.deck.draw.length + 1));
    u.deck.draw.splice(pos, 0, k);
    emit(state, { t: "curse", u: u.id, card: k });
  }

  // ---------- 이벤트 ----------
  function emit(state, ev) { ev.n = ++state.seq; ev.round = state.round; state.log.push(ev); return ev; }

  // ---------- 사기 ----------
  function changeMorale(state, u, delta, reason) {
    if (!onField(u) || !delta) return;
    if (delta < 0) {
      if (u.status !== "normal") return; // 이미 붕괴한 유닛은 더 떨어지지 않는다
      u.traits.forEach(function (k) { if (D.traits[k].moraleLossMult) delta = delta * D.traits[k].moraleLossMult; });
      if (hasPerk(u, "knightAegis")) delta = delta * 0.85;
      if (u.side === "ally" && u.tier !== "hero" && friendsOf(state, u).some(function (f) { return f.tier === "hero" && hexDist(f, u) <= 2; })) delta = delta * 0.8;
      delta = Math.round(delta);
      if (!delta) return;
    }
    var before = u.morale;
    u.morale = Math.max(0, Math.min(100, u.morale + delta));
    if (u.morale === before) return;
    emit(state, { t: "morale", u: u.id, delta: u.morale - before, value: u.morale, reason: reason });
    if (u.morale === 0 && u.status === "normal") breakUnit(state, u);
  }
  function breakUnit(state, u) {
    var chance = M.frenzyChance;
    u.traits.forEach(function (k) { if (D.traits[k].frenzyChance != null) chance = Math.max(chance, D.traits[k].frenzyChance); });
    if (rand(state) < chance) { u.status = "frenzy"; u.statusTurns = M.frenzyTurns; }
    else { u.status = "fleeing"; u.statusTurns = 0; }
    u.defending = false;
    emit(state, { t: "break", u: u.id, status: u.status });
    if (u.deck && D.curseOnBreak[u.status]) addCurse(state, u, D.curseOnBreak[u.status]);
    var fh = D.traits.fearHarvest;
    foesOf(state, u).forEach(function (h) {
      if (!hasTrait(h, "fearHarvest") || hexDist(h, u) > fh.range) return;
      var healed = Math.min(fh.heal, h.maxHp - h.hp);
      h.hp += healed;
      emit(state, { t: "harvest", u: h.id, from: u.id, heal: healed });
      friendsOf(state, h).forEach(function (f) { if (hexDist(f, h) <= fh.allyRange) changeMorale(state, f, fh.allyMorale, "harvest"); });
    });
    friendsOf(state, u).forEach(function (f) {
      if (hexDist(f, u) <= M.breakPanicRange) changeMorale(state, f, -M.breakPanicLoss, "panic");
    });
  }

  // ---------- 라운드·턴 ----------
  function startRound(state) {
    if (state.over) return;
    state.round++;
    if (state.round > R.maxRounds) { finish(state, "draw", "timeout"); return; }
    var list = state.units.filter(onField).slice();
    list.sort(function (a, b) { return effInitiative(b) - effInitiative(a) || (a.side === b.side ? 0 : a.side === "ally" ? -1 : 1) || (a.id < b.id ? -1 : 1); });
    state.order = list.map(function (u) { return u.id; });
    state.turnIndex = -1;
    emit(state, { t: "round", order: state.order.slice() });
    advance(state);
  }
  function advance(state) {
    if (state.over) return;
    while (true) {
      state.turnIndex++;
      if (state.turnIndex >= state.order.length) { startRound(state); return; }
      var u = unitById(state, state.order[state.turnIndex]);
      if (u && onField(u)) { startUnitTurn(state, u); if (state.over) return; if (onField(u)) return; }
    }
  }
  function startUnitTurn(state, u) {
    state.activeId = u.id;
    u.ap = Math.max(0, Math.min(u.maxAP + R.maxCarryAP, u.maxAP + (u.carryAP || 0) - u.slowed));
    u.carryAP = 0;
    if (u.slowed) emit(state, { t: "slowed", u: u.id, ap: u.slowed });
    u.slowed = 0;
    u.fatigue = Math.max(0, u.fatigue - (R.fatigueRecovery + (hasPerk(u, "mageFocus") ? 3 : 0)));
    u.defending = false; u.fumbled = false; u.buffEva = 0; u.buffAcc = 0; u.nextDmg = 1;
    drawCards(state, u, D.cardRules.drawPerTurn + ((u.nodeBonuses && u.nodeBonuses.extraDraw) || 0));
    u.turn = { moved: false, retreated: false, actions: 0, usedClassAction: false, attacks: 0 };
    emit(state, { t: "turn", u: u.id });
    if (hasTrait(u, "regen") && u.hp < u.maxHp) {
      var rg = Math.min(D.traits.regen.regen, u.maxHp - u.hp);
      u.hp += rg; emit(state, { t: "regen", u: u.id, heal: rg });
    }
    if (hasAffix(u, "regenerating") && u.hp < u.maxHp) {
      var rgA = Math.min(D.eliteAffixes.regenerating.regen, u.maxHp - u.hp);
      u.hp += rgA; emit(state, { t: "regen", u: u.id, heal: rgA, affix: "regenerating" });
    }
    if (hasTrait(u, "dawnGrace")) {
      var dg = D.traits.dawnGrace, healAmt = dg.auraHeal + (hasPerk(u, "clericMiracle") ? 2 : 0);
      var cand = friendsOf(state, u).concat([u]).filter(function (f) { return hexDist(f, u) <= dg.auraRange && f.hp < f.maxHp; });
      if (cand.length) {
        cand.sort(function (a, b) { return (a.hp / a.maxHp) - (b.hp / b.maxHp); });
        var wnd = cand[0], hl = Math.min(healAmt, wnd.maxHp - wnd.hp);
        wnd.hp += hl; emit(state, { t: "heal", u: wnd.id, by: u.id, heal: hl });
      }
    }
    if (u.status === "fleeing") {
      var rc = M.rallyChance + (hasTrait(u, "ironWill") ? D.traits.ironWill.rallyBonus : 0);
      if (rand(state) < rc) { u.status = "normal"; u.morale = M.rallyMorale; emit(state, { t: "rally", u: u.id }); }
      else if (u.col === (u.side === "ally" ? 0 : state.map.cols - 1)) {
        u.escaped = true; emit(state, { t: "escape", u: u.id }); checkEnd(state);
      }
    } else if (u.status === "frenzy") {
      if (u.statusTurns <= 0) { u.status = "normal"; u.morale = M.frenzyEndMorale; emit(state, { t: "calm", u: u.id }); }
      else u.statusTurns--;
    } else if (u.status === "normal" && ableCount(state, u.side === "ally" ? "enemy" : "ally") >= ableCount(state, u.side) * M.hopelessRatio) {
      changeMorale(state, u, -M.hopelessLoss, "hopeless");
    } else if (u.status === "normal" && !inZoC(state, u, u.col, u.row) && u.morale < u.startMorale) {
      var far = foesOf(state, u).every(function (f) { return hexDist(f, u) > M.calmFarRange; });
      u.morale = Math.min(u.startMorale, u.morale + (far ? M.calmRegenFar : M.calmRegen));
    }
  }
  function endTurn(state, u) {
    u.deck.hand.forEach(function (k) { var c = cardDef(k); if (c && c.endTurnMorale) changeMorale(state, u, c.endTurnMorale, "curse"); });
    u.nextDmg = 1;
    u.carryAP = u.status === "normal" ? Math.min(R.maxCarryAP, u.ap) : 0;
    u.fatigue = Math.max(0, u.fatigue - u.ap * R.restRecoveryPerAP);
    emit(state, { t: "end", u: u.id, ap: u.ap });
    u.ap = 0;
    advance(state);
  }
  function ableCount(state, side) { return state.units.filter(function (u) { return u.side === side && onField(u) && u.status !== "fleeing"; }).length; }
  function checkEnd(state) {
    if (state.over) return true;
    var a = ableCount(state, "ally"), e = ableCount(state, "enemy");
    if (a === 0 && e === 0) finish(state, "draw", "mutual");
    else if (a === 0) finish(state, "enemy", state.units.some(function (u) { return u.side === "ally" && onField(u); }) ? "rout" : "wiped");
    else if (e === 0) finish(state, "ally", state.units.some(function (u) { return u.side === "enemy" && onField(u); }) ? "rout" : "wiped");
    return state.over;
  }
  function finish(state, winner, reason) {
    state.over = true; state.winner = winner; state.endReason = reason; state.activeId = null;
    emit(state, { t: "over", winner: winner, reason: reason });
  }

  // ---------- 행동 ----------
  function doMove(state, u, c, r) {
    var reach = reachable(state, u), k = key(c, r);
    if (!reach[k]) throw new Error("이동 불가: " + u.id + " → " + k);
    var node = reach[k], path = pathTo(reach, u, c, r);
    u.ap -= node.cost; u.fatigue += node.fat;
    u.col = c; u.row = r; u.turn.moved = true;
    emit(state, { t: "move", u: u.id, path: path, cost: node.cost });
    var edge = u.side === "ally" ? 0 : state.map.cols - 1;
    if (u.status === "fleeing" && u.col === edge) {
      u.escaped = true;
      emit(state, { t: "escape", u: u.id });
      checkEnd(state);
    }
  }

  function resolveSingleHit(state, a, d, cardKey, isSecondary) {
    var w = D.weapons[a.weapon], info = attackInfo(state, a, d, null, cardKey), card = cardKey ? cardDef(cardKey) : null;
    var roll = rInt(state, 1, 100), outcome;
    if (roll >= R.fumbleFrom && !isSecondary) outcome = "fumble";
    else if (roll <= info.crit) outcome = "crit";
    else if (roll <= info.chance - info.graze) outcome = "hit";
    else if (roll <= info.chance) outcome = "graze";
    else outcome = "miss";
    var dmg = 0, loc = null, part = { hp: 0, armor: 0 };
    if (outcome === "crit" || outcome === "hit" || outcome === "graze") {
      var wAdd = info.wDmgAdd || 0;
      dmg = (rRange(state, w.dmg) + wAdd) * info.dmgMult;
      if (outcome === "crit") dmg *= (info.critMult || R.critMultiplier);
      if (outcome === "graze") dmg *= R.grazeMultiplier;
      dmg = Math.max(1, Math.round(dmg));
      loc = rInt(state, 1, 100) <= (outcome === "crit" ? AR.critHeadChance : AR.headChance) ? "head" : "body";
      part = splitDamage(dmg, info.pierce, info.armorMult, d.armor[loc], info.defense);
    }
    var ev = emit(state, { t: "attack", a: a.id, d: d.id, weapon: a.weapon, card: cardKey || null, aoe: !!(card && card.aoe), chance: info.chance, crit: info.crit, roll: roll, outcome: outcome,
                           dmg: dmg, loc: loc, hpDmg: part.hp, armorDmg: part.armor, killed: false });
    if (outcome === "crit" && hasPerkEffect(a, "critSurge") && onField(a)) {
      a.ap = Math.min(a.maxAP + R.maxCarryAP, a.ap + 2);
      emit(state, { t: "perkTrigger", u: a.id, name: "치명 연쇄 (AP+2)" });
    }
    if (outcome === "fumble") {
      a.fumbled = true; a.fatigue = Math.min(a.maxFatigue, a.fatigue + R.fumbleFatigue);
      changeMorale(state, a, R.fumbleMorale, "fumble");
    }
    if (part.armor > 0) {
      d.armor[loc] -= part.armor; a.dmgDealt += part.armor;
      if (d.armor[loc] === 0) {
        emit(state, { t: "armorBreak", u: d.id, loc: loc, item: d.gear[loc] });
        if (hasPerkEffect(a, "armorCracker")) changeMorale(state, d, -15, "armorCracker");
      }
    }
    if (dmg > 0) {
      d.hp = Math.max(0, d.hp - part.hp); a.dmgDealt += part.hp;
      if ((hasAffix(a, "vampiric") || hasPerkEffect(a, "vampEdge")) && part.hp > 0 && a.hp > 0 && a.hp < a.maxHp) {
        var ratio = hasAffix(a, "vampiric") ? D.eliteAffixes.vampiric.lifesteal : 0.25;
        var lh = Math.min(a.maxHp - a.hp, Math.max(1, Math.round(part.hp * ratio)));
        a.hp += lh;
        emit(state, { t: "heal", u: a.id, heal: lh, affix: "vampiric" });
      }
      if (hasAffix(a, "fireEnchanted") && !isSecondary) {
        var sp = D.eliteAffixes.fireEnchanted.splashDmg;
        friendsOf(state, d).forEach(function (f) {
          if (hexDist(f, d) === 1 && onField(f)) {
            f.hp = Math.max(0, f.hp - sp);
            emit(state, { t: "affixDmg", u: f.id, from: a.id, dmg: sp, affix: "fireEnchanted" });
            if (f.hp === 0) killUnit(state, f, a);
          }
        });
      }
      if (hasAffix(d, "thorns") && w.type === "melee" && onField(a)) {
        var refl = D.eliteAffixes.thorns.reflect;
        a.hp = Math.max(0, a.hp - refl);
        emit(state, { t: "affixDmg", u: a.id, from: d.id, dmg: refl, affix: "thorns" });
        if (a.hp === 0) killUnit(state, a, d);
      }
      if (hasPerkEffect(d, "counterRiposte") && d.defending && w.type === "melee" && onField(a)) {
        var rip = 8;
        a.hp = Math.max(0, a.hp - rip);
        emit(state, { t: "affixDmg", u: a.id, from: d.id, dmg: rip, affix: "counterRiposte" });
        if (a.hp === 0) killUnit(state, a, d);
      }
      if (d.hp === 0) {
        ev.killed = true; killUnit(state, d, a);
        if (hasPerkEffect(a, "bloodExecution") && onField(a) && a.hp < a.maxHp) {
          var bh = Math.min(10, a.maxHp - a.hp);
          a.hp += bh;
          emit(state, { t: "heal", u: a.id, heal: bh, affix: "vampiric" });
        }
      } else {
        changeMorale(state, d, -Math.round((part.hp * M.hitLossPerDamage + part.armor * AR.hitLossFromArmor) * (outcome === "graze" ? 0.5 : 1)), "hit");
        if (card && card.moraleDmg) changeMorale(state, d, -card.moraleDmg, "dread");
        if (hasAffix(a, "dreadAura")) changeMorale(state, d, -D.eliteAffixes.dreadAura.moraleDmg, "dreadAura");
        if (card && card.slow) { d.slowed = Math.max(d.slowed, card.slow); emit(state, { t: "hobble", u: d.id, ap: card.slow }); }
        else if (a.role === "창병" && info.dist === 2) { d.slowed = Math.max(d.slowed, 2); emit(state, { t: "hobble", u: d.id, ap: 2 }); }
        else if (hasTrait(a, "trapper")) { d.slowed = Math.max(d.slowed, D.traits.trapper.onHitSlow); emit(state, { t: "hobble", u: d.id, ap: D.traits.trapper.onHitSlow }); }
        if (card && card.push) pushUnit(state, a, d);
        if (outcome === "crit") {
          changeMorale(state, d, -M.critVictimLoss, "crit");
          friendsOf(state, d).forEach(function (f) { if (hexDist(f, d) <= M.critNearbyRange) changeMorale(state, f, -M.critNearbyLoss, "critNearby"); });
        }
      }
    }
    return ev;
  }

  function doAttack(state, a, d, cardKey) {
    if (!canAttack(state, a, d, null, null, cardKey)) throw new Error("공격 불가: " + a.id + " → " + (d && d.id) + (cardKey ? " (" + cardKey + ")" : ""));
    var w = D.weapons[a.weapon], card = cardKey ? cardDef(cardKey) : null;
    if (card) {
      a.ap -= card.ap; a.fatigue += card.fatigue; a.cardsPlayed++;
      discardFromHand(a, cardKey);
      emit(state, { t: "card", u: a.id, card: cardKey, target: d.id, aoe: !!(card && card.aoe) });
    } else { a.ap -= w.ap; a.fatigue += w.fatigue; }
    var targets = (card && card.aoe) ? aoeTargets(state, a, d, cardKey) : [d];
    if (targets.indexOf(d) < 0 && onField(d)) targets.unshift(d);
    var firstEv = null;
    for (var i = 0; i < targets.length; i++) {
      if (!onField(targets[i])) continue;
      var ev = resolveSingleHit(state, a, targets[i], cardKey, i > 0);
      if (!firstEv) firstEv = ev;
    }
    a.nextDmg = 1; a.buffAcc = 0;
    if (a.turn) a.turn.attacks = (a.turn.attacks || 0) + 1;
    checkEnd(state);
    return firstEv;
  }

  // 밀어내기: 공격자에게서 한 칸 더 먼 빈 칸으로. 갈 곳이 없으면 그대로.
  function pushUnit(state, a, d) {
    if (!onField(d)) return;
    var cur = hexDist(a, d), spot = null;
    neighbors(state.map, d.col, d.row).forEach(function (n) {
      if (!spot && hexDist(a, n) > cur && !unitAt(state, n.col, n.row)) spot = n;
    });
    if (!spot) return;
    var from = { col: d.col, row: d.row };
    d.col = spot.col; d.row = spot.row;
    emit(state, { t: "push", u: d.id, from: from, to: spot });
  }

  function killUnit(state, d, killer) {
    d.alive = false; d.status = "dead";
    emit(state, { t: "death", u: d.id, by: killer ? killer.id : null, leader: d.leader });
    if (killer) {
      killer.kills++;
      if (!killer.traits.some(function (k) { return D.traits[k].noKillMorale; })) changeMorale(state, killer, M.killGain, "kill");
      if (hasTrait(killer, "bloodlust")) {
        changeMorale(state, killer, D.traits.bloodlust.killMorale, "bloodlust");
        killer.ap = Math.min(killer.maxAP + R.maxCarryAP, killer.ap + D.traits.bloodlust.killAP);
      }
      // 도끼전사 패시브 '광전사의 피': 적 처치 시 행동력 +2
      if (killer.role === "도끼전사") killer.ap = Math.min(killer.maxAP + R.maxCarryAP, killer.ap + 2);
      friendsOf(state, killer).forEach(function (f) { if (hexDist(f, killer) <= 2) changeMorale(state, f, M.killNearbyGain, "allyKill"); });
    }
    if (d.leader) emit(state, { t: "leaderDown", u: d.id, side: d.side });
    friendsOf(state, d).forEach(function (f) {
      var loss = hexDist(f, d) <= M.deathNearbyRange ? M.deathNearbyLoss : M.deathFarLoss;
      if (d.leader) loss += M.leaderDeathLoss;
      changeMorale(state, f, -loss, d.leader ? "leaderDeath" : "death");
    });
  }

  // 외부에서 쓰는 단일 진입점. 잘못된 행동이면 예외를 던진다(테스트가 잡아낸다).
  function applyAction(state, action) {
    if (state.over) throw new Error("이미 끝난 전투");
    var u = active(state);
    if (!u || u.id !== action.unitId) throw new Error("차례가 아닌 유닛: " + action.unitId);
    var from = state.log.length;
    u.turn.actions++;
    if (action.type === "move") doMove(state, u, action.col, action.row);
    else if (action.type === "attack") doAttack(state, u, unitById(state, action.targetId));
    else if (action.type === "card") {
      var c = cardDef(action.card);
      if (!c) throw new Error("없는 카드: " + action.card);
      if (c.kind === "attack") doAttack(state, u, unitById(state, action.targetId), action.card);
      else playBuff(state, u, action.card);
    }
    else if (action.type === "discard") {
      if (!canDiscardCurse(u, action.card)) throw new Error("버릴 수 없음: " + action.card);
      u.ap -= cardDef(action.card).discardAP; discardFromHand(u, action.card);
      emit(state, { t: "discard", u: u.id, card: action.card });
    }
    else if (action.type === "classAction") {
      var ca = D.classActions && D.classActions[u.role];
      if (!canClassAction(u)) throw new Error("직업 액션 불가: " + u.id);
      u.ap -= ca.ap; u.fatigue = Math.min(u.maxFatigue, u.fatigue + ca.fatigue);
      u.turn.usedClassAction = true;
      emit(state, { t: "classAction", u: u.id, name: ca.name, desc: ca.desc });
      if (ca.self) {
        if (ca.self.accBuff) u.buffAcc = (u.buffAcc || 0) + ca.self.accBuff;
        if (ca.self.fatRecover) u.fatigue = Math.max(0, u.fatigue - ca.self.fatRecover);
        applyBuff(state, u, ca.self);
      }
      if (ca.allies) friendsOf(state, u).forEach(function (f) {
        if (f.status === "normal" && hexDist(f, u) <= ca.allies.range) applyBuff(state, f, ca.allies);
      });
      if (ca.healMostWounded) {
        var hm = ca.healMostWounded;
        var list = friendsOf(state, u).concat([u]).filter(function (f) { return hexDist(f, u) <= hm.range && f.hp < f.maxHp; });
        if (list.length) {
          list.sort(function (x, y) { return (x.hp / x.maxHp) - (y.hp / y.maxHp); });
          var wnd = list[0], hl = Math.min(hm.amount, wnd.maxHp - wnd.hp);
          wnd.hp += hl; emit(state, { t: "heal", u: wnd.id, by: u.id, heal: hl });
        }
      }
    }
    else if (action.type === "command") {
      var ck = action.skill, cmd = D.commandSkills && D.commandSkills[ck];
      if (!canCommandSkill(state, u, ck, action.targetId)) throw new Error("지휘 스킬 불가: " + u.id + " " + ck);
      u.ap -= cmd.ap; u.cmdUses[ck]--;
      if (cmd.target === "ally") {
        var allyT = unitById(state, action.targetId);
        if (cmd.apGrant) allyT.carryAP = Math.min(6, (allyT.carryAP || 0) + cmd.apGrant);
        if (cmd.fatRecover) allyT.fatigue = Math.max(0, allyT.fatigue - cmd.fatRecover);
        emit(state, { t: "command", u: u.id, target: allyT.id, skill: ck, name: cmd.name, desc: cmd.desc });
      } else if (cmd.target === "aura") {
        var affected = friendsOf(state, u).concat([u]).filter(function (f) { return hexDist(f, u) <= cmd.range; });
        affected.forEach(function (f) {
          if (cmd.accBuff) f.buffAcc = (f.buffAcc || 0) + cmd.accBuff;
          if (cmd.nextDmg) f.nextDmg = Math.max(f.nextDmg || 1, cmd.nextDmg);
        });
        emit(state, { t: "command", u: u.id, skill: ck, name: cmd.name, count: affected.length, desc: cmd.desc });
      }
    }
    else if (action.type === "defend") {
      if (u.ap >= 3 && u.status === "normal") { u.defending = true; emit(state, { t: "defend", u: u.id }); }
      endTurn(state, u);
    }
    else if (action.type === "end") endTurn(state, u);
    else throw new Error("알 수 없는 행동: " + action.type);
    if (!state.over && state.activeId === u.id && !onField(u)) advance(state);
    return state.log.slice(from);
  }

  // ---------- AI: 가까운 약한 대상을 노리고, 사기가 낮으면 후퇴 ----------
  var A = D.ai;
  function avg(r) { return (r[0] + r[1]) / 2; }
  function targetScore(state, u, t, from, cardKey) {
    var card = cardKey ? cardDef(cardKey) : null;
    var targets = (card && card.aoe && (!from || (from.col === u.col && from.row === u.row))) ? aoeTargets(state, u, t, cardKey) : [t];
    if (targets.indexOf(t) < 0) targets.unshift(t);
    var total = 0;
    targets.forEach(function (tg) {
      var info = attackInfo(state, u, tg, from, cardKey), p = info.chance / 100;
      var exp = p * info.expHp + (info.crit / 100) * info.expHp * (R.critMultiplier - 1) + p * info.expArmor * A.armorDmgWeight;
      if (card && card.aiBonus) exp += p * card.aiBonus;
      var s = exp + (1 - tg.hp / tg.maxHp) * A.weakBonus;
      if (tg.hp <= info.expHp) s += A.killBonus * p;
      if (tg.leader) s += A.leaderBonus;
      if (tg.status === "fleeing") s -= A.fleeingTargetPenalty;
      total += s;
    });
    return total;
  }
  function bestTargetFrom(state, u, from, apLeft) {
    var best = null;
    foesOf(state, u).forEach(function (t) {
      if (!canAttack(state, u, t, from, apLeft)) return;
      var s = targetScore(state, u, t, from);
      if (!best || s > best.score) best = { t: t, score: s };
    });
    return best;
  }
  function minFoeDist(state, u, pos) {
    var m = 99;
    foesOf(state, u).forEach(function (f) { if (f.status !== "fleeing") m = Math.min(m, hexDist(f, pos)); });
    return m;
  }
  function nodesSorted(reach) {
    return Object.keys(reach).sort().map(function (k) { return reach[k]; });
  }

  function aiPlan(state, u) {
    var end = { type: "end", unitId: u.id };
    if (u.turn.actions >= R.maxActionsPerTurn) return end;
    var w = D.weapons[u.weapon], foes = foesOf(state, u);
    if (!foes.length) return end;

    // 도주: 적에게서 멀어지며 자기 진영 가장자리로
    if (u.status === "fleeing") {
      var edge = u.side === "ally" ? 0 : state.map.cols - 1;
      var fleeScore = function (p) { return Math.min(minFoeDist(state, u, p), 6) * 3 - Math.abs(p.col - edge) * 2; };
      var cur = fleeScore(u), best = null;
      nodesSorted(reachable(state, u)).forEach(function (n) { var s = fleeScore(n); if (s > cur + 0.01 && (!best || s > best.s)) best = { n: n, s: s }; });
      return best ? { type: "move", unitId: u.id, col: best.n.col, row: best.n.row } : end;
    }

    // 광란: 가장 가까운 적에게 돌진
    if (u.status === "frenzy") {
      var near = foes.slice().sort(function (a, b) { return hexDist(u, a) - hexDist(u, b) || (a.hp - b.hp); })[0];
      if (canAttack(state, u, near)) return { type: "attack", unitId: u.id, targetId: near.id };
      var bestN = null, curD = hexDist(u, near);
      if (!u.turn.moved) nodesSorted(reachable(state, u)).forEach(function (n) { var d = hexDist(n, near); if (d < curD && (!bestN || d < bestN.d || (d === bestN.d && n.cost < bestN.n.cost))) bestN = { n: n, d: d }; });
      return bestN ? { type: "move", unitId: u.id, col: bestN.n.col, row: bestN.n.row } : end;
    }

    // 사기 낮음: 한 번 후퇴(숲·아군 곁 선호)
    var low = u.morale < A.retreatMorale && minFoeDist(state, u, u) <= A.threatRange;
    if (low && !u.turn.retreated && !u.turn.moved) {
      var friends = friendsOf(state, u);
      var rs = function (p) {
        var near2 = friends.filter(function (f) { return hexDist(f, p) <= 2; }).length;
        return Math.min(minFoeDist(state, u, p), 5) * 2 + (terrainAt(state, p.col, p.row) === "forest" ? 1.5 : 0) + near2 * 0.5;
      };
      var curR = rs(u), bestR = null;
      nodesSorted(reachable(state, u)).forEach(function (n) { var s = rs(n) - n.cost * 0.05; if (s > curR + 0.5 && (!bestR || s > bestR.s)) bestR = { n: n, s: s }; });
      u.turn.retreated = true;
      if (bestR) return { type: "move", unitId: u.id, col: bestR.n.col, row: bestR.n.row };
    }

    // 카드: 저주 버리기, 사기 보강, 피 냄새
    var hand = u.deck.hand;
    for (var hi = 0; hi < hand.length; hi++) {
      var hk = hand[hi], hc = cardDef(hk);
      if (canDiscardCurse(u, hk) && u.ap - hc.discardAP >= w.ap) return { type: "discard", unitId: u.id, card: hk };
      if (hc.kind === "buff" && ((hc.self && hc.self.heal) || (hc.allies && hc.allies.heal)) && canPlayBuff(u, hk)) {
        var needH = (u.hp < u.maxHp * 0.75) || (hc.allies && friendsOf(state, u).some(function (f) { return hexDist(f, u) <= hc.allies.range && f.hp < f.maxHp * 0.75; }));
        if (needH) return { type: "card", unitId: u.id, card: hk };
      }
      if (hc.kind === "buff" && hc.self && hc.self.morale && canPlayBuff(u, hk) && (u.morale < A.holdFastMorale || friendsOf(state, u).some(function (f) { return f.status === "normal" && hexDist(f, u) <= 2 && f.morale < 35; })))
        return { type: "card", unitId: u.id, card: hk };
      if (hc.self && hc.self.nextDmg && canPlayBuff(u, hk) && u.nextDmg === 1 && bestTargetFrom(state, u, u, u.ap - hc.ap))
        return { type: "card", unitId: u.id, card: hk };
    }

    // 지금 자리에서 공격 vs 움직여서 공격 (기본 공격과 손에 든 공격 카드 비교)
    var now = bestTargetFrom(state, u, u, u.ap);
    if (now) now.score -= w.ap * A.cardApWeight;
    hand.forEach(function (k) {
      var kc = cardDef(k);
      if (kc.kind !== "attack") return;
      foesOf(state, u).forEach(function (t) {
        if (!canAttack(state, u, t, null, null, k)) return;
        var sc = targetScore(state, u, t, u, k) - kc.ap * A.cardApWeight;
        if (!now || sc > now.score) now = { t: t, score: sc, card: k };
      });
    });
    if (now) now.score += w.ap * A.cardApWeight; // 이동 후 공격 점수와 같은 기준으로 되돌림
    var safety = function (p) { return w.type === "ranged" ? (minFoeDist(state, u, p) >= 2 ? A.archerSafety : -A.archerSafety) : 0; };
    var nowScore = now ? now.score + safety(u) : -Infinity;
    var moveBest = null;
    if (!u.turn.moved && !low) {
      nodesSorted(reachable(state, u)).forEach(function (n) {
        var left = u.ap - n.cost;
        if (left < w.ap || u.fatigue + n.fat + w.fatigue > u.maxFatigue) return;
        var bt = bestTargetFrom(state, u, n, left);
        if (!bt) return;
        var s = bt.score + (A.terrainBonus[terrainAt(state, n.col, n.row)] || 0) - n.cost * A.moveCostWeight + safety(n);
        if (!moveBest || s > moveBest.s) moveBest = { n: n, s: s };
      });
    }
    var attackNow = now ? (now.card ? { type: "card", unitId: u.id, card: now.card, targetId: now.t.id } : { type: "attack", unitId: u.id, targetId: now.t.id }) : null;
    if (now && (!moveBest || nowScore >= moveBest.s - 1)) return attackNow;
    if (moveBest) return { type: "move", unitId: u.id, col: moveBest.n.col, row: moveBest.n.row };
    if (now) return attackNow;

    // 닿는 대상이 없으면: 가깝고 약한 대상 쪽으로 접근
    if (!u.turn.moved && !low) {
      var goal = foes.filter(function (f) { return f.status !== "fleeing"; });
      if (!goal.length) goal = foes;
      goal.sort(function (a, b) { return (hexDist(u, a) + 3 * a.hp / a.maxHp) - (hexDist(u, b) + 3 * b.hp / b.maxHp) || (a.id < b.id ? -1 : 1); });
      var tgt = goal[0], curDist = hexDist(u, tgt), bestA = null;
      nodesSorted(reachable(state, u)).forEach(function (n) {
        var d = hexDist(n, tgt);
        if (w.type === "ranged" && d < 2) return;
        var s = -d * 10 + (A.terrainBonus[terrainAt(state, n.col, n.row)] || 0) - n.cost * A.moveCostWeight;
        if (d < curDist && (!bestA || s > bestA.s)) bestA = { n: n, s: s };
      });
      if (bestA) return { type: "move", unitId: u.id, col: bestA.n.col, row: bestA.n.row };
    }
    if (u.status === "normal" && minFoeDist(state, u, u) <= 3) {
      for (var bi = 0; bi < hand.length; bi++) {
        var bc = cardDef(hand[bi]);
        if (bc.kind === "buff" && bc.self && bc.self.evasion && canPlayBuff(u, hand[bi])) return { type: "card", unitId: u.id, card: hand[bi] };
      }
      if (u.ap >= 3) return { type: "defend", unitId: u.id };
    }
    return end;
  }

  // ---------- 자동 대전 (테스트·자동 전투용) ----------
  function runAutoBattle(seed, opts) {
    opts = opts || {};
    var state = createBattle({ seed: seed, control: { ally: "ai", enemy: "ai" } });
    var steps = 0, limit = opts.maxSteps || 20000;
    while (!state.over) {
      if (++steps > limit) throw new Error("멈춤 감지: seed " + seed + " 에서 " + limit + "번 행동 후에도 끝나지 않음");
      var u = active(state);
      if (!u) throw new Error("활성 유닛 없음: seed " + seed);
      applyAction(state, aiPlan(state, u));
      if (opts.onStep) opts.onStep(state);
    }
    return state;
  }

  // ---------- 원정·야영지·레벨업 (C단계 + 북부 변경 3연전) ----------
  var P = D.progression, EX = D.expedition;
  function rollTalents(state) {
    var keys = shuffle(state, P.statKeys.slice()), out = {};
    P.statKeys.forEach(function (k) { out[k] = 0; });
    for (var i = 0; i < P.talentSlots; i++) out[keys[i]] = rInt(state, 1, 3);
    return out;
  }
  function makeMerc(camp, base, name, traits) {
    var s = rollStats(camp, base.stats);
    var gear = rollGear(camp, base), weight = gearWeight(gear);
    var headMax = gear.head ? D.items[gear.head].armor : 0, bodyMax = gear.body ? D.items[gear.body].armor : 0;
    var bios = D.charBios || [];
    var bio = bios.length ? bios[Math.floor(rand(camp) * bios.length)] : null;
    return {
      id: "m" + (++camp.nextMercId), name: name, role: base.role, tier: base.tier || "troop", weapon: base.weapon,
      race: D.races[Math.floor(rand(camp) * D.races.length)],
      personality: D.personalities[Math.floor(rand(camp) * D.personalities.length)],
      ethos: D.ethosList[Math.floor(rand(camp) * D.ethosList.length)],
      bio: bio,
      traits: traits.slice(), perks: [], perkNodes: ["n0"], nodeBonuses: { defBonus: 0, accBonus: 0, critBonus: 0, dmgPct: 0 },
      perkPoints: P.perksPerLevel || 3, talents: rollTalents(camp),
      level: 1, xp: 0, kills: 0, dmgDealt: 0, battles: 0, pendingLevelUp: null,
      gear: gear, weight: weight,
      armor: { head: headMax, body: bodyMax }, maxArmor: { head: headMax, body: bodyMax },
      hp: s.hp, maxHp: s.hp, morale: s.morale, startMorale: s.morale,
      maxFatigue: s.maxFatigue - weight, accuracy: s.accuracy,
      evasion: s.evasion, initiative: s.initiative - weight,
      deckList: buildBaseDeck(base.weapon, traits, gear)
    };
  }
  function xpNeeded(lv) {
    if (P.xpTable && P.xpTable[lv]) return P.xpTable[lv];
    return P.xpPerLevel || 120;
  }
  function canLearnPerk(m, perkKey) {
    var pk = P.perks[perkKey];
    if (!m || !pk) return false;
    if (pk.origin === "공용" || pk.cls === "공용") return true;
    if (pk.origin === "직업" || pk.cls) return pk.cls === m.role;
    if (pk.origin === "종족") return pk.req === m.race;
    if (pk.origin === "성격") return pk.req === m.personality;
    if (pk.origin === "성향") return pk.req === m.ethos;
    return false;
  }
  function generateCampRecruits(camp) {
    var out = [], traitKeys = Object.keys(D.traits).filter(function (k) { return !D.traits[k].enemyOnly; });
    for (var i = 0; i < 3; i++) {
      var isComp = i === 0;
      var base = Object.assign({}, D.allyRoster[Math.floor(rand(camp) * D.allyRoster.length)]);
      base.tier = isComp ? "companion" : "troop";
      var name = D.allyEpithets[Math.floor(rand(camp) * D.allyEpithets.length)] + " " + D.allyNames[Math.floor(rand(camp) * D.allyNames.length)];
      var tr = base.baseTrait ? [base.baseTrait] : [];
      if (isComp || rand(camp) < D.allyTraitChance) {
        var extra = traitKeys.filter(function (k) { return tr.indexOf(k) < 0; });
        if (extra.length) tr.push(extra[Math.floor(rand(camp) * extra.length)]);
      }
      var m = makeMerc(camp, base, name, tr);
      out.push({ merc: m, cost: isComp ? EX.campCosts.recruitCompanion : EX.campCosts.recruit, isCompanion: isComp });
    }
    return out;
  }
  function generateCardDrafts(camp) {
    var pool = Object.keys(D.cards).filter(function (k) { return D.cards[k].draft; });
    shuffle(camp, pool);
    return pool.slice(0, 3);
  }
  function createCampaign(opts) {
    opts = opts || {};
    var seed = (opts.seed == null ? Math.floor(Math.random() * 1e9) : opts.seed) >>> 0;
    var camp = {
      seed: seed, rng: seed, crowns: EX.startCrowns, stageIndex: 0, nextMercId: 0,
      corruption: 0, nextDmgBonus: 0, seenEvents: [], seenWhispers: [],
      currentEvent: null, eventResult: null, currentWhisper: null, whisperResult: null,
      inventory: ["scaleArmor", "wardenHood", "wolfFang", "dawnBrooch"], shop: [],
      cardDrafts: [], recruits: [],
      roster: [], fallen: [], status: "battle", lastSummary: null
    };
    var names = shuffle(camp, D.allyNames.slice()), epis = shuffle(camp, D.allyEpithets.slice());
    var traitKeys = Object.keys(D.traits).filter(function (k) { return !D.traits[k].enemyOnly; });
    for (var i = 0; i < D.allyRoster.length; i++) {
      var tr = D.allyRoster[i].baseTrait ? [D.allyRoster[i].baseTrait] : [];
      if (rand(camp) < D.allyTraitChance) {
        var extra = traitKeys.filter(function (k) { return tr.indexOf(k) < 0; });
        if (extra.length) tr.push(extra[Math.floor(rand(camp) * extra.length)]);
      }
      camp.roster.push(makeMerc(camp, D.allyRoster[i], epis[i % epis.length] + " " + names[i], tr));
    }
    return camp;
  }
  function startStageBattle(camp, opts) {
    opts = opts || {};
    var stage = EX.stages[camp.stageIndex];
    if (!stage) throw new Error("진행할 원정 단계가 없음: " + camp.stageIndex);
    var node = camp.activeWorldNode || {};
    var isDungeon = !!(opts.isDungeon || node.isDungeon);
    var biome = opts.biome || node.biome || (isDungeon ? "dungeon" : "plains");
    var battleSeed = ((camp.seed * 31 + camp.stageIndex * 997 + 17 + (node.seedOffset || 0)) >>> 0);
    camp.status = "battle";
    var starters = camp.roster.filter(function (m) { return m.starter !== false; }).slice(0, 6);
    var battleRoster = starters.length ? starters : camp.roster.slice(0, 6);
    var st = createBattle({
      seed: battleSeed, control: opts.control, allyMercs: battleRoster,
      enemyGroup: stage.enemyGroup, leaderBonusHp: stage.leaderBonusHp || 0,
      stageName: node.siteName ? ("[던전] " + node.siteName) : (node.name ? (node.name + " 전장") : stage.name),
      biome: biome,
      isDungeon: isDungeon,
      siteId: node.siteId || null,
      siteName: node.siteName || null,
      siteDanger: node.siteDanger || 1,
      bossName: node.bossName || null,
    });
    // Wire FM 24-Attributes (1-20) & Team Mentality into live tactical combat stats!
    var capMerc = camp.roster.find(function (m) { return m.id === camp.captainId; }) || battleRoster[0];
    var capLead = capMerc && capMerc.fmAttrs ? ((capMerc.fmAttrs.leadership || 10) - 10) : 0;
    var ment = camp.tactics && camp.tactics.mentality ? camp.tactics.mentality : "balanced";
    st.units.forEach(function (u) {
      if (u.side !== "ally") return;
      var m = camp.roster.find(function (x) { return x.id === u.mercId; });
      if (!m || !m.fmAttrs) return;
      var a = m.fmAttrs;
      var atkAttr = m.role === "bow" ? (a.ranged || 10) : (m.role === "mage" || m.role === "cleric") ? (a.arcana || 10) : (a.melee || 10);
      var atkBonus = Math.round((atkAttr - 10) * 1.4 + ((a.concentration || 10) - 10) * 0.6);
      var defBonus = Math.round(((a.shield || 10) - 10) * 1.0 + ((a.agility || 10) - 10) * 0.9 + ((a.armor || 10) - 10) * 0.5);
      var hpBonus = Math.round(((a.toughness || 10) - 10) * 2);
      var resBonus = Math.round(((a.bravery || 10) - 10) * 1.6 + ((a.composure || 10) - 10) * 0.8 + capLead * 0.7);
      var initBonus = Math.round(((a.reflexes || 10) - 10) * 1.2 + ((a.pace || 10) - 10) * 0.5);
      if (ment === "defensive") { defBonus += 5; atkBonus -= 2; }
      else if (ment === "attacking") { atkBonus += 5; defBonus -= 2; }
      else if (ment === "allout") { atkBonus += 9; defBonus -= 5; }
      u.meleeAtk = Math.max(20, (u.meleeAtk || 60) + atkBonus);
      u.rangedAtk = Math.max(20, (u.rangedAtk || 60) + atkBonus);
      u.meleeDef = Math.max(0, (u.meleeDef || 10) + defBonus);
      u.rangedDef = Math.max(0, (u.rangedDef || 10) + defBonus);
      u.maxHp = Math.max(20, u.maxHp + hpBonus);
      u.hp = Math.min(u.maxHp, Math.max(1, u.hp + Math.max(0, hpBonus)));
      u.resolve = Math.max(25, (u.resolve || 50) + resBonus);
      u.init = Math.max(10, (u.init || 50) + initBonus);
    });
    if (camp.nextDmgBonus > 0) {
      st.units.forEach(function (u) { if (u.side === "ally") u.nextDmg = Math.max(u.nextDmg, 1 + camp.nextDmgBonus); });
      camp.nextDmgBonus = 0;
    }
    return st;
  }
  function rollLevelUp(camp, m) {
    var rolls = {};
    P.statKeys.forEach(function (k) {
      var stars = m.talents[k] || 0;
      rolls[k] = rRange(camp, P.statRolls[k][stars]);
    });
    var classPerks = Object.keys(P.perks).filter(function (pk) { return m.perks.indexOf(pk) < 0 && P.perks[pk].cls === m.role; });
    var commonPerks = Object.keys(P.perks).filter(function (pk) { return m.perks.indexOf(pk) < 0 && P.perks[pk].cls === "공용"; });
    shuffle(camp, classPerks); shuffle(camp, commonPerks);
    var opts = classPerks.slice(0, 2).concat(commonPerks.slice(0, 2)).slice(0, P.perkChoices);
    if (opts.length < P.perkChoices) {
      var rest = classPerks.slice(2).concat(commonPerks.slice(2));
      while (opts.length < P.perkChoices && rest.length) opts.push(rest.shift());
    }
    m.pendingLevelUp = { rolls: rolls, perkOptions: opts };
    return m.pendingLevelUp;
  }
  function finishStageBattle(camp, battleState) {
    if (!battleState.over) throw new Error("전투가 끝나지 않음");
    var stage = EX.stages[camp.stageIndex];
    var survived = [], diedNow = [], fledNow = [], levelUps = 0;
    camp.roster.forEach(function (m) {
      var u = battleState.units.find(function (x) { return x.mercId === m.id; });
      if (!u) return;
      m.kills += u.kills; m.dmgDealt = (m.dmgDealt || 0) + (u.dmgDealt || 0); m.battles++;
      if (!u.alive) {
        m.hp = 0; diedNow.push(m); camp.fallen.push({ name: m.name, role: m.role, level: m.level, kills: m.kills, stage: stage.name });
        return;
      }
      m.hp = Math.max(1, u.hp);
      m.armor.head = u.armor.head; m.armor.body = u.armor.body;
      m.deckList = u.deck.draw.concat(u.deck.hand, u.deck.discard);
      if (u.escaped) { m.morale = Math.max(35, m.startMorale - 15); fledNow.push(m.name); }
      else m.morale = m.startMorale;
      survived.push(m);
    });
    camp.roster = survived;
    var crownsGain = 0;
    if (battleState.winner === "ally" && camp.roster.length > 0) {
      crownsGain = stage.crowns; camp.crowns += crownsGain;
      camp.roster.forEach(function (m) {
        var u = battleState.units.find(function (x) { return x.mercId === m.id; });
        m.xp += stage.xp + (u ? u.kills * P.killXp : 0);
        m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * EX.campHealRatio));
        if (m.xp >= xpNeeded(m.level) && m.level < P.maxLevel && !m.pendingLevelUp) { rollLevelUp(camp, m); levelUps++; }
      });
      camp.stageIndex++;
      camp.status = camp.stageIndex >= EX.stages.length ? "victory" : "camp";
      if (camp.status === "camp") {
        // 야영지 모닥불 사건 & 심장의 속삭임 1건씩 시드로 추첨
        var evPool = (D.campEvents || []).filter(function (e) { return camp.seenEvents.indexOf(e.id) < 0; });
        if (!evPool.length) evPool = D.campEvents || [];
        camp.currentEvent = evPool.length ? evPool[Math.floor(rand(camp) * evPool.length)] : null;
        if (camp.currentEvent) camp.seenEvents.push(camp.currentEvent.id);
        camp.eventResult = null;
        var whPool = (D.whispers || []).filter(function (w) { return camp.seenWhispers.indexOf(w.id) < 0; });
        if (!whPool.length) whPool = D.whispers || [];
        camp.currentWhisper = whPool.length ? whPool[Math.floor(rand(camp) * whPool.length)] : null;
        if (camp.currentWhisper) camp.seenWhispers.push(camp.currentWhisper.id);
        camp.whisperResult = null;
        // 야영지 대장간 상점 4종 + 슬더스식 심화 카드 보상 3지선다 + 선술집 영입 후보 3명
        var shopPool = Object.keys(D.items).filter(function (k) { return D.items[k].shop; });
        shuffle(camp, shopPool);
        camp.shop = shopPool.slice(0, 4);
        camp.cardDrafts = generateCardDrafts(camp);
        camp.recruits = generateCampRecruits(camp);
      }
    } else {
      camp.status = "defeat";
    }
    camp.lastSummary = { stage: stage.name, winner: battleState.winner, crownsGain: crownsGain, died: diedNow.map(function (x) { return x.name; }), fled: fledNow, levelUps: levelUps };
    return camp.lastSummary;
  }
  function applyLevelUp(camp, mercId, choice) {
    var m = camp.roster.find(function (x) { return x.id === mercId; });
    if (!m || !m.pendingLevelUp) throw new Error("레벨업 대기 중인 용병이 아님: " + mercId);
    var pend = m.pendingLevelUp;
    var stats = choice.stats || [];
    if (stats.length !== P.statChoices) throw new Error("능력치는 " + P.statChoices + "개 골라야 함");
    var seen = {};
    stats.forEach(function (k) {
      if (seen[k] || pend.rolls[k] == null) throw new Error("잘못된 능력치 선택: " + k);
      seen[k] = true;
      var inc = pend.rolls[k];
      m[k] += inc;
      if (k === "maxHp") m.hp = Math.min(m.maxHp, m.hp + inc);
      if (k === "morale") m.startMorale = Math.min(100, m.startMorale + inc);
    });
    m.perkPoints = (m.perkPoints || 0) + (P.perksPerLevel || 3);
    if (pend.perkOptions.length && choice.perk) {
      if (pend.perkOptions.indexOf(choice.perk) < 0) throw new Error("잘못된 퍽 선택: " + choice.perk);
      if (canLearnPerk(m, choice.perk) && m.perks.indexOf(choice.perk) < 0) {
        var pk0 = P.perks[choice.perk];
        if (m.perks.length >= ((pk0.tier || 1) - 1) * 3) unlockPerk(camp, mercId, choice.perk);
      }
    }
    if (choice.cardAction) {
      var ca = choice.cardAction, idx = ca.index;
      if (idx < 0 || idx >= m.deckList.length) throw new Error("잘못된 카드 인덱스: " + idx);
      if (ca.type === "upgrade") {
        var ck = m.deckList[idx], cd = cardDef(ck);
        if (!cd || cd.kind === "curse" || cd.upgraded) throw new Error("강화할 수 없는 카드: " + ck);
        m.deckList[idx] = ck + "+";
      } else if (ca.type === "remove") {
        if (m.deckList.length <= 4) throw new Error("덱은 최소 4장 이상 유지해야 함");
        m.deckList.splice(idx, 1);
      }
    }
    var reqXp = xpNeeded(m.level);
    m.level++; m.xp = Math.max(0, m.xp - reqXp); m.pendingLevelUp = null;
    if (m.xp >= xpNeeded(m.level) && m.level < P.maxLevel) rollLevelUp(camp, m);
    return m;
  }
  function campAction(camp, action) {
    if (camp.status !== "camp") throw new Error("야영지 상태가 아님");
    var cost = EX.campCosts[action.type];
    if (cost == null) throw new Error("알 수 없는 야영지 행동: " + action.type);
    if (camp.crowns < cost) throw new Error("크라운 부족");
    if (action.type === "repair") {
      camp.crowns -= cost;
      camp.roster.forEach(function (m) { m.armor.head = m.maxArmor.head; m.armor.body = m.maxArmor.body; });
    } else if (action.type === "heal") {
      camp.crowns -= cost;
      camp.roster.forEach(function (m) { m.hp = m.maxHp; });
    } else if (action.type === "cleanse") {
      var m = camp.roster.find(function (x) { return x.id === action.mercId; });
      if (!m) throw new Error("용병 없음");
      var ci = m.deckList.findIndex(function (k) { return cardDef(k).kind === "curse"; });
      if (ci < 0) throw new Error("제거할 저주 카드가 없음");
      camp.crowns -= cost; m.deckList.splice(ci, 1);
    } else if (action.type === "recruit") {
      if (camp.roster.length >= (EX.maxRoster || 10)) throw new Error("정원이 가득 찼음");
      camp.crowns -= cost;
      var base = Object.assign({}, D.allyRoster[Math.floor(rand(camp) * D.allyRoster.length)], { tier: "troop" });
      var name = D.allyEpithets[Math.floor(rand(camp) * D.allyEpithets.length)] + " " + D.allyNames[Math.floor(rand(camp) * D.allyNames.length)];
      var traitKeys = Object.keys(D.traits).filter(function (k) { return !D.traits[k].enemyOnly; });
      var tr = rand(camp) < D.allyTraitChance ? [traitKeys[Math.floor(rand(camp) * traitKeys.length)]] : [];
      camp.roster.push(makeMerc(camp, base, name, tr));
    }
    return camp;
  }
  function recruitCandidate(camp, idx) {
    if (camp.status !== "camp") throw new Error("야영지 상태가 아님");
    var cand = camp.recruits && camp.recruits[idx];
    if (!cand) throw new Error("영입 후보 없음");
    if (camp.roster.length >= (EX.maxRoster || 10)) throw new Error("용병단 최대 정원(" + (EX.maxRoster || 10) + "명) 도달");
    if (camp.crowns < cand.cost) throw new Error("크라운 부족");
    camp.crowns -= cand.cost;
    camp.roster.push(cand.merc);
    camp.recruits.splice(idx, 1);
    return cand.merc;
  }
  function draftCard(camp, mercId, cardKey) {
    if (camp.status !== "camp") throw new Error("야영지 상태가 아님");
    if (!camp.cardDrafts || camp.cardDrafts.indexOf(cardKey) < 0) throw new Error("보상 카드 목록에 없음: " + cardKey);
    var m = camp.roster.find(function (x) { return x.id === mercId; });
    if (!m) throw new Error("용병 없음: " + mercId);
    m.deckList.push(cardKey);
    camp.cardDrafts = [];
    return m;
  }
  function resolveCampEvent(camp, choiceIdx) {
    if (!camp.currentEvent || camp.eventResult) return camp;
    var ch = camp.currentEvent.choices[choiceIdx];
    if (!ch) return camp;
    var ef = ch.effects || {};
    if (ef.crowns) camp.crowns = Math.max(0, camp.crowns + ef.crowns);
    camp.roster.forEach(function (m) {
      if (ef.moraleAll) m.morale = Math.max(10, Math.min(100, m.morale + ef.moraleAll));
      if (ef.healAll) m.hp = Math.max(1, Math.min(m.maxHp, m.hp + ef.healAll));
    });
    if (ef.addCurse && camp.roster.length) {
      var target = camp.roster[Math.floor(rand(camp) * camp.roster.length)];
      target.deckList.push("hymnEcho");
    }
    camp.eventResult = { title: camp.currentEvent.title, label: ch.label, text: ch.resultText };
    return camp;
  }
  function resolveWhisper(camp, accept) {
    if (!camp.currentWhisper || camp.whisperResult) return camp;
    var w = camp.currentWhisper, branch = accept ? w.accept : w.reject;
    if (branch.corruption) camp.corruption += branch.corruption;
    if (branch.dmgBonus) camp.nextDmgBonus = Math.max(camp.nextDmgBonus, branch.dmgBonus);
    if (branch.morale) camp.roster.forEach(function (m) { m.morale = Math.max(10, Math.min(100, m.morale + branch.morale)); });
    if (accept && branch.corruption > 0 && camp.corruption >= 2 && camp.roster.length) {
      camp.roster[0].deckList.push("hymnEcho");
    }
    camp.whisperResult = { voice: w.voice, accepted: accept, label: branch.label, effect: branch.effect };
    return camp;
  }

  function buyItem(camp, shopIdx) {
    var key = camp.shop[shopIdx];
    if (!key || !D.items[key]) throw new Error("상점에 없는 아이템");
    var price = D.items[key].price || 50;
    if (camp.crowns < price) throw new Error("크라운 부족");
    camp.crowns -= price;
    camp.inventory.push(key);
    camp.shop.splice(shopIdx, 1);
    return camp;
  }
  function equipItem(camp, mercId, invIdx) {
    var m = camp.roster.find(function (x) { return x.id === mercId; });
    var key = camp.inventory[invIdx];
    if (!m || !key || !D.items[key]) throw new Error("장착 불가");
    var it = D.items[key], slot = it.slot;
    if (slot === "offhand" && !D.weapons[m.weapon].shield) throw new Error("양손 무기는 방패 장착 불가");
    var oldKey = m.gear[slot];
    var oldW = m.weight;
    m.gear[slot] = key;
    camp.inventory.splice(invIdx, 1);
    if (oldKey) camp.inventory.push(oldKey);
    var newW = gearWeight(m.gear);
    if (hasPerk(m, "brawny")) newW = Math.round(newW * 0.6);
    var dw = newW - oldW;
    m.weight = newW; m.maxFatigue -= dw; m.initiative -= dw;
    if (slot === "body" || slot === "head") { m.maxArmor[slot] = it.armor; m.armor[slot] = it.armor; }
    if (slot === "offhand") {
      // 이전 방패 카드 제거 후 새 방패 카드 추가
      if (oldKey && D.items[oldKey] && D.items[oldKey].cards) {
        Object.keys(D.items[oldKey].cards).forEach(function (ck) {
          for (var n = 0; n < D.items[oldKey].cards[ck]; n++) {
            var idx = m.deckList.indexOf(ck); if (idx >= 0) m.deckList.splice(idx, 1);
          }
        });
      }
      if (it.cards) Object.keys(it.cards).forEach(function (ck) { for (var n = 0; n < it.cards[ck]; n++) m.deckList.push(ck); });
    }
    return m;
  }

  function unlockPerk(camp, mercId, perkKey) {
    var m = camp.roster.find(function (x) { return x.id === mercId; });
    var pk = P.perks[perkKey];
    if (!m || !pk) throw new Error("잘못된 퍽: " + perkKey);
    if (!canLearnPerk(m, perkKey)) throw new Error("이 용병이 배울 수 없는 퍽: " + perkKey);
    if (m.perks.indexOf(perkKey) >= 0) throw new Error("이미 배운 퍽: " + perkKey);
    if ((m.perkPoints || 0) < 1) throw new Error("퍽 포인트 부족");
    var needPerks = ((pk.tier || 1) - 1) * 3;
    if (m.perks.length < needPerks) throw new Error("티어 " + pk.tier + " 해금 조건 미달 (퍽 " + needPerks + "개 필요)");
    m.perkPoints--;
    m.perks.push(perkKey);
    if (pk.stat) {
      Object.keys(pk.stat).forEach(function (sk) {
        var v = pk.stat[sk];
        if (sk === "maxHp") { m.maxHp += v; m.hp += v; }
        else if (sk === "morale") { m.startMorale = Math.min(100, m.startMorale + v); m.morale = Math.min(100, m.morale + v); }
        else if (m[sk] != null) m[sk] += v;
      });
    }
    if (perkKey === "brawny") {
      var save = Math.round(m.weight * 0.25);
      m.weight = Math.max(0, m.weight - save);
      m.maxFatigue += save; m.initiative += save;
    }
    if (pk.card) m.deckList.push(pk.card);
    return m;
  }
  function unequipItem(camp, mercId, slot) {
    var m = camp.roster.find(function (x) { return x.id === mercId; });
    if (!m || !m.gear || !m.gear[slot]) return m;
    var oldKey = m.gear[slot], it = D.items[oldKey];
    m.gear[slot] = null;
    camp.inventory.push(oldKey);
    var oldW = m.weight, newW = gearWeight(m.gear);
    if (hasPerk(m, "brawny")) newW = Math.round(newW * 0.75);
    var dw = newW - oldW;
    m.weight = newW; m.maxFatigue -= dw; m.initiative -= dw;
    if (slot === "body" || slot === "head") { m.maxArmor[slot] = 0; m.armor[slot] = 0; }
    if (slot === "offhand" && it && it.cards) {
      Object.keys(it.cards).forEach(function (ck) {
        for (var n = 0; n < it.cards[ck]; n++) { var idx = m.deckList.indexOf(ck); if (idx >= 0) m.deckList.splice(idx, 1); }
      });
    }
    return m;
  }

  // ---------- 100노드 캐릭터 고유 방사형 성좌 퍽 트리 (직업 6 × 종족 5 × 성격 8 × 성향 6 × 고유 시드) ----------
  var ROLE_SKILL_CARDS = {
    "선봉 기사":  ["cleaveSword", "holdFast", "tauntCard", "shieldWall"],
    "도끼전사":   ["sweepingAxe", "splitShield", "whirlwindCard", "bloodScent"],
    "창병":       ["pierceLine", "shove", "feintStrike", "holdFast"],
    "명사수":     ["arrowRain", "pierceArrowCard", "aimed", "hobble"],
    "여명 성직자": ["radiantNova", "dawnBless", "purifyBellCard", "rallyCryCard"],
    "유리탑 술사": ["emberFlare", "frostWave", "overchargeCard", "feintStrike"]
  };

  var ROLE_WEB = {
    "선봉 기사": {
      micro: [
        { tag: "무기", name: "성검 연마", weaponDmgAdd: 2, desc: "[기사 · 무기] 장검 기본 피해 +2." },
        { tag: "전투", name: "철벽 방진", effect: "shieldBrother", desc: "[기사 · 전투] 인접 아군 1명당 방어 +2, 명중 +4%." },
        { tag: "전투", name: "방패 반격술", effect: "counterRiposte", desc: "[기사 · 전투] 방어 태세 중 근접 피격 시 반격 피해 8." },
        { tag: "카드", name: "검술 교본", upgradeDeck: 1, desc: "[기사 · 카드] 미강화 검술 카드 1장 즉시 + 강화." },
        { tag: "전투", name: "선봉 지휘력", extraCmdUse: 1, stat: { morale: 6 }, desc: "[기사 · 지휘] 전투당 지휘 스킬 횟수 +1회, 사기 +6." },
        { tag: "생존", name: "중갑 숙련", defBonus: 2, stat: { maxHp: 6 }, desc: "[기사 · 방어] 방어력 +2, 최대 체력 +6." }
      ],
      keystones: [
        { tag: "키스톤·방어", name: "움직이는 요새", effect: "ironFortress", defBonus: 4, desc: "[기사 키스톤] 전투 시작 시 투구·갑옷 최대치 +12, 방어 +4." },
        { tag: "키스톤·지휘", name: "선봉장의 깃발", effect: "shieldBrother", extraCmdUse: 1, upgradeDeck: 1, desc: "[기사 키스톤] 밀집 진형 + 지휘 횟수 +1회 + 카드 1장 강화." }
      ]
    },
    "도끼전사": {
      micro: [
        { tag: "무기", name: "도끼날 벼리기", weaponDmgAdd: 3, desc: "[도끼 · 무기] 전투도끼 기본 피해 +3." },
        { tag: "무기", name: "방패 쪼개기", effect: "armorCracker", desc: "[도끼 · 무기] 갑옷 손상 ×1.35, 갑옷 파괴 시 대상 사기 -15." },
        { tag: "전투", name: "피의 갈망", effect: "bloodExecution", desc: "[도끼 · 전투] 체력 50% 이하 적 피해 +25%, 처치 시 HP +10." },
        { tag: "지형", name: "평원 광폭 돌진", effect: "plainCharge", desc: "[도끼 · 지형] 평지 이동 후 공격 피해 +20%, 갑옷 손상 ×1.25." },
        { tag: "카드", name: "광전사 교본", upgradeDeck: 1, desc: "[도끼 · 카드] 미강화 공격 카드 1장 즉시 + 강화." },
        { tag: "무기", name: "잔혹한 치명각", critMultAdd: 0.2, critBonus: 4, desc: "[도끼 · 무기] 치명타 배율 +0.2배, 치명 +4%." }
      ],
      keystones: [
        { tag: "키스톤·흡혈", name: "피에 젖은 대도끼", effect: "vampEdge", weaponDmgAdd: 4, desc: "[도끼 키스톤] 가한 체력 피해 25% 흡혈 + 무기 기본 피해 +4!" },
        { tag: "키스톤·처형", name: "학살자의 심장", effect: "critSurge", critMultAdd: 0.3, desc: "[도끼 키스톤] 치명타 발동 시 AP +2 즉시 회복 + 치명 배율 +0.3배!" }
      ]
    },
    "창병": {
      micro: [
        { tag: "무기", name: "창끝 관통 연마", pierceAdd: 0.1, desc: "[창병 · 무기] 장창 갑옷 관통 +10%p." },
        { tag: "전투", name: "장창 밀집 방진", effect: "shieldBrother", desc: "[창병 · 전투] 인접 아군 1명당 방어 +2, 명중 +4%." },
        { tag: "전투", name: "선제 견제술", effect: "firstStrike", desc: "[창병 · 전투] 매 턴 첫 찌르기 피해 +25%, 치명 +12%." },
        { tag: "전투", name: "창벽 반격", effect: "counterRiposte", desc: "[창병 · 전투] 방어 태세 중 근접 피격 시 반격 피해 8." },
        { tag: "카드", name: "창술 연마", upgradeDeck: 1, desc: "[창병 · 카드] 미강화 창술 카드 1장 즉시 + 강화." },
        { tag: "지형", name: "언덕 창벽", effect: "hillDomination", desc: "[창병 · 지형] 언덕에서 명중 +15%, 근접 방어 +3." }
      ],
      keystones: [
        { tag: "키스톤·무기", name: "천공의 장창", pierceAdd: 0.18, critMultAdd: 0.3, weaponDmgAdd: 3, desc: "[창병 키스톤] 관통 +18%p, 치명 배율 +0.3배, 무기 피해 +3!" },
        { tag: "키스톤·방진", name: "불패의 파랑크스", effect: "ironFortress", defBonus: 3, extraDraw: 1, desc: "[창병 키스톤] 전투 시작 갑옷 +12, 방어 +3, 매 턴 드로우 +1장!" }
      ]
    },
    "명사수": {
      micro: [
        { tag: "지형", name: "숲의 저격수", effect: "forestAmbush", desc: "[명사수 · 지형] 숲에서 사격 시 피해 +15%, 치명 +18%." },
        { tag: "지형", name: "고지대 사거리", effect: "hillDomination", desc: "[명사수 · 지형] 언덕에서 명중 +15%, 활 사거리 +1칸!" },
        { tag: "무기", name: "강철 화살촉", weaponDmgAdd: 2, pierceAdd: 0.08, desc: "[명사수 · 무기] 화살 기본 피해 +2, 관통 +8%p." },
        { tag: "전투", name: "초탄 급소 사격", effect: "firstStrike", desc: "[명사수 · 전투] 매 턴 첫 사격 피해 +25%, 치명 +12%." },
        { tag: "지형", name: "수풀 은신 기동", effect: "terrainStride", desc: "[명사수 · 지형] 숲·언덕 이동 피로 0, 숲 회피 +8." },
        { tag: "카드", name: "사격 교본", upgradeDeck: 1, desc: "[명사수 · 카드] 미강화 사격 카드 1장 즉시 + 강화." }
      ],
      keystones: [
        { tag: "키스톤·지형", name: "천리안 매의 눈", effect: "hillDomination", critMultAdd: 0.35, weaponDmgAdd: 3, desc: "[명사수 키스톤] 언덕 사거리 +1 & 명중 +15%, 치명 배율 +0.35배, 피해 +3!" },
        { tag: "키스톤·연사", name: "그림자 연쇄 사수", effect: "critSurge", extraDraw: 1, critBonus: 8, desc: "[명사수 키스톤] 치명타 시 AP +2 회복 + 매 턴 드로우 +1장 + 치명 +8%!" }
      ]
    },
    "여명 성직자": {
      micro: [
        { tag: "카드", name: "성서 필사", upgradeDeck: 1, desc: "[성직자 · 카드] 미강화 성광 카드 1장 즉시 + 강화." },
        { tag: "전투", name: "성광 방진", effect: "shieldBrother", desc: "[성직자 · 전투] 인접 아군 1명당 방어 +2, 명중 +4%." },
        { tag: "무기", name: "심판의 철퇴", effect: "armorCracker", weaponDmgAdd: 2, desc: "[성직자 · 무기] 철퇴 피해 +2, 갑옷 손상 ×1.35 + 파괴 시 사기 -15." },
        { tag: "전투", name: "성좌의 지휘", extraCmdUse: 1, stat: { morale: 8 }, desc: "[성직자 · 지휘] 지휘 스킬 횟수 +1회, 시작 사기 +8." },
        { tag: "전투", name: "성광 반사막", effect: "counterRiposte", desc: "[성직자 · 방어] 방어 태세 중 근접 피격 시 성광 반격 8." },
        { tag: "생존", name: "축복의 외투", defBonus: 2, stat: { maxHp: 6 }, desc: "[성직자 · 방어] 방어 +2, 최대 체력 +6." }
      ],
      keystones: [
        { tag: "키스톤·성광", name: "여명의 대사제", upgradeDeck: 2, extraDraw: 1, stat: { morale: 12 }, desc: "[성직자 키스톤] 덱 카드 2장 즉시 + 강화, 매 턴 드로우 +1장, 사기 +12!" },
        { tag: "키스톤·심판", name: "심판의 철퇴왕", effect: "ironFortress", weaponDmgAdd: 4, pierceAdd: 0.15, desc: "[성직자 키스톤] 갑옷 최대치 +12, 철퇴 피해 +4, 관통 +15%p!" }
      ]
    },
    "유리탑 술사": {
      micro: [
        { tag: "무기", name: "수정 증폭핵", weaponDmgAdd: 3, pierceAdd: 0.08, desc: "[술사 · 무기] 지팡이 마력 피해 +3, 관통 +8%p." },
        { tag: "카드", name: "비전 주문 각인", upgradeDeck: 1, desc: "[술사 · 카드] 미강화 주문 카드 1장 즉시 + 강화." },
        { tag: "전투", name: "고독한 탑의 현자", effect: "loneWolf", desc: "[술사 · 전투] 인접 아군 없을 때 피해 +18%, 회피 +10, 방어 +2." },
        { tag: "지형", name: "고지대 마력 포격", effect: "hillDomination", desc: "[술사 · 지형] 언덕에서 마력 명중 +15%, 사거리 +1칸!" },
        { tag: "전투", name: "선제 마력 방출", effect: "firstStrike", desc: "[술사 · 전투] 매 턴 첫 시전 피해 +25%, 치명 +12%." },
        { tag: "무기", name: "수정 과부하", critMultAdd: 0.2, stat: { maxFatigue: 8 }, desc: "[술사 · 무기] 치명 배율 +0.2배, 최대 피로 +8." }
      ],
      keystones: [
        { tag: "키스톤·비전", name: "유리탑 대마도사", upgradeDeck: 2, extraDraw: 1, pierceAdd: 0.15, desc: "[술사 키스톤] 주문 카드 2장 즉시 강화 + 매 턴 드로우 +1장 + 관통 +15%p!" },
        { tag: "키스톤·폭풍", name: "수정 폭풍의 군주", effect: "critSurge", weaponDmgAdd: 4, critBonus: 10, desc: "[술사 키스톤] 치명 시 AP +2 회복 + 지팡이 피해 +4 + 치명 +10%!" }
      ]
    }
  };

  var RACE_WEB = {
    "인간": {
      micro: [
        { tag: "카드", name: "인간의 전술 교본", upgradeDeck: 1, desc: "[인간 · 카드] 미강화 카드 1장 즉시 + 강화." },
        { tag: "전투", name: "제국 군단 진형", effect: "shieldBrother", desc: "[인간 · 전투] 인접 아군당 방어 +2, 명중 +4%." },
        { tag: "지휘", name: "전우의 결속", extraCmdUse: 1, stat: { morale: 6 }, desc: "[인간 · 지휘] 지휘 스킬 +1회, 시작 사기 +6." },
        { tag: "지형", name: "평원 기동술", effect: "plainCharge", desc: "[인간 · 지형] 평지 이동 후 공격 피해 +20%." }
      ],
      keystones: [
        { tag: "키스톤·인간", name: "만능 전술가", extraDraw: 1, upgradeDeck: 2, desc: "[인간 키스톤] 매 턴 카드 드로우 +1장 + 덱 카드 2장 즉시 강화!" },
        { tag: "키스톤·인간", name: "제국의 방패선", effect: "shieldBrother", extraCmdUse: 1, defBonus: 3, desc: "[인간 키스톤] 밀집 진형 + 지휘 +1회 + 방어력 +3!" }
      ]
    },
    "드워프": {
      micro: [
        { tag: "무기", name: "칸돌 룬 단조", weaponDmgAdd: 2, defBonus: 1, desc: "[드워프 · 무기] 무기 피해 +2, 방어력 +1." },
        { tag: "무기", name: "망치 갑옷 파쇄", effect: "armorCracker", desc: "[드워프 · 무기] 갑옷 손상 ×1.35, 파괴 시 사기 -15." },
        { tag: "전투", name: "바위 반격", effect: "counterRiposte", desc: "[드워프 · 방어] 방어 태세 중 근접 피격 시 반격 8." },
        { tag: "지형", name: "산악 지형 숙달", effect: "hillDomination", desc: "[드워프 · 지형] 언덕에서 명중 +15%, 근접 방어 +3." }
      ],
      keystones: [
        { tag: "키스톤·드워프", name: "산악의 강철 요새", effect: "ironFortress", defBonus: 4, stat: { maxHp: 10 }, desc: "[드워프 키스톤] 갑옷 최대치 +12, 방어 +4, 체력 +10!" },
        { tag: "키스톤·드워프", name: "명장의 룬 무기", weaponDmgAdd: 4, pierceAdd: 0.14, effect: "armorCracker", desc: "[드워프 키스톤] 무기 피해 +4, 관통 +14%p, 갑옷 파쇄술!" }
      ]
    },
    "오크": {
      micro: [
        { tag: "지형", name: "초원 약탈 돌격", effect: "plainCharge", desc: "[오크 · 지형] 평지 이동 후 공격 피해 +20%, 갑옷 ×1.25." },
        { tag: "전투", name: "혈맹의 처형", effect: "bloodExecution", desc: "[오크 · 전투] 체력 50% 이하 적 피해 +25%, 처치 시 HP +10." },
        { tag: "무기", name: "무거운 강타", weaponDmgAdd: 3, desc: "[오크 · 무기] 주무기 기본 피해 +3." },
        { tag: "전투", name: "야수의 초탄", effect: "firstStrike", desc: "[오크 · 전투] 매 턴 첫 공격 피해 +25%, 치명 +12%." }
      ],
      keystones: [
        { tag: "키스톤·오크", name: "전쟁군주의 포효", effect: "bloodExecution", weaponDmgAdd: 4, stat: { maxHp: 12 }, desc: "[오크 키스톤] 처형 본능 + 무기 피해 +4 + 최대 체력 +12!" },
        { tag: "키스톤·오크", name: "피의 광전사", effect: "vampEdge", critMultAdd: 0.3, desc: "[오크 키스톤] 피해 25% 흡혈 + 치명타 배율 +0.3배!" }
      ]
    },
    "엘프": {
      micro: [
        { tag: "지형", name: "실바렌 숲걸음", effect: "terrainStride", desc: "[엘프 · 지형] 숲·언덕 이동 피로 0, 숲 회피 +8." },
        { tag: "지형", name: "숲의 매복자", effect: "forestAmbush", desc: "[엘프 · 지형] 숲에서 공격 시 피해 +15%, 치명 +18%." },
        { tag: "무기", name: "정밀 관통술", pierceAdd: 0.1, critBonus: 4, desc: "[엘프 · 무기] 관통 +10%p, 치명 +4%." },
        { tag: "지형", name: "고지대 매의 눈", effect: "hillDomination", desc: "[엘프 · 지형] 언덕 명중 +15%, 원거리 사거리 +1." }
      ],
      keystones: [
        { tag: "키스톤·엘프", name: "실바렌의 그림자", effect: "forestAmbush", stat: { evasion: 7, initiative: 10 }, desc: "[엘프 키스톤] 숲 매복자 + 회피 +7 + 주도권 +10!" },
        { tag: "키스톤·엘프", name: "별빛 치명 연쇄", effect: "critSurge", critMultAdd: 0.3, critBonus: 8, desc: "[엘프 키스톤] 치명 시 AP +2 + 치명 배율 +0.3배 + 치명 +8%!" }
      ]
    },
    "구마족": {
      micro: [
        { tag: "전투", name: "고독한 심연", effect: "loneWolf", desc: "[구마족 · 전투] 인접 아군 없을 때 피해 +18%, 회피 +10, 방어 +2." },
        { tag: "무기", name: "흑요석 관통", pierceAdd: 0.12, desc: "[구마족 · 무기] 갑옷 관통 +12%p." },
        { tag: "전투", name: "어둠의 선제타", effect: "firstStrike", desc: "[구마족 · 전투] 매 턴 첫 공격 피해 +25%, 치명 +12%." },
        { tag: "카드", name: "금기 주문 각인", upgradeDeck: 1, desc: "[구마족 · 카드] 미강화 카드 1장 즉시 + 강화." }
      ],
      keystones: [
        { tag: "키스톤·구마족", name: "옛 왕의 흡혈 검", effect: "vampEdge", pierceAdd: 0.16, weaponDmgAdd: 3, desc: "[구마족 키스톤] 피해 25% 흡혈 + 관통 +16%p + 무기 피해 +3!" },
        { tag: "키스톤·구마족", name: "심연의 홀로서기", effect: "loneWolf", critBonus: 12, extraDraw: 1, desc: "[구마족 키스톤] 고독한 늑대 + 치명 +12% + 매 턴 드로우 +1장!" }
      ]
    }
  };

  var PERSONALITY_WEB = {
    "냉정": {
      micro: [
        { tag: "전투", name: "차가운 초탄", effect: "firstStrike", desc: "[냉정] 매 턴 첫 공격 피해 +25%, 치명 +12%." },
        { tag: "카드", name: "냉철한 복기", upgradeDeck: 1, desc: "[냉정] 미강화 카드 1장 즉시 + 강화." },
        { tag: "무기", name: "정밀 약점 분석", pierceAdd: 0.09, accBonus: 4, desc: "[냉정] 관통 +9%p, 명중 +4%." }
      ],
      keystones: [
        { tag: "키스톤·냉정", name: "완벽한 계산", extraDraw: 1, critBonus: 10, accBonus: 8, desc: "[냉정 키스톤] 매 턴 드로우 +1장, 치명 +10%, 명중 +8%!" },
        { tag: "키스톤·냉정", name: "얼음장 같은 반격", effect: "counterRiposte", defBonus: 3, stat: { morale: 10 }, desc: "[냉정 키스톤] 방어 반격 8 + 방어 +3 + 사기 +10!" }
      ]
    },
    "충동": {
      micro: [
        { tag: "지형", name: "무모한 돌격", effect: "plainCharge", desc: "[충동] 평지 이동 후 공격 피해 +20%, 갑옷 ×1.25." },
        { tag: "무기", name: "거친 휘두르기", weaponDmgAdd: 3, desc: "[충동] 무기 기본 피해 +3." },
        { tag: "전투", name: "즉흥 선공", effect: "firstStrike", desc: "[충동] 매 턴 첫 공격 피해 +25%, 치명 +12%." }
      ],
      keystones: [
        { tag: "키스톤·충동", name: "광속 치명 연쇄", effect: "critSurge", weaponDmgAdd: 3, stat: { initiative: 10 }, desc: "[충동 키스톤] 치명타 시 AP +2 회복 + 무기 피해 +3 + 주도권 +10!" },
        { tag: "키스톤·충동", name: "피의 폭주", effect: "bloodExecution", critMultAdd: 0.3, desc: "[충동 키스톤] 처형 본능 + 치명 배율 +0.3배!" }
      ]
    },
    "헌신": {
      micro: [
        { tag: "전투", name: "동료의 방패", effect: "shieldBrother", desc: "[헌신] 인접 아군당 방어 +2, 명중 +4%." },
        { tag: "전투", name: "몸으로 막기", effect: "counterRiposte", desc: "[헌신] 방어 태세 중 피격 시 반격 피해 8." },
        { tag: "지휘", name: "헌신적 지원", extraCmdUse: 1, stat: { morale: 8 }, desc: "[헌신] 지휘 스킬 +1회, 사기 +8." }
      ],
      keystones: [
        { tag: "키스톤·헌신", name: "불굴의 수호자", effect: "ironFortress", extraCmdUse: 1, defBonus: 3, desc: "[헌신 키스톤] 갑옷 최대치 +12 + 지휘 +1회 + 방어 +3!" },
        { tag: "키스톤·헌신", name: "전우를 위한 각성", effect: "shieldBrother", upgradeDeck: 2, desc: "[헌신 키스톤] 밀집 진형 + 덱 카드 2장 즉시 강화!" }
      ]
    },
    "의심": {
      micro: [
        { tag: "전투", name: "홀로 경계", effect: "loneWolf", desc: "[의심] 인접 아군 없을 때 피해 +18%, 회피 +10, 방어 +2." },
        { tag: "지형", name: "숨어 이동하기", effect: "terrainStride", desc: "[의심] 숲·언덕 이동 피로 0, 숲 회피 +8." },
        { tag: "지형", name: "매복 감시", effect: "forestAmbush", desc: "[의심] 숲 공격 시 피해 +15%, 치명 +18%." }
      ],
      keystones: [
        { tag: "키스톤·의심", name: "편집증적 생존술", effect: "loneWolf", stat: { evasion: 8, initiative: 10 }, desc: "[의심 키스톤] 고독한 늑대 + 회피 +8 + 주도권 +10!" },
        { tag: "키스톤·의심", name: "기습 반격의 달인", effect: "counterRiposte", effect2: "firstStrike", critBonus: 10, desc: "[의심 키스톤] 방어 반격 8 + 치명 +10%!" }
      ]
    },
    "탐욕": {
      micro: [
        { tag: "무기", name: "갑옷 벗기기", effect: "armorCracker", desc: "[탐욕] 갑옷 손상 ×1.35, 파괴 시 사기 -15." },
        { tag: "전투", name: "약자 사냥", effect: "bloodExecution", desc: "[탐욕] 체력 50% 이하 적 피해 +25%, 처치 시 HP +10." },
        { tag: "카드", name: "전리품 연마", upgradeDeck: 1, desc: "[탐욕] 미강화 카드 1장 즉시 + 강화." }
      ],
      keystones: [
        { tag: "키스톤·탐욕", name: "약탈자의 흡혈", effect: "vampEdge", effect2: "armorCracker", critBonus: 10, desc: "[탐욕 키스톤] 체력 피해 25% 흡혈 + 치명 +10%!" },
        { tag: "키스톤·탐욕", name: "끝없는 수집", extraDraw: 1, upgradeDeck: 2, desc: "[탐욕 키스톤] 매 턴 드로우 +1장 + 카드 2장 즉시 강화!" }
      ]
    },
    "유쾌": {
      micro: [
        { tag: "지휘", name: "유쾌한 구호", extraCmdUse: 1, stat: { morale: 10 }, desc: "[유쾌] 지휘 스킬 +1회, 사기 +10." },
        { tag: "카드", name: "가벼운 손놀림", upgradeDeck: 1, desc: "[유쾌] 미강화 카드 1장 즉시 + 강화." },
        { tag: "지형", name: "경쾌한 발걸음", effect: "terrainStride", desc: "[유쾌] 숲·언덕 이동 피로 0, 숲 회피 +8." }
      ],
      keystones: [
        { tag: "키스톤·유쾌", name: "분위기 메이커", extraDraw: 1, extraCmdUse: 1, stat: { morale: 12 }, desc: "[유쾌 키스톤] 매 턴 드로우 +1장 + 지휘 +1회 + 사기 +12!" },
        { tag: "키스톤·유쾌", name: "행운의 치명타", effect: "critSurge", critBonus: 12, desc: "[유쾌 키스톤] 치명 시 AP +2 회복 + 치명 +12%!" }
      ]
    },
    "오만": {
      micro: [
        { tag: "전투", name: "독보적 존재감", effect: "loneWolf", desc: "[오만] 인접 아군 없을 때 피해 +18%, 회피 +10, 방어 +2." },
        { tag: "전투", name: "완벽한 첫수", effect: "firstStrike", desc: "[오만] 매 턴 첫 공격 피해 +25%, 치명 +12%." },
        { tag: "무기", name: "귀족식 급소타", critMultAdd: 0.2, desc: "[오만] 치명타 배율 +0.2배." }
      ],
      keystones: [
        { tag: "키스톤·오만", name: "지배자의 일격", weaponDmgAdd: 4, critMultAdd: 0.35, desc: "[오만 키스톤] 무기 기본 피해 +4 + 치명타 배율 +0.35배!" },
        { tag: "키스톤·오만", name: "고고한 고지대", effect: "hillDomination", critBonus: 10, desc: "[오만 키스톤] 고지대 지배자 + 치명 +10%!" }
      ]
    },
    "비관": {
      micro: [
        { tag: "전투", name: "최악 대비 반격", effect: "counterRiposte", desc: "[비관] 방어 태세 피격 시 반격 8." },
        { tag: "생존", name: "두꺼운 갑옷 선호", defBonus: 2, stat: { maxHp: 7 }, desc: "[비관] 방어 +2, 최대 체력 +7." },
        { tag: "무기", name: "확실한 마무리", effect: "bloodExecution", desc: "[비관] 체력 50% 이하 적 피해 +25%, 처치 시 HP +10." }
      ],
      keystones: [
        { tag: "키스톤·비관", name: "끝까지 살아남기", effect: "ironFortress", defBonus: 4, stat: { maxHp: 12 }, desc: "[비관 키스톤] 갑옷 최대치 +12 + 방어 +4 + 체력 +12!" },
        { tag: "키스톤·비관", name: "악착같은 흡혈", effect: "vampEdge", defBonus: 2, desc: "[비관 키스톤] 피해 25% 흡혈 + 방어 +2!" }
      ]
    }
  };

  var ETHOS_WEB = {
    "여명": {
      micro: [
        { tag: "전투", name: "여명의 결집", effect: "shieldBrother", desc: "[여명] 인접 아군당 방어 +2, 명중 +4%." },
        { tag: "카드", name: "빛의 축성", upgradeDeck: 1, desc: "[여명] 미강화 카드 1장 즉시 + 강화." },
        { tag: "지휘", name: "여명의 기수", extraCmdUse: 1, stat: { morale: 8 }, desc: "[여명] 지휘 +1회, 사기 +8." }
      ],
      keystones: [
        { tag: "키스톤·여명", name: "여명의 성채", effect: "ironFortress", extraCmdUse: 1, stat: { morale: 10 }, desc: "[여명 키스톤] 갑옷 최대치 +12 + 지휘 +1회 + 사기 +10!" },
        { tag: "키스톤·여명", name: "성광의 축복서", upgradeDeck: 2, extraDraw: 1, desc: "[여명 키스톤] 카드 2장 즉시 강화 + 매 턴 드로우 +1장!" }
      ]
    },
    "진흙": {
      micro: [
        { tag: "지형", name: "험지 생존가", effect: "terrainStride", desc: "[진흙] 숲·언덕 이동 피로 0, 숲 회피 +8." },
        { tag: "전투", name: "진흙탕 반격", effect: "counterRiposte", desc: "[진흙] 방어 태세 피격 시 반격 8." },
        { tag: "무기", name: "투박한 갑옷 부수기", effect: "armorCracker", desc: "[진흙] 갑옷 손상 ×1.35, 파괴 시 사기 -15." }
      ],
      keystones: [
        { tag: "키스톤·진흙", name: "질긴 목숨의 요새", effect: "ironFortress", stat: { maxHp: 14, maxFatigue: 10 }, desc: "[진흙 키스톤] 갑옷 최대치 +12 + 체력 +14 + 피로 +10!" },
        { tag: "키스톤·진흙", name: "진흙탕의 처형자", effect: "bloodExecution", defBonus: 3, desc: "[진흙 키스톤] 처형 본능 + 방어력 +3!" }
      ]
    },
    "심연": {
      micro: [
        { tag: "무기", name: "심연의 관통", pierceAdd: 0.12, desc: "[심연] 갑옷 관통 +12%p." },
        { tag: "전투", name: "금기의 선공", effect: "firstStrike", desc: "[심연] 매 턴 첫 공격 피해 +25%, 치명 +12%." },
        { tag: "무기", name: "저주받은 칼날", weaponDmgAdd: 3, desc: "[심연] 무기 기본 피해 +3." }
      ],
      keystones: [
        { tag: "키스톤·심연", name: "심연의 성배", effect: "vampEdge", pierceAdd: 0.15, weaponDmgAdd: 3, desc: "[심연 키스톤] 체력 피해 25% 흡혈 + 관통 +15%p + 무기 피해 +3!" },
        { tag: "키스톤·심연", name: "심연 치명 연쇄", effect: "critSurge", critMultAdd: 0.35, desc: "[심연 키스톤] 치명타 시 AP +2 회복 + 치명 배율 +0.35배!" }
      ]
    },
    "혈맹": {
      micro: [
        { tag: "지형", name: "혈맹의 돌격", effect: "plainCharge", desc: "[혈맹] 평지 이동 후 공격 피해 +20%, 갑옷 ×1.25." },
        { tag: "전투", name: "형제의 처형", effect: "bloodExecution", desc: "[혈맹] 체력 50% 이하 적 피해 +25%, 처치 시 HP +10." },
        { tag: "무기", name: "피의 연마", weaponDmgAdd: 3, desc: "[혈맹] 무기 기본 피해 +3." }
      ],
      keystones: [
        { tag: "키스톤·혈맹", name: "혈맹의 대장군", weaponDmgAdd: 4, effect: "shieldBrother", stat: { morale: 10 }, desc: "[혈맹 키스톤] 무기 피해 +4 + 밀집 진형 + 사기 +10!" },
        { tag: "키스톤·혈맹", name: "피의 흡혈 맹세", effect: "vampEdge", stat: { maxHp: 12 }, desc: "[혈맹 키스톤] 체력 피해 25% 흡혈 + 최대 체력 +12!" }
      ]
    },
    "자유": {
      micro: [
        { tag: "지형", name: "자유로운 숲길", effect: "forestAmbush", desc: "[자유] 숲 공격 시 피해 +15%, 치명 +18%." },
        { tag: "전투", name: "구속 없는 독주", effect: "loneWolf", desc: "[자유] 인접 아군 없을 때 피해 +18%, 회피 +10, 방어 +2." },
        { tag: "지형", name: "바람의 발걸음", effect: "terrainStride", desc: "[자유] 숲·언덕 이동 피로 0, 숲 회피 +8." }
      ],
      keystones: [
        { tag: "키스톤·자유", name: "바람의 유령", effect: "forestAmbush", stat: { evasion: 8, initiative: 12 }, desc: "[자유 키스톤] 숲 매복자 + 회피 +8 + 주도권 +12!" },
        { tag: "키스톤·자유", name: "자유로운 연쇄", effect: "critSurge", extraDraw: 1, desc: "[자유 키스톤] 치명 시 AP +2 회복 + 매 턴 드로우 +1장!" }
      ]
    },
    "장부": {
      micro: [
        { tag: "카드", name: "계약서 개정", upgradeDeck: 1, desc: "[장부] 미강화 카드 1장 즉시 + 강화." },
        { tag: "무기", name: "효율적 갑옷 파쇄", effect: "armorCracker", desc: "[장부] 갑옷 손상 ×1.35, 파괴 시 사기 -15." },
        { tag: "지형", name: "유리한 고지 선점", effect: "hillDomination", desc: "[장부] 언덕 명중 +15%, 사거리 +1 / 근접 방어 +3." }
      ],
      keystones: [
        { tag: "키스톤·장부", name: "철장부의 회계사", extraDraw: 1, upgradeDeck: 2, accBonus: 8, desc: "[장부 키스톤] 매 턴 드로우 +1장 + 카드 2장 강화 + 명중 +8%!" },
        { tag: "키스톤·장부", name: "손익 극대화", weaponDmgAdd: 3, pierceAdd: 0.14, effect: "armorCracker", desc: "[장부 키스톤] 무기 피해 +3 + 관통 +14%p + 갑옷 파쇄술!" }
      ]
    }
  };

  var COMMON_MICRO = [
    { tag: "카드", name: "전술 교본", upgradeDeck: 1, desc: "[공용 · 카드] 덱의 미강화 스킬 카드 1장 즉시 + 강화." },
    { tag: "지휘", name: "지휘 확장", extraCmdUse: 1, stat: { morale: 5 }, desc: "[공용 · 지휘] 전투당 지휘 스킬 횟수 +1회, 사기 +5." },
    { tag: "지형", name: "야전 기동", effect: "terrainStride", desc: "[공용 · 지형] 숲·언덕 이동 피로 0, 숲 회피 +8." },
    { tag: "무기", name: "장비 단조", weaponDmgAdd: 2, defBonus: 1, desc: "[공용 · 무기] 주무기 기본 피해 +2, 방어 +1." },
    { tag: "전투", name: "반격 태세", effect: "counterRiposte", desc: "[공용 · 방어] 방어 태세 중 근접 피격 시 반격 피해 8." },
    { tag: "무기", name: "갑옷 틈새 공략", pierceAdd: 0.08, desc: "[공용 · 무기] 갑옷 관통 +8%p." }
  ];
  var COMMON_KEYSTONES = [
    { tag: "키스톤·전술", name: "전술 천재 · 패 순환", extraDraw: 1, extraCmdUse: 1, stat: { initiative: 10 }, desc: "[공용 키스톤] 매 턴 드로우 +1장, 지휘 +1회, 주도권 +10!" },
    { tag: "키스톤·방어", name: "강철 반격의 대가", effect: "counterRiposte", defBonus: 3, stat: { maxHp: 10 }, desc: "[공용 키스톤] 방어 태세 반격 8 + 방어 +3 + 체력 +10!" }
  ];

  function hashStr(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h;
  }

  function buildPerkWeb(m) {
    var sectors = [
      { idx: 0, origin: "직업", label: m.role, color: "#e6b85c", baseDeg: -90 },
      { idx: 1, origin: "종족", label: m.race || "인간", color: "#62c98e", baseDeg: -18 },
      { idx: 2, origin: "성격", label: m.personality || "냉정", color: "#a884f5", baseDeg: 54 },
      { idx: 3, origin: "성향", label: m.ethos || "여명", color: "#e66a6a", baseDeg: 126 },
      { idx: 4, origin: "공용", label: "전술·공용", color: "#6cb4e6", baseDeg: 198 }
    ];
    var rolePack = ROLE_WEB[m.role] || ROLE_WEB["선봉 기사"];
    var racePack = RACE_WEB[m.race] || RACE_WEB["인간"];
    var persPack = PERSONALITY_WEB[m.personality] || PERSONALITY_WEB["냉정"];
    var ethPack  = ETHOS_WEB[m.ethos] || ETHOS_WEB["여명"];
    var sectorPacks = [
      rolePack,
      racePack,
      persPack,
      ethPack,
      { micro: COMMON_MICRO, keystones: COMMON_KEYSTONES }
    ];
    var charSeed = hashStr((m.id || "") + "|" + (m.name || "") + "|" + (m.role || "") + "|" + (m.race || ""));
    // 각 원천별 기존 핵심 퍽 풀 (중핵/키스톤 슬롯에 배치해 카드·특수효과 연계)
    var pools = sectors.map(function (sec) {
      return Object.keys(P.perks).filter(function (pk) {
        var p = P.perks[pk];
        if (sec.origin === "공용") return p.origin === "공용";
        if (sec.origin === "직업") return p.origin === "직업" && p.cls === m.role;
        if (sec.origin === "종족") return p.origin === "종족" && p.req === m.race;
        if (sec.origin === "성격") return p.origin === "성격" && p.req === m.personality;
        if (sec.origin === "성향") return p.origin === "성향" && p.req === m.ethos;
        return false;
      });
    });

    var nodes = [], byId = {}, edges = [];
    function addNode(n) { n.links = []; nodes.push(n); byId[n.id] = n; return n; }
    function link(aId, bId) {
      var a = byId[aId], b = byId[bId];
      if (!a || !b || a.links.indexOf(bId) >= 0) return;
      a.links.push(bId); b.links.push(aId);
      edges.push([aId, bId]);
    }
    function polar(r, deg) {
      var rad = deg * Math.PI / 180;
      return { x: Math.round(r * Math.cos(rad)), y: Math.round(r * Math.sin(rad)) };
    }
    function fromPerkOrTemplate(id, sec, ring, kind, pt, pkKey, tpl) {
      if (pkKey && P.perks[pkKey]) {
        var p = P.perks[pkKey];
        return addNode({
          id: id, sector: sec.idx, origin: sec.origin, originLabel: sec.label, color: sec.color,
          ring: ring, kind: kind, x: pt.x, y: pt.y,
          tag: p.card ? "스킬 해금" : (tpl && tpl.tag) || sec.origin,
          perkKey: pkKey, name: p.name, desc: p.desc,
          stat: p.stat || null, defBonus: p.defBonus || 0, accBonus: p.accBonus || 0,
          critBonus: p.critBonus || 0, dmgPct: p.dmgPct || 0, card: p.card || null,
          effect: null, weaponDmgAdd: 0, pierceAdd: 0, critMultAdd: 0, upgradeDeck: 0, extraDraw: 0, extraCmdUse: 0
        });
      }
      return addNode({
        id: id, sector: sec.idx, origin: sec.origin, originLabel: sec.label, color: sec.color,
        ring: ring, kind: kind, x: pt.x, y: pt.y,
        tag: tpl.tag || (tpl.card ? "스킬 해금" : sec.origin),
        perkKey: null, name: tpl.name, desc: tpl.desc,
        stat: tpl.stat || null, defBonus: tpl.defBonus || 0, accBonus: tpl.accBonus || 0,
        critBonus: tpl.critBonus || 0, dmgPct: tpl.dmgPct || 0, card: tpl.card || null,
        effect: tpl.effect || null, weaponDmgAdd: tpl.weaponDmgAdd || 0, pierceAdd: tpl.pierceAdd || 0,
        critMultAdd: tpl.critMultAdd || 0, upgradeDeck: tpl.upgradeDeck || 0,
        extraDraw: tpl.extraDraw || 0, extraCmdUse: tpl.extraCmdUse || 0
      });
    }

    // 중앙 기원 노드 (무료 해금)
    addNode({
      id: "n0", sector: -1, origin: "기원", originLabel: "중앙 기원", color: "#ffe29a",
      ring: 0, kind: "origin", x: 0, y: 0, perkKey: null, tag: "기원",
      name: m.name + "의 기원", desc: "[" + m.role + " · " + (m.race || "인간") + " · " + (m.personality || "냉정") + " · " + (m.ethos || "여명") + "] 고유 100노드 성좌! 인접 노드부터 찍어 외곽 키스톤을 해금하세요."
    });

    var ringSpecs = [
      { ring: 1, r: 68,  degs: [-15, 15] },
      { ring: 2, r: 132, degs: [-24, -8, 8, 24] },
      { ring: 3, r: 200, degs: [-28, -17, -6, 6, 17, 28] },
      { ring: 4, r: 266, degs: [-27, -16, -5, 5, 16, 27] },
      { ring: 5, r: 335, degs: [-16, 16] }
    ];

    var roleCards = (ROLE_SKILL_CARDS[m.role] || ["cleaveSword", "rallyCryCard", "holdFast", "feintStrike"]).slice();
    var roleCardIdx = 0;

    sectors.forEach(function (sec) {
      var pool = pools[sec.idx].slice();
      var cardPerks = pool.filter(function (k) { return !!P.perks[k].card; });
      var otherPerks = pool.filter(function (k) { return !P.perks[k].card; });
      var pack = sectorPacks[sec.idx];
      var micro = pack.micro;
      var mIdx = (charSeed + sec.idx * 7) % micro.length;

      ringSpecs.forEach(function (rs) {
        rs.degs.forEach(function (off, i) {
          var id = "s" + sec.idx + "_r" + rs.ring + "_" + i;
          var pt = polar(rs.r, sec.baseDeg + off);
          var kind = rs.ring === 5 ? "keystone" : (rs.ring === 3 && (i === 1 || i === 4)) ? "notable" : "small";
          var pkKey = null, tpl = null;
          if (kind === "keystone") {
            tpl = pack.keystones[i % pack.keystones.length];
          } else if (kind === "notable") {
            if (cardPerks.length) {
              pkKey = cardPerks.shift();
            } else if ((sec.idx === 0 || sec.idx === 4) && roleCardIdx < roleCards.length) {
              var ck = roleCards[roleCardIdx++];
              var cd = D.cards[ck];
              tpl = {
                tag: "스킬 해금",
                name: "비전 습득 · " + (cd ? cd.name : ck),
                card: ck,
                desc: "[스킬 해금] 덱에 「" + (cd ? cd.name : ck) + "」 스킬 카드 추가! (" + (cd ? cd.desc : "") + ")"
              };
            } else if (otherPerks.length && sec.idx !== 1) {
              pkKey = otherPerks.shift();
            } else {
              tpl = micro[(mIdx++) % micro.length];
            }
          } else {
            tpl = micro[(mIdx++) % micro.length];
          }
          fromPerkOrTemplate(id, sec, rs.ring, kind, pt, pkKey, tpl);
        });
      });
    });

    // 방사형 연결 + 섹터 간 연결 다리 (Ring 1, Ring 3)
    sectors.forEach(function (sec) {
      var s = sec.idx, ns = (s + 1) % 5;
      // Center → Ring 1
      link("n0", "s" + s + "_r1_0");
      link("n0", "s" + s + "_r1_1");
      link("s" + s + "_r1_0", "s" + s + "_r1_1");
      link("s" + s + "_r1_1", "s" + ns + "_r1_0");
      // Ring 1 → Ring 2
      link("s" + s + "_r1_0", "s" + s + "_r2_0");
      link("s" + s + "_r1_0", "s" + s + "_r2_1");
      link("s" + s + "_r1_1", "s" + s + "_r2_2");
      link("s" + s + "_r1_1", "s" + s + "_r2_3");
      link("s" + s + "_r2_1", "s" + s + "_r2_2");
      // Ring 2 → Ring 3
      link("s" + s + "_r2_0", "s" + s + "_r3_0");
      link("s" + s + "_r2_0", "s" + s + "_r3_1");
      link("s" + s + "_r2_1", "s" + s + "_r3_1");
      link("s" + s + "_r2_1", "s" + s + "_r3_2");
      link("s" + s + "_r2_2", "s" + s + "_r3_3");
      link("s" + s + "_r2_2", "s" + s + "_r3_4");
      link("s" + s + "_r2_3", "s" + s + "_r3_4");
      link("s" + s + "_r2_3", "s" + s + "_r3_5");
      link("s" + s + "_r3_5", "s" + ns + "_r3_0");
      // Ring 3 → Ring 4
      for (var i = 0; i < 6; i++) link("s" + s + "_r3_" + i, "s" + s + "_r4_" + i);
      link("s" + s + "_r4_0", "s" + s + "_r4_1");
      link("s" + s + "_r4_2", "s" + s + "_r4_3");
      link("s" + s + "_r4_4", "s" + s + "_r4_5");
      // Ring 4 → Ring 5 (Keystones)
      link("s" + s + "_r4_0", "s" + s + "_r5_0");
      link("s" + s + "_r4_1", "s" + s + "_r5_0");
      link("s" + s + "_r4_2", "s" + s + "_r5_0");
      link("s" + s + "_r4_3", "s" + s + "_r5_1");
      link("s" + s + "_r4_4", "s" + s + "_r5_1");
      link("s" + s + "_r4_5", "s" + s + "_r5_1");
    });

    return { sectors: sectors, nodes: nodes, edges: edges, byId: byId };
  }

  function canUnlockNode(m, nodeId, web) {
    if (!m || !nodeId) return false;
    var owned = m.perkNodes || ["n0"];
    if (owned.indexOf(nodeId) >= 0) return false;
    if ((m.perkPoints || 0) < 1) return false;
    web = web || buildPerkWeb(m);
    var node = web.byId[nodeId];
    if (!node) return false;
    return node.links.some(function (nb) { return owned.indexOf(nb) >= 0; });
  }

  function unlockNode(camp, mercId, nodeId) {
    var m = camp.roster.find(function (x) { return x.id === mercId; });
    if (!m) throw new Error("용병 없음: " + mercId);
    if (!m.perkNodes) m.perkNodes = ["n0"];
    if (!m.perkEffects) m.perkEffects = [];
    if (!m.nodeBonuses) m.nodeBonuses = { defBonus: 0, accBonus: 0, critBonus: 0, dmgPct: 0, weaponDmgAdd: 0, pierceAdd: 0, critMultAdd: 0, extraDraw: 0, extraCmdUse: 0 };
    var web = buildPerkWeb(m), node = web.byId[nodeId];
    if (!node) throw new Error("없는 퍽 노드: " + nodeId);
    if (m.perkNodes.indexOf(nodeId) >= 0) throw new Error("이미 해금한 노드: " + nodeId);
    if ((m.perkPoints || 0) < 1) throw new Error("퍽 포인트 부족");
    if (!node.links.some(function (nb) { return m.perkNodes.indexOf(nb) >= 0; })) {
      throw new Error("인접한 노드가 해금되어 있지 않음: " + nodeId);
    }
    m.perkPoints--;
    m.perkNodes.push(nodeId);
    if (node.effect && m.perkEffects.indexOf(node.effect) < 0) m.perkEffects.push(node.effect);
    if (node.perkKey && m.perks.indexOf(node.perkKey) < 0) {
      m.perks.push(node.perkKey);
      if (node.perkKey === "brawny") {
        var save = Math.round(m.weight * 0.25);
        m.weight = Math.max(0, m.weight - save);
        m.maxFatigue += save; m.initiative += save;
      }
    } else {
      if (node.defBonus) m.nodeBonuses.defBonus = (m.nodeBonuses.defBonus || 0) + node.defBonus;
      if (node.accBonus) m.nodeBonuses.accBonus = (m.nodeBonuses.accBonus || 0) + node.accBonus;
      if (node.critBonus) m.nodeBonuses.critBonus = (m.nodeBonuses.critBonus || 0) + node.critBonus;
      if (node.dmgPct) m.nodeBonuses.dmgPct = (m.nodeBonuses.dmgPct || 0) + node.dmgPct;
    }
    if (node.weaponDmgAdd) m.nodeBonuses.weaponDmgAdd = (m.nodeBonuses.weaponDmgAdd || 0) + node.weaponDmgAdd;
    if (node.pierceAdd) m.nodeBonuses.pierceAdd = (m.nodeBonuses.pierceAdd || 0) + node.pierceAdd;
    if (node.critMultAdd) m.nodeBonuses.critMultAdd = (m.nodeBonuses.critMultAdd || 0) + node.critMultAdd;
    if (node.extraDraw) m.nodeBonuses.extraDraw = (m.nodeBonuses.extraDraw || 0) + node.extraDraw;
    if (node.extraCmdUse) m.nodeBonuses.extraCmdUse = (m.nodeBonuses.extraCmdUse || 0) + node.extraCmdUse;
    if (node.stat) {
      Object.keys(node.stat).forEach(function (sk) {
        var v = node.stat[sk];
        if (sk === "maxHp") { m.maxHp += v; m.hp += v; }
        else if (sk === "morale") { m.startMorale = Math.min(100, m.startMorale + v); m.morale = Math.min(100, m.morale + v); }
        else if (m[sk] != null) m[sk] += v;
      });
    }
    if (node.card) m.deckList.push(node.card);
    if (node.upgradeDeck > 0 && m.deckList && m.deckList.length) {
      var left = node.upgradeDeck;
      for (var di = 0; di < m.deckList.length && left > 0; di++) {
        var ck = m.deckList[di];
        var cd = cardDef(ck);
        if (cd && cd.kind !== "curse" && ck.slice(-1) !== "+") {
          m.deckList[di] = ck + "+";
          left--;
        }
      }
    }
    return m;
  }

  root.Engine = {
    createBattle: createBattle, applyAction: applyAction, aiPlan: aiPlan, runAutoBattle: runAutoBattle,
    createCampaign: createCampaign, startStageBattle: startStageBattle, finishStageBattle: finishStageBattle,
    rollLevelUp: rollLevelUp, applyLevelUp: applyLevelUp, campAction: campAction,
    recruitCandidate: recruitCandidate, draftCard: draftCard,
    resolveCampEvent: resolveCampEvent, resolveWhisper: resolveWhisper, buyItem: buyItem, equipItem: equipItem, unequipItem: unequipItem, unlockPerk: unlockPerk,
    buildPerkWeb: buildPerkWeb, canUnlockNode: canUnlockNode, unlockNode: unlockNode,
    canClassAction: canClassAction, canCommandSkill: canCommandSkill, canLearnPerk: canLearnPerk, xpNeeded: xpNeeded, perkSum: perkSum,
    aoeHexes: aoeHexes, aoeTargets: aoeTargets,
    cardDef: cardDef, hasPerk: hasPerk, effectiveDefense: effectiveDefense, effectiveEvasion: effectiveEvasion, statValue: statValue, computeUnitSynergies: computeUnitSynergies,
    reachable: reachable, pathTo: pathTo, attackInfo: attackInfo, canAttack: canAttack, targetsInRange: targetsInRange,
    unitById: unitById, unitAt: unitAt, active: active, onField: onField, moraleBand: moraleBand, isTired: isTired,
    isAIControlled: isAIControlled, effInitiative: effInitiative, hexDist: hexDist, neighbors: neighbors,
    terrainAt: terrainAt, inZoC: inZoC, key: key, canPlayBuff: canPlayBuff, canDiscardCurse: canDiscardCurse, splitDamage: splitDamage, _rand: rand,
    hasAffix: hasAffix, hasPerkEffect: hasPerkEffect, getPortraitKey: getPortraitKey, unitIntent: unitIntent
  };
})(typeof window !== "undefined" ? window : globalThis);
})(_scope);

// 난이도 보정 + 디아블로2 엘리트 접사 + 접사 전리품 드랍 래퍼
const BaseEngine = _scope.Engine;
const origCreateCamp = BaseEngine.createCampaign;
const origStartStage = BaseEngine.startStageBattle;
const origFinishStage = BaseEngine.finishStageBattle;

function hydrateCustomItems(camp) {
  if (!camp || !camp.customItems) return;
  Object.keys(camp.customItems).forEach((id) => {
    GAME_DATA.items[id] = camp.customItems[id];
  });
}

function applyEliteAffix(u, affixKey) {
  const af = GAME_DATA.eliteAffixes && GAME_DATA.eliteAffixes[affixKey];
  if (!u || !af) return;
  if (!u.eliteAffixes) u.eliteAffixes = [];
  if (u.eliteAffixes.includes(affixKey)) return;
  u.eliteAffixes.push(affixKey);
  if (af.defAdd) {
    u.nodeBonuses = Object.assign({ defBonus: 0, accBonus: 0, critBonus: 0, dmgPct: 0 }, u.nodeBonuses || {});
    u.nodeBonuses.defBonus += af.defAdd;
  }
  if (af.armorBonus) {
    u.maxArmor.body = (u.maxArmor.body || 0) + af.armorBonus;
    u.armor.body = (u.armor.body || 0) + af.armorBonus;
  }
  if (af.initAdd) u.initiative += af.initAdd;
  if (af.evaAdd) u.evasion += af.evaAdd;
}

function assignEliteAffixes(st, diffKey) {
  const keys = Object.keys(GAME_DATA.eliteAffixes || {});
  if (!keys.length) return;
  const plan = {
    normal:    { leaderCount: 1, extraElites: 0, extraCount: 0 },
    veteran:   { leaderCount: 2, extraElites: 1, extraCount: 1 },
    nightmare: { leaderCount: 2, extraElites: 2, extraCount: 1 },
    abyss:     { leaderCount: 3, extraElites: 3, extraCount: 2 }
  }[diffKey] || { leaderCount: 1, extraElites: 0, extraCount: 0 };

  function pickAffixes(n) {
    const pool = keys.slice();
    const out = [];
    while (out.length < n && pool.length) {
      const idx = Math.floor(BaseEngine._rand(st) * pool.length);
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  const enemies = st.units.filter((u) => u.side === "enemy");
  const leader = enemies.find((u) => u.leader);
  if (leader && plan.leaderCount > 0) {
    const picks = pickAffixes(plan.leaderCount);
    picks.forEach((k) => applyEliteAffix(leader, k));
    leader.isElite = true;
    const prefix = picks.map((k) => GAME_DATA.eliteAffixes[k].name).join("·");
    leader.name = `[${prefix}] ${leader.name}`;
  }
  const minions = enemies.filter((u) => !u.leader);
  for (let i = 0; i < Math.min(plan.extraElites, minions.length); i++) {
    const idx = Math.floor(BaseEngine._rand(st) * minions.length);
    const elite = minions.splice(idx, 1)[0];
    const picks = pickAffixes(plan.extraCount);
    picks.forEach((k) => applyEliteAffix(elite, k));
    elite.isElite = true;
    elite.maxHp = Math.round(elite.maxHp * 1.15);
    elite.hp = elite.maxHp;
    const prefix = picks.map((k) => GAME_DATA.eliteAffixes[k].name).join("·");
    elite.name = `[${prefix}] ${elite.name}`;
  }
}

function rollAffixedLoot(camp, stageIndex) {
  if (!camp.customItems) camp.customItems = {};
  const diffKey = camp.difficulty || "normal";
  const basePool = Object.keys(GAME_DATA.items).filter((k) => GAME_DATA.items[k].shop && !GAME_DATA.items[k].isCustom);
  const affixKeys = Object.keys(GAME_DATA.lootAffixes || {});
  if (!basePool.length || !affixKeys.length) return [];

  const count = (diffKey === "nightmare" || diffKey === "abyss" || stageIndex >= 2) ? 2 : 1;
  const dropped = [];
  for (let i = 0; i < count; i++) {
    const baseKey = basePool[Math.floor(BaseEngine._rand(camp) * basePool.length)];
    const base = GAME_DATA.items[baseKey];
    const uniqueChance = diffKey === "abyss" ? 0.55 : diffKey === "nightmare" ? 0.4 : diffKey === "veteran" ? 0.25 : 0.15;
    const wantUnique = BaseEngine._rand(camp) < uniqueChance;
    const candAffixes = affixKeys.filter((k) => (GAME_DATA.lootAffixes[k].rarity === "unique") === wantUnique);
    const afKey = (candAffixes.length ? candAffixes : affixKeys)[Math.floor(BaseEngine._rand(camp) * (candAffixes.length ? candAffixes.length : affixKeys.length))];
    const af = GAME_DATA.lootAffixes[afKey];

    const uid = `loot_${camp.seed}_${stageIndex}_${i}_${Object.keys(camp.customItems).length}`;
    const item = Object.assign({}, base, {
      id: uid,
      isCustom: true,
      rarity: af.rarity,
      affixKey: afKey,
      name: `${af.prefix} ${base.name}`,
      def: (base.def || 0) + (af.defAdd || 0),
      armor: base.armor != null ? base.armor + (af.armorAdd || 0) : base.armor,
      weight: Math.max(0, (base.weight || 0) - (af.weightReduce || 0)),
      accBonus: (base.accBonus || 0) + (af.accBonus || 0),
      critBonus: (base.critBonus || 0) + (af.critBonus || 0),
      evaBonus: (base.evaBonus || 0) + (af.evaBonus || 0),
      moraleBonus: (base.moraleBonus || 0) + (af.moraleBonus || 0),
      price: Math.round((base.price || 60) * (af.priceMult || 1.35)),
      shop: false,
      desc: `[${af.rarity === "unique" ? "유니크" : "희귀"} · ${af.desc}] ${base.desc}`
    });
    camp.customItems[uid] = item;
    GAME_DATA.items[uid] = item;
    camp.inventory.push(uid);
    dropped.push(item);
  }
  return dropped;
}

BaseEngine.hydrateCustomItems = hydrateCustomItems;
BaseEngine.applyEliteAffix = applyEliteAffix;
BaseEngine.rollAffixedLoot = rollAffixedLoot;

// ---------- 월드맵 (6계층 분기 원정 지도 · 6종 노드 · 사건 · 고대 성소) ----------
const WORLD_NODE_TEMPLATES = [
  // Layer 0 (출발 분기 2곳)
  [
    { type: "battle", name: "늑대목 초입", region: "북부 변경", stageIdx: 0, desc: "산적단 척후대가 피난민 수레를 노리고 있다." },
    { type: "event",  name: "버려진 감시탑", region: "북부 변경", stageIdx: 0, desc: "눈보라 속 오래된 감시탑에서 미지의 조우가 기다린다." }
  ],
  // Layer 1 (3분기)
  [
    { type: "battle", name: "서리 소나무 숲", region: "북부 변경", stageIdx: 0, desc: "도적단과 덫 사냥꾼이 숲길을 봉쇄했다." },
    { type: "elite",  name: "피투성이 협곡", region: "북부 변경", stageIdx: 0, desc: "[엘리트 매복] 접사 강화 정예 산적단! 승리 시 희귀/유니크 전리품 추가." },
    { type: "event",  name: "얼어붙은 나루터", region: "서리 고원", stageIdx: 0, desc: "피난민과 수상한 상인이 강가에 모여 있다." }
  ],
  // Layer 2 (3분기: 야영지/성소/교전)
  [
    { type: "camp",   name: "철하 모닥불 야영지", region: "회색 다리", stageIdx: 1, desc: "모닥불에서 정비·영입·대장간·카드 보상을 진행할 수 있다." },
    { type: "shrine", name: "여명의 고대 성소", region: "서리 고원", stageIdx: 1, desc: "전원 퍽 포인트, 덱 일괄 강화, 완전 정화 중 하나의 축복을 받는다." },
    { type: "battle", name: "회색 다리 검문소", region: "회색 다리", stageIdx: 1, desc: "안개 너머로 뼈 방울잡이와 망자 행렬이 몰려온다." }
  ],
  // Layer 3 (3분기)
  [
    { type: "event",  name: "그늘골 폐허 마을", region: "그늘골", stageIdx: 1, desc: "400년 전 전쟁의 흔적과 심연의 속삭임이 감돈다." },
    { type: "elite",  name: "망자의 제단", region: "회색 다리", stageIdx: 1, desc: "[엘리트 매복] 다중 접사 정예 망자 군단! 높은 크라운과 전리품 보상." },
    { type: "battle", name: "푸른 상처 계곡", region: "서리 고원", stageIdx: 1, desc: "신마족 정찰대와 변이체가 계곡을 배회한다." }
  ],
  // Layer 4 (결전 직전 정비 2분기)
  [
    { type: "camp",   name: "하르텐 전초 야영지", region: "하르텐 외곽", stageIdx: 2, desc: "최후의 결전 전 마지막 모닥불 정비·영입·상점." },
    { type: "shrine", name: "옛 왕의 성좌 제단", region: "그늘골", stageIdx: 2, desc: "성좌의 힘을 빌려 용병단 전원을 각성시킨다." }
  ],
  // Layer 5 (최종 보스)
  [
    { type: "boss",   name: "하르텐 성문 결전", region: "발크라 왕도", stageIdx: 2, desc: "[최종 결전] 뿔족 백부장과 신마족 정예 선봉대를 격파하라!" }
  ]
];

function buildWorldMap(camp) {
  if (!camp) return null;
  if (camp.worldMap && camp.worldMap.nodes && camp.worldMap.nodes.length) return camp.worldMap;
  const nodes = [];
  const edges = [];
  const layerIds = [];
  const xCols = [10, 26, 43, 60, 76, 90];

  WORLD_NODE_TEMPLATES.forEach((layer, li) => {
    const ids = [];
    const ys = layer.length === 1 ? [50] : layer.length === 2 ? [30, 70] : [20, 50, 80];
    layer.forEach((tpl, idx) => {
      const id = `w_${li}_${idx}`;
      const jitterX = li === 0 || li === 5 ? 0 : Math.round((BaseEngine._rand(camp) - 0.5) * 4);
      const jitterY = layer.length === 1 ? 0 : Math.round((BaseEngine._rand(camp) - 0.5) * 6);
      nodes.push(Object.assign({}, tpl, {
        id,
        layer: li,
        x: xCols[li] + jitterX,
        y: ys[idx] + jitterY
      }));
      ids.push(id);
    });
    layerIds.push(ids);
  });

  // Connect layers cleanly so every node has >=1 incoming & >=1 outgoing edge
  for (let li = 0; li < layerIds.length - 1; li++) {
    const cur = layerIds[li];
    const nxt = layerIds[li + 1];
    cur.forEach((cid, ci) => {
      if (nxt.length === 1) {
        edges.push([cid, nxt[0]]);
      } else if (cur.length === 2 && nxt.length === 3) {
        if (ci === 0) { edges.push([cid, nxt[0]]); edges.push([cid, nxt[1]]); }
        else { edges.push([cid, nxt[1]]); edges.push([cid, nxt[2]]); }
      } else if (cur.length === 3 && nxt.length === 3) {
        edges.push([cid, nxt[ci]]);
        if (ci === 0) edges.push([cid, nxt[1]]);
        if (ci === 1) { edges.push([cid, nxt[0]]); edges.push([cid, nxt[2]]); }
        if (ci === 2) edges.push([cid, nxt[1]]);
      } else if (cur.length === 3 && nxt.length === 2) {
        if (ci === 0) edges.push([cid, nxt[0]]);
        else if (ci === 1) { edges.push([cid, nxt[0]]); edges.push([cid, nxt[1]]); }
        else edges.push([cid, nxt[1]]);
      } else {
        nxt.forEach((nid) => edges.push([cid, nid]));
      }
    });
  }

  camp.worldMap = { nodes, edges, currentNodeId: null, visitedIds: [] };
  return camp.worldMap;
}

function getReachableWorldNodes(camp) {
  const wm = buildWorldMap(camp);
  if (!wm) return [];
  if (!wm.currentNodeId) return wm.nodes.filter((n) => n.layer === 0).map((n) => n.id);
  return wm.edges.filter((e) => e[0] === wm.currentNodeId).map((e) => e[1]);
}

function refreshCampServices(camp) {
  const shopPool = Object.keys(GAME_DATA.items).filter((k) => GAME_DATA.items[k].shop && !GAME_DATA.items[k].isCustom);
  for (let i = shopPool.length - 1; i > 0; i--) {
    const j = Math.floor(BaseEngine._rand(camp) * (i + 1));
    const t = shopPool[i]; shopPool[i] = shopPool[j]; shopPool[j] = t;
  }
  camp.shop = shopPool.slice(0, 4);
  const draftPool = Object.keys(GAME_DATA.cards).filter((k) => GAME_DATA.cards[k].draft);
  for (let i = draftPool.length - 1; i > 0; i--) {
    const j = Math.floor(BaseEngine._rand(camp) * (i + 1));
    const t = draftPool[i]; draftPool[i] = draftPool[j]; draftPool[j] = t;
  }
  camp.cardDrafts = draftPool.slice(0, 3);
  if (!camp.recruits || !camp.recruits.length) {
    // Minimal recruit refresh using existing roster generator style
    const traitKeys = Object.keys(GAME_DATA.traits).filter((k) => !GAME_DATA.traits[k].enemyOnly);
    const EX = GAME_DATA.expedition;
    const out = [];
    for (let i = 0; i < 3; i++) {
      const isComp = i === 0;
      const base = Object.assign({}, GAME_DATA.allyRoster[Math.floor(BaseEngine._rand(camp) * GAME_DATA.allyRoster.length)]);
      const ep = GAME_DATA.allyEpithets[Math.floor(BaseEngine._rand(camp) * GAME_DATA.allyEpithets.length)];
      const nm = GAME_DATA.allyNames[Math.floor(BaseEngine._rand(camp) * GAME_DATA.allyNames.length)];
      const tmpCamp = origCreateCamp({ seed: Math.floor(BaseEngine._rand(camp) * 1e8) });
      const m = tmpCamp.roster[Math.floor(BaseEngine._rand(camp) * tmpCamp.roster.length)];
      m.id = `m_${++camp.nextMercId}_${i}`;
      m.name = `${ep} ${nm}`;
      m.tier = isComp ? "companion" : "troop";
      if (isComp && traitKeys.length && m.traits.length < 2) m.traits.push(traitKeys[Math.floor(BaseEngine._rand(camp) * traitKeys.length)]);
      out.push({ merc: m, cost: isComp ? EX.campCosts.recruitCompanion : EX.campCosts.recruit, isCompanion: isComp });
    }
    camp.recruits = out;
  }
}

function travelToNode(camp, nodeId) {
  const wm = buildWorldMap(camp);
  const reach = getReachableWorldNodes(camp);
  if (!reach.includes(nodeId)) throw new Error("이동할 수 없는 월드맵 노드: " + nodeId);
  const node = wm.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error("없는 월드맵 노드: " + nodeId);
  wm.currentNodeId = nodeId;
  if (!wm.visitedIds.includes(nodeId)) wm.visitedIds.push(nodeId);
  camp.activeWorldNode = node;
  camp.activeWorldEvent = null;
  camp.activeShrine = null;

  if (node.type === "battle" || node.type === "elite" || node.type === "boss") {
    camp.stageIndex = Math.min(GAME_DATA.expedition.stages.length - 1, node.stageIdx || 0);
    return { action: "battle", node };
  }
  if (node.type === "event") {
    let evPool = (GAME_DATA.campEvents || []).filter((e) => !camp.seenEvents.includes(e.id));
    if (!evPool.length) evPool = GAME_DATA.campEvents || [];
    const ev = evPool.length ? evPool[Math.floor(BaseEngine._rand(camp) * evPool.length)] : null;
    if (ev) camp.seenEvents.push(ev.id);
    camp.activeWorldEvent = { node, event: ev, result: null };
    return { action: "event", node, event: ev };
  }
  if (node.type === "camp") {
    camp.status = "camp";
    camp.currentEvent = null;
    camp.eventResult = null;
    let whPool = (GAME_DATA.whispers || []).filter((w) => !camp.seenWhispers.includes(w.id));
    if (!whPool.length) whPool = GAME_DATA.whispers || [];
    camp.currentWhisper = whPool.length ? whPool[Math.floor(BaseEngine._rand(camp) * whPool.length)] : null;
    if (camp.currentWhisper) camp.seenWhispers.push(camp.currentWhisper.id);
    camp.whisperResult = null;
    refreshCampServices(camp);
    return { action: "camp", node };
  }
  if (node.type === "shrine") {
    camp.activeShrine = { node, result: null };
    return { action: "shrine", node };
  }
  return { action: "worldmap", node };
}

function resolveWorldEvent(camp, choiceIdx) {
  const awe = camp && camp.activeWorldEvent;
  if (!awe || !awe.event || awe.result) throw new Error("진행 중인 월드 이벤트가 없음");
  const ch = awe.event.choices[choiceIdx];
  if (!ch) throw new Error("잘못된 선택지: " + choiceIdx);
  const ef = ch.effects || {};
  if (ef.crowns) camp.crowns = Math.max(0, camp.crowns + ef.crowns);
  if (ef.moraleAll) camp.roster.forEach((m) => { m.startMorale = Math.max(25, Math.min(100, m.startMorale + ef.moraleAll)); m.morale = m.startMorale; });
  if (ef.healAll) camp.roster.forEach((m) => { m.hp = Math.max(1, Math.min(m.maxHp, m.hp + ef.healAll)); });
  if (ef.addCurse && camp.roster.length) {
    const victim = camp.roster[Math.floor(BaseEngine._rand(camp) * camp.roster.length)];
    victim.deckList.push("shakingHands");
  }
  awe.result = { label: ch.label, text: ch.resultText, effects: ef };
  return awe.result;
}

function resolveShrine(camp, optionKey) {
  if (!camp || !camp.activeShrine || camp.activeShrine.result) throw new Error("진행 중인 고대 성소가 없음");
  let summary = "";
  if (optionKey === "perkAll") {
    camp.roster.forEach((m) => { m.perkPoints = (m.perkPoints || 0) + 1; });
    summary = "성좌의 빛이 용병단 전원에게 깃들었습니다! 전원 퍽 포인트 +1P 획득.";
  } else if (optionKey === "upgradeAll") {
    let cnt = 0;
    camp.roster.forEach((m) => {
      for (let i = 0; i < m.deckList.length; i++) {
        const ck = m.deckList[i];
        const cd = BaseEngine.cardDef(ck);
        if (cd && cd.kind !== "curse" && !ck.endsWith("+")) {
          m.deckList[i] = ck + "+";
          cnt++;
          break;
        }
      }
    });
    summary = `고대의 모루가 무기를 벼렸습니다! 용병단 스킬 카드 ${cnt}장이 + 강화되었습니다.`;
  } else if (optionKey === "purifyAll") {
    let cleansed = 0;
    camp.roster.forEach((m) => {
      m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.35));
      m.armor.head = m.maxArmor.head;
      m.armor.body = m.maxArmor.body;
      m.morale = m.startMorale;
      const idx = m.deckList.findIndex((k) => BaseEngine.cardDef(k)?.kind === "curse");
      if (idx >= 0) { m.deckList.splice(idx, 1); cleansed++; }
    });
    camp.corruption = Math.max(0, (camp.corruption || 0) - 1);
    summary = `여명의 샘물이 상처와 저주를 씻어냈습니다! 체력 +35%, 갑옷 100% 수리, 저주 ${cleansed}장 정화.`;
  } else {
    throw new Error("알 수 없는 성소 축복: " + optionKey);
  }
  camp.activeShrine.result = { optionKey, summary };
  return camp.activeShrine.result;
}

BaseEngine.buildWorldMap = buildWorldMap;
BaseEngine.getReachableWorldNodes = getReachableWorldNodes;
BaseEngine.travelToNode = travelToNode;
BaseEngine.resolveWorldEvent = resolveWorldEvent;
BaseEngine.resolveShrine = resolveShrine;

// ---------- 삼국지식 대륙 전략 맵 (12거점 자유 이동 · 5대 세력 외교/견제 · 의뢰 · 공성전 · 대마왕 침공 전선) ----------
function clampRel(v) { return Math.max(-100, Math.min(100, Math.round(v))); }

function logChronicle(camp, text) {
  if (!camp.grandMap) return;
  camp.grandMap.chronicles.unshift({ day: camp.grandMap.day, text });
  if (camp.grandMap.chronicles.length > 40) camp.grandMap.chronicles.length = 40;
}

function generateCityContracts(camp, city) {
  if (!city || city.faction === "demonLord") return [];
  const f = GAME_DATA.factions[city.faction];
  const rivalId = f && f.rivals && f.rivals[0];
  const rivalName = rivalId ? GAME_DATA.factions[rivalId].name : null;
  const list = [];
  if (city.besieged) {
    list.push({
      id: `siege_${city.id}_${camp.grandMap.day}`,
      title: `[긴급 공성 방어] ${city.name} 마족 선봉 격퇴`,
      faction: city.faction,
      isSiege: true,
      isElite: true,
      stageIdx: Math.min(2, (city.stageIdx || 0) + 1),
      crowns: 140,
      relGain: 24,
      rivalLoss: 0,
      doomReduce: 14,
      desc: `신마족 군단이 ${city.name}을(를) 포위했습니다! 방어 성공 시 ${f.name} 우호 +24, 침공도 -14, 희귀/유니크 전리품 보장.`
    });
  }
  list.push({
    id: `patrol_${city.id}_${camp.grandMap.day}`,
    title: `${f.name} 변경 토벌 의뢰`,
    faction: city.faction,
    isElite: false,
    stageIdx: city.stageIdx || 0,
    crowns: 90 + (city.stageIdx || 0) * 35,
    relGain: 16,
    rivalLoss: rivalId ? 6 : 0,
    doomReduce: 6,
    desc: `${city.region} 일대의 약탈자·마족 척후를 소탕합니다. (${f.name} +16${rivalName ? `, ${rivalName} -6` : ""})`
  });
  list.push({
    id: `hunt_${city.id}_${camp.grandMap.day}`,
    title: `[정예 토벌] ${city.region} 엘리트 지휘관 암살`,
    faction: city.faction,
    isElite: true,
    stageIdx: Math.min(2, (city.stageIdx || 0) + 1),
    crowns: 135 + (city.stageIdx || 0) * 45,
    relGain: 20,
    rivalLoss: rivalId ? 8 : 0,
    doomReduce: 10,
    desc: `다중 접사 정예 적을 격파합니다. 승리 시 희귀/유니크 전리품 2개 보장. (${f.name} +20${rivalName ? `, ${rivalName} -8` : ""})`
  });
  return list;
}

function initGrandMap(camp) {
  if (!camp) return null;
  if (camp.grandMap && camp.grandMap.version === 2 && camp.grandMap.cities && Object.keys(camp.grandMap.cities).length >= 40) {
    if (camp.provisions == null) camp.provisions = 40;
    if (camp.intel == null) camp.intel = 15;
    return camp.grandMap;
  }
  if (camp.provisions == null) camp.provisions = 40;
  if (camp.intel == null) camp.intel = 15;

  const factions = {};
  Object.values(GAME_DATA.factions || {}).forEach((f) => {
    factions[f.id] = { id: f.id, rel: f.startRel, lastReqDay: -99 };
  });
  const provinces = {};
  PROVINCES.forEach((p) => {
    provinces[p.id] = Object.assign({}, p, {
      lord: Object.assign({}, p.lord, { secretKnown: false, hasHook: false, hookUsed: false })
    });
  });
  const cities = {};
  HOLDINGS.forEach((h) => {
    const prov = provinces[h.province];
    cities[h.id] = Object.assign({}, h, {
      region: prov ? prov.name : h.province,
      faction: prov ? prov.faction : "valkra",
      kind: h.type,
      besieged: false,
      siegeDay: 0,
      actionUsedDay: -99,
      contracts: []
    });
  });
  const armies = INITIAL_AI_ARMIES.map((a) => Object.assign({}, a));

  camp.grandMap = {
    version: 2,
    width: CONTINENT_W,
    height: CONTINENT_H,
    day: 1,
    doom: 15,
    currentCityId: "wolfhold",
    provinces,
    cities,
    factions,
    armies,
    roads: HOLDING_ROADS.map((r) => r.slice()),
    activeContract: null,
    activeDilemma: null,
    seenDilemmas: [],
    chronicles: [{ day: 1, text: "여명력 360년 겨울, 8대 영지·40개 거점의 광활한 대륙 원정이 시작되었다. 영주들의 약점을 캐고 세력을 조율해 심연의 왕좌로 진격하라." }]
  };
  cities.wolfhold.contracts = generateCityContracts(camp, cities.wolfhold);
  return camp.grandMap;
}

function getAdjacentCities(camp, cityId) {
  const gm = initGrandMap(camp);
  const cid = cityId || gm.currentCityId;
  const out = [];
  gm.roads.forEach(([a, b]) => {
    if (a === cid && !out.includes(b)) out.push(b);
    else if (b === cid && !out.includes(a)) out.push(a);
  });
  return out;
}

function adjustFactionRel(camp, factionId, delta, rippleRival = false) {
  const gm = initGrandMap(camp);
  if (!gm.factions[factionId] || factionId === "demonLord") return;
  gm.factions[factionId].rel = clampRel(gm.factions[factionId].rel + delta);
  if (rippleRival && delta > 0) {
    const fDef = GAME_DATA.factions[factionId];
    (fDef?.rivals || []).forEach((rid) => {
      if (gm.factions[rid] && rid !== "demonLord") {
        gm.factions[rid].rel = clampRel(gm.factions[rid].rel - Math.max(3, Math.round(delta * 0.35)));
      }
    });
  }
}

function tickDemonInvasion(camp) {
  const gm = initGrandMap(camp);
  gm.doom = Math.min(100, gm.doom + 2);
  // Move roaming AI armies along roads (Total War living continent!)
  (gm.armies || []).forEach((army) => {
    const adj = getAdjacentCities(camp, army.holdingId);
    if (!adj.length) return;
    if (army.faction === "demonLord") {
      // Demon armies prefer moving west toward allied holdings
      const alliedAdj = adj.filter((id) => gm.cities[id] && gm.cities[id].faction !== "demonLord");
      const pick = alliedAdj.length
        ? alliedAdj[Math.floor(BaseEngine._rand(camp) * alliedAdj.length)]
        : adj[Math.floor(BaseEngine._rand(camp) * adj.length)];
      army.holdingId = pick;
      const target = gm.cities[pick];
      if (target && target.faction !== "demonLord" && !target.besieged && target.id !== gm.currentCityId && gm.day % 2 === 0) {
        target.besieged = true;
        target.siegeDay = gm.day;
        logChronicle(camp, `[침공 경보] ${army.name}이(가) ${target.name}(${target.region})을(를) 포위했다!`);
      }
    } else {
      // Allied AI armies patrol their faction's holdings or adjacent frontier
      const friendlyAdj = adj.filter((id) => gm.cities[id] && gm.cities[id].faction === army.faction);
      const pool = friendlyAdj.length ? friendlyAdj : adj.filter((id) => gm.cities[id] && gm.cities[id].faction !== "demonLord");
      if (pool.length) army.holdingId = pool[Math.floor(BaseEngine._rand(camp) * pool.length)];
    }
  });
  // Check existing sieges: fall if ignored for 5 days
  Object.values(gm.cities).forEach((c) => {
    if (c.besieged && gm.day - c.siegeDay >= 5) {
      c.besieged = false;
      const oldF = GAME_DATA.factions[c.faction]?.name || "";
      c.faction = "demonLord";
      gm.doom = Math.min(100, gm.doom + 8);
      logChronicle(camp, `[함락!] 구원받지 못한 ${c.name}(${oldF})이(가) 신마족 군단에 함락되었다! (침공도 +8)`);
    }
  });
}

function holdingAction(camp) {
  const gm = initGrandMap(camp);
  const c = gm.cities[gm.currentCityId];
  if (!c || c.faction === "demonLord") throw new Error("마족 점령지에서는 거점 행동을 할 수 없음");
  if (gm.day - (c.actionUsedDay || -99) < 3) throw new Error("이 지역 행동은 3일 후 다시 가능합니다.");
  c.actionUsedDay = gm.day;
  let msg = "";
  if (c.type === "village") {
    if (camp.crowns >= 20) { camp.crowns -= 20; camp.provisions = (camp.provisions || 0) + 25; msg = `${c.name}에서 군량 +25 보급 (-20 크라운).`; }
    else { camp.provisions = (camp.provisions || 0) + 12; msg = `${c.name} 주민들이 비상 군량 +12를 나누어 주었습니다.`; }
  } else if (c.type === "mine") {
    camp.crowns += 45;
    msg = `${c.name} 광산 호위 수당으로 +45 크라운을 확보했습니다.`;
  } else if (c.type === "market") {
    const cost = Math.min(camp.crowns, 15);
    camp.crowns -= cost;
    camp.intel = (camp.intel || 0) + 18;
    msg = `${c.name} 정보상에게서 대륙 첩보력 +18을 입수했습니다 (-${cost} 크라운).`;
  } else if (c.type === "abbey") {
    let cleansed = 0;
    camp.roster.forEach((m) => {
      m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.25));
      m.morale = Math.min(100, m.startMorale);
      const idx = m.deckList.findIndex((k) => BaseEngine.cardDef(k)?.kind === "curse");
      if (idx >= 0) { m.deckList.splice(idx, 1); cleansed++; }
    });
    msg = `${c.name} 성소의 축복으로 전원 체력 +25%, 사기 회복${cleansed ? `, 저주 ${cleansed}장 정화` : ""}.`;
  } else if (c.type === "ruin") {
    camp.intel = (camp.intel || 0) + 14;
    camp.crowns += 30;
    msg = `${c.name} 유적을 정찰해 첩보력 +14와 유물 +30 크라운을 회수했습니다.`;
  } else {
    camp.provisions = (camp.provisions || 0) + 10;
    camp.intel = (camp.intel || 0) + 8;
    msg = `${c.name} 수비대와 정보를 교환해 군량 +10, 첩보력 +8을 얻었습니다.`;
  }
  logChronicle(camp, `[지역 행동] ${msg}`);
  return { message: msg };
}

function lordScheme(camp, provinceId, actionType) {
  const gm = initGrandMap(camp);
  const prov = gm.provinces && gm.provinces[provinceId];
  if (!prov || !prov.lord) throw new Error("영주를 찾을 수 없음: " + provinceId);
  const lord = prov.lord;

  if (actionType === "sway") {
    if (camp.crowns < 30) throw new Error("크라운 부족 (30 필요)");
    camp.crowns -= 30;
    lord.opinion = clampRel((lord.opinion || 0) + 15);
    if (prov.faction !== "demonLord") adjustFactionRel(camp, prov.faction, 8, false);
    const msg = `${lord.name}의 환심을 샀습니다! 영주 호감 +15, 세력 우호 +8.`;
    logChronicle(camp, `[영주 회유] ${msg}`);
    return { message: msg };
  }
  if (actionType === "spy") {
    if (lord.secretKnown) throw new Error("이미 비밀을 파악한 영주입니다.");
    if ((camp.intel || 0) < 20) throw new Error("첩보력 부족 (20 필요)");
    camp.intel -= 20;
    lord.secretKnown = true;
    lord.hasHook = true;
    const msg = `[비밀 포착!] ${lord.name}의 약점(Hook)을 손에 넣었습니다: "${lord.secret}"`;
    logChronicle(camp, `[첩보 성공] ${msg}`);
    return { message: msg };
  }
  if (actionType === "useHook") {
    if (!lord.hasHook) throw new Error("이 영주에 대한 약점(Hook)이 없습니다.");
    lord.hasHook = false;
    lord.hookUsed = true;
    lord.opinion = clampRel((lord.opinion || 0) - 20);
    let msg = "";
    if (lord.hookReward === "crowns") {
      camp.crowns += 160;
      msg = `${lord.name}의 약점을 쥐고 군자금 +160 크라운을 강제 징수했습니다!`;
    } else if (lord.hookReward === "loot") {
      const items = rollAffixedLoot(camp, 2);
      msg = `${lord.name}을(를) 압박해 명장 장비 [${items.map((x) => x.name).join(", ")}]을(를) 받아냈습니다!`;
    } else if (lord.hookReward === "perks") {
      camp.roster.forEach((m) => { m.perkPoints = (m.perkPoints || 0) + 1; });
      msg = `${lord.name}에게서 비전 전술서를 받아내 용병단 전원 성좌 퍽 +1P!`;
    } else if (lord.hookReward === "provisions") {
      camp.provisions = (camp.provisions || 0) + 45;
      camp.crowns += 60;
      msg = `${lord.name}의 비밀 창고를 열어 군량 +45, 크라운 +60을 확보했습니다!`;
    } else if (lord.hookReward === "purify") {
      camp.roster.forEach((m) => { m.hp = m.maxHp; m.armor.head = m.maxArmor.head; m.armor.body = m.maxArmor.body; });
      camp.corruption = 0;
      msg = `${lord.name}을(를) 압박해 교단 최고위 정화 의식으로 전원 완치·타락 0 달성!`;
    } else if (lord.hookReward === "intel") {
      camp.intel = (camp.intel || 0) + 40;
      camp.crowns += 80;
      msg = `${lord.name}의 암시장 장부를 넘겨받아 첩보력 +40, 크라운 +80을 얻었습니다!`;
    } else {
      gm.doom = Math.max(0, gm.doom - 20);
      msg = `${lord.name}의 약점을 이용해 대마왕 침공도를 -20% 꺾었습니다!`;
    }
    logChronicle(camp, `[약점 행사] ${msg}`);
    return { message: msg };
  }
  throw new Error("알 수 없는 영주 모략: " + actionType);
}

function marchToCity(camp, targetCityId) {
  const gm = initGrandMap(camp);
  const adj = getAdjacentCities(camp, gm.currentCityId);
  if (!adj.includes(targetCityId)) throw new Error("인접한 거점으로만 행군할 수 있음: " + targetCityId);
  const city = gm.cities[targetCityId];
  if (!city) throw new Error("없는 거점: " + targetCityId);

  gm.day += 1;
  gm.currentCityId = targetCityId;
  gm.activeDilemma = null;
  camp.activeWorldEvent = null;
  camp.activeShrine = null;

  // Consume 3 provisions per day of march; if starving, lose 3 HP & 5 morale
  if ((camp.provisions || 0) >= 3) {
    camp.provisions -= 3;
    camp.roster.forEach((m) => {
      m.hp = Math.min(m.maxHp, m.hp + Math.max(2, Math.round(m.maxHp * 0.08)));
    });
  } else {
    camp.provisions = 0;
    camp.roster.forEach((m) => {
      m.hp = Math.max(1, m.hp - 3);
      m.morale = Math.max(25, m.morale - 5);
    });
    logChronicle(camp, `[군량 부족!] 식량이 바닥나 행군 중 병사들이 굶주리고 사기가 떨어졌습니다.`);
  }

  tickDemonInvasion(camp);

  // Marching into Demon Lord Citadel or occupied fortress → Battle!
  if (city.faction === "demonLord") {
    const isBoss = city.id === "abyssThrone";
    gm.activeContract = {
      id: `lib_${city.id}_${gm.day}`,
      title: isBoss ? "최종 결전 · 대마왕 아자르 토벌" : `[해방전] ${city.name} 탈환전`,
      faction: "valkra",
      cityId: city.id,
      isBoss,
      isLiberation: !isBoss,
      isElite: true,
      stageIdx: 2,
      crowns: isBoss ? 400 : 180,
      relGain: 20,
      rivalLoss: 0,
      doomReduce: isBoss ? 100 : 18
    };
    camp.stageIndex = 2;
    logChronicle(camp, `${city.name}에 진격! ${isBoss ? "대마왕 아자르와의 최후 결전" : "마족 점령지 탈환전"}이 벌어졌다.`);
    return { action: "battle", city, contract: gm.activeContract };
  }

  // Refresh local contracts
  city.contracts = generateCityContracts(camp, city);
  logChronicle(camp, `${city.name}(${GAME_DATA.factions[city.faction].name})에 도착했다.`);

  // Ancient Shrine city
  if (city.kind === "shrine" && !city.shrineUsedDay) {
    city.shrineUsedDay = gm.day;
    camp.activeShrine = { node: { name: city.name, region: city.region }, result: null };
    return { action: "shrine", city };
  }

  // Political Dilemma every 2 days (Three Kingdoms intrigue!)
  if (gm.day % 2 === 1) {
    let pool = (GAME_DATA.politicalDilemmas || []).filter((d) => !gm.seenDilemmas.includes(d.id));
    if (!pool.length) pool = GAME_DATA.politicalDilemmas || [];
    if (pool.length) {
      const dil = pool[Math.floor(BaseEngine._rand(camp) * pool.length)];
      gm.seenDilemmas.push(dil.id);
      gm.activeDilemma = { dilemma: dil, result: null };
      return { action: "dilemma", city, dilemma: dil };
    }
  }
  return { action: "city", city };
}

function resolvePoliticalDilemma(camp, choiceIdx) {
  const gm = initGrandMap(camp);
  if (!gm.activeDilemma || gm.activeDilemma.result) throw new Error("진행 중인 정치 딜레마가 없음");
  const ch = gm.activeDilemma.dilemma.choices[choiceIdx];
  if (!ch) throw new Error("잘못된 선택지: " + choiceIdx);
  if (ch.crowns) camp.crowns = Math.max(0, camp.crowns + ch.crowns);
  if (ch.doom) gm.doom = Math.max(0, Math.min(100, gm.doom + ch.doom));
  if (ch.rel) {
    Object.keys(ch.rel).forEach((fid) => adjustFactionRel(camp, fid, ch.rel[fid], false));
  }
  gm.activeDilemma.result = { label: ch.label, text: ch.result, rel: ch.rel || {}, crowns: ch.crowns || 0, doom: ch.doom || 0 };
  logChronicle(camp, `[정치 결단] ${gm.activeDilemma.dilemma.title} → "${ch.label}"`);
  return gm.activeDilemma.result;
}

function cityDiplomacy(camp, actionType, factionId) {
  const gm = initGrandMap(camp);
  const fState = gm.factions[factionId];
  const fDef = GAME_DATA.factions[factionId];
  if (!fState || !fDef || factionId === "demonLord") throw new Error("외교 대상 세력이 아님: " + factionId);

  if (actionType === "gift") {
    if (camp.crowns < 50) throw new Error("크라운 부족 (50 필요)");
    camp.crowns -= 50;
    adjustFactionRel(camp, factionId, 15, true);
    const msg = `${fDef.name}에 외교 선물(50 크라운)을 보냈습니다. 우호 +15 (경쟁 세력 견제 발생).`;
    logChronicle(camp, `[외교] ${msg}`);
    return { message: msg };
  }
  if (actionType === "mediate") {
    if (camp.crowns < 40) throw new Error("크라운 부족 (40 필요)");
    camp.crowns -= 40;
    adjustFactionRel(camp, factionId, 8, false);
    const rid = fDef.rivals && fDef.rivals[0];
    if (rid) adjustFactionRel(camp, rid, 8, false);
    const rName = rid ? GAME_DATA.factions[rid].name : "";
    const msg = `${fDef.name}과(와) ${rName} 사이의 정치 갈등을 중재했습니다! 양측 우호 +8.`;
    logChronicle(camp, `[외교 중재] ${msg}`);
    return { message: msg };
  }
  if (actionType === "requisition") {
    if (fState.rel < 35) throw new Error("우호도 35 이상 필요");
    if (gm.day - fState.lastReqDay < 4) throw new Error("4일 쿨타임 중");
    fState.lastReqDay = gm.day;
    adjustFactionRel(camp, factionId, -15, false);
    let msg = "";
    if (factionId === "valkra") {
      camp.crowns += 110;
      camp.roster.forEach((m) => { m.morale = m.startMorale; });
      msg = "발크라 왕실이 군자금 +110 크라운을 지원하고 전원 사기를 복구했습니다!";
    } else if (factionId === "arsen") {
      camp.roster.forEach((m) => {
        m.hp = m.maxHp; m.armor.head = m.maxArmor.head; m.armor.body = m.maxArmor.body;
        const idx = m.deckList.findIndex((k) => BaseEngine.cardDef(k)?.kind === "curse");
        if (idx >= 0) m.deckList.splice(idx, 1);
      });
      camp.corruption = Math.max(0, (camp.corruption || 0) - 1);
      msg = "성도 아르센 교단이 전원 완전 치유·갑옷 100% 수리·저주 정화를 베풀었습니다!";
    } else if (factionId === "kandol") {
      const items = rollAffixedLoot(camp, 2);
      msg = `칸돌 연맹 대장간이 명장 장비 [${items.map((x) => x.name).join(", ")}]을(를) 공여했습니다!`;
    } else if (factionId === "silvaren") {
      camp.roster.forEach((m) => { m.perkPoints = (m.perkPoints || 0) + 1; });
      msg = "실바렌 숲의 현자들이 용병단 전원에게 성좌 퍽 포인트 +1P를 전수했습니다!";
    }
    logChronicle(camp, `[동맹 지원] ${msg}`);
    return { message: msg };
  }
  throw new Error("알 수 없는 외교 행동: " + actionType);
}

function acceptCityContract(camp, contractIdx) {
  const gm = initGrandMap(camp);
  const city = gm.cities[gm.currentCityId];
  if (!city || !city.contracts || !city.contracts[contractIdx]) throw new Error("없는 의뢰");
  const ct = city.contracts[contractIdx];
  ct.cityId = city.id;
  gm.activeContract = ct;
  camp.stageIndex = Math.min(GAME_DATA.expedition.stages.length - 1, ct.stageIdx || 0);
  return { action: "battle", city, contract: ct };
}

function openCityCamp(camp) {
  initGrandMap(camp);
  camp.status = "camp";
  camp.currentEvent = null;
  camp.eventResult = null;
  camp.currentWhisper = null;
  camp.whisperResult = null;
  refreshCampServices(camp);
  return camp;
}

BaseEngine.initGrandMap = initGrandMap;
BaseEngine.getAdjacentCities = getAdjacentCities;
BaseEngine.adjustFactionRel = adjustFactionRel;
BaseEngine.marchToCity = marchToCity;
BaseEngine.resolvePoliticalDilemma = resolvePoliticalDilemma;
BaseEngine.cityDiplomacy = cityDiplomacy;
BaseEngine.acceptCityContract = acceptCityContract;
BaseEngine.openCityCamp = openCityCamp;
BaseEngine.holdingAction = holdingAction;
BaseEngine.lordScheme = lordScheme;

BaseEngine.createCampaign = function (opts) {
  const camp = origCreateCamp(opts);
  camp.difficulty = (opts && opts.difficulty && GAME_DATA.difficulties[opts.difficulty]) ? opts.difficulty : "normal";
  camp.customItems = {};
  buildWorldMap(camp);
  initGrandMap(camp);
  return camp;
};

BaseEngine.startStageBattle = function (camp, opts) {
  hydrateCustomItems(camp);
  const st = origStartStage(camp, opts);
  const wNode = camp && camp.activeWorldNode;
  const ct = camp && camp.grandMap && camp.grandMap.activeContract;
  if (ct) st.stageName = ct.title;
  else if (wNode) st.stageName = `${wNode.name} (${wNode.region})`;
  const diff = GAME_DATA.difficulties[(camp && camp.difficulty) || "normal"] || GAME_DATA.difficulties.normal;
  st.difficulty = diff.key;
  if (diff && diff.key !== "normal") {
    st.units.forEach((u) => {
      if (u.side === "enemy") {
        u.maxHp = Math.round(u.maxHp * diff.hpMult);
        u.hp = u.maxHp;
        u.accuracy += diff.accAdd;
        if (diff.defAdd) {
          u.nodeBonuses = Object.assign({ defBonus: 0, accBonus: 0, critBonus: 0, dmgPct: 0 }, u.nodeBonuses || {});
          u.nodeBonuses.defBonus += diff.defAdd;
        }
      }
    });
  }
  const forceElite = (wNode && wNode.type === "elite") || (ct && (ct.isElite || ct.isBoss));
  assignEliteAffixes(st, forceElite && diff.key === "normal" ? "veteran" : diff.key);
  return st;
};

BaseEngine.finishStageBattle = function (camp, battleState) {
  const prevStageIdx = camp.stageIndex;
  const wNode = camp && camp.activeWorldNode;
  const ct = camp && camp.grandMap && camp.grandMap.activeContract;
  const summary = origFinishStage(camp, battleState);
  const diff = GAME_DATA.difficulties[(camp && camp.difficulty) || "normal"] || GAME_DATA.difficulties.normal;
  if (battleState.winner === "ally" && camp.roster.length > 0) {
    if (diff.crownMult && diff.crownMult !== 1) {
      const bonus = Math.round(summary.crownsGain * (diff.crownMult - 1));
      camp.crowns += bonus;
      summary.crownsGain += bonus;
    }
    if (wNode && wNode.type === "elite") {
      camp.crowns += 60;
      summary.crownsGain += 60;
    }
    if (ct) {
      const gm = camp.grandMap;
      if (ct.relGain && ct.faction) adjustFactionRel(camp, ct.faction, ct.relGain, false);
      if (ct.rivalLoss && ct.faction) {
        const rid = GAME_DATA.factions[ct.faction]?.rivals?.[0];
        if (rid) adjustFactionRel(camp, rid, -ct.rivalLoss, false);
      }
      if (ct.doomReduce) gm.doom = Math.max(0, gm.doom - ct.doomReduce);
      const city = ct.cityId && gm.cities[ct.cityId];
      if (city) {
        if (ct.isSiege) {
          city.besieged = false;
          logChronicle(camp, `[구원 성공!] ${city.name} 공성 방어 성공! 신마족 선봉을 격퇴했다.`);
        } else if (ct.isLiberation) {
          city.faction = "valkra";
          city.besieged = false;
          city.contracts = generateCityContracts(camp, city);
          logChronicle(camp, `[거점 탈환!] ${city.name}을(를) 마족으로부터 해방했다! (침공도 -${ct.doomReduce})`);
        } else {
          city.contracts = (city.contracts || []).filter((x) => x.id !== ct.id);
          logChronicle(camp, `[의뢰 완수] ${ct.title} 성공.`);
        }
      }
      gm.activeContract = null;
      camp.status = ct.isBoss ? "victory" : "worldmap";
    } else if (wNode) {
      camp.status = wNode.type === "boss" ? "victory" : "worldmap";
    }
    const loot = rollAffixedLoot(camp, ((wNode && wNode.type === "elite") || (ct && ct.isElite)) ? 2 : prevStageIdx);
    summary.loot = loot.map((it) => ({ id: it.id, name: it.name, rarity: it.rarity, desc: it.desc, slot: it.slot }));
  } else {
    summary.loot = [];
  }
  return summary;
};

export const Engine = BaseEngine;
export default Engine;
