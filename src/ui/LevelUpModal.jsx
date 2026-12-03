import React, { useState } from "react";
import { Engine } from "../engine/engine.js";
import { GAME_DATA } from "../data/gameData.js";
import { playSfx } from "../audio/sfx.js";

export default function LevelUpModal({ camp, mercId, onDone, onBack }) {
  const m = camp.roster.find((x) => x.id === mercId);
  const [selStats, setSelStats] = useState([]);
  const [selCardAct, setSelCardAct] = useState(null);

  if (!m || !m.pendingLevelUp) return null;
  const pend = m.pendingLevelUp;
  const P = GAME_DATA.progression;

  const toggleStat = (k) => {
    setSelStats((prev) =>
      prev.includes(k) ? prev.filter((x) => x !== k) : prev.length < P.statChoices ? [...prev, k] : prev
    );
  };

  const confirm = () => {
    Engine.applyLevelUp(camp, mercId, { stats: selStats, cardAction: selCardAct });
    playSfx("command");
    onDone(mercId, !!m.pendingLevelUp);
  };

  return (
    <div className="overlay">
      <div className="modal wide">
        <h2>레벨업 — {m.name} (Lv.{m.level} → {m.level + 1})</h2>
        <p style={{ color: "var(--muted)", marginTop: 4 }}>
          {m.role} · 확정 시 <b>퍽 포인트 +3</b>을 획득해 100노드 성좌 트리에 자유롭게 투자할 수 있습니다.
        </p>

        <div className="lu-sec">
          <h3>1. 능력치 {P.statChoices}개 선택 ({selStats.length}/{P.statChoices})</h3>
          <div className="shop-grid">
            {P.statKeys.map((k) => {
              const on = selStats.includes(k);
              return (
                <button
                  key={k}
                  className={`mcard`}
                  style={{ cursor: "pointer", textAlign: "left", borderColor: on ? "var(--gold2)" : undefined, background: on ? "#2b2013" : undefined }}
                  onClick={() => toggleStat(k)}
                >
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <b>{P.statLabels[k]}</b>
                    <span style={{ color: "var(--gold2)" }}>{"★".repeat(m.talents[k] || 0) || "·"}</span>
                  </div>
                  <span>현재 {m[k]} → <b style={{ color: "var(--good)" }}>+{pend.rolls[k]}</b></span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lu-sec">
          <h3>2. 덱 카드 1장 강화(+) 또는 제거 (선택)</h3>
          <div className="shop-grid" style={{ maxHeight: 220, overflowY: "auto" }}>
            {m.deckList.map((ck, idx) => {
              const cd = Engine.cardDef(ck);
              const canUp = cd.kind !== "curse" && !cd.upgraded;
              const canRm = m.deckList.length > 4;
              const isUp = selCardAct?.type === "upgrade" && selCardAct.index === idx;
              const isRm = selCardAct?.type === "remove" && selCardAct.index === idx;
              return (
                <div className="mcard" key={`${ck}_${idx}`}>
                  <b>{cd.name}</b>
                  <span className="mstat">{cd.desc}</span>
                  <div className="mbtns">
                    {canUp && <button className={`btn ${isUp ? "on" : ""}`} onClick={() => setSelCardAct(isUp ? null : { type: "upgrade", index: idx })}>강화+</button>}
                    {canRm && <button className={`btn ${isRm ? "on" : ""}`} onClick={() => setSelCardAct(isRm ? null : { type: "remove", index: idx })}>제거</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
          <button className="btn primary" disabled={selStats.length !== P.statChoices} onClick={confirm}>
            레벨업 확정 → 성좌 트리 열기 (+3P)
          </button>
          <button className="btn" onClick={onBack}>야영지로 돌아가기</button>
        </div>
      </div>
    </div>
  );
}
