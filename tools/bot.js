// 헤드리스 봇 — 사람처럼 대충 합리적으로 경영하며 결정 기록(acts)을 만든다.
// 밸런스 점검과 결정론(재생 일치) 테스트에 씁니다.
function mulberry(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function playBot(K, params, opt){
  opt = opt || {};
  const rnd = mulberry(opt.botSeed || 7), style = opt.style || 'normal';
  const c = K.newGame(params), acts = [];
  const doA = a => { const r = K.act(c, a); if (r.ok){ if (acts.length && a[0] === acts[acts.length - 1][0] && ['price', 'maint'].includes(a[0])) acts[acts.length - 1] = a; else acts.push(a); } return r; };
  let guard = 0;
  while (!c.over && guard++ < 5000){
    // 결정 처리
    while (c.pending.length && !c.over){
      const p = c.pending[0];
      if (p.k === 'terms'){
        if (!p.offers.length){ doA(['choose', -1]); continue; }
        let best = 0, bv = -1;
        p.offers.forEach((o, i) => { const v = o.pre * (o.pref > 1 ? 0.85 : 1); if (v > bv){ bv = v; best = i; } });
        if (style !== 'lazy' && !p.offers[best].neg && rnd() < 0.3){ doA(['neg', best]); continue; }
        doA(['choose', best]);
      } else if (p.k === 'angel') doA(['choose', 0]);
      else {
        const ev = K.EV[p.id], n = ev.choices(c, p.d).length;
        let pick = Math.floor(rnd() * n);
        if (p.id === 'mna' || p.id === 'rivalBid' || p.id === 'ht2') pick = (opt.sell && c.month > 40) ? 1 : 0;
        if (p.id === 'ceoVote') pick = 0;
        doA(['choose', pick]);
      }
    }
    if (c.over) break;
    if (style !== 'idle') manage(K, c, doA, rnd, style);
    doA(['end']);
  }
  return {c, acts};
}

function manage(K, c, doA, rnd, style){
  const I = c.I, e = c.effects(), L = c.last;
  const burn = L ? Math.max(1, -L.net) : 2e7, rw = L ? c.runway() : 99;
  // 로드맵
  if (!c.activeProj){
    const avail = K.PROJECTS.filter(p => !c.done[p.id] && (!p.ind || p.ind.includes(c.ind)) && (p.req || []).every(r => c.done[r]));
    avail.sort((a, b) => (b.key ? 1 : 0) - (a.key ? 1 : 0) || K.projCost(c, a) - K.projCost(c, b));
    const gate = I.gate && avail.find(p => p.id === I.gate.proj);
    const pick = gate || avail[Math.floor(rnd() * Math.min(3, avail.length))];
    if (pick) doA(['proj', pick.id]);
  }
  doA(['maint', c.debt > 55 ? 50 : c.quality < 45 ? 40 : 25]);
  if (c.crunch !== 1) doA(['crunch', 1]);
  // 인력
  const cash = c.cash + c.treasuryTotal();
  const affordable = rw > 9 || rw === Infinity;
  if (affordable && cash > 3e7){
    const want = {dev:Math.max(Math.min(2 + Math.floor(c.month / 3), 4 + c.roundIdx * 4), Math.round(1 + c.customers / (I.csCap * 3) + c.roundIdx * 3)),
      cs:Math.ceil(c.customers / I.csCap * 0.9), sales:I.salesRate >= 10 ? Math.round(c.roundIdx * 1.5) : Math.round(c.roundIdx * 3 + 1),
      mkt:Math.ceil(c.totalSpend() / 2.5e7), ops:Math.floor(c.headcount / 15), design:Math.floor(c.staff.dev / 6)};
    for (const k of ['cs', 'dev', 'mkt', 'sales', 'ops', 'design']){
      const need = want[k] - c.staff[k] - c.pipeline[k];
      if (need > 0) doA(['hire', k, Math.min(need, 5)]);
    }
  }
  if (rw < 3 && rw !== Infinity && c.staffTotal > 4){ const k = c.staff.sales > 1 ? 'sales' : 'mkt'; if (c.staff[k] > 0) doA(['fire', k, 1]); }
  // 마케팅
  const target = Math.max(0, Math.min(c.mktCapacity() * 1.05, (c.cash) * (affordable ? 0.06 : 0.02)));
  for (const ch of ['search', 'social']){
    const mx = K.budgetMax(c, ch), step = Math.max(1e6, niceStepJS(mx / 100));
    doA(['budget', ch, Math.min(mx, Math.round(target * (ch === 'search' ? 0.45 : 0.4) / step) * step)]);
  }
  { const mx = K.budgetMax(c, 'content'), step = Math.max(1e6, niceStepJS(mx / 100)); doA(['budget', 'content', Math.min(mx, Math.round(target * 0.15 / step) * step)]); }
  if (e.partner){ const mx = K.budgetMax(c, 'partner'), step = Math.max(1e6, niceStepJS(mx / 100)); doA(['budget', 'partner', Math.min(mx, Math.round(target * 0.3 / step) * step)]); }
  // 투자
  if (!c.angelDone && c.roundIdx === 0 && c.month >= 3 && c.cash < 3e7) doA(['angel']);
  if (K.canRaise(c)) doA(['raise']);
  if (K.ipoChecks(c).every(x => x[1]) && !c.ipoPrep && c.cash > 1.2e9) doA(['ipo']);
  // 사무실 · 임원 · 인재
  if (c.headcount >= c.seats - 1 && c.office < 4 && c.cash > K.OFFICES[c.office + 1].cost * 3) doA(['office']);
  for (const k of ['cto', 'cfo', 'coo', 'cmo', 'vps', 'cpo']) if (!c.execs[k] && c.roundIdx >= K.EXECS[k].req && c.cash > K.EXECS[k].salary * 40) doA(['exec', k]);
  if (!process.env.NOTAL && (rw > 14 || rw === Infinity) && c.talents.length < c.slots && c.tpool.length && c.cash > c.tpool[0].salary * 30) doA(['talent', 0]);
  if (c.morale < 50 && c.partyCooldown === 0 && c.cash > c.headcount * 3e6) doA(['party']);
  if (c.founder.energy < 35) doA(['vacation']);
  if (c.founder.energy > 60 && style === 'active') doA(['talk']);
  if (c.roundIdx >= 1 && c.month % 4 === 0 && style === 'active') doA(['network']);
  if (c.cash > 5e9 && style === 'active') for (const rv of c.rivals) if (K.rivalBuyable(c, rv) && K.rivalValue(c, rv) < c.cash * 0.3) doA(['rivalBuy', rv.id]);
  if (c.roundIdx >= 3 && c.month - c.lastSecondary >= 12 && style === 'active') doA(['secondary']);
}
function niceStepJS(x){ if (x <= 0) return 0; let p = 1; while (p * 10 <= x) p *= 10; while (p > x) p /= 10; const f = x / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }

module.exports = {playBot};
