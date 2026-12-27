// 단장 게임(public/basketball.html) 안에서 열렸을 때, 어느 팀의 누가 뛰는지 받아 온다.
// 단독으로 열면 null 이고, 시험판 선수 여섯 명으로 경기한다.
export const FRAME_NAME = 'abl-league';
const inLeague = globalThis.name === FRAME_NAME && globalThis.parent !== globalThis;

export const send = (type, data = {}) => { if (inLeague) globalThis.parent.postMessage({ type, ...data }, '*'); };

const receive = () => new Promise((done) => {
  addEventListener('message', function listen(e) {
    if (e.source !== globalThis.parent || e.data?.type !== 'abl-setup') return;
    removeEventListener('message', listen);
    done(e.data.match);
  });
  send('abl-ready');
});

/** @type {null | {seconds:number, label:string, score:number[], stopperId:number|null, teams:{id:string,name:string,color:string,players:any[]}[]}} */
export const MATCH = globalThis.ABL_MATCH ?? (inLeague ? await receive() : null);
