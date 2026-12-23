import React, { useMemo, useState } from "react";
import { X, Users, UserPlus, Coins, Package, Shield, ArrowRight, CheckCircle2, Star } from "lucide-react";
import {
  computeFmCA,
  ensureFmFields,
  FM_ATTR_GROUPS,
  FM_MENTALITIES,
  FM_TRAININGS,
  getCargoCapacity,
  getCargoUsed,
  getCountyContracts,
  getCountyMarket,
  getDailyWageTotal,
  getLocalRecruits,
  getSquadCap,
} from "../sim/mercenaryOps.js";
import { TRADE_GOODS } from "../sim/worldGen.js";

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
  onTeamTalk,
  onSetCaptain,
  onChangeMentality,
  onRunTraining,
  onSetFocusAttr,
  onRetireToCouncil,
}) {
  ensureFmFields(camp);
  const [tab, setTab] = useState("squad"); // squad | tactics | training | scout | finance
  const [roleFilter, setRoleFilter] = useState("all");
  const [profileMerc, setProfileMerc] = useState(null);
  const county = world.counties[playerCountyId];
  const trainCdLeft = Math.max(0, 7 - (world.day - (camp.cooldowns?.training || -99)));
  const recruits = useMemo(() => getLocalRecruits(world, playerCountyId), [world, playerCountyId, world.month]);
  const filteredRecruits = roleFilter === "all" ? recruits : recruits.filter((r) => r.role === roleFilter);

  const wageTotal = getDailyWageTotal(camp);
  const squadCap = getSquadCap(camp);
  const monthlyWage = wageTotal * 30;
  const heldCountyTax = (camp.playerHeldCounties || []).reduce((s, cid) => s + (world.counties[cid]?.monthlyTax || 0), 0);
  const netMonthly = heldCountyTax - monthlyWage;
  const runwayDays = wageTotal > 0 ? Math.floor(camp.crowns / wageTotal) : 999;
  const goodMap = Object.fromEntries(TRADE_GOODS.map((g) => [g.id, g]));
  const cargoEstValue = Object.entries(camp.cargo || {}).reduce((s, [gid, qty]) => s + (goodMap[gid]?.basePrice || 15) * (qty || 0), 0);

  const starterList = camp.roster.filter((m) => m.starter).slice(0, 6);
  const frontline = starterList.filter((m) => ["knight", "spear", "axe"].includes(m.role));
  const backline = starterList.filter((m) => !["knight", "spear", "axe"].includes(m.role));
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
          <div className="ck3-macro-card"><span>총 용병 / 정원</span><b>👥 {camp.roster.length} / {squadCap}명 (선발 {starterList.length}/6)</b></div>
          <div className="ck3-macro-card"><span>라커룸 사기</span><b style={{ color: avgMorale >= 70 ? "#82e6a4" : "#f0c969" }}>🔥 {avgMorale}%</b></div>
          <div className="ck3-macro-card"><span>전술 숙련도</span><b style={{ color: "#8cc4ff" }}>♟ {camp.tactics?.familiarity ?? 68}%</b></div>
          <div className="ck3-macro-card"><span>자금 런웨이</span><b style={{ color: runwayDays < 15 ? "#ff7a85" : "#ffe08a" }}>🪙 {runwayDays >= 999 ? "무제한" : `${runwayDays}일`} (-{wageTotal}G/일)</b></div>
        </div>

        <div className="tab-bar" style={{ margin: 0, paddingBottom: 6 }}>
          <button className={`tab-btn ${tab === "squad" ? "on" : ""}`} onClick={() => setTab("squad")}>📋 스쿼드</button>
          <button className={`tab-btn ${tab === "tactics" ? "on" : ""}`} onClick={() => setTab("tactics")}>♟ 전술·포메이션</button>
          <button className={`tab-btn ${tab === "training" ? "on" : ""}`} onClick={() => setTab("training")}>🏋 훈련·회복</button>
          <button className={`tab-btn ${tab === "scout" ? "on" : ""}`} onClick={() => setTab("scout")}>🔎 스카우트 ({recruits.length})</button>
          <button className={`tab-btn ${tab === "finance" ? "on" : ""}`} onClick={() => setTab("finance")}>💰 재정·급료</button>
        </div>

        {tab === "squad" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                주장(Captain): <b style={{ color: "var(--gold2)" }}>{camp.roster.find((m) => m.id === camp.captainId)?.name || camp.roster[0]?.name}</b> · 라커룸 결속력 유지가 전투 사기 붕괴를 막습니다.
              </span>
              <button className="btn primary" style={{ minHeight: 28, fontSize: 11.5 }} onClick={onTeamTalk}>
                📣 라커룸 팀 토크 (전원 사기 +10%)
              </button>
            </div>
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
                          <button className="ck3-chip-btn" style={{ borderColor: "#6ec4ff", color: "#9fd6ff" }} onClick={() => setProfileMerc(m)} title="FM 24개 세부 능력치(1~20) 보기">
                            📊 24능력치
                          </button>
                          <button className="ck3-chip-btn" onClick={() => onSetCaptain(m.id)} title="라커룸 주장 임명">
                            {camp.captainId === m.id ? "★ 주장" : "주장"}
                          </button>
                          <button className="ck3-chip-btn" onClick={() => { onClose(); onOpenSheet(m.id, "perks"); }}>
                            성좌/장비
                          </button>
                          {!isLeader && (
                            <>
                              <button className="ck3-chip-btn" onClick={() => onExtendContract(m.id)} title="30일 계약 연장 & 사기 +15 (35G)">
                                +30일
                              </button>
                              {(m.age || 24) >= 39 && (
                                <button
                                  className="ck3-chip-btn"
                                  style={{ borderColor: "#f0c969", color: "#ffe08a" }}
                                  onClick={() => onRetireToCouncil(m.id)}
                                  title="39세+ 베테랑 은퇴 → 무급 평의회 교관/참모로 영구 전직!"
                                >
                                  🎖 교관 전직
                                </button>
                              )}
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
          </div>
        )}

        {tab === "tactics" && (
          <div className="ck3-sheet-grid">
            <div className="ck3-sheet-panel">
              <h4>♟ 선발 6인 전술 포메이션 보드</h4>
              <div className="fm-pitch">
                <div className="fm-pitch-row">
                  <span className="fm-pitch-lbl">전열 (돌파 · 방패선)</span>
                  <div className="fm-pitch-slots">
                    {frontline.length === 0 ? <span style={{ fontSize: 11, color: "var(--muted)" }}>전열 용병 없음</span> : frontline.map((m) => (
                      <div key={m.id} className="fm-pitch-chip">
                        <img src={m.portrait || ROLE_PORTRAIT[m.role] || "./portraits/knight.jpg"} alt={m.name} />
                        <b>{m.name.split(" ")[0]}</b>
                        <small>{ROLE_LABEL[m.role] || m.role}</small>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="fm-pitch-row">
                  <span className="fm-pitch-lbl">후열 (원거리 · 치유 · 마도)</span>
                  <div className="fm-pitch-slots">
                    {backline.length === 0 ? <span style={{ fontSize: 11, color: "var(--muted)" }}>후열 용병 없음</span> : backline.map((m) => (
                      <div key={m.id} className="fm-pitch-chip">
                        <img src={m.portrait || ROLE_PORTRAIT[m.role] || "./portraits/bow.jpg"} alt={m.name} />
                        <b>{m.name.split(" ")[0]}</b>
                        <small>{ROLE_LABEL[m.role] || m.role}</small>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 8, fontSize: 11.5, color: "var(--muted)" }}>
                전술 숙련도: <b style={{ color: "#8cc4ff" }}>{camp.tactics?.familiarity ?? 68}%</b> (훈련 탭에서 숙련도를 올릴 수 있습니다)
              </div>
            </div>

            <div className="ck3-sheet-panel">
              <h4>⚔ 팀 성향 (FM Team Mentality)</h4>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {FM_MENTALITIES.map((mt) => (
                  <button
                    key={mt.id}
                    className={`aaa-bm-card ${camp.tactics?.mentality === mt.id ? "sel" : ""}`}
                    style={{ padding: "9px 11px" }}
                    onClick={() => onChangeMentality(mt.id)}
                  >
                    <b>{mt.label}</b>
                    <p>{mt.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "training" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>
                주간 훈련은 <b>7일에 1회</b>만 실행 가능하며, 3일치 급료·군량·훈련비가 실제로 소모됩니다.
              </span>
              <span className="pill" style={{ borderColor: trainCdLeft > 0 ? "#d95b66" : "#62f29c", color: trainCdLeft > 0 ? "#ffa6ae" : "#9bf2ba" }}>
                {trainCdLeft > 0 ? `⏳ 다음 훈련까지 ${trainCdLeft}일 남음` : "✓ 이번 주 훈련 가능"}
              </span>
            </div>
            <div className="aaa-hero-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              {FM_TRAININGS.map((tr) => (
                <div key={tr.id} className="ck3-sheet-panel" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <b style={{ fontSize: 14, color: "var(--gold2)" }}>{tr.label}</b>
                  <p style={{ margin: 0, fontSize: 11.5, color: "#bac5d6", flex: 1 }}>{tr.desc}</p>
                  <button
                    className="btn primary"
                    style={{ minHeight: 29, fontSize: 11.5 }}
                    disabled={trainCdLeft > 0 || camp.crowns < tr.cost}
                    onClick={() => onRunTraining(tr.id)}
                  >
                    {trainCdLeft > 0 ? `⏳ ${trainCdLeft}일 후 가능` : `🏋 주간 훈련 실행 (${tr.cost}G · 군량-${tr.food} · +3일)`}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "finance" && (
          <div className="ck3-sheet-grid">
            <div className="ck3-sheet-panel">
              <h4>💰 용병단 월간 손익 요약 (P&amp;L)</h4>
              <div className="stats" style={{ gridTemplateColumns: "1fr 1fr" }}>
                <div className="stat"><span>보유 현금 (크라운)</span><b style={{ color: "var(--gold2)" }}>{camp.crowns.toLocaleString()}G</b></div>
                <div className="stat"><span>보유 화물 평가액</span><b>~{cargoEstValue.toLocaleString()}G</b></div>
                <div className="stat"><span>직할 영지 월 세수</span><b style={{ color: "#82e6a4" }}>+{heldCountyTax.toLocaleString()}G</b></div>
                <div className="stat"><span>월간 급료 지출 (30일)</span><b style={{ color: "#ff8a8a" }}>-{monthlyWage.toLocaleString()}G</b></div>
                <div className="stat"><span>고정 순 현금흐름</span><b style={{ color: netMonthly >= 0 ? "#82e6a4" : "#ffb28a" }}>{netMonthly >= 0 ? `+${netMonthly}` : netMonthly}G/월</b></div>
                <div className="stat"><span>자금 버팀 런웨이</span><b>{runwayDays >= 999 ? "무제한" : `${runwayDays}일`}</b></div>
              </div>
            </div>
            <div className="ck3-sheet-panel">
              <h4>📊 재무 건전성 진단</h4>
              <p style={{ margin: "0 0 8px", fontSize: 12, lineHeight: 1.55, color: "#cfd8e5" }}>
                {netMonthly >= 0
                  ? "직할 영지 세수가 용병단 급료를 완전히 충당하는 흑자 구조입니다! 정예 용병 영입이나 성채 건설에 재투자할 수 있습니다."
                  : runwayDays < 15
                    ? "⚠ 경고: 보유 현금이 15일치 급료 미만입니다! 즉시 교역품 매각, 상단 호위 의뢰, 또는 후보 용병 방출로 현금을 확보하세요."
                    : "무토지 용병단 특성상 고정 급료가 발생합니다. 지역 특산품 교역과 상단 호위/토벌 의뢰로 월간 현금흐름을 플러스(+)로 유지하세요."}
              </p>
              <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                누적 완료 의뢰: <b>{camp.completedContracts || 0}건</b> · 보유 영지: <b>{(camp.playerHeldCounties || []).length}곳</b>
              </div>
            </div>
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
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="ck3-chip-btn" style={{ borderColor: "#6ec4ff", color: "#9fd6ff" }} onClick={() => setProfileMerc(r)}>
                          📊 24능력치
                        </button>
                        <button
                          className="btn primary"
                          style={{ minHeight: 28, padding: "3px 10px", fontSize: 11.5 }}
                          disabled={alreadyHired || camp.roster.length >= squadCap}
                          onClick={() => onRecruit(r)}
                        >
                          <UserPlus size={13} /> {alreadyHired ? "영입 완료" : "영입 계약"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* FM 24-Attribute (1-20 Scale) Detailed Mercenary Profile Overlay */}
        {profileMerc && profileMerc.fmAttrs && (
          <div className="ck3-finder-backdrop" onClick={() => setProfileMerc(null)}>
            <div className="ck3-sheet-modal ck3-realm-modal" onClick={(e) => e.stopPropagation()}>
              <div className="ck3-sheet-header">
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <img
                    src={profileMerc.portrait || ROLE_PORTRAIT[profileMerc.role] || "./portraits/knight.jpg"}
                    alt={profileMerc.name}
                    className="ck3-sheet-portrait"
                  />
                  <div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                      <span className="ck3-sheet-rank">{ROLE_LABEL[profileMerc.role] || profileMerc.role}</span>
                      <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                        {profileMerc.age || 24}세 ({(profileMerc.age || 24) <= 26 ? "유망주" : (profileMerc.age || 24) <= 32 ? "전성기" : "베테랑"}) · {profileMerc.fmTrait}
                      </span>
                    </div>
                    <h2 style={{ margin: "3px 0 2px", fontSize: 20 }}>{profileMerc.name}</h2>
                    <div style={{ display: "flex", gap: 10, fontSize: 11.5, flexWrap: "wrap", alignItems: "center" }}>
                      <span>현재 {renderStars(profileMerc.stars || 3)}</span>
                      <span style={{ color: "#8cc4ff" }}>잠재 {renderStars(profileMerc.potential || 4, 5, "#8cc4ff")}</span>
                      <span>CA <b style={{ color: "#8ef2b2" }}>{computeFmCA(profileMerc.fmAttrs)}</b> / PA <b style={{ color: "#8cc4ff" }}>{profileMerc.pa || 160}</b></span>
                      <span>일급 <b>{profileMerc.dailyWage}G</b></span>
                    </div>
                  </div>
                </div>
                <button className="ck3-icon-btn" onClick={() => setProfileMerc(null)}><X size={16} /></button>
              </div>

              {/* Individual Training Focus Selector (FM Individual Focus!) */}
              {camp.roster.some((x) => x.id === profileMerc.id) && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 11px", borderRadius: 8, background: "rgba(10,14,22,0.8)", border: "1px solid rgba(201,166,107,0.28)" }}>
                  <span style={{ fontSize: 12, color: "var(--gold2)", fontWeight: 700 }}>
                    🎯 개별 집중 훈련 목표 (전투·주간 훈련 시 우선 성장, PA 상한까지)
                  </span>
                  <select
                    className="ck3-sort-select"
                    style={{ height: 30 }}
                    value={profileMerc.focusAttr || "melee"}
                    onChange={(e) => {
                      onSetFocusAttr(profileMerc.id, e.target.value);
                      setProfileMerc({ ...profileMerc, focusAttr: e.target.value });
                    }}
                  >
                    {FM_ATTR_GROUPS.flatMap((g) => g.attrs).map((a) => (
                      <option key={a.key} value={a.key}>{a.label} ({profileMerc.fmAttrs[a.key]}/20)</option>
                    ))}
                  </select>
                </div>
              )}

              {/* 3-Column × 8-Row = 24 FM Attributes (1-20 Scale) */}
              <div className="fm-attr-grid">
                {FM_ATTR_GROUPS.map((grp) => (
                  <div key={grp.id} className="ck3-sheet-panel" style={{ padding: "10px 12px" }}>
                    <h4 style={{ marginBottom: 8 }}>{grp.title}</h4>
                    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                      {grp.attrs.map((a) => {
                        const v = profileMerc.fmAttrs[a.key] ?? 10;
                        const col = v >= 16 ? "#62f29c" : v >= 12 ? "#f3d484" : "#9ba7ba";
                        return (
                          <div key={a.key} title={a.desc} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, cursor: "help" }}>
                            <span style={{ color: "#cfd8e5", borderBottom: "1px dotted rgba(201,166,107,0.35)" }}>{a.label}</span>
                            <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                              <span className="wm-hpbar" style={{ width: 54, marginTop: 0 }}>
                                <i style={{ width: `${(v / 20) * 100}%`, background: col }} />
                              </span>
                              <b style={{ color: col, minWidth: 20, textAlign: "right" }}>{v}</b>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 11, color: "var(--muted)", display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <span>각 능력치에 마우스를 올리면 상세 효과가 표시됩니다.</span>
                <span>FM 1~20 스케일: <b style={{ color: "#62f29c" }}>16~20 월드클래스</b> · <b style={{ color: "#f3d484" }}>12~15 우수</b> · <span>1~11 보통</span></span>
              </div>
              {camp.growthLog && camp.growthLog.length > 0 && (
                <div className="ck3-sheet-panel" style={{ padding: "8px 10px" }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "var(--gold2)", marginBottom: 4 }}>📈 최근 실전·훈련 능력치 성장 로그</div>
                  {camp.growthLog.slice(0, 4).map((line, i) => (
                    <div key={i} style={{ fontSize: 11, color: "#9bf2ba" }}>{line}</div>
                  ))}
                </div>
              )}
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
  const market = useMemo(() => getCountyMarket(world, playerCountyId, camp), [world, playerCountyId, world.month, camp.roster.length, camp.campPurpose]);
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
