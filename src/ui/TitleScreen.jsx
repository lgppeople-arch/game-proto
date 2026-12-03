import React, { useState } from "react";
import { Sword, BookOpen, Play, RotateCcw, Shield } from "lucide-react";
import { GAME_DATA } from "../data/gameData.js";

export default function TitleScreen({ hasSave, saveMeta, onStartNew, onContinue, onOpenCodex }) {
  const [difficulty, setDifficulty] = useState("normal");
  const diffs = Object.values(GAME_DATA.difficulties);

  return (
    <div className="title-screen">
      <div className="title-crest">
        <div className="eyebrow">DARK FANTASY TACTICAL ROGUELIKE · REACT + PIXIJS</div>
        <h1>심장을 벤 자</h1>
        <p className="tagline">
          여명력 360년 겨울, 북부 변경 피난길. GPU 가속 20×13 헥스 전장, 100노드 방사형 성좌 퍽 트리,
          XCOM 2식 지휘 스킬, 슬레이 더 스파이어 부채꼴 카드 덱, 23,355건의 다크 판타지 에셋으로 용병단을 이끌어라.
        </p>

        <div style={{ textAlign: "left", fontSize: 12, color: "var(--gold2)", fontWeight: 700, marginBottom: 6 }}>
          <Shield size={14} style={{ verticalAlign: "middle", marginRight: 5 }} />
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
            <Sword size={17} /> 새 원정 출발 ({GAME_DATA.difficulties[difficulty].name})
          </button>
          {hasSave && (
            <button className="btn lg" onClick={onContinue}>
              <Play size={16} /> 이어하기 ({saveMeta})
            </button>
          )}
          <button className="btn lg" onClick={onOpenCodex}>
            <BookOpen size={16} /> 에셋 도감 (23,355건)
          </button>
        </div>
      </div>
    </div>
  );
}
