import React, { useState } from "react";
import { X, Crown, Scroll, Heart, Shield, Sparkles } from "lucide-react";
import { COUNCIL_ROLES, CAMP_PURPOSES, ensureFmFields } from "../sim/mercenaryOps.js";

export function Ck3CouncilDecisionsModal({
  camp,
  world,
  playerCountyId,
  initialTab = "council",
  onClose,
  onAssignCouncil,
  onChangePurpose,
  onRunDecision,
}) {
  ensureFmFields(camp);
  const [tab, setTab] = useState(initialTab); // council | decisions
  const county = world.counties[playerCountyId];
  const fac = county ? world.factions[county.factionId] : null;
  const assignedCount = Object.values(camp.council || {}).filter(Boolean).length;
  const stress = camp.stress ?? 18;
  const stressColor = stress >= 75 ? "#ff6b78" : stress >= 45 ? "#f0c969" : "#7ee6a3";

  return (
    <div className="ck3-finder-backdrop" onClick={onClose}>
      <div className="ck3-sheet-modal ck3-realm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ck3-sheet-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="ck3-realm-crest" style={{ borderColor: "var(--gold)", color: "var(--gold2)", width: 46, height: 46 }}>
              <Crown size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 19, color: "var(--gold2)" }}>
                궁정 평의회 · 캠프 결정 (CK3 Roads to Power)
              </h2>
              <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                평의회 임명 <b>{assignedCount}/5</b> · 스트레스 <b style={{ color: stressColor }}>{stress}/100</b>
                {camp.spouseName && <> · 배우자 <b style={{ color: "#f6c9dc" }}>💍 {camp.spouseName}</b></>}
              </div>
            </div>
          </div>
          <button className="ck3-icon-btn" onClick={onClose} title="닫기"><X size={16} /></button>
        </div>

        <div className="tab-bar" style={{ margin: 0, paddingBottom: 6 }}>
          <button className={`tab-btn ${tab === "council" ? "on" : ""}`} onClick={() => setTab("council")}>
            🏛 평의회 · 참모 임명 ({assignedCount}/5)
          </button>
          <button className={`tab-btn ${tab === "decisions" ? "on" : ""}`} onClick={() => setTab("decisions")}>
            📜 캠프 목적 · 주요 결정 (연회·사냥·혼인·청원)
          </button>
        </div>

        {tab === "council" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              용병단 핵심 동료를 5대 참모직에 임명하면 행군·교역·모략·세수·십자군에 지속 보너스가 적용됩니다.
            </div>
            <div className="aaa-hero-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              {COUNCIL_ROLES.map((cr) => {
                const curId = camp.council?.[cr.key] || "";
                const allCandidates = [...camp.roster, ...(camp.retiredAdvisors || [])];
                const curMerc = allCandidates.find((m) => m.id === curId);
                return (
                  <div key={cr.key} className="ck3-sheet-panel" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <b style={{ color: "var(--gold2)", fontSize: 13.5 }}>{cr.label}</b>
                      <span className="pill" style={{ fontSize: 10, color: curMerc ? "#9bf2ba" : "#ff9b8a" }}>
                        {curMerc ? `임명됨: ${curMerc.name}` : "공석"}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "#cfd8e5" }}>임무: <b>{cr.task}</b></div>
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>효과: {cr.bonus}</div>
                    <select
                      className="ck3-sort-select"
                      style={{ height: 32, marginTop: 2 }}
                      value={curId}
                      onChange={(e) => onAssignCouncil(cr.key, e.target.value || null)}
                    >
                      <option value="">— 공석 (미배정) —</option>
                      {camp.roster.map((m) => (
                        <option key={m.id} value={m.id}>
                          [현역] {m.name} ({m.age || 24}세 · {m.stars || 3}★ · {m.fmTrait})
                        </option>
                      ))}
                      {(camp.retiredAdvisors || []).map((adv) => (
                        <option key={adv.id} value={adv.id}>
                          [은퇴 교관 · 무급] {adv.name} (전술 {adv.fmAttrs?.tactics || 14} · 리더십 {adv.fmAttrs?.leadership || 14})
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "decisions" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* Camp Purpose (CK3 Roads to Power) */}
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--gold2)", marginBottom: 6 }}>
                1. 용병단 캠프 목적 (언제든 전환 가능)
              </div>
              <div className="aaa-hero-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                {CAMP_PURPOSES.map((p) => (
                  <button
                    key={p.id}
                    className={`aaa-bm-card ${camp.campPurpose === p.id ? "sel" : ""}`}
                    onClick={() => onChangePurpose(p.id)}
                  >
                    <b>{p.label}</b>
                    <p>{p.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Major Decisions (Feast, Hunt, Petition Ruler, Find Spouse) */}
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--gold2)", marginBottom: 6 }}>
                2. 주요 결정 (스트레스 해소 · 외교 · 가문 혼인)
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                <div className="ck3-sheet-panel" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div>
                    <b style={{ color: "#f6f0e4" }}>🍷 대연회 개최 (Host Feast)</b>
                    <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                      비용 60G · 스트레스 -30 · 전 용병 사기 +18% · 현재 영지 영주 호감도 +15
                    </div>
                  </div>
                  <button className="btn primary" onClick={() => onRunDecision("feast")}>연회 개최 (60G)</button>
                </div>

                <div className="ck3-sheet-panel" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div>
                    <b style={{ color: "#f6f0e4" }}>🦌 대사냥 원정 (Go on a Hunt)</b>
                    <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                      비용 45G · 스트레스 -25 · 명성 +22 · 군량 +15 확보
                    </div>
                  </div>
                  <button className="btn primary" onClick={() => onRunDecision("hunt")}>사냥 출정 (45G)</button>
                </div>

                <div className="ck3-sheet-panel" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div>
                    <b style={{ color: "#f6f0e4" }}>🏛 {fac?.name || "인근 왕국"} 영주 청원 (Petition Ruler)</b>
                    <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                      명성 100 이상 필요 · 군주에게 용병단 후원금 +140G 및 보급품 요청 (명성 -20 · 스트레스 +10)
                    </div>
                  </div>
                  <button className="btn" style={{ borderColor: "var(--gold)", color: "var(--gold2)" }} onClick={() => onRunDecision("petition")}>
                    군주 청원
                  </button>
                </div>

                <div className="ck3-sheet-panel" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div>
                    <b style={{ color: "#f6f0e4" }}>💍 배우자 탐색 · 혼인 동맹 (Find Spouse)</b>
                    <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                      {camp.spouseName
                        ? `현재 배우자: ${camp.spouseName} (혼인 동맹 유지 중)`
                        : "비용 120G · 가문 후계자 확보 및 혼인 동맹 체결 (명성 +45 · 스트레스 -20 · 영주 호감 +20)"}
                    </div>
                  </div>
                  <button className="btn" disabled={!!camp.spouseName} onClick={() => onRunDecision("marriage")}>
                    {camp.spouseName ? "혼인 완료" : "혼인 체결 (120G)"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
