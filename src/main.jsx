import React from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import App from "./App.jsx";

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error("[AppErrorBoundary]", error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: "100vh",
            background: "#0b0f16",
            color: "#f1ede4",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            fontFamily: "sans-serif",
          }}
        >
          <div
            style={{
              maxWidth: 520,
              padding: 22,
              borderRadius: 12,
              background: "#141a24",
              border: "1px solid #c9a66b",
              boxShadow: "0 16px 48px rgba(0,0,0,0.7)",
            }}
          >
            <h2 style={{ margin: "0 0 8px", color: "#edd08c" }}>화면 복구 안내</h2>
            <p style={{ margin: "0 0 12px", fontSize: 13, color: "#b7c2d2", lineHeight: 1.55 }}>
              일시적인 상태 충돌 또는 구버전 저장 데이터로 화면 렌더링이 중단되었습니다. 아래 버튼으로 즉시 복구할 수 있습니다.
            </p>
            <pre
              style={{
                padding: 10,
                borderRadius: 8,
                background: "#0a0e16",
                color: "#ff9aa2",
                fontSize: 11.5,
                overflowX: "auto",
                margin: "0 0 14px",
              }}
            >
              {String(this.state.error?.message || this.state.error)}
            </pre>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                className="btn primary"
                onClick={() => window.location.reload()}
              >
                🔄 새로고침
              </button>
              <button
                className="btn"
                onClick={() => {
                  try {
                    localStorage.clear();
                  } catch {}
                  window.location.reload();
                }}
              >
                🧹 구버전 저장 초기화 후 시작
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById("root")).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
