import React, { useState } from "react";
import { Play } from "lucide-react";
import { GAME_DATA } from "../data/gameData.js";
import { UI_ICONS } from "./GameIcons.jsx";

export default function TitleScreen({ hasSave, saveMeta, onStartNew, onContinue, onOpenCodex }) {
  const [difficulty, setDifficulty] = useState("normal");
  const diffs = Object.values(GAME_DATA.difficulties);
  const { crossedSwords: CrossedSwords, book: BookIcon, shield: ShieldIcon, crown: CrownIcon } = UI_ICONS;

  return (
    <div
      className="title-screen"
      style={{
        backgroundImage:
          'radial-gradient(60% 55% at 50% 40%, rgba(16, 10, 18, 0.45), rgba(6, 4, 9, 0.92)), url("./ui/title-bg.jpg")',
      }}
    >
      <div className="title-crest gothic-frame">
        <div className="eyebrow"><CrownIcon size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />DARK FANTASY TACTICAL ROGUELIKE · REACT + PIXIJS</div>
        <h1>심장을 벤 자</h1>
        <p className="tagline">
          여명력 360년 겨울, 북부 변경 피난길. GPU 가속 20×13 헥스 전장, 100노드 방사형 성좌 퍽 트리,
          XCOM 2식 지휘 스킬, 슬레이 더 스파이어 부채꼴 카드 덱, 23,355건의 다크 판타지 에셋으로 용병단을 이끌어라.
        </p>

        <div style={{ textAlign: "left", fontSize: 12, color: "var(--gold2)", fontWeight: 700, marginBottom: 6 }}>
          <ShieldIcon size={15} style={{ verticalAlign: "-2px", marginRight: 5 }} />
          원정 난이도 선택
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
          <button className="btn primary lg" onClick={() => onStartNew(difficulty)}>
            <CrossedSwords size={18} /> 새 원정 출발 ({GAME_DATA.difficulties[difficulty].name})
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
