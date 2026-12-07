'use strict';
/* =====================================================================
   CORE / COMPANY — 회사 상태와 월간 시뮬레이션
   ===================================================================== */

/* 한 번의 행동·월 마감이 만든 알림을 모아 UI에 넘긴다 (서버에서는 버려짐) */
let OUT = null;
function resetOut(){ OUT = {notes:[], notices:[], cues:[], miles:[]}; return OUT; }
resetOut();
function note(icon, text, tone){ OUT.notes.push({icon, text, tone:tone || ''}); }
function cue(name){ OUT.cues.push(name); }
function story(c, k, t, w, tone){ c.story.push({m:c.month, k, t, w:w || 1, tone:tone || ''}); }
function rnews(c, rid, t, tone){ c.rnews.push({m:c.month, rid, t, tone:tone || ''}); if (c.rnews.length > 60) c.rnews.shift(); note('swords', t, tone); }
/* months 개월 동안 유지되는 일시 효과. 다음 달부터 적용하려면 from = 1 */
function addMod(c, key, v, months, from){ c.mods.push({key, v, until:c.month + (from || 0) + months - 1}); }

class Company {
  constructor(o){
    const D = DIFFS[o.diff], B = BACKGROUNDS[o.bg], CF = COFOUNDERS[o.cof], I = IND[o.ind];
    this.v = GAME_VERSION; this.seed = o.seed; this.ind = o.ind; this.diff = o.diff; this.bg = o.bg; this.cof = o.cof;
    this.daily = o.daily || ''; this.fate = o.fate || 0; this.name = o.name; this.founderName = o.founder;
    Company.hidden(this);
    this.month = 1;
    this.cash = Math.round(START_CASH * D.cash * B.cash); this.personal = 0;
    const z = () => ({dev:0, sales:0, mkt:0, cs:0, ops:0, design:0});
    this.staff = z(); this.staff.dev = 1;
    this.ramp = {dev:1, sales:1, mkt:1, cs:1, ops:1, design:1};
    this.pipeline = z(); this.hiredThisMonth = 0;
    this.execs = {}; this.salaryLevel = 1; this.welfare = 0; this.crunch = 1; this.maintPct = 30;
    this.office = 0; this.price = I.price; this.customers = 3;
    this.quality = 22 + B.quality; this.debt = 8; this.brand = 3 + B.brand; this.morale = 78; this.contentStock = 0; this.pmf = 8;
    this.budgets = {search:0, social:0, content:0, pr:0, partner:0};
    this.done = {}; this.repCount = {}; this.activeProj = null; this.projProgress = {};
    this.loans = {policy:0, bank:0, venture:0};
    this.treasury = {deposit:0, bond:0, index:0, growth:0, crypto:0};
    this.trBasis = {deposit:0, bond:0, index:0, growth:0, crypto:0};
    this.hid = 0;
    this.holders = [
      {id:'founder', name:'창업자 (나)', type:'founder', shares:1e7 * (1 - CF.equity)},
      {id:'pool', name:'스톡옵션 풀 (미부여)', type:'pool', shares:0},
    ];
    if (CF.equity > 0) this.holders.push({id:'cof', name:'공동창업자', type:'cofounder', shares:1e7 * CF.equity});
    this.roundIdx = 0; this.angelDone = false; this.rounds = []; this.lastRoundMonth = -99;
    this.raising = null; this.raiseCooldown = 0; this.ipoPrep = null; this.totalRaised = 0;
    this.lastSecondary = -99; this.lossCarry = 0;
    this.founder = {energy:85, rep:B.rep, salary:0, cd:{vac:0, talk:0, net:0, mentor:0}, netBoost:0, lowest:85, vacations:0, talks:0};
    this.cofounder = null; this.talents = []; this.alumni = []; this.tpool = []; this.tperiod = -1; this.tid = 0;
    this.rivals = [];
    this.board = {conf:70 + (o.bg === 'consult' ? 10 : 0), meetings:0, warned:0, vote:0, lowest:100, history:[]};
    this.pending = []; this.story = []; this.rnews = []; this.chains = {}; this.over = null;
    this.flags = {minRunway:99, minRunwayM:0, layoffs:0, bigLayoff:0, crises:0, firstPaid:0, wars:0, rivalsBought:[], covered:0, pivots:0};
    this.history = []; this.last = null; this.prevLast = null;
    this.milestones = {}; this.buildLog = []; this.mods = []; this.bonus = {tam:1, dev:1};
    this.partyCooldown = 0; this.awards = 0; this.lastEvents = {};
    this.peak = {mrr:0, headcount:1, customers:3, val:0};
    this.targets = []; this.targetsPeriod = -1;
    this.cards = []; this.cardLog = []; this.cardN = 0; this.cardLast = 0; this.nem = null;   // 경영 원칙 카드 · 숙적
  }
  /* 저장되지 않는 값: 시드로 다시 만드는 세계 · 계산 캐시 */
  static hidden(c){
    Object.defineProperty(c, 'W', {value:buildWorld(c.seed), writable:true, enumerable:false, configurable:true});
    Object.defineProperty(c, '_ek', {value:'', writable:true, enumerable:false, configurable:true});
    Object.defineProperty(c, '_ec', {value:null, writable:true, enumerable:false, configurable:true});
  }
  /* JSON으로 저장한 상태에서 되살린다 (서버의 나눠 검증용) */
  static restore(obj){
    const c = Object.create(Company.prototype);
    Object.assign(c, obj); Company.hidden(c);
    return c;
  }
  get I(){ return IND[this.ind]; }
  get Wm(){ return this.W[clamp(this.month, 1, this.W.length - 1)]; }
  get staffTotal(){ let s = 0; for (const k of ROLE_KEYS) s += this.staff[k]; return s; }
  get execCount(){ return Object.keys(this.execs).length; }
  get cofActive(){ return !!(this.cofounder && !this.cofounder.left); }
  get headcount(){ return this.staffTotal + this.execCount + this.talents.length + (this.cofActive ? 1 : 0); }
  get seats(){ return OFFICES[this.office].seats; }
  get slots(){ return OFFICES[this.office].slots; }
  get mrr(){ return this.customers * this.price * this.effects().arpu; }
  has(id){ return !!this.done[id]; }
  log(t, key){ this.buildLog.push({m:this.month, t, key:!!key}); }

  /* 효과 계산은 자주 불리므로, 효과를 바꾸는 값들이 그대로면 직전 결과를 재사용한다 */
  effects(){
    const cf = this.cofounder;
    let n = 0; for (const k in this.done) n++;
    let x = 0; for (const k in this.execs) x++;
    const key = this.month + '|' + n + '|' + this.mods.length + '|' + x + '|' + (cf && !cf.left && cf.out <= 0 ? 1 : 0) + '|' + this.bonus.tam + '|' + this.bonus.dev + '|' + (this.cards || []).join(',');
    if (this._ek === key) return this._ec;
    const e = this._effects();
    this._ek = key; this._ec = e;
    return e;
  }
  _effects(){
    const I = this.I;
    const e = {conv:1, churn:1, churnAdd:0, viral:1, arpu:1, tam:this.bonus.tam, unitCost:1, fee:I.fee, mktEff:1, salesMult:1,
      devMult:this.bonus.dev * BACKGROUNDS[this.bg].dev, debtGen:1, priceTol:1, partner:false, security:false, morale:0, attr:1,
      csEff:1, opsBonus:0, designMult:1, decay:1, multBonus:1, outage:1, raiseFast:false, boardCalm:false, licensed:false,
      certified:false, fraudShield:false, gachaSafe:false, aiReady:false, pmfAdd:0};
    for (const id in this.done){ const p = PROJ[id]; if (p && p.apply) p.apply(e); }
    cardEffects(this, e);
    const X = this.execs;
    if (X.cto){ e.devMult *= 1.3; e.debtGen *= 0.7; }
    if (X.cpo){ e.conv *= 1.1; e.pmfAdd += 8; }
    if (X.vps) e.salesMult *= 1.3;
    const cf = this.cofounder;
    if (cf && !cf.left && cf.out <= 0){ if (cf.role === 'dev') e.devMult *= 1.12; else if (cf.role === 'sales') e.salesMult *= 1.15; else e.conv *= 1.06; }
    for (const m of this.mods){
      if (m.until < this.month) continue;
      if (m.key === 'churnAdd' || m.key === 'morale' || m.key === 'pmfAdd') e[m.key] += m.v; else e[m.key] *= m.v;
    }
    const g = I.gate;
    if (g){ if (g.tam && !e.licensed) e.tam *= g.tam; if (g.conv && !e.certified) e.conv *= g.conv; }
    if (this.Wm.ai){ if (e.aiReady){ e.multBonus *= 1.15; e.conv *= 1.05; } else e.conv *= 0.96; }
    return e;
  }
  /* 핵심 인재 · 공동창업자가 더해주는 몫 */
  tfx(){
    const add = {dev:0, sales:0, mkt:0, cs:0, ops:0, design:0}, mul = {dev:1, sales:1, mkt:1, cs:1, ops:1, design:1};
    const rampMul = {dev:1, sales:1, mkt:1, cs:1, ops:1, design:1};
    let brand = 0, hire = 0, morale = 0;
    for (const t of this.talents){
      if (t.out > 0) continue;
      let a = t.lvl * 1.2;
      if (t.trait === 'genius') a *= 1.8; else if (t.trait === 'hustler') a *= 1.4;
      add[t.role] += a;
      if (t.lead) mul[t.role] *= 1.1;
      if (t.trait === 'leader'){ mul[t.role] *= 1.12; morale += 3; }
      else if (t.trait === 'star'){ brand += 0.4; hire += 2; }
      else if (t.trait === 'mentor') rampMul[t.role] = 1.6;
    }
    const cf = this.cofounder;
    if (cf && !cf.left && cf.out <= 0) add[cf.role] += cf.role === 'design' ? 2 : 3;
    return {add, mul, rampMul, brand, hire, morale};
  }
  eff(k, tf){ tf = tf || this.tfx(); return (this.staff[k] * this.ramp[k] + tf.add[k]) * tf.mul[k]; }
  designRatio(tf, e){
    const d = this.eff('design', tf), v = this.eff('dev', tf);
    return clamp(clamp(d * 6 / Math.max(6, v), 0, 1) * e.designMult, 0, 1.3);
  }
  payroll(){
    let p = 0; for (const k of ROLE_KEYS) p += ROLES[k].salary * this.staff[k];
    p *= this.salaryLevel;
    for (const k in this.execs) p += EXECS[k].salary;
    for (const t of this.talents) p += t.salary;
    p *= cardFx(this).pay;
    const fs = FOUNDER_SALARY[this.founder.salary].v;
    p += fs; if (this.cofActive) p += fs;
    return p;
  }
  overload(e, tf){
    e = e || this.effects();
    return Math.max(0, Math.round(this.headcount - 10 - this.eff('ops', tf) * 12 - (this.execs.coo ? 40 : 0) - e.opsBonus));
  }
  productivity(e, tf){
    const base = 0.55 + this.morale / 100 * 0.6, crowd = this.headcount > this.seats ? 0.7 : 1;
    const en = this.founder.energy, fe = en < 35 ? 0.85 + en / 35 * 0.15 : 1;
    return base * crowd * fe / (1 + this.overload(e, tf) * 0.012);
  }
  busy(){ return (this.raising || this.ipoPrep) ? (this.execs.cfo ? 0.94 : 0.88) : 1; }
  devPoints(e, tf){
    e = e || this.effects(); tf = tf || this.tfx();
    return this.eff('dev', tf) * 10 * this.productivity(e, tf) * e.devMult * [0.85, 1, 1.3][this.crunch] * (1 - this.debt / 250) * this.busy();
  }
  mktCapacity(e, tf){ tf = tf || this.tfx(); return (5e6 + this.eff('mkt', tf) * 2.5e7 * this.productivity(e, tf)) * (this.execs.cmo ? 1.6 : 1); }
  spend(ch, e){ if (ch === 'partner' && !(e || this.effects()).partner) return 0; return this.budgets[ch]; }
  totalSpend(e){ e = e || this.effects(); let s = 0; for (const ch of CHANNELS) s += this.spend(ch.id, e); return s; }
  debtTotal(){ return this.loans.policy + this.loans.bank + this.loans.venture; }
  treasuryTotal(){ let s = 0; for (const k in this.treasury) s += this.treasury[k]; return s; }
  hireCapacity(){
    const tf = this.tfx();
    return Math.max(0, 2 + this.staff.ops * 2 + Math.floor(this.brand / 15) + (this.execs.coo ? 5 : 0) + (this.roundIdx >= 2 ? 3 : 0)
      + Math.floor(this.founder.rep / 25) + tf.hire + cardFx(this).hire - this.hiredThisMonth);
  }
  burnEstimate(){ const f = cardFx(this); return -(this.payroll() * 1.1 + OFFICES[this.office].rent * f.rent + 3e6 * f.other + f.fixed + this.totalSpend()); }
  runway(){
    const net = this.last ? this.last.net : this.burnEstimate();
    if (net >= 0) return Infinity;
    return Math.max(0, this.cash + this.treasuryTotal()) / -net;
  }
  growth3(){
    const h = this.history; if (h.length < 2) return 0;
    const n = h.length, k = Math.min(3, n - 1);
    return DM.pow(Math.max(1e6, h[n - 1].mrr) / Math.max(1e6, h[n - 1 - k].mrr), 1 / k) - 1;
  }
  valMultiple(){
    const e = this.effects(), g = this.growth3(), gf = clamp(1 + g * 8, 0.5, 2.6), qf = 0.75 + this.quality / 250 + this.brand / 400;
    const L = this.last, margin = L && L.revenue > 0 ? L.ebitda / L.revenue : -1;
    const pf = margin > 0.1 ? 1.2 : margin > 0 ? 1.08 : 1, cl = this.Wm.climate;
    return {total:this.I.multiple * gf * qf * pf * cl * e.multBonus, base:this.I.multiple, gf, qf, pf, cl, tech:e.multBonus};
  }
  valuation(){
    const base = 2e8 + this.staff.dev * 4e7 + this.quality * 1e7;
    return Math.max(base, this.mrr * 12 * this.valMultiple().total + base + this.cash + this.treasuryTotal() - this.debtTotal());
  }
  /* ----- 지분 ----- */
  totalShares(){ let s = 0; for (const h of this.holders) s += h.shares; return s; }
  holder(id){ return this.holders.find(h => h.id === id); }
  founderPct(){ return this.holder('founder').shares / this.totalShares(); }
  poolPct(){ return this.holder('pool').shares / this.totalShares(); }
  investorSeats(){ return this.holders.filter(h => h.type === 'investor' && h.board && h.shares > 0).length; }
  founderSeats(){ return 1 + (this.cofActive ? 1 : 0); }
  topUpPool(target){
    if (!target) return; const pool = this.holder('pool'), total = this.totalShares();
    const need = (target * total - pool.shares) / (1 - target);
    if (need > 0) pool.shares += need;
  }
  issue(name, roundName, pre, amount, pref, board, style){
    const price = pre / this.totalShares();
    this.holders.push({id:'h' + (++this.hid), name, round:roundName, type:'investor', shares:amount / price, invested:amount, pref, board, style:style || 'friendly'});
    this.cash += amount; this.totalRaised += amount;
  }
  grantEquity(name, type, pctOfCompany){
    const total = this.totalShares(), need = total * pctOfCompany / 100, pool = this.holder('pool');
    const fromPool = Math.min(pool.shares, need); pool.shares -= fromPool;
    const extra = need - fromPool;
    const shares = fromPool + (extra > 0 ? extra * total / (total - extra) : 0);
    let h = this.holders.find(x => x.name === name && x.type === type);
    if (!h){ h = {id:'h' + (++this.hid), name, type, shares:0}; this.holders.push(h); }
    h.shares += shares;
    return h;
  }
  waterfall(price){
    let conv = this.holders.filter(h => h.type !== 'pool' && h.shares > 0); const prefTakers = [];
    for (let loop = 0; loop < 20; loop++){
      let prefSum = 0; for (const h of prefTakers) prefSum += h.invested * h.pref;
      const rest = Math.max(0, price - prefSum); let sh = 0; for (const h of conv) sh += h.shares;
      const t = conv.find(h => h.type === 'investor' && h.invested * h.pref > rest * h.shares / sh);
      if (!t) break; prefTakers.push(t); conv = conv.filter(h => h !== t);
    }
    const out = {}; let rem = price;
    for (const h of prefTakers){ const p = Math.min(rem, h.invested * h.pref); out[h.id] = p; rem -= p; }
    let sh = 0; for (const h of conv) sh += h.shares;
    for (const h of conv) out[h.id] = rem * h.shares / sh;
    return out;
  }

  /* ----- 월 마감 시뮬레이션 ----- */
  simulateMonth(){
    const I = this.I, m = this.month, W = this.Wm, r = RNG(this, 'sim', m), notes = [];
    const nz = () => clamp(1 + 0.12 * gauss(r), 0.6, 1.4);
    let tf = this.tfx(), arrived = 0;
    for (const k of ROLE_KEYS){
      const p = this.pipeline[k]; if (!p) continue;
      const n = this.staff[k], start = Math.min(1, 0.3 * tf.rampMul[k]);
      this.ramp[k] = (this.ramp[k] * n + start * p) / (n + p);
      this.staff[k] += p; this.pipeline[k] = 0; arrived += p;
    }
    if (arrived) notes.push({icon:'user', text:`신규 입사 ${arrived}명`, tone:'good'});
    this.hiredThisMonth = 0;
    const e = this.effects(); tf = this.tfx();
    const prod = this.productivity(e, tf);

    // 개발
    const dev = this.devPoints(e, tf), maint = dev * this.maintPct / 100; let road = dev - maint;
    let qGain = maint / (maint + 40) * 6 * (1 - this.quality / 105), projDone = null;
    if (this.activeProj){
      const p = PROJ[this.activeProj], cost = projCost(this, p);
      this.projProgress[p.id] = (this.projProgress[p.id] || 0) + road;
      if (this.projProgress[p.id] >= cost){
        if (p.rep){ this.repCount[p.id] = (this.repCount[p.id] || 0) + 1; this.projProgress[p.id] = 0; }
        else this.done[p.id] = m;
        projDone = p; this.activeProj = null;
        if (p.onDone) p.onDone(this);
        this.log(`${p.name} 완료`, p.key);
        if (p.key) story(this, 'proj', p.id, 1);
      }
    } else { qGain += road / (road + 60) * 3 * (1 - this.quality / 105); road *= 0.3; }
    this.quality = clamp(this.quality + qGain - 0.7 - this.debt * 0.025 - I.decay * e.decay, 0, 100);
    this.debt = clamp(this.debt + road * 0.05 * e.debtGen * [0.8, 1, 1.6][this.crunch] - maint * 0.12 + 0.3, 0, 100);

    // 수요
    const tam = I.tam * e.tam, comp = competition(this, e);
    const sat = Math.max(0, 1 - (this.customers + comp.rivalCust * 0.7) / tam);
    const priceF = clamp(DM.pow(I.market * e.priceTol / this.price, I.elasticity), 0.12, 2.5);
    const qualF = 0.35 + this.quality / 100 * 1.1, brandF = 0.85 + this.brand / 100 * 0.5;
    const dr = this.designRatio(tf, e), designF = 1 + 0.22 * dr;
    const pmfF = 0.75 + 0.25 * Math.min(1, this.pmf / 40);
    const conv = qualF * priceF * brandF * W.econ * e.conv * sat * comp.comp * designF;
    const cap = this.mktCapacity(e, tf), spendTot = this.totalSpend(e);
    const mEff = (spendTot <= cap ? 1 : Math.sqrt(cap / spendTot)) * e.mktEff * pmfF;
    const chan = {};
    for (const ch of ['search', 'social', 'partner']){
      const Bd = this.spend(ch, e);
      chan[ch] = Bd > 0 ? Bd / (I.cac[ch] * (1 + Bd / (I.capB[ch] * e.tam))) * mEff * conv * nz() : 0;
    }
    this.contentStock = this.contentStock * 0.97 + this.budgets.content / 1e7 * mEff;
    chan.content = this.contentStock * I.contentYield * conv * nz();
    chan.pr = this.budgets.pr > 0 ? this.budgets.pr / (I.cac.social * 4) * mEff * conv * nz() : 0;
    const B = BACKGROUNDS[this.bg], en = this.founder.energy;
    const founderHustle = I.salesRate * 0.9 * Math.max(0, 1 - this.headcount / 25) * B.hustle * (en < 30 ? 0.6 : 1);
    chan.sales = (this.eff('sales', tf) * I.salesRate * prod * e.salesMult + founderHustle) * this.busy() * Math.sqrt(qualF * priceF) * sat * W.econ * comp.comp * nz();
    chan.organic = I.organic * (0.3 + this.brand / 25) * conv * nz();
    chan.viral = this.customers * I.viral * e.viral * (this.quality / 60) * sat * (0.5 + this.pmf / 100) * nz();
    let newC = 0; for (const k in chan){ chan[k] = Math.max(0, chan[k]); newC += chan[k]; }
    newC = Math.round(newC);
    this.brand = clamp(this.brand + this.budgets.pr / I.prCost * mEff * (1 - this.brand / 110)
      + this.eff('mkt', tf) * 0.25 * prod * (1 - this.brand / 110) + (this.quality > 70 ? 0.3 : 0) + tf.brand + cardFx(this).brand - this.brand * 0.025, 0, 100);

    // 이탈
    const needCS = this.customers / (I.csCap * e.csEff);
    const gap = needCS > 0.3 ? Math.max(0, needCS - this.eff('cs', tf) * prod) / Math.max(1, needCS) : 0;
    const over = Math.max(0, this.price / (I.market * e.priceTol) - 1);
    let churn = I.churn * e.churn * (1.35 - this.quality / 100 * 0.7) * (1 - 0.07 * dr) + gap * 0.05 + over * 0.06
      + this.debt / 100 * 0.012 + e.churnAdd + comp.churnAdd + (W.econ < 0.95 ? 0.003 : 0);
    churn = clamp(churn, 0.004, 0.5);
    const lost = Math.round(this.customers * churn);
    if (gap > 0.25) notes.push({icon:'headset', text:`고객지원 인력 부족 — 이탈률 +${(gap * 5).toFixed(1)}%p`, tone:'bad'});
    this.customers = Math.max(0, this.customers + newC - lost);

    // PMF
    const organicShare = newC > 0 ? (chan.organic + chan.viral + chan.sales * 0.5) / newC : 0;
    const pmfT = clamp(18 + this.quality * 0.55 + clamp((I.churn - churn) / I.churn * 40, -25, 22) + Math.min(10, this.brand / 6)
      + dr * 8 + e.pmfAdd + organicShare * 8 - over * 20, 0, 100);
    this.pmf = clamp(this.pmf + (pmfT - this.pmf) * 0.18, 0, 100);

    // 손익
    const revenue = this.customers * this.price * e.arpu, fees = revenue * e.fee;
    const unit = I.unitCost * e.unitCost * (1 - Math.min(0.3, DM.log10(this.customers + 1) * 0.035));
    const cogs = this.customers * unit, gross = revenue - fees - cogs;
    const payroll = this.payroll() * 1.1, hc = this.headcount;
    const CF = cardFx(this);
    const welfare = hc * [0, 3e5, 8e5][this.welfare], other = (3e6 + hc * 4e5) * CF.other + CF.fixed, rent = OFFICES[this.office].rent * CF.rent;
    const ebitda = gross - payroll - welfare - other - rent - spendTot;
    let interest = 0; for (const l of LOANS) interest += this.loans[l.id] * l.rate * (W.rates ? 1.3 : 1) * (l.id === 'policy' ? 1 : CF.loanRate) / 12;
    const pretax = ebitda - interest; let tax = 0;
    if (pretax > 0){ const use = Math.min(this.lossCarry, pretax); this.lossCarry -= use; tax = (pretax - use) * 0.2; }
    else this.lossCarry += -pretax;
    const net = pretax - tax;
    this.cash += net;
    this.personal += FOUNDER_SALARY[this.founder.salary].v * 0.4;

    // 자산 운용
    let trGain = 0;
    for (const a of ASSETS){
      const b = this.treasury[a.id]; if (b <= 0) continue;
      const g = b * (W.ret[a.id] + (this.execs.cfo && a.id !== 'crypto' ? 0.0008 : 0));
      this.treasury[a.id] = b + g; trGain += g;
    }

    // 사기 · 퇴사
    const prevMrr = this.history.length ? this.history[this.history.length - 1].mrr : 0;
    let target = 62 + (this.salaryLevel - 1) * 55 + [0, 6, 12][this.welfare] + (this.execs.coo ? 5 : 0) + [4, 0, -14][this.crunch] + e.morale + tf.morale;
    if (this.founder.energy < 25) target -= 5;
    if (hc > this.seats){ target -= 18; notes.push({icon:'seat', text:'사무실이 비좁습니다 — 사기와 생산성 하락', tone:'bad'}); }
    if (this.cash < this.payroll() * 2){ target -= 15; notes.push({icon:'alert', text:'월급 지급이 불안합니다 — 사기 하락', tone:'bad'}); }
    if (prevMrr > 0 && revenue / prevMrr > 1.05) target += 5;
    this.morale = clamp(this.morale + (target - this.morale) * 0.25, 0, 100);
    for (const k of ROLE_KEYS) this.ramp[k] += (1 - this.ramp[k]) * 0.35 * tf.rampMul[k];
    for (const k of ROLE_KEYS) this.ramp[k] = Math.min(1, this.ramp[k]);
    const rate = (0.008 + Math.max(0, 55 - this.morale) / 100 * 0.25) * e.attr;
    let quits = Math.floor(this.staffTotal * rate + r()); const quitRoles = [];
    while (quits > 0 && this.staffTotal > 1){
      let t = r() * this.staffTotal;
      for (const k of ROLE_KEYS){ if ((t -= this.staff[k]) < 0){ this.staff[k]--; quitRoles.push(k); break; } }
      quits--;
    }
    if (quitRoles.length){
      const roles = []; for (const k of quitRoles) if (!roles.includes(k)) roles.push(k);
      notes.push({icon:'door', text:`${quitRoles.length}명 퇴사 (${roles.map(k => ROLES[k].label).join(', ')})`, tone:quitRoles.length > 1 ? 'bad' : ''});
    }

    this.mods = this.mods.filter(x => x.until > m);
    if (this.partyCooldown > 0) this.partyCooldown--;
    if (this.raiseCooldown > 0) this.raiseCooldown--;
    this.prevLast = this.last;
    this.last = {revenue, fees, cogs, gross, payroll, welfare, other, rent, mkt:spendTot, ebitda, interest, tax, net,
      newC, lost, churn, chan, mEff, cap, spendTot, dev, maint, road, gap, prod, trGain, conv, priceF, notes, projDone, quitRoles,
      comp:comp.comp, sat, pmfT, dr};
    rivalsMonth(this, e);
    const val = this.valuation();
    this.history.push({month:m, mrr:revenue, customers:this.customers, cash:this.cash, ebitda, net, newC, lost, val, pmf:this.pmf,
      share:this.customers / tam, rivals:this.rivals.map(rv => rv.alive && rv.entered ? Math.round(rv.cust) : 0)});
    this.peak.mrr = Math.max(this.peak.mrr, revenue);
    this.peak.headcount = Math.max(this.peak.headcount, this.headcount);
    this.peak.customers = Math.max(this.peak.customers, this.customers);
    this.peak.val = Math.max(this.peak.val, val);
  }
  clampStats(){
    this.morale = clamp(this.morale, 0, 100); this.brand = clamp(this.brand, 0, 100);
    this.quality = clamp(this.quality, 0, 100); this.debt = clamp(this.debt, 0, 100);
    this.customers = Math.max(0, Math.round(this.customers));
    this.founder.energy = clamp(this.founder.energy, 0, 100); this.founder.rep = clamp(this.founder.rep, 0, 100);
    this.board.conf = clamp(this.board.conf, 0, 100);
    if (this.cofounder) this.cofounder.rel = clamp(this.cofounder.rel, 0, 100);
    for (const t of this.talents) t.loyal = clamp(t.loyal, 0, 100);
    for (const k of ROLE_KEYS) this.staff[k] = Math.max(0, this.staff[k]);
  }
}

/* ----- 투자 · 엑싯 판정 ----- */
function roundChecks(c){
  const R = ROUNDS[c.roundIdx]; if (!R) return [];
  return [
    [`월 매출 ${won(R.mrr)} 이상`, c.mrr >= R.mrr, true],
    [`최근 3개월 월평균 성장률 ${pct(R.growth, 0)} 이상 (권장)`, c.growth3() >= R.growth, false],
    ['직전 라운드 후 4개월 경과', c.month - c.lastRoundMonth >= 4, true],
    ['재도전 대기 기간 아님', c.raiseCooldown <= 0, true],
  ];
}
function canRaise(c){ return !!ROUNDS[c.roundIdx] && !c.raising && !c.ipoPrep && roundChecks(c).every(x => x[1] || !x[2]); }
function ipoChecks(c){
  return [
    ['시리즈 B 이상 투자 유치', c.roundIdx >= 3],
    ['월 매출 40억 이상 (ARR 480억)', c.mrr >= 4e9],
    ['흑자 또는 월 성장률 3% 이상', !!c.last && (c.last.ebitda > 0 || c.growth3() >= 0.03)],
    ['제품 품질 60 이상', c.quality >= 60],
    ['CFO 재직', !!c.execs.cfo],
    ...(c.flags.ipoBan > c.month ? [['금융당국 조사 종결 (' + (c.flags.ipoBan - c.month) + '개월 남음)', false]] : []),
  ];
}
function boardTrust(c){ return c.investorSeats() ? 0.85 + c.board.conf / 100 * 0.3 : 1; }
function makeOffers(c){
  const R = ROUNDS[c.roundIdx], r = RNG(c, 'offers', c.month, c.roundIdx), W = c.Wm, g = c.growth3();
  let val = Math.max(c.valuation(), R.floor) * boardTrust(c) * (c.execs.cfo ? 1.15 : 1) * BACKGROUNDS[c.bg].val
    * (1 + (c.founder.rep - 40) / 400) * (c.founder.netBoost ? 1.05 : 1);
  if (g < R.growth) val *= 0.8;
  val *= cardFx(c).valOffer;
  let n = 1 + (g >= R.growth ? 1 : 0) + (c.quality > 55 ? 1 : 0) + (W.climate > 1.1 ? 1 : 0) - (W.climate < 0.8 ? 1 : 0)
    - (c.investorSeats() && c.board.conf < 35 ? 1 : 0) + (c.founder.netBoost ? 1 : 0);
  n = clamp(clamp(n, 0, 3) + cardFx(c).offers, 0, 3); if (c.mrr < R.mrr) n = 0;
  c.founder.netBoost = 0;
  const types = shuffle(r, ['clean', 'lead', 'structured']);
  const vcs = shuffle(r, VCS.slice());
  const offers = [];
  for (let i = 0; i < n; i++){
    const t = types[i], rng = {clean:[0.85, 1.0], lead:[0.95, 1.12], structured:[1.15, 1.35]}[t];
    const pre = Math.round(val * (rng[0] + (rng[1] - rng[0]) * r()) / 1e7) * 1e7;
    const amount = Math.round(pre * (R.raise[0] + (R.raise[1] - R.raise[0]) * r()) / 1e7) * 1e7;
    offers.push({vc:vcName(c, vcs[i]), vk:vcs[i].n, style:vcs[i].s, type:t, pre, amount, pref:t === 'structured' ? (r() < 0.5 ? 1.5 : 2) : 1, board:t !== 'clean', neg:0});
  }
  return offers;
}
function acceptOffer(c, o){
  const R = ROUNDS[c.roundIdx];
  c.topUpPool(R.pool + cardFx(c).pool);
  c.issue(o.vc, R.name, o.pre, o.amount, o.pref, o.board, o.style);
  c.rounds.push({name:R.name, month:c.month, pre:o.pre, amount:o.amount, vc:o.vc, pref:o.pref, style:o.style});
  c.log(`${R.name} ${won(o.amount)}@${won(o.pre)}`, true);
  c.roundIdx++; c.lastRoundMonth = c.month; c.morale = Math.min(100, c.morale + 8);
  if (o.board){ c.board.conf = Math.max(c.board.conf, 60); }
  c.founder.rep = Math.min(100, c.founder.rep + 4);
}
function genTargets(c){
  const period = Math.floor((c.month - 1) / 6);
  if (c.targetsPeriod === period) return;
  c.targetsPeriod = period; c.targets = [];
  if (c.roundIdx < 1) return;
  const r = RNG(c, 'targets', period);
  for (let i = 0; i < 2; i++){
    const kind = r() < 0.5 ? 'tech' : 'cust';
    const cust = Math.round(Math.max(60, c.customers) * (kind === 'cust' ? 0.12 + 0.25 * r() : 0.03 + 0.06 * r()));
    const devs = 1 + Math.floor(r() * Math.max(2, c.staff.dev * (kind === 'tech' ? 0.4 : 0.15)));
    const price = (cust * c.price * 12 * 1.4 + devs * 1.5e8) * (0.8 + 0.6 * r());
    c.targets.push({name:rpick(r, TARGET_NAMES), kind, cust, devs, price:Math.round(price / 1e6) * 1e6, bought:false});
  }
}
