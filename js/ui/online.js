'use strict';
/* =====================================================================
   UI / ONLINE — 온라인 랭킹 (Cloudflare Worker)
   끝난 게임의 결정 기록을 보내면 서버가 8개월씩 다시 재생해 점수를 확인합니다.
   제출은 사용자가 단추를 눌렀을 때만 합니다 (회사·대표 이름이 공개되므로).
   ===================================================================== */
const Online = (() => {
  const API = 'https://founder-rank.nupar.workers.dev';
  const SUB = 'founder.sub.v1';
  const NAME_OK = /^[0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ .·&\-_'!?]+$/;
  const cache = {};
  let busy = false, bust = 0;

  async function call(method, p, body){
    let r;
    try { r = await fetch(API + p, {method, headers:body ? {'content-type':'application/json'} : {}, body:body ? JSON.stringify(body) : undefined}); }
    catch (e) { throw new Error('랭킹 서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요.'); }
    const d = await r.json().catch(() => ({error:`서버 응답을 읽지 못했습니다 (${r.status})`}));
    if (!r.ok && !d.status) throw new Error(d.error || `서버 오류 ${r.status}`);
    return d;
  }
  const subs = () => Save.ls.get(SUB) || {};
  function setSub(ts, v){
    const s = subs(); s[ts] = Object.assign({}, s[ts], v);
    const keys = Object.keys(s).sort((a, b) => b - a); for (const k of keys.slice(30)) delete s[k];
    Save.ls.set(SUB, s);
  }
  const last = () => Save.ls.get('founder.last.v1');
  const subOf = L => (L ? subs()[L.ts] : null) || null;
  const myIds = () => new Set(Object.values(subs()).filter(s => s.status === 'verified').map(s => s.id));
  /* 검증은 됐지만 0점(파산)이라 순위표에 없는 내 기록 수 */
  const unranked = () => Object.values(subs()).filter(s => s.status === 'verified' && (s.ranked === false || s.score === 0)).length;
  /* 이름에 쓸 수 없는 글자가 있으면 사유를 돌려준다 */
  function nameProblem(p){
    if (!NAME_OK.test(p.name)) return '회사 이름에 쓸 수 없는 글자가 있습니다 (한글·영문·숫자만)';
    if (!NAME_OK.test(p.founder)) return '대표 이름에 쓸 수 없는 글자가 있습니다 (한글·영문·숫자만)';
    return '';
  }
  async function submit(L, onProg){
    if (busy) return null; busy = true;
    try {
      const prev = subOf(L);
      let id = prev && prev.status !== 'rejected' && prev.status !== 'error' ? prev.id : null, st;
      if (!id){
        st = await call('POST', '/submit', {gv:GAME_VERSION, params:L.params, acts:L.acts, score:L.score, ch:L.ch ? L.ch.id : undefined});
        if (st.error && !st.id) throw new Error(st.error);
        id = st.id; setSub(L.ts, {id, status:st.status});
      } else st = {status:'pending'};
      for (let guard = 0; st.status === 'pending' && guard < 60; guard++){
        st = await call('POST', '/verify', {id});
        if (onProg) onProg(st.progress || 0, st.month || 0);
      }
      setSub(L.ts, {id, status:st.status, score:st.score, rank:st.rank, ranked:st.ranked, group:st.group, chTotal:st.chTotal, error:st.error});
      for (const k in cache) delete cache[k];
      bust = Date.now();   // 브라우저가 들고 있는 옛 순위표 응답을 건너뛴다
      return st;
    } catch (e) {
      setSub(L.ts, {status:'error', error:e.message});
      return {status:'error', error:e.message};
    } finally { busy = false; }
  }
  async function top(board, limit){
    const key = board + '|' + (limit || 50), c = cache[key];
    if (c && Date.now() - c.t < 30e3) return c.d;
    const d = await call('GET', `/top?board=${encodeURIComponent(board)}&limit=${limit || 50}${bust ? '&t=' + bust : ''}`);
    cache[key] = {t:Date.now(), d};
    return d;
  }
  /* 공유: 친구가 받은 링크(메신저 미리보기 페이지)와, 그 판의 결정 기록 */
  const shareUrl = id => `${API}/s/${id}`;
  const share = id => call('GET', '/share?id=' + encodeURIComponent(id));
  /* 한국 시간 기준 날짜와 ISO 주 (서버와 같은 계산) */
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  function week(dateStr){
    const d = new Date((dateStr || today()) + 'T00:00:00Z'), day = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - day + 3);
    const y = d.getUTCFullYear(), jan4 = new Date(Date.UTC(y, 0, 4));
    const w = 1 + Math.round(((d - jan4) / 864e5 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
    return `${y}-W${String(w).padStart(2, '0')}`;
  }
  /* 플레이어 수 — 기기마다 무작위 번호 하나를 만들어 두고(이름·IP·계정과 무관), 게임 화면을 보는 동안 4분마다
     「하는 중」 신호를 보낸다. 서버는 번호가 몇 종류였는지(누적)와 최근 5분에 몇 개가 왔는지(지금)만 센다. */
  const DEV = 'founder.dev.v1', DEV_A = 'abcdefghijkmnpqrstuvwxyz23456789';   // 32자 — 바이트 & 31 로 고르게 뽑힌다
  let devMem = null, lastBeat = 0, statsC = null;
  function devId(){
    if (devMem) return devMem;
    let d = Save.ls.get(DEV);
    if (typeof d !== 'string' || !/^[a-z2-9]{16}$/.test(d)){
      const b = new Uint8Array(16); crypto.getRandomValues(b);
      d = Array.from(b, x => DEV_A[x & 31]).join('');
      Save.ls.set(DEV, d);
    }
    return (devMem = d);   // 저장이 막힌 브라우저에서도 이 탭 안에서는 같은 번호
  }
  function beat(){
    const now = Date.now();
    if (now - lastBeat < 4 * 60e3) return;
    lastBeat = now;
    // text/plain: 브라우저의 사전 확인(OPTIONS) 요청 없이 한 번에 — 서버 요청 수를 아낀다
    fetch(API + '/ping', {method:'POST', headers:{'content-type':'text/plain'}, body:JSON.stringify({d:devId()}), keepalive:true}).catch(() => {});
  }
  async function stats(){
    if (statsC && Date.now() - statsC.t < 30e3) return statsC.d;
    const d = await call('GET', '/stats');
    statsC = {t:Date.now(), d};
    return d;
  }
  return {submit, top, last, subOf, myIds, unranked, nameProblem, share, shareUrl, today, week, beat, stats, get busy(){ return busy; }};
})();
