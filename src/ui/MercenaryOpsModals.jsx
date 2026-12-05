import React, { useMemo, useState } from "react";
import { X, Users, UserPlus, Coins, Package, Shield, ArrowRight, CheckCircle2, Star } from "lucide-react";
import {
  ensureFmFields,
  getCargoCapacity,
  getCargoUsed,
  getCountyContracts,
  getCountyMarket,
  getDailyWageTotal,
  getLocalRecruits,
} from "../sim/mercenaryOps.js";

const ROLE_PORTRAIT = {
  knight: "./portraits/knight.jpg",
  spear: "./portraits/spear.jpg",
  axe: "./portraits/axe.jpg",
  bow: "./portraits/bow.jpg",
  cleric: "./portraits/cleric.jpg",
  mage: "./portraits/mage.jpg",
};

const ROLE_LABEL = {
  knight: "기사",
  spear: "창병",
  axe: "도끼",
  bow: "궁수",
  cleric: "성직",
  mage: "마도",
};

function renderStars(n, max = 5, color = "#f0c969") {
  const filled = Math.max(0, Math.min(max, Math.round(n)));
  return (
    <span style={{ color, letterSpacing: 1, fontSize: 11 }}>
      {"★".repeat(filled)}
      <span style={{ opacity: 0.25 }}>{"★".repeat(max - filled)}</span>
    </span>
  );
}

export function FmMercenaryModal({
  camp,
  world,
  playerCountyId,
  onClose,
  onRecruit,
  onToggleStarter,
  onExtendContract,
  onReleaseMerc,
  onOpenSheet,
}) {
  ensureFmFields(camp);
  const [tab, setTab] = useState("squad"); // squad | scout
  const [roleFilter, setRoleFilter] = useState("all");
  const county = world.counties[playerCountyId];
  const recruits = useMemo(() => getLocalRecruits(world, playerCountyId), [world, playerCountyId, world.month]);
  const filteredRecruits = roleFilter === "all" ? recruits : recruits.filter((r) => r.role === roleFilter);

  const wageTotal = getDailyWageTotal(camp);
  const starters = camp.roster.filter((m) => m.starter).length;
  const avgMorale = Math.round(
    camp.roster.reduce((s, m) => s + (m.morale ?? 75), 0) / Math.max(1, camp.roster.length)
  );

  return (
    <div className="ck3-finder-backdrop" onClick={onClose}>
      <div className="ck3-sheet-modal ck3-realm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ck3-sheet-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="ck3-realm-crest" style={{ borderColor: "var(--gold)", color: "var(--gold2)", width: 46, height: 46 }}>
              <Users size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 19, color: "var(--gold2)" }}>용병단 매니지먼트 (FM 스쿼드 · 스카우트)</h2>
              <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                현재 주둔지: <b>{county?.name}</b> · 보유 금화 <b style={{ color: "var(--gold2)" }}>{camp.crowns}G</b> · 일일 급료 <b style={{ color: "#ff9b8a" }}>-{wageTotal}G/일</b>
              </div>
            </div>
          </div>
          <button className="ck3-icon-btn" onClick={onClose} title="닫기"><X size={16} /></button>
        </div>

        {/* FM Summary Strip */}
        <div className="ck3-macro-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
          <div className="ck3-macro-card"><span>총 용병 수</span><b>👥 {camp.roster.length} / 14명</b></div>
          <div className="ck3-macro-card"><span>선발 출전조</span><b>⚔ {starters} / 6명</b></div>
          <div className="ck3-macro-card"><span>평균 사기</span><b style={{ color: avgMorale >= 70 ? "#82e6a4" : "#f0c969" }}>🔥 {avgMorale}%</b></div>
          <div className="ck3-macro-card"><span>일일 급료 지출</span><b style={{ color: "#ffb28a" }}>🪙 {wageTotal}G / 일</b></div>
        </div>

        <div className="tab-bar" style={{ margin: 0, paddingBottom: 6 }}>
          <button className={`tab-btn ${tab === "squad" ? "on" : ""}`} onClick={() => setTab("squad")}>
            📋 스쿼드 · 계약 관리 ({camp.roster.length})
          </button>
          <button className={`tab-btn ${tab === "scout" ? "on" : ""}`} onClick={() => setTab("scout")}>
            🔎 {county?.name} 주점 스카우트 · 영입 ({recruits.length})
          </button>
        </div>

        {tab === "squad" && (
          <div className="fm-table-wrap">
            <table className="fm-table">
              <thead>
                <tr>
                  <th>용병</th>
                  <th>직책</th>
                  <th>현재/잠재</th>
                  <th>체력</th>
                  <th>사기</th>
                  <th>일급 / 잔여</th>
                  <th>관리</th>
                </tr>
              </thead>
              <tbody>
                {camp.roster.map((m, idx) => {
                  const isLeader = idx === 0;
                  const port = m.portrait || ROLE_PORTRAIT[m.role] || "./portraits/knight.jpg";
                  return (
                    <tr key={m.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <img src={port} alt={m.name} className="fm-avatar" />
                          <div>
                            <b>{isLeader ? "👑 " : ""}{m.name}</b>
                            <div style={{ fontSize: 10.5, color: "var(--muted)" }}>
                              Lv.{m.level || 1} · {m.age || 24}세 · {m.fmTrait}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="pill" style={{ fontSize: 10.5 }}>{ROLE_LABEL[m.role] || m.role}</span>
                      </td>
                      <td>
                        <div>{renderStars(m.stars || 3)}</div>
                        <div style={{ fontSize: 10, color: "var(--muted)" }}>잠재 {renderStars(m.potential || 4, 5, "#8cc4ff")}</div>
                      </td>
                      <td>
                        <b style={{ fontSize: 11.5 }}>{m.hp}/{m.maxHp}</b>
                      </td>
                      <td>
                        <div style={{ fontSize: 11, fontWeight: 700, color: (m.morale ?? 75) >= 70 ? "#82e6a4" : "#f0c969" }}>{m.morale ?? 75}%</div>
                        <div className="wm-hpbar" style={{ width: 52 }}><i style={{ width: `${m.morale ?? 75}%` }} /></div>
                      </td>
                      <td style={{ fontSize: 11.5 }}>
                        {isLeader ? (
                          <span style={{ color: "var(--gold2)" }}>단장 (무급)</span>
                        ) : (
                          <>
                            <b>{m.dailyWage}G/일</b>
                            <div style={{ fontSize: 10, color: "var(--muted)" }}>{m.contractDays}일 남음</div>
                          </>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                          <button
                            className={`ck3-chip-btn ${m.starter ? "on" : ""}`}
                            style={m.starter ? { borderColor: "#78e09e", color: "#9bf2ba" } : undefined}
                            onClick={() => onToggleStarter(m.id)}
                          >
                            {m.starter ? "선발" : "후보"}
                          </button>
                          <button className="ck3-chip-btn" onClick={() => { onClose(); onOpenSheet(m.id, "perks"); }}>
                            성좌/장비
                          </button>
                          {!isLeader && (
                            <>
                              <button className="ck3-chip-btn" onClick={() => onExtendContract(m.id)} title="30일 계약 연장 & 사기 +15 (35G)">
                                +30일
                              </button>
                              <button className="ck3-chip-btn war" onClick={() => onReleaseMerc(m.id)} title="계약 해지 방출">
                                방출
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === "scout" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {[["all", "전체"], ["knight", "기사"], ["spear", "창병"], ["axe", "도끼"], ["bow", "궁수"], ["cleric", "성직"], ["mage", "마도"]].map(([k, lbl]) => (
                <button key={k} className={`ck3-cat-pill ${roleFilter === k ? "on" : ""}`} onClick={() => setRoleFilter(k)}>
                  {lbl}
                </button>
              ))}
            </div>
            <div className="aaa-hero-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              {filteredRecruits.map((r) => {
                const alreadyHired = camp.roster.some((m) => m.id === r.id);
                return (
                  <div key={r.id} className="aaa-hero-card" style={{ cursor: "default" }}>
                    <div className="aaa-hero-top">
                      <img src={r.portrait} alt={r.name} className="aaa-hero-img" />
                      <div className="aaa-hero-meta" style={{ flex: 1 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <b>{r.name}</b>
                          <span className="pill" style={{ fontSize: 10 }}>{r.roleLabel} · {r.age}세</span>
                        </div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          {renderStars(r.stars)}
                          <span style={{ fontSize: 10, color: "#8cc4ff" }}>잠재 {r.potential}★</span>
                          <span style={{ fontSize: 10.5, color: "var(--muted)" }}>· {r.fmTrait}</span>
                        </div>
                      </div>
                    </div>
                    <div className="aaa-hero-stats" style={{ justifyContent: "space-between" }}>
                      <span>체력 {r.maxHp} · 공 {r.atk} · 방 {r.def} · 명중 {r.acc}%</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                      <span style={{ fontSize: 11.5 }}>
                        계약금 <b style={{ color: "var(--gold2)" }}>{r.signingFee}G</b> · 일급 <b>{r.dailyWage}G</b>
                      </span>
                      <button
                        className="btn primary"
                        style={{ minHeight: 28, padding: "3px 10px", fontSize: 11.5 }}
                        disabled={alreadyHired || camp.roster.length >= 14}
                        onClick={() => onRecruit(r)}
                      >
                        <UserPlus size={13} /> {alreadyHired ? "영입 완료" : "영입 계약"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function TradeContractModal({
  camp,
  world,
  playerCountyId,
  initialTab = "trade",
  onClose,
  onBuyGood,
  onSellGood,
  onAcceptContract,
  onAdvanceContract,
  onAbandonContract,
}) {
  ensureFmFields(camp);
  const [tab, setTab] = useState(initialTab); // trade | contracts
  const county = world.counties[playerCountyId];
  const market = useMemo(() => getCountyMarket(world, playerCountyId), [world, playerCountyId, world.month]);
  const contracts = useMemo(() => getCountyContracts(world, playerCountyId), [world, playerCountyId, world.month]);
  const cargoUsed = getCargoUsed(camp);
  const cargoCap = getCargoCapacity(camp);
  const active = camp.activeContract;

  return (
    <div className="ck3-finder-backdrop" onClick={onClose}>
      <div className="ck3-sheet-modal ck3-realm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ck3-sheet-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="ck3-realm-crest" style={{ borderColor: "#f0c969", color: "#f0c969", width: 46, height: 46 }}>
              <Package size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 19, color: "var(--gold2)" }}>
                {county?.name} 교역장 · 용병 의뢰 게시판
              </h2>
              <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                보유 금화 <b style={{ color: "var(--gold2)" }}>{camp.crowns}G</b> · 화물칸 <b>{cargoUsed} / {cargoCap}</b> · 완료한 의뢰 <b>{camp.completedContracts || 0}건</b>
              </div>
            </div>
          </div>
          <button className="ck3-icon-btn" onClick={onClose} title="닫기"><X size={16} /></button>
        </div>

        <div className="tab-bar" style={{ margin: 0, paddingBottom: 6 }}>
          <button className={`tab-btn ${tab === "trade" ? "on" : ""}`} onClick={() => setTab("trade")}>
            ⚖ 지역 교역 시장 (화물 {cargoUsed}/{cargoCap})
          </button>
          <button className={`tab-btn ${tab === "contracts" ? "on" : ""}`} onClick={() => setTab("contracts")}>
            🐪 상단 호위 · 토벌 의뢰 {active ? "(진행 중!)" : `(${contracts.length})`}
          </button>
        </div>

        {tab === "trade" && (
          <div className="fm-table-wrap">
            <table className="fm-table">
              <thead>
                <tr>
                  <th>특산품</th>
                  <th>시세 상태</th>
                  <th>구매가</th>
                  <th>판매가</th>
                  <th>보유량</th>
                  <th>거래</th>
                </tr>
              </thead>
              <tbody>
                {market.map((item) => {
                  const owned = camp.cargo?.[item.id] || 0;
                  return (
                    <tr key={item.id}>
                      <td><b>{item.name}</b></td>
                      <td>
                        <span
                          className="pill"
                          style={{
                            fontSize: 10.5,
                            borderColor: item.isCheap ? "#52c982" : item.isExpensive ? "#f0c969" : undefined,
                            color: item.isCheap ? "#8ef2b2" : item.isExpensive ? "#ffe08a" : "var(--muted)",
                          }}
                        >
                          {item.tag}
                        </span>
                      </td>
                      <td><b style={{ color: item.isCheap ? "#8ef2b2" : "#e6dfd2" }}>{item.buyPrice}G</b></td>
                      <td><b style={{ color: item.isExpensive ? "#ffe08a" : "#c4ccd8" }}>{item.sellPrice}G</b></td>
                      <td><b>{owned}</b>개</td>
                      <td>
                        <div style={{ display: "flex", gap: 5 }}>
                          <button
                            className="ck3-chip-btn"
                            disabled={camp.crowns < item.buyPrice || cargoUsed >= cargoCap}
                            onClick={() => onBuyGood(item)}
                          >
                            +1 구매
                          </button>
                          <button
                            className="ck3-chip-btn"
                            style={owned > 0 ? { borderColor: "var(--gold)", color: "var(--gold2)" } : undefined}
                            disabled={owned <= 0}
                            onClick={() => onSellGood(item)}
                          >
                            -1 판매
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === "contracts" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {active ? (
              <div className="ck3-sheet-panel" style={{ borderColor: "#62f29c" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <b style={{ fontSize: 15, color: "#8ef2b2" }}>{active.title}</b>
                  <span className="pill" style={{ borderColor: "#62f29c", color: "#8ef2b2" }}>
                    진행도 {active.stepIndex} / {Math.max(1, active.path.length - 1)} 구간
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 8 }}>
                  의뢰인: <b>{active.employer}</b> · 성공 보수: <b style={{ color: "var(--gold2)" }}>{active.rewardGold}G + 명성 {active.rewardRenown}</b>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                  {active.path.map((cid, idx) => (
                    <React.Fragment key={cid}>
                      <span
                        className="pill"
                        style={{
                          fontSize: 11,
                          borderColor: idx === active.stepIndex ? "#62f29c" : idx < active.stepIndex ? "var(--gold)" : undefined,
                          color: idx === active.stepIndex ? "#8ef2b2" : undefined,
                        }}
                      >
                        {idx < active.stepIndex ? "✓ " : idx === active.stepIndex ? "🐪 " : ""}{world.counties[cid]?.name}
                      </span>
                      {idx < active.path.length - 1 && <ArrowRight size={12} color="var(--muted)" />}
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="btn primary" style={{ flex: 1 }} onClick={onAdvanceContract}>
                    <CheckCircle2 size={15} /> 다음 구간 호위 행군 진행 (+2일)
                  </button>
                  <button className="btn" style={{ borderColor: "#9c3844", color: "#ffa8b0" }} onClick={onAbandonContract}>
                    의뢰 포기
                  </button>
                </div>
              </div>
            ) : (
              contracts.map((ct) => (
                <div key={ct.id} className="ck3-sheet-panel" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <b style={{ fontSize: 14.5, color: "#f6f0e4" }}>{ct.title}</b>
                    <span className="pill" style={{ color: "var(--gold2)", borderColor: "var(--gold)" }}>
                      🪙 {ct.rewardGold}G · ⭐ +{ct.rewardRenown}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                    의뢰인: <b>{ct.employer}</b> · 위험도: <b>{ct.danger}</b>
                    {ct.hops > 0 && <> · 경로: <b>{ct.hops}구간</b></>}
                  </div>
                  <p style={{ margin: 0, fontSize: 12, color: "#bac5d6", lineHeight: 1.45 }}>{ct.desc}</p>
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 2 }}>
                    <button className="btn primary" onClick={() => onAcceptContract(ct)}>
                      의뢰 수락
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
