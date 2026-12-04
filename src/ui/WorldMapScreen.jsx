import React, { useRef, useState } from "react";
import { Home, Users, ZoomIn, ZoomOut, Compass, Maximize2 } from "lucide-react";
import { Engine } from "../engine/engine.js";
import { GAME_DATA } from "../data/gameData.js";
import { CONTINENT_W, CONTINENT_H } from "../data/continentData.js";
import { playSfx } from "../audio/sfx.js";
import { UI_ICONS } from "./GameIcons.jsx";
import { GiCastle, GiSkullCrack, GiCrown, GiFireZone, GiScrollUnfurled, GiFlagObjective } from "react-icons/gi";

const ALLIED_FACTION_IDS = ["valkra", "arsen", "kandol", "silvaren"];

const HOLDING_META = {
  capital:  { label: "주성",   badge: "♛", actionLabel: "수비대 보급 (+군량/첩보)", Icon: GiCrown },
  fortress: { label: "관문",   badge: "🛡", actionLabel: "수비대 보급 (+군량/첩보)", Icon: GiCastle },
  village:  { label: "마을",   badge: "🌾", actionLabel: "군량 보급 (-20G → +25군량)", Icon: UI_ICONS.campfire },
  mine:     { label: "광산",   badge: "🪙", actionLabel: "광산 수당 징수 (+45G)", Icon: UI_ICONS.anvil },
  market:   { label: "시장",   badge: "👁", actionLabel: "암시장 첩보 수집 (-15G → +18첩보)", Icon: UI_ICONS.coins },
  abbey:    { label: "성소",   badge: "✦", actionLabel: "성소 치유·정화 (HP+25%/저주 정화)", Icon: UI_ICONS.spark },
  ruin:     { label: "유적",   badge: "🗝", actionLabel: "유적 정찰 (+14첩보/+30G)", Icon: GiScrollUnfurled },
  citadel:  { label: "왕좌",   badge: "☠", actionLabel: "대마왕 최종 결전", Icon: GiSkullCrack },
};

function clampCam(x, y, w) {
  const cw = Math.max(920, Math.min(CONTINENT_W, w));
  const ch = Math.round((cw * CONTINENT_H) / CONTINENT_W);
  const cx = Math.max(0, Math.min(CONTINENT_W - cw, x));
  const cy = Math.max(0, Math.min(CONTINENT_H - ch, y));
  return { x: cx, y: cy, w: cw, h: ch };
}

export default function WorldMapScreen({
  camp,
  version,
  onMarchCity,
  onAcceptContract,
  onHoldingAction,
  onLordScheme,
  onDiplomacy,
  onOpenCityCamp,
  onResolveDilemma,
  onCloseDilemma,
  onResolveShrine,
  onCloseShrine,
  onOpenSheet,
  onOpenCodex,
  onGoTitle,
}) {
  const gm = Engine.initGrandMap(camp);
  const curCity = gm.cities[gm.currentCityId];
  const curProv = gm.provinces[curCity?.province];

  const [cam, setCam] = useState(() =>
    clampCam((curCity?.x || 600) - 950, (curCity?.y || 600) - 620, 1900)
  );
  const [drag, setDrag] = useState(null);
  const [hoverCity, setHoverCity] = useState(null);
  const [inspectProvId, setInspectProvId] = useState(null);
  const [sideTab, setSideTab] = useState("contracts"); // contracts | politics | party | chronicle
  const [toast, setToast] = useState("");
  const svgRef = useRef(null);

  const adjIds = Engine.getAdjacentCities(camp, gm.currentCityId);
  const unspentPts = camp.roster.reduce((s, m) => s + (m.perkPoints || 0) + (m.pendingLevelUp ? 1 : 0), 0);
  const activeDil = gm.activeDilemma;
  const activeShrine = camp.activeShrine;
  const besiegedCount = Object.values(gm.cities).filter((c) => c.besieged).length;
  const zoomedOut = cam.w > 2550; // Semantic Zoom threshold!

  const shownProv = gm.provinces[inspectProvId] || curProv;
  const shownLord = shownProv?.lord;
  const curMeta = HOLDING_META[curCity?.type] || HOLDING_META.fortress;
  const canHoldAct = curCity && curCity.faction !== "demonLord" && gm.day - (curCity.actionUsedDay || -99) >= 3;

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4200);
  };

  const runAction = (fn) => {
    try {
      const res = fn();
      if (res?.message) flash(res.message);
    } catch (e) {
      flash(e.message || "실행할 수 없습니다.");
    }
  };

  const zoomAt = (factor) => {
    setCam((v) => {
      const nw = Math.max(920, Math.min(CONTINENT_W, v.w * factor));
      const nh = (nw * CONTINENT_H) / CONTINENT_W;
      return clampCam(v.x + (v.w - nw) / 2, v.y + (v.h - nh) / 2, nw);
    });
  };

  const centerOn = (wx, wy, targetW = cam.w) => {
    const nw = Math.max(920, Math.min(CONTINENT_W, targetW));
    const nh = (nw * CONTINENT_H) / CONTINENT_W;
    setCam(clampCam(wx - nw / 2, wy - nh / 2, nw));
  };

  return (
    <div className="wm-app" data-ver={version}>
      {/* Clean Single-Row Strategic Resource Header */}
      <header className="top">
        <div className="brand">
          <h1 onClick={onGoTitle} title="타이틀 화면으로">심장을 벤 자</h1>
          <small>제 {gm.day}일 · 8대 영지 40거점 · {GAME_DATA.difficulties[camp.difficulty || "normal"]?.name}</small>
        </div>
        <div className="meta">
          <span className="pill" title="군자금: 영입·장비·외교·보급">🪙 크라운 <b>{camp.crowns}</b></span>
          <span
            className="pill"
            style={{ borderColor: (camp.provisions || 0) < 10 ? "#e04858" : undefined, color: (camp.provisions || 0) < 10 ? "#ff9494" : undefined }}
            title="군량: 1일 행군당 3 소모. 마을에서 보급!"
          >
            🌾 군량 <b>{camp.provisions ?? 0}</b>
          </span>
          <span className="pill" style={{ borderColor: "#5e7fb8", color: "#b5d4ff" }} title="첩보력: 영주 비밀 조사(20)로 약점(Hook) 확보!">
            👁 첩보 <b>{camp.intel ?? 0}</b>
          </span>
          <span className="pill" style={{ borderColor: gm.doom >= 70 ? "#e04858" : "#7c4238", color: gm.doom >= 70 ? "#ff8a94" : "#f5c29b" }}>
            🔥 침공도 <b>{gm.doom}%</b>
          </span>
          {besiegedCount > 0 && (
            <span className="pill" style={{ borderColor: "#ff5c5c", color: "#ff9e9e" }}>포위 <b>{besiegedCount}</b></span>
          )}
        </div>
        <div className="btns">
          <button className={`btn ${unspentPts ? "on" : ""}`} onClick={() => onOpenSheet(camp.roster[0]?.id, "perks")}>
            <Users size={14} /> 용병단 <kbd>M</kbd> {unspentPts > 0 && <span className="r-badge">{unspentPts}</span>}
          </button>
          <button className="btn" onClick={onOpenCodex}><UI_ICONS.book size={15} /> 도감</button>
          <button className="btn" onClick={onGoTitle} title="타이틀"><Home size={14} /></button>
        </div>
      </header>

      {/* Compact 4-Faction Political Tension Strip */}
      <div className="faction-strip">
        {ALLIED_FACTION_IDS.map((fid) => {
          const fDef = GAME_DATA.factions[fid];
          const rel = gm.factions[fid]?.rel ?? 0;
          const rivalNames = (fDef.rivals || []).map((r) => GAME_DATA.factions[r]?.name).join(", ");
          return (
            <div
              key={fid}
              className="fac-chip"
              style={{ borderColor: fDef.color }}
              title={`${fDef.name} (${fDef.leader}) · 견제: ${rivalNames}\n${fDef.perkDesc}`}
              onClick={() => setSideTab("politics")}
            >
              <span className="fac-dot" style={{ background: fDef.color }} />
              <b>{fDef.name}</b>
              <span className={rel >= 35 ? "pos" : rel < 0 ? "neg" : "neu"}>{rel >= 0 ? `+${rel}` : rel}</span>
              <div className="fac-bar"><i style={{ width: `${Math.max(4, Math.min(100, (rel + 100) / 2))}%`, background: fDef.color }} /></div>
            </div>
          );
        })}
      </div>

      {/* Main Split: 4000x2600 Zoom/Pan Continent + Progressive-Disclosure CK3 Inspector */}
      <div className="wm-main grand">
        <div className="wm-board gothic-frame">
          {toast && <div className="wm-toast">{toast}</div>}

          {/* Zoom Level Indicator */}
          <div className="wm-zoom-badge">
            {zoomedOut ? "대륙 전략 시야 (8대 영지 · AI 군단)" : `영지 세부 시야 (40거점 · ${curProv?.name})`} · 휠 확대/축소 · 드래그 이동
          </div>

          {/* 4000x2600 Interactive Continent SVG */}
          <svg
            ref={svgRef}
            className="wm-svg"
            viewBox={`${cam.x} ${cam.y} ${cam.w} ${cam.h}`}
            preserveAspectRatio="xMidYMid slice"
            style={{ cursor: drag ? "grabbing" : "grab" }}
            onWheel={(e) => {
              e.preventDefault();
              zoomAt(e.deltaY > 0 ? 1.16 : 0.86);
            }}
            onPointerDown={(e) => {
              if (e.target.closest(".wm-node") || e.target.closest(".prov-label")) return;
              setDrag({ sx: e.clientX, sy: e.clientY, vx: cam.x, vy: cam.y, moved: false });
            }}
            onPointerMove={(e) => {
              if (!drag || !svgRef.current) return;
              const r = svgRef.current.getBoundingClientRect();
              const dx = e.clientX - drag.sx;
              const dy = e.clientY - drag.sy;
              if (Math.hypot(dx, dy) > 4) drag.moved = true;
              setCam((v) => clampCam(drag.vx - dx * (v.w / r.width), drag.vy - dy * (v.h / r.height), v.w));
            }}
            onPointerUp={() => setDrag(null)}
            onPointerLeave={() => setDrag(null)}
            onDoubleClick={() => curCity && centerOn(curCity.x, curCity.y, 1750)}
          >
            <defs>
              <filter id="gmGlow2" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="8" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            {/* Aged Parchment Continent Backdrop scaled to 4000x2600 */}
            <image href="./ui/worldmap-bg.jpg" x="0" y="0" width={CONTINENT_W} height={CONTINENT_H} preserveAspectRatio="xMidYMid slice" opacity="0.62" />
            <rect x="0" y="0" width={CONTINENT_W} height={CONTINENT_H} fill="rgba(10, 8, 12, 0.34)" />

            {/* 8 Great Province Territory Polygons */}
            {Object.values(gm.provinces).map((p) => {
              const fDef = GAME_DATA.factions[p.faction] || GAME_DATA.factions.valkra;
              const pts = p.poly.map((pt) => pt.join(",")).join(" ");
              const isSelected = shownProv?.id === p.id;
              return (
                <g key={p.id}>
                  <polygon
                    points={pts}
                    fill={fDef.color}
                    fillOpacity={isSelected ? 0.16 : 0.08}
                    stroke={fDef.color}
                    strokeOpacity={isSelected ? 0.85 : 0.42}
                    strokeWidth={zoomedOut ? 8 : 4}
                    strokeDasharray="18 10"
                  />
                  <text
                    className="prov-label"
                    x={p.cx}
                    y={zoomedOut ? p.cy : p.poly[0][1] + 52}
                    textAnchor="middle"
                    fill={fDef.color}
                    fillOpacity={zoomedOut ? 0.92 : 0.65}
                    fontSize={zoomedOut ? 68 : 34}
                    fontWeight="900"
                    style={{ fontFamily: "var(--font-title)", cursor: "pointer", textShadow: "0 4px 12px #000" }}
                    onClick={() => {
                      setInspectProvId(p.id);
                      setSideTab("politics");
                    }}
                  >
                    {p.name}
                  </text>
                  {zoomedOut && (
                    <text x={p.cx} y={p.cy + 58} textAnchor="middle" fill="#e8dfd2" fontSize="34" fontWeight="700" style={{ textShadow: "0 3px 8px #000" }}>
                      {p.lord.name} · {fDef.name}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Road Network */}
            {gm.roads.map(([aId, bId]) => {
              const a = gm.cities[aId], b = gm.cities[bId];
              if (!a || !b) return null;
              const isAdj = (aId === gm.currentCityId && adjIds.includes(bId)) || (bId === gm.currentCityId && adjIds.includes(aId));
              const isDemon = a.faction === "demonLord" || b.faction === "demonLord";
              return (
                <line
                  key={`${aId}_${bId}`}
                  x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  stroke={isAdj ? "#8ff5a8" : isDemon ? "rgba(224,72,88,0.42)" : "rgba(225,204,170,0.34)"}
                  strokeWidth={isAdj ? (zoomedOut ? 11 : 7) : (zoomedOut ? 4 : 3.5)}
                  strokeDasharray={isAdj ? "18 10" : "10 12"}
                  filter={isAdj ? "url(#gmGlow2)" : undefined}
                />
              );
            })}

            {/* 40 Holdings (Semantic Zoom: show all 40 when zoomed in; Capitals/Sieges/Adjacent when zoomed out) */}
            {Object.values(gm.cities).map((c) => {
              const isCur = c.id === gm.currentCityId;
              const isAdj = adjIds.includes(c.id);
              const isMajor = c.type === "capital" || c.type === "citadel" || c.besieged || isCur || isAdj;
              if (zoomedOut && !isMajor) {
                const fDef0 = GAME_DATA.factions[c.faction] || GAME_DATA.factions.valkra;
                return <circle key={c.id} cx={c.x} cy={c.y} r="14" fill={fDef0.color} fillOpacity="0.65" stroke="#000" strokeWidth="3" />;
              }
              const fDef = GAME_DATA.factions[c.faction] || GAME_DATA.factions.valkra;
              const hm = HOLDING_META[c.type] || HOLDING_META.fortress;
              const r = c.type === "citadel" ? 56 : c.type === "capital" ? 44 : 33;

              return (
                <g
                  key={c.id}
                  className={`wm-node ${isAdj ? "reach" : ""} ${isCur ? "cur" : ""}`}
                  transform={`translate(${c.x},${c.y})`}
                  onPointerEnter={() => setHoverCity(c)}
                  onPointerLeave={() => setHoverCity(null)}
                  onClick={() => {
                    setInspectProvId(c.province);
                    if (isAdj) {
                      playSfx("command");
                      onMarchCity(c.id);
                      centerOn(c.x, c.y);
                    }
                  }}
                >
                  {isAdj && (
                    <circle className="wm-pulse" cx="0" cy="0" r={r + 16} fill="none" stroke={c.faction === "demonLord" ? "#ff6b78" : "#8ff5a8"} strokeWidth="6" />
                  )}
                  {c.besieged && (
                    <circle className="wm-pulse" cx="0" cy="0" r={r + 24} fill="none" stroke="#ff4242" strokeWidth="7" />
                  )}
                  <circle
                    cx="0" cy="0" r={r}
                    fill={isCur ? "#3e2912" : c.faction === "demonLord" ? "#2d0b13" : "#17121b"}
                    stroke={isCur ? "#ffe89e" : fDef.color}
                    strokeWidth={isCur ? 8 : 5}
                  />
                  <text x="0" y="3" textAnchor="middle" dominantBaseline="middle" fill={isCur ? "#ffe89e" : fDef.color} fontSize={Math.round(r * 0.82)} fontWeight="900">
                    {hm.badge}
                  </text>
                  {isCur && (
                    <text x="0" y={-r - 18} textAnchor="middle" fill="#ffe89e" fontSize="26" fontWeight="900" style={{ textShadow: "0 3px 8px #000" }}>
                      ⚑ 우리 부대
                    </text>
                  )}
                  {c.besieged && (
                    <text x={r + 12} y={-r + 10} textAnchor="middle" fontSize="34">🔥</text>
                  )}
                  <text
                    x="0" y={r + 28}
                    textAnchor="middle"
                    fill={isCur || isAdj ? "#fff4dc" : "#dfd3c1"}
                    fontSize={c.type === "capital" || c.type === "citadel" ? "28" : "22"}
                    fontWeight="800"
                    style={{ textShadow: "0 3px 8px #000" }}
                  >
                    {c.name}
                  </text>
                </g>
              );
            })}

            {/* 6 Living AI Army Banners marching across the continent */}
            {(gm.armies || []).map((army) => {
              const loc = gm.cities[army.holdingId];
              if (!loc) return null;
              const fDef = GAME_DATA.factions[army.faction] || GAME_DATA.factions.valkra;
              return (
                <g key={army.id} transform={`translate(${loc.x + 48}, ${loc.y - 38})`} pointerEvents="none">
                  <rect x="-18" y="-18" width="36" height="36" rx="7" fill={fDef.color} stroke="#0b0810" strokeWidth="4" />
                  <g transform="translate(-12,-12)">
                    <GiFlagObjective size={24} color="#120c14" />
                  </g>
                  <text x="0" y="-24" textAnchor="middle" fill={fDef.color} fontSize="18" fontWeight="900" style={{ textShadow: "0 2px 6px #000" }}>
                    {army.name}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Bottom-Left Interactive Minimap + Camera Controls */}
          <div className="wm-minimap-wrap">
            <svg
              className="wm-minimap"
              viewBox={`0 0 ${CONTINENT_W} ${CONTINENT_H}`}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const wx = ((e.clientX - r.left) / r.width) * CONTINENT_W;
                const wy = ((e.clientY - r.top) / r.height) * CONTINENT_H;
                centerOn(wx, wy);
              }}
            >
              <rect x="0" y="0" width={CONTINENT_W} height={CONTINENT_H} fill="#100d13" />
              {Object.values(gm.provinces).map((p) => (
                <polygon key={p.id} points={p.poly.map((pt) => pt.join(",")).join(" ")} fill={GAME_DATA.factions[p.faction]?.color || "#666"} fillOpacity="0.28" stroke="#000" strokeWidth="20" />
              ))}
              {Object.values(gm.cities).map((c) => (
                <circle key={c.id} cx={c.x} cy={c.y} r={c.id === gm.currentCityId ? 90 : c.besieged ? 75 : 34} fill={c.id === gm.currentCityId ? "#ffe89e" : c.besieged ? "#ff4242" : GAME_DATA.factions[c.faction]?.color} />
              ))}
              <rect x={cam.x} y={cam.y} width={cam.w} height={cam.h} fill="rgba(255,255,255,0.08)" stroke="#ffe89e" strokeWidth="36" />
            </svg>
            <div className="wm-cam-btns">
              <button className="btn" onClick={() => zoomAt(0.78)} title="확대"><ZoomIn size={13} /></button>
              <button className="btn" onClick={() => zoomAt(1.28)} title="축소"><ZoomOut size={13} /></button>
              <button className="btn" onClick={() => curCity && centerOn(curCity.x, curCity.y, 1750)} title="내 부대로"><Compass size={13} /></button>
              <button className="btn" onClick={() => setCam({ x: 0, y: 0, w: CONTINENT_W, h: CONTINENT_H })} title="대륙 전체"><Maximize2 size={13} /></button>
            </div>
          </div>

          {/* Bottom Hover Preview Bar */}
          <div className="wm-hover-bar">
            {hoverCity ? (
              <>
                <span className="pill" style={{ borderColor: GAME_DATA.factions[hoverCity.faction]?.color, color: GAME_DATA.factions[hoverCity.faction]?.color }}>
                  {HOLDING_META[hoverCity.type]?.badge} {HOLDING_META[hoverCity.type]?.label}
                </span>
                <b>{hoverCity.name}</b>
                <span style={{ color: "var(--muted)" }}>({hoverCity.region}) — {hoverCity.desc}</span>
                {adjIds.includes(hoverCity.id) && (
                  <span style={{ marginLeft: "auto", color: hoverCity.faction === "demonLord" ? "#ff8a94" : "#8ff5a8", fontWeight: 800 }}>
                    {hoverCity.faction === "demonLord" ? "클릭 진격 (결전) →" : "클릭 행군 (1일 · 군량-3) →"}
                  </span>
                )}
              </>
            ) : (
              <span>
                현재 거점: <b style={{ color: "var(--gold2)" }}>{curCity?.name}</b> ({curProv?.name}) · 초록 맥동 거점을 클릭해 자유 행군하세요.
              </span>
            )}
          </div>
        </div>

        {/* Right Progressive-Disclosure CK3 & Total War Command Panel */}
        <aside className="wm-side grand-side">
          <div className="card" style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
            {/* Current Holding Quick Command Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6, marginBottom: 6 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  {curMeta.badge} {curCity?.name}
                </h2>
                <div style={{ fontSize: 11.5, color: GAME_DATA.factions[curCity?.faction]?.color, fontWeight: 700 }}>
                  {curProv?.name} · {GAME_DATA.factions[curCity?.faction]?.name}
                  {curCity?.besieged && <span style={{ color: "#ff7878" }}> · 🔥 포위!</span>}
                </div>
              </div>
              {curCity?.faction !== "demonLord" && (
                <button className="btn primary" onClick={onOpenCityCamp}><UI_ICONS.campfire size={14} /> 야영·주점</button>
              )}
            </div>

            {curCity?.faction !== "demonLord" && (
              <button
                className="btn"
                style={{ width: "100%", marginBottom: 7, borderColor: canHoldAct ? "#79b87a" : undefined, color: canHoldAct ? "#b5f5b8" : undefined }}
                disabled={!canHoldAct}
                onClick={() => runAction(onHoldingAction)}
              >
                {curMeta.badge} {canHoldAct ? curMeta.actionLabel : `지역 행동 완료 (${3 - (gm.day - (curCity.actionUsedDay || 0))}일 후 가능)`}
              </button>
            )}

            <div className="tab-bar" style={{ margin: "2px 0 8px", paddingBottom: 6 }}>
              <button className={`tab-btn ${sideTab === "contracts" ? "on" : ""}`} onClick={() => setSideTab("contracts")}>⚔ 의뢰</button>
              <button className={`tab-btn ${sideTab === "politics" ? "on" : ""}`} onClick={() => setSideTab("politics")}>👑 영주·외교</button>
              <button className={`tab-btn ${sideTab === "party" ? "on" : ""}`} onClick={() => setSideTab("party")}>👥 부대</button>
              <button className={`tab-btn ${sideTab === "chronicle" ? "on" : ""}`} onClick={() => setSideTab("chronicle")}>📜 연대기</button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", paddingRight: 2 }}>
              {sideTab === "contracts" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {(!curCity?.contracts || !curCity.contracts.length) && (
                    <p style={{ fontSize: 12, color: "var(--muted)" }}>현재 거점 의뢰가 없습니다. 인접 거점으로 행군하세요.</p>
                  )}
                  {(curCity?.contracts || []).map((ct, idx) => (
                    <div key={ct.id} className="mcard" style={{ borderColor: ct.isSiege ? "#ff5c5c" : ct.isElite ? "#b370f2" : undefined }}>
                      <b style={{ color: ct.isSiege ? "#ff9494" : ct.isElite ? "#dfb0ff" : "var(--gold2)" }}>{ct.title}</b>
                      <span className="mstat">{ct.desc}</span>
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>
                        보상: <b style={{ color: "var(--gold2)" }}>+{ct.crowns}G</b> · 침공도 <b>-{ct.doomReduce}%</b>
                      </div>
                      <button className="btn primary" style={{ marginTop: 4 }} onClick={() => onAcceptContract(idx)}>
                        <UI_ICONS.crossedSwords size={14} /> 의뢰 출정
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {sideTab === "politics" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                  {/* CK3-Style Province Lord Card (Secret & Hook!) */}
                  {shownProv && shownLord && (
                    <div className="mcard" style={{ borderColor: GAME_DATA.factions[shownProv.faction]?.color, background: "linear-gradient(180deg,#231a27,#130e17)" }}>
                      <div style={{ fontSize: 10.5, color: "var(--gold2)", fontWeight: 800 }}>영지 통치자 · {shownProv.name}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 9, margin: "4px 0" }}>
                        <img className="portrait-sm-camp" src={`./portraits/${shownLord.portrait}.jpg`} alt={shownLord.name} onError={(e) => { e.currentTarget.style.display = "none"; }} />
                        <div style={{ flex: 1 }}>
                          <b>{shownLord.name}</b> <small style={{ color: "var(--muted)" }}>({shownLord.title})</small>
                          <div style={{ fontSize: 11, color: "var(--muted)" }}>
                            성격 {shownLord.personality} · 야망: {shownLord.ambition}
                          </div>
                          <div style={{ fontSize: 11, color: shownLord.opinion >= 20 ? "#8ff5a8" : shownLord.opinion < 0 ? "#ff8a94" : "var(--gold2)" }}>
                            호감도: <b>{shownLord.opinion >= 0 ? `+${shownLord.opinion}` : shownLord.opinion}</b>
                            {shownLord.hasHook && <span style={{ marginLeft: 8, color: "#ffd970" }}>🗝 약점(Hook) 보유!</span>}
                          </div>
                        </div>
                      </div>

                      {shownLord.secretKnown ? (
                        <div style={{ fontSize: 11.5, padding: "6px 8px", borderRadius: 6, background: "rgba(0,0,0,0.4)", border: "1px solid #6b4e78", color: "#e6c8ff" }}>
                          👁 <b>포착된 비밀:</b> "{shownLord.secret}"
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: "var(--muted)" }}>🔒 아직 파악된 비밀이 없습니다. (첩보 20으로 약점 캐기 가능)</div>
                      )}

                      <div className="mbtns" style={{ marginTop: 6 }}>
                        {shownProv.faction !== "demonLord" && (
                          <button className="btn" disabled={camp.crowns < 30} onClick={() => runAction(() => onLordScheme(shownProv.id, "sway"))}>
                            환심 30G (+15)
                          </button>
                        )}
                        {!shownLord.secretKnown && (
                          <button className="btn" style={{ borderColor: "#6c92d4", color: "#b5d4ff" }} disabled={(camp.intel || 0) < 20} onClick={() => runAction(() => onLordScheme(shownProv.id, "spy"))}>
                            👁 비밀 캐기 (첩보 20)
                          </button>
                        )}
                        {shownLord.hasHook && (
                          <button className="btn primary" onClick={() => runAction(() => onLordScheme(shownProv.id, "useHook"))}>
                            🗝 약점 행사 (강제 징수!)
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 4 Allied Factions Diplomacy */}
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--gold2)", marginTop: 2 }}>대륙 4대 세력 외교</div>
                  {ALLIED_FACTION_IDS.map((fid) => {
                    const fDef = GAME_DATA.factions[fid];
                    const fState = gm.factions[fid];
                    const canReq = fState.rel >= 35 && gm.day - fState.lastReqDay >= 4;
                    return (
                      <div key={fid} className="mcard" style={{ borderColor: fDef.color, padding: "8px 9px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <b style={{ color: fDef.color }}>{fDef.name}</b>
                          <span className="pill">우호 <b>{fState.rel >= 0 ? `+${fState.rel}` : fState.rel}</b></span>
                        </div>
                        <span className="mstat">{fDef.perkDesc}</span>
                        <div className="mbtns">
                          <button className="btn" disabled={camp.crowns < 50} onClick={() => runAction(() => onDiplomacy("gift", fid))}>선물 50G</button>
                          <button className="btn" disabled={camp.crowns < 40} onClick={() => runAction(() => onDiplomacy("mediate", fid))}>중재 40G</button>
                          <button className={`btn ${canReq ? "primary" : ""}`} disabled={!canReq} onClick={() => runAction(() => onDiplomacy("requisition", fid))}>
                            <GiCrown size={13} /> 지원 요청
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {sideTab === "party" && (
                <div className="wm-roster">
                  {camp.roster.map((m) => {
                    const pts = (m.perkPoints || 0) + (m.pendingLevelUp ? 1 : 0);
                    return (
                      <button key={m.id} className="wm-merc" onClick={() => onOpenSheet(m.id, m.pendingLevelUp ? "world" : "perks")}>
                        <img className="portrait-sm-camp" src={`./portraits/${Engine.getPortraitKey(m)}.jpg`} alt={m.role} onError={(e) => { e.currentTarget.style.display = "none"; }} />
                        <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 4 }}>
                            <b style={{ fontSize: 12 }}>{m.name}</b>
                            {pts > 0 && <span className="r-badge">{pts}</span>}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--muted)" }}>Lv.{m.level} {m.role} · 방어 {Engine.effectiveDefense(m)}</div>
                          <div className="wm-hpbar"><i style={{ width: `${Math.round((100 * m.hp) / m.maxHp)}%` }} /></div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {sideTab === "chronicle" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {(gm.chronicles || []).map((c, i) => (
                    <div key={i} className="mcard" style={{ padding: "7px 9px" }}>
                      <span style={{ fontSize: 10.5, color: "var(--gold2)", fontWeight: 800 }}>제 {c.day}일</span>
                      <span style={{ fontSize: 12 }}>{c.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Political Dilemma Modal */}
      {activeDil && activeDil.dilemma && (
        <div className="overlay">
          <div className="modal gothic-frame">
            <div style={{ fontSize: 11.5, color: "var(--gold2)", fontWeight: 800, marginBottom: 4 }}>
              <GiScrollUnfurled size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
              대륙 정치 딜레마 · 제 {gm.day}일
            </div>
            <h2>{activeDil.dilemma.title}</h2>
            <p style={{ lineHeight: 1.65, color: "#e8dfd2", margin: "10px 0 16px" }}>{activeDil.dilemma.text}</p>
            {!activeDil.result ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {activeDil.dilemma.choices.map((ch, idx) => (
                  <button key={idx} className="btn lg" style={{ justifyContent: "flex-start", textAlign: "left" }} onClick={() => { playSfx("click"); onResolveDilemma(idx); }}>
                    <b>{idx + 1}.</b> {ch.label}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="ev-box">
                  <b style={{ color: "var(--gold2)" }}>{activeDil.result.label}</b>
                  <p style={{ margin: "6px 0 6px" }}>{activeDil.result.text}</p>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {Object.entries(activeDil.result.rel || {}).map(([fid, d]) => (
                      <span key={fid} className="pill" style={{ borderColor: GAME_DATA.factions[fid]?.color, color: d > 0 ? "#8ff5a8" : "#ff8a94" }}>
                        {GAME_DATA.factions[fid]?.name} {d > 0 ? `+${d}` : d}
                      </span>
                    ))}
                    {activeDil.result.crowns !== 0 && <span className="pill">크라운 {activeDil.result.crowns > 0 ? `+${activeDil.result.crowns}` : activeDil.result.crowns}</span>}
                    {activeDil.result.doom !== 0 && <span className="pill">침공도 {activeDil.result.doom > 0 ? `+${activeDil.result.doom}%` : `${activeDil.result.doom}%`}</span>}
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
                  <button className="btn primary lg" onClick={onCloseDilemma}>대륙 지도로 복귀 →</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Ancient Shrine Modal */}
      {activeShrine && (
        <div className="overlay">
          <div className="modal gothic-frame">
            <div style={{ fontSize: 11.5, color: "#76e39c", fontWeight: 800, marginBottom: 4 }}>
              <UI_ICONS.spark size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
              고대 성소 · {activeShrine.node?.name}
            </div>
            <h2>고대의 축복을 선택하세요</h2>
            {!activeShrine.result ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: 12 }}>
                <button className="btn lg primary" onClick={() => { playSfx("command"); onResolveShrine("perkAll"); }}>
                  ✦ 성좌의 계시 — 용병단 전원 퍽 포인트 +1P
                </button>
                <button className="btn lg" style={{ borderColor: "#e6b85c" }} onClick={() => { playSfx("command"); onResolveShrine("upgradeAll"); }}>
                  ⚒ 고대의 모루 — 용병단 전원 스킬 카드 1장씩 즉시 + 강화
                </button>
                <button className="btn lg" style={{ borderColor: "#76e39c" }} onClick={() => { playSfx("heal"); onResolveShrine("purifyAll"); }}>
                  💧 여명의 샘물 — 전원 체력 +35%, 갑옷 100%, 저주 정화
                </button>
              </div>
            ) : (
              <>
                <div className="ev-box" style={{ borderColor: "#76e39c", marginTop: 10 }}>
                  <p style={{ margin: 0, color: "#b8ffd0" }}>{activeShrine.result.summary}</p>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
                  <button className="btn primary lg" onClick={onCloseShrine}>대륙 지도로 계속 →</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
