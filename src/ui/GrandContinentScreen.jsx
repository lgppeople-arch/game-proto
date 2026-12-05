import React, { useEffect, useState } from "react";
import { Home, Users, Pause, Play, FastForward, Compass, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import PixiContinent from "../map/PixiContinent.jsx";
import { WORLD_W, WORLD_H, BUILDINGS, TRADE_GOODS } from "../sim/worldGen.js";
import { stepDay, stepDays, startScheme, pledgeCrusade, constructBuilding } from "../sim/simulation.js";
import { playSfx } from "../audio/sfx.js";
import { UI_ICONS } from "./GameIcons.jsx";
import { GiCrown, GiCastle, GiCrossedSwords, GiScrollUnfurled, GiSkullCrack } from "react-icons/gi";

const MAP_MODES = [
  { id: "faction", label: "세력" },
  { id: "duchy",   label: "공국" },
  { id: "economy", label: "경제" },
  { id: "levies",  label: "병력" },
  { id: "crusade", label: "십자군" },
];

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
  const [camRect, setCamRect] = useState({ vx: 0, vy: 0, vw: 4000, vh: 2600, scale: 0.24 });
  const [camCmd, setCamCmd] = useState(null);
  const [toast, setToast] = useState("");

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3800);
  };

  // Real-time CK3 day ticker (Pause / 1x / 2x / 5x)
  useEffect(() => {
    if (!speed || !world) return;
    const ms = SPEED_MS[speed] || 400;
    const id = setInterval(() => {
      stepDay(world);
      onWorldTick();
    }, ms);
    return () => clearInterval(id);
  }, [speed, world, onWorldTick]);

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
  const cr = world.crusade;

  const zoomTierLabel =
    camRect.scale < 0.16 ? "1단계: 대륙(20세력)"
    : camRect.scale < 0.36 ? "2단계: 공국(60공국)"
    : camRect.scale < 0.48 ? "3단계: 백작령(300영지)"
    : "4단계: 남작령(900거점)";

  const handleMarch = () => {
    if (!isAdjacent) return;
    if ((camp.provisions || 0) >= 3) camp.provisions -= 3;
    else {
      camp.provisions = 0;
      camp.roster.forEach((m) => { m.hp = Math.max(1, m.hp - 3); });
    }
    camp.playerCountyId = selCounty.id;
    stepDays(world, 3);
    playSfx("command");
    flash(`${selCounty.name}(${selFaction?.name})으로 행군 완료! (3일 경과)`);
    onWorldTick();
  };

  const handleClaimLordship = () => {
    if (!selCounty) return;
    if (camp.crowns < 280) { flash("영주 봉작/성채 매입에 280 크라운이 필요합니다."); return; }
    camp.crowns -= 280;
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

  const handleStartScheme = (type) => {
    if (!selLord) return;
    if (type === "find_secret" && (camp.intel || 0) < 15) { flash("첩보력 15가 필요합니다."); return; }
    if (type === "find_secret") camp.intel -= 15;
    const actorId = world.heroCaptainIds[0];
    startScheme(world, { type, actorId, targetId: selLord.id, power: 22 });
    playSfx("card");
    flash(`${selLord.name} 대상 '${type === "find_secret" ? "비밀 캐기" : type === "assassinate" ? "암살 모략" : "환심 사기"}' 모략 개시!`);
    onWorldTick();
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

  const jumpTo = (x, y, scale) => setCamCmd({ id: Date.now() + Math.random(), x, y, scale });

  return (
    <div className="wm-app" data-ver={version}>
      {/* CK3 Top Resource & Time-Speed Bar */}
      <header className="top">
        <div className="brand">
          <h1 onClick={onGoTitle} title="타이틀 화면으로">심장을 벤 자</h1>
          <small>{world.bookmarkName} · {isPlayerLord ? `👑 백작 영주 (${playerHeldCounties.length}영지)` : "⚔ 무토지 용병단장"}</small>
        </div>

        {/* CK3 Date & Speed Controls */}
        <div className="meta">
          <span className="pill" style={{ borderColor: "var(--gold)", color: "var(--gold2)" }}>
            <b>{world.year}년 {world.month}월 {world.dayOfMonth}일</b>
          </span>
          <div className="speed-grp">
            <button className={`btn ${speed === 0 ? "on" : ""}`} onClick={() => setSpeed(0)} title="일시정지"><Pause size={12} /></button>
            <button className={`btn ${speed === 1 ? "on" : ""}`} onClick={() => setSpeed(1)} title="1배속"><Play size={12} />1×</button>
            <button className={`btn ${speed === 2 ? "on" : ""}`} onClick={() => setSpeed(2)} title="2배속">2×</button>
            <button className={`btn ${speed === 5 ? "on" : ""}`} onClick={() => setSpeed(5)} title="5배속"><FastForward size={12} />5×</button>
            <button className="btn" onClick={() => { stepDays(world, 30); onWorldTick(); }} title="1개월 진행">+1월</button>
          </div>
          <span className="pill">🪙 <b>{camp.crowns}</b></span>
          <span className="pill">🌾 <b>{camp.provisions ?? 40}</b></span>
          <span className="pill" style={{ color: "#b5d4ff" }}>👁 <b>{camp.intel ?? 20}</b></span>
          <span className="pill" style={{ color: "#ffd970" }}>⭐ <b>{camp.renown ?? 60}</b></span>
        </div>

        <div className="btns">
          <button className={`btn ${unspentPts ? "on" : ""}`} onClick={() => onOpenSheet(camp.roster[0]?.id, "perks")}>
            <Users size={14} /> 용병단 <kbd>M</kbd> {unspentPts > 0 && <span className="r-badge">{unspentPts}</span>}
          </button>
          <button className="btn" onClick={onOpenCodex}><UI_ICONS.book size={15} /> 도감</button>
          <button className="btn" onClick={onGoTitle} title="타이틀"><Home size={14} /></button>
        </div>
      </header>

      {/* Main Split: 12000x8000 PixiJS WebGL Continent + CK3 Inspector */}
      <div className="wm-main grand" style={{ gridRow: "span 2" }}>
        <div className="wm-board gothic-frame">
          {toast && <div className="wm-toast">{toast}</div>}

          {/* Top-Left Semantic Zoom Badge */}
          <div className="wm-zoom-badge">
            GPU 12,000×8,000 · {zoomTierLabel} · 80 AI 군단 · 1,100+ NPC
          </div>

          {/* Live Crusade Banner (Top-Center when active/preparing) */}
          {cr && cr.phase !== "dormant" && (
            <div className="crusade-banner">
              <GiSkullCrack size={16} color="#ff8a94" />
              <span>
                <b>제{cr.count}차 {cr.name}</b> ({cr.phase === "preparing" ? "참전 서약 중" : `전쟁 점수 ${cr.warScore >= 0 ? "+" : ""}${cr.warScore}%`}) · 목표: <b>{world.duchies[cr.targetDuchyId]?.name}</b>
              </span>
              <button
                className="btn primary"
                style={{ minHeight: 24, padding: "2px 8px", fontSize: 11 }}
                onClick={() => {
                  pledgeCrusade(world, "player_hero", true);
                  camp.renown = (camp.renown || 60) + 30;
                  flash("⚔ 십자군 참전 서약 완료! 기여도 1위 시 탈환 영지 하사!");
                  onWorldTick();
                }}
              >
                십자군 참전 서약
              </button>
            </div>
          )}

          {/* PixiJS v8 GPU Continent Canvas */}
          <PixiContinent
            world={world}
            tickVersion={version}
            mapMode={mapMode}
            selectedCountyId={selCounty?.id}
            playerCountyId={playerCountyId}
            cameraCmd={camCmd}
            onSelectCounty={(cid) => {
              setSelCountyId(cid);
              playSfx("click");
            }}
            onCameraChange={setCamRect}
          />

          {/* Bottom-Left Interactive Minimap */}
          <div className="wm-minimap-wrap">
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
              <rect x="0" y="0" width={WORLD_W} height={WORLD_H} fill="#0c1b2a" />
              {(world.lakePolygons || []).map((lp, li) => (
                <polygon
                  key={`lk_${li}`}
                  points={lp.map((p) => p.join(",")).join(" ")}
                  fill="#236b8e"
                  stroke="#72c8ea"
                  strokeWidth="22"
                />
              ))}
              {Object.values(world.counties).map((c) =>
                c.polygon ? (
                  <polygon
                    key={c.id}
                    points={c.polygon.map((p) => p.join(",")).join(" ")}
                    fill={c.id === playerCountyId ? "#ffe89e" : world.factions[c.factionId]?.color || "#666"}
                    fillOpacity="0.85"
                    stroke="#09070c"
                    strokeWidth="18"
                  />
                ) : null
              )}
              <rect
                x={camRect.vx}
                y={camRect.vy}
                width={camRect.vw}
                height={camRect.vh}
                fill="rgba(255,255,255,0.08)"
                stroke="#ffe89e"
                strokeWidth="120"
              />
            </svg>
            <div className="wm-cam-btns">
              <button className="btn" onClick={() => jumpTo(camRect.vx + camRect.vw / 2, camRect.vy + camRect.vh / 2, camRect.scale * 1.35)} title="확대"><ZoomIn size={13} /></button>
              <button className="btn" onClick={() => jumpTo(camRect.vx + camRect.vw / 2, camRect.vy + camRect.vh / 2, camRect.scale * 0.74)} title="축소"><ZoomOut size={13} /></button>
              <button className="btn" onClick={() => playerCounty && jumpTo(playerCounty.x, playerCounty.y, 0.42)} title="내 부대로"><Compass size={13} /></button>
              <button className="btn" onClick={() => jumpTo(WORLD_W / 2, WORLD_H / 2, 0.11)} title="대륙 전체"><Maximize2 size={13} /></button>
            </div>
          </div>

          {/* Bottom-Center 5 Map Mode Filter Bar */}
          <div className="mapmode-bar">
            {MAP_MODES.map((m) => (
              <button key={m.id} className={`btn ${mapMode === m.id ? "on" : ""}`} onClick={() => setMapMode(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right CK3 Contextual Inspector */}
        <aside className="wm-side grand-side">
          <div className="card" style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6, marginBottom: 6 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 17.5 }}>{selCounty?.name}</h2>
                <div style={{ fontSize: 11.5, color: selFaction?.color, fontWeight: 700 }}>
                  {selFaction?.name} · {selDuchy?.name}
                  {selCounty?.besiegedByArmyId && <span style={{ color: "#ff7878" }}> · 🔥 공성 중!</span>}
                </div>
              </div>
              <button className="btn primary" onClick={onOpenCamp}><UI_ICONS.campfire size={14} /> 야영</button>
            </div>

            {/* Quick Contextual Action Row */}
            <div style={{ display: "flex", gap: 6, marginBottom: 7, flexWrap: "wrap" }}>
              {isAdjacent && (
                <button className="btn primary" style={{ flex: 1 }} onClick={handleMarch}>
                  🚩 행군 (3일 · 군량-3)
                </button>
              )}
              {isAtSelected && (
                <button className="btn primary" style={{ flex: 1 }} onClick={() => onStartTacticalBattle(selCounty)}>
                  <GiCrossedSwords size={14} /> 전술 전투 출정
                </button>
              )}
              {selCounty && !playerHeldCounties.includes(selCounty.id) && (
                <button className="btn" style={{ borderColor: "var(--gold)", color: "var(--gold2)" }} onClick={handleClaimLordship} title="영주 봉작/성채 매입 (280G)">
                  <GiCrown size={13} /> 영주 승격 (280G)
                </button>
              )}
            </div>

            <div className="tab-bar" style={{ margin: "2px 0 8px", paddingBottom: 6 }}>
              <button className={`tab-btn ${sideTab === "county" ? "on" : ""}`} onClick={() => setSideTab("county")}>🏰 영지</button>
              <button className={`tab-btn ${sideTab === "lord" ? "on" : ""}`} onClick={() => setSideTab("lord")}>👑 영주·모략</button>
              <button className={`tab-btn ${sideTab === "crusade" ? "on" : ""}`} onClick={() => setSideTab("crusade")}>⚔ 십자군·영웅</button>
              <button className={`tab-btn ${sideTab === "chronicle" ? "on" : ""}`} onClick={() => setSideTab("chronicle")}>📜 연대기</button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", paddingRight: 2 }}>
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

                  {localArmies.length > 0 && (
                    <div className="mcard" style={{ borderColor: "#b88a48" }}>
                      <b style={{ color: "var(--gold2)" }}>주둔 군단 ({localArmies.length})</b>
                      {localArmies.map((a) => (
                        <div key={a.id} style={{ fontSize: 11.5, display: "flex", justifyContent: "space-between" }}>
                          <span>{a.isMercenary ? "◆ " : "■ "}{a.name}</span>
                          <b>병력 {a.strength}</b>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--gold2)" }}>하위 남작령 ({selCounty.baronyIds.length}곳 · 슬롯 6)</div>
                  {selCounty.baronyIds.map((bid) => {
                    const b = world.baronies[bid];
                    if (!b) return null;
                    const nextBld = b.type === "castle" ? "stables_t1" : b.type === "city" ? "guildhall_t1" : "watchtower_t1";
                    const canBuild = !b.buildings.includes(nextBld) && b.buildings.length < b.slots;
                    return (
                      <div key={bid} className="mcard">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <b><GiCastle size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />{b.name}</b>
                          <span style={{ fontSize: 10.5, color: "var(--muted)" }}>{b.buildings.length}/{b.slots} 슬롯</span>
                        </div>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          {b.buildings.map((bk) => (
                            <span key={bk} className="pill" style={{ fontSize: 10.5 }}>{BUILDINGS[bk]?.name || bk}</span>
                          ))}
                        </div>
                        {canBuild && (
                          <button className="btn" style={{ marginTop: 4, minHeight: 26, fontSize: 11 }} onClick={() => handleBuild(bid, nextBld)}>
                            ⚒ {BUILDINGS[nextBld]?.name} 건설 ({BUILDINGS[nextBld]?.cost}G)
                          </button>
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
                    <b style={{ fontSize: 15 }}>{selLord.name}</b>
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
                  <div className="mcard" style={{ borderColor: "#e04858" }}>
                    <b style={{ color: "#ff9494" }}>{cr.name}</b>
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
                      <div key={h.id} className="mcard" style={{ padding: "6px 9px", borderColor: h.rank !== "captain" ? "var(--gold)" : undefined }}>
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
          </div>
        </aside>
      </div>
    </div>
  );
}
