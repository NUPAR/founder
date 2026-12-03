'use strict';
/* =====================================================================
   CORE / PEOPLE — 창업자 · 공동창업자 · 핵심 인재 · 이사회
   ===================================================================== */
function personName(r){ return rpick(r, KR_LAST) + rpick(r, KR_FIRST); }

/* ---------- 공동창업자 ---------- */
function initCofounder(c){
  const CF = COFOUNDERS[c.cof]; if (!CF.role) return;
  const r = RNG(c, 'cofounder');
  c.cofounder = {name:personName(r), role:CF.role, rel:75, out:0, left:false, leftM:0, fights:0, hero:0};
  c.holder('cof').name = `${c.cofounder.name} (공동창업자)`;
}
/* 4년 베스팅, 1년 클리프 */
function cofVested(c){ const m = c.month; return m < 12 ? 0 : Math.min(1, m / 48); }

/* ---------- 핵심 인재 ---------- */
function makeTalent(c, r, opt){
  opt = opt || {};
  const role = opt.role || rpick(r, ['dev', 'dev', 'sales', 'mkt', 'design', 'cs', 'ops', 'dev']);
  const trait = opt.trait || rpick(r, TRAIT_KEYS);
  let lvl = opt.lvl || clamp(1 + Math.floor(r() * 3) + (c.roundIdx >= 2 ? 1 : 0) + (c.founder.rep > 60 ? 1 : 0) - (c.roundIdx === 0 && r() < 0.5 ? 1 : 0), 1, 5);
  const salary = Math.round(ROLES[role].salary * (1 + lvl * 0.35) * (trait === 'star' ? 1.3 : 1) / 1e5) * 1e5;
  const equity = lvl >= 3 ? Math.round((0.1 * (lvl - 2) + (trait === 'hustler' ? 0.2 : 0) + (trait === 'star' ? 0.1 : 0)) * 100) / 100 : 0;
  return {id:'t' + (++c.tid), name:opt.name || personName(r), role, trait, lvl, salary, equity,
    loyal:Math.round(55 + r() * 25 + TRAITS[trait].loyal * 10), lead:false, out:0, joined:0, ask:0, origin:opt.origin || ''};
}
function genTalentPool(c){
  const period = Math.floor((c.month - 1) / 3);
  if (c.tperiod === period) return;
  c.tperiod = period;
  const r = RNG(c, 'tpool', period), n = 3;
  c.tpool = [];
  for (let i = 0; i < n; i++) c.tpool.push(makeTalent(c, r));
}
function talentSigning(t){ return t.salary * 2; }

/* ---------- 매달: 창업자 체력 · 공동창업자 · 인재 충성도 ---------- */
function peopleMonth(c){
  const F = c.founder, B = BACKGROUNDS[c.bg], L = c.last, e = c.effects();
  for (const k in F.cd) if (F.cd[k] > 0) F.cd[k]--;
  // 창업자 체력
  let drain = 3 + c.crunch * 2.5 + (c.raising ? 3 : 0) + (c.ipoPrep ? 3 : 0) + (c.overload(e) > 0 ? 2 : 0)
    + (c.cash < c.payroll() * 2 ? 4 : 0) + (F.salary === 0 ? 1 : 0) + (c.pending.length ? 1 : 0);
  if (!c.cofActive) drain *= 1.3;
  if (c.execs.coo) drain -= 1.5;
  if (c.headcount >= 30) drain -= 1;
  const rec = 3 + c.welfare * 0.5 + (B.energy || 0) + (L && L.net > 0 ? 1 : 0);
  F.energy = clamp(F.energy + rec - drain, 0, 100);
  F.lowest = Math.min(F.lowest, F.energy);
  // 평판은 서서히 회귀
  F.rep = clamp(F.rep + (c.brand / 2 - F.rep) * 0.01 + (c.awards ? 0.05 : 0), 0, 100);
  // 공동창업자
  const cf = c.cofounder;
  if (cf && !cf.left){
    if (cf.out > 0) cf.out--;
    let d = 0;
    if (c.crunch === 2) d -= 1.2;
    if (c.morale > 70) d += 0.4; if (c.morale < 40) d -= 0.8;
    if (L && L.revenue > 0 && c.history.length > 1 && L.revenue > c.history[c.history.length - 2].mrr) d += 0.3;
    if (c.founderPct() > 0 && c.holder('cof').shares / c.totalShares() < c.founderPct() * 0.25) d -= 0.3;
    cf.rel = clamp(cf.rel + d, 0, 100);
  }
  // 핵심 인재
  const salaryF = (c.salaryLevel - 1) * 6, moraleF = (c.morale - 60) * 0.04;
  for (const t of c.talents){
    if (t.out > 0) t.out--;
    const T = TRAITS[t.trait];
    let d = salaryF + moraleF - (c.crunch === 2 ? 1.5 : 0) + T.loyal * 0.6 + (t.lead ? 0.3 : 0) + (t.equity > 0 ? 0.3 : 0);
    if (t.trait === 'steady') d = Math.max(d, -0.2);
    t.loyal = clamp(t.loyal + d * 0.5, 0, 100);
  }
  // 충성도가 바닥난 인재는 떠난다
  for (const t of c.talents.slice()){
    if (t.loyal <= 5){ talentLeaves(c, t, 'quit'); note('door', `${t.name}(${ROLES[t.role].label}) 퇴사 — 충성도가 바닥났습니다`, 'bad'); }
  }
}
function talentLeaves(c, t, why, to){
  c.talents = c.talents.filter(x => x !== t);
  c.alumni.push({name:t.name, role:t.role, trait:t.trait, lvl:t.lvl, joined:t.joined, left:c.month, why, to:to || '', lead:t.lead, loyal:t.loyal});
  const where = to ? `${to}로 옮겼다` : '회사를 떠났다';
  story(c, 'people', `${ROLES[t.role].label} ${josa(t.name, '이/가')} ${where}`, t.lvl >= 4 || t.lead ? 2 : 1, 'bad');
}

/* ---------- 이사회 (분기마다) ---------- */
function boardMonth(c){
  const seats = c.investorSeats();
  if (!seats || c.month % 3 !== 0) return null;
  const B = c.board, R = ROUNDS[Math.max(0, c.roundIdx - 1)], g = c.growth3(), rw = c.runway(), L = c.last, e = c.effects();
  const investors = c.holders.filter(h => h.type === 'investor' && h.board && h.shares > 0);
  let growthW = 1, profitW = 1, mood = 0;
  for (const h of investors){ if (h.style === 'growth') growthW += 0.4; else if (h.style === 'profit') profitW += 0.5; else mood += 1.5; }
  const exp = R.expect;
  let d = clamp((g - exp) / exp * 5, -8, 6) * growthW / 1.4;
  if (rw < 6) d -= 5 * profitW / 1.3; else if (rw === Infinity) d += 3 * profitW / 1.3;
  if (L && L.ebitda > 0) d += 1.5 * profitW;
  if (c.quality >= 60) d += 1;
  if (c.founder.salary === 2 && L && L.ebitda < 0) d -= 2;
  if (c.treasury.crypto > Math.max(1e7, c.cash * 0.3)) d -= 4;
  d += (c.founder.rep - 50) / 25 + mood / investors.length;
  if (e.boardCalm && d < 0) d *= 0.6;
  d = Math.round(d * 10) / 10;
  B.conf = clamp(B.conf + d, 0, 100); B.meetings++; B.lowest = Math.min(B.lowest, B.conf);
  const rep = {month:c.month, d, conf:B.conf, g, exp, rw};
  B.last = rep; B.history.push({m:c.month, conf:Math.round(B.conf), d});
  if (B.history.length > 40) B.history.shift();
  return rep;
}
