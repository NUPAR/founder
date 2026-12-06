'use strict';
/* =====================================================================
   평행우주의 창업자 — 같은 세상, 같은 조건에서 출발한 "다른 선택을 한 나"
   봇마다 성향(신중함 · 욕심 · 확장 욕구 · 투자 선호 …)이 다르다.
   결정론: 같은 (params, 번호)면 브라우저 · 오프라인 표 계산 어디서나 같은 결과가 나온다.
   K = 게임 코어 묶음 (newGame, act, scoreNow, EV, PROJECTS, …)
   ===================================================================== */
const FounderBot = (() => {
  function mulberry(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(s){ let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++){ h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^ h >>> 16) >>> 0; }
  function niceStep(x){ if (x <= 0) return 0; let p = 1; while (p * 10 <= x) p *= 10; while (p > x) p /= 10; const f = x / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }

  /* 성향: 번호만으로 정해진다 (세상과 무관하게 "그 사람"의 기질) */
  function persona(idx){
    const r = mulberry(hash('persona|' + idx));
    const lerp = (a, b) => a + (b - a) * r();
    const P = {
      caution: r(),                 // 0 무모 ~ 1 신중: 런웨이 기준
      greed: lerp(0.6, 2.2),        // 채용 욕심
      officeAt: lerp(0.5, 1.0),     // 자리가 몇 % 차면 이사하나
      execEager: r(),               // 임원 영입 욕구
      mkt: lerp(0.015, 0.12),       // 현금 대비 광고비
      raiseP: lerp(0.25, 1),        // 투자 받을 수 있을 때 받는 확률
      angelP: r(),
      talentP: r(),
      sellP: r(),                   // 인수 제안이 오면 파는 경향
      ipoP: lerp(0.3, 1),
      grit: r(),                    // 벼랑 끝에서 버티는 의지
      care: r(),                    // 사람 · 체력 관리
      active: r(),                  // 네트워킹 · 대화 · 구주 매각
      kind: 'grow',
    };
    // 모두가 크게 키우려는 건 아니다: 작게 오래 버티는 사람, 거의 손대지 않고 흘려보내는 사람도 있다
    const k = r();
    if (k < 0.05) P.kind = 'idle';
    else if (k < 0.16){
      P.kind = 'life'; P.greed = lerp(0.3, 0.6); P.caution = lerp(0.85, 1); P.officeAt = 1; P.execEager = 0;
      P.mkt = lerp(0.005, 0.025); P.raiseP = 0.1; P.talentP = 0.15; P.angelP = 0.3; P.active = P.active * 0.4;
    }
    return P;
  }

  /* 한 판을 끝까지 둔다. vals[m] = m개월 말의 평가 점수 (끝난 뒤엔 최종 점수, 파산은 0) */
  function run(K, params, idx){
    const P = persona(idx), rnd = mulberry(hash(params.seed + '|bot|' + idx));
    const c = K.newGame(params);
    const vals = [0, K.scoreNow(c)], log = {office:[], execs:[], rounds:[], angel:0, peakHC:0, brink:0};
    const doA = a => K.act(c, a);
    let guard = 0;
    while (!c.over && guard++ < 400){
      decide(K, c, doA, rnd, P, log);
      if (c.over) break;
      if (P.kind !== 'idle') manage(K, c, doA, rnd, P, log);
      const m0 = c.month;
      doA(['end']);
      decide(K, c, doA, rnd, P, log);
      if (c.headcount > log.peakHC) log.peakHC = c.headcount;
      if (c.month > m0 && !c.over) vals[c.month] = K.scoreNow(c);
    }
    const o = c.over || {kind:'time', score:K.scoreNow(c), month:c.month};
    const fin = o.kind === 'bankrupt' ? 0 : o.score;
    for (let m = o.month; m <= K.MAX_MONTHS; m++) vals[m] = fin;
    for (let m = 1; m <= K.MAX_MONTHS; m++) if (vals[m] === undefined) vals[m] = vals[m - 1] || 0;
    return {idx, kind:o.kind, month:o.month, score:fin, vals, log, rounds:c.roundIdx, hc:c.headcount};
  }

  function decide(K, c, doA, rnd, P, log){
    let n = 0;
    while (c.pending.length && !c.over && n++ < 30){
      const p = c.pending[0];
      if (p.k === 'terms'){
        if (!p.offers.length){ doA(['choose', -1]); continue; }
        let best = 0, bv = -1;
        p.offers.forEach((o, i) => { const v = o.pre * (o.pref > 1 ? 0.85 : 1); if (v > bv){ bv = v; best = i; } });
        if (!p.offers[best].neg && rnd() < 0.3 * P.active){ doA(['neg', best]); continue; }
        const r = doA(['choose', best]);
        if (r.ok) log.rounds.push(c.month);
      } else if (p.k === 'angel') doA(['choose', 0]);
      else {
        const ev = K.EV[p.id], cnt = ev.choices(c, p.d).length;
        let pick = Math.floor(rnd() * cnt);
        if (p.id === 'mna' || p.id === 'rivalBid' || p.id === 'ht2') pick = (c.month > 30 && rnd() < P.sellP) ? 1 : 0;
        if (p.id === 'ceoVote') pick = 0;
        if (p.id === 'brink'){ log.brink++; pick = rnd() < 0.35 + 0.6 * P.grit ? Math.floor(rnd() * (cnt - 1)) : cnt - 1; }
        const r = doA(['choose', pick]);
        if (!r.ok) doA(['choose', 0]);
      }
    }
  }

  function manage(K, c, doA, rnd, P, log){
    const I = c.I, e = c.effects(), L = c.last;
    const rw = L ? c.runway() : 99, cash = c.cash + c.treasuryTotal();
    const okRw = 2 + 13 * P.caution;
    // 로드맵
    if (!c.activeProj){
      const avail = K.PROJECTS.filter(p => !c.done[p.id] && (!p.ind || p.ind.includes(c.ind)) && (p.req || []).every(r => c.done[r]));
      avail.sort((a, b) => (b.key ? 1 : 0) - (a.key ? 1 : 0) || K.projCost(c, a) - K.projCost(c, b));
      const gate = I.gate && avail.find(p => p.id === I.gate.proj);
      const pick = gate && rnd() < 0.5 + 0.5 * P.caution ? gate : avail[Math.floor(rnd() * Math.min(4, avail.length))];
      if (pick) doA(['proj', pick.id]);
    }
    doA(['maint', c.debt > 55 ? 50 : c.quality < 45 ? 40 : 25]);
    if (c.crunch !== 1 && rnd() < 0.5) doA(['crunch', 1]);
    // 인력: 신중할수록 런웨이를 보고, 욕심이 클수록 많이 뽑는다
    const flush = c.roundIdx > 0 && L && c.month - (log.rounds[log.rounds.length - 1] || -99) < 6;
    const affordable = rw === Infinity || rw > okRw || (flush && P.caution < 0.4);
    if (affordable && cash > 3e7){
      const g = P.greed;
      const want = {dev:Math.round(Math.max(Math.min(2 + Math.floor(c.month / 3), 4 + c.roundIdx * 4), 1 + c.customers / (I.csCap * 3) + c.roundIdx * 3) * g),
        cs:Math.ceil(c.customers / I.csCap * 0.9), sales:Math.round((I.salesRate >= 10 ? c.roundIdx * 1.5 : c.roundIdx * 3 + 1) * g),
        mkt:Math.ceil(c.totalSpend() / 2.5e7), ops:Math.floor(c.headcount / 15), design:Math.floor(c.staff.dev / 6)};
      for (const k of ['cs', 'dev', 'mkt', 'sales', 'ops', 'design']){
        const need = want[k] - c.staff[k] - c.pipeline[k];
        if (need > 0) doA(['hire', k, Math.min(need, 5)]);
      }
    }
    if (rw < 1 + 4 * P.caution && rw !== Infinity && c.staffTotal > 4 && rnd() < 0.3 + 0.7 * P.caution){
      const k = c.staff.sales > 1 ? 'sales' : c.staff.mkt > 0 ? 'mkt' : 'dev';
      if (c.staff[k] > 1) doA(['fire', k, 1 + Math.floor(c.staff[k] * 0.2 * P.caution)]);
    }
    // 마케팅
    const target = Math.max(0, Math.min(c.mktCapacity() * 1.05, c.cash * (affordable ? P.mkt : P.mkt * 0.3)));
    const setB = (ch, share) => { const mx = K.budgetMax(c, ch), step = Math.max(1e6, niceStep(mx / 100)); doA(['budget', ch, Math.min(mx, Math.round(target * share / step) * step)]); };
    setB('search', 0.45); setB('social', 0.4); setB('content', 0.15);
    if (e.partner) setB('partner', 0.3);
    // 투자
    if (!c.angelDone && c.roundIdx === 0 && c.month >= 3 && c.cash < 3e7 && rnd() < 0.3 + 0.7 * P.angelP){ const r = doA(['angel']); if (r.ok) log.angel = c.month; }
    if (K.canRaise(c) && rnd() < P.raiseP) doA(['raise']);
    if (K.ipoChecks(c).every(x => x[1]) && !c.ipoPrep && c.cash > 1.2e9 && rnd() < P.ipoP) doA(['ipo']);
    // 사무실 · 임원 · 인재 (확장 욕구)
    if (c.office < 4 && c.headcount >= c.seats * P.officeAt && c.cash > K.OFFICES[c.office + 1].cost * (1.1 + 3 * P.caution)){
      const r = doA(['office']); if (r.ok) log.office.push(c.month);
    }
    for (const k of ['cto', 'cfo', 'coo', 'cmo', 'vps', 'cpo']){
      if (!c.execs[k] && c.roundIdx >= K.EXECS[k].req && c.cash > K.EXECS[k].salary * (8 + 50 * (1 - P.execEager)) && rnd() < 0.2 + 0.5 * P.execEager){
        const r = doA(['exec', k]); if (r.ok) log.execs.push(c.month);
      }
    }
    if ((rw > okRw + 3 || rw === Infinity) && c.talents.length < c.slots && c.tpool.length && c.cash > c.tpool[0].salary * 30 && rnd() < 0.15 + 0.4 * P.talentP) doA(['talent', 0]);
    if (c.morale < 35 + 25 * P.care && c.partyCooldown === 0 && c.cash > c.headcount * 3e6) doA(['party']);
    if (c.founder.energy < 20 + 25 * P.care) doA(['vacation']);
    if (c.founder.energy > 60 && rnd() < P.active * 0.5) doA(['talk']);
    if (c.roundIdx >= 1 && c.month % 4 === 0 && rnd() < P.active) doA(['network']);
    if (c.cash > 5e9 && P.active > 0.6) for (const rv of c.rivals) if (K.rivalBuyable(c, rv) && K.rivalValue(c, rv) < c.cash * 0.3) doA(['rivalBuy', rv.id]);
    if (c.roundIdx >= 3 && c.month - c.lastSecondary >= 12 && P.active > 0.5) doA(['secondary']);
  }

  return {run, persona, hash};
})();
if (typeof module !== 'undefined') module.exports = FounderBot;
