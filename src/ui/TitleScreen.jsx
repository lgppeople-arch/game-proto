import React, { useState } from "react";
import { Play } from "lucide-react";
import { GAME_DATA } from "../data/gameData.js";
import { BOOKMARKS } from "../sim/bookmarks.js";
import { UI_ICONS } from "./GameIcons.jsx";

export default function TitleScreen({ hasSave, saveMeta, onStartNew, onContinue, onOpenCodex }) {
  const [difficulty, setDifficulty] = useState("normal");
  const [bookmarkId, setBookmarkId] = useState("dawn_360");
  const diffs = Object.values(GAME_DATA.difficulties);
  const bookmarks = Object.values(BOOKMARKS);
  const { crossedSwords: CrossedSwords, book: BookIcon, shield: ShieldIcon, crown: CrownIcon, scroll: ScrollIcon } = UI_ICONS;

  return (
    <div
      className="title-screen"
      style={{
        backgroundImage:
          'radial-gradient(60% 55% at 50% 40%, rgba(16, 10, 18, 0.45), rgba(6, 4, 9, 0.92)), url("./ui/title-bg.jpg")',
      }}
    >
      <div className="title-crest gothic-frame">
        <div className="eyebrow"><CrownIcon size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />CK3 × TOTAL WAR × SQUAD RPG · 5× SCALE GPU CONTINENT</div>
        <h1>심장을 벤 자</h1>
        <p className="tagline">
          20개 세력 · 60개 공국 · 300개 백작령 · 900개 남작령 · 1,100+ 생존 NPC · 80개 AI 군단이 살아 움직이는 12,000×8,000 GPU 대륙.
          무토지 용병단장으로 시작해 영주로 승격하고, 대마왕 십자군을 이끌어라.
        </p>

        <div style={{ textAlign: "left", fontSize: 12, color: "var(--gold2)", fontWeight: 700, marginBottom: 6 }}>
          <ScrollIcon size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
          시대 북마크 선택 (본편 / DLC 확장 시나리오)
        </div>
        <div className="bookmark-grid">
          {bookmarks.map((bm) => (
            <button
              key={bm.id}
              className={`diff-card ${bookmarkId === bm.id ? "sel" : ""}`}
              onClick={() => setBookmarkId(bm.id)}
            >
              <b>{bm.isDlc ? "✦ " : "♛ "}{bm.name}</b>
              <span>{bm.desc}</span>
            </button>
          ))}
        </div>

        <div style={{ textAlign: "left", fontSize: 12, color: "var(--gold2)", fontWeight: 700, margin: "10px 0 6px" }}>
          <ShieldIcon size={15} style={{ verticalAlign: "-2px", marginRight: 5 }} />
          전투 난이도 선택
        </div>
        <div className="diff-grid">
          {diffs.map((d) => (
            <button
              key={d.key}
              className={`diff-card ${difficulty === d.key ? "sel" : ""}`}
              onClick={() => setDifficulty(d.key)}
            >
              <b>{d.name}</b>
              <span>{d.desc}</span>
            </button>
          ))}
        </div>

        <div className="title-actions">
          <button className="btn primary lg" onClick={() => onStartNew(difficulty, bookmarkId)}>
            <CrossedSwords size={18} /> 대륙 원정 출정 ({BOOKMARKS[bookmarkId].name.split(" · ")[0]})
          </button>
          {hasSave && (
            <button className="btn lg" onClick={onContinue}>
              <Play size={16} /> 이어하기 ({saveMeta})
            </button>
          )}
          <button className="btn lg" onClick={onOpenCodex}>
            <BookIcon size={17} /> 에셋 도감 (23,355건)
          </button>
        </div>

        <div className="credits-note">
          RPG Icons by <a href="https://game-icons.net/" target="_blank" rel="noreferrer">Game-icons.net</a> (CC BY 3.0)
        </div>
      </div>
    </div>
  );
}
