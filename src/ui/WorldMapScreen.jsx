import React, { useState } from "react";
import { Home, Users } from "lucide-react";
import { Engine } from "../engine/engine.js";
import { GAME_DATA } from "../data/gameData.js";
import { playSfx } from "../audio/sfx.js";
import { UI_ICONS } from "./GameIcons.jsx";
import { GiCastle, GiSkullCrack, GiCrown, GiFireZone, GiScrollUnfurled } from "react-icons/gi";

const ALLIED_FACTION_IDS = ["valkra", "arsen", "kandol", "silvaren"];

function cityIcon(kind, faction) {
  if (faction === "demonLord") return kind === "citadel" ? GiSkullCrack : GiFireZone;
  if (kind === "capital") return GiCrown;
  if (kind === "shrine") return UI_ICONS.spark;
  return GiCastle;
}

export default function WorldMapScreen({
  camp,
  version,
  onMarchCity,
  onAcceptContract,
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
  const [hoverCity, setHoverCity] = useState(null);
  const [sideTab, setSideTab] = useState("contracts"); // contracts | diplomacy | party | chronicle
  const [toast, setToast] = useState("");

  const gm = Engine.initGrandMap(camp);
  const curCity = gm.cities[gm.currentCityId];
  const adjIds = Engine.getAdjacentCities(camp, gm.currentCityId);
  const unspentPts = camp.roster.reduce((s, m) => s + (m.perkPoints || 0) + (m.pendingLevelUp ? 1 : 0), 0);
  const activeDil = gm.activeDilemma;
  const activeShrine = camp.activeShrine;
  const besiegedCount = Object.values(gm.cities).filter((c) => c.besieged).length;

  const runDip = (type, fid) => {
    try {
      const res = onDiplomacy(type, fid);
      if (res?.message) {
        setToast(res.message);
        setTimeout(() => setToast(""), 4200);
      }
    } catch (e) {
      setToast(e.message || "외교 행동 불가");
      setTimeout(() => setToast(""), 2600);
    }
  };

  return (
    <div className="wm-app" data-ver={version}>
      {/* Top Grand Strategy Bar */}
      <header className="top">
        <div className="brand">
          <h1 onClick={onGoTitle} title="타이틀 화면으로">심장을 벤 자</h1>
          <small>대륙 전략 지도 · 제 {gm.day}일 · {GAME_DATA.difficulties[camp.difficulty || "normal"]?.name}</small>
        </div>
        <div className="meta">
          <span className="pill" style={{ borderColor: gm.doom >= 70 ? "#e04858" : "#7c4238", color: gm.doom >= 70 ? "#ff8a94" : "#f5c29b" }}>
            대마왕 침공도 <b>{gm.doom}%</b>
          </span>
          {besiegedCount > 0 && (
            <span className="pill" style={{ borderColor: "#ff5c5c", color: "#ff9e9e" }}>
              🔥 포위 도시 <b>{besiegedCount}</b>
            </span>
          )}
          <span className="pill">크라운 <b>{camp.crowns}</b></span>
          <span className="pill">용병단 <b>{camp.roster.length}/{GAME_DATA.expedition.maxRoster}명</b></span>
        </div>
        <div className="btns">
          <button className={`btn ${unspentPts ? "on" : ""}`} onClick={() => onOpenSheet(camp.roster[0]?.id, "perks")}>
            <Users size={14} /> 용병단 · 성좌 <kbd>M</kbd> {unspentPts > 0 && <span className="r-badge">{unspentPts}</span>}
          </button>
          <button className="btn" onClick={onOpenCodex}>
            <UI_ICONS.book size={15} /> 도감
          </button>
          <button className="btn" onClick={onGoTitle} title="타이틀"><Home size={14} /></button>
        </div>
      </header>

      {/* Faction Political Tension Strip */}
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
              title={`${fDef.name} (${fDef.leader}) · 견제 대상: ${rivalNames}\n${fDef.perkDesc}`}
              onClick={() => setSideTab("diplomacy")}
            >
              <span className="fac-dot" style={{ background: fDef.color }} />
              <b>{fDef.name}</b>
              <span className={rel >= 35 ? "pos" : rel < 0 ? "neg" : "neu"}>
                {rel >= 0 ? `+${rel}` : rel}
              </span>
              <div className="fac-bar">
                <i style={{ width: `${Math.max(4, Math.min(100, (rel + 100) / 2))}%`, background: fDef.color }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Split: Continent Parchment Map + Three-Kingdoms City Command Panel */}
      <div className="wm-main grand">
        <div
          className="wm-board gothic-frame"
          style={{
            backgroundImage:
              'radial-gradient(75% 70% at 50% 50%, rgba(26, 20, 15, 0.24), rgba(7, 5, 10, 0.88)), url("./ui/worldmap-bg.jpg")',
          }}
        >
          {toast && <div className="wm-toast">{toast}</div>}

          <svg className="wm-svg" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet">
            <defs>
              <filter id="gmGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            {/* Roads (Bidirectional Continent Network) */}
            {gm.roads.map(([aId, bId], idx) => {
              const a = gm.cities[aId];
              const b = gm.cities[bId];
              if (!a || !b) return null;
              const isAdj = (aId === gm.currentCityId && adjIds.includes(bId)) || (bId === gm.currentCityId && adjIds.includes(aId));
              const isDemonRoad = a.faction === "demonLord" || b.faction === "demonLord";
              const ax = a.x * 10, ay = a.y * 5.6;
              const bx = b.x * 10, by = b.y * 5.6;
              const mx = (ax + bx) / 2;
              const my = (ay + by) / 2 + ((idx % 2 === 0 ? -1 : 1) * 10);
              return (
                <path
                  key={`${aId}_${bId}`}
                  d={`M ${ax} ${ay} Q ${mx} ${my} ${bx} ${by}`}
                  fill="none"
                  stroke={isAdj ? "#8ff5a8" : isDemonRoad ? "rgba(224, 72, 88, 0.42)" : "rgba(222, 198, 160, 0.32)"}
                  strokeWidth={isAdj ? 3.5 : 2}
                  strokeDasharray={isAdj ? "8 5" : "5 6"}
                  filter={isAdj ? "url(#gmGlow)" : undefined}
                />
              );
            })}

            {/* 12 Cities / Fortresses / Citadel */}
            {Object.values(gm.cities).map((c) => {
              const fDef = GAME_DATA.factions[c.faction] || GAME_DATA.factions.valkra;
              const Icon = cityIcon(c.kind, c.faction);
              const isCur = c.id === gm.currentCityId;
              const isAdj = adjIds.includes(c.id);
              const cx = c.x * 10, cy = c.y * 5.6;
              const r = c.kind === "citadel" ? 30 : c.kind === "capital" ? 24 : 20;

              return (
                <g
                  key={c.id}
                  className={`wm-node ${isAdj ? "reach" : ""} ${isCur ? "cur" : ""}`}
                  transform={`translate(${cx},${cy})`}
                  onPointerEnter={() => setHoverCity(c)}
                  onPointerLeave={() => setHoverCity(null)}
                  onClick={() => {
                    if (isAdj) {
                      playSfx("command");
                      onMarchCity(c.id);
                    }
                  }}
                >
                  {isAdj && (
                    <circle className="wm-pulse" cx="0" cy="0" r={r + 8} fill="none" stroke={c.faction === "demonLord" ? "#ff6b78" : "#8ff5a8"} strokeWidth="2.4" />
                  )}
                  {c.besieged && (
                    <circle className="wm-pulse" cx="0" cy="0" r={r + 12} fill="none" stroke="#ff5252" strokeWidth="3" />
                  )}
                  <circle
                    cx="0"
                    cy="0"
                    r={r}
                    fill={isCur ? "#3a2713" : c.faction === "demonLord" ? "#2e0d14" : "#18131a"}
                    stroke={isCur ? "#ffe89e" : fDef.color}
                    strokeWidth={isCur ? 3.6 : 2.5}
                  />
                  <g transform={`translate(${-r * 0.46}, ${-r * 0.46})`}>
                    <Icon size={Math.round(r * 0.92)} color={isCur ? "#ffe89e" : fDef.color} />
                  </g>
                  {isCur && (
                    <text x="0" y={-r - 8} textAnchor="middle" fill="#ffe89e" fontSize="11" fontWeight="900" style={{ textShadow: "0 2px 5px #000" }}>
                      ⚑ 우리 용병단
                    </text>
                  )}
                  {c.besieged && (
                    <text x={r + 4} y={-r + 6} textAnchor="middle" fill="#ff6e6e" fontSize="14" fontWeight="900">🔥</text>
                  )}
                  <text
                    x="0"
                    y={r + 15}
                    textAnchor="middle"
                    fill={isCur ? "#fff4dc" : "#e5dac8"}
                    fontSize={c.kind === "citadel" || c.kind === "capital" ? "12.5" : "11"}
                    fontWeight="800"
                    style={{ textShadow: "0 2px 5px #000" }}
                  >
                    {c.name}
                  </text>
                  <text
                    x="0"
                    y={r + 27}
                    textAnchor="middle"
                    fill={fDef.color}
                    fontSize="9.5"
                    fontWeight="700"
                    style={{ textShadow: "0 1px 4px #000" }}
                  >
                    {fDef.name}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="wm-hover-bar">
            {hoverCity ? (
              <>
                <span className="pill" style={{ borderColor: GAME_DATA.factions[hoverCity.faction]?.color, color: GAME_DATA.factions[hoverCity.faction]?.color }}>
                  {GAME_DATA.factions[hoverCity.faction]?.name}
                </span>
                <b>{hoverCity.name}</b>
                <span style={{ color: "var(--muted)" }}>({hoverCity.region}) — {hoverCity.desc}</span>
                {adjIds.includes(hoverCity.id) && (
                  <span style={{ marginLeft: "auto", color: hoverCity.faction === "demonLord" ? "#ff8a94" : "#8ff5a8", fontWeight: 800 }}>
                    {hoverCity.faction === "demonLord" ? "클릭하여 진격 (결전) →" : "클릭하여 1일 행군 →"}
                  </span>
                )}
              </>
            ) : (
              <span>
                현재 위치: <b style={{ color: "var(--gold2)" }}>{curCity?.name}</b> · 초록 맥동 거점을 클릭해 자유롭게 행군하고, 우측 명령창에서 의뢰·외교·정비를 수행하세요.
              </span>
            )}
          </div>
        </div>

        {/* Right Three-Kingdoms City Command Panel */}
        <aside className="wm-side grand-side">
          <div className="card" style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 6 }}>
              <div>
                <h2 style={{ margin: 0 }}>{curCity?.name}</h2>
                <div style={{ fontSize: 11.5, color: GAME_DATA.factions[curCity?.faction]?.color, fontWeight: 700 }}>
                  {GAME_DATA.factions[curCity?.faction]?.name} · {curCity?.region}
                  {curCity?.besieged && <span style={{ color: "#ff7878" }}> · 🔥 포위 중!</span>}
                </div>
              </div>
              {curCity?.faction !== "demonLord" && (
                <button className="btn primary" onClick={onOpenCityCamp}>
                  <UI_ICONS.campfire size={14} /> 야영·주점
                </button>
              )}
            </div>

            <div className="tab-bar" style={{ margin: "4px 0 8px", paddingBottom: 6 }}>
              <button className={`tab-btn ${sideTab === "contracts" ? "on" : ""}`} onClick={() => setSideTab("contracts")}>⚔ 의뢰</button>
              <button className={`tab-btn ${sideTab === "diplomacy" ? "on" : ""}`} onClick={() => setSideTab("diplomacy")}>👑 외교</button>
              <button className={`tab-btn ${sideTab === "party" ? "on" : ""}`} onClick={() => setSideTab("party")}>👥 부대</button>
              <button className={`tab-btn ${sideTab === "chronicle" ? "on" : ""}`} onClick={() => setSideTab("chronicle")}>📜 연대기</button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", paddingRight: 2 }}>
              {sideTab === "contracts" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {(!curCity?.contracts || !curCity.contracts.length) && (
                    <p style={{ fontSize: 12, color: "var(--muted)" }}>
                      현재 거점에 남은 의뢰가 없습니다. 인접 도시로 행군해 새 의뢰나 공성 방어전을 수행하세요.
                    </p>
                  )}
                  {(curCity?.contracts || []).map((ct, idx) => (
                    <div key={ct.id} className="mcard" style={{ borderColor: ct.isSiege ? "#ff5c5c" : ct.isElite ? "#b370f2" : undefined }}>
                      <b style={{ color: ct.isSiege ? "#ff9494" : ct.isElite ? "#dfb0ff" : "var(--gold2)" }}>{ct.title}</b>
                      <span className="mstat">{ct.desc}</span>
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>
                        보상: <b style={{ color: "var(--gold2)" }}>+{ct.crowns} 크라운</b> · 침공도 <b>-{ct.doomReduce}%</b>
                      </div>
                      <button className="btn primary" style={{ marginTop: 4 }} onClick={() => onAcceptContract(idx)}>
                        <UI_ICONS.crossedSwords size={14} /> 의뢰 출정
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {sideTab === "diplomacy" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <p style={{ fontSize: 11.5, color: "var(--muted)", margin: "0 0 2px" }}>
                    한 세력에 선물을 주면 경쟁 세력의 경계심이 오릅니다. 중재로 균형을 맞추고 우호 35+에서 동맹 지원을 요청하세요.
                  </p>
                  {ALLIED_FACTION_IDS.map((fid) => {
                    const fDef = GAME_DATA.factions[fid];
                    const fState = gm.factions[fid];
                    const rivalName = fDef.rivals?.[0] ? GAME_DATA.factions[fDef.rivals[0]].name : "";
                    const canReq = fState.rel >= 35 && gm.day - fState.lastReqDay >= 4;
                    return (
                      <div key={fid} className="mcard" style={{ borderColor: fDef.color }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <b style={{ color: fDef.color }}>{fDef.name}</b>
                          <span className="pill">우호 <b>{fState.rel >= 0 ? `+${fState.rel}` : fState.rel}</b></span>
                        </div>
                        <span className="mstat">{fDef.leader} · 견제: {rivalName}</span>
                        <span className="mstat">{fDef.perkDesc}</span>
                        <div className="mbtns">
                          <button className="btn" disabled={camp.crowns < 50} onClick={() => runDip("gift", fid)}>선물 50G (+15)</button>
                          <button className="btn" disabled={camp.crowns < 40} onClick={() => runDip("mediate", fid)}>중재 40G (양측+8)</button>
                          <button className={`btn ${canReq ? "primary" : ""}`} disabled={!canReq} onClick={() => runDip("requisition", fid)}>
                            <GiCrown size={14} /> 지원 요청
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

      {/* Political Dilemma Modal (Three Kingdoms Intrigue!) */}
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
                  <button
                    key={idx}
                    className="btn lg"
                    style={{ justifyContent: "flex-start", textAlign: "left" }}
                    onClick={() => { playSfx("click"); onResolveDilemma(idx); }}
                  >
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
