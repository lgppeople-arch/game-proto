import React, { useState } from "react";
import { Play, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { GAME_DATA } from "../data/gameData.js";
import { BOOKMARKS } from "../sim/bookmarks.js";
import { UI_ICONS } from "./GameIcons.jsx";

export default function TitleScreen({ hasSave, saveMeta, onStartNew, onContinue, onOpenCodex }) {
  const [difficulty, setDifficulty] = useState("normal");
  const [bookmarkId, setBookmarkId] = useState("dawn_360");
  const [setupOpen, setSetupOpen] = useState(false);

  const diffs = Object.values(GAME_DATA.difficulties);
  const bookmarks = Object.values(BOOKMARKS);
  const activeBm = BOOKMARKS[bookmarkId] || bookmarks[0];
  const activeDiff = GAME_DATA.difficulties[difficulty] || diffs[0];
  const { crossedSwords: CrossedSwords, book: BookIcon, shield: ShieldIcon, crown: CrownIcon, scroll: ScrollIcon } = UI_ICONS;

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
              <b>새 원정 시작</b>
              <small>{activeBm.name.split(" · ")[0]} · {activeDiff?.name}</small>
            </span>
            <ChevronRight size={16} className="aaa-menu-arrow" />
          </button>

          <button className="aaa-menu-btn" onClick={() => onStartNew(difficulty, bookmarkId)}>
            <span className="aaa-menu-ic"><ScrollIcon size={17} /></span>
            <span className="aaa-menu-copy">
              <b>빠른 출정</b>
              <small>현재 설정으로 즉시 대륙 입장</small>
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
        </nav>

        <footer className="aaa-title-footer">
          <span>20 세력 · 60 공국 · 300 영지 · 1,100+ NPC</span>
          <span>
            Icons: <a href="https://game-icons.net/" target="_blank" rel="noreferrer">Game-icons.net</a> (CC BY 3.0)
          </span>
        </footer>
      </div>

      {/* Bottom-Right Subtle Selected Era Lore Preview (CK3 Corner Widget) */}
      <div className="aaa-era-preview" onClick={() => setSetupOpen(true)} title="시대 북마크 및 난이도 변경">
        <div className="aaa-era-head">
          <span className="aaa-era-badge">{activeBm.isDlc ? "DLC 확장 시나리오" : "본편 시나리오"}</span>
          <span className="aaa-era-diff">{activeDiff?.name}</span>
        </div>
        <h3>{activeBm.name}</h3>
        <p>{activeBm.desc}</p>
        <div className="aaa-era-edit">
          <SlidersHorizontal size={12} /> 시대 · 난이도 변경
        </div>
      </div>

      {/* CK3-Style Campaign Setup Modal (Era Bookmarks + Difficulty) */}
      {setupOpen && (
        <div className="ck3-finder-backdrop" onClick={() => setSetupOpen(false)}>
          <div className="aaa-setup-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ck3-finder-head">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <CrownIcon size={18} color="var(--gold2)" />
                <h3>새 원정 설정 — 시대 북마크 &amp; 난이도</h3>
              </div>
              <button className="ck3-icon-btn" onClick={() => setSetupOpen(false)} title="닫기">
                <X size={15} />
              </button>
            </div>

            <div className="aaa-setup-sec">
              <div className="aaa-setup-label">
                <ScrollIcon size={14} /> 시대 북마크 선택
              </div>
              <div className="aaa-bm-grid">
                {bookmarks.map((bm) => (
                  <button
                    key={bm.id}
                    className={`aaa-bm-card ${bookmarkId === bm.id ? "sel" : ""}`}
                    onClick={() => setBookmarkId(bm.id)}
                  >
                    <div className="aaa-bm-top">
                      <span className="aaa-bm-tag">{bm.isDlc ? "✦ DLC" : "♛ 본편"}</span>
                      <span className="aaa-bm-year">{bm.startYear >= 0 ? `여명력 ${bm.startYear}년` : `여명력 ${bm.startYear}년`}</span>
                    </div>
                    <b>{bm.name}</b>
                    <p>{bm.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="aaa-setup-sec">
              <div className="aaa-setup-label">
                <ShieldIcon size={14} /> 전투 난이도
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
              <button className="btn primary lg" onClick={() => onStartNew(difficulty, bookmarkId)}>
                <CrossedSwords size={17} /> 대륙으로 출정 ({activeBm.name.split(" · ")[0]})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
