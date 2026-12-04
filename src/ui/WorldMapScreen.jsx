import React, { useState } from "react";
import { Home, Users } from "lucide-react";
import { Engine } from "../engine/engine.js";
import { GAME_DATA } from "../data/gameData.js";
import { playSfx } from "../audio/sfx.js";
import { UI_ICONS } from "./GameIcons.jsx";
import { GiSkullCrack } from "react-icons/gi";

const NODE_META = {
  battle: { label: "일반 교전",   color: "#e6855c", Icon: UI_ICONS.crossedSwords },
  elite:  { label: "엘리트 매복", color: "#c978ff", Icon: GiSkullCrack },
  event:  { label: "미지의 사건", color: "#6cb8f0", Icon: UI_ICONS.scroll },
  camp:   { label: "모닥불 야영", color: "#ff9d47", Icon: UI_ICONS.campfire },
  shrine: { label: "고대 성소",   color: "#76e39c", Icon: UI_ICONS.spark },
  boss:   { label: "최종 결전",   color: "#ff5c5c", Icon: UI_ICONS.crown },
};

const REGIONS = [
  { x: 14, y: 8,  name: "Ⅰ. 북부 변경 · 늑대목" },
  { x: 46, y: 8,  name: "Ⅱ. 회색 다리 · 서리 고원" },
  { x: 82, y: 8,  name: "Ⅲ. 그늘골 · 하르텐 성문" },
];

export default function WorldMapScreen({
  camp,
  version,
  onTravelNode,
  onResolveEvent,
  onCloseEvent,
  onResolveShrine,
  onCloseShrine,
  onOpenSheet,
  onOpenCodex,
  onGoTitle,
}) {
  const [hoverNode, setHoverNode] = useState(null);
  const wm = Engine.buildWorldMap(camp);
  const reachable = Engine.getReachableWorldNodes(camp);
  const unspentPts = camp.roster.reduce((s, m) => s + (m.perkPoints || 0) + (m.pendingLevelUp ? 1 : 0), 0);
  const activeEvent = camp.activeWorldEvent;
  const activeShrine = camp.activeShrine;

  return (
    <div className="wm-app" data-ver={version}>
      <header className="top">
        <div className="brand">
          <h1 onClick={onGoTitle} title="타이틀 화면으로">심장을 벤 자</h1>
          <small>북부 변경 원정 지도 · {GAME_DATA.difficulties[camp.difficulty || "normal"]?.name}</small>
        </div>
        <div className="meta">
          <span className="pill">크라운 <b>{camp.crowns}</b></span>
          <span className="pill">용병단 <b>{camp.roster.length}/{GAME_DATA.expedition.maxRoster}명</b></span>
          <span className="pill">진행 <b>{wm.visitedIds.length}/{wm.nodes.length}</b></span>
          {camp.corruption > 0 && (
            <span className="pill" style={{ borderColor: "#7c3844", color: "#ff9c94" }}>타락 <b>{camp.corruption}</b></span>
          )}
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

      <div className="wm-main">
        {/* Parchment World Map Canvas */}
        <div
          className="wm-board gothic-frame"
          style={{
            backgroundImage:
              'radial-gradient(75% 70% at 50% 50%, rgba(28, 21, 16, 0.25), rgba(8, 6, 10, 0.88)), url("./ui/worldmap-bg.jpg")',
          }}
        >
          <div className="wm-legend">
            {Object.entries(NODE_META).map(([k, m]) => (
              <span key={k} style={{ color: m.color }}>
                <m.Icon size={13} style={{ verticalAlign: "-2px", marginRight: 3 }} />{m.label}
              </span>
            ))}
          </div>

          <svg className="wm-svg" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet">
            {/* Subtle parchment cartography fallback decor (river, contour lines, compass rose) */}
            <defs>
              <filter id="wmGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            {/* Frozen river curve */}
            <path
              d="M 435 20 Q 470 150, 440 280 T 465 540"
              fill="none"
              stroke="rgba(120, 160, 195, 0.16)"
              strokeWidth="22"
              strokeLinecap="round"
            />
            <path
              d="M 435 20 Q 470 150, 440 280 T 465 540"
              fill="none"
              stroke="rgba(170, 210, 240, 0.22)"
              strokeWidth="2"
              strokeDasharray="10 8"
            />

            {/* Region titles */}
            {REGIONS.map((rg, i) => (
              <text
                key={i}
                x={rg.x * 10}
                y={rg.y * 5.6}
                textAnchor="middle"
                fill="rgba(247, 214, 131, 0.72)"
                fontSize="14"
                fontWeight="800"
                style={{ fontFamily: "var(--font-title)", letterSpacing: "0.08em" }}
              >
                {rg.name}
              </text>
            ))}

            {/* Routes (Edges) */}
            {wm.edges.map(([aId, bId], idx) => {
              const a = wm.nodes.find((n) => n.id === aId);
              const b = wm.nodes.find((n) => n.id === bId);
              if (!a || !b) return null;
              const aVis = wm.visitedIds.includes(aId);
              const bVis = wm.visitedIds.includes(bId);
              const isNext = wm.currentNodeId === aId && reachable.includes(bId);
              const ax = a.x * 10, ay = a.y * 5.6;
              const bx = b.x * 10, by = b.y * 5.6;
              const mx = (ax + bx) / 2;
              const my = (ay + by) / 2 + ((idx % 2 === 0 ? -1 : 1) * 14);
              return (
                <path
                  key={`${aId}_${bId}`}
                  d={`M ${ax} ${ay} Q ${mx} ${my} ${bx} ${by}`}
                  fill="none"
                  stroke={isNext ? "#8ff5a8" : aVis && bVis ? "#f7d683" : "rgba(218, 196, 160, 0.26)"}
                  strokeWidth={isNext ? 3.5 : aVis && bVis ? 3.2 : 2}
                  strokeDasharray={isNext ? "8 6" : aVis && bVis ? "none" : "5 6"}
                  filter={isNext ? "url(#wmGlow)" : undefined}
                />
              );
            })}

            {/* Nodes */}
            {wm.nodes.map((n) => {
              const meta = NODE_META[n.type] || NODE_META.battle;
              const isCur = wm.currentNodeId === n.id;
              const isVis = wm.visitedIds.includes(n.id);
              const isReach = reachable.includes(n.id);
              const cx = n.x * 10;
              const cy = n.y * 5.6;
              const r = n.type === "boss" ? 30 : n.type === "elite" ? 24 : 21;
              return (
                <g
                  key={n.id}
                  className={`wm-node ${isReach ? "reach" : ""} ${isCur ? "cur" : ""} ${isVis ? "vis" : "locked"}`}
                  transform={`translate(${cx},${cy})`}
                  onPointerEnter={() => setHoverNode(n)}
                  onPointerLeave={() => setHoverNode(null)}
                  onClick={() => {
                    if (!isReach) return;
                    playSfx("command");
                    onTravelNode(n.id);
                  }}
                >
                  {isReach && (
                    <circle className="wm-pulse" cx="0" cy="0" r={r + 8} fill="none" stroke="#8ff5a8" strokeWidth="2.5" />
                  )}
                  <circle
                    cx="0"
                    cy="0"
                    r={r}
                    fill={isCur ? "#3a2713" : isVis ? "#1f1916" : isReach ? "#251c29" : "#130f15"}
                    stroke={isCur ? "#ffe49c" : isReach ? "#8ff5a8" : isVis ? "#b89658" : meta.color}
                    strokeWidth={isCur || isReach ? 3.2 : 2}
                    opacity={isReach || isCur || isVis ? 1 : 0.65}
                  />
                  <g transform={`translate(${-r * 0.48}, ${-r * 0.48})`}>
                    <meta.Icon size={Math.round(r * 0.96)} color={isCur ? "#ffe49c" : isVis ? "#a89882" : meta.color} />
                  </g>
                  <text
                    x="0"
                    y={r + 16}
                    textAnchor="middle"
                    fill={isCur || isReach ? "#fff4dc" : "#b8ab9c"}
                    fontSize={n.type === "boss" ? "13.5" : "11.5"}
                    fontWeight="800"
                    style={{ textShadow: "0 2px 5px #000" }}
                  >
                    {n.name}
                  </text>
                  {isVis && !isCur && (
                    <text x={r - 2} y={-r + 6} textAnchor="middle" fill="#8ff5a8" fontSize="13" fontWeight="900">✓</text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Bottom Node Preview Banner */}
          <div className="wm-hover-bar">
            {hoverNode ? (
              <>
                <span className="pill" style={{ borderColor: NODE_META[hoverNode.type].color, color: NODE_META[hoverNode.type].color }}>
                  {NODE_META[hoverNode.type].label}
                </span>
                <b>{hoverNode.name}</b>
                <span style={{ color: "var(--muted)" }}>({hoverNode.region}) — {hoverNode.desc}</span>
                {reachable.includes(hoverNode.id) && (
                  <span style={{ marginLeft: "auto", color: "#8ff5a8", fontWeight: 800 }}>클릭하여 이동 →</span>
                )}
              </>
            ) : (
              <span>
                초록색으로 맥동하는 다음 거점을 클릭해 북부 변경 원정을 진행하세요. (언제든 <kbd>M</kbd>으로 성좌 퍽·장비 정비 가능)
              </span>
            )}
          </div>
        </div>

        {/* Right Party Roster Sidebar */}
        <aside className="wm-side">
          <div className="card">
            <h2>출정 용병단 ({camp.roster.length}명)</h2>
            <div className="wm-roster">
              {camp.roster.map((m) => {
                const pts = (m.perkPoints || 0) + (m.pendingLevelUp ? 1 : 0);
                return (
                  <button
                    key={m.id}
                    className="wm-merc"
                    onClick={() => onOpenSheet(m.id, m.pendingLevelUp ? "world" : "perks")}
                  >
                    <img
                      className="portrait-sm-camp"
                      src={`./portraits/${Engine.getPortraitKey(m)}.jpg`}
                      alt={m.role}
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />
                    <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 4 }}>
                        <b style={{ fontSize: 12.5 }}>{m.name}</b>
                        {pts > 0 && <span className="r-badge">{pts}</span>}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>
                        Lv.{m.level} {m.role} · 방어 {Engine.effectiveDefense(m)}
                      </div>
                      <div className="wm-hpbar">
                        <i style={{ width: `${Math.round((100 * m.hp) / m.maxHp)}%` }} />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* World Event Modal */}
      {activeEvent && activeEvent.event && (
        <div className="overlay">
          <div className="modal gothic-frame">
            <div style={{ fontSize: 11.5, color: "#6cb8f0", fontWeight: 800, marginBottom: 4 }}>
              <UI_ICONS.scroll size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
              미지의 사건 · {activeEvent.node?.name} ({activeEvent.event.region})
            </div>
            <h2>{activeEvent.event.title}</h2>
            <p style={{ lineHeight: 1.65, color: "#e8dfd2", margin: "10px 0 16px" }}>{activeEvent.event.text}</p>

            {!activeEvent.result ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {activeEvent.event.choices.map((ch, idx) => (
                  <button
                    key={idx}
                    className="btn lg"
                    style={{ justifyContent: "flex-start", textAlign: "left" }}
                    onClick={() => {
                      playSfx("click");
                      onResolveEvent(idx);
                    }}
                  >
                    <b>{idx + 1}.</b> {ch.label}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="ev-box">
                  <b style={{ color: "var(--gold2)" }}>{activeEvent.result.label}</b>
                  <p style={{ margin: "6px 0 4px" }}>{activeEvent.result.text}</p>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>
                    {activeEvent.result.effects?.crowns ? `크라운 ${activeEvent.result.effects.crowns > 0 ? "+" : ""}${activeEvent.result.effects.crowns} · ` : ""}
                    {activeEvent.result.effects?.moraleAll ? `전원 사기 ${activeEvent.result.effects.moraleAll > 0 ? "+" : ""}${activeEvent.result.effects.moraleAll} · ` : ""}
                    {activeEvent.result.effects?.healAll ? `전원 체력 ${activeEvent.result.effects.healAll > 0 ? "+" : ""}${activeEvent.result.effects.healAll} · ` : ""}
                    {activeEvent.result.effects?.addCurse ? "저주 카드 1장 유입" : ""}
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
                  <button className="btn primary lg" onClick={onCloseEvent}>월드맵으로 계속 →</button>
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
            <p style={{ color: "var(--muted)", margin: "6px 0 14px" }}>
              잊혀진 성소의 제단에서 용병단 전체에 깃들 하나의 축복을 고를 수 있습니다.
            </p>

            {!activeShrine.result ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                <button className="btn lg primary" style={{ justifyContent: "space-between" }} onClick={() => { playSfx("command"); onResolveShrine("perkAll"); }}>
                  <span><b>✦ 성좌의 계시</b> — 용병단 전원 퍽 포인트 +1P</span>
                </button>
                <button className="btn lg" style={{ justifyContent: "space-between", borderColor: "#e6b85c" }} onClick={() => { playSfx("command"); onResolveShrine("upgradeAll"); }}>
                  <span><b>⚒ 고대의 모루</b> — 용병단 전원 스킬 카드 1장씩 즉시 + 강화</span>
                </button>
                <button className="btn lg" style={{ justifyContent: "space-between", borderColor: "#76e39c" }} onClick={() => { playSfx("heal"); onResolveShrine("purifyAll"); }}>
                  <span><b>💧 여명의 샘물</b> — 전원 체력 +35%, 갑옷 100% 수리, 저주 1장 정화</span>
                </button>
              </div>
            ) : (
              <>
                <div className="ev-box" style={{ borderColor: "#76e39c" }}>
                  <p style={{ margin: 0, color: "#b8ffd0" }}>{activeShrine.result.summary}</p>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
                  <button className="btn primary lg" onClick={onCloseShrine}>월드맵으로 계속 →</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
