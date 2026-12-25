import { useEffect, useRef, useState } from "react";
import { Pixel, Girl, Npc, Icon } from "./Pixel.jsx";
import { NPC_ART } from "./data/artManifest.js";
import { ACTIVITIES, GROUPS, STANCES, STATS, MONTHS, SEASONS } from "./data/activities.js";
import { ENDINGS } from "./data/scenes.js";
import { KEEPSAKES } from "./data/items.js";
import { Bag, Thumb } from "./Bag.jsx";
import * as L from "./logic.js";
import { loadGame, saveGame, clearGame, loadMeta, saveMeta } from "./storage.js";
import { sound } from "./sound.js";

const SLOT_NAMES = ["첫째 주", "둘째 주", "셋째 주", "넷째 주"];
const SEASON_KEY = { 봄: "spring", 여름: "summer", 가을: "autumn", 겨울: "winter" };
const GOALS = [
  { until: 3, month: "7월", text: "여름 호수의 내기. 체력과 용기가 있으면 유리해요." },
  { until: 6, month: "10월", text: "수확제 무대. 능력 하나를 골라 키우면 이길 수 있어요." },
  { until: 9, month: "1월", text: "겨울은 길어요. 주특기를 받쳐 줄 두 번째 능력도 필요해요." },
  { until: 11, month: "3월", text: "열한 번째 생일. 한 해 동안의 선택이 돌아와요." },
];
const signed = (n) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

const FX_NAMES = { gold: "돈", fatigue: "피로", bond: "신뢰", ...Object.fromEntries(Object.entries(STATS).map(([k, v]) => [k, v.name])) };
function fxText([k, v]) {
  if (k === "bold") return v > 0 ? "조금 더 당돌해졌다" : "조금 더 차분해졌다";
  if (k === "kind") return v > 0 ? "조금 더 다정해졌다" : "조금 더 야무져졌다";
  return `${FX_NAMES[k]} ${signed(Math.round(v))}${k === "gold" ? "G" : ""}`;
}
const isGood = ([k, v]) => (k === "bold" || k === "kind" ? null : k === "fatigue" ? v < 0 : v > 0);

function Effects({ fx }) {
  if (!fx.length) return null;
  return <ul className="fx">{fx.map((e) => <li key={e[0]} className={isGood(e) === null ? "" : isGood(e) ? "up" : "down"}>{fxText(e)}</li>)}</ul>;
}

function Meter({ label, value, tone = "" }) {
  const v = Math.round(value);
  return (
    <div className={`meter ${tone}`}>
      <span>{label}</span>
      <div className="track" role="meter" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${v}%` }} />
      </div>
      <b>{v}</b>
    </div>
  );
}

const feeling = (s) => (s.fatigue >= 65 ? "tired" : s.bond >= 50 ? "smile" : s.bond >= 28 ? "calm" : "sad");
function mood(s) {
  if (s.fatigue >= 85) return "열이 나는 것 같다.";
  if (s.fatigue >= 65) return "눈을 자꾸 비빈다.";
  if (s.bond >= 75) return "당신 옆에 꼭 붙어 앉아 있다.";
  if (s.bond >= 50) return "콧노래를 부르고 있다.";
  if (s.bond >= 28) return "당신의 눈치를 살핀다.";
  return "방문이 닫혀 있다.";
}

function Tools({ muted, onMute, onHome }) {
  return (
    <div className="tools">
      <button className="icon" onClick={onMute} aria-label={muted ? "소리 켜기" : "소리 끄기"}><Icon name={muted ? "mute" : "sound"} /></button>
      {onHome && <button className="icon" onClick={onHome} aria-label="처음 화면으로"><Icon name="home" /></button>}
    </div>
  );
}
const Gold = ({ n }) => <p className={`gold ${n < 0 ? "minus" : ""}`}><Icon name="coin" />{n}G</p>;

function Status({ s, tools, onBag }) {
  const ask = L.requestOf(s);
  const goal = GOALS.find((g) => s.month <= g.until);
  return (
    <aside className="win status">
      <div className="head"><h1>{MONTHS[s.month]}월</h1><Gold n={s.gold} />{tools}</div>
      <ol className="year" aria-label={`열두 달 중 ${s.month + 1}번째 달`}>
        {MONTHS.map((m, i) => <li key={m} className={`${i < s.month ? "past" : i === s.month ? "now" : ""} ${[3, 6, 9, 11].includes(i) ? "big" : ""}`}>{m}</li>)}
      </ol>
      <div className="who">
        <div className="face"><Girl mood={feeling(s)} outfit={s.outfit} wear={s.wear} spanW={212} spanH={212} /></div>
        <p><b>{s.name}</b> <span>{mood(s)}</span></p>
      </div>
      <div className="meters">
        <Meter label="신뢰" value={s.bond} tone="bond" />
        <Meter label="피로" value={s.fatigue} tone={s.fatigue >= 65 ? "tired hot" : "tired"} />
        {Object.entries(STATS).map(([k, v]) => <Meter key={k} label={v.name} value={s.stats[k]} />)}
      </div>
      <p className="goal"><b>{goal.month}</b> {goal.text}</p>
      {ask && <button className="cmd ask-line" onClick={() => onBag("request")}><Icon name="request" /><span>{ask.who}의 부탁<small>{ACTIVITIES[ask.act].name} {ask.n}주</small></span></button>}
    </aside>
  );
}

function Hud({ s, tools }) {
  return <header className="hud"><p className="win">{MONTHS[s.month]}월</p><div className="win"><Gold n={s.gold} />{tools}</div></header>;
}

function Plan({ s, act, tools }) {
  const [bag, setBag] = useState(null);
  const ask = L.requestOf(s);
  const firstEmpty = s.plan.findIndex((p) => !p);
  const [slot, setSlot] = useState(0);
  const target = s.plan[slot] && firstEmpty >= 0 ? firstEmpty : slot;
  const [tab, setTab] = useState("learn");
  const stance = L.activeStance(s);
  const f = L.forecast(s);
  const chanceFatigue = L.forecast({ ...s, plan: s.plan.map((p, i) => (i < target ? p : null)) });
  const ready = L.planReady(s);

  const pickSlot = (i) => { setSlot(i); if (s.plan[i]) setTab(ACTIVITIES[s.plan[i]].group); };
  const choose = (id) => {
    const nextState = L.setPlan(s, target, id);
    act(nextState, "tap");
    const empty = nextState.plan.findIndex((p) => !p);
    setSlot(empty >= 0 ? empty : target);
  };
  const repeat = () => {
    let n = s;
    s.lastPlan.forEach((id, i) => { if (L.canPick(n, id, stance) && L.canAfford(n, i, id)) n = L.setPlan(n, i, id); });
    act(n, "tap");
  };

  return (
    <main className="plan">
      <div className="view"><Pixel name="pm-room-bg" x={0.4} y={0.4} live /></div>
      <div className="hero"><Girl mood={feeling(s)} outfit={s.outfit} wear={s.wear} alt={`방에 선 ${s.name}`} /></div>
      <nav className="shelf" aria-label="옷과 물건">
        {[["closet", "dress", "옷장"], ["market", "market", "장터"], ["gift", "tart", "선물"], ["keep", "chest", "추억"]].map(([t, icon, name]) => (
          <button key={t} className="win" onClick={() => setBag(t)}><Icon name={icon} />{name}</button>
        ))}
      </nav>
      <section className="win picks" aria-labelledby="h-picks">
          <h2 id="h-picks">{SLOT_NAMES[target]}에 할 일</h2>
          <div className="tabs" role="group" aria-label="일정 종류">
            {Object.entries(GROUPS).map(([g, title]) => <button key={g} aria-pressed={tab === g} onClick={() => setTab(g)}>{title}</button>)}
          </div>
          <div className="acts">
            {Object.entries(ACTIVITIES).filter(([, a]) => a.group === tab).map(([id, a]) => {
              const ok = L.canPick(s, id, stance), pay = L.canAfford(s, target, id);
              const gains = Object.keys(a.gain).map((k) => STATS[k].name).join("·");
              return (
                <button key={id} className="cmd" aria-pressed={s.plan[target] === id} disabled={!ok || !pay} onClick={() => choose(id)}>
                  <Icon name={id} />
                  <span><b>{a.name}{ask?.act === id && <mark>부탁</mark>}</b><small>{!ok ? "곁에 있을 때만" : !pay ? "돈이 모자라요" : [gains, tab !== "rest" && `성공 ${L.activityChance(s, id, stance, chanceFatigue.fatigue)}%`].filter(Boolean).join(", ") || "피로가 크게 풀린다"}</small></span>
                  <em className={a.gold > 0 ? "up" : ""}>{a.gold ? `${signed(a.gold)}G` : "무료"}</em>
                </button>
              );
            })}
          </div>
      </section>
      <Status s={s} tools={tools} onBag={setBag} />
      <section className="win month" aria-label={`${s.name}의 한 달`}>
        <div className="stances" role="group" aria-label="이번 달, 당신은">
          <span>이번 달, 당신은</span>
          {Object.entries(STANCES).map(([id, x]) => (
            <button key={id} className="cmd" aria-pressed={stance === id} disabled={s.forcedWork && id !== "work"} onClick={() => act(L.setStance(s, id), "tap")}>{x.name}</button>
          ))}
          <p className={s.forcedWork ? "warn" : ""}>{s.forcedWork ? "빚이 있어서 이번 달은 일을 나가야 해요." : STANCES[stance].desc}</p>
        </div>
        <div className="slots">
          {s.plan.map((id, i) => (
            <button key={i} className="slot" aria-pressed={target === i} onClick={() => pickSlot(i)}>
              {id ? <Pixel name={ACTIVITIES[id].img} x={FOCUS[ACTIVITIES[id].img] ?? 0.5} /> : <div className="pixel empty">?</div>}
              <span>{i + 1}주</span>
              <b>{id ? ACTIVITIES[id].name : "비어 있음"}</b>
              {id && ACTIVITIES[id].group !== "rest" && <em>{f.chances[i]}%</em>}
            </button>
          ))}
        </div>
        <div className="go">
          {s.lastPlan && <button className="link" onClick={repeat}><Icon name="retry" />지난달과 같게</button>}
          <p>달이 끝나면 <b className={f.gold < 0 ? "down" : ""}>{f.gold}G</b>, 피로 <b className={f.fatigue >= 65 ? "down" : ""}>{f.fatigue}</b>{f.risk && <strong className="down">쓰러질 수 있어요</strong>}</p>
          <button className="primary" disabled={!ready} onClick={() => act(L.beginMonth(s), "page")}>{ready ? "한 달을 시작한다" : "네 주를 채워 주세요"}</button>
        </div>
      </section>
      {bag && <Bag s={s} act={act} tab={bag} onClose={() => setBag(null)} Effects={Effects} />}
    </main>
  );
}

const GRADES = { great: "눈부시게 해냈다", good: "잘 해냈다", bad: "잘되지 않았다", rest: "편히 쉬었다", sick: "앓아누웠다" };
// 좁은 상자에서도 얼굴이 남도록 그림마다 가로 위치를 정해 둔다
const FOCUS = { "act-sword": 0.62, "act-study": 0.62, "act-farm": 0.55, "act-magic": 0.62, "act-manners": 0.64, "act-music": 0.6, "act-healer": 0.63, "act-inn": 0.64, "act-courier": 0.62, "act-play": 0.55, "act-outing": 0.68, "act-lantern": 0.62, "story-summer-lake": 0.62, "story-harvest": 0.64, "story-blizzard": 0.62, "story-birthday": 0.64, "pm-act-sword": 0.58, "pm-act-magic": 0.68, "pm-act-job": 0.6, "pm-act-grace": 0.5, "pm-rare-stargaze": 0.55, "pm-vac-forest": 0.7, "pm-vac-beach": 0.42, "pm-room-bg": 0.9, "pm-room-night": 0.9 };

// 사람 없는 사건 배경(3순위 16종): 집 장면처럼 리아를 왼쪽에 세워 입은 옷과 표정이 보이게 한다
const STAGE_BGS = new Set([
  "bg-rain-house", "bg-entryway", "bg-night-kitchen", "bg-market-alley", "bg-night-market",
  "bg-count-parlor", "bg-winter-ball", "bg-fever-alley", "bg-treehouse", "bg-burnt-village",
  "bg-frozen-pond", "bg-backstage", "bg-broken-bridge", "bg-star-hill", "bg-peddler-fire", "bg-empty-lake",
]);
const NIGHT_BGS = new Set([
  "bg-rain-house", "bg-night-kitchen", "bg-night-market", "bg-winter-ball",
  "bg-fever-alley", "bg-backstage", "bg-star-hill", "bg-peddler-fire",
]);
const NPC_NAMES = { tobi: "토비", soot: "숯", cecil: "세실", hagen: "하겐", nil: "닐", chloe: "클로에", pia: "피아" };

// 방이나 빈 사건 배경에는 지금 기분과 입은 옷 차림으로 아이가 서 있고, 함께 있는 친구(NPC)도 곁에 선다
function Stage({ s, img, girl, npc, stand = false, night, side, children }) {
  const room = img === "pm-room-bg", empty = room || stand || STAGE_BGS.has(img);
  const scene = room && night ? "pm-room-night" : img;
  const dark = Boolean(night || NIGHT_BGS.has(img));
  const showNpc = Boolean(empty && npc && NPC_ART.has(npc));
  return (
    <main className="stage">
      <div className="picture">
        <Pixel name={scene} x={empty ? 0.6 : FOCUS[img] ?? 0.5} y={0.3} live />
        {empty && girl && <Girl mood={girl} outfit={s.outfit} wear={s.wear} night={dark} x={showNpc ? 0.06 : 0.12} spanH={340} alt={s.name} />}
        {showNpc && <Npc id={npc} night={dark} x={0.38} spanH={340} alt={NPC_NAMES[npc] || ""} />}
      </div>
      <div className="talk">{side}<div className="win sheet">{children}</div></div>
    </main>
  );
}

// 한 주를 보낸 뒤 남은 주의 일정을 바꾸는 곳
function Rest({ s, act }) {
  const [edit, setEdit] = useState(null);
  const left = L.weeksLeft(s);
  if (!left.length) return null;
  return (
    <div className="win rest">
      <p>남은 일정을 눌러 바꿀 수 있어요</p>
      <div className="weeks">
        {left.map((i) => <button key={i} className="cmd" aria-expanded={edit === i} onClick={() => setEdit(edit === i ? null : i)}><span>{SLOT_NAMES[i]}</span><b>{ACTIVITIES[s.plan[i]].name}</b></button>)}
      </div>
      {edit !== null && (
        <div className="swap" role="group" aria-label={`${SLOT_NAMES[edit]} 일정 고르기`}>
          {Object.entries(ACTIVITIES).filter(([id]) => L.canPick(s, id)).map(([id, a]) => (
            <button key={id} className="cmd" aria-pressed={s.plan[edit] === id} disabled={!L.canAfford(s, edit, id)} onClick={() => { act(L.replan(s, edit, id), "tap"); setEdit(null); }}>
              <Icon name={id} /><b>{a.name}</b><em>{a.gold ? `${signed(a.gold)}G` : "무료"}</em>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SlotView({ s, act, onNext }) {
  const v = s.view, a = ACTIVITIES[v.id], sick = v.grade === "sick";
  return (
    <Stage s={s} img={v.img} girl={sick ? "tired" : feeling(s)} night={sick} side={<Rest s={s} act={act} />}>
      <h2>{sick ? "열이 내리지 않는다" : a.name}<small>{SLOT_NAMES[v.i]}</small></h2>
      <p>{sick ? `${L.fill("{name:은/는}", s)} 일정을 시작하지 못하고 누웠다. 약값이 들었다.` : a.note}</p>
      <p className={`grade ${v.grade}`}>{GRADES[v.grade]}</p>
      <Effects fx={v.fx} />
      {v.levelUp > 0 && <p className="level">{a.name} 솜씨가 “{L.MASTERY_NAMES[v.levelUp]}”이 되었다. 앞으로 더 잘 해낸다.</p>}
      <button className="next" onClick={onNext} autoFocus>다음</button>
    </Stage>
  );
}

// 고르기 전에 알 수 있는 것만 보여 준다. 마음(신뢰·성격)은 숫자로 미리 알려 주지 않는다.
function Preview({ s, c, chance }) {
  const seen = Object.entries(c.fx || {}).filter(([k]) => !["bond", "bold", "kind"].includes(k)).map(([k, v]) => [k === "best" ? L.topStat(s) : k, v]);
  return (
    <span className="preview">
      {chance !== null && <b>성공 {chance}% ({Object.keys(c.check.by).map((k) => STATS[k].name).join("·")})</b>}
      {seen.map(([k, v]) => <i key={k} className={isGood([k, v]) ? "up" : "down"}>{k === "gold" ? fxText([k, v]) : `${FX_NAMES[k]} ${v > 0 ? "오름" : "내림"}`}</i>)}
      {c.give && L.GOODS[c.give].price && <i className="up">{L.GOODS[c.give].name} 얻음</i>}
      {(Math.abs(c.fx?.bond || 0) >= 4 || (chance === null && !seen.length)) && <i>마음에 남는다</i>}
    </span>
  );
}

const NIGHT_SCENES = ["first_night", "where_from"];

function SceneView({ s, act, onNext }) {
  const v = s.view, scene = L.sceneById(v.id), talk = v.kind === "talk", open = v.picked === null;
  const texts = L.sceneText(s, scene);
  const bond = v.fx?.find(([k]) => k === "bond")?.[1] || 0;
  const girl = open ? (feeling(s) === "tired" ? "tired" : "calm") : bond > 0 ? "smile" : bond < 0 ? "sad" : feeling(s);
  const choices = open && (
    <div className="win choices">
      {L.visibleChoices(s, scene).map(({ c, index, chance }) => (
        <button key={index} className="cmd" onClick={() => {
          const n = L.choose(s, index);
          act(n, n.view.win === true ? "great" : n.view.win === false ? "bad" : n.view.fx.some(([k]) => k === "gold") ? "coin" : "page");
        }}>
          <b>{L.fill(c.label, s)}</b><Preview s={s} c={c} chance={chance} />
        </button>
      ))}
    </div>
  );
  return (
    <Stage s={s} img={scene.img || "pm-room-bg"} girl={girl} npc={scene.npc} stand={scene.stand} night={talk || NIGHT_SCENES.includes(v.id)} side={choices}>
      {talk ? <h2>어느 저녁</h2> : <h2>{scene.title}</h2>}
      {open ? texts.map((t) => <p key={t}>{L.fill(t, s)}</p>) : (
        <>
          <p className="picked">{L.fill(scene.choices[v.picked].label, s)}</p>
          {v.win !== null && <p className={`grade ${v.win ? "great" : "bad"}`}>{v.win ? "해냈다" : "뜻대로 되지 않았다"}</p>}
          <p>{L.fill(v.reply, s)}</p>
          <Effects fx={v.fx} />
          {v.give && <div className="got"><Thumb id={v.give} /><p><b>얻은 것: {L.GOODS[v.give].name}</b></p></div>}
          {v.keep && <div className="got"><Thumb id={v.keep} /><p><b>추억 상자에 담은 것: {KEEPSAKES[v.keep].name}</b></p></div>}
          <button className="next" onClick={onNext} autoFocus>다음</button>
        </>
      )}
    </Stage>
  );
}

function Summary({ s, onNext }) {
  const v = s.view;
  return (
    <Stage s={s} img="pm-room-bg" girl={feeling(s)} night>
      <h2>{MONTHS[s.month]}월을 보내며</h2>
      <div className="ledger">
        <ul className="log">{v.log.map((x, i) => <li key={i} className={x.grade}><span>{SLOT_NAMES[i]}</span>{ACTIVITIES[x.id].name}<b>{GRADES[x.grade]}</b></li>)}</ul>
        <dl className="money">
          {v.lines.filter(([, n]) => n).map(([k, n]) => <div key={k}><dt>{k}</dt><dd>{signed(n)}G</dd></div>)}
          <div className="total"><dt>남은 돈</dt><dd className={v.gold < 0 ? "down" : ""}>{v.gold}G</dd></div>
        </dl>
      </div>
      <Effects fx={[...v.stats, ["bond", v.bond], ["fatigue", v.fatigue]].filter(([, n]) => n)} />
      {v.helped && <div className="got">{v.gift && <Thumb id={v.gift} />}<p>{L.fill(L.requestOf(s, v.helped).done, s)}{v.gift && <b>얻은 것: {L.GOODS[v.gift].name}</b>}</p></div>}
      {v.debt && <p className="warn">빚이 생겼다. 다음 달은 일을 나가야 한다.</p>}
      <button className="next" onClick={onNext} autoFocus>{s.month === 11 ? "한 해를 돌아본다" : `${MONTHS[s.month + 1]}월로`}</button>
    </Stage>
  );
}

function Ending({ s, meta, onHome }) {
  const e = s.ending, data = ENDINGS[e.id], room = data.img === "pm-room-bg";
  return (
    <main className="ending">
      <div className="picture">
        <Pixel name={data.img} y={0.25} x={FOCUS[data.img] ?? 0.5} live />
        {room && <Girl outfit={s.outfit} wear={s.wear} mood={e.id === "frail" ? "tired" : "sad"} x={0.3} spanH={320} alt={s.name} />}
      </div>
      <article className="win">
        <p className="soft">{s.name}, 열한 살 봄</p>
        <h1>{data.title}</h1>
        <p>{L.fill(data.text, s)}</p>
        <p className="nature">{e.nature}로 자랐다.</p>
        {e.lines.map((t) => <p key={t}>{L.fill(t, s)}</p>)}
        <h2>{s.name}의 기억 속에는</h2>
        <ul className="memories">{e.memories.map((m) => <li key={m.text}><b>{MONTHS[m.month]}월</b><span>{L.fill(m.text, s)}</span></li>)}</ul>
        <div className="meters">{Object.entries(STATS).map(([k, v]) => <Meter key={k} label={v.name} value={s.stats[k]} />)}</div>
        <p className="soft">지금까지 {Object.keys(ENDINGS).length}가지 봄 가운데 {meta.endings.length}가지를 보았어요.</p>
        <button className="primary" onClick={onHome}>처음 화면으로</button>
      </article>
    </main>
  );
}

function Title({ saved, meta, onContinue, onNew, muted, onMute }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("리아");
  const [parent, setParent] = useState("아빠");
  const submit = (e) => { e.preventDefault(); onNew(name.trim() || "리아", parent); };
  return (
    <main className="title">
      <div className="picture">
        <Pixel name="pm-room-night" x={0.6} y={0.3} live />
        <Girl mood="smile" outfit={saved?.outfit} wear={saved?.wear} night x={0.12} spanH={340} alt="은빛 머리의 열 살 아이" />
      </div>
      <Tools muted={muted} onMute={onMute} />
      <div className="cover">
        <h1>아르카디아의 딸</h1>
        <p>전쟁이 끝난 봄, 당신은 불탄 마을에서 한 아이를 데려왔다. 함께 살아 볼 첫 번째 해.</p>
        <div className="win">
          {!open ? (
            <div className="menu">
              {saved && <button className="cmd" onClick={onContinue} autoFocus>이어하기 ({saved.name}, {saved.phase === "ending" ? "한 해의 끝" : `${MONTHS[saved.month]}월`})</button>}
              <button className="cmd" onClick={() => setOpen(true)}>새로 시작하기</button>
            </div>
          ) : (
            <form onSubmit={submit}>
              <label htmlFor="name">아이의 이름</label>
              <input id="name" value={name} maxLength={6} onChange={(e) => setName(e.target.value)} />
              <fieldset><legend>아이가 부르는 말</legend>
                {["아빠", "엄마"].map((p) => <label key={p}><input type="radio" name="parent" checked={parent === p} onChange={() => setParent(p)} /><span>{p}</span></label>)}
              </fieldset>
              {saved && saved.phase !== "ending" && <p className="warn">지금 하던 {MONTHS[saved.month]}월 기록은 지워져요.</p>}
              <div className="buttons"><button className="primary">첫날을 시작한다</button><button type="button" className="plain" onClick={() => setOpen(false)}>돌아가기</button></div>
            </form>
          )}
        </div>
        {meta.endings.length > 0 && !open && (
          <ul className="win found" aria-label="지금까지 본 봄">
            {Object.entries(ENDINGS).map(([id, e]) => <li key={id} className={meta.endings.includes(id) ? "yes" : ""}>{meta.endings.includes(id) ? <><Icon name="check" />{e.title}</> : "아직 못 본 봄"}</li>)}
          </ul>
        )}
      </div>
    </main>
  );
}

function Tips({ onClose }) {
  return (
    <div className="tips" role="dialog" aria-modal="true" aria-labelledby="tips-title">
      <div className="win">
        <button className="icon" onClick={onClose} aria-label="닫기"><Icon name="close" /></button>
        <h2 id="tips-title">한 달을 보내는 법</h2>
        <ul>
          <li><Icon name="coin" />당신이 일하면 돈이 생기지만, 아이는 혼자 기다려요.</li>
          <li><Icon name="moon" />피로가 쌓이면 실패가 늘고, 85를 넘으면 앓아누워요.</li>
          <li><Icon name="retry" />한 주가 끝날 때마다 남은 주의 일정을 바꿀 수 있어요.</li>
          <li><Icon name="dress" />장터에서 옷과 살림을 사면 일정과 도전이 쉬워져요. 선물은 한 달에 하나예요.</li>
          <li><Icon name="heart" />아이는 당신의 선택을 기억해요. 마음은 미리 숫자로 알 수 없어요.</li>
        </ul>
        <button className="primary" onClick={onClose} autoFocus>알겠어요</button>
      </div>
    </div>
  );
}

export default function App() {
  const [saved, setSaved] = useState(loadGame);
  const [game, setGame] = useState(null);
  const [meta, setMeta] = useState(loadMeta);
  const [tips, setTips] = useState(false);
  const top = useRef(null);

  const updateMeta = (m) => { setMeta(m); saveMeta(m); };
  const act = (s, effect) => {
    sound.play(effect);
    setGame(s);
    saveGame(s);
  };
  const forward = () => {
    const n = L.next(game), v = n.view;
    if (n.phase === "ending") {
      updateMeta({ ...meta, runs: meta.runs + 1, endings: [...new Set([...meta.endings, n.ending.id])], seen: [...new Set([...meta.seen, ...n.seen])] });
      act(n, "great");
    } else if (v?.type === "slot") act(n, { great: "great", good: "good", rest: "page", bad: "bad", sick: "bad" }[v.grade]);
    else act(n, v?.type === "scene" && v.kind === "event" ? "bell" : v?.type === "summary" ? "coin" : "page");
  };
  const mute = () => { const m = { ...meta, muted: !meta.muted }; sound.start(); sound.mute(m.muted); updateMeta(m); };
  const home = () => { setSaved(loadGame()); setGame(null); };
  const begin = (name, parent) => {
    clearGame();
    act(L.newGame({ name, parent, seed: (Math.random() * 2 ** 31) | 0, seenBefore: meta.seen }), "bell");
    if (!meta.runs) setTips(true);
  };

  const season = game ? SEASONS[game.month] : "봄";
  useEffect(() => { sound.season(season); document.body.dataset.season = SEASON_KEY[season]; }, [season]);
  useEffect(() => {
    sound.mute(meta.muted);
    const wake = () => sound.start();
    window.addEventListener("pointerdown", wake); window.addEventListener("keydown", wake);
    return () => { window.removeEventListener("pointerdown", wake); window.removeEventListener("keydown", wake); };
  }, [meta.muted]);
  // 화면이 바뀌면 맨 위부터 읽게 한다
  const viewKey = game ? `${game.month}-${game.phase}-${game.queue.length}-${game.view?.picked ?? ""}` : "title";
  useEffect(() => { window.scrollTo(0, 0); top.current?.querySelector(".sheet")?.scrollTo(0, 0); }, [viewKey]);
  // 숫자 키로 선택지를 고른다
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === "INPUT" || !/^[1-9]$/.test(e.key)) return;
      top.current?.querySelectorAll(".choices button")[e.key - 1]?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!game) return <Title saved={saved} meta={meta} muted={meta.muted} onMute={mute} onContinue={() => { sound.play("page"); setGame(saved); }} onNew={begin} />;
  if (game.phase === "ending") return <Ending s={game} meta={meta} onHome={home} />;
  const v = game.view, tools = <Tools muted={meta.muted} onMute={mute} onHome={home} />;
  return (
    <div className={`game in-${game.phase}`} ref={top}>
      {game.phase === "plan" ? <Plan key={game.month} s={game} act={act} tools={tools} /> : <Hud s={game} tools={tools} />}
      {game.phase !== "plan" && (v.type === "slot" ? <SlotView key={`${game.month}-${v.i}`} s={game} act={act} onNext={forward} />
        : v.type === "scene" ? <SceneView key={viewKey} s={game} act={act} onNext={forward} />
          : <Summary key={viewKey} s={game} onNext={forward} />)}
      {tips && <Tips onClose={() => setTips(false)} />}
    </div>
  );
}
