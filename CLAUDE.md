# CLAUDE.md — `game-proto` 프로젝트 아키텍처 & 검수 가이드

이 문서는 `lgppeople-arch/game-proto` 저장소를 검수·리팩토링·확장하는 **Claude**를 위한 최신 프로젝트 컨텍스트 및 검수 지시서입니다.

---

## 1. 프로젝트 개요 & 현재 상태

- **IP:** 다크 판타지 오리지널 세계관 **「심장을 벤 자 / 아르카디아(Arcadia) 1만 년」**
- **목표:** 하나의 거대한 1만 년 세계관 위에서 다양한 인디게임 장르 프로토타입을 빠르게 검증하고, 그중 가장 재미있고 완성도 높은 타이틀을 상용(Steam/모바일) 수준으로 고도화하는 것.
- **라이브 배포 URL (`gh-pages`):** `https://lgppeople-arch.github.io/game-proto/`
- **핵심 규칙:**
  - 변경 사항과 검수 결과는 비개발자 사용자도 바로 이해할 수 있게 **쉬운 한국어**로 요약한다.
  - API 키·비밀번호·`.env`를 절대 코드나 커밋에 포함하지 않는다.
  - 사용자의 개인/직장 관련 정보는 어떤 파일에도 적지 않는다.
  - 독립 HTML 게임(`public/*.html`) 수정 시 반드시 `<script>` 블록 구문 검사 + **ESLint (`no-undef`, `no-unreachable`, `no-dupe-keys`, `no-duplicate-case`) 0 에러** 및 `npm run build`를 통과한 뒤 완료를 보고한다.

---

## 2. 저장소 구조 및 6종 게임 인벤토리

| 파일 / 폴더 | 규모 | 기술 스택 | 설명 |
|---|---|---|---|
| `src/` + `index.html` | Vite 앱 | React + PixiJS (WebGL) | **본편 — 「심장을 벤 자」** 용병단 월드맵·계약·육각 전술 전투 |
| `daughter.html` + `src/daughter/` | 새로 제작 | Vite + React | **「아르카디아의 딸: 첫 번째 해」** 12개월 개편판. 규칙은 `logic.js`(순수 함수), 글과 수치는 `data/`, 테스트는 `tests/daughter.test.mjs`. 화면은 고해상도 도트(배경 800x450)와 조명 효과이며 규칙은 `docs/VISUAL_RULES.md` |
| `public/princess.html` | 2,678줄 | 단일 HTML5 + Canvas 2D | **「아르카디아의 딸」** 프린세스 메이커 스타일 8년 육성 + 11×9 25일 무사수행 RPG + Live2D풍 2.5D/SD 스테이지 + 9종 CG 앨범 + 22종 엔딩 |
| `public/survivors.html` | 5,053줄 | 단일 HTML5 + Canvas 2D | **「심연 탈출」** 뱀서라이크 × 타르코프 × 매직서바이버 × 봉크 (14무기 28진화, 8융합, 60칸 창고, 기지건설, 용비행/요새/시간정지) |
| `public/basketball.html` | 3,428줄 | 단일 HTML5 + Canvas 2D | **「ABL 프로농구 GM」** 다종족 NBA × FM 구단 운영 (16구단, 샐러리캡, 로터리 드래프트, FM식 잠재력/코치 스카우팅, 2D 라이브 코트) |
| `public/reigns.html` | 1,732줄 | 단일 HTML5 | **「카드 통치」** Reigns 스타일 좌/우 스와이프 영지 운영 |
| `public/wiki.html` | 769줄 | 단일 HTML5 | **「아르카디아 1만 년 위키」** 세계관 연대기·종족·인물 아카이브 |
| `public/ui/` | 43개 JPG/PNG | Nano Banana 생성 아트워크 | 딸 초상화 3종 + 통일 캐릭터 활동/바캉스/레어 CG 8종 + 배경/엠블럼/보스 키아트 |
| `public/assets/` | 209개 파일 | Kenney CC0 + Game-icons CC-BY | Kenney 9-Slice 판타지/어드벤처 UI 프레임 + 투명 배경 정제 완료 Game-icons SVG 126종 |

---

## 3. 중요 구현 규칙 & 과거 트러블슈팅 노트 (검수 시 참고)

1. **`public/assets/icons/*.svg` 배경 투명화 처리 완료:**
   - 원본 Game-icons.net SVG는 `<path d="M0 0h512v512H0z"/>` 검은 배경을 포함해 CSS `mask-image` 및 Canvas `source-in` 틴팅 시 단색 네모로 깨지는 문제가 있었음 → 126개 전부 배경 패스를 제거해 수정 완료. 새 SVG 추가 시 반드시 동일하게 배경 패스를 제거할 것.
2. **`public/survivors.html` 60 FPS 성능 제약 (macOS GPU):**
   - HUD에 `backdrop-filter: blur(...)`를 쓰지 말 것 (Canvas 2D와 합성 시 심각한 프레임 드랍 유발).
   - Canvas 내부 `fillText`에 컬러 이모지를 매 프레임 그리지 말 것 (macOS CoreText 병목) → 오프스크린 스프라이트 아틀라스(`MONSTER_CACHE`) 사용.
   - `loop()`는 첫 줄에 `requestAnimationFrame`을 등록하고 `try/catch`로 감싸 예외 시 화면이 영구 멈추지 않도록 보호됨.
3. **`public/princess.html` 캐릭터 일관성:**
   - 딸 캐릭터의 공식 기준 외형은 `public/ui/pm-girl-teen.jpg` (**은백금 웨이브 단발/중단발, 옆 땋기 남색 리본, 따뜻한 호박색 금안**). 모든 초상화 3종, 활동/바캉스/레어 CG 8종, Canvas SD 미니 캐릭터(`drawSdDaughter`)가 이 외형으로 통일되어 있음.
4. **세이브 하위 호환성:**
   - 모든 스핀오프 게임은 `localStorage` 자동 저장을 사용함. 새 상태 필드를 추가할 때는 기존 세이브 로딩 시 기본값 폴백을 반드시 제공할 것.

---

## 4. Claude 검수 중점 체크리스트

사용자가 검수를 요청할 때 아래 관점으로 우선 점검하고, **치명적 버그 → 밸런스/재미 개선 → UI/UX → 상용화 모듈화 리팩토링** 순으로 제안해 주세요:

1. **런타임 버그 & 엣지 케이스 점검:**
   - `princess.html`: 8년(96개월) 완주 및 22종 엔딩 판정 우선순위, 무사수행(11×9) 벽 배치로 보스 도달 불가(막힘) 가능성 여부, `openModal` 중첩 호출(무사수행 중 제단/상인/요정 모달 vs z-index), 세이브/이어하기 시 상태 누락 여부.
   - `survivors.html`: 무기 진화·융합 조건, 리롤 횟수 제한, 장비 강화/보험 정산, 웨이브/보스 난이도 곡선 및 메모리 누수 여부.
   - `basketball.html`: 샐러리캡/트레이드 AI 밸류에이션 악용 가능성, 로터리 드래프트·시즌 전환 시 로스터/부상/스태프 상태 정합성.
2. **게임 재미 & 밸런스 비평:**
   - 초반-중반-후반 지루해지는 구간, 선택지 간 전략적 의미(압도적 1티어 전략 존재 여부), 보상 루프와 성취감.
3. **상용화(Steam / 모바일) 전환 아키텍처 제안:**
   - 현재 2,600~5,000줄 단일 HTML 파일 구조에서 어떤 게임 1개를 먼저 Vite + TypeScript 모듈 구조(로직/데이터 JSON/UI 분리 + BGM/SFX + Tauri/Electron 패키징)로 승격할지 객관적 평가.
