'use strict';
/* =====================================================================
   UI / SAVE — 자동 저장. 상태가 아니라 "결정 기록"을 저장하고, 불러올 때 재생합니다.
   같은 값을 연달아 바꾼 기록(가격·예산 등)은 마지막 값 하나로 합칩니다.
   ===================================================================== */
const Save = (() => {
  const KEY = 'founder.save.v1', META = 'founder.meta.v1', REC = 'founder.records.v1', LAST = 'founder.last.v1', UNL = 'founder.unlock.v1';
  let params = null, acts = [], timer = 0, ch = null;   // ch: 받은 도전장 {id, name, founder, score, kind, month}
  let aux = {};                                         // 화면 쪽 설정 (자동 채용 목표 · 길잡이 진도) — 재생 · 랭킹과 무관
  const SETS = {price:1, maint:1, salary:1, welfare:1, crunch:1, fsalary:1};
  const ls = {
    get(k){ try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k){ try { localStorage.removeItem(k); } catch (e) {} },
  };
  function start(p, c){ params = p; acts = []; ch = c || null; aux = {}; flush(null); }
  function adopt(p, a, c, x){ params = p; acts = a.slice(); ch = c || null; aux = x && typeof x === 'object' ? x : {}; }
  function push(a, c){
    const prev = acts[acts.length - 1];
    if (prev && prev[0] === a[0] && (SETS[a[0]] || (a[0] === 'budget' && prev[1] === a[1]))) acts[acts.length - 1] = a;
    else acts.push(a);
    if (a[0] === 'end' || a[0] === 'choose') flush(c); else { clearTimeout(timer); timer = setTimeout(() => flush(c), 400); }
  }
  function flush(c){
    clearTimeout(timer);
    if (!params || (c && c.over)) return;
    ls.set(KEY, {v:GAME_VERSION, params, acts, ch, aux, ts:Date.now()});
    if (c) ls.set(META, {name:c.name, founder:c.founderName, ind:c.ind, diff:c.diff, month:c.month, cash:c.cash, mrr:c.mrr, seed:c.seed, daily:c.daily, ch, ts:Date.now()});
  }
  function read(){ const s = ls.get(KEY); return s && s.params && Array.isArray(s.acts) ? s : null; }
  function meta(){ return read() ? ls.get(META) : null; }
  function clear(){ ls.del(KEY); ls.del(META); params = null; acts = []; ch = null; aux = {}; }
  /* 끝난 게임 — 기록 보관 + 온라인 제출용 결정 기록 */
  function finish(c){
    const o = c.over, recs = ls.get(REC) || [];
    const rec = {score:o.score, name:c.name, founder:c.founderName, ind:c.ind, diff:c.diff, kind:o.kind, month:o.month, seed:c.seed, daily:c.daily, ts:Date.now()};
    recs.push(rec); recs.sort((a, b) => b.score - a.score); ls.set(REC, recs.slice(0, 50));
    ls.set(LAST, {params, acts, ch, score:o.score, ts:Date.now()});
    if (o.kind === 'ipo' || o.kind === 'mna') unlock('firstExit');
    ls.del(KEY); ls.del(META);
    return rec;
  }
  function records(){ return ls.get(REC) || []; }
  function unlocks(){ return ls.get(UNL) || {}; }
  function unlock(k){ const u = unlocks(); if (!u[k]){ u[k] = Date.now(); ls.set(UNL, u); return true; } return false; }
  return {start, adopt, push, flush, read, meta, clear, finish, records, unlocks, unlock, ls, get acts(){ return acts; }, get params(){ return params; }, get ch(){ return ch; }, get aux(){ return aux; }};
})();
