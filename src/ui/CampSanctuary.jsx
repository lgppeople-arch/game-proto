import React, { useState } from "react";
import { Engine } from "../engine/engine.js";
import { GAME_DATA } from "../data/gameData.js";
import { playSfx } from "../audio/sfx.js";
import { UI_ICONS, CardArtIcon } from "./GameIcons.jsx";

function itemStatLine(it) {
  if (!it) return "";
  if (it.slot === "offhand") return `근회피+${it.meleeDef} · 원회피+${it.rangedDef} · 방어+${it.def || 0}`;
  if (it.slot === "relic") return it.desc;
  return `내구 ${it.armor} · 방어+${it.def || 0} · 무게 ${it.weight}`;
}

export default function CampSanctuary({ camp, returnToMap = false, onMutate, onOpenSheet, onOpenLevelUp, onStartNextStage }) {
  const [, setTick] = useState(0);
  const bump = () => {
    onMutate();
    setTick((t) => t + 1);
  };

  const st = GAME_DATA.expedition.stages[camp.stageIndex];
  const cost = GAME_DATA.expedition.campCosts;
  const maxRoster = GAME_DATA.expedition.maxRoster || 10;
  const needArmor = camp.roster.some((m) => m.armor.body < m.maxArmor.body || m.armor.head < m.maxArmor.head);
  const needHeal = camp.roster.some((m) => m.hp < m.maxHp);
  const canRecruit = camp.roster.length < maxRoster;
  const pendingCount = camp.roster.filter((m) => m.pendingLevelUp).length;

  return (
    <div
      className="overlay camp-overlay"
      style={{
        backgroundImage:
          'radial-gradient(65% 55% at 50% 30%, rgba(36, 18, 10, 0.52), rgba(5, 4, 8, 0.94)), url("./ui/camp-bg.jpg")',
      }}
    >
      <div className="modal wide gothic-frame">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <h2><UI_ICONS.campfire size={24} style={{ verticalAlign: "-3px", marginRight: 7, color: "#ff9b42" }} />야영지 — 모닥불 성소</h2>
            <p style={{ margin: "4px 0", color: "var(--muted)" }}>
              다음 전장: <b style={{ color: "var(--gold2)" }}>{st?.name}</b> — {st?.intro}
            </p>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span className="pill">크라운 <b>{camp.crowns}</b></span>
            <span className="pill">용병단 <b>{camp.roster.length}/{maxRoster}명</b></span>
            {camp.corruption > 0 && <span className="pill" style={{ borderColor: "#7c3844", color: "#ff9c94" }}>타락 <b>{camp.corruption}</b></span>}
            {pendingCount > 0 && <span className="pill" style={{ borderColor: "var(--gold2)", color: "var(--gold2)" }}>레벨업 <b>{pendingCount}명</b></span>}
          </div>
        </div>

        {camp.currentEvent && (
          <div className="ev-box">
            <h3 style={{ margin: "0 0 6px", color: "var(--gold2)" }}>모닥불 사건 — {camp.currentEvent.title}</h3>
            {!camp.eventResult ? (
              <>
                <p style={{ margin: "4px 0 8px" }}>{camp.currentEvent.text}</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {camp.currentEvent.choices.map((c, i) => (
                    <button key={i} className="btn" style={{ justifyContent: "flex-start" }} onClick={() => { Engine.resolveCampEvent(camp, i); playSfx("click"); bump(); }}>
                      {c.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p style={{ margin: 0 }}><b>{camp.eventResult.label}:</b> {camp.eventResult.text}</p>
            )}
          </div>
        )}

        {camp.currentWhisper && (
          <div className="ev-box wh">
            <h3 style={{ margin: "0 0 6px", color: "#ff948a" }}>심장의 속삭임 · {camp.currentWhisper.voice}</h3>
            {!camp.whisperResult ? (
              <>
                <p style={{ margin: "4px 0 6px", fontSize: 12, color: "var(--muted)" }}>{camp.currentWhisper.situation}</p>
                <p style={{ margin: "4px 0 8px", fontStyle: "italic" }}>"{camp.currentWhisper.whisper}"</p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="btn" style={{ borderColor: "#7c3844", color: "#ffb0a8" }} onClick={() => { Engine.resolveWhisper(camp, true); playSfx("aoe"); bump(); }}>
                    [{camp.currentWhisper.accept.label}] {camp.currentWhisper.accept.effect}
                  </button>
                  <button className="btn" onClick={() => { Engine.resolveWhisper(camp, false); playSfx("heal"); bump(); }}>
                    [{camp.currentWhisper.reject.label}] {camp.currentWhisper.reject.effect}
                  </button>
                </div>
              </>
            ) : (
              <p style={{ margin: 0 }}>{camp.whisperResult.label} ({camp.whisperResult.effect})</p>
            )}
          </div>
        )}

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
          <button className="btn primary" onClick={() => onOpenSheet(camp.roster[0]?.id, "perks")}>
            <UI_ICONS.spark size={15} /> 용병단 성좌 트리 · 장비 관리
          </button>
          <button className="btn" disabled={!needArmor || camp.crowns < cost.repair} onClick={() => { Engine.campAction(camp, { type: "repair" }); playSfx("click"); bump(); }}>
            <UI_ICONS.anvil size={14} /> 갑옷 전원 수리 ({cost.repair})
          </button>
          <button className="btn" disabled={!needHeal || camp.crowns < cost.heal} onClick={() => { Engine.campAction(camp, { type: "heal" }); playSfx("heal"); bump(); }}>
            <UI_ICONS.potion size={14} /> 전원 완전 치료 ({cost.heal})
          </button>
        </div>

        {camp.cardDrafts?.length > 0 && (
          <div className="lu-sec">
            <h3><UI_ICONS.crossedSwords size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />전투 보상 — 심화·광역 스킬 카드 1장 선택 (원하는 용병에게 추가)</h3>
            <div className="shop-grid">
              {camp.cardDrafts.map((ck) => {
                const cd = Engine.cardDef(ck);
                return (
                  <div className="mcard" key={ck} style={{ borderColor: cd.aoe ? "#c45c27" : undefined }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                      <CardArtIcon card={cd} size={20} />
                      <b>{cd.name} <small style={{ color: "var(--gold2)" }}>AP {cd.ap}{cd.aoe ? " · 광역" : ""}</small></b>
                    </div>
                    <span className="mstat">{cd.desc}</span>
                    <div className="mbtns">
                      {camp.roster.map((m) => (
                        <button key={m.id} className="btn" onClick={() => { Engine.draftCard(camp, m.id, ck); playSfx("card"); bump(); }}>
                          {m.name.split(" ").pop()}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {camp.recruits?.length > 0 && canRecruit && (
          <div className="lu-sec">
            <h3><UI_ICONS.flag size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />야영지 선술집 — 새 동료·병력 영입 ({camp.roster.length}/{maxRoster}명)</h3>
            <div className="shop-grid">
              {camp.recruits.map((rc, idx) => (
                <div className="mcard" key={rc.merc.id} style={{ borderColor: rc.isCompanion ? "#9a74ff" : undefined }}>
                  <b>{rc.isCompanion ? "★ " : "● "}{rc.merc.name}</b>
                  <span className="mstat">{rc.isCompanion ? "네임드 동료 (지휘 보유)" : "일반 군대"} · {rc.merc.role}</span>
                  <span className="mstat">{rc.merc.race} · {rc.merc.personality} · {rc.merc.ethos}</span>
                  <span className="mstat">체력 {rc.merc.maxHp} · 적중 {rc.merc.accuracy} · 회피 {rc.merc.evasion}</span>
                  <div className="mbtns">
                    <button className={`btn ${camp.crowns >= rc.cost ? "primary" : ""}`} disabled={camp.crowns < rc.cost} onClick={() => { Engine.recruitCandidate(camp, idx); playSfx("command"); bump(); }}>
                      영입 ({rc.cost} 크라운)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="lu-sec">
          <h3>대장간 상점</h3>
          <div className="shop-grid">
            {(!camp.shop || !camp.shop.length) && <span style={{ fontSize: 12, color: "var(--muted)" }}>이번 상점 재고가 비었습니다.</span>}
            {(camp.shop || []).map((ik, idx) => {
              const it = GAME_DATA.items[ik];
              return (
                <div className="mcard" key={`${ik}_${idx}`}>
                  <b>{it.name}</b>
                  <span className="mstat">{itemStatLine(it)}</span>
                  <div className="mbtns">
                    <button className={`btn ${camp.crowns >= it.price ? "primary" : ""}`} disabled={camp.crowns < it.price} onClick={() => { Engine.buyItem(camp, idx); playSfx("click"); bump(); }}>
                      구매 ({it.price} 크라운)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lu-sec">
          <h3>용병단 현황 ({camp.roster.length}명)</h3>
          <div className="merc-grid">
            {camp.roster.map((m) => {
              const curses = m.deckList.filter((k) => Engine.cardDef(k).kind === "curse").length;
              return (
                <div className="mcard" key={m.id}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <img
                      className="portrait-sm-camp"
                      src={`./portraits/${Engine.getPortraitKey(m)}.jpg`}
                      alt={m.role}
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 4 }}>
                        <b>{m.name}</b>
                        <span style={{ color: "var(--gold2)", fontSize: 11, fontWeight: 700 }}>Lv.{m.level} {m.role}</span>
                      </div>
                      <span className="mstat">체력 {m.hp}/{m.maxHp} · 갑옷 {m.armor.body}/{m.maxArmor.body} · 방어 {Engine.effectiveDefense(m)}</span>
                    </div>
                  </div>
                  <span className="mstat">성좌 {Math.max(0, (m.perkNodes?.length || 1) - 1)}/30 · 미투자 {m.perkPoints || 0}P</span>
                  <div className="mbtns">
                    <button className="btn" onClick={() => onOpenSheet(m.id, "perks")}>시트·성좌</button>
                    {m.pendingLevelUp && <button className="btn primary" onClick={() => onOpenLevelUp(m.id)}>레벨업!</button>}
                    {curses > 0 && (
                      <button className="btn" disabled={camp.crowns < cost.cleanse} onClick={() => { Engine.campAction(camp, { type: "cleanse", mercId: m.id }); bump(); }}>
                        저주 정화 ({cost.cleanse})
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end" }}>
          <button className="btn primary lg" onClick={onStartNextStage}>
            <UI_ICONS.crossedSwords size={17} /> {returnToMap ? "정비 완료 · 월드맵으로 복귀 →" : `다음 전투 출발 (${st?.name})`}
          </button>
        </div>
      </div>
    </div>
  );
}
