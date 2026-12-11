import React from "react";
import { X, MapPin, Shield, Swords, Crown, Users, Coins, Scroll } from "lucide-react";

const ROLE_PORTRAIT = {
  knight: "./portraits/knight.jpg",
  spear: "./portraits/spear.jpg",
  axe: "./portraits/axe.jpg",
  bow: "./portraits/bow.jpg",
  cleric: "./portraits/cleric.jpg",
  mage: "./portraits/mage.jpg",
};

const GROUP_PORTRAIT = {
  demon: "./portraits/demon.jpg",
  church: "./portraits/cleric.jpg",
  elf: "./portraits/bow.jpg",
  dwarf: "./portraits/axe.jpg",
  free: "./portraits/mage.jpg",
  human: "./portraits/knight.jpg",
};

const RANK_LABEL = {
  king: "국왕 / 수장",
  duke: "공작 / 군단장",
  count: "백작 / 영주",
  captain: "무토지 용병단장",
  courtier: "궁정 인물",
};

const GROUP_LABEL = {
  human: "인간 왕국권",
  church: "여명 교단권",
  dwarf: "드워프 연맹권",
  elf: "엘프 성림권",
  free: "자유도시권",
  demon: "마족 군단권",
};

function getCharPortrait(ch, world) {
  if (!ch) return "./portraits/knight.jpg";
  if (ch.role && ROLE_PORTRAIT[ch.role]) return ROLE_PORTRAIT[ch.role];
  const f = ch.factionId ? world.factions[ch.factionId] : null;
  if (f && GROUP_PORTRAIT[f.group]) return GROUP_PORTRAIT[f.group];
  return "./portraits/knight.jpg";
}

export function CharacterDetailModal({
  world,
  charId,
  onClose,
  onOpenChar,
  onOpenRealm,
  onJumpCounty,
  onStartScheme,
}) {
  const ch = world?.characters?.[charId];
  if (!ch) return null;

  const dyn = ch.dynastyId ? world.dynasties[ch.dynastyId] : null;
  const fac = ch.factionId ? world.factions[ch.factionId] : null;
  const ruler = fac?.rulerId ? world.characters[fac.rulerId] : null;
  const heldCounties = (ch.heldCountyIds || []).map((id) => world.counties[id]).filter(Boolean);
  const kinsmen = dyn
    ? Object.values(world.characters).filter((c) => c.alive && c.dynastyId === dyn.id && c.id !== ch.id).slice(0, 8)
    : [];
  const activeSchemesOnTarget = (world.schemes || []).filter((s) => s.active && s.targetId === ch.id);
  const locCountyId = heldCounties[0]?.id || fac?.capitalCountyId || Object.keys(world.counties)[0];

  const statRows = [
    { key: "diplomacy", label: "외교", val: ch.stats?.diplomacy ?? 8, color: "#6ec4ff" },
    { key: "martial", label: "무력", val: ch.stats?.martial ?? 8, color: "#f26b6b" },
    { key: "stewardship", label: "관리", val: ch.stats?.stewardship ?? 8, color: "#f0c969" },
    { key: "intrigue", label: "계략", val: ch.stats?.intrigue ?? 8, color: "#c985ff" },
    { key: "learning", label: "학식", val: ch.stats?.learning ?? 8, color: "#7be3a8" },
    { key: "prowess", label: "전투", val: ch.stats?.prowess ?? 8, color: "#ff9b5e" },
  ];

  return (
    <div className="ck3-finder-backdrop" onClick={onClose}>
      <div className="ck3-sheet-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ck3-sheet-header">
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <img
              src={getCharPortrait(ch, world)}
              alt={ch.name}
              className="ck3-sheet-portrait"
              style={{ borderColor: fac?.color || "var(--gold)" }}
            />
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                <span className="ck3-sheet-rank" style={{ borderColor: fac?.color || "var(--gold)", color: fac?.color || "var(--gold2)" }}>
                  {RANK_LABEL[ch.rank] || ch.rank}
                </span>
                <span style={{ fontSize: 11.5, color: ch.alive ? "#82e6a4" : "#ff8282", fontWeight: 700 }}>
                  {ch.alive ? `생존 · ${ch.age}세` : `사망 (${ch.age}세)`}
                </span>
                {ch.isHeroCaptain && <span className="ck3-sheet-rank">⚔ 라이벌 영웅</span>}
              </div>
              <h2 style={{ margin: "4px 0 2px", fontSize: 21 }}>{ch.name}</h2>
              <div style={{ fontSize: 12, color: "var(--muted)", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <span>가문: <b style={{ color: "var(--gold2)" }}>{dyn?.name || "독립 가문"}</b> (위세 {dyn?.renown || 0})</span>
                {fac && (
                  <button className="ck3-inline-link" style={{ color: fac.color }} onClick={() => onOpenRealm(fac.id)}>
                    🏛 {fac.name} →
                  </button>
                )}
              </div>
            </div>
          </div>
          <button className="ck3-icon-btn" onClick={onClose} title="닫기"><X size={16} /></button>
        </div>

        {/* 6 Core CK3 Stats */}
        <div className="ck3-stat-bars">
          {statRows.map((st) => (
            <div key={st.key} className="ck3-stat-box">
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                <span style={{ color: "var(--muted)" }}>{st.label}</span>
                <b style={{ color: st.color }}>{st.val}</b>
              </div>
              <div className="wm-hpbar" style={{ height: 5 }}>
                <i style={{ width: `${Math.min(100, (st.val / 28) * 100)}%`, background: st.color }} />
              </div>
            </div>
          ))}
        </div>

        {/* Status Summary & Traits */}
        <div className="ck3-sheet-grid">
          <div className="ck3-sheet-panel">
            <h4>인물 상태 · 성격</h4>
            <div className="stats" style={{ marginBottom: 8 }}>
              <div className="stat"><span>보유 금화</span><b>🪙 {ch.gold ?? 0}G</b></div>
              <div className="stat"><span>개인 명성</span><b>⭐ {ch.renown ?? 0}</b></div>
              <div className="stat"><span>플레이어 호감</span><b style={{ color: (ch.opinionOfPlayer ?? 0) >= 0 ? "#82e6a4" : "#ff8a8a" }}>{(ch.opinionOfPlayer ?? 0) >= 0 ? `+${ch.opinionOfPlayer ?? 0}` : ch.opinionOfPlayer}</b></div>
              <div className="stat"><span>직할 영지</span><b>🏰 {heldCounties.length}곳</b></div>
            </div>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 8 }}>
              {(ch.traits || []).map((t) => (
                <span key={t} className="pill" style={{ fontSize: 11 }}>{t}</span>
              ))}
            </div>
            {ch.secretKnownByPlayer && ch.secret ? (
              <div className="ck3-secret-box">🗝 <b>포착된 비밀 (약점):</b> "{ch.secret}"</div>
            ) : (
              <div style={{ fontSize: 11.5, color: "var(--muted)" }}>포착된 비밀 없음 (첩보 모략으로 탐색 가능)</div>
            )}
            {activeSchemesOnTarget.length > 0 && (
              <div style={{ marginTop: 8, fontSize: 11.5, color: "#d5a6ff" }}>
                진행 중인 모략: {activeSchemesOnTarget.map((s) => `${s.type}(${Math.min(100, s.progress)}%)`).join(", ")}
              </div>
            )}
          </div>

          <div className="ck3-sheet-panel">
            <h4>주군 · 보유 영지 · 가문원</h4>
            {ruler && ruler.id !== ch.id && (
              <div style={{ marginBottom: 8, fontSize: 12 }}>
                <span style={{ color: "var(--muted)" }}>주군: </span>
                <button className="ck3-inline-link" onClick={() => onOpenChar(ruler.id)}>
                  👑 {ruler.name} ({fac?.rulerTitle || "수장"})
                </button>
              </div>
            )}
            <div style={{ fontSize: 11, color: "var(--gold2)", fontWeight: 700, marginBottom: 4 }}>보유 영지 ({heldCounties.length})</div>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 8 }}>
              {heldCounties.length === 0 ? (
                <span style={{ fontSize: 11.5, color: "var(--muted)" }}>무토지 (방랑 중)</span>
              ) : (
                heldCounties.map((c) => (
                  <button key={c.id} className="ck3-chip-btn" onClick={() => { onJumpCounty(c.id); onClose(); }}>
                    🏰 {c.name}
                  </button>
                ))
              )}
            </div>
            {kinsmen.length > 0 && (
              <>
                <div style={{ fontSize: 11, color: "var(--gold2)", fontWeight: 700, marginBottom: 4 }}>가문 친족 ({kinsmen.length})</div>
                <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                  {kinsmen.map((k) => (
                    <button key={k.id} className="ck3-chip-btn" onClick={() => onOpenChar(k.id)}>
                      {k.name} ({k.age})
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Direct Actions */}
        <div className="ck3-sheet-actions">
          <button className="btn" onClick={() => { onJumpCounty(locCountyId); onClose(); }}>
            <MapPin size={14} /> 위치로 이동
          </button>
          {ch.alive && (
            <>
              <button className="btn" onClick={() => onStartScheme("find_secret", ch)}>👁 비밀 캐기 (첩보 15)</button>
              <button className="btn" onClick={() => onStartScheme("sway", ch)}>🤝 환심 사기</button>
              <button className="btn" style={{ borderColor: "#9c3844", color: "#ffa8b0" }} onClick={() => onStartScheme("assassinate", ch)}>🗡 암살 모략</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function RealmDetailModal({
  world,
  factionId,
  onClose,
  onOpenChar,
  onOpenRealm,
  onJumpCounty,
}) {
  const fac = world?.factions?.[factionId];
  if (!fac) return null;

  const ruler = fac.rulerId ? world.characters[fac.rulerId] : null;
  const counties = (fac.countyIds || []).map((id) => world.counties[id]).filter(Boolean);
  const duchies = (fac.duchyIds || []).map((id) => world.duchies[id]).filter(Boolean);
  const armies = (world.armies || []).filter((a) => a.factionId === fac.id);
  const totalLevies = counties.reduce((s, c) => s + (c.levies || 0), 0);
  const totalMaxLevies = counties.reduce((s, c) => s + (c.maxLevies || 0), 0);
  const totalTax = counties.reduce((s, c) => s + (c.monthlyTax || 0), 0);
  const totalArmyStr = armies.reduce((s, a) => s + (a.strength || 0), 0);

  const atWarRealms = (fac.atWarWith || []).map((id) => world.factions[id]).filter(Boolean);
  const relEntries = Object.entries(fac.relations || {})
    .map(([fid, val]) => ({ fac: world.factions[fid], val }))
    .filter((e) => e.fac);
  const allies = relEntries.filter((e) => e.val >= 35).sort((a, b) => b.val - a.val).slice(0, 6);
  const rivals = relEntries.filter((e) => e.val <= -35).sort((a, b) => a.val - b.val).slice(0, 6);

  const dukes = duchies
    .map((d) => ({ duchy: d, char: d.dukeId ? world.characters[d.dukeId] : null }))
    .filter((x) => x.char);

  const inCrusade = world.crusade?.pledgedFactionIds?.includes(fac.id);

  return (
    <div className="ck3-finder-backdrop" onClick={onClose}>
      <div className="ck3-sheet-modal ck3-realm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ck3-sheet-header">
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <div className="ck3-realm-crest" style={{ borderColor: fac.color, color: fac.color }}>
              <Crown size={26} />
            </div>
            <div>
              <div style={{ display: "flex", gap: 7, alignItems: "center", flexWrap: "wrap" }}>
                <span className="ck3-sheet-rank" style={{ borderColor: fac.color, color: fac.color }}>
                  {GROUP_LABEL[fac.group] || fac.group}
                </span>
                <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                  문화: <b>{fac.culture}</b> · 신앙: <b>{fac.faith}</b>
                </span>
                {inCrusade && <span className="ck3-sheet-rank" style={{ borderColor: "#6ec4ff", color: "#9fd6ff" }}>✝ 십자군 참전</span>}
              </div>
              <h2 style={{ margin: "4px 0 2px", fontSize: 22, color: fac.color }}>{fac.name}</h2>
              {ruler && (
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  통치자:{" "}
                  <button className="ck3-inline-link" onClick={() => onOpenChar(ruler.id)}>
                    👑 {fac.rulerTitle} {ruler.name} ({ruler.age}세) → 인물 상세
                  </button>
                </div>
              )}
            </div>
          </div>
          <button className="ck3-icon-btn" onClick={onClose} title="닫기"><X size={16} /></button>
        </div>

        {/* 6-Metric Realm Macro Dashboard */}
        <div className="ck3-macro-grid">
          <div className="ck3-macro-card"><span>보유 백작령</span><b>🏰 {counties.length}개</b></div>
          <div className="ck3-macro-card"><span>소속 공국</span><b>👑 {duchies.length}개</b></div>
          <div className="ck3-macro-card"><span>총 징집병</span><b>🛡 {totalLevies.toLocaleString()} / {totalMaxLevies.toLocaleString()}</b></div>
          <div className="ck3-macro-card"><span>월 총 세수</span><b>🪙 +{totalTax}G/월</b></div>
          <div className="ck3-macro-card"><span>국가 국고</span><b>💰 {Math.round(fac.treasury || 0)}G</b></div>
          <div className="ck3-macro-card"><span>배치 군단</span><b>⚔ {armies.length}군단 ({totalArmyStr})</b></div>
        </div>

        <div className="ck3-sheet-grid">
          {/* Diplomacy & Wars */}
          <div className="ck3-sheet-panel">
            <h4><Swords size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />전쟁 · 외교 현황</h4>
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 11, color: "#ff8a8a", fontWeight: 700, marginBottom: 4 }}>교전 중인 적국 ({atWarRealms.length})</div>
              {atWarRealms.length === 0 ? (
                <span style={{ fontSize: 11.5, color: "var(--muted)" }}>현재 평화 상태</span>
              ) : (
                <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                  {atWarRealms.map((ef) => (
                    <button key={ef.id} className="ck3-chip-btn war" onClick={() => onOpenRealm(ef.id)}>
                      🔥 {ef.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 11, color: "#82e6a4", fontWeight: 700, marginBottom: 4 }}>우호 · 동맹 세력 ({allies.length})</div>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {allies.length === 0 ? (
                  <span style={{ fontSize: 11.5, color: "var(--muted)" }}>없음</span>
                ) : (
                  allies.map(({ fac: af, val }) => (
                    <button key={af.id} className="ck3-chip-btn" style={{ borderColor: af.color }} onClick={() => onOpenRealm(af.id)}>
                      {af.name} (+{val})
                    </button>
                  ))
                )}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "#ffb28a", fontWeight: 700, marginBottom: 4 }}>적대 세력 ({rivals.length})</div>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {rivals.length === 0 ? (
                  <span style={{ fontSize: 11.5, color: "var(--muted)" }}>없음</span>
                ) : (
                  rivals.map(({ fac: rf, val }) => (
                    <button key={rf.id} className="ck3-chip-btn" onClick={() => onOpenRealm(rf.id)}>
                      {rf.name} ({val})
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Vassals / Dukes & Counties */}
          <div className="ck3-sheet-panel">
            <h4><Users size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />주요 공작 봉신 ({dukes.length})</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 10 }}>
              {dukes.map(({ duchy, char }) => (
                <button key={duchy.id} className="ck3-vassal-row" onClick={() => onOpenChar(char.id)}>
                  <span><b>{char.name}</b> <small>({duchy.name})</small></span>
                  <span style={{ fontSize: 11, color: "var(--gold2)" }}>무력 {char.stats?.martial} · 영지 {duchy.countyIds.length}</span>
                </button>
              ))}
            </div>
            <div style={{ fontSize: 11, color: "var(--gold2)", fontWeight: 700, marginBottom: 4 }}>영지 목록 ({counties.length}) — 클릭 시 이동</div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", maxHeight: 110, overflowY: "auto" }}>
              {counties.map((c) => (
                <button key={c.id} className="ck3-chip-btn" onClick={() => { onJumpCounty(c.id); onClose(); }}>
                  {c.id === fac.capitalCountyId ? "★ " : ""}{c.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="ck3-sheet-actions">
          <button
            className="btn primary"
            onClick={() => {
              if (fac.capitalCountyId) onJumpCounty(fac.capitalCountyId);
              onClose();
            }}
          >
            <MapPin size={14} /> 수도로 카메라 이동
          </button>
          <button className="btn" onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  );
}
