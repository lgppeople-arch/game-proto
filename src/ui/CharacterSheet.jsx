import React, { useMemo, useState } from "react";
import { X, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import { Engine } from "../engine/engine.js";
import { GAME_DATA } from "../data/gameData.js";
import { playSfx } from "../audio/sfx.js";
import { SlotIcon, WeaponIcon, CardArtIcon } from "./GameIcons.jsx";

const SLOT_NAMES = { head: "투구 (머리)", body: "갑옷 (몸통)", offhand: "보조 / 방패", relic: "유물 (장신구)" };
const TIER_ICONS = { hero: "♛ 용사", companion: "★ 동료", troop: "● 일반 군대" };

function itemStatLine(it) {
  if (!it) return "";
  if (it.slot === "offhand") return `근회피+${it.meleeDef} · 원회피+${it.rangedDef} · 방어+${it.def || 0} · 무게 ${it.weight}`;
  if (it.slot === "relic") {
    const ps = [];
    if (it.def) ps.push(`방어+${it.def}`);
    if (it.moraleBonus) ps.push(`사기+${it.moraleBonus}`);
    if (it.critBonus) ps.push(`치명+${it.critBonus}%`);
    if (it.accBonus) ps.push(`적중+${it.accBonus}%`);
    if (it.evaBonus) ps.push(`회피+${it.evaBonus}`);
    return ps.join(" · ") || "유물";
  }
  return `내구 ${it.armor} · 방어+${it.def || 0} · 무게 ${it.weight}`;
}

export default function CharacterSheet({ camp, initialMercId, initialTab = "world", fromCamp, onSyncMerc, onOpenLevelUp, onBackToCamp, onClose }) {
  const [curId, setCurId] = useState(initialMercId || camp.roster[0]?.id);
  const [tab, setTab] = useState(initialTab);
  const [tick, setTick] = useState(0);
  const [webView, setWebView] = useState({ x: -400, y: -390, w: 800, h: 780 });
  const [drag, setDrag] = useState(null);
  const [hoverNode, setHoverNode] = useState(null);

  const m = camp.roster.find((x) => x.id === curId) || camp.roster[0];
  const web = useMemo(() => (m ? Engine.buildPerkWeb(m) : null), [m?.id, m?.role, m?.race, m?.personality, m?.ethos]);

  if (!m) return null;
  const P = GAME_DATA.progression;
  const w = GAME_DATA.weapons[m.weapon];
  const ca = GAME_DATA.classActions[m.role];
  const cp = GAME_DATA.classPassives?.[m.role];
  const syn = Engine.computeUnitSynergies(camp.roster, m);
  const defVal = Engine.effectiveDefense(m);
  const ownedNodes = m.perkNodes || ["n0"];
  const invested = Math.max(0, ownedNodes.length - 1);

  const zoomBy = (f) => {
    setWebView((v) => {
      const nw = Math.max(260, Math.min(1100, v.w * f));
      const nh = Math.max(250, Math.min(1070, v.h * f));
      return { x: v.x + (v.w - nw) / 2, y: v.y + (v.h - nh) / 2, w: nw, h: nh };
    });
  };

  const handleUnlock = (nid) => {
    try {
      Engine.unlockNode(camp, m.id, nid);
      playSfx("command");
      onSyncMerc(m.id);
      setTick((t) => t + 1);
    } catch {}
  };

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && (fromCamp ? onBackToCamp() : onClose())}>
      <div className="modal wide" data-tick={tick}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #493a32", paddingBottom: 10, marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
          <div>
            <h2>용병단 관리 · 캐릭터 성소</h2>
            <span style={{ fontSize: 12, color: "var(--muted)" }}>
              보유 크라운 <b>{camp.crowns}</b> · 보관함 <b>{camp.inventory?.length || 0}</b>개 · 중앙 기원에서 인접 노드를 찍어 100노드 성좌를 개척하세요.
            </span>
          </div>
          <button className="btn primary" onClick={fromCamp ? onBackToCamp : onClose}>
            <X size={15} /> {fromCamp ? "야영지로 돌아가기" : "전장으로 돌아가기"}
          </button>
        </div>

        <div className="roster-layout">
          <div className="roster-list">
            {camp.roster.map((x) => {
              const pts = (x.perkPoints || 0) + (x.pendingLevelUp ? 1 : 0);
              return (
                <button key={x.id} className={`r-item ${x.id === m.id ? "sel" : ""}`} onClick={() => setCurId(x.id)}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                    <span>{x.name}</span>
                    {pts > 0 && <span className="r-badge">{pts}</span>}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--muted)" }}>
                    {TIER_ICONS[x.tier] || "●"} · Lv.{x.level} {x.role}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--muted)" }}>
                    체력 {x.hp}/{x.maxHp} · 성좌 {Math.max(0, (x.perkNodes?.length || 1) - 1)}/30 · {x.perkPoints || 0}P
                  </div>
                </button>
              );
            })}
          </div>

          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, background: "linear-gradient(135deg,#221926,#141018)", border: "1px solid #4f3f36", borderRadius: 9, padding: "10px 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <img
                  className="portrait-md"
                  src={`./portraits/${Engine.getPortraitKey(m)}.jpg`}
                  alt={m.role}
                  onError={(e) => { e.currentTarget.style.display = "none"; }}
                />
                <div>
                  <div style={{ font: "800 19px var(--font-title)", color: "var(--gold2)" }}>
                    {m.name} <small style={{ fontSize: 12, color: "var(--muted)" }}>{TIER_ICONS[m.tier]}</small>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    Lv.{m.level}/{P.maxLevel} {m.role} · 무기 {w.name} · XP {m.xp}/{Engine.xpNeeded(m.level)} · <b>{m.race}</b> · <b>{m.personality}</b> · <b>{m.ethos}</b>
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                {(m.perkPoints || 0) > 0 && <span className="pill" style={{ borderColor: "#79b87a", color: "#a6e6a7" }}>미투자 퍽 <b>{m.perkPoints}P</b></span>}
                {m.pendingLevelUp && <button className="btn primary" onClick={() => onOpenLevelUp(m.id)}>레벨업 진행!</button>}
              </div>
            </div>

            <div className="tab-bar">
              <button className={`tab-btn ${tab === "world" ? "on" : ""}`} onClick={() => setTab("world")}>① 세계 · 서사</button>
              <button className={`tab-btn ${tab === "perks" ? "on" : ""}`} onClick={() => setTab("perks")}>
                ② 성좌 퍽 트리 (100노드) {(m.perkPoints || 0) > 0 && <span className="r-badge">{m.perkPoints}</span>}
              </button>
              <button className={`tab-btn ${tab === "equip" ? "on" : ""}`} onClick={() => setTab("equip")}>③ 장비 · 인벤토리 ({camp.inventory?.length || 0})</button>
              <button className={`tab-btn ${tab === "deck" ? "on" : ""}`} onClick={() => setTab("deck")}>④ 덱 · 스킬 ({m.deckList.length}장)</button>
            </div>

            {tab === "world" && (
              <div>
                <div className="bio-box">
                  <b>출신과 서사</b> {m.bio?.homeland && <span style={{ color: "var(--muted)" }}>({m.bio.homeland})</span>}
                  <br />
                  {m.bio?.origin || `${m.race} 출신의 ${m.role}. 여명력 360년 겨울, 작은 깃발 아래 모여 북부 변경 피난 행렬을 지키고 있다.`}
                  {cp && (
                    <div style={{ marginTop: 7, paddingTop: 7, borderTop: "1px solid #352b42", color: "#9de8fa" }}>
                      <b>◈ 직업 고유 패시브 · {cp.name}:</b> {cp.desc}
                    </div>
                  )}
                </div>

                <div className="stat6-grid">
                  {P.statKeys.map((sk) => (
                    <div className="stat6-box" key={sk} title={P.statDescs[sk]}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)" }}>
                        <span>{P.statLabels[sk]}</span>
                        <span style={{ color: "var(--gold2)" }}>{"★".repeat(m.talents[sk] || 0) || "·"}</span>
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 800 }}>{sk === "maxHp" ? `${m.hp}/${m.maxHp}` : m[sk]}</div>
                    </div>
                  ))}
                  <div className="stat6-box">
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>방어력 (비투자)</div>
                    <div style={{ fontSize: 16, fontWeight: 800 }}>
                      {defVal} <small style={{ fontSize: 11, color: "var(--muted)" }}>(-{Math.round((defVal / (defVal + 25)) * 100)}%)</small>
                    </div>
                  </div>
                  <div className="stat6-box">
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>전적 · 무게</div>
                    <div style={{ fontSize: 13, fontWeight: 700, marginTop: 3 }}>참전 {m.battles || 0} · 처치 {m.kills || 0} · 무게 {m.weight}</div>
                  </div>
                </div>

                <div className="lu-sec">
                  <h3>보유 특성 & 활성 희소 시너지 (최대 2개)</h3>
                  <div className="traits">
                    {(m.traits || []).map((tk) => GAME_DATA.traits[tk] && <span className="trait" key={tk} title={GAME_DATA.traits[tk].desc}>◆ {GAME_DATA.traits[tk].name}</span>)}
                    {syn.list.map((sy) => <span className="trait syn" key={sy.id || sy.name} title={`${sy.desc} — ${sy.flavor}`}>✦ {sy.name}</span>)}
                  </div>
                </div>

                {m.bio?.lines && (
                  <div className="lu-sec">
                    <h3>인물 어록</h3>
                    <div className="shop-grid">
                      {m.bio.lines.start && <div className="mcard"><b style={{ color: "var(--gold2)" }}>전투 개시</b><span>"{m.bio.lines.start}"</span></div>}
                      {m.bio.lines.crit && <div className="mcard"><b style={{ color: "var(--gold2)" }}>치명타</b><span>"{m.bio.lines.crit}"</span></div>}
                      {m.bio.lines.lowMorale && <div className="mcard"><b style={{ color: "var(--gold2)" }}>위기</b><span>"{m.bio.lines.lowMorale}"</span></div>}
                      {m.bio.lines.camp && <div className="mcard"><b style={{ color: "var(--gold2)" }}>야영지</b><span>"{m.bio.lines.camp}"</span></div>}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === "perks" && web && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>
                  <span>투자 노드 <b>{invested} / 30</b> (전체 100노드 · 중앙 기원에서 인접 노드 순차 해금)</span>
                  <span>보유 포인트 <b style={{ color: "var(--gold2)", fontSize: 14 }}>{m.perkPoints || 0}P</b></span>
                </div>
                <div className="web-box">
                  <svg
                    className="web-svg"
                    viewBox={`${webView.x} ${webView.y} ${webView.w} ${webView.h}`}
                    onWheel={(e) => {
                      e.preventDefault();
                      zoomBy(e.deltaY > 0 ? 1.12 : 0.89);
                    }}
                    onPointerDown={(e) => {
                      if (e.target.closest(".web-node")) return;
                      setDrag({ sx: e.clientX, sy: e.clientY, vx: webView.x, vy: webView.y });
                    }}
                    onPointerMove={(e) => {
                      if (!drag) return;
                      const r = e.currentTarget.getBoundingClientRect();
                      setWebView((v) => ({
                        ...v,
                        x: drag.vx - (e.clientX - drag.sx) * (v.w / r.width),
                        y: drag.vy - (e.clientY - drag.sy) * (v.h / r.height),
                      }));
                    }}
                    onPointerUp={() => setDrag(null)}
                    onPointerLeave={() => setDrag(null)}
                  >
                    {[68, 132, 200, 266, 335].map((rr) => (
                      <circle key={rr} cx="0" cy="0" r={rr} fill="none" stroke="rgba(255,255,255,0.045)" strokeDasharray="3 5" />
                    ))}
                    {web.sectors.map((sec) => {
                      const rad = (sec.baseDeg * Math.PI) / 180;
                      return (
                        <text key={sec.idx} x={Math.round(372 * Math.cos(rad))} y={Math.round(372 * Math.sin(rad))} textAnchor="middle" dominantBaseline="middle" fill={sec.color} fontSize="13" fontWeight="800">
                          {sec.origin} · {sec.label}
                        </text>
                      );
                    })}
                    {web.edges.map(([aId, bId], idx) => {
                      const a = web.byId[aId];
                      const b = web.byId[bId];
                      const aOn = ownedNodes.includes(aId);
                      const bOn = ownedNodes.includes(bId);
                      return <line key={idx} className={`web-edge ${aOn && bOn ? "owned" : aOn || bOn ? "avail" : ""}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
                    })}
                    {web.nodes.map((n) => {
                      const isOwned = ownedNodes.includes(n.id);
                      const isAvail = !isOwned && Engine.canUnlockNode(m, n.id, web);
                      const sym = n.card ? "⚔" : n.upgradeDeck || n.extraDraw ? "+" : n.tag?.includes("지형") ? "▲" : n.tag?.includes("무기") ? "⚒" : n.effect ? "🔥" : "•";
                      return (
                        <g
                          key={n.id}
                          className={`web-node ${isOwned ? "owned" : isAvail ? "avail" : "locked"}`}
                          transform={`translate(${n.x},${n.y})`}
                          onPointerEnter={() => setHoverNode({ n, isOwned, isAvail })}
                          onClick={() => isAvail && handleUnlock(n.id)}
                        >
                          {n.kind === "origin" && (
                            <>
                              <circle className="wn-ring" cx="0" cy="0" r="18" stroke="#ffe29a" />
                              <text x="0" y="1" textAnchor="middle" dominantBaseline="middle" fill="#ffe29a" fontSize="13" fontWeight="900">✦</text>
                            </>
                          )}
                          {n.kind === "keystone" && (
                            <>
                              <polygon className="wn-ring" points="0,-19 6,-6 19,0 6,6 0,19 -6,6 -19,0 -6,-6" stroke={n.color} />
                              <text x="0" y="1" textAnchor="middle" dominantBaseline="middle" fill={isOwned ? "#ffe29a" : "#fff"} fontSize="11" fontWeight="900">{sym}</text>
                              <text x="0" y="29" textAnchor="middle" fill={isOwned ? "#ffe29a" : n.color} fontSize="10.5" fontWeight="700">{n.name}</text>
                            </>
                          )}
                          {n.kind === "notable" && (
                            <>
                              <polygon className="wn-ring" points="0,-14 14,0 0,14 -14,0" stroke={n.color} />
                              <text x="0" y="1" textAnchor="middle" dominantBaseline="middle" fill={isOwned ? "#ffe29a" : n.color} fontSize="10" fontWeight="900">{sym}</text>
                            </>
                          )}
                          {n.kind === "small" && (
                            <>
                              <circle className="wn-ring" cx="0" cy="0" r="9.5" stroke={n.color} />
                              <text x="0" y="0.5" textAnchor="middle" dominantBaseline="middle" fill={isOwned ? "#ffe29a" : n.color} fontSize="8.5" fontWeight="800">{sym}</text>
                            </>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                  <div className="web-hud">
                    <div className="pill" style={{ pointerEvents: "auto" }}>⚔스킬 · +카드강화 · ▲지형 · ⚒무기 · 🔥특수</div>
                    <div className="wh-grp">
                      <button className="btn" onClick={() => zoomBy(0.8)}><ZoomIn size={13} /></button>
                      <button className="btn" onClick={() => zoomBy(1.25)}><ZoomOut size={13} /></button>
                      <button className="btn" onClick={() => setWebView({ x: -400, y: -390, w: 800, h: 780 })}><RotateCcw size={13} /></button>
                    </div>
                  </div>
                </div>
                <div className="web-info">
                  {hoverNode ? (
                    <>
                      <span>
                        <span className="pill" style={{ marginRight: 6, borderColor: hoverNode.n.color, color: hoverNode.n.color }}>{hoverNode.n.tag || hoverNode.n.origin}</span>
                        <b>{hoverNode.n.name}</b> — {hoverNode.n.desc}
                      </span>
                      <span style={{ color: hoverNode.isOwned ? "var(--gold2)" : hoverNode.isAvail ? "#8ff5a8" : "var(--muted)", flexShrink: 0 }}>
                        {hoverNode.isOwned ? "✓ 해금됨" : hoverNode.isAvail ? "클릭해 해금 (-1P)" : "🔒 인접 노드 필요"}
                      </span>
                    </>
                  ) : (
                    <span>중앙 <b>심장의 기원</b>에서 초록색 노드를 찍어 <b>⚔스킬 해금 · +카드 강화 · ▲지형 특화 · ⚒무기 각성 · 🔥전투 변형</b> 빌드를 완성하세요.</span>
                  )}
                </div>
              </div>
            )}

            {tab === "equip" && (
              <div className="equip-layout">
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--gold2)", marginBottom: 6 }}>
                    장착 장비 (5슬롯 · 방어력 {defVal} · 무게 {m.weight})
                  </div>
                  <div className="eslot">
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span className="slot-icon-box"><WeaponIcon weapon={m.weapon} size={20} color="#f7d683" /></span>
                      <div>
                        <div style={{ fontSize: 10.5, color: "var(--gold2)", fontWeight: 700 }}>주무기 (직업 고정)</div>
                        <b>{w.name}</b>
                        <div style={{ fontSize: 11, color: "var(--muted)" }}>피해 {w.dmg[0]}–{w.dmg[1]} · 사거리 {w.range[0]}~{w.range[1]} · AP {w.ap}</div>
                      </div>
                    </div>
                  </div>
                  {["head", "body", "offhand", "relic"].map((slot) => {
                    const ik = m.gear?.[slot];
                    const it = ik ? GAME_DATA.items[ik] : null;
                    const rarCls = it?.rarity ? `rarity-${it.rarity}` : "";
                    return (
                      <div className={`eslot ${rarCls}`} key={slot}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span className="slot-icon-box"><SlotIcon slot={slot} size={20} color={it?.rarity === "unique" ? "#ffcf6e" : it?.rarity === "rare" ? "#8cb8ff" : "#d8be89"} /></span>
                          <div>
                            <div style={{ fontSize: 10.5, color: "var(--gold2)", fontWeight: 700 }}>{SLOT_NAMES[slot]}</div>
                            {it ? (
                              <>
                                <b>{it.name}</b>
                                <div style={{ fontSize: 11, color: "var(--muted)" }}>{itemStatLine(it)}</div>
                              </>
                            ) : (
                              <span style={{ fontSize: 11, color: "var(--muted)" }}>비어 있음</span>
                            )}
                          </div>
                        </div>
                        {it && (
                          <button className="btn" onClick={() => { Engine.unequipItem(camp, m.id, slot); onSyncMerc(m.id); setTick((t) => t + 1); }}>
                            해제
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--gold2)", marginBottom: 6 }}>
                    용병단 공용 인벤토리 ({camp.inventory?.length || 0}개)
                  </div>
                  <div style={{ maxHeight: 380, overflowY: "auto" }}>
                    {(!camp.inventory || !camp.inventory.length) && <p style={{ fontSize: 12, color: "var(--muted)" }}>보관함에 장비가 없습니다.</p>}
                    {(camp.inventory || []).map((ik, idx) => {
                      const it = GAME_DATA.items[ik];
                      if (!it) return null;
                      const blocked = it.slot === "offhand" && !w.shield;
                      const rarCls = it.rarity ? `rarity-${it.rarity}` : "";
                      return (
                        <div className={`eslot ${rarCls}`} key={`${ik}_${idx}`}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span className="slot-icon-box"><SlotIcon slot={it.slot} size={20} color={it.rarity === "unique" ? "#ffcf6e" : it.rarity === "rare" ? "#8cb8ff" : "#d8be89"} /></span>
                            <div>
                              <div style={{ fontSize: 10.5, color: "var(--gold2)", fontWeight: 700 }}>{SLOT_NAMES[it.slot] || it.slot}</div>
                              <b>{it.name}</b>
                              <div style={{ fontSize: 11, color: "var(--muted)" }}>{itemStatLine(it)}</div>
                            </div>
                          </div>
                          <button
                            className={`btn ${blocked ? "" : "primary"}`}
                            disabled={blocked}
                            onClick={() => { Engine.equipItem(camp, m.id, idx); playSfx("click"); onSyncMerc(m.id); setTick((t) => t + 1); }}
                          >
                            {blocked ? "불가" : "장착"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === "deck" && (
              <div>
                {ca && (
                  <div className="bio-box" style={{ borderColor: "var(--gold)", marginBottom: 10 }}>
                    <b>직업 고유 액션 [Q] — {ca.name}</b> (AP {ca.ap} · 피로 +{ca.fatigue})<br />
                    {ca.desc}
                  </div>
                )}
                <div className="shop-grid">
                  {m.deckList.map((ck, i) => {
                    const cd = Engine.cardDef(ck);
                    return (
                      <div className="mcard" key={`${ck}_${i}`} style={{ borderColor: cd.kind === "curse" ? "#7c3844" : cd.upgraded ? "var(--gold2)" : undefined }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><CardArtIcon card={cd} size={18} /><b>{cd.name}</b></span>
                          <span className="pill">AP {cd.ap ?? "-"}</span>
                        </div>
                        <span className="mstat">{cd.desc}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
