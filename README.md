# game-proto — 「아르카디아 1만 년」 다크 판타지 인디게임 유니버스

다크 판타지 오리지널 IP **「심장을 벤 자 / 아르카디아(Arcadia) 1만 년」** 세계관을 공유하는 **6종 웹 게임 & 로어 아카이브** 통합 프로토타입 저장소입니다.  
모든 게임은 별도 설치 없이 브라우저에서 즉시 플레이할 수 있습니다.

## 바로 플레이 (GitHub Pages 라이브)

| 프로젝트 | 장르 / 핵심 특징 | 라이브 링크 | 소스 파일 |
|---|---|---|---|
| **⚔️ 심장을 벤 자 (본편)** | 다크 판타지 용병단 전술 RPG (월드맵 · 이벤트 · 육각 전술 전투 · 카드 덱) | [플레이](https://lgppeople-arch.github.io/game-proto/) | `src/`, `index.html` |
| **👑 아르카디아의 딸** | 프린세스 메이커 스타일 8년 육성 시뮬레이터 (1차 구마족 대침공 구국 영웅 배경 · Live2D풍 2.5D 스테이지 · SD 애니메이션 · 11×9 25일 무사수행 RPG · 9종 CG 앨범 · 22종 멀티 엔딩) | [플레이](https://lgppeople-arch.github.io/game-proto/princess.html) | `public/princess.html` (2,678줄) |
| **🌀 심연 탈출 (Abyss Extraction)** | 뱀서라이크 × 타르코프 × 매직서바이버 × 봉크 (14무기 28진화 · 8종 마법 융합 · 6슬롯 장비/60칸 창고 · 기지 건설 · [Q]비룡/[E]요새/[R]시간정지 · 60 FPS 스프라이트 엔진) | [플레이](https://lgppeople-arch.github.io/game-proto/survivors.html) | `public/survivors.html` (5,053줄) |
| **🏀 ABL 프로농구 GM** | 평행세계 다종족 NBA × FM 농구단 운영 (16구단 · 샐러리캡/럭셔리택스 · 3축 개인전술 · FM식 잠재력 스카우팅/코치 정확도/선호플레이 PPM · 로터리 16픽 드래프트 · 2D 라이브 코트) | [플레이](https://lgppeople-arch.github.io/game-proto/basketball.html) | `public/basketball.html` (3,428줄) |
| **🃏 아르카디아 카드 통치** | Reigns 스타일 좌/우 스와이프 영지 통치 카드 게임 (4축 균형 · 다중 이벤트/임시효과) | [플레이](https://lgppeople-arch.github.io/game-proto/reigns.html) | `public/reigns.html` (1,732줄) |
| **📚 아르카디아 1만 년 위키** | 1만 년 연대기 · 종족 기원 · 영웅 열전 · 대륙 지리 검색 아카이브 | [열기](https://lgppeople-arch.github.io/game-proto/wiki.html) | `public/wiki.html` (769줄) |

---

## 주요 프로젝트 상세

### 1. 👑 아르카디아의 딸 (`public/princess.html`)
- **세계관:** 1차 구마족(舊魔族) 대침공을 막아낸 구국 영웅이 전쟁 폐허에서 거둔 10세 소녀를 18세까지 8년간 육성.
- **부모 커스터마이징:** 부모 성별(`아버지`/`어머니` 호칭·전용 이벤트), 영웅 직업 5종(`선봉 성기사`, `결계 대마도사`, `연합군 총사령관`, `암흑 정찰대장`, `전장의 성직자`), 영웅 특성 6종(`딸바보`, `스파르타`, `전쟁의 상흔`, `왕실 연금`, `구마족의 저주`, `대륙의 전설`).
- **육성 시스템:** 교육 10종, 아르바이트 10종, 휴식/바캉스 5종, 월간 식단 방침 4종, 4지선다 대화, 매월 생활비 및 스트레스/불량화/병듦 판정, 10월 수확제 대회.
- **비주얼 & 연출:** 기준 캐릭터(은백금 웨이브 + 남색 리본 + 금안)로 통일된 **14종 일러스트/CG**, Kenney 9-Slice 판타지 UI, Game-icons.net 벡터 아이콘, 2.5D 마우스 패럴랙스 초상화, **60 FPS 활동 VFX + 실시간 SD 미니 딸 애니메이션**, 영구 저장되는 **추억 CG 앨범(9종)** & **22종 멀티 엔딩 도감**.
- **무사수행 RPG:** 11×9 안개 탐험 필드(25일 일정, 4개 지역: 요정의 숲 / 고대 유적 / 심연의 관문 / 용의 협곡)에서 직접 이동하며 보물·함정·제단·암상인·요정·정예·보스를 공략하는 턴제 전투(8종 커맨드 + 부모 직업별 SP 영웅 비기).

### 2. 🌀 심연 탈출 (`public/survivors.html`)
- **코어 루프:** 타르코프식 출격·파밍·탈출 포탈 수성(사망 시 미보험 장비 소실) + 뱀서라이크/매직서바이버/봉크 전투.
- **콘텐츠:** 14종 무기 × A/B 분기 28진화, 8종 2무기 마법 융합 + 융합 도감, 마법진, 12종 유물 3택 상자, 5종 붉은 특수 마법, 12종 전술 퍽 + 12종 영구 계정 퍽, 6슬롯 장비(10종 접두어) & 60칸 창고, 7종 기지 건설, 캐릭터 커스터마이저, 5종 운명의 균열 이벤트, 현장 인스턴트 상점, 하드/나이트메어/헬 난이도.
- **최적화:** `backdrop-filter` 제거, 4색 시인성 팔레트, Game-icons.net 몬스터 벡터 오프스크린 스프라이트 아틀라스, 나노바나나 사냥꾼 메달리온 & 보스 초상화, `{ alpha: false, desynchronized: true }` 60 FPS 캔버스.

### 3. 🏀 ABL 프로농구 GM (`public/basketball.html`)
- **코어 루프:** 16개 다종족 프로농구단(동/서부 컨퍼런스) 30경기 정규시즌 + 플레이오프 + 오프시즌 로터리 16픽 드래프트 & FA/트레이드.
- **심화 시스템:** NBA 샐러리캡/럭셔리택스/에이프런, 선수별 출전시간·멀티포지션·3축 개인전술, 성격 시너지/반목 케미스트리, FM식 스카우팅 잠재력 오차 & 스태프 능력치별 개인훈련 추천 정확도, 선호플레이(PPM), 라이브 2D 원목 코트 중계.

---

## 프로젝트 구조

```text
game-proto/
├── index.html                  # 본편(Vite + React + PixiJS) 진입점
├── src/                        # 본편 용병단 전술 RPG 소스 (React + PixiJS)
├── public/
│   ├── princess.html           # 아르카디아의 딸 (프린세스 메이커)
│   ├── survivors.html          # 심연 탈출 (뱀서 × 타르코프)
│   ├── basketball.html         # ABL 프로농구 GM (NBA × FM)
│   ├── reigns.html             # 카드 통치 게임
│   ├── wiki.html               # 아르카디아 1만 년 위키
│   ├── ui/                     # 나노바나나 생성 일러스트/배경/초상화 (43종)
│   └── assets/
│       ├── kenney-adventure/   # Kenney UI Pack: Adventure 9-Slice PNG (CC0)
│       ├── kenney-borders/     # Kenney Fantasy UI Borders PNG (CC0)
│       └── icons/              # Game-icons.net 투명 배경 처리 SVG (126종, CC-BY)
├── docs/                       # 초기 세계관·전투 기획서 및 참고 문서
├── CLAUDE.md                   # AI(Claude) 코드 검수·아키텍처 가이드
└── CREDITS.md                  # 외부 에셋 라이선스 표기
```

---

## 로컬 실행 및 배포 (Mac)

```bash
# 의존성 설치
npm install

# 개발 서버 실행 (http://localhost:5173)
npm run dev

# 프로덕션 빌드 (dist/ 생성)
npm run build

# GitHub Pages 배포
npx -y gh-pages -d dist
```
