import React, { useState } from "react";
import { Play, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { GAME_DATA } from "../data/gameData.js";
import { BOOKMARKS, STARTING_HEROES } from "../sim/bookmarks.js";
import { UI_ICONS } from "./GameIcons.jsx";

const HERO_DIFF_STYLE = {
  easy:    { bg: "rgba(56, 168, 102, 0.2)", border: "#52c982", color: "#8ef2b2", icon: "🟢" },
  normal:  { bg: "rgba(218, 178, 86, 0.2)", border: "#d9b054", color: "#ffe08a", icon: "🟡" },
  hard:    { bg: "rgba(224, 122, 62, 0.22)", border: "#e07a3e", color: "#ffb284", icon: "🟠" },
  extreme: { bg: "rgba(214, 62, 78, 0.24)", border: "#e04c5c", color: "#ff99a4", icon: "🔴" },
};

export default function TitleScreen({ hasSave, saveMeta, onStartNew, onContinue, onOpenCodex }) {
  const [difficulty, setDifficulty] = useState("normal");
  const [bookmarkId, setBookmarkId] = useState("dawn_360");
  const [heroId, setHeroId] = useState(STARTING_HEROES.dawn_360[0].id);
  const [setupOpen, setSetupOpen] = useState(false);

  const diffs = Object.values(GAME_DATA.difficulties);
  const bookmarks = Object.values(BOOKMARKS);
  const activeBm = BOOKMARKS[bookmarkId] || bookmarks[0];
  const heroPool = STARTING_HEROES[bookmarkId] || STARTING_HEROES.dawn_360;
  const activeHero = heroPool.find((h) => h.id === heroId) || heroPool[0];
  const activeDiff = GAME_DATA.difficulties[difficulty] || diffs[0];
  const { crossedSwords: CrossedSwords, book: BookIcon, shield: ShieldIcon, crown: CrownIcon, scroll: ScrollIcon } = UI_ICONS;

  const handleChangeBookmark = (nextBmId) => {
    setBookmarkId(nextBmId);
    const nextPool = STARTING_HEROES[nextBmId] || STARTING_HEROES.dawn_360;
    setHeroId(nextPool[0].id);
  };

  return (
    <div className="aaa-title">
      {/* Full-bleed animated key art backdrop */}
      <div
        className="aaa-title-bg"
        style={{ backgroundImage: 'url("./ui/title-bg.jpg")' }}
      />
      <div className="aaa-title-vignette" />

      {/* Left-Docked AAA Royal Menu Column (CK3 / BG3 Layout) */}
      <div className="aaa-title-left">
        <div className="aaa-title-brand">
          <div className="aaa-title-emblem">
            <CrownIcon size={20} />
          </div>
          <div className="aaa-title-eyebrow">THE HEARTCLEAVER</div>
          <h1 className="aaa-title-logo">심장을 벤 자</h1>
          <div className="aaa-title-rule">
            <span />
            <i>✦</i>
            <span />
          </div>
          <p className="aaa-title-sub">
            무토지 용병단장에서 영주로, 그리고 대마왕 십자군의 기수로.
          </p>
        </div>

        <nav className="aaa-title-menu" aria-label="메인 메뉴">
          {hasSave && (
            <button className="aaa-menu-btn primary" onClick={onContinue}>
              <span className="aaa-menu-ic"><Play size={16} /></span>
              <span className="aaa-menu-copy">
                <b>이어하기</b>
                <small>{saveMeta}</small>
              </span>
              <ChevronRight size={16} className="aaa-menu-arrow" />
            </button>
          )}

          <button
            className={`aaa-menu-btn ${!hasSave ? "primary" : ""}`}
            onClick={() => setSetupOpen(true)}
          >
            <span className="aaa-menu-ic"><CrossedSwords size={18} /></span>
            <span className="aaa-menu-copy">
              <b>새 원정 시작 (영웅 · 시대 선택)</b>
              <small>{activeHero.name} · {activeBm.name.split(" · ")[0]}</small>
            </span>
            <ChevronRight size={16} className="aaa-menu-arrow" />
          </button>

          <button className="aaa-menu-btn" onClick={() => onStartNew(difficulty, bookmarkId, activeHero.id)}>
            <span className="aaa-menu-ic"><ScrollIcon size={17} /></span>
            <span className="aaa-menu-copy">
              <b>빠른 출정</b>
              <small>{activeHero.name}({activeHero.isLanded ? "영주" : "용병단장"})로 즉시 입장</small>
            </span>
            <ChevronRight size={16} className="aaa-menu-arrow" />
          </button>

          <button className="aaa-menu-btn" onClick={onOpenCodex}>
            <span className="aaa-menu-ic"><BookIcon size={17} /></span>
            <span className="aaa-menu-copy">
              <b>대륙 도감</b>
              <small>세계관 · 세력 · 유물 · 사건 23,355건</small>
            </span>
            <ChevronRight size={16} className="aaa-menu-arrow" />
          </button>

          <a className="aaa-menu-btn" href="./wiki.html" style={{ textDecoration: "none" }}>
            <span className="aaa-menu-ic"><ScrollIcon size={17} /></span>
            <span className="aaa-menu-copy">
              <b>1만 년 세계관 위키</b>
              <small>정사 50,000건 · 인물 500 · 유물 500 · 던전 200</small>
            </span>
            <ChevronRight size={16} className="aaa-menu-arrow" />
          </a>

          <a className="aaa-menu-btn" href="./daughter.html" style={{ textDecoration: "none" }}>
            <span className="aaa-menu-ic"><CrownIcon size={17} /></span>
            <span className="aaa-menu-copy">
              <b>아르카디아의 딸: 첫 번째 해</b>
              <small>새로 만든 열두 달 · 선택을 기억하는 아이 · 결말 10가지</small>
            </span>
            <ChevronRight size={16} className="aaa-menu-arrow" />
          </a>

          <a className="aaa-menu-btn" href="./princess.html" style={{ textDecoration: "none" }}>
            <span className="aaa-menu-ic"><CrownIcon size={17} /></span>
            <span className="aaa-menu-copy">
              <b>신작 인디 · 아르카디아의 딸</b>
              <small>프린세스 메이커 스타일 8년 육성 · 20종 멀티 엔딩</small>
            </span>
            <ChevronRight size={16} className="aaa-menu-arrow" />
          </a>

          <a className="aaa-menu-btn" href="./reigns.html" style={{ textDecoration: "none" }}>
            <span className="aaa-menu-ic"><CrownIcon size={17} /></span>
            <span className="aaa-menu-copy">
              <b>신작 인디 · 회색 다리의 심판관</b>
              <small>Reigns 스타일 좌/우 카드 통치 미니게임</small>
            </span>
            <ChevronRight size={16} className="aaa-menu-arrow" />
          </a>

          <a className="aaa-menu-btn" href="./basketball.html" style={{ textDecoration: "none" }}>
            <span className="aaa-menu-ic">🏀</span>
            <span className="aaa-menu-copy">
              <b>평행세계 스핀오프 · ABL 프로농구 리그</b>
              <small>6종족 구단주 매니저 & 라이브 2D 코트 시뮬레이션</small>
            </span>
            <ChevronRight size={16} className="aaa-menu-arrow" />
          </a>

          <a className="aaa-menu-btn" href="./survivors.html" style={{ textDecoration: "none" }}>
            <span className="aaa-menu-ic">🌀</span>
            <span className="aaa-menu-copy">
              <b>신작 액션 · 심연 탈출 (뱀서 × 타르코프)</b>
              <small>배낭 파밍 · 보안 파우치 · 8초 탈출 포탈 수성전</small>
            </span>
            <ChevronRight size={16} className="aaa-menu-arrow" />
          </a>
        </nav>

        <footer className="aaa-title-footer">
          <span>20 세력 · 60 공국 · 300 영지 · 1,100+ NPC</span>
          <span>
            Icons: <a href="https://game-icons.net/" target="_blank" rel="noreferrer">Game-icons.net</a> (CC BY 3.0)
          </span>
        </footer>
      </div>

      {/* Bottom-Right Selected Hero & Era Preview Card */}
      <div className="aaa-era-preview" onClick={() => setSetupOpen(true)} title="시작 영웅 · 시대 · 난이도 변경">
        <div className="aaa-era-head">
          <span className="aaa-era-badge">{activeHero.isLanded ? "👑 영주 스타트" : "⚔ 무토지 용병단장"}</span>
          <span
            className="aaa-era-diff"
            style={{
              color: (HERO_DIFF_STYLE[activeHero.startDiff] || HERO_DIFF_STYLE.normal).color,
            }}
          >
            {(HERO_DIFF_STYLE[activeHero.startDiff] || HERO_DIFF_STYLE.normal).icon} 난이도: {activeHero.startDiffLabel || "보통"} · 초기 {activeHero.startRosterSize || 4}인
          </span>
        </div>
        <div style={{ display: "flex", gap: 11, alignItems: "center", marginBottom: 6 }}>
          <img
            src={activeHero.portrait}
            alt={activeHero.name}
            style={{ width: 46, height: 46, borderRadius: "50%", objectFit: "cover", border: "2px solid var(--gold)" }}
          />
          <div>
            <h3 style={{ margin: 0 }}>{activeHero.name}</h3>
            <div style={{ fontSize: 11, color: "var(--gold2)" }}>{activeHero.epithet}</div>
          </div>
        </div>
        <p>{activeHero.desc}</p>
        <div className="aaa-era-edit">
          <SlidersHorizontal size={12} /> 영웅 · 시대 · 난이도 변경
        </div>
      </div>

      {/* CK3-Style Campaign Setup Modal (Era Bookmarks + Starting Hero Roster + Difficulty) */}
      {setupOpen && (
        <div className="ck3-finder-backdrop" onClick={() => setSetupOpen(false)}>
          <div className="aaa-setup-modal aaa-setup-wide" onClick={(e) => e.stopPropagation()}>
            <div className="ck3-finder-head">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <CrownIcon size={18} color="var(--gold2)" />
                <h3>새 원정 설정 — 시대 북마크 · 시작 영웅 선택</h3>
              </div>
              <button className="ck3-icon-btn" onClick={() => setSetupOpen(false)} title="닫기">
                <X size={15} />
              </button>
            </div>

            {/* 1. Era Bookmark Selection */}
            <div className="aaa-setup-sec">
              <div className="aaa-setup-label">
                <ScrollIcon size={14} /> 1. 시대 북마크 선택
              </div>
              <div className="aaa-bm-grid">
                {bookmarks.map((bm) => (
                  <button
                    key={bm.id}
                    className={`aaa-bm-card ${bookmarkId === bm.id ? "sel" : ""}`}
                    onClick={() => handleChangeBookmark(bm.id)}
                  >
                    <div className="aaa-bm-top">
                      <span className="aaa-bm-tag">{bm.isDlc ? "✦ DLC" : "♛ 본편"}</span>
                      <span className="aaa-bm-year">여명력 {bm.startYear}년</span>
                    </div>
                    <b>{bm.name}</b>
                    <p>{bm.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Starting Hero Selection (Landless Mercenary Captains vs Landed Lords!) */}
            <div className="aaa-setup-sec">
              <div className="aaa-setup-label">
                <CrossedSwords size={14} /> 2. 시작 영웅 선택 (무토지 용병단장 3인 · 봉토 영주 3인)
              </div>
              <div className="aaa-hero-grid">
                {heroPool.map((h) => {
                  const startFac = activeBm.factions.find((f) => f.id === h.startFactionId);
                  const ds = HERO_DIFF_STYLE[h.startDiff] || HERO_DIFF_STYLE.normal;
                  return (
                    <button
                      key={h.id}
                      className={`aaa-hero-card ${activeHero.id === h.id ? "sel" : ""}`}
                      onClick={() => setHeroId(h.id)}
                    >
                      <div className="aaa-hero-top">
                        <img src={h.portrait} alt={h.name} className="aaa-hero-img" />
                        <div className="aaa-hero-meta">
                          <div style={{ display: "flex", gap: 4, alignItems: "center", flexWrap: "wrap", marginBottom: 2 }}>
                            <span className={`aaa-hero-type ${h.isLanded ? "landed" : "merc"}`} style={{ marginBottom: 0 }}>
                              {h.isLanded ? "👑 영주" : "⚔ 용병단장"}
                            </span>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                padding: "1px 6px",
                                borderRadius: 99,
                                background: ds.bg,
                                border: `1px solid ${ds.border}`,
                                color: ds.color,
                              }}
                            >
                              {ds.icon} {h.startDiffLabel || "보통"}
                            </span>
                          </div>
                          <b>{h.name}</b>
                          <small>{h.epithet}</small>
                        </div>
                      </div>
                      <div className="aaa-hero-fac" style={{ color: startFac?.color || "var(--gold2)" }}>
                        시작 세력: {startFac?.name || "대륙 변경"} · 👥 초기 {h.startRosterSize || 4}인
                      </div>
                      <div style={{ fontSize: 10.5, color: ds.color, fontWeight: 600 }}>
                        {h.startDiffReason}
                      </div>
                      <p className="aaa-hero-desc">{h.desc}</p>
                      <div className="aaa-hero-stats">
                        <span>🪙 {h.bonus.crowns}G</span>
                        <span>🌾 {h.bonus.provisions}</span>
                        <span>👁 {h.bonus.intel}</span>
                        <span>⭐ {h.bonus.renown}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Difficulty Selection */}
            <div className="aaa-setup-sec">
              <div className="aaa-setup-label">
                <ShieldIcon size={14} /> 3. 전투 난이도
              </div>
              <div className="aaa-diff-row">
                {diffs.map((d) => (
                  <button
                    key={d.key}
                    className={`aaa-diff-pill ${difficulty === d.key ? "sel" : ""}`}
                    onClick={() => setDifficulty(d.key)}
                  >
                    <b>{d.name}</b>
                    <span>{d.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="aaa-setup-actions">
              <button className="btn" onClick={() => setSetupOpen(false)}>취소</button>
              <button className="btn primary lg" onClick={() => onStartNew(difficulty, bookmarkId, activeHero.id)}>
                <CrossedSwords size={17} /> {activeHero.name}(으)로 대륙 출정
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
