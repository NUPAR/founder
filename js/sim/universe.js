'use strict';
/* =====================================================================
   평행우주 — 같은 세상 · 같은 조건으로 출발한 "다른 선택을 한 나" 1,000명.
   게임을 시작하면 뒤에서 봇 1,000판을 돌리고(가능하면 Web Worker), 매달 내 순위 · 생존 곡선 · 단신을 만든다.
   운명 모드의 판은 미리 계산한 표(fates.js)와 숫자가 정확히 같다 (같은 봇, 같은 결정론).
   ===================================================================== */
const Universe = (() => {
  const N = 1000, BATCH = 250;
  let U = null, worker = null, noWorker = false, listener = null, lastPing = 0;
  const keyOf = p => [p.seed, p.ind, p.diff, p.bg, p.cof].join('|');
  const botParams = p => ({seed:p.seed, ind:p.ind, diff:p.diff, bg:p.bg, cof:p.cof, name:'평행우주', founder:'김창업', daily:'', fate:p.fate || 0});
  const K = () => ({newGame, act, scoreNow, EV, PROJECTS, projCost, budgetMax, canRaise, ipoChecks, OFFICES, EXECS, rivalBuyable, rivalValue, MAX_MONTHS});

  function ping(force){
    const t = Date.now();
    if (!listener || (!force && t - lastPing < 400)) return;
    lastPing = t; try { listener(); } catch (e) { console.error(e); }
  }
  function take(bots){
    for (const b of bots){ U.bots[b.idx] = b; U.done++; }
    if (U.done >= N){ U.ready = true; U.ms = Date.now() - U.t0; summarize(); ping(true); } else ping(false);
  }
  /* 메인 스레드에서 조금씩 (Worker를 못 쓸 때: file:// 등) */
  function runLocal(tag){
    const k = K(), p = botParams(U.params);
    const step = () => {
      if (!U || U.tag !== tag) return;
      const t = performance.now(), out = [];
      while (U.done + out.length < N && performance.now() - t < 10) out.push(FounderBot.run(k, p, U.done + out.length));
      take(out);
      if (!U.ready) setTimeout(step, 4);
    };
    setTimeout(step, 30);
  }
  function runWorker(tag){
    try {
      if (!worker){ worker = new Worker('js/sim/universe-worker.js'); }
      worker.onmessage = e => { if (!U || e.data.tag !== U.tag) return; take(e.data.bots); };
      worker.onerror = e => { e.preventDefault && e.preventDefault(); worker = null; noWorker = true; if (U && U.tag === tag && !U.ready){ U.bots = new Array(N); U.done = 0; U.mode = 'local'; runLocal(tag); } };
      const p = botParams(U.params);
      for (let f = 0; f < N; f += BATCH) worker.postMessage({tag, params:p, from:f, to:Math.min(N, f + BATCH)});
      return true;
    } catch (e) { worker = null; noWorker = true; return false; }
  }
  function start(params){
    if (U && U.key === keyOf(params)) return;
    if (worker){ worker.terminate(); worker = null; }
    U = {key:keyOf(params), params, bots:new Array(N), done:0, ready:false, tag:Math.random(), t0:Date.now()};
    const viaWorker = !noWorker && typeof Worker !== 'undefined' && /^https?:$/.test(location.protocol);
    if (viaWorker && runWorker(U.tag)) U.mode = 'worker'; else { U.mode = 'local'; runLocal(U.tag); }
  }
  function stop(){ if (worker){ worker.terminate(); worker = null; } U = null; }
  function summarize(){
    const M = MAX_MONTHS, dead = new Array(M + 2).fill(0), exit = new Array(M + 2).fill(0);
    let z = 0, b36 = 0, ex = 0, ipo = 0; const sc = [];
    for (const b of U.bots){
      if (b.score <= 0) z++;
      if (b.kind === 'bankrupt'){ dead[Math.min(M + 1, b.month)]++; if (b.month <= 36) b36++; }
      if (b.kind === 'ipo' || b.kind === 'mna'){ ex++; exit[Math.min(M + 1, b.month)]++; }
      if (b.kind === 'ipo') ipo++;
      sc.push(b.score);
    }
    sc.sort((a, b) => a - b);
    // m개월 차를 시작할 때 살아 있는(파산하지 않은) 곳 · 엑싯한 곳
    const alive = [N], exited = [0];
    for (let m = 1; m <= M + 1; m++){ alive[m] = alive[m - 1] - dead[m - 1 < 0 ? 0 : m - 1]; exited[m] = exited[m - 1] + exit[m - 1 < 0 ? 0 : m - 1]; }
    U.sum = {B:N, z, b36, ex, ipo, med:sc[Math.floor(N / 2)], alive, exited, sorted:sc};
  }
  const mine = c => U && c && U.key === keyOf(c);
  return {
    N, start, stop,
    on(fn){ listener = fn; },
    progress:() => U ? U.done / N : 0,
    ready:c => !!(mine(c) && U.ready),
    running:c => !!(mine(c) && !U.ready),
    ms:() => U && U.ms,
    mode:() => U && U.mode,
    /* 지금 평가 점수로 본 순위 (1 = 맨 위) */
    rank(c, month, value){
      if (!mine(c) || !U.ready) return 0;
      const m = Math.min(MAX_MONTHS, Math.max(1, month)); let above = 0;
      for (const b of U.bots) if (b.vals[m] > value) above++;
      return above + 1;
    },
    finalRank(c, score){
      if (!mine(c) || !U.ready) return 0;
      let above = 0; for (const b of U.bots) if (b.score > score) above++;
      return above + 1;
    },
    sum:c => mine(c) && U.ready ? U.sum : null,
    bots:c => mine(c) && U.ready ? U.bots : null,
  };
})();

/* 표(운명 판)나 평행우주에서 이 판의 출발선 통계 */
function fateStats(c){
  if (c.fate){ const R = fateRow(c.fate, c.diff); if (R) return R; }
  return Universe.sum(c);
}
/* 창간호 예언 — 출발선 통계에서 가장 극적인 문장 하나 */
function prophecy(c){
  const S = fateStats(c); if (!S) return null;
  const pb = S.b36 / S.B, pe = S.ex / S.B, P = v => Math.round(v * 100);
  if (pb >= 0.4) return {k:'doom', p:P(pb), t:`${c.name}, 3년 안에 문 닫는다`, s:`같은 출발선의 평행우주 ${num(S.B)}개 중 ${num(S.b36)}곳이 3년을 넘기지 못했다.`, until:37};
  if (pe >= 0.4) return {k:'star', p:P(pe), t:`${c.name}, 상장·매각까지 간다`, s:`같은 출발선의 평행우주 ${num(S.B)}개 중 ${num(S.ex)}곳이 상장하거나 팔렸다. 기대를 지킬 수 있을까.`};
  return {k:'nobig', p:P(1 - pe), t:`${c.name}, 상장·매각은 없다`, s:`같은 출발선의 평행우주 ${num(S.B)}개 중 상장·매각까지 간 곳은 ${num(S.ex)}곳뿐이다.`};
}
/* 예언의 지금 상태: pending · broken(깼다) · kept(맞았다) */
function prophecyState(c, P){
  P = P || prophecy(c); if (!P) return null;
  const o = c.over, exit = o && (o.kind === 'ipo' || o.kind === 'mna');
  if (P.k === 'doom'){
    if (o && o.kind === 'bankrupt' && o.month < P.until) return 'kept';
    if (c.month >= P.until || exit) return 'broken';
    return o ? 'broken' : 'pending';
  }
  if (P.k === 'nobig'){ if (exit) return 'broken'; return o ? 'kept' : 'pending'; }
  if (exit) return 'kept'; return o ? 'broken' : 'pending';
}
/* 평행우주 단신: 지난달 문을 닫거나 엑싯한 곳에서 한두 줄 */
function universeNews(c, month){
  const bots = Universe.bots(c), S = Universe.sum(c); if (!bots || month < 1) return [];
  const ended = bots.filter(b => b.month === month && b.kind !== 'time');
  const out = [], dead = ended.filter(b => b.kind === 'bankrupt'), ex = ended.filter(b => b.kind === 'ipo' || b.kind === 'mna');
  const yrs = m => { const y = Math.floor((m - 1) / 12), mm = (m - 1) % 12; return (y ? `${y}년 ` : '') + (mm ? `${mm}개월` : y ? '' : '1개월'); };
  if (ex.length){ const b = ex[0]; out.push(['good', `평행우주 #${b.idx + 1} ${b.kind === 'ipo' ? '상장' : '매각'} — 창업 ${yrs(b.month).trim()} 만${ex.length > 1 ? ` (이달 ${ex.length}곳)` : ''}`]); }
  if (dead.length){
    const b = dead.reduce((a, x) => (x.log.office.length + x.log.execs.length > a.log.office.length + a.log.execs.length ? x : a), dead[0]), L = b.log;
    const lastOff = L.office.length ? L.office[L.office.length - 1] : 0;
    const why = lastOff && b.month - lastOff <= 12 ? `${Math.max(1, b.month - lastOff)}개월 전 사무실을 넓혔던 회사였다`
      : L.execs.length >= 3 ? `임원을 ${L.execs.length}명이나 앉혔던 회사였다`
      : L.peakHC >= 25 ? `한때 직원이 ${L.peakHC}명이던 회사였다`
      : !L.rounds.length ? '끝내 투자를 받지 못한 회사였다'
      : L.brink ? '벼랑 끝에서 한 번 살아났던 회사였다' : `${b.month}개월을 버틴 회사였다`;
    out.push(['bad', `평행우주 #${b.idx + 1} 파산 — ${why}.${dead.length > 1 ? ` 이달에만 ${dead.length}곳이 문을 닫았다.` : ''}`]);
  }
  if (S && S.alive[month] >= S.B / 2 && S.alive[month + 1] < S.B / 2) out.unshift(['bad', `평행우주의 절반이 문을 닫았다. 살아 있는 곳 ${num(S.alive[month + 1])}개.`]);
  return out.slice(0, 2);
}
/* 끝난 판의 평행우주 결과 요약 (연대기 · 1면 이미지 · 업적이 함께 쓴다) */
function fateSummary(c){
  const o = c.over, S = o && fateStats(c); if (!S) return null;
  const rank = o.kind === 'bankrupt' ? 0 : Universe.finalRank(c, o.score), R = c.fate ? fateRow(c.fate, c.diff) : null;
  const beat = o.kind === 'bankrupt' ? 0 : R ? fatePct(c.fate, c.diff, o.score) : rank ? Math.round((S.B - rank) / S.B * 1000) / 10 : null;
  const P = prophecy(c), st = P ? prophecyState(c, P) : null;
  const top = rank ? topTxt(rank, S.B) : beat != null && o.kind !== 'bankrupt' ? (Math.round((100 - beat) * 10) / 10) + '%' : '';
  return {S, R, rank, beat, top, P, st};
}
function prophVerdict(P, st){
  if (!P || !st || st === 'pending') return '';
  if (P.k === 'doom') return st === 'broken' ? '3년 안에 문을 닫는다던 예언은 빗나갔다.' : '창간호의 예언대로였다.';
  if (P.k === 'nobig') return st === 'broken' ? '상장·매각은 없다던 예언을 뒤집었다.' : '상장·매각은 없다던 예언은 맞았다.';
  return st === 'kept' ? '업계의 기대대로였다.' : '상장·매각까지 간다던 기대는 이루어지지 않았다.';
}
