import React, { useEffect, useState } from "react";
import { X, Search } from "lucide-react";

export default function CodexModal({ onClose }) {
  const [data, setData] = useState(null);
  const [activeKey, setActiveKey] = useState("weapons-diablo");
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("./codex-index.json")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        if (d.categories?.length) setActiveKey(d.categories[0].key);
      })
      .catch(() => {});
  }, []);

  const cat = data?.categories?.find((c) => c.key === activeKey);
  const filtered = (cat?.samples || []).filter((it) => {
    if (!query.trim()) return true;
    return JSON.stringify(it).toLowerCase().includes(query.toLowerCase());
  });

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <div>
            <h2>세계관 · 에셋 도감 ({data ? data.totalAssets.toLocaleString() : "..."}건)</h2>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              디아블로2급 무기·엘리트 변이·NPC·퀘스트·액션트리·희소 시너지 등 {data?.categoryCount || 33}개 카테고리 인덱스
            </div>
          </div>
          <button className="btn primary" onClick={onClose}>
            <X size={15} /> 닫기
          </button>
        </div>

        {!data ? (
          <p>도감 데이터를 불러오는 중…</p>
        ) : (
          <div className="roster-layout">
            <div className="roster-list" style={{ maxHeight: 540, overflowY: "auto" }}>
              {data.categories.map((c) => (
                <button
                  key={c.key}
                  className={`r-item ${c.key === activeKey ? "sel" : ""}`}
                  onClick={() => {
                    setActiveKey(c.key);
                    setQuery("");
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 4, fontWeight: 700 }}>
                    <span>{c.key}</span>
                    <span className="r-badge">{c.total}</span>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--muted)" }}>{c.label}</div>
                </button>
              ))}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <Search size={15} color="var(--gold)" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="이름·효과·지역 검색…"
                  style={{
                    flex: 1,
                    background: "#120e15",
                    border: "1px solid #4a3b34",
                    borderRadius: 6,
                    padding: "6px 10px",
                    color: "var(--text)",
                  }}
                />
                <span className="pill">
                  총 <b>{cat?.total}</b>건 중 대표 {filtered.length}건
                </span>
              </div>
              <div className="shop-grid" style={{ maxHeight: 490, overflowY: "auto" }}>
                {filtered.map((it, idx) => (
                  <div className="mcard" key={it.id || idx}>
                    <b style={{ color: "var(--gold2)" }}>{it.name || it.title || it.place || it.voice || it.id}</b>
                    {it.rarity && <span className="mstat">등급: {it.rarity}</span>}
                    <span className="mstat">
                      {it.specialEffect || it.effect || it.detailedDesc || it.desc || it.summary || it.signatureSkill || it.whisper || it.text || it.entry || it.atmosphere || ""}
                    </span>
                    {(it.lore || it.flavor || it.hunterNote || it.counterplay) && (
                      <span style={{ fontSize: 10.5, color: "#9c8f99", fontStyle: "italic" }}>
                        {it.lore || it.flavor || it.hunterNote || it.counterplay}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
