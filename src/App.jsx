import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Volume2, VolumeX, Users, Home } from "lucide-react";
import { Engine } from "./engine/engine.js";
import { GAME_DATA } from "./data/gameData.js";
import { playSfx, isSfxEnabled, setSfxEnabled } from "./audio/sfx.js";
import { saveCampaign as writeCampaign, loadCampaign } from "./engine/storage.js";
import { restoreWorld } from "./sim/worldSave.js";
import PixiBattlefield from "./battle/PixiBattlefield.jsx";
import TitleScreen from "./ui/TitleScreen.jsx";
import CharacterSheet from "./ui/CharacterSheet.jsx";
import CampSanctuary from "./ui/CampSanctuary.jsx";
import LevelUpModal from "./ui/LevelUpModal.jsx";
import CodexModal from "./ui/CodexModal.jsx";
import GrandContinentScreen from "./ui/GrandContinentScreen.jsx";
import { createWorld } from "./sim/simulation.js";
import { STARTING_HEROES } from "./sim/bookmarks.js";
import { applyPostBattleFmGrowth } from "./sim/mercenaryOps.js";
import { preloadCodexRuntime, rollCodexBattleEvent, rollCodexLootItem, rollCodexDungeonBoss, rollCodexInjury } from "./engine/codexRuntime.js";
import { CardArtIcon, AffixIcon, IntentIcon, UI_ICONS } from "./ui/GameIcons.jsx";

const SPEEDS = [1, 2, 4];

function formatEventLine(S, ev) {
  const nm = (id) => Engine.unitById(S, id)?.name || id;
  if (ev.t === "start") return { cls: "round", text: `${S.stageName || "전투"} 시작 (시드 ${ev.seed})` };
  if (ev.t === "round") return { cls: "round", text: `— 제 ${ev.round} 라운드 —` };
  if (ev.t === "command") return { cls: "crit", text: `[지휘] ${nm(ev.u)} 「${ev.name}」${ev.target ? ` → ${nm(ev.target)}` : ""}` };
  if (ev.t === "classAction") return { cls: "sys", text: `[직업] ${nm(ev.u)} 「${ev.name}」` };
  if (ev.t === "attack") {
    const cName = ev.card ? `「${Engine.cardDef(ev.card)?.name}」 ` : "";
    const out = { crit: "치명타!", hit: "명중", graze: "스침", miss: "빗나감", fumble: "대실패" }[ev.outcome];
    return { cls: ev.outcome === "crit" ? "crit" : "", text: `${nm(ev.a)} → ${nm(ev.d)} ${cName}${out} (-${ev.hpDmg}${ev.armorDmg ? `/갑옷-${ev.armorDmg}` : ""})` };
  }
  if (ev.t === "heal") return { cls: "sys", text: `${nm(ev.u)} ${ev.affix === "vampiric" ? "[흡혈] " : ""}체력 +${ev.heal} 회복` };
  if (ev.t === "affixDmg") return { cls: "break", text: `[${ev.affix === "fireEnchanted" ? "화염강화" : ev.affix === "counterRiposte" ? "반격 가시" : "가시 반사"}] ${nm(ev.u)} 피해 -${ev.dmg}` };
  if (ev.t === "perkTrigger") return { cls: "crit", text: `[성좌 퍽] ${nm(ev.u)} ${ev.name}!` };
  if (ev.t === "death") return { cls: "break", text: `${nm(ev.u)} 쓰러짐!` };
  if (ev.t === "leaderDown") return { cls: "break", text: `지휘관 격파! 적 진영 대동요!` };
  if (ev.t === "break") return { cls: "break", text: `${nm(ev.u)} 사기 붕괴 [${ev.status === "frenzy" ? "광란" : "도주"}]` };
  if (ev.t === "over") return { cls: "round", text: ev.winner === "ally" ? "— 전투 승리 —" : "— 패배 —" };
  return null;
}

export default function App() {
  const [screen, setScreen] = useState("title"); // title | worldmap | battle
  const [camp, setCamp] = useState(null);
  const [simWorld, setSimWorld] = useState(null);
  const worldRef = useRef(null);
  const campRef = useRef(null);
  const lastSaveRef = useRef(0);
  const [battle, setBattle] = useState(null);
  const [ver, setVer] = useState(0);
  const [cursor, setCursor] = useState(null);
  const [selCard, setSelCard] = useState(null);
  const [selCmd, setSelCmd] = useState(null);
  const [hoverAP, setHoverAP] = useState(0);
  const [lastEvents, setLastEvents] = useState([]);
  const [logs, setLogs] = useState([]);
  const [auto, setAuto] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [sfx, setSfx] = useState(isSfxEnabled());
  const [modal, setModal] = useState(null); // null | { type: "sheet"|"camp"|"levelup"|"result"|"codex", ... }
  const [pendingBattle, setPendingBattle] = useState(null);
  const [battleBanner, setBattleBanner] = useState(null);
  const battleRecordedRef = useRef(false);
  const lastAmbushRoundRef = useRef(0);
  const aiTimerRef = useRef(null);

  // Preload the 23,355 Codex assets once into live runtime pools (ambushes, loot, bosses, injuries)
  useEffect(() => {
    preloadCodexRuntime();
  }, []);

  const saveCampaign = useCallback((c) => {
    campRef.current = c;
    lastSaveRef.current = Date.now();
    writeCampaign(c, worldRef.current);
  }, []);
  // 하루가 흐를 때마다 저장하면 무거우므로 2초에 한 번만 저장하고, 창을 닫을 때 마저 저장한다.
  const saveOnTick = useCallback((c) => {
    campRef.current = c;
    if (Date.now() - lastSaveRef.current >= 2000) saveCampaign(c);
  }, [saveCampaign]);
  useEffect(() => {
    const flush = () => { if (campRef.current && worldRef.current) saveCampaign(campRef.current); };
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [saveCampaign]);

  const saved = useMemo(() => (screen === "title" ? loadCampaign() : null), [screen]);
  const saveMeta = saved
    ? `${GAME_DATA.difficulties[saved.camp.difficulty || "normal"]?.name || "일반"} · ${saved.camp.stageIndex + 1}전 · ${saved.camp.roster?.length || 0}명`
    : "";

  const startStage = useCallback((c, autoMode = auto) => {
    clearTimeout(aiTimerRef.current);
    battleRecordedRef.current = false;
    const st = Engine.startStageBattle(c, { control: { ally: autoMode ? "ai" : "human", enemy: "ai" } });
    setBattle(st);
    setLogs(st.log.map((ev) => formatEventLine(st, ev)).filter(Boolean));
    setLastEvents([]);
    setSelCard(null);
    setSelCmd(null);
    const activeU = Engine.active(st);
    setCursor(activeU ? { col: activeU.col, row: activeU.row } : null);
    setVer((v) => v + 1);
    saveCampaign(c);
  }, [auto]);

  const handleStartNew = (difficulty, bookmarkId = "dawn_360", heroId = null) => {
    const c = Engine.createCampaign({ difficulty });
    const w = createWorld({ seed: c.seed, bookmarkId });
    const pool = STARTING_HEROES[bookmarkId] || STARTING_HEROES.dawn_360;
    const hero = pool.find((h) => h.id === heroId) || pool[0];
    const startFac = w.factions[hero.startFactionId];
    const startCountyId = startFac?.capitalCountyId || Object.keys(w.counties)[0];

    c.bookmarkId = bookmarkId;
    c.playerHero = hero;
    if (c.roster && c.roster[0]) {
      c.roster[0].name = hero.name;
      c.roster[0].role = hero.role;
      c.roster[0].portrait = hero.portrait;
      // Starting squad size reflects the chosen hero's situational difficulty (3..6 companions!)
      const targetSize = Math.max(2, Math.min(c.roster.length, hero.startRosterSize || 4));
      c.roster = c.roster.slice(0, targetSize);
    }
    c.playerCountyId = startCountyId;
    c.playerHeldCounties = hero.isLanded ? [startCountyId] : [];
    c.crowns = hero.bonus.crowns;
    c.provisions = hero.bonus.provisions;
    c.intel = hero.bonus.intel;
    c.renown = hero.bonus.renown;

    if (hero.isLanded && w.counties[startCountyId]) {
      const lord = w.characters[w.counties[startCountyId].holderId];
      if (lord) {
        lord.name = hero.name;
        lord.traits = hero.traits || lord.traits;
      }
      w.chronicle.unshift({
        day: w.day, year: w.year, month: w.month,
        text: `[출정] ${hero.epithet} ${hero.name}이(가) ${w.counties[startCountyId].name} 영지의 영주로 대륙사를 열었다.`
      });
    } else if (w.counties[startCountyId]) {
      w.chronicle.unshift({
        day: w.day, year: w.year, month: w.month,
        text: `[출정] ${hero.epithet} ${hero.name}이(가) ${w.counties[startCountyId].name}에서 용병단을 일으켰다.`
      });
    }

    setCamp(c);
    setSimWorld(w);
    worldRef.current = w;
    setBattle(null);
    setScreen("worldmap");
    setModal(null);
    saveCampaign(c);
    playSfx("command");
  };

  const handleContinue = () => {
    if (!saved?.camp) return;
    const c = saved.camp;
    Engine.hydrateCustomItems(c);
    const w = restoreWorld(saved.world, { seed: c.seed || 1001, bookmarkId: c.bookmarkId || "dawn_360" });
    if (!c.playerCountyId || !w.counties[c.playerCountyId]) c.playerCountyId = Object.keys(w.counties)[0];
    setCamp(c);
    setSimWorld(w);
    worldRef.current = w;
    campRef.current = c;
    setScreen("worldmap");
    setModal(c.status === "camp" ? { type: "camp" } : null);
  };

  const launchPreparedBattle = (prep) => {
    if (!camp || !prep) return;
    camp.stageIndex = prep.stageIdx;
    camp.activeWorldNode = prep.node;
    setBattleBanner(
      prep.isDungeon && prep.bossInfo
        ? { badge: `던전 토벌 · 위험도 ${prep.siteDanger}`, title: `${prep.siteName} — 보스 「${prep.bossInfo.name}」`, desc: `고유기: ${prep.bossInfo.signatureSkill}` }
        : null
    );
    lastAmbushRoundRef.current = 0;
    setPendingBattle(null);
    setScreen("battle");
    setModal(null);
    startStage(camp, auto);
  };

  const handleStartTacticalFromCounty = (county, battleOpts = {}) => {
    if (!camp || !county) return;
    const f = simWorld?.factions[county.factionId];
    const isDungeon = !!battleOpts.isDungeon;
    const site = battleOpts.site || null;
    const biome = isDungeon
      ? "dungeon"
      : county.besiegedByArmyId
      ? "siege"
      : f?.group === "demon" || county.terrain === "wasteland"
      ? "demon"
      : f?.group === "elf" || county.terrain === "forest"
      ? "elf"
      : f?.group === "dwarf" || county.terrain === "mountain" || county.terrain === "hills"
      ? "dwarf"
      : "plains";
    const biomeBg =
      biome === "demon" || biome === "dungeon"
        ? "./ui/bg-demon.jpg"
        : biome === "elf"
        ? "./ui/bg-elf.jpg"
        : biome === "dwarf" || biome === "siege"
        ? "./ui/bg-dwarf.jpg"
        : "./ui/camp-bg.jpg";
    const bossInfo = isDungeon
      ? rollCodexDungeonBoss((camp.seed || 1001) + (simWorld?.day || 1) * 37, biome, site?.danger || 2)
      : null;
    const stageIdx = isDungeon ? Math.min(2, Math.max(0, (site?.danger || 2) - 1)) : f?.group === "demon" ? 2 : county.development >= 12 ? 1 : 0;
    const avgLvl = (camp.roster || []).slice(0, 6).reduce((a, m) => a + (m.level || 1), 0) / Math.max(1, Math.min(6, (camp.roster || []).length));
    const threatScore = stageIdx + (isDungeon ? 0.5 : 0) - (avgLvl - 1) * 0.45;
    const threat =
      threatScore <= 0.3
        ? { label: "우세 · 초반 권장", color: "#6ee09a", bg: "rgba(56, 168, 102, 0.18)" }
        : threatScore <= 1.2
        ? { label: "접전 · 전술 주의", color: "#f6cf74", bg: "rgba(218, 178, 86, 0.2)" }
        : threatScore <= 2.0
        ? { label: "위험 · 정예 대비 필요", color: "#ff9e64", bg: "rgba(224, 122, 62, 0.22)" }
        : { label: "극도로 위험 · 육성 후 도전 권장", color: "#ff7a88", bg: "rgba(214, 62, 78, 0.25)" };

    const node = {
      id: county.id,
      name: county.name,
      region: simWorld?.duchies[county.duchyId]?.name || "",
      type: isDungeon ? "dungeon" : f?.group === "demon" ? "elite" : "battle",
      stageIdx,
      biome,
      biomeBg,
      isDungeon,
      siteId: site?.id || null,
      siteName: site?.name || null,
      siteDanger: site?.danger || 1,
      siteRewardGold: site?.rewardGold || 200,
      siteRewardRenown: site?.rewardRenown || 25,
      bossName: bossInfo?.name || null,
      seedOffset: ((simWorld?.day || 1) * 131 + (county.x || 17)) >>> 0,
    };

    setPendingBattle({
      countyName: county.name,
      factionName: f?.name || "중립 영지",
      besieged: !!county.besiegedByArmyId,
      isDungeon,
      siteName: site?.name || null,
      siteDanger: site?.danger || 1,
      biome,
      biomeBg,
      stageIdx,
      bossInfo,
      threat,
      estEnemies: stageIdx === 0 ? "6~8명" : stageIdx === 1 ? "8~9명 (정예 포함)" : "9~10명 (심연 정예·지휘관)",
      node,
    });
  };

  const applyBattleAction = useCallback((action) => {
    if (!battle || battle.over) return;
    let evs = [];
    try {
      evs = Engine.applyAction(battle, action);
    } catch {
      return;
    }
    setSelCard(null);
    setSelCmd(null);
    setLastEvents(evs);

    // Sound feedback
    let played = false;
    evs.forEach((ev) => {
      if (played) return;
      if (ev.t === "attack") {
        if (ev.aoe) { playSfx("aoe"); played = true; }
        else if (ev.killed) { playSfx("death"); played = true; }
        else if (ev.outcome === "crit") { playSfx("crit"); played = true; }
        else if (ev.outcome === "hit" || ev.outcome === "graze") { playSfx("hit"); played = true; }
      } else if (ev.t === "heal") { playSfx("heal"); played = true; }
      else if (ev.t === "command") { playSfx("command"); played = true; }
    });

    const newLines = evs.map((ev) => formatEventLine(battle, ev)).filter(Boolean);

    // Mid-battle Codex Surprise / Ambush / Weather Event (from 489 battle-events-ambushes pool!)
    const roundEv = evs.find((e) => e.t === "round");
    if (roundEv && (roundEv.round === 2 || roundEv.round === 4) && lastAmbushRoundRef.current < roundEv.round && !battle.over) {
      lastAmbushRoundRef.current = roundEv.round;
      const amb = rollCodexBattleEvent(battle.seed, battle.biome, roundEv.round);
      if (amb) {
        if (amb.mechType === "ally_rally") {
          battle.units.forEach((u) => { if (u.side === "ally" && u.alive) u.morale = Math.min(100, (u.morale || 70) + 8); });
        } else if (amb.mechType === "enemy_shock") {
          battle.units.forEach((u) => { if (u.side === "enemy" && u.alive) u.morale = Math.max(10, (u.morale || 70) - 10); });
        } else if (amb.mechType === "ambush_chip") {
          battle.units.forEach((u) => {
            if (!u.alive) return;
            u.hp = Math.max(1, u.hp - (u.side === "enemy" ? 6 : 4));
          });
        } else if (amb.mechType === "ap_surge") {
          battle.units.forEach((u) => { if (u.side === "ally" && u.alive) u.fatigue = Math.max(0, (u.fatigue || 0) - 4); });
        }
        setBattleBanner({ badge: `⚡ ${amb.group}`, title: amb.title, desc: `${amb.summary} — ${amb.effect}` });
        newLines.push({ cls: "crit", text: `⚡ [전장 돌발] ${amb.title}: ${amb.summary}` });
      }
    }

    if (newLines.length) setLogs((prev) => [...prev, ...newLines].slice(-180));

    if (battle.over && camp && !battleRecordedRef.current) {
      Engine.finishStageBattle(camp, battle);
      const extraLogs = [];
      const fmGrew = applyPostBattleFmGrowth(camp, battle.stageName || "야전");
      if (fmGrew.length) {
        fmGrew.forEach((t) => extraLogs.push({ cls: "crit", text: `📈 [실전 성장] ${t}` }));
      }
      // Codex Loot Drops & Dungeon Completion Hoard!
      if (battle.winner === "ally") {
        const dropCount = battle.isDungeon ? 2 : 1;
        for (let di = 0; di < dropCount; di++) {
          const dropped = rollCodexLootItem(camp, (battle.seed || 1) + di * 97 + (simWorld?.day || 1), {
            isDungeon: battle.isDungeon,
            minDanger: battle.siteDanger || 1,
          });
          if (dropped) {
            extraLogs.push({ cls: "crit", text: `💎 [전리품 획득] [${dropped.codexRarityLabel}] ${dropped.name} (${dropped.slot}) — 캐릭터 시트에서 장착 가능!` });
          }
        }
        if (battle.isDungeon && battle.siteId && simWorld?.sites) {
          const stSite = simWorld.sites.find((s) => s.id === battle.siteId);
          if (stSite) stSite.cleared = true;
          const bonusG = camp.activeWorldNode?.siteRewardGold || 240;
          const bonusR = camp.activeWorldNode?.siteRewardRenown || 30;
          camp.crowns += bonusG;
          camp.renown = (camp.renown || 60) + bonusR;
          extraLogs.push({ cls: "round", text: `🏆 [던전 정복!] ${battle.siteName} 완전 토벌! 보물 상자 +${bonusG}G · 명성 +${bonusR}` });
          if (simWorld.chronicle) {
            simWorld.chronicle.unshift({
              day: simWorld.day, year: simWorld.year, month: simWorld.month,
              text: `[던전 정복] 플레이어 용병단이 '${battle.siteName}' 던전 보스를 격파하고 고대 전리품을 손에 넣었다!`,
            });
          }
        }
        // Real World <-> Battle Consequences: lift siege & shatter enemy armies stationed at this county!
        const cId = camp.activeWorldNode?.id;
        const cObj = cId && simWorld?.counties?.[cId];
        if (cObj && cObj.besiegedByArmyId) {
          const siegeArmy = simWorld.armies?.find((a) => a.id === cObj.besiegedByArmyId);
          if (siegeArmy) siegeArmy.strength = Math.max(25, Math.round(siegeArmy.strength * 0.45));
          cObj.besiegedByArmyId = null;
          cObj.siegeProgress = 0;
          camp.renown = (camp.renown || 60) + 25;
          extraLogs.push({ cls: "round", text: `[공성 해방!] ${cObj.name}의 포위를 격파했습니다! (명성 +25 · 적 공성군 병력 반토막)` });
          if (simWorld.chronicle) {
            simWorld.chronicle.unshift({
              day: simWorld.day, year: simWorld.year, month: simWorld.month,
              text: `[구원전] 플레이어 용병단이 특공으로 ${cObj.name}의 공성 포위를 깨뜨렸다!`,
            });
          }
        }
      }
      // Roll Codex Injury flavor if any ally ended critically wounded
      const wounded = battle.units.find((u) => u.side === "ally" && u.alive && u.hp < u.maxHp * 0.35);
      if (wounded) {
        const inj = rollCodexInjury((battle.seed || 1) + wounded.hp * 13);
        if (inj) {
          extraLogs.push({ cls: "break", text: `🩹 [전투 중상] ${wounded.name}: 「${inj.name}」 (${inj.effect})` });
        }
      }
      if (extraLogs.length) setLogs((prev) => [...prev, ...extraLogs].slice(-180));
      battleRecordedRef.current = true;
      saveCampaign(camp);
      setModal({ type: "result" });
    }
    setVer((v) => v + 1);
  }, [battle, camp]);

  // AI Turn Loop
  useEffect(() => {
    clearTimeout(aiTimerRef.current);
    if (screen !== "battle" || !battle || battle.over || modal) return;
    const u = Engine.active(battle);
    if (!u || !Engine.isAIControlled(battle, u)) return;
    aiTimerRef.current = setTimeout(() => {
      if (!battle || battle.over) return;
      const curU = Engine.active(battle);
      if (!curU || !Engine.isAIControlled(battle, curU)) return;
      applyBattleAction(Engine.aiPlan(battle, curU));
    }, Math.round(440 / SPEEDS[speedIdx]));
    return () => clearTimeout(aiTimerRef.current);
  }, [screen, battle, ver, modal, speedIdx, applyBattleAction]);

  // Sync live battle unit when Character Sheet changes perks/gear
  const syncMercToBattle = useCallback((mercId) => {
    if (!camp) return;
    saveCampaign(camp);
    if (!battle || battle.over) return;
    const m = camp.roster.find((x) => x.id === mercId);
    const u = battle.units.find((x) => x.mercId === mercId && x.alive);
    if (!m || !u) return;
    u.perks = m.perks.slice();
    u.perkNodes = (m.perkNodes || ["n0"]).slice();
    u.perkEffects = (m.perkEffects || []).slice();
    u.nodeBonuses = Object.assign({ defBonus: 0, accBonus: 0, critBonus: 0, dmgPct: 0, weaponDmgAdd: 0, pierceAdd: 0, critMultAdd: 0, extraDraw: 0, extraCmdUse: 0 }, m.nodeBonuses || {});
    u.accuracy = m.accuracy;
    u.evasion = m.evasion;
    u.gear = Object.assign({}, m.gear);
    u.weight = m.weight;
    u.maxArmor = { head: m.maxArmor.head, body: m.maxArmor.body };
    u.armor.head = Math.min(u.maxArmor.head, m.armor.head);
    u.armor.body = Math.min(u.maxArmor.body, m.armor.body);
    const dHp = m.maxHp - u.maxHp;
    u.maxHp = m.maxHp;
    if (dHp > 0) u.hp = Math.min(u.maxHp, u.hp + dHp);
    u.maxFatigue = m.maxFatigue;
    u.initiative = m.initiative;
    u.synergy = Engine.computeUnitSynergies(battle.units.filter((x) => x.side === "ally"), u);
    setVer((v) => v + 1);
  }, [camp, battle]);

  const activeU = battle ? Engine.active(battle) : null;
  const humanU = battle && activeU && !battle.over && !Engine.isAIControlled(battle, activeU) ? activeU : null;

  const handleHexClick = useCallback((h) => {
    setCursor(h);
    if (!humanU || !battle) return;
    const t = Engine.unitAt(battle, h.col, h.row);
    if (selCmd) {
      if (t && Engine.canCommandSkill(battle, humanU, selCmd, t.id)) {
        applyBattleAction({ type: "command", unitId: humanU.id, skill: selCmd, targetId: t.id });
      }
      return;
    }
    if (t && t.side !== humanU.side) {
      if (selCard && Engine.canAttack(battle, humanU, t, null, null, selCard)) {
        applyBattleAction({ type: "card", unitId: humanU.id, card: selCard, targetId: t.id });
      } else if (!selCard && Engine.canAttack(battle, humanU, t)) {
        applyBattleAction({ type: "attack", unitId: humanU.id, targetId: t.id });
      }
      return;
    }
    const reach = Engine.reachable(battle, humanU);
    if (reach[Engine.key(h.col, h.row)]) {
      applyBattleAction({ type: "move", unitId: humanU.id, col: h.col, row: h.row });
    }
  }, [humanU, battle, selCmd, selCard, applyBattleAction]);

  const useCard = useCallback((idx) => {
    if (!humanU || !battle) return;
    const k = humanU.deck.hand[idx];
    if (!k) return;
    const c = Engine.cardDef(k);
    playSfx("card");
    if (c.kind === "attack") {
      setSelCmd(null);
      setSelCard((prev) => (prev === k ? null : k));
    } else if (c.kind === "buff" && Engine.canPlayBuff(humanU, k)) {
      applyBattleAction({ type: "card", unitId: humanU.id, card: k });
    } else if (c.kind === "curse" && Engine.canDiscardCurse(humanU, k)) {
      applyBattleAction({ type: "discard", unitId: humanU.id, card: k });
    }
  }, [humanU, battle, applyBattleAction]);

  const triggerCmd = useCallback((ck) => {
    if (!humanU || !battle || !Engine.canCommandSkill(battle, humanU, ck)) return;
    const cmd = GAME_DATA.commandSkills[ck];
    playSfx("card");
    if (cmd.target === "aura") applyBattleAction({ type: "command", unitId: humanU.id, skill: ck });
    else { setSelCard(null); setSelCmd((prev) => (prev === ck ? null : ck)); }
  }, [humanU, battle, applyBattleAction]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (screen === "title") return;
      const k = e.key;
      if (modal) {
        if (k === "Escape" && modal.type !== "camp" && modal.type !== "result") setModal(null);
        return;
      }
      if (k === "m" || k === "M") {
        setModal({ type: "sheet", mercId: camp?.roster[0]?.id, tab: "perks", fromCamp: false });
        return;
      }
      if (screen !== "battle") return;
      if (k === "e" || k === "E") humanU && applyBattleAction({ type: "end", unitId: humanU.id });
      else if (k === "g" || k === "G") humanU && humanU.ap >= 3 && applyBattleAction({ type: "defend", unitId: humanU.id });
      else if (k === "q" || k === "Q") humanU && Engine.canClassAction(humanU) && applyBattleAction({ type: "classAction", unitId: humanU.id });
      else if (k === "z" || k === "Z") humanU && triggerCmd(humanU.tier === "hero" ? "redeploy" : "tacticalAssist");
      else if (k === "x" || k === "X") humanU && humanU.tier === "hero" && triggerCmd("focusFire");
      else if (k >= "1" && k <= "5") useCard(+k - 1);
      else if (k === "Escape") { setSelCmd(null); setSelCard(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, modal, camp, humanU, applyBattleAction, triggerCmd, useCard]);

  if (screen === "title") {
    return (
      <>
        <TitleScreen
          hasSave={!!saved?.camp}
          saveMeta={saveMeta}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          onOpenCodex={() => setModal({ type: "codex" })}
        />
        {modal?.type === "codex" && <CodexModal onClose={() => setModal(null)} />}
      </>
    );
  }

  if (screen === "worldmap" && camp && simWorld) {
    return (
      <>
        <GrandContinentScreen
          camp={camp}
          world={simWorld}
          version={ver}
          onWorldTick={() => { saveOnTick(camp); setVer((v) => v + 1); }}
          onStartTacticalBattle={handleStartTacticalFromCounty}
          onOpenCamp={() => { Engine.openCityCamp(camp); saveCampaign(camp); setModal({ type: "camp" }); setVer((v) => v + 1); }}
          onOpenSheet={(mercId, tab) => setModal({ type: "sheet", mercId, tab, fromCamp: false })}
          onOpenCodex={() => setModal({ type: "codex" })}
          onGoTitle={() => setScreen("title")}
        />
        {pendingBattle && (
          <div className="modal-bg" onClick={() => setPendingBattle(null)}>
            <div className="modal" style={{ maxWidth: 480, padding: 0, overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
              <div
                style={{
                  height: 118,
                  backgroundImage: `linear-gradient(180deg, rgba(10,12,18,0.22) 0%, rgba(13,17,26,0.96) 100%), url("${pendingBattle.biomeBg}")`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  padding: "14px 18px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "flex-end",
                  borderBottom: "1px solid rgba(212,175,98,0.35)",
                }}
              >
                <div style={{ fontSize: 11, color: "#e8c470", fontWeight: 800, letterSpacing: "0.06em" }}>
                  {pendingBattle.isDungeon ? `던전 정찰 보고 · 위험도 ${pendingBattle.siteDanger}` : pendingBattle.besieged ? "공성 해방 특공전" : "전술 교전 정찰 보고"}
                </div>
                <h2 style={{ margin: "3px 0 0", fontSize: 19, color: "#fff5df" }}>
                  {pendingBattle.isDungeon ? pendingBattle.siteName : `${pendingBattle.countyName} 전장`}
                </h2>
              </div>
              <div style={{ padding: "14px 18px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
                <div
                  style={{
                    padding: "9px 12px",
                    borderRadius: 8,
                    background: pendingBattle.threat.bg,
                    border: `1px solid ${pendingBattle.threat.color}`,
                    color: pendingBattle.threat.color,
                    fontWeight: 800,
                    fontSize: 13,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span>예상 위험도</span>
                  <span>{pendingBattle.threat.label}</span>
                </div>
                <div className="stats" style={{ margin: 0 }}>
                  <div className="stat"><span>예상 적군</span><b>{pendingBattle.estEnemies}</b></div>
                  <div className="stat"><span>소속 세력</span><b>{pendingBattle.factionName}</b></div>
                  <div className="stat"><span>출전 아군</span><b>{(camp?.roster || []).slice(0, 6).length}명</b></div>
                  <div className="stat"><span>보상</span><b>{pendingBattle.isDungeon ? `장비 2개 + ${pendingBattle.node.siteRewardGold}G` : "도감 장비 1개 + 경험치"}</b></div>
                </div>
                {pendingBattle.bossInfo && (
                  <div style={{ fontSize: 12, color: "#f3c76b", background: "rgba(255,190,85,0.08)", padding: "8px 10px", borderRadius: 7, border: "1px solid rgba(235,188,96,0.28)" }}>
                    <b>던전 보스:</b> {pendingBattle.bossInfo.name}
                    <div style={{ color: "#cbd6e8", marginTop: 2, fontSize: 11.5 }}>{pendingBattle.bossInfo.signatureSkill}</div>
                  </div>
                )}
                {pendingBattle.besieged && (
                  <div style={{ fontSize: 12, color: "#7be8a8", background: "rgba(62,180,112,0.12)", padding: "7px 10px", borderRadius: 7 }}>
                    승리 시 <b>{pendingBattle.countyName}의 공성 포위를 즉시 해방</b>하고 명성 +25를 얻습니다.
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                  <button className="btn primary" style={{ flex: 1, padding: "10px 14px", fontWeight: 800 }} onClick={() => launchPreparedBattle(pendingBattle)}>
                    전투 돌입
                  </button>
                  <button className="btn" style={{ padding: "10px 16px" }} onClick={() => setPendingBattle(null)}>
                    퇴각 (회피)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {modal?.type === "camp" && (
          <CampSanctuary
            camp={camp}
            returnToMap
            onMutate={() => { saveCampaign(camp); setVer((v) => v + 1); }}
            onOpenSheet={(mercId, tab) => setModal({ type: "sheet", mercId, tab, fromCamp: true })}
            onOpenLevelUp={(mercId) => setModal({ type: "levelup", mercId })}
            onStartNextStage={() => { camp.status = "worldmap"; saveCampaign(camp); setModal(null); setVer((v) => v + 1); }}
          />
        )}
        {modal?.type === "sheet" && (
          <CharacterSheet
            camp={camp}
            initialMercId={modal.mercId}
            initialTab={modal.tab}
            fromCamp={modal.fromCamp}
            onSyncMerc={syncMercToBattle}
            onOpenLevelUp={(mercId) => setModal({ type: "levelup", mercId })}
            onBackToCamp={() => setModal({ type: "camp" })}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.type === "levelup" && (
          <LevelUpModal
            camp={camp}
            mercId={modal.mercId}
            onDone={(mercId, more) => {
              saveCampaign(camp);
              if (more) setModal({ type: "levelup", mercId });
              else setModal({ type: "sheet", mercId, tab: "perks", fromCamp: false });
            }}
            onBack={() => setModal(null)}
          />
        )}
        {modal?.type === "codex" && <CodexModal onClose={() => setModal(null)} />}
      </>
    );
  }

  // Computed HUD values
  const shownU = (cursor && battle && Engine.unitAt(battle, cursor.col, cursor.row)) || activeU || battle?.units[0];
  const hoveredTarget = humanU && cursor && battle ? Engine.unitAt(battle, cursor.col, cursor.row) : null;
  const atkInfo = humanU && hoveredTarget && hoveredTarget.side !== humanU.side ? Engine.attackInfo(battle, humanU, hoveredTarget, null, selCard) : null;
  const aoeCount = atkInfo && selCard && Engine.cardDef(selCard)?.aoe ? Engine.aoeTargets(battle, humanU, hoveredTarget, selCard).length : 0;
  const unspentPts = camp ? camp.roster.reduce((s, m) => s + (m.perkPoints || 0) + (m.pendingLevelUp ? 1 : 0), 0) : 0;
  const dockU = humanU || activeU;
  const spendAP = hoverAP > 0 ? hoverAP : selCard ? Engine.cardDef(selCard)?.ap || 0 : 0;

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <h1 onClick={() => setScreen("title")} title="타이틀 화면으로">심장을 벤 자</h1>
          <small>{GAME_DATA.difficulties[camp?.difficulty || "normal"]?.name}</small>
        </div>
        <div className="meta">
          <span className="pill">{battle?.stageName || "원정"}</span>
          <span className="pill">크라운 <b>{camp?.crowns ?? 0}</b></span>
          <span className="pill">라운드 <b>{battle?.round ?? 1}</b></span>
        </div>
        <div className="btns">
          <button className={`btn ${unspentPts ? "on" : ""}`} onClick={() => setModal({ type: "sheet", mercId: camp?.roster[0]?.id, tab: "perks", fromCamp: false })}>
            <Users size={14} /> 용병단 <kbd>M</kbd> {unspentPts > 0 && <span className="r-badge">{unspentPts}</span>}
          </button>
          <button className="btn" onClick={() => setModal({ type: "codex" })}>
            <UI_ICONS.book size={15} /> 도감
          </button>
          <button className={`btn ${auto ? "on" : ""}`} onClick={() => {
            const next = !auto;
            setAuto(next);
            if (battle) { battle.control.ally = next ? "ai" : "human"; setVer((v) => v + 1); }
          }}>
            자동 <kbd>A</kbd>
          </button>
          <button className="btn" onClick={() => setSpeedIdx((i) => (i + 1) % SPEEDS.length)}>×{SPEEDS[speedIdx]}</button>
          <button className={`btn ${sfx ? "on" : ""}`} onClick={() => { const n = !sfx; setSfx(n); setSfxEnabled(n); }}>
            {sfx ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
          <button className="btn" onClick={() => setScreen("title")} title="타이틀"><Home size={14} /></button>
        </div>
      </header>

      {/* Initiative Strip */}
      <nav className="order">
        {(battle?.order || []).map((id, i) => {
          const u = Engine.unitById(battle, id);
          if (!u || !Engine.onField(u)) return null;
          const actIdx = battle.order.indexOf(battle.activeId);
          return (
            <div key={id} className={`chip ${u.side} ${id === battle.activeId ? "active" : ""} ${i < actIdx ? "done" : ""}`} onClick={() => setCursor({ col: u.col, row: u.row })}>
              <span className="dot">{u.side === "ally" ? u.name.split(" ").pop()[0] : u.role[0]}</span>
              {u.side === "ally" ? u.name.split(" ").pop() : u.role}
            </div>
          );
        })}
      </nav>

      {/* Main Battlefield + Right Inspector */}
      <section className="main">
        <div
          className="board"
          style={{
            backgroundImage: `radial-gradient(ellipse at center, rgba(10, 12, 18, 0.42) 0%, rgba(7, 9, 14, 0.86) 100%), url("${camp?.activeWorldNode?.biomeBg || "./ui/camp-bg.jpg"}")`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="legend-bar">
            {battle?.isDungeon ? (
              <>
                <span><i style={{ background: "#2b2a34" }} />석판 바닥</span>
                <span><i style={{ background: "#4d4b5c" }} />석조 기둥(회피+15)</span>
                <span><i style={{ background: "#7c5838" }} />고대 제단(명중+10)</span>
                <span style={{ color: "#f6c967", fontWeight: 700 }}>🏰 던전 모드</span>
              </>
            ) : (
              <>
                <span><i style={{ background: "#2a2530" }} />평지</span>
                <span><i style={{ background: "#264a36" }} />{battle?.biome === "demon" ? "용암 암반" : battle?.biome === "dwarf" ? "빙벽 엄폐" : "숲"}(회피+15)</span>
                <span><i style={{ background: "#6e5a44" }} />{battle?.biome === "dwarf" ? "설산 고지" : "언덕"}(명중+10)</span>
              </>
            )}
            <span>휠 확대/축소 · 우클릭 드래그 · 더블클릭 초기화</span>
          </div>
          {battleBanner && (
            <div
              onClick={() => setBattleBanner(null)}
              title="클릭하여 닫기"
              style={{
                position: "absolute",
                top: 40,
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 18,
                maxWidth: 560,
                padding: "8px 14px",
                borderRadius: 10,
                background: "linear-gradient(180deg, rgba(22, 16, 26, 0.94), rgba(11, 13, 20, 0.94))",
                border: "1px solid rgba(235, 188, 96, 0.65)",
                boxShadow: "0 10px 28px rgba(0,0,0,0.7)",
                cursor: "pointer",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 10.5, color: "#f3c76b", fontWeight: 800, letterSpacing: "0.04em" }}>{battleBanner.badge}</div>
              <div style={{ fontSize: 13.5, color: "#fff4dc", fontWeight: 800, margin: "2px 0" }}>{battleBanner.title}</div>
              <div style={{ fontSize: 11.5, color: "#cbd6e8", lineHeight: 1.4 }}>{battleBanner.desc}</div>
            </div>
          )}
          {battle && (
            <PixiBattlefield
              battleState={battle}
              version={ver}
              cursor={cursor}
              selCard={selCard}
              selCmd={selCmd}
              lastEvents={lastEvents}
              onHoverHex={setCursor}
              onClickHex={handleHexClick}
            />
          )}
          <div className="hint">
            {humanU ? <><b>{humanU.name}</b>의 차례 · 행동력 {humanU.ap} · 클릭 이동/공격 · 1~5 카드 · Z/X 지휘 · Q 직업액션 · E 턴종료</> : battle?.over ? "전투 종료" : `${activeU?.name || ""} 행동 중…`}
          </div>
        </div>

        <aside className="side">
          {shownU && (
            <div className="card">
              <h2>{shownU.id === battle?.activeId ? "행동 중인 유닛" : "유닛 정보"}</h2>
              <div className="uhead">
                <div className={`badge ${shownU.side} ${shownU.eliteAffixes?.length ? "elite" : ""}`}>
                  <img
                    className="portrait-img"
                    src={`./portraits/${Engine.getPortraitKey(shownU)}.jpg`}
                    alt={shownU.role}
                    onError={(e) => { e.currentTarget.style.display = "none"; }}
                  />
                </div>
                <div>
                  <div className="uname">{shownU.name} {shownU.side === "ally" && <small style={{ color: "var(--gold2)" }}>Lv.{shownU.level}</small>}</div>
                  <div className="urole">
                    {shownU.role} {shownU.race ? `· ${shownU.race}/${shownU.personality}` : ""}
                    {shownU.side === "enemy" && Engine.unitIntent(battle, shownU) && (() => {
                      const it = Engine.unitIntent(battle, shownU);
                      return (
                        <span className="intent-pill">
                          <IntentIcon kind={it.kind} size={12} />{it.label}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>
              <div className="traits">
                {shownU.side === "ally" && GAME_DATA.classPassives?.[shownU.role] && (
                  <span className="trait passive" title={GAME_DATA.classPassives[shownU.role].desc}>◈ {GAME_DATA.classPassives[shownU.role].name}</span>
                )}
                {(shownU.eliteAffixes || []).map((ak) => {
                  const af = GAME_DATA.eliteAffixes?.[ak];
                  if (!af) return null;
                  return (
                    <span className="trait elite-affix" key={ak} title={af.desc} style={{ borderColor: af.color, color: af.color }}>
                      <AffixIcon affixKey={ak} size={12} color={af.color} />{af.name}
                    </span>
                  );
                })}
                {(shownU.synergy?.list || []).map((sy) => (
                  <span className="trait syn" key={sy.id || sy.name} title={sy.desc}>✦ {sy.name}</span>
                ))}
              </div>
              <div className="bars">
                <div className="bar"><span>체력</span><div className="track"><div className="fill" style={{ width: `${(100 * shownU.hp) / shownU.maxHp}%`, background: "var(--hp)" }} /></div><span className="val">{shownU.hp}/{shownU.maxHp}</span></div>
                {shownU.maxArmor.body > 0 && <div className="bar"><span>갑옷</span><div className="track"><div className="fill" style={{ width: `${(100 * shownU.armor.body) / shownU.maxArmor.body}%`, background: "var(--armor)" }} /></div><span className="val">{shownU.armor.body}/{shownU.maxArmor.body}</span></div>}
                <div className="bar"><span>사기</span><div className="track"><div className="fill" style={{ width: `${shownU.morale}%`, background: "var(--morale)" }} /></div><span className="val">{shownU.morale} · {Engine.moraleBand(shownU).name}</span></div>
                <div className="bar"><span>피로</span><div className="track"><div className="fill" style={{ width: `${(100 * shownU.fatigue) / shownU.maxFatigue}%`, background: "var(--fatigue)" }} /></div><span className="val">{shownU.fatigue}/{shownU.maxFatigue}</span></div>
              </div>
              <div className="stats">
                <div className="stat"><span>적중</span><b>{shownU.accuracy}</b></div>
                <div className="stat"><span>회피</span><b>{shownU.evasion}</b></div>
                <div className="stat"><span>방어</span><b>{Engine.effectiveDefense(shownU, battle)}</b></div>
                <div className="stat"><span>주도권</span><b>{Engine.effInitiative(shownU)}</b></div>
              </div>
            </div>
          )}

          <div className="card preview">
            <h2>{atkInfo ? `${selCard ? `「${Engine.cardDef(selCard).name}」 ` : ""}명중 예측` : "전술 미리보기"}</h2>
            {atkInfo ? (
              <>
                <div className="big">
                  <span className="pct">{atkInfo.chance}%</span>
                  <span className="sub">
                    치명 {atkInfo.crit}% · 피해 {atkInfo.dmg[0]}–{atkInfo.dmg[1]}
                    {aoeCount > 1 && <><br /><b style={{ color: "#ff9c42" }}>광역 {aoeCount}명 동시 타격!</b></>}
                  </span>
                </div>
                <ul className="mods">
                  {atkInfo.mods.slice(0, 6).map((m, i) => (
                    <li key={i}><span>{m.label}</span><b className={m.value > 0 ? "p" : "n"}>{m.value > 0 ? `+${m.value}` : m.value}</b></li>
                  ))}
                </ul>
              </>
            ) : (
              <p style={{ fontSize: 11.5, color: "var(--muted)", margin: 0 }}>
                적에게 마우스를 올리면 명중률·치명·광역 범위가 표시됩니다.
              </p>
            )}
          </div>

          <div className="card">
            <h2>전투 연대기</h2>
            <div className="log">
              {logs.slice(-14).map((l, i) => <p key={i} className={l.cls}>{l.text}</p>)}
            </div>
          </div>
        </aside>
      </section>

      {/* Slay-the-Spire Fan-Arc Bottom Command Dock */}
      {dockU && (
        <section className="dock" onMouseLeave={() => setHoverAP(0)}>
          <div className="ap-box">
            <div className="ap-orb">
              <span className="num">{dockU.ap}</span>
              <span className="sub">/ {dockU.maxAP} AP</span>
              {spendAP > 0 && <span className="spend-badge">-{spendAP}</span>}
            </div>
            <div className="ap-pips">
              {Array.from({ length: Math.max(dockU.maxAP, dockU.ap) }).map((_, i) => {
                const on = i < dockU.ap;
                const spend = on && spendAP > 0 && i >= dockU.ap - spendAP;
                const carry = on && i >= dockU.maxAP;
                return <i key={i} className={`ap-pip ${spend ? "spend" : carry ? "carry" : on ? "on" : ""}`} />;
              })}
            </div>
            <div className="ap-caption">이월 최대 <b>+{GAME_DATA.rules.maxCarryAP}</b></div>
          </div>

          <div className="act-col">
            <div className="lbl">지휘 · 직업 · 공통</div>
            {dockU.side === "ally" && Object.entries(GAME_DATA.commandSkills).filter(([, c]) => c.tier === dockU.tier).map(([ck, cmd]) => {
              const ok = humanU === dockU && Engine.canCommandSkill(battle, dockU, ck);
              return (
                <button key={ck} className={`act-btn cmd-act ${selCmd === ck ? "sel" : ""}`} disabled={!ok} title={cmd.desc}
                  onMouseEnter={() => ok && setHoverAP(cmd.ap)} onClick={() => triggerCmd(ck)}>
                  <span><UI_ICONS.crown size={13} style={{ verticalAlign: "-2px", marginRight: 3 }} />{cmd.name} <kbd>{cmd.key}</kbd></span>
                  <span className="ap-tag">{dockU.cmdUses?.[ck] || 0}회·{cmd.ap}</span>
                </button>
              );
            })}
            {dockU.side === "ally" && GAME_DATA.classActions[dockU.role] && (
              <button className="act-btn class-act" disabled={!(humanU === dockU && Engine.canClassAction(dockU))}
                title={GAME_DATA.classActions[dockU.role].desc}
                onMouseEnter={() => humanU === dockU && setHoverAP(GAME_DATA.classActions[dockU.role].ap)}
                onClick={() => applyBattleAction({ type: "classAction", unitId: dockU.id })}>
                <span><UI_ICONS.spark size={13} style={{ verticalAlign: "-2px", marginRight: 3 }} />{GAME_DATA.classActions[dockU.role].name} <kbd>Q</kbd></span>
                <span className="ap-tag">AP {GAME_DATA.classActions[dockU.role].ap}</span>
              </button>
            )}
            <button className="act-btn" disabled={!(humanU === dockU && dockU.ap >= 3)} onClick={() => applyBattleAction({ type: "defend", unitId: dockU.id })}>
              <span><UI_ICONS.shield size={13} style={{ verticalAlign: "-2px", marginRight: 3 }} />방어 태세 <kbd>G</kbd></span><span className="ap-tag">3+</span>
            </button>
            <button className="act-btn" disabled={humanU !== dockU} onClick={() => applyBattleAction({ type: "end", unitId: dockU.id })}>
              <span>턴 종료 <kbd>E</kbd></span><span className="ap-tag">+{Math.min(GAME_DATA.rules.maxCarryAP, dockU.ap)}</span>
            </button>
          </div>

          <div className="hand-dock">
            <div className="hhead">
              <b>{selCmd ? "지휘 대상 아군을 클릭하세요! (Esc 취소)" : "스킬 카드 (숫자키 1~5 · 주황 광역 · 에메랄드 전술)"}</b>
              <span>덱 {dockU.deck?.draw?.length || 0} · 버림 {dockU.deck?.discard?.length || 0}</span>
            </div>
            <div className="cards">
              {(dockU.deck?.hand || []).map((k, i) => {
                const c = Engine.cardDef(k);
                const usable = humanU === dockU && (c.kind === "attack" ? dockU.ap >= c.ap && dockU.fatigue + c.fatigue <= dockU.maxFatigue && Engine.targetsInRange(battle, dockU, k).length > 0 : c.kind === "buff" ? Engine.canPlayBuff(dockU, k) : Engine.canDiscardCurse(dockU, k));
                const len = dockU.deck.hand.length;
                const mid = (len - 1) / 2;
                const apVal = c.kind === "curse" ? (c.discardAP || "×") : c.ap;
                return (
                  <button
                    key={`${k}_${i}`}
                    className={`pcard ${c.kind} ${c.aoe ? "aoe" : ""} ${c.upgraded ? "up" : ""} ${selCard === k ? "sel" : ""}`}
                    style={{ "--rot": `${((i - mid) * 2.1).toFixed(1)}deg`, "--dy": `${(Math.abs(i - mid) * 3.5).toFixed(1)}px` }}
                    disabled={!usable}
                    onMouseEnter={() => usable && typeof apVal === "number" && setHoverAP(apVal)}
                    onClick={() => useCard(i)}
                  >
                    <span className="gem">{apVal}</span>
                    <div className="c-banner"><span>{c.name}</span><kbd>{i + 1}</kbd></div>
                    <div className="c-art">
                      <span className="c-art-emblem"><CardArtIcon card={c} size={22} /></span>
                      <span>{c.aoe ? "광역" : c.kind === "buff" ? "전술" : c.kind === "curse" ? "저주" : "공격"} · 피로 {c.fatigue || 0}</span>
                    </div>
                    <div className="ds">{c.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Modals */}
      {modal?.type === "result" && battle && (
        <div className="overlay">
          <div className="modal">
            <h2>{camp?.status === "victory" ? "북부 변경 원정 완료!" : battle.winner === "ally" ? `${battle.stageName} 승리!` : "패배"}</h2>
            <p style={{ color: "var(--muted)" }}>
              {camp?.lastSummary
                ? `보상 +${camp.lastSummary.crownsGain} 크라운 · 레벨업 가능 ${camp.lastSummary.levelUps}명`
                : "전투가 종료되었습니다."}
            </p>
            {camp?.lastSummary?.loot?.length > 0 && (
              <div className="loot-drop-box">
                <div className="loot-title">✦ 전리품 획득 (보관함에 자동 저장됨)</div>
                {camp.lastSummary.loot.map((it) => (
                  <div key={it.id} className={`loot-row ${it.rarity}`}>
                    <b>{it.rarity === "unique" ? "★ " : "◆ "}{it.name}</b>
                    <span>{it.desc}</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              {camp?.status === "worldmap" ? (
                <button className="btn primary" onClick={() => { setModal(null); setScreen("worldmap"); }}>월드맵으로 복귀 (다음 거점 선택)</button>
              ) : camp?.status === "camp" ? (
                <button className="btn primary" onClick={() => setModal({ type: "camp" })}>야영지로 이동 (정비·카드 보상·영입)</button>
              ) : (
                <button className="btn primary" onClick={() => setScreen("title")}>타이틀로 돌아가기</button>
              )}
              <button className="btn" onClick={() => setModal(null)}>전장 보기</button>
            </div>
          </div>
        </div>
      )}

      {modal?.type === "camp" && camp && (
        <CampSanctuary
          camp={camp}
          onMutate={() => { saveCampaign(camp); setVer((v) => v + 1); }}
          onOpenSheet={(mercId, tab) => setModal({ type: "sheet", mercId, tab, fromCamp: true })}
          onOpenLevelUp={(mercId) => setModal({ type: "levelup", mercId })}
          onStartNextStage={() => { setModal(null); startStage(camp, auto); }}
        />
      )}

      {modal?.type === "sheet" && camp && (
        <CharacterSheet
          camp={camp}
          initialMercId={modal.mercId}
          initialTab={modal.tab}
          fromCamp={modal.fromCamp}
          onSyncMerc={syncMercToBattle}
          onOpenLevelUp={(mercId) => setModal({ type: "levelup", mercId })}
          onBackToCamp={() => setModal({ type: "camp" })}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.type === "levelup" && camp && (
        <LevelUpModal
          camp={camp}
          mercId={modal.mercId}
          onDone={(mercId, more) => {
            saveCampaign(camp);
            if (more) setModal({ type: "levelup", mercId });
            else setModal({ type: "sheet", mercId, tab: "perks", fromCamp: true });
          }}
          onBack={() => setModal({ type: "camp" })}
        />
      )}

      {modal?.type === "codex" && <CodexModal onClose={() => setModal(null)} />}
    </div>
  );
}
