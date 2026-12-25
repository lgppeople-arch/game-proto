import { useEffect, useState } from "react";
import { Pixel, Girl, Icon } from "./Pixel.jsx";
import { ACTIVITIES, STATS } from "./data/activities.js";
import { OUTFITS, WEARS, TOOLS, GIFTS, KEEPSAKES } from "./data/items.js";
import { ITEM_ART } from "./data/artManifest.js";
import * as L from "./logic.js";

const TABS = { closet: "옷장", market: "장터", gift: "선물", keep: "추억", request: "부탁" };

// 옷·장식은 스탠딩을 오려서, 물건 도트가 있으면 도트를, 아직 없으면 Game-icons 아이콘을 보여 준다
export function Thumb({ id }) {
  if (id in OUTFITS || id in WEARS) {
    const file = id === "play" ? "girl-day-smile" : `${id in OUTFITS ? "outfit" : "wear"}-${id}-day`;
    return <i className={`thumb ${id in OUTFITS ? "cloth" : "head"}`} style={{ backgroundImage: `url(./pixel/${file}.png)` }} aria-hidden="true" />;
  }
  if (ITEM_ART.has(id)) {
    return <i className="thumb item" style={{ backgroundImage: `url(./pixel/item-${id}.png)` }} aria-hidden="true" />;
  }
  return <i className="thumb"><Icon name={KEEPSAKES[id]?.icon || TOOLS[id]?.icon || id} /></i>;
}

export function effectText(id) {
  const g = L.GOODS[id];
  if (g.less || g.grow) return [];
  const { chance = {}, check = {} } = g.help, out = [];
  const same = {};
  for (const [act, n] of Object.entries(chance)) (same[n] ||= []).push(ACTIVITIES[act].name);
  for (const [n, names] of Object.entries(same)) out.push(`${names.join(", ")} 성공 +${n}%`);
  for (const [k, n] of Object.entries(check)) out.push(`${STATS[k].name} 도전 +${n}%`);
  return out;
}

export function Bag({ s, act, tab: first, onClose, Effects }) {
  const [tab, setTab] = useState(first);
  const [picked, setPicked] = useState(null);
  const [got, setGot] = useState(null);
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const mine = (goods) => Object.keys(goods).filter((id) => L.owns(s, id));
  const lists = {
    closet: [["옷", mine(OUTFITS)], ["머리 장식", mine(WEARS)], ["살림", mine(TOOLS)]],
    market: [["옷", L.onSale(s, OUTFITS)], ["머리 장식", L.onSale(s, WEARS)], ["살림", L.onSale(s, TOOLS)]],
    gift: [["", Object.keys(GIFTS).filter((id) => L.inSeason(GIFTS[id], s.month))]],
    keep: [["", Object.keys(KEEPSAKES).filter((id) => L.hasKeep(s, id))]],
    request: [],
  }[tab].filter(([, ids]) => ids.length);
  const all = lists.flatMap(([, ids]) => ids);
  const id = got?.id ?? (all.includes(picked) ? picked : tab === "closet" ? s.outfit : all[0]);
  const isWear = id in OUTFITS || id in WEARS;
  const go = (t) => { setTab(t); setPicked(null); setGot(null); };
  const take = (n, sound) => { act(n, sound); setGot(n.got); setPicked(n.got.id); };
  const g = L.GOODS[id] || GIFTS[id] || KEEPSAKES[id];
  // 장터에서 고른 옷은 사기 전에 입혀 본다
  const trying = tab === "market" && isWear && !got;
  const outfit = trying && id in OUTFITS ? id : s.outfit, wear = trying && id in WEARS ? id : s.wear;
  const ask = L.requestOf(s);
  const worn = s.outfit === id || s.wear === id;

  return (
    <div className="bag" role="dialog" aria-modal="true" aria-label={TABS[tab]}>
      <div className="mirror">
        <Pixel name="pm-room-bg" x={0.45} y={0.4} />
        <Girl mood={got ? "smile" : "calm"} outfit={outfit} wear={wear} spanW={290} spanH={431} alt={`${OUTFITS[outfit].name} 차림의 ${s.name}`} />
        {trying && <p className="win">입혀 보는 중</p>}
      </div>
      <section className="win">
        <div className="head">
          <div className="tabs" role="group" aria-label="보관함 종류">
            {Object.entries(TABS).map(([t, name]) => <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>{name}</button>)}
          </div>
          <p className="gold"><Icon name="coin" />{s.gold}G</p>
          <button className="icon" onClick={onClose} aria-label="닫기" autoFocus><Icon name="close" /></button>
        </div>

        {tab === "request" ? (
          <div className="ask">
            {!ask ? <p className="soft">이번 달에는 들어온 부탁이 없어요.</p> : (
              <>
                <h2>{ask.who}</h2>
                <p>“{L.fill(ask.ask, s)}”</p>
                <dl>
                  <div><dt>할 일</dt><dd>이번 달에 {ACTIVITIES[ask.act].name} {ask.n}주 이상 잘 해내기</dd></div>
                  <div><dt>보답</dt><dd>{[ask.gold && `${ask.gold}G`, ask.item && (L.owns(s, ask.item) ? "30G 더" : L.GOODS[ask.item].name), ask.fx && !ask.item && !ask.gold && "고마운 마음"].filter(Boolean).join(", ")}</dd></div>
                </dl>
                <p className="soft">일정에 넣으면 저절로 받아들여져요. 하지 않아도 괜찮아요.</p>
              </>
            )}
            <p className="soft">지금까지 들어준 부탁 {s.helped.length}개</p>
          </div>
        ) : (
          <>
            <div className="goods">
              {lists.map(([title, ids]) => (
                <div key={title}>
                  {title && <h3>{title}</h3>}
                  <div>
                    {ids.map((x) => {
                      const it = L.GOODS[x] || GIFTS[x] || KEEPSAKES[x];
                      return (
                        <button key={x} className="cmd" aria-pressed={id === x} onClick={() => { setPicked(x); setGot(null); }}>
                          <Thumb id={x} />
                          <span><b>{it.name}</b>
                            <small className={(tab === "market" || tab === "gift") && it.price > s.gold ? "down" : ""}>
                              {tab === "closet" ? (s.outfit === x || s.wear === x ? "입고 있다" : x in TOOLS ? "쓰는 중" : "") : tab === "keep" ? "" : `${it.price}G`}
                              {tab === "market" && s.wish === x && <em>갖고 싶은 눈치</em>}
                            </small></span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {!all.length && <p className="soft">{tab === "keep" ? "아직 비어 있어요. 이야기 속의 선택이 물건을 남겨요." : "이번 달 장터의 물건은 모두 가지고 있어요."}</p>}
            </div>
            {id && (
              <div className="about" aria-live="polite">
                <h2>{g.name}</h2>
                {got ? (
                  <>
                    <p>{L.fill(id in GIFTS ? GIFTS[id].say[Math.min(1, got.times)] : g.first, s)}</p>
                    {got.wished && <p className="level">오래 눈여겨보던 것이었다.</p>}
                    <Effects fx={got.fx} />
                  </>
                ) : (
                  <>
                    <p>{L.fill(g.text || g.desc, s)}</p>
                    {id in GIFTS && <Effects fx={Object.entries(g.fx)} />}
                    {isWear && effectText(id).length > 0 && <ul className="fx">{effectText(id).map((t) => <li key={t} className="up">{t}</li>)}</ul>}
                    {tab === "market" && <button className="primary" disabled={s.gold < g.price} onClick={() => take(L.buy(s, id), "coin")}>{s.gold < g.price ? "돈이 모자라요" : `${g.price}G에 산다`}</button>}
                    {tab === "gift" && <button className="primary" disabled={!L.canGive(s) || s.gold < g.price} onClick={() => take(L.giveGift(s, id), "good")}>{!L.canGive(s) ? "선물은 한 달에 하나예요" : s.gold < g.price ? "돈이 모자라요" : `${g.price}G에 사서 건넨다`}</button>}
                    {tab === "closet" && isWear && !(worn && id in OUTFITS) && <button className="primary" onClick={() => act(L.dress(s, id), "tap")}>{worn ? "벗는다" : "입힌다"}</button>}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
