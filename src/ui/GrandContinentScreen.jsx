import React, { useEffect, useMemo, useRef, useState } from "react";
import { Home, Users, Pause, Play, FastForward, Compass, Maximize2, ZoomIn, ZoomOut, Search, X, ChevronRight } from "lucide-react";
import PixiContinent from "../map/PixiContinent.jsx";
import { WORLD_W, WORLD_H, BUILDINGS, TRADE_GOODS } from "../sim/worldGen.js";
import { stepDay, stepDays, startScheme, pledgeCrusade, constructBuilding } from "../sim/simulation.js";
import { playSfx } from "../audio/sfx.js";
import { UI_ICONS } from "./GameIcons.jsx";
import { CharacterDetailModal, RealmDetailModal } from "./Ck3StatusModals.jsx";
import { FmMercenaryModal, TradeContractModal } from "./MercenaryOpsModals.jsx";
import { Ck3CouncilDecisionsModal } from "./Ck3CouncilDecisionsModal.jsx";
import { applyCampaignDailyEconomy, ensureFmFields, FM_TRAININGS, getDailyWageTotal, getSquadCap, retireMercToCouncil, rollRoadEvent, tryGrowFmAttr } from "../sim/mercenaryOps.js";
import { rollNarrativeEvent } from "../sim/ck3Events.js";
import { GiCrown, GiCastle, GiCrossedSwords, GiScrollUnfurled, GiSkullCrack, GiTowerFlag, GiScales, GiScrollQuill } from "react-icons/gi";

const MAP_MODES = [
  { id: "faction", label: "세력" },
  { id: "duchy",   label: "공국" },
  { id: "terrain", label: "지형" },
  { id: "economy", label: "경제" },
  { id: "levies",  label: "병력" },
  { id: "crusade", label: "십자군" },
];

const SEARCH_CATS = [
  { id: "all",      label: "전체" },
  { id: "county",   label: "영지 (300)" },
  { id: "faction",  label: "세력 (20)" },
  { id: "duchy",    label: "공국 (60)" },
  { id: "character",label: "인물 (1,100+)" },
  { id: "hero",     label: "용병단장 (40)" },
  { id: "dynasty",  label: "가문 (180+)" },
];

const ROLE_PORTRAIT = {
  knight: "./portraits/knight.jpg",
  spear: "./portraits/spear.jpg",
  axe: "./portraits/axe.jpg",
  bow: "./portraits/bow.jpg",
  cleric: "./portraits/cleric.jpg",
  mage: "./portraits/mage.jpg",
};

const GOOD_MAP = Object.fromEntries(TRADE_GOODS.map((g) => [g.id, g]));
const SPEED_MS = { 0: 0, 1: 750, 2: 320, 5: 90 };

export default function GrandContinentScreen({
  camp,
  world,
  version,
  onWorldTick,
  onStartTacticalBattle,
  onOpenCamp,
  onOpenSheet,
  onOpenCodex,
  onGoTitle,
}) {
  const [speed, setSpeed] = useState(0); // 0=pause, 1, 2, 5
  const [mapMode, setMapMode] = useState("faction");
  const [selCountyId, setSelCountyId] = useState(() => camp.playerCountyId || Object.keys(world.counties)[0]);
  const [sideTab, setSideTab] = useState("county"); // county | lord | crusade | chronicle
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [inspectCharId, setInspectCharId] = useState(null);
  const [inspectFactionId, setInspectFactionId] = useState(null);
  const [fmOpen, setFmOpen] = useState(false);
  const [tradeModal, setTradeModal] = useState(null); // null | "trade" | "contracts"
  const [councilModal, setCouncilModal] = useState(null); // null | "council" | "decisions"
  const [roadEvent, setRoadEvent] = useState(null);
  ensureFmFields(camp);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchCat, setSearchCat] = useState("all");
  const [searchSort, setSearchSort] = useState("power"); // power | name
  const [camRect, setCamRect] = useState({ vx: 0, vy: 0, vw: 4000, vh: 2600, scale: 0.24 });
  const [camCmd, setCamCmd] = useState(null);
  const [toast, setToast] = useState("");
  const searchInputRef = useRef(null);

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3800);
  };

  // Real-time CK3 day ticker (Pause / 1x / 2x / 5x) with 50-year daily economy & aging
  useEffect(() => {
    if (!speed || !world) return;
    const ms = SPEED_MS[speed] || 400;
    const id = setInterval(() => {
      stepDay(world);
      applyCampaignDailyEconomy(world, camp, 1);
      onWorldTick();
    }, ms);
    return () => clearInterval(id);
  }, [speed, world, camp, onWorldTick]);

  // CK3 Keyboard Shortcuts: C or / opens Global Finder, Space toggles Pause, Escape closes Finder
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (e.key === "Escape") {
        if (councilModal) { setCouncilModal(null); return; }
        if (fmOpen) { setFmOpen(false); return; }
        if (tradeModal) { setTradeModal(null); return; }
        if (inspectCharId) { setInspectCharId(null); return; }
        if (inspectFactionId) { setInspectFactionId(null); return; }
        if (searchOpen) { setSearchOpen(false); return; }
      }
      if (inInput) return;
      if (e.key === "c" || e.key === "C" || e.key === "/") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === " ") {
        e.preventDefault();
        setSpeed((s) => (s === 0 ? 2 : 0));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen, inspectCharId, inspectFactionId, fmOpen, tradeModal, councilModal]);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const playerCountyId = camp.playerCountyId || Object.keys(world.counties)[0];
  const playerCounty = world.counties[playerCountyId];
  const selCounty = world.counties[selCountyId] || playerCounty;
  const selDuchy = selCounty ? world.duchies[selCounty.duchyId] : null;
  const selFaction = selCounty ? world.factions[selCounty.factionId] : null;
  const selLord = selCounty?.holderId ? world.characters[selCounty.holderId] : null;
  const selDyn = selLord?.dynastyId ? world.dynasties[selLord.dynastyId] : null;
  const isAdjacent = playerCounty && selCounty && playerCounty.neighbors.includes(selCounty.id);
  const isAtSelected = playerCountyId === selCounty?.id;
  const unspentPts = camp.roster.reduce((s, m) => s + (m.perkPoints || 0) + (m.pendingLevelUp ? 1 : 0), 0);
  const playerHeldCounties = camp.playerHeldCounties || [];
  const isPlayerLord = playerHeldCounties.length > 0;
  const localArmies = world.armies.filter((a) => a.countyId === selCounty?.id);
  const localSite = (world.sites || []).find((s) => s.countyId === selCounty?.id && !s.cleared);
  const isSelCapital = selFaction?.capitalCountyId === selCounty?.id;
  const lordshipGoldCost = isSelCapital ? 2400 : 1500;
  const lordshipRenownReq = isSelCapital ? 250 : 150;
  const cr = world.crusade;

  const formatBldEffects = (def) => {
    if (!def) return "";
    const parts = [];
    if (def.tax) parts.push(`월세수 +${def.tax}G`);
    if (def.levy) parts.push(`징집병 +${def.levy}`);
    if (def.fort) parts.push(`요새 +${def.fort}`);
    if (def.food) parts.push(`군량 +${def.food}`);
    if (def.intel) parts.push(`첩보 +${def.intel}`);
    return parts.join(" · ");
  };
  const leader = camp.roster[0];
  const leaderPortrait = camp.playerHero?.portrait || ROLE_PORTRAIT[leader?.role] || "./portraits/knight.jpg";

  const zoomTierLabel =
    camRect.scale < 0.16 ? "대륙 (20세력)"
    : camRect.scale < 0.36 ? "공국 (60공국)"
    : camRect.scale < 0.48 ? "백작령 (300영지)"
    : "남작령 (900거점)";

  const jumpTo = (x, y, scale) => setCamCmd({ id: Date.now() + Math.random(), x, y, scale });

  // CK3 Global Search Index (Counties, Factions, Duchies, Characters, Rival Heroes, Dynasties)
  const searchResults = useMemo(() => {
    if (!searchOpen || !world) return [];
    const q = searchQuery.trim().toLowerCase();
    const out = [];
    const matches = (str) => !q || (str && str.toLowerCase().includes(q));

    if (searchCat === "all" || searchCat === "faction") {
      Object.values(world.factions).forEach((f) => {
        if (matches(f.name) || matches(f.group)) {
          const cap = world.counties[f.capitalCountyId];
          out.push({
            kind: "faction",
            badge: "세력",
            color: f.color,
            title: f.name,
            sub: `영지 ${f.countyIds.length}곳 · 금고 ${Math.round(f.treasury || 0)}G · 수도 ${cap?.name || "-"}`,
            score: f.countyIds.length * 100,
            factionId: f.id,
            countyId: f.capitalCountyId,
            x: cap?.x ?? f.x,
            y: cap?.y ?? f.y,
            scale: 0.24,
            tab: "county",
          });
        }
      });
    }

    if (searchCat === "all" || searchCat === "duchy") {
      Object.values(world.duchies).forEach((d) => {
        const f = world.factions[d.factionId];
        if (matches(d.name) || matches(f?.name)) {
          const c0 = world.counties[d.countyIds[0]];
          out.push({
            kind: "duchy",
            badge: "공국",
            color: f?.color || "#c9a66b",
            title: d.name,
            sub: `${f?.name || "독립"} · 백작령 ${d.countyIds.length}곳`,
            score: d.countyIds.length * 40,
            countyId: d.countyIds[0],
            x: d.x,
            y: d.y,
            scale: 0.34,
            tab: "county",
          });
        }
      });
    }

    if (searchCat === "all" || searchCat === "county") {
      Object.values(world.counties).forEach((c) => {
        const f = world.factions[c.factionId];
        const goodName = GOOD_MAP[c.tradeGood]?.name || c.tradeGood;
        if (matches(c.name) || matches(goodName) || matches(c.terrain) || matches(f?.name)) {
          out.push({
            kind: "county",
            badge: "영지",
            color: f?.color || "#c9a66b",
            title: c.name,
            sub: `${f?.name || "-"} · 세수 +${c.monthlyTax}G · 병력 ${c.maxLevies} · ${goodName}`,
            score: c.monthlyTax * 10 + c.maxLevies * 0.2,
            countyId: c.id,
            x: c.x,
            y: c.y,
            scale: 0.48,
            tab: "county",
          });
        }
      });
    }

    if (searchCat === "all" || searchCat === "hero") {
      (world.heroCaptainIds || []).forEach((id) => {
        const h = world.characters[id];
        if (!h || !h.alive) return;
        const dyn = world.dynasties[h.dynastyId];
        if (matches(h.name) || matches(h.role) || matches(dyn?.name)) {
          const cId = h.heldCountyIds?.[0] || world.armies.find((a) => a.commanderId === h.id)?.countyId || playerCountyId;
          const c = world.counties[cId];
          out.push({
            kind: "hero",
            badge: h.rank !== "captain" ? "영웅 영주" : "용병단장",
            color: "#edd08c",
            title: h.name,
            sub: `${h.role} · 무력 ${h.stats.martial} · 명성 ${h.renown} · ${h.rank !== "captain" ? `${h.heldCountyIds.length}영지` : "무토지"}`,
            score: h.renown * 3 + h.stats.martial * 12,
            charId: h.id,
            countyId: cId,
            x: c?.x ?? WORLD_W / 2,
            y: c?.y ?? WORLD_H / 2,
            scale: 0.44,
            tab: "crusade",
          });
        }
      });
    }

    if (searchCat === "all" || searchCat === "character") {
      Object.values(world.characters).forEach((ch) => {
        if (!ch.alive || ch.isHeroCaptain) return;
        const dyn = world.dynasties[ch.dynastyId];
        const f = world.factions[ch.factionId];
        if (matches(ch.name) || matches(dyn?.name) || matches(ch.traits?.join(" "))) {
          const cId = ch.heldCountyIds?.[0] || f?.capitalCountyId || playerCountyId;
          const c = world.counties[cId];
          out.push({
            kind: "character",
            badge: ch.rank === "king" ? "국왕" : ch.rank === "duke" ? "공작" : ch.rank === "count" ? "백작" : "인물",
            color: f?.color || "#9ab8d4",
            title: `${ch.name} (${ch.age}세)`,
            sub: `${dyn?.name || "독립"} · ${f?.name || "-"} · 무력 ${ch.stats.martial} / 계략 ${ch.stats.intrigue} · 호감 ${ch.opinionOfPlayer >= 0 ? `+${ch.opinionOfPlayer}` : ch.opinionOfPlayer}`,
            score: (ch.rank === "king" ? 500 : ch.rank === "duke" ? 300 : ch.rank === "count" ? 150 : 40) + ch.stats.martial * 5,
            charId: ch.id,
            countyId: cId,
            x: c?.x ?? WORLD_W / 2,
            y: c?.y ?? WORLD_H / 2,
            scale: 0.46,
            tab: "lord",
          });
        }
      });
    }

    if (searchCat === "all" || searchCat === "dynasty") {
      Object.values(world.dynasties).forEach((dy) => {
        if (matches(dy.name)) {
          const head = Object.values(world.characters).find((ch) => ch.alive && ch.dynastyId === dy.id);
          const cId = head?.heldCountyIds?.[0] || world.factions[head?.factionId]?.capitalCountyId || playerCountyId;
          const c = world.counties[cId];
          out.push({
            kind: "dynasty",
            badge: "가문",
            color: "#d4b47c",
            title: dy.name,
            sub: `위세 ${dy.renown || 0} · 당주 ${head?.name || "단절"}`,
            score: (dy.renown || 0) * 2,
            countyId: cId,
            x: c?.x ?? WORLD_W / 2,
            y: c?.y ?? WORLD_H / 2,
            scale: 0.42,
            tab: "lord",
          });
        }
      });
    }

    if (searchSort === "name") out.sort((a, b) => a.title.localeCompare(b.title, "ko"));
    else out.sort((a, b) => b.score - a.score);
    return out.slice(0, 60);
  }, [searchOpen, searchQuery, searchCat, searchSort, world, version, playerCountyId]);

  const handleSelectSearchResult = (item) => {
    if (item.countyId) setSelCountyId(item.countyId);
    if (item.tab) setSideTab(item.tab);
    setDrawerOpen(true);
    jumpTo(item.x, item.y, item.scale || 0.45);
    setSearchOpen(false);
    if (item.kind === "faction" && item.factionId) setInspectFactionId(item.factionId);
    else if ((item.kind === "character" || item.kind === "hero") && item.charId) setInspectCharId(item.charId);
    playSfx("click");
    flash(`🔍 ${item.title} 위치로 이동했습니다.`);
  };

  const handleMarch = () => {
    if (!isAdjacent) return;
    if ((camp.provisions || 0) >= 3) camp.provisions -= 3;
    else {
      camp.provisions = 0;
      camp.roster.forEach((m) => { m.hp = Math.max(1, m.hp - 3); });
    }
    camp.playerCountyId = selCounty.id;
    stepDays(world, 3);
    applyCampaignDailyEconomy(world, camp, 3);
    playSfx("command");
    flash(`${selCounty.name}(${selFaction?.name})으로 행군 완료! (3일 경과)`);
    const ev = rollNarrativeEvent(world, selCounty.id, camp) || rollRoadEvent(world, selCounty.id);
    if (ev) setRoadEvent({ ...ev, county: selCounty });
    onWorldTick();
  };

  const handleResolveRoadEvent = (choiceId) => {
    if (!roadEvent) return;
    const targetC = roadEvent.county || playerCounty;
    const chosen = roadEvent.choices?.find((c) => c.id === choiceId);
    const evTitle = roadEvent.title;
    setRoadEvent(null);

    // Rich CK3 JSON event with structured `effects` object!
    if (chosen && chosen.effects) {
      const ef = chosen.effects;
      if (ef.crowns) camp.crowns = Math.max(0, camp.crowns + ef.crowns);
      if (ef.provisions) camp.provisions = Math.max(0, (camp.provisions || 40) + ef.provisions);
      if (ef.renown) camp.renown = Math.max(0, (camp.renown || 60) + ef.renown);
      if (ef.intel) camp.intel = Math.max(0, (camp.intel || 20) + ef.intel);
      if (ef.stress) camp.stress = Math.max(0, Math.min(100, (camp.stress || 18) + ef.stress));
      if (ef.morale) camp.roster.forEach((m) => { m.morale = Math.max(10, Math.min(100, (m.morale || 75) + ef.morale)); });
      world.chronicle.unshift({
        day: world.day, year: world.year, month: world.month,
        text: `[사건] '${evTitle}' — ${chosen.label.split("(")[0].trim()}`
      });
      if (ef.startBattle) {
        playSfx("command");
        flash(`⚔ ${evTitle} — 전투 돌입!`);
        onStartTacticalBattle(targetC);
        return;
      }
      playSfx("click");
      flash(`📜 ${evTitle} 처리 완료!`);
      onWorldTick();
      return;
    }
    if (choiceId === "fight" || choiceId === "dungeon_fight") {
      camp.crowns += choiceId === "dungeon_fight" ? 60 : 30;
      camp.renown = (camp.renown || 60) + (choiceId === "dungeon_fight" ? 25 : 15);
      flash(choiceId === "dungeon_fight" ? "💀 고대 던전 심부로 돌입합니다!" : "⚔ 산적 매복대와 전술 전투 개시!");
      onStartTacticalBattle(targetC);
      return;
    }
    if (choiceId === "bribe") {
      const paid = Math.min(camp.crowns, 45);
      camp.crowns -= paid;
      flash(`🪙 통행료 ${paid}G를 지불하고 무사히 통과했습니다.`);
    } else if (choiceId === "evade") {
      camp.provisions = Math.max(0, (camp.provisions || 0) - 6);
      flash("🏃 험로로 우회해 매복을 피했습니다 (군량 -6).");
    } else if (choiceId === "loot_edge") {
      camp.crowns += 45;
      camp.intel = (camp.intel || 20) + 8;
      flash("🔦 던전 입구 유물 회수! (+45G · 첩보 +8)");
    } else if (choiceId === "help") {
      camp.crowns += 75;
      camp.renown = (camp.renown || 60) + 12;
      camp.provisions = (camp.provisions || 40) + 6;
      flash("🛡 상단 구조 완료! (+75G · 명성 +12 · 군량 +6)");
    } else if (choiceId === "extort") {
      camp.crowns += 140;
      camp.renown = Math.max(0, (camp.renown || 60) - 18);
      flash("🗡 상단에서 140G를 강탈했습니다 (명성 -18).");
    } else if (choiceId === "spar") {
      camp.roster.forEach((m) => { m.morale = Math.min(100, (m.morale || 75) + 10); });
      camp.renown = (camp.renown || 60) + 10;
      flash("⚔ 베테랑 검객과 모의 대련! (전원 사기 +10% · 명성 +10)");
    } else if (choiceId === "intel") {
      if (camp.crowns >= 25) {
        camp.crowns -= 25;
        camp.intel = (camp.intel || 20) + 18;
        flash("👁 대륙 첩보망 정보 입수! (-25G · 첩보 +18)");
      } else {
        flash("크라운이 부족해 정보를 사지 못했습니다.");
      }
    }
    playSfx("click");
    onWorldTick();
  };

  const handleExploreSite = (site) => {
    if (!site || site.cleared) return;
    if (site.type === "shrine") {
      site.cleared = true;
      camp.crowns += site.rewardGold;
      camp.renown = (camp.renown || 60) + site.rewardRenown;
      camp.roster.forEach((m) => { m.hp = m.maxHp; m.morale = Math.min(100, (m.morale || 75) + 15); });
      playSfx("command");
      flash(`⛩ ${site.name} 축복 수령! 전원 완전 회복 · +${site.rewardGold}G · 명성 +${site.rewardRenown}`);
      onWorldTick();
      return;
    }
    camp.crowns += Math.round(site.rewardGold * 0.25);
    camp.renown = (camp.renown || 60) + Math.round(site.rewardRenown * 0.5);
    world.chronicle.unshift({
      day: world.day, year: world.year, month: world.month,
      text: `[던전 돌입] 플레이어 용병단이 '${site.name}' (위험도 ${site.danger || 1}) 지하 던전 토벌전에 돌입했다!`
    });
    flash(`🏰 [던전 돌입] ${site.name} 지하 석실로 진입합니다!`);
    onStartTacticalBattle(selCounty, { isDungeon: true, site });
  };

  const handleArmyAction = (army, action) => {
    if (action === "intercept") {
      army.strength = Math.max(40, Math.round(army.strength * 0.72));
      camp.renown = (camp.renown || 60) + 20;
      flash(`⚔ ${army.name} 요격 출정! 전술 전투로 격파하세요!`);
      onStartTacticalBattle(selCounty);
    } else if (action === "contract") {
      camp.crowns += 85;
      camp.renown = (camp.renown || 60) + 10;
      stepDays(world, 2);
      playSfx("command");
      flash(`🤝 ${army.name} 용병 지원 계약 체결! (+85G · 명성 +10 · 2일 경과)`);
      onWorldTick();
    } else if (action === "intel") {
      if (camp.crowns < 20) { flash("정보 교류에 20G가 필요합니다."); return; }
      camp.crowns -= 20;
      camp.intel = (camp.intel || 20) + 14;
      playSfx("click");
      flash(`👁 ${army.name}와 정찰 정보 교류 완료! (첩보 +14)`);
      onWorldTick();
    }
  };

  const handleClaimLordship = () => {
    if (!selCounty) return;
    if (camp.crowns < lordshipGoldCost || (camp.renown || 0) < lordshipRenownReq) {
      flash(`영주 봉작/성채 매입 조건: 금화 ${lordshipGoldCost.toLocaleString()}G & 명성 ${lordshipRenownReq} 이상 (현재 ${camp.crowns}G · 명성 ${camp.renown || 0})`);
      return;
    }
    camp.crowns -= lordshipGoldCost;
    if (!camp.playerHeldCounties) camp.playerHeldCounties = [];
    if (!camp.playerHeldCounties.includes(selCounty.id)) camp.playerHeldCounties.push(selCounty.id);
    camp.renown = (camp.renown || 50) + 120;
    world.chronicle.unshift({
      day: world.day, year: world.year, month: world.month,
      text: `[영주 승격!] 플레이어 용병단장이 ${selCounty.name}의 백작 영주로 봉해졌다!`
    });
    playSfx("command");
    flash(`👑 축하합니다! ${selCounty.name}의 백작 영주로 승격했습니다!`);
    onWorldTick();
  };

  const handleStartScheme = (type, targetOverride = null) => {
    const tgt = targetOverride || selLord;
    if (!tgt) return;
    if (type === "find_secret" && (camp.intel || 0) < 15) { flash("첩보력 15가 필요합니다."); return; }
    if (type === "find_secret") camp.intel -= 15;
    const actorId = world.heroCaptainIds[0];
    startScheme(world, { type, actorId, targetId: tgt.id, power: 22 });
    playSfx("card");
    flash(`${tgt.name} 대상 '${type === "find_secret" ? "비밀 캐기" : type === "assassinate" ? "암살 모략" : "환심 사기"}' 모략 개시!`);
    onWorldTick();
  };

  const handleJumpToCounty = (cid) => {
    const c = world.counties[cid];
    if (!c) return;
    setSelCountyId(cid);
    setDrawerOpen(true);
    jumpTo(c.x, c.y, 0.46);
  };

  const handleBuild = (baronyId, bldId) => {
    const def = BUILDINGS[bldId];
    if (!def || camp.crowns < def.cost) { flash(`크라운 부족 (${def?.cost}G 필요)`); return; }
    try {
      constructBuilding(world, baronyId, bldId, null);
      camp.crowns -= def.cost;
      playSfx("click");
      flash(`⚒ ${def.name} 건설 완료!`);
      onWorldTick();
    } catch (e) {
      flash(e.message);
    }
  };

  // FM Mercenary Management Handlers
  const handleRecruitMerc = (rec) => {
    if (camp.crowns < rec.signingFee) { flash(`계약금 부족 (${rec.signingFee}G 필요)`); return; }
    const cap = getSquadCap(camp);
    if (camp.roster.length >= cap) { flash(`최대 용병 정원(${cap}명)에 도달했습니다.${cap === 24 ? " 영주 승격 시 30명까지 확장됩니다." : ""}`); return; }
    camp.crowns -= rec.signingFee;
    const weaponByRole = { knight: "sword", spear: "spear", axe: "axe", bow: "bow", cleric: "mace", mage: "staff" };
    camp.roster.push({
      id: rec.id,
      name: rec.name,
      role: rec.role,
      portrait: rec.portrait,
      race: "human",
      personality: "stoic",
      ethos: "order",
      weapon: weaponByRole[rec.role] || "sword",
      equip: { head: null, body: null, offhand: null, relic: null },
      talents: { atk: 1, def: 1, hp: 1, acc: 1 },
      level: rec.level,
      xp: 0,
      hp: rec.maxHp,
      maxHp: rec.maxHp,
      atk: rec.atk,
      def: rec.def,
      acc: rec.acc,
      eva: rec.eva,
      ap: 4,
      fatigue: 0,
      dailyWage: rec.dailyWage,
      morale: 82,
      contractDays: 60,
      starter: camp.roster.filter((m) => m.starter).length < 6,
      stars: rec.stars,
      potential: rec.potential,
      fmTrait: rec.fmTrait,
      fmAttrs: rec.fmAttrs,
      age: rec.age,
      perkPoints: 1,
      perkNodes: ["n0"],
      perks: [],
      deck: [],
      relics: {},
    });
    playSfx("command");
    flash(`✍ ${rec.name} (${rec.stars}★ ${rec.roleLabel}) 용병단 합류! (일급 ${rec.dailyWage}G)`);
    onWorldTick();
  };

  const handleToggleStarter = (id) => {
    const m = camp.roster.find((x) => x.id === id);
    if (!m) return;
    if (!m.starter && camp.roster.filter((x) => x.starter).length >= 6) {
      flash("선발 출전조는 최대 6명입니다. 다른 용병을 후보로 내려주세요.");
      return;
    }
    m.starter = !m.starter;
    playSfx("click");
    onWorldTick();
  };

  const handleExtendContract = (id) => {
    const m = camp.roster.find((x) => x.id === id);
    if (!m) return;
    if (camp.crowns < 35) { flash("계약 연장 보너스 35G가 필요합니다."); return; }
    camp.crowns -= 35;
    m.contractDays = (m.contractDays || 30) + 30;
    m.morale = Math.min(100, (m.morale || 75) + 15);
    playSfx("click");
    flash(`✍ ${m.name} 계약 +30일 연장 완료 (사기 +15%)`);
    onWorldTick();
  };

  const handleReleaseMerc = (id) => {
    const idx = camp.roster.findIndex((x) => x.id === id);
    if (idx <= 0) return;
    const removed = camp.roster.splice(idx, 1)[0];
    playSfx("click");
    flash(`${removed.name}의 계약을 해지했습니다.`);
    onWorldTick();
  };

  // FM Team Talk / Captain / Tactics / Training Handlers
  const handleTeamTalk = () => {
    if (camp.teamTalkDay && world.day - camp.teamTalkDay < 15) {
      flash(`라커룸 팀 토크는 15일마다 가능합니다 (${15 - (world.day - camp.teamTalkDay)}일 후).`);
      return;
    }
    camp.teamTalkDay = world.day;
    camp.roster.forEach((m) => { m.morale = Math.min(100, (m.morale || 75) + 10); });
    camp.stress = Math.max(0, (camp.stress || 18) - 8);
    playSfx("command");
    flash("📣 라커룸 연설 성공! 전 용병 사기 +10% · 단장 스트레스 -8");
    onWorldTick();
  };

  const handleSetCaptain = (id) => {
    camp.captainId = id;
    const m = camp.roster.find((x) => x.id === id);
    if (m) m.morale = Math.min(100, (m.morale || 75) + 8);
    playSfx("click");
    flash(`★ ${m?.name || "용병"}을(를) 용병단 주장(Captain)으로 임명했습니다!`);
    onWorldTick();
  };

  const handleChangeMentality = (mentalityId) => {
    camp.tactics.mentality = mentalityId;
    playSfx("click");
    flash("♟ 전술 팀 성향이 변경되었습니다.");
    onWorldTick();
  };

  const handleRunTraining = (modeId) => {
    const cd = 7 - (world.day - (camp.cooldowns?.training || -99));
    if (cd > 0) {
      flash(`주간 훈련은 7일에 1회만 가능합니다 (${cd}일 후 가능).`);
      return;
    }
    const def = FM_TRAININGS.find((t) => t.id === modeId) || FM_TRAININGS[1];
    if (camp.crowns < def.cost) { flash(`훈련 비용 ${def.cost}G가 필요합니다.`); return; }
    if ((camp.provisions || 0) < def.food) { flash(`군량 ${def.food}이 필요합니다.`); return; }

    camp.crowns -= def.cost;
    camp.provisions -= def.food;
    camp.cooldowns.training = world.day + 3;
    camp.trainingMode = modeId;
    stepDays(world, 3);
    applyCampaignDailyEconomy(world, camp, 3);

    if (modeId === "recovery") {
      camp.roster.forEach((m) => {
        const recBonus = Math.round(((m.fmAttrs?.recovery ?? 10) - 10) * 1.2);
        m.hp = Math.min(m.maxHp, m.hp + 18 + Math.max(0, recBonus));
        m.morale = Math.min(100, (m.morale || 75) + 8);
      });
      camp.stress = Math.max(0, (camp.stress || 18) - 8);
      flash(`🛌 휴식·회복 완료! 회복력 비례 체력 회복 · 사기 +8% (-${def.cost}G · 군량-${def.food})`);
    } else if (modeId === "balanced") {
      camp.roster.forEach((m) => {
        m.hp = Math.min(m.maxHp, m.hp + 8);
        m.xp = (m.xp || 0) + 15;
        if ((m.age || 24) < 34) tryGrowFmAttr(m, m.focusAttr || "teamwork", 1);
      });
      camp.tactics.familiarity = Math.min(100, (camp.tactics.familiarity || 68) + 5);
      flash(`⚖ 균형 훈련 완료! 개별 집중 능력치 성장(PA 상한 내) · 숙련도 +5% (-${def.cost}G)`);
    } else if (modeId === "tactical") {
      camp.tactics.familiarity = Math.min(100, (camp.tactics.familiarity || 68) + 10);
      camp.roster.forEach((m) => {
        tryGrowFmAttr(m, "tactics", 1);
        tryGrowFmAttr(m, m.focusAttr || "concentration", 1);
      });
      flash(`🎯 전술 집중 훈련 완료! 전술이해·집중 훈련 성장(PA 상한 내) · 숙련도 +10% (-${def.cost}G)`);
    } else {
      camp.roster.forEach((m) => {
        m.hp = Math.max(10, m.hp - 6);
        m.morale = Math.max(30, (m.morale || 75) - 4);
        m.xp = (m.xp || 0) + 35;
        if ((m.age || 24) < 35) {
          tryGrowFmAttr(m, m.focusAttr || "melee", 1);
          tryGrowFmAttr(m, "stamina", 1);
        }
      });
      camp.tactics.familiarity = Math.min(100, (camp.tactics.familiarity || 68) + 7);
      flash(`🔥 지옥 특훈 완료! 집중 능력치·체력 성장(PA 상한 내) · 경험치 +35 (-${def.cost}G)`);
    }
    playSfx("command");
    onWorldTick();
  };

  const handleSetFocusAttr = (mercId, attrKey) => {
    const m = camp.roster.find((x) => x.id === mercId);
    if (!m) return;
    m.focusAttr = attrKey;
    playSfx("click");
    flash(`🎯 ${m.name}의 개별 집중 훈련 목표가 변경되었습니다.`);
    onWorldTick();
  };

  const handleRetireToCouncil = (mercId) => {
    const adv = retireMercToCouncil(camp, mercId);
    if (!adv) return;
    playSfx("command");
    flash(`🎖 ${adv.name}이(가) 현역에서 은퇴해 무급 평의회 교관/참모로 전직했습니다! (급료 절감)`);
    onWorldTick();
  };

  // CK3 Council, Camp Purpose & Major Decisions Handlers
  const handleAssignCouncil = (roleKey, mercId) => {
    camp.council[roleKey] = mercId;
    playSfx("click");
    flash("🏛 평의회 참모 임명이 갱신되었습니다.");
    onWorldTick();
  };

  const handleChangePurpose = (purposeId) => {
    camp.campPurpose = purposeId;
    playSfx("command");
    flash("⛺ 용병단 캠프 목적이 전환되었습니다!");
    onWorldTick();
  };

  const handleRunDecision = (decId) => {
    const cdMap = { feast: 60, hunt: 45, petition: 90 };
    if (cdMap[decId]) {
      const rem = cdMap[decId] - (world.day - (camp.cooldowns?.[decId] || -999));
      if (rem > 0) { flash(`이 결정은 ${rem}일 후에 다시 실행할 수 있습니다.`); return; }
    }
    if (decId === "feast") {
      if (camp.crowns < 60) { flash("대연회 개최에 60G가 필요합니다."); return; }
      camp.crowns -= 60;
      camp.cooldowns.feast = world.day;
      camp.stress = Math.max(0, (camp.stress || 18) - 30);
      camp.roster.forEach((m) => { m.morale = Math.min(100, (m.morale || 75) + 18); });
      if (selLord) selLord.opinionOfPlayer = (selLord.opinionOfPlayer || 0) + 15;
      stepDays(world, 3);
      applyCampaignDailyEconomy(world, camp, 3);
      playSfx("command");
      flash("🍷 대연회 개최! 스트레스 -30 · 전 용병 사기 +18% · 영주 호감 +15 (60일 쿨타임)");
    } else if (decId === "hunt") {
      if (camp.crowns < 45) { flash("대사냥 원정에 45G가 필요합니다."); return; }
      camp.crowns -= 45;
      camp.cooldowns.hunt = world.day;
      camp.stress = Math.max(0, (camp.stress || 18) - 25);
      camp.renown = (camp.renown || 60) + 22;
      camp.provisions = (camp.provisions || 40) + 15;
      stepDays(world, 3);
      applyCampaignDailyEconomy(world, camp, 3);
      playSfx("command");
      flash("🦌 대사냥 성공! 스트레스 -25 · 명성 +22 · 군량 +15 (45일 쿨타임)");
    } else if (decId === "petition") {
      if ((camp.renown || 0) < 100) { flash("군주 청원에는 명성 100 이상이 필요합니다."); return; }
      camp.cooldowns.petition = world.day;
      camp.renown -= 20;
      camp.crowns += 140;
      camp.provisions = (camp.provisions || 40) + 12;
      camp.stress = Math.min(100, (camp.stress || 18) + 10);
      playSfx("command");
      flash("🏛 군주 청원 수락! 후원금 +140G · 군량 +12 (90일 쿨타임)");
    } else if (decId === "marriage") {
      if (camp.spouseName) return;
      if (camp.crowns < 120) { flash("혼인 지참금 120G가 필요합니다."); return; }
      camp.crowns -= 120;
      const dyn = selLord?.dynastyId ? world.dynasties[selLord.dynastyId]?.name : "발크라 귀족가";
      camp.spouseName = `${dyn} 영애 엘레나`;
      camp.renown = (camp.renown || 60) + 45;
      camp.stress = Math.max(0, (camp.stress || 18) - 20);
      if (selLord) selLord.opinionOfPlayer = (selLord.opinionOfPlayer || 0) + 20;
      world.chronicle.unshift({
        day: world.day, year: world.year, month: world.month,
        text: `[혼인 동맹] 플레이어 단장이 ${camp.spouseName}와 성대한 혼례를 올렸다.`
      });
      playSfx("command");
      flash(`💍 ${camp.spouseName}와 혼인 동맹 체결! 명성 +45 · 스트레스 -20`);
    }
    onWorldTick();
  };

  // Battle Brothers Regional Trade & Escort Contract Handlers
  const handleBuyGood = (item) => {
    if (camp.crowns < item.buyPrice) { flash("크라운이 부족합니다."); return; }
    camp.crowns -= item.buyPrice;
    camp.cargo[item.id] = (camp.cargo[item.id] || 0) + 1;
    playSfx("click");
    onWorldTick();
  };

  const handleSellGood = (item) => {
    if (!(camp.cargo[item.id] > 0)) return;
    camp.cargo[item.id] -= 1;
    camp.crowns += item.sellPrice;
    playSfx("click");
    onWorldTick();
  };

  const handleAcceptContract = (ct) => {
    if (ct.type === "bounty") {
      camp.crowns += Math.round(ct.rewardGold * 0.25);
      camp.renown = (camp.renown || 60) + Math.round(ct.rewardRenown * 0.5);
      camp.completedContracts = (camp.completedContracts || 0) + 1;
      setTradeModal(null);
      flash(`⚔ 토벌 의뢰 수락! 착수금 지급 후 전투로 출정합니다.`);
      onStartTacticalBattle(playerCounty);
      return;
    }
    camp.activeContract = { ...ct, stepIndex: 0 };
    playSfx("command");
    flash(`🐪 의뢰 수락! ${ct.title} — 지도에 녹색 호위 경로가 표시됩니다.`);
    if (playerCounty) jumpTo(playerCounty.x, playerCounty.y, 0.34);
    onWorldTick();
  };

  const handleAdvanceContract = () => {
    const act = camp.activeContract;
    if (!act || !act.path) return;
    const nextIdx = act.stepIndex + 1;
    if (nextIdx >= act.path.length) return;

    const nextCid = act.path[nextIdx];
    const nextC = world.counties[nextCid];
    if (!nextC) return;

    // Deduct daily wages for 2-day travel
    const travelWage = Math.min(camp.crowns, Math.round(getDailyWageTotal(camp) * 0.5));
    camp.crowns -= travelWage;
    camp.playerCountyId = nextCid;
    setSelCountyId(nextCid);
    act.stepIndex = nextIdx;
    stepDays(world, 2);
    jumpTo(nextC.x, nextC.y, Math.max(camRect.scale, 0.38));

    if (nextIdx >= act.path.length - 1) {
      // Contract Completed!
      camp.crowns += act.rewardGold;
      camp.renown = (camp.renown || 60) + (act.rewardRenown || 15);
      if (act.rewardProvisions) camp.provisions = (camp.provisions || 40) + act.rewardProvisions;
      camp.completedContracts = (camp.completedContracts || 0) + 1;
      world.chronicle.unshift({
        day: world.day, year: world.year, month: world.month,
        text: `[의뢰 완료] 플레이어 용병단이 '${act.title}'을(를) 완수하고 ${act.rewardGold}G를 수령했다.`
      });
      camp.activeContract = null;
      playSfx("command");
      flash(`🎉 ${act.title} 완수! 보수 +${act.rewardGold}G · 명성 +${act.rewardRenown}`);
    } else {
      playSfx("click");
      flash(`🐪 ${nextC.name} 통과 (${nextIdx}/${act.path.length - 1}구간 · 2일 경과 · 급료 -${travelWage}G)`);
    }
    onWorldTick();
  };

  const handleAbandonContract = () => {
    camp.activeContract = null;
    camp.renown = Math.max(0, (camp.renown || 60) - 10);
    flash("의뢰를 포기했습니다 (명성 -10).");
    onWorldTick();
  };

  const openInspectorTab = (tab) => {
    if (drawerOpen && sideTab === tab) {
      setDrawerOpen(false);
    } else {
      setSideTab(tab);
      setDrawerOpen(true);
    }
    playSfx("click");
  };

  return (
    <div className="ck3-shell" data-ver={version}>
      {/* Fullscreen Panoramic PixiJS v8 GPU Continent Canvas */}
      <div className="ck3-map-stage">
        <PixiContinent
          world={world}
          tickVersion={version}
          mapMode={mapMode}
          selectedCountyId={selCounty?.id}
          playerCountyId={playerCountyId}
          activeContract={camp.activeContract}
          cameraCmd={camCmd}
          onSelectCounty={(cid) => {
            setSelCountyId(cid);
            setDrawerOpen(true);
            playSfx("click");
          }}
          onCameraChange={setCamRect}
        />
      </div>

      {/* Floating Toast Notification */}
      {toast && <div className="wm-toast">{toast}</div>}

      {/* CK3 TOP-LEFT: Era Crest + Global Finder Search Trigger */}
      <div className="ck3-top-left">
        <div className="ck3-brand-pill">
          <strong onClick={onGoTitle} title="타이틀 화면으로">심장을 벤 자</strong>
          <span className="ck3-sep">·</span>
          <span className="ck3-era-txt">{world.bookmarkName}</span>
          <span className="ck3-sep">·</span>
          <span className="ck3-zoom-txt">{zoomTierLabel}</span>
        </div>
        <button className="ck3-search-trigger" onClick={() => setSearchOpen(true)} title="대륙 검색 (단축키 C 또는 /)">
          <Search size={14} />
          <span>영지·인물·세력·가문 검색...</span>
          <kbd>C</kbd>
        </button>
      </div>

      {/* CK3 TOP-CENTER: Active Crusade Alert Banner */}
      {cr && cr.phase !== "dormant" && (
        <div className="crusade-banner ck3-crusade-top">
          <GiSkullCrack size={16} color="#ff8a94" />
          <span>
            <b>제{cr.count}차 {cr.name}</b> ({cr.phase === "preparing" ? "참전 서약 중" : `전쟁 점수 ${cr.warScore >= 0 ? "+" : ""}${cr.warScore}%`}) · 목표: <b>{world.duchies[cr.targetDuchyId]?.name}</b>
          </span>
          <button
            className="btn primary"
            style={{ minHeight: 24, padding: "2px 9px", fontSize: 11 }}
            onClick={() => {
              pledgeCrusade(world, "player_hero", true);
              camp.renown = (camp.renown || 60) + 30;
              flash("⚔ 십자군 참전 서약 완료! 기여도 1위 시 탈환 영지 하사!");
              onWorldTick();
            }}
          >
            참전 서약
          </button>
        </div>
      )}

      {/* CK3 Top-Center Current Situation Alert Pills */}
      <div className="ck3-alert-bar">
        {Object.values(camp.council || {}).filter(Boolean).length < 5 && (
          <button className="ck3-alert-pill" onClick={() => setCouncilModal("council")}>
            🏛 미배정 평의회 ({5 - Object.values(camp.council || {}).filter(Boolean).length})
          </button>
        )}
        {(camp.stress || 0) >= 55 && (
          <button className="ck3-alert-pill danger" onClick={() => setCouncilModal("decisions")}>
            💢 스트레스 높음 ({camp.stress}%) — 연회/사냥 권장
          </button>
        )}
        {camp.crowns >= 1500 && (camp.renown || 0) >= 150 && (
          <button className="ck3-alert-pill gold" onClick={() => { setDrawerOpen(true); setSideTab("county"); }}>
            👑 영주 봉작 가능!
          </button>
        )}
      </div>

      {/* Active Escort / Delivery Contract Live HUD Pill (Top-Center) */}
      {camp.activeContract && (
        <div className="crusade-banner ck3-escort-pill">
          <span>
            <b>{camp.activeContract.title}</b> ({camp.activeContract.stepIndex}/{Math.max(1, camp.activeContract.path.length - 1)}구간 · 보수 {camp.activeContract.rewardGold}G)
          </span>
          <button
            className="btn primary"
            style={{ minHeight: 24, padding: "2px 10px", fontSize: 11 }}
            onClick={handleAdvanceContract}
          >
            🐪 다음 구간 호위 (+2일)
          </button>
        </div>
      )}

      {/* CK3 TOP-RIGHT: Resource Ribbon (Treasury / Provisions / Intel / Renown / Domain) */}
      <div className="ck3-top-right">
        <div className="ck3-res-ribbon">
          <div className="ck3-res-item" title="금화 (크라운)">
            <span className="ck3-res-ic" style={{ color: "#f0c869", fontSize: 11, fontWeight: 800 }}>G</span>
            <b>{camp.crowns}</b>
          </div>
          <div className="ck3-res-item" title="군량 (행군 식량)">
            <span className="ck3-res-ic" style={{ color: "#9fd67a", fontSize: 11, fontWeight: 800 }}>식</span>
            <b>{camp.provisions ?? 40}</b>
          </div>
          <div className="ck3-res-item" title="첩보력" style={{ color: "#a8d2ff" }}>
            <span className="ck3-res-ic" style={{ color: "#8cc4ff", fontSize: 11, fontWeight: 800 }}>첩</span>
            <b>{camp.intel ?? 20}</b>
          </div>
          <div className="ck3-res-item" title="가문·용병단 명성" style={{ color: "#f3d484" }}>
            <span className="ck3-res-ic" style={{ color: "#f3d484", fontSize: 11, fontWeight: 800 }}>명</span>
            <b>{camp.renown ?? 60}</b>
          </div>
          <div className="ck3-res-item" title="직할 보유 영지">
            <GiCrown size={13} style={{ color: "#e8c468" }} />
            <b>{playerHeldCounties.length}/4</b>
          </div>
        </div>
        <div className="ck3-sys-btns">
          <button className="ck3-icon-btn" onClick={() => setSearchOpen(true)} title="대륙 검색 (C)"><Search size={15} /></button>
          <button className="ck3-icon-btn" onClick={onOpenCodex} title="대륙 도감"><UI_ICONS.book size={15} /></button>
          <button className="ck3-icon-btn" onClick={onGoTitle} title="타이틀 화면"><Home size={15} /></button>
        </div>
      </div>

      {/* CK3 COMPACT OBJECTIVE TRACKER (Clear Next Goal for New & Veteran Players!) */}
      <div
        style={{
          position: "absolute",
          top: 56,
          left: 14,
          zIndex: 14,
          maxWidth: 310,
          padding: "7px 11px",
          borderRadius: 8,
          background: "rgba(11, 15, 24, 0.84)",
          border: "1px solid rgba(212, 175, 98, 0.35)",
          backdropFilter: "blur(6px)",
          fontSize: 11.5,
          color: "#dce5f2",
          boxShadow: "0 6px 18px rgba(0,0,0,0.45)",
        }}
      >
        <div style={{ fontSize: 10, color: "#e6be6a", fontWeight: 800, letterSpacing: "0.06em", marginBottom: 2 }}>
          현재 원정 목표
        </div>
        {!isPlayerLord && ((camp.renown || 60) < 150 || camp.crowns < 1500) ? (
          <div style={{ lineHeight: 1.4 }}>
            던전 토벌·교역 의뢰로 <b>명성 150</b>({camp.renown || 60}/150) · <b>금화 1,500G</b>({camp.crowns}G) 확보
          </div>
        ) : !isPlayerLord ? (
          <div style={{ lineHeight: 1.4, color: "#9cf2b8" }}>
            영주 봉작 조건 달성! 원하는 영지를 선택해 <b>영주 봉작</b>을 획득하세요.
          </div>
        ) : (
          <div style={{ lineHeight: 1.4 }}>
            보유 영지 <b>{playerHeldCounties.length}곳</b> 운영 중 · 동부 마족 전선 및 십자군 원정 대비
          </div>
        )}
      </div>

      {/* CK3 BOTTOM-LEFT: Ruler / Captain Portrait Medallion + Core Actions */}
      <div className="ck3-bottom-left">
        <div className="ck3-portrait-medallion" onClick={() => onOpenSheet(leader?.id, "perks")} title="용병단 시트 & 성좌 퍽 열기 (M)">
          <img src={leaderPortrait} alt={leader?.name || "단장"} />
          {unspentPts > 0 && <span className="ck3-medallion-badge">{unspentPts}</span>}
        </div>
        <div className="ck3-ruler-card">
          <div className="ck3-ruler-title">
            <b>{leader?.name || "무명의 단장"}</b>
            <span className="ck3-rank-tag">{isPlayerLord ? `백작 영주` : "용병단장"}</span>
          </div>
          <div className="ck3-ruler-sub">
            현재 위치: <b>{playerCounty?.name || "-"}</b> · 부대원 {camp.roster.length}명 · 스트레스 <b style={{ color: (camp.stress || 0) >= 60 ? "#ff7a85" : "#8ef2b2" }}>{camp.stress || 0}%</b>
          </div>
          <div className="ck3-ruler-actions">
            <button className={`btn ${unspentPts ? "on" : ""}`} onClick={() => setFmOpen(true)}>
              <Users size={13} /> 스쿼드/영입
            </button>
            <button className="btn" onClick={() => setTradeModal("trade")}>
              <GiScales size={13} /> 교역/호위
            </button>
            <button className="btn primary" onClick={onOpenCamp}>
              <UI_ICONS.campfire size={13} /> 야영
            </button>
            <button className="btn" onClick={() => playerCounty && jumpTo(playerCounty.x, playerCounty.y, 0.44)} title="내 부대 위치로 이동">
              <Compass size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* CK3 BOTTOM-RIGHT: Map Modes + Minimap + Date & Speed Bar */}
      <div className="ck3-bottom-right">
        <div className="ck3-mapmode-strip">
          {MAP_MODES.map((m) => (
            <button key={m.id} className={`ck3-mode-btn ${mapMode === m.id ? "on" : ""}`} onClick={() => setMapMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>

        <div className="ck3-minimap-box">
          <svg
            className="wm-minimap"
            viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const wx = ((e.clientX - r.left) / r.width) * WORLD_W;
              const wy = ((e.clientY - r.top) / r.height) * WORLD_H;
              jumpTo(wx, wy, camRect.scale);
            }}
          >
            <rect x="0" y="0" width={WORLD_W} height={WORLD_H} fill="#091624" />
            <image
              href="./ui/continent-relief.jpg"
              x="0"
              y="0"
              width={WORLD_W}
              height={WORLD_H}
              preserveAspectRatio="none"
            />
            {Object.values(world.counties).map((c) =>
              c.polygon ? (
                <polygon
                  key={c.id}
                  points={c.polygon.map((p) => p.join(",")).join(" ")}
                  fill={c.id === playerCountyId ? "#ffe89e" : world.factions[c.factionId]?.color || "#666"}
                  fillOpacity={c.id === playerCountyId ? "0.78" : "0.24"}
                  stroke="#080b10"
                  strokeWidth="12"
                  strokeOpacity="0.35"
                />
              ) : null
            )}
            <rect
              x={camRect.vx}
              y={camRect.vy}
              width={camRect.vw}
              height={camRect.vh}
              fill="rgba(255,255,255,0.08)"
              stroke="#edd08c"
              strokeWidth="120"
            />
          </svg>
          <div className="ck3-zoom-stack">
            <button className="ck3-icon-btn" onClick={() => jumpTo(camRect.vx + camRect.vw / 2, camRect.vy + camRect.vh / 2, camRect.scale * 1.35)} title="확대"><ZoomIn size={13} /></button>
            <button className="ck3-icon-btn" onClick={() => jumpTo(camRect.vx + camRect.vw / 2, camRect.vy + camRect.vh / 2, camRect.scale * 0.74)} title="축소"><ZoomOut size={13} /></button>
            <button className="ck3-icon-btn" onClick={() => jumpTo(WORLD_W / 2, WORLD_H / 2, 0.11)} title="대륙 전체 보기"><Maximize2 size={13} /></button>
          </div>
        </div>

        {/* CK3 Date & Speed Ribbon */}
        <div className="ck3-time-bar">
          <span className="ck3-date-txt">{world.year}년 {world.month}월 {world.dayOfMonth}일</span>
          <div className="speed-grp">
            <button className={`btn ${speed === 0 ? "on" : ""}`} onClick={() => setSpeed(0)} title="일시정지 (Space)"><Pause size={12} /></button>
            <button className={`btn ${speed === 1 ? "on" : ""}`} onClick={() => setSpeed(1)} title="1배속"><Play size={12} /></button>
            <button className={`btn ${speed === 2 ? "on" : ""}`} onClick={() => setSpeed(2)} title="2배속">2×</button>
            <button className={`btn ${speed === 5 ? "on" : ""}`} onClick={() => setSpeed(5)} title="5배속"><FastForward size={12} /></button>
            <button className="btn" onClick={() => { stepDays(world, 30); applyCampaignDailyEconomy(world, camp, 30); onWorldTick(); }} title="1개월 진행 (+30일 · 급료/세수 정산)">+1월</button>
          </div>
        </div>
      </div>

      {/* CK3 RIGHT-EDGE VERTICAL ICON RAIL */}
      <div className="ck3-right-rail">
        <button className={`ck3-rail-btn ${drawerOpen && sideTab === "county" ? "on" : ""}`} onClick={() => openInspectorTab("county")} title="영지 정보">
          <GiCastle size={18} />
          <span>영지</span>
        </button>
        <button className={`ck3-rail-btn ${drawerOpen && sideTab === "lord" ? "on" : ""}`} onClick={() => openInspectorTab("lord")} title="영주 · 모략">
          <GiCrown size={18} />
          <span>영주</span>
        </button>
        <button className={`ck3-rail-btn ${inspectFactionId ? "on" : ""}`} onClick={() => selFaction && setInspectFactionId(selFaction.id)} title="국가 · 세력 상세 현황">
          <GiTowerFlag size={18} />
          <span>국가</span>
        </button>
        <button className={`ck3-rail-btn ${councilModal ? "on" : ""}`} onClick={() => setCouncilModal("council")} title="CK3 평의회 · 캠프 결정 (연회·사냥·혼인)">
          <GiScrollQuill size={18} />
          <span>결정</span>
        </button>
        <button className={`ck3-rail-btn ${fmOpen ? "on" : ""}`} onClick={() => setFmOpen(true)} title="FM 용병단 관리 · 전술 · 훈련 · 스카우트 · 재정">
          <Users size={17} />
          <span>스쿼드</span>
        </button>
        <button className={`ck3-rail-btn ${tradeModal ? "on" : ""}`} onClick={() => setTradeModal("trade")} title="배틀브라더스 교역 · 상단 호위 의뢰">
          <GiScales size={18} />
          <span>교역</span>
        </button>
        <button className={`ck3-rail-btn ${drawerOpen && sideTab === "crusade" ? "on" : ""}`} onClick={() => openInspectorTab("crusade")} title="십자군 · 라이벌 영웅">
          <GiCrossedSwords size={18} />
          <span>성전</span>
        </button>
        <button className={`ck3-rail-btn ${drawerOpen && sideTab === "chronicle" ? "on" : ""}`} onClick={() => openInspectorTab("chronicle")} title="대륙 연대기">
          <GiScrollUnfurled size={18} />
          <span>연대기</span>
        </button>
        <button className={`ck3-rail-btn ${searchOpen ? "on" : ""}`} onClick={() => setSearchOpen(true)} title="대륙 검색 (C)">
          <Search size={17} />
          <span>검색</span>
        </button>
      </div>

      {/* CK3 FLOATING CONTEXTUAL INSPECTOR DRAWER */}
      {drawerOpen && (
        <aside className="ck3-drawer">
          {selCounty && (
            <div
              style={{
                height: 88,
                margin: "-12px -12px 10px -12px",
                borderRadius: "10px 10px 0 0",
                backgroundImage: `linear-gradient(180deg, rgba(11,15,24,0.18) 0%, rgba(13,18,28,0.92) 100%), url("${
                  selFaction?.group === "demon" || selCounty.terrain === "wasteland"
                    ? "./ui/bg-demon.jpg"
                    : selFaction?.group === "elf" || selCounty.terrain === "forest"
                    ? "./ui/bg-elf.jpg"
                    : selFaction?.group === "dwarf" || selCounty.terrain === "mountain" || selCounty.terrain === "hills"
                    ? "./ui/bg-dwarf.jpg"
                    : "./ui/camp-bg.jpg"
                }")`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                borderBottom: "1px solid rgba(212,175,98,0.28)",
                position: "relative",
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
                padding: "8px 12px",
              }}
            >
              <div>
                <h2 style={{ margin: 0, textShadow: "0 2px 8px rgba(0,0,0,0.95)" }}>{selCounty?.name}</h2>
                <div style={{ fontSize: 11.5, color: selFaction?.color, fontWeight: 700, display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", textShadow: "0 1px 4px rgba(0,0,0,0.95)" }}>
                  <button
                    className="ck3-inline-link"
                    style={{ color: selFaction?.color, fontWeight: 800, fontSize: 12 }}
                    onClick={() => selFaction && setInspectFactionId(selFaction.id)}
                    title="국가 상세 현황 보기"
                  >
                    🏛 {selFaction?.name}
                  </button>
                  <span style={{ opacity: 0.85, color: "#dce4f2" }}>· {selDuchy?.name}</span>
                  {selCounty?.besiegedByArmyId && <span style={{ color: "#ff7878" }}>· 🔥 공성 중!</span>}
                </div>
              </div>
              <button className="ck3-icon-btn" onClick={() => setDrawerOpen(false)} title="패널 접기">
                <ChevronRight size={15} />
              </button>
            </div>
          )}

          {/* Quick Contextual Action Row */}
          <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
            {isAdjacent && (
              <button className="btn primary" style={{ flex: 1 }} onClick={handleMarch}>
                <GiTowerFlag size={13} /> 행군 (3일 · 식량-3)
              </button>
            )}
            {isAtSelected && (
              <button className="btn primary" style={{ flex: 1 }} onClick={() => onStartTacticalBattle(selCounty)}>
                <GiCrossedSwords size={14} /> 전술 전투 정찰
              </button>
            )}
            {selCounty && !playerHeldCounties.includes(selCounty.id) && (
              <button
                className="btn"
                style={{ borderColor: "var(--gold)", color: "var(--gold2)" }}
                onClick={handleClaimLordship}
                title={`영주 봉작/성채 매입 (${lordshipGoldCost.toLocaleString()}G · 명성 ${lordshipRenownReq} 필요)`}
              >
                <GiCrown size={13} /> 영주 봉작 ({lordshipGoldCost.toLocaleString()}G · 명성 {lordshipRenownReq})
              </button>
            )}
          </div>

          <div className="tab-bar" style={{ margin: "0 0 8px", paddingBottom: 6 }}>
            <button className={`tab-btn ${sideTab === "county" ? "on" : ""}`} onClick={() => setSideTab("county")}><GiCastle size={12} /> 영지</button>
            <button className={`tab-btn ${sideTab === "lord" ? "on" : ""}`} onClick={() => setSideTab("lord")}><GiCrown size={12} /> 영주</button>
            <button className={`tab-btn ${sideTab === "crusade" ? "on" : ""}`} onClick={() => setSideTab("crusade")}><GiCrossedSwords size={12} /> 성전</button>
            <button className={`tab-btn ${sideTab === "chronicle" ? "on" : ""}`} onClick={() => setSideTab("chronicle")}><GiScrollUnfurled size={12} /> 연대기</button>
          </div>

          <div className="ck3-drawer-body">
            {sideTab === "county" && selCounty && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="stats">
                  <div className="stat"><span>월 세수</span><b>+{selCounty.monthlyTax}G</b></div>
                  <div className="stat"><span>징집병</span><b>{selCounty.levies}/{selCounty.maxLevies}</b></div>
                  <div className="stat"><span>치안/개발</span><b>{selCounty.control}% · Lv.{selCounty.development}</b></div>
                  <div className="stat"><span>특산품</span><b>{GOOD_MAP[selCounty.tradeGood]?.name || selCounty.tradeGood}</b></div>
                </div>
                <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                  지형: <b>{selCounty.terrain}</b> · 문화: <b>{selCounty.culture}</b> · 신앙: <b>{selCounty.faith}</b>
                </div>

                {localSite && (
                  <div className="mcard" style={{ borderColor: localSite.type === "shrine" ? "#f0c969" : "#d95b66" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <b style={{ color: localSite.type === "shrine" ? "#ffe38e" : "#ff9fa6" }}>
                        {localSite.type === "bandit" ? "🏴 " : localSite.type === "dungeon" ? "💀 " : localSite.type === "rift" ? "🔥 " : "⛩ "}
                        {localSite.name}
                      </b>
                      <span className="pill" style={{ fontSize: 10 }}>{localSite.danger}</span>
                    </div>
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>
                      예상 보상: 🪙 {localSite.rewardGold}G · ⭐ 명성 +{localSite.rewardRenown}
                    </div>
                    <button
                      className="btn primary"
                      style={{ marginTop: 4, minHeight: 28, fontSize: 11.5 }}
                      disabled={!isAtSelected}
                      onClick={() => handleExploreSite(localSite)}
                    >
                      {!isAtSelected
                        ? "이 영지로 행군 후 탐험 가능"
                        : localSite.type === "shrine"
                          ? "⛩ 고대 성소 참배 (전원 회복 · 보상)"
                          : "⚔ 장소 소탕 · 탐험 출정"}
                    </button>
                  </div>
                )}

                {localArmies.length > 0 && (
                  <div className="mcard" style={{ borderColor: "var(--gold)" }}>
                    <b style={{ color: "var(--gold2)" }}>주둔 군단 · 용병단 ({localArmies.length})</b>
                    <div style={{ fontSize: 10.5, color: "var(--muted)", marginBottom: 4 }}>
                      군단은 영지를 공성·점령하거나 국경을 순찰합니다. 용병단으로 요격하거나 참전 계약을 맺을 수 있습니다.
                    </div>
                    {localArmies.map((a) => {
                      const af = a.factionId ? world.factions[a.factionId] : null;
                      const isDemon = af?.group === "demon";
                      return (
                        <div key={a.id} style={{ padding: "5px 0", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                          <div style={{ fontSize: 11.5, display: "flex", justifyContent: "space-between" }}>
                            <span>{a.isMercenary ? "🚩 " : "🛡 "}{a.name}</span>
                            <b>병력 {a.strength}</b>
                          </div>
                          <div style={{ display: "flex", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
                            <button className="ck3-chip-btn war" onClick={() => handleArmyAction(a, "intercept")}>
                              ⚔ 요격 전투
                            </button>
                            {!isDemon && (
                              <button className="ck3-chip-btn" onClick={() => handleArmyAction(a, "contract")}>
                                🤝 용병 참전 (+85G)
                              </button>
                            )}
                            {a.isMercenary && (
                              <button className="ck3-chip-btn" onClick={() => handleArmyAction(a, "intel")}>
                                👁 정보 교류 (-20G)
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--gold2)" }}>하위 남작령 ({selCounty.baronyIds.length}곳 · 슬롯 6)</div>
                {selCounty.baronyIds.map((bid) => {
                  const b = world.baronies[bid];
                  if (!b) return null;
                  const nextBld = b.type === "castle" ? "stables_t1" : b.type === "city" ? "guildhall_t1" : "watchtower_t1";
                  const nextDef = BUILDINGS[nextBld];
                  const canBuild = !b.buildings.includes(nextBld) && b.buildings.length < b.slots;
                  return (
                    <div key={bid} className="mcard">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <b><GiCastle size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />{b.name}</b>
                        <span style={{ fontSize: 10.5, color: "var(--muted)" }}>{b.buildings.length}/{b.slots} 슬롯</span>
                      </div>
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                        {b.buildings.map((bk) => (
                          <span key={bk} className="pill" style={{ fontSize: 10.5 }} title={formatBldEffects(BUILDINGS[bk])}>
                            {BUILDINGS[bk]?.name || bk}
                          </span>
                        ))}
                      </div>
                      {canBuild && nextDef && (
                        <div style={{ marginTop: 5, display: "flex", flexDirection: "column", gap: 3 }}>
                          <div style={{ fontSize: 10.5, color: "#9bf2ba" }}>
                            건설 효과: <b>{formatBldEffects(nextDef)}</b>
                          </div>
                          <button className="btn" style={{ minHeight: 27, fontSize: 11 }} onClick={() => handleBuild(bid, nextBld)}>
                            ⚒ {nextDef.name} 건설 ({nextDef.cost}G)
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {sideTab === "lord" && selLord && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="mcard" style={{ borderColor: selFaction?.color }}>
                  <div style={{ fontSize: 10.5, color: "var(--gold2)", fontWeight: 800 }}>
                    {selDyn?.name || "독립 가문"} · {selLord.rank.toUpperCase()} · {selLord.age}세
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                    <b style={{ fontSize: 15, cursor: "pointer" }} onClick={() => setInspectCharId(selLord.id)}>{selLord.name}</b>
                    <button className="btn" style={{ minHeight: 24, padding: "2px 8px", fontSize: 11 }} onClick={() => setInspectCharId(selLord.id)}>
                      👤 인물 상세
                    </button>
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                    성격: {selLord.traits.join(" · ")} | 호감도: <b>{selLord.opinionOfPlayer >= 0 ? `+${selLord.opinionOfPlayer}` : selLord.opinionOfPlayer}</b>
                  </div>
                  <div className="stats" style={{ marginTop: 4 }}>
                    <div className="stat"><span>무력/전투</span><b>{selLord.stats.martial}/{selLord.stats.prowess}</b></div>
                    <div className="stat"><span>외교/관리</span><b>{selLord.stats.diplomacy}/{selLord.stats.stewardship}</b></div>
                    <div className="stat"><span>계략/학식</span><b>{selLord.stats.intrigue}/{selLord.stats.learning}</b></div>
                    <div className="stat"><span>보유 금화</span><b>{selLord.gold}G</b></div>
                  </div>
                  {selLord.secretKnownByPlayer && selLord.secret && (
                    <div style={{ fontSize: 11.5, padding: "6px 8px", borderRadius: 6, background: "rgba(0,0,0,0.45)", border: "1px solid #7c52a3", color: "#e6c8ff", marginTop: 4 }}>
                      🗝 <b>포착된 비밀:</b> "{selLord.secret}"
                    </div>
                  )}
                  <div className="mbtns" style={{ marginTop: 6 }}>
                    <button className="btn" onClick={() => handleStartScheme("find_secret")}>👁 비밀 캐기 (첩보 15)</button>
                    <button className="btn" onClick={() => handleStartScheme("sway")}>🤝 환심 사기</button>
                    <button className="btn" style={{ borderColor: "#9c3844", color: "#ffa8b0" }} onClick={() => handleStartScheme("assassinate")}>🗡 암살 모략</button>
                  </div>
                </div>

                <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--gold2)" }}>진행 중인 대륙 모략 ({world.schemes.filter((s) => s.active).length})</div>
                {world.schemes.filter((s) => s.active).slice(0, 6).map((s) => (
                  <div key={s.id} className="mcard" style={{ padding: "6px 9px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                      <b>{s.type} → {world.characters[s.targetId]?.name}</b>
                      <span style={{ color: "var(--gold2)" }}>{Math.min(100, s.progress)}%</span>
                    </div>
                    <div className="wm-hpbar"><i style={{ width: `${Math.min(100, s.progress)}%`, background: "#b370f2" }} /></div>
                  </div>
                ))}
              </div>
            )}

            {sideTab === "crusade" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="mcard" style={{ borderColor: "#c44552" }}>
                  <b style={{ color: "#ff9aa2" }}>{cr.name}</b>
                  <span className="mstat">
                    상태: <b>{cr.phase === "dormant" ? `잠복 (${Math.max(0, cr.triggerDay - world.day)}일 후 발동 예정)` : cr.phase === "preparing" ? "참전 서약 진행 중" : `전면 성전 중 (점수 ${cr.warScore}%)`}</b>
                  </span>
                  <span className="mstat">참전 세력: {cr.pledgedFactionIds.length}개 · 누적 영웅 영주 봉작: {world.stats.heroesLanded}명</span>
                </div>

                <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--gold2)" }}>대륙 라이벌 영웅 용병단장 (상위 12명 / 총 40명)</div>
                {world.heroCaptainIds
                  .map((id) => world.characters[id])
                  .filter((h) => h && h.alive)
                  .sort((a, b) => b.renown - a.renown)
                  .slice(0, 12)
                  .map((h) => (
                    <div
                      key={h.id}
                      className="mcard"
                      style={{ padding: "6px 9px", cursor: "pointer", borderColor: h.rank !== "captain" ? "var(--gold)" : undefined }}
                      onClick={() => setInspectCharId(h.id)}
                      title="클릭하여 인물 상세 보기"
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                        <b>{h.rank !== "captain" ? "👑 " : "⚔ "}{h.name}</b>
                        <span style={{ color: "var(--gold2)" }}>명성 {h.renown}</span>
                      </div>
                      <span className="mstat">
                        {h.role} · 무력 {h.stats.martial} · {h.rank !== "captain" ? `영주 (${h.heldCountyIds.length}영지)` : "무토지 용병단장"}
                      </span>
                    </div>
                  ))}
              </div>
            )}

            {sideTab === "chronicle" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="mcard" style={{ padding: "6px 9px", fontSize: 11, color: "var(--muted)" }}>
                  누적 역사: 전쟁 {world.stats.warsStarted} · 반란 {world.stats.rebellions} · 상속 {world.stats.successions} · 모략 {world.stats.schemesCompleted} · 영토 변동 {world.stats.countiesFlipped}
                </div>
                {(world.chronicle || []).slice(0, 35).map((c, i) => (
                  <div key={i} className="mcard" style={{ padding: "7px 9px" }}>
                    <span style={{ fontSize: 10.5, color: "var(--gold2)", fontWeight: 800 }}>{c.year}년 {c.month}월 (제 {c.day}일)</span>
                    <span style={{ fontSize: 12 }}>{c.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* CK3 CHARACTER & TITLE FINDER MODAL (Shortcut: C or /) */}
      {searchOpen && (
        <div className="ck3-finder-backdrop" onClick={() => setSearchOpen(false)}>
          <div className="ck3-finder-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ck3-finder-head">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Search size={17} color="var(--gold2)" />
                <h3>대륙 통합 검색 (CK3 Finder)</h3>
                <span className="ck3-finder-hint">영지 · 세력 · 공국 · 인물 · 가문 · 용병단 즉시 탐색</span>
              </div>
              <button className="ck3-icon-btn" onClick={() => setSearchOpen(false)} title="닫기 (Esc)"><X size={15} /></button>
            </div>

            <div className="ck3-finder-controls">
              <div className="ck3-finder-input-wrap">
                <Search size={14} color="var(--muted)" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="이름, 세력, 특산품(강철·은광석), 지형(mountain·forest), 성격 검색..."
                />
                {searchQuery && (
                  <button className="ck3-clear-btn" onClick={() => setSearchQuery("")}><X size={13} /></button>
                )}
              </div>
              <select className="ck3-sort-select" value={searchSort} onChange={(e) => setSearchSort(e.target.value)}>
                <option value="power">영향력·능력순</option>
                <option value="name">가나다순</option>
              </select>
            </div>

            <div className="ck3-finder-cats">
              {SEARCH_CATS.map((cat) => (
                <button
                  key={cat.id}
                  className={`ck3-cat-pill ${searchCat === cat.id ? "on" : ""}`}
                  onClick={() => setSearchCat(cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="ck3-finder-list">
              {searchResults.length === 0 ? (
                <div className="ck3-finder-empty">일치하는 검색 결과가 없습니다.</div>
              ) : (
                searchResults.map((item, idx) => (
                  <button key={`${item.kind}_${idx}`} className="ck3-finder-row" onClick={() => handleSelectSearchResult(item)}>
                    <span className="ck3-finder-badge" style={{ borderColor: item.color, color: item.color }}>
                      {item.badge}
                    </span>
                    <div className="ck3-finder-info">
                      <b>{item.title}</b>
                      <span>{item.sub}</span>
                    </div>
                    <span className="ck3-finder-go">이동 →</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {/* CK3 CHARACTER DETAIL SHEET MODAL */}
      {inspectCharId && (
        <CharacterDetailModal
          world={world}
          charId={inspectCharId}
          onClose={() => setInspectCharId(null)}
          onOpenChar={(id) => { setInspectFactionId(null); setInspectCharId(id); }}
          onOpenRealm={(fid) => { setInspectCharId(null); setInspectFactionId(fid); }}
          onJumpCounty={handleJumpToCounty}
          onStartScheme={(type, ch) => handleStartScheme(type, ch)}
        />
      )}

      {/* CK3 REALM / NATION DETAIL SHEET MODAL */}
      {inspectFactionId && (
        <RealmDetailModal
          world={world}
          factionId={inspectFactionId}
          onClose={() => setInspectFactionId(null)}
          onOpenChar={(id) => { setInspectFactionId(null); setInspectCharId(id); }}
          onOpenRealm={(fid) => setInspectFactionId(fid)}
          onJumpCounty={handleJumpToCounty}
        />
      )}
      {/* FM SQUAD MANAGEMENT, TACTICS, TRAINING, SCOUTING & FINANCE MODAL */}
      {fmOpen && (
        <FmMercenaryModal
          camp={camp}
          world={world}
          playerCountyId={playerCountyId}
          onClose={() => setFmOpen(false)}
          onRecruit={handleRecruitMerc}
          onToggleStarter={handleToggleStarter}
          onExtendContract={handleExtendContract}
          onReleaseMerc={handleReleaseMerc}
          onOpenSheet={onOpenSheet}
          onTeamTalk={handleTeamTalk}
          onSetCaptain={handleSetCaptain}
          onChangeMentality={handleChangeMentality}
          onRunTraining={handleRunTraining}
          onSetFocusAttr={handleSetFocusAttr}
          onRetireToCouncil={handleRetireToCouncil}
        />
      )}

      {/* CK3 COUNCIL, CAMP PURPOSE & MAJOR DECISIONS MODAL */}
      {councilModal && (
        <Ck3CouncilDecisionsModal
          camp={camp}
          world={world}
          playerCountyId={playerCountyId}
          initialTab={councilModal}
          onClose={() => setCouncilModal(null)}
          onAssignCouncil={handleAssignCouncil}
          onChangePurpose={handleChangePurpose}
          onRunDecision={handleRunDecision}
        />
      )}

      {/* BATTLE BROTHERS REGIONAL TRADE & ESCORT CONTRACTS MODAL */}
      {tradeModal && (
        <TradeContractModal
          camp={camp}
          world={world}
          playerCountyId={playerCountyId}
          initialTab={tradeModal}
          onClose={() => setTradeModal(null)}
          onBuyGood={handleBuyGood}
          onSellGood={handleSellGood}
          onAcceptContract={handleAcceptContract}
          onAdvanceContract={handleAdvanceContract}
          onAbandonContract={handleAbandonContract}
        />
      )}
      {/* BATTLE BROTHERS ROAD / TRAVEL EVENT POPUP */}
      {roadEvent && (
        <div className="ck3-finder-backdrop">
          <div className="ck3-sheet-modal" style={{ width: "min(540px, 94vw)" }} onClick={(e) => e.stopPropagation()}>
            <div className="ck3-sheet-header">
              <div>
                <span className="ck3-sheet-rank">{roadEvent.badge}</span>
                <h2 style={{ margin: "6px 0 0", fontSize: 19, color: "var(--gold2)" }}>{roadEvent.title}</h2>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6, color: "#dce2ec" }}>{roadEvent.desc}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 7, marginTop: 6 }}>
              {roadEvent.choices.map((ch) => (
                <button
                  key={ch.id}
                  className={`btn ${ch.tone === "primary" ? "primary" : ""}`}
                  style={ch.tone === "danger" ? { borderColor: "#9c3844", color: "#ffa8b0", justifyContent: "flex-start" } : { justifyContent: "flex-start" }}
                  onClick={() => handleResolveRoadEvent(ch.id)}
                >
                  {ch.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
