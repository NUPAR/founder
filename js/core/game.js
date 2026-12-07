'use strict';
/* =====================================================================
   CORE / GAME — 새 게임 · 플레이어 행동 · 월 마감 · 엔딩 · 재생(검증)
   모든 변화는 act(c, [행동, ...인자]) 하나로만 일어납니다.
   저장 = 결정 기록, 불러오기 = 재생, 온라인 검증 = 서버에서 재생.
   ===================================================================== */
function newGame(o){
  const c = new Company(o);
  initCofounder(c); initRivals(c); initNemesis(c); genTalentPool(c);
  offerCards(c, 'start');
  return c;
}
function hireTalent(c, t){
  c.cash -= talentSigning(t); t.joined = c.month; t.ask = c.month; t.raisedM = c.month;
  if (t.equity > 0) c.grantEquity(t.name, 'talent', t.equity);
  c.talents.push(t);
  c.log(`${t.name} 합류 (${ROLES[t.role].label})`, t.lvl >= 4);
  story(c, 'people', `${t.lvl >= 4 || t.trait === 'star' ? TRAITS[t.trait].name + ' ' : ''}${ROLES[t.role].label} ${josa(t.name, '이/가')} 합류했다`, t.lvl >= 4 ? 2 : 1, 'good');
  cue('hire');
}
const fail = msg => ({err:msg});
const isInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

/* ---------- 마일스톤 ---------- */
function checkMilestones(c){
  for (const m of MILESTONES){
    if (c.milestones[m.id] || !m.test(c)) continue;
    c.milestones[m.id] = c.month; OUT.miles.push(m.id);
    if (m.id === 'pmf') story(c, 'turn', 'pmf', 2, 'good');
    else if (m.id === 'm1') story(c, 'growth', 'm1', 1, 'good');
    else if (m.id === 'm3') story(c, 'growth', 'm3', 2, 'good');
    else if (m.id === 'm5') story(c, 'glory', 'm5', 3, 'good');
    else if (m.id === 'm4' || m.id === 'm6') story(c, 'growth', m.id, 1, 'good');
  }
}
function coverShortfall(c){
  for (const a of ASSETS){
    if (c.cash >= 0) break;
    const take = Math.min(c.treasury[a.id], -c.cash); if (take <= 0) continue;
    const ratio = take / c.treasury[a.id]; c.trBasis[a.id] *= (1 - ratio); c.treasury[a.id] -= take; c.cash += take;
    note('chartdown', `현금 부족 — ${a.name} ${won(take)} 강제 매도`, 'bad');
  }
  for (const l of LOANS){
    if (c.cash >= 0) break;
    const room = l.limit(c) - c.loans[l.id], take = Math.min(room, -c.cash); if (take <= 0) continue;
    c.loans[l.id] += take; c.cash += take; c.flags.covered++;
    note('bank', `현금 부족 — ${l.name} ${won(take)} 자동 차입`, 'bad'); cue('loan');
  }
  return c.cash >= 0;
}

/* ---------- 월 마감 ---------- */
function endMonth(c){
  if (c.pending.length) return fail('먼저 결정을 내려야 합니다.');
  c.simulateMonth();
  for (const n of c.last.notes) note(n.icon, n.text, n.tone);
  if (c.last.projDone) OUT.projDone = c.last.projDone.id;
  peopleMonth(c);
  { const f = cardFx(c); c.founder.energy -= f.energy; if (f.repProfit && c.last.ebitda > 0) c.founder.rep += f.repProfit; }
  nemMonth(c);
  checkMilestones(c);
  if (c.customers >= 10 && !c.flags.firstPaid) c.flags.firstPaid = c.month;
  const rw = c.runway();
  if (rw < c.flags.minRunway && c.month > 2){ c.flags.minRunway = rw; c.flags.minRunwayM = c.month; }
  if (c.raising){
    c.raising.left--;
    if (c.raising.left <= 0){
      const offers = makeOffers(c), idx = c.raising.idx; c.raising = null;
      c.pending.push({k:'terms', idx, offers, failed:!offers.length});
    }
  }
  if (c.ipoPrep){
    c.ipoPrep.left--;
    if (c.ipoPrep.left <= 0){
      const r = RNG(c, 'ipo', c.month);
      c.over = {kind:'ipo', val:c.valuation() * Math.sqrt(clamp(c.Wm.climate, 0.6, 1.5)) * (0.95 + 0.35 * r())};
      c.milestones.m7 = c.month; OUT.miles.push('m7');
      return finalize(c);
    }
  }
  const br = boardMonth(c); if (br) OUT.board = br;
  for (const k of Object.keys(c.chains)){ const ch = c.chains[k]; if (ch.due <= c.month){ delete c.chains[k]; pushEvent(c, ch.id, Object.assign({}, ch.d)); } }
  if (c.flags.promise && c.flags.promise.m <= c.month) pushEvent(c, 'promiseCheck');
  if (c.founder.energy < 8) pushEvent(c, 'collapse');
  if (c.cofActive && c.cofounder.rel < 20 && !c.pending.some(p => p.id === 'cofLeave')) pushEvent(c, 'cofLeave');
  if (c.investorSeats() && br){
    if (c.board.conf < 15 && c.investorSeats() > c.founderSeats() && c.month - c.board.vote >= 12 && c.month > 18) pushEvent(c, 'ceoVote');
    else if (c.board.conf < 30 && c.month - c.board.warned >= 9){ c.board.warned = c.month; startMeeting(c, 'warn'); }
    else if (c.month % 12 === 0 && c.month - c.board.warned >= 6) startMeeting(c, 'annual');   // 해마다 정기 이사회
  }
  if (!c.pending.some(p => p.k === 'ev') && RNG(c, 'evroll', c.month)() < 0.45){
    const id = pickEvent(c); if (id) pushEvent(c, id);
  }
  if (c.month % 12 === 0 && c.month - c.cardLast >= 8) offerCards(c, 'year');   // 연말 워크숍: 원칙 카드
  c.clampStats();
  if (c.cash < 0 && !coverShortfall(c)){
    // 대출까지 다 쓴 날: 난이도마다 정해진 횟수만큼 「벼랑 끝」 결정을 먼저 내린다 (아니면 파산)
    if ((c.flags.rescues || 0) < (DIFFS[c.diff].rescue || 0)){
      c.flags.rescues = (c.flags.rescues || 0) + 1;
      pushEvent(c, 'brink');
      const i = c.pending.findIndex(p => p.id === 'brink'); if (i > 0) c.pending.unshift(c.pending.splice(i, 1)[0]);
    } else c.over = {kind:'bankrupt'};
  }
  if (!c.over && c.month >= MAX_MONTHS) c.over = {kind:'time'};
  if (c.over) return finalize(c);
  c.month++;
  genTalentPool(c); genTargets(c);
  checkMilestones(c);
  return '';
}
function finalize(c){
  const o = c.over; if (o.score !== undefined) return '';
  let fv = 0;
  if (o.kind === 'ipo') fv = c.founderPct() * o.val;
  else if (o.kind === 'mna') fv = o.payout;
  else if (o.kind === 'time') fv = c.founderPct() * c.valuation() * 0.7;
  else if (o.kind === 'ousted') fv = c.founderPct() * c.valuation() * 0.6;
  o.founderValue = fv; o.wealth = fv + c.personal; o.month = c.month; o.pct = c.founderPct(); o.valNow = c.valuation();
  o.score = o.kind === 'bankrupt' ? 0 : Math.round(o.wealth / 1e8 * speedMult(c.month) * DIFFS[c.diff].score * (BACKGROUNDS[c.bg].score || 1));
  c.pending = [];
  cue(o.kind === 'bankrupt' || o.kind === 'ousted' ? 'lose' : 'win');
  return '';
}
/* 화면의 평가 점수 = 지금 10년 완주로 끝난다고 칠 때의 점수 (지분 가치 70% + 개인 자산) */
function scoreNow(c){
  const w = c.founderPct() * c.valuation() * 0.7 + c.personal;
  return Math.round(w / 1e8 * speedMult(c.month) * DIFFS[c.diff].score * (BACKGROUNDS[c.bg].score || 1));
}

/* ---------- 운명: 미리 계산한 평행우주 표 (fates.js) ---------- */
function fateRow(n, diff){
  if (typeof FATES === 'undefined' || !FATES || FATES.gv !== GAME_VERSION || !isInt(n, 1, FATES.n)) return null;
  const r = FATES.d[diff] && FATES.d[diff][n - 1]; if (!r) return null;
  return {B:FATES.bots, z:r[0], b36:r[1], ex:r[2], ipo:r[3], med:r[4], sp:r[5], q:r.slice(6)};
}
/* 평행우주의 몇 %를 이겼나 (0~100, 소수 첫째 자리). 파산 아닌 판의 분위 사이는 직선으로 잇는다 */
function fatePct(n, diff, score){
  const R = fateRow(n, diff); if (!R || !(score > 0)) return 0;
  const q = R.q, nz = R.B - R.z, last = q.length - 1;
  let within;
  if (!nz || score > q[last]) within = 100;
  else if (score <= q[0]) within = 0;
  else {
    let k = 0; while (k < last - 1 && score > q[k + 1]) k++;
    const lo = q[k], hi = q[k + 1];
    within = (k + (hi > lo ? (score - lo) / (hi - lo) : 1)) / last * 100;
  }
  return Math.round((R.z + nz * within / 100) / R.B * 1000) / 10;
}

/* ---------- 행동 ---------- */
const ACTIONS = {
  end:c => endMonth(c),

  hire(c, [k, n]){
    if (!ROLES[k] || !isInt(n, 1, 50)) return fail('잘못된 입력');
    n = Math.min(n, c.hireCapacity());
    if (n <= 0) return fail('이번 달 채용 가능 인원을 모두 썼습니다. 경영지원 인력·브랜드·평판·COO가 채용 역량을 높입니다.');
    const fee = n * ROLES[k].salary * c.salaryLevel * 0.5;
    if (fee > c.cash) return fail(`채용 수수료 ${won(fee)}가 부족합니다.`);
    c.cash -= fee; c.pipeline[k] += n; c.hiredThisMonth += n; cue('hire');
    return `${ROLES[k].label} ${n}명 채용 확정 — 다음 달 입사 (수수료 ${won(fee)})`;
  },
  fire(c, [k, n]){
    if (!ROLES[k] || !isInt(n, 1, 50)) return fail('잘못된 입력');
    n = Math.min(n, c.staff[k]); if (!n) return fail('내보낼 인원이 없습니다.');
    if (c.staffTotal - n < 1 && !c.cofActive && !c.talents.length) return fail('마지막 한 명은 내보낼 수 없습니다.');
    const before = c.staffTotal, sev = n * ROLES[k].salary * c.salaryLevel;
    c.staff[k] -= n; c.cash -= sev; c.morale = Math.max(0, c.morale - Math.min(15, n * 30 / (before + 5)));
    c.flags.layoffs += n; c.founder.rep -= Math.min(6, n * 0.5);
    if (n >= 5 && n >= before * 0.2){ c.flags.bigLayoff = Math.max(c.flags.bigLayoff, n); story(c, 'crisis', `직원 ${n}명을 내보냈다. 창업 후 가장 긴 하루였다`, 2, 'bad'); }
    cue('fire');
    return `${ROLES[k].label} ${n}명 권고사직 — 위로금 ${won(sev)}, 사기 하락`;
  },
  exec(c, [k]){
    const E = EXECS[k]; if (!E || c.execs[k]) return fail('영입할 수 없습니다.');
    if (c.roundIdx < E.req) return fail(`${E.name}는 ${ROUNDS[E.req - 1].name} 투자 이후에 영입할 수 있습니다.`);
    const fee = E.salary * 2; if (fee > c.cash) return fail(`헤드헌팅 비용 ${won(fee)}가 부족합니다.`);
    c.cash -= fee; c.execs[k] = c.month; c.grantEquity(`${E.name} (임원)`, 'exec', E.equity);
    c.log(`${E.name} 영입`, true); cue('good');
    return `${E.name} 영입 — 지분 ${E.equity}% 부여, 헤드헌팅 ${won(fee)}`;
  },
  salary(c, [v]){ if (![0.9, 1, 1.2, 1.5].includes(v)) return fail('잘못된 입력'); c.salaryLevel = v; return ''; },
  welfare(c, [v]){ if (!isInt(v, 0, 2)) return fail('잘못된 입력'); c.welfare = v; return ''; },
  crunch(c, [v]){ if (!isInt(v, 0, 2)) return fail('잘못된 입력'); c.crunch = v; return ''; },
  maint(c, [v]){ if (!isInt(v, 0, 100) || v % 5) return fail('잘못된 입력'); c.maintPct = v; return ''; },
  price(c, [v]){ const I = c.I; if (!isInt(v, I.minP, I.maxP) || v % I.pStep) return fail('잘못된 입력'); c.price = v; return ''; },
  budget(c, [ch, v]){
    if (!(ch in c.budgets) || !Number.isInteger(v) || v < 0) return fail('잘못된 입력');
    if (v > budgetMax(c, ch)) return fail('한도를 넘었습니다.');
    if (ch === 'partner' && v > 0 && !c.effects().partner) return fail('파트너 API가 필요합니다.');
    c.budgets[ch] = v; return '';
  },
  fsalary(c, [v]){ if (!isInt(v, 0, 2)) return fail('잘못된 입력'); c.founder.salary = v; return ''; },
  esop(c){
    if (c.poolPct() < 0.01) return fail('스톡옵션 풀이 부족합니다. (시드 라운드에서 풀이 만들어집니다)');
    c.grantEquity('직원 스톡옵션', 'esop', 1); c.morale = Math.min(100, c.morale + 8);
    addMod(c, 'attr', 0.5, 12); cue('good');
    return '전 직원 스톡옵션 1% 부여 — 사기 +8, 12개월간 퇴사율 절반';
  },
  office(c){
    if (c.office + 1 >= OFFICES.length) return fail('더 넓은 사무실이 없습니다.');
    const nx = OFFICES[c.office + 1];
    if (nx.cost > c.cash) return fail(`이전 비용 ${won(nx.cost)}가 부족합니다.`);
    c.cash -= nx.cost; c.office++; c.morale = Math.min(100, c.morale + 8);
    c.log(nx.name, true); story(c, 'office', String(c.office), c.office >= 3 ? 2 : 1); cue('move');
    return `${nx.name}로 이전 — 사기 +8`;
  },
  party(c){
    const cost = c.headcount * 3e5;
    if (c.partyCooldown > 0) return fail(`${c.partyCooldown}개월 후 다시 열 수 있습니다.`);
    if (cost > c.cash) return fail(`비용 ${won(cost)}가 부족합니다.`);
    c.cash -= cost; c.morale = Math.min(100, c.morale + 12); c.partyCooldown = 3; c.founder.energy += 3; cue('party');
    return `전사 워크숍 개최 (${won(cost)}) — 사기 +12`;
  },
  proj(c, [id]){
    const p = PROJ[id];
    if (!p || (p.ind && !p.ind.includes(c.ind))) return fail('진행할 수 없는 프로젝트입니다.');
    if (c.done[id]) return fail('이미 완료했습니다.');
    if ((p.req || []).some(r => !c.done[r])) return fail('선행 프로젝트가 필요합니다.');
    if (c.activeProj === id) return fail('이미 진행 중입니다.');
    c.activeProj = id; return `로드맵: ${p.name} 개발 시작`;
  },
  projStop(c){ if (!c.activeProj) return fail('진행 중인 프로젝트가 없습니다.'); c.activeProj = null; return ''; },
  borrow(c, [k]){
    const L = LOANS.find(x => x.id === k); if (!L) return fail('잘못된 입력');
    const lim = L.limit(c), step = niceStep(Math.max(lim, 1e7) / 4), amt = Math.min(step, lim - c.loans[k]);
    if (amt <= 0) return fail('대출 한도를 모두 사용했습니다.');
    c.loans[k] += amt; c.cash += amt; cue('coin');
    return `${L.name} ${won(amt)} 차입`;
  },
  repay(c, [k]){
    const L = LOANS.find(x => x.id === k); if (!L) return fail('잘못된 입력');
    const amt = Math.floor(Math.min(c.loans[k], Math.max(0, c.cash)));
    if (amt <= 0) return fail('상환할 대출이 없거나 현금이 부족합니다.');
    c.loans[k] -= amt; c.cash -= amt;
    return `${L.name} ${won(amt)} 상환`;
  },
  buy(c, [k, p]){
    if (!(k in c.treasury) || ![0.1, 0.25, 0.5].includes(p)) return fail('잘못된 입력');
    const amt = Math.floor(c.cash * p / 1e5) * 1e5; if (amt < 1e6) return fail('운용할 현금이 부족합니다.');
    c.cash -= amt; c.treasury[k] += amt; c.trBasis[k] += amt; cue('coin');
    return `${ASSETS.find(a => a.id === k).name} ${won(amt)} 매수`;
  },
  sell(c, [k]){
    if (!(k in c.treasury)) return fail('잘못된 입력');
    const amt = c.treasury[k]; if (amt <= 0) return fail('보유하고 있지 않습니다.');
    const gain = amt - c.trBasis[k];
    c.cash += amt; c.treasury[k] = 0; c.trBasis[k] = 0;
    return `${ASSETS.find(a => a.id === k).name} 전량 매도 ${won(amt)} (손익 ${gain >= 0 ? '+' : ''}${won(gain)})`;
  },
  angel(c){
    if (c.angelDone || c.roundIdx > 0) return fail('엔젤 투자는 시드 전에 한 번만 받을 수 있습니다.');
    const r = RNG(c, 'angel', c.month), boost = c.flags.angelBoost || 1;
    const pre = Math.round(clamp(c.valuation() * (1.4 + 0.6 * r()) * boost, 6e8, 3.5e9) / 1e7) * 1e7;
    const amount = Math.round(pre * (0.08 + 0.05 * r()) / 1e6) * 1e6;
    c.pending.push({k:'angel', pre, amount});
    return '';
  },
  raise(c){
    if (!canRaise(c)) return fail('아직 투자 유치 조건을 충족하지 못했습니다.');
    c.raising = {idx:c.roundIdx, left:c.effects().raiseFast ? 1 : 2}; cue('notice');
    return `${ROUNDS[c.roundIdx].name} 투자 유치 착수 (${c.raising.left}개월)`;
  },
  ipo(c){
    if (c.ipoPrep) return fail('이미 상장을 준비 중입니다.');
    if (!ipoChecks(c).every(x => x[1])) return fail('상장 요건을 모두 충족해야 합니다.');
    if (c.cash < 1e9) return fail('상장 준비 비용 10억이 필요합니다.');
    c.cash -= 1e9; c.ipoPrep = {left:3}; c.log('IPO 추진', true); cue('notice');
    return 'IPO 준비 착수 — 주관사 선정, 비용 10억';
  },
  secondary(c){
    if (c.roundIdx < 3) return fail('구주 매각은 시리즈 B 이후 가능합니다.');
    if (c.month - c.lastSecondary < 12) return fail('구주 매각은 12개월에 한 번 가능합니다.');
    const f = c.holder('founder'), sh = c.totalShares() * 0.01, val = c.valuation() * 0.01 * 0.9;
    if (f.shares <= sh) return fail('매각할 지분이 부족합니다.');
    f.shares -= sh; c.holders.filter(h => h.type === 'investor').pop().shares += sh;
    c.personal += val; c.lastSecondary = c.month; c.log(`구주 1% 매각 ${won(val)}`); cue('coin');
    return `구주 1% 매각 — 개인 자산 +${won(val)}`;
  },
  acquire(c, [i]){
    const t = c.targets[i]; if (!t || t.bought) return fail('인수할 수 없습니다.');
    if (t.price > c.cash) return fail(`인수 대금 ${won(t.price)}가 부족합니다.`);
    c.cash -= t.price; t.bought = true;
    c.customers += Math.round(t.cust * 0.85);
    const n = c.staff.dev; c.ramp.dev = (c.ramp.dev * n + 0.5 * t.devs) / (n + t.devs); c.staff.dev += t.devs;
    c.debt = Math.min(100, c.debt + 6); c.morale = Math.max(0, c.morale - 3); if (t.kind === 'tech') c.quality = Math.min(100, c.quality + 3);
    c.log(`${t.name} 인수`, true); cue('move');
    return `${t.name} 인수 완료 — 고객 +${num(t.cust * 0.85)}, 개발자 +${t.devs} (${won(t.price)})`;
  },
  /* 핵심 인재 */
  talent(c, [i]){
    const t = c.tpool[i]; if (!t) return fail('후보가 없습니다.');
    if (c.talents.length >= c.slots) return fail(`핵심 인재 자리(${c.slots}석)가 꽉 찼습니다. 더 큰 사무실로 옮기세요.`);
    if (talentSigning(t) > c.cash) return fail(`사이닝 보너스 ${won(talentSigning(t))}가 부족합니다.`);
    c.tpool.splice(i, 1); hireTalent(c, t);
    return `${t.name}(${ROLES[t.role].label}, ${TRAITS[t.trait].name}) 합류`;
  },
  tlead(c, [id]){
    const t = findT(c, id); if (!t || t.lead) return fail('임명할 수 없습니다.');
    if (t.lvl < 3) return fail('레벨 3 이상만 팀장이 될 수 있습니다.');
    if (c.talents.some(x => x.lead && x.role === t.role)) return fail(`${ROLES[t.role].label} 팀장이 이미 있습니다.`);
    t.lead = true; t.loyal += 10; t.salary = Math.round(t.salary * 1.1 / 1e5) * 1e5;
    story(c, 'people', `${josa(t.name, '을/를')} ${ROLES[t.role].label} 팀장으로 세웠다`, 1);
    return `${t.name}을(를) ${ROLES[t.role].label} 팀장으로 임명 — 직군 성과 +10%`;
  },
  traise(c, [id]){
    const t = findT(c, id); if (!t) return fail('없는 인재입니다.');
    if (c.month - (t.raisedM || 0) < 6) return fail('연봉 인상은 6개월에 한 번 가능합니다.');
    t.raisedM = c.month; t.salary = Math.round(t.salary * 1.15 / 1e5) * 1e5; t.loyal += 15;
    return `${t.name} 연봉 15% 인상 — 충성도 +15`;
  },
  tlet(c, [id]){
    const t = findT(c, id); if (!t) return fail('없는 인재입니다.');
    c.cash -= t.salary * 3; c.morale -= 3; talentLeaves(c, t, 'let');
    return `${t.name}과(와) 이별 — 위로금 ${won(t.salary * 3)}`;
  },
  /* 경쟁사 */
  rivalAd(c, [id]){
    const rv = rvById(c, id); if (!rv || !rv.alive || !rv.entered) return fail('대상이 없습니다.');
    if (c.month - (c.flags.rivalAdM || -99) < 3) return fail('비교 캠페인은 3개월에 한 번 할 수 있습니다.');
    const cost = Math.round(Math.max(5e7, c.mrr * 0.5) / 1e6) * 1e6;
    if (cost > c.cash) return fail(`캠페인 비용 ${won(cost)}가 부족합니다.`);
    c.cash -= cost; c.flags.rivalAdM = c.month;
    if (RNG(c, 'rad', c.month, id)() < 0.25){ c.brand -= 2; c.founder.rep -= 3; return `비교 광고가 "비방 광고" 논란에 휩싸였습니다 (${won(cost)})`; }
    rv.b = Math.max(0, rv.b - 8); rv.cust *= 0.95; c.brand += 3;
    return `${rv.name} 겨냥 비교 캠페인 집행 (${won(cost)}) — 상대 브랜드 -8, 우리 +3`;
  },
  rivalBuy(c, [id]){
    const rv = rvById(c, id); if (!rv || !rivalBuyable(c, rv)) return fail('지금은 인수할 수 없습니다.');
    const price = rivalValue(c, rv); if (price > c.cash) return fail(`인수 대금 ${won(price)}가 부족합니다.`);
    c.cash -= price; const gain = Math.round(rv.cust * 0.6), devs = Math.max(1, Math.round(rv.q / 12));
    c.customers += gain; const n = c.staff.dev; c.ramp.dev = (c.ramp.dev * n + 0.6 * devs) / (n + devs); c.staff.dev += devs;
    if (rv.q > c.quality) c.quality = Math.min(100, c.quality + (rv.q - c.quality) * 0.3);
    c.debt = Math.min(100, c.debt + 8); c.morale -= 2;
    rv.alive = false; rv.fate = 'ours'; rv.fateM = c.month; rv.cust = 0; c.flags.rivalsBought.push(rv.id);
    c.log(`경쟁사 ${rv.name} 인수`, true); story(c, 'rival', `한때의 경쟁자 ${josa(rv.name, '을/를')} ${won(price)}에 인수했다`, 3, 'good'); cue('move');
    return `${rv.name} 인수 완료 — 고객 +${num(gain)}, 개발자 +${devs} (${won(price)})`;
  },
  /* 창업자 */
  vacation(c){
    const F = c.founder; if (F.cd.vac > 0) return fail(`${F.cd.vac}개월 후 쉴 수 있습니다.`);
    F.energy = Math.min(100, F.energy + 35); F.cd.vac = 6; F.vacations++;
    addMod(c, 'devMult', 0.92, 1); addMod(c, 'salesMult', 0.92, 1);
    if (F.vacations === 1 && c.month > 12) story(c, 'life', `창업 ${Math.floor(c.month / 12)}년 만에 처음으로 휴가를 냈다`, 1);
    return '일주일 휴가 — 체력 +35 (이번 달 개발·영업 -8%)';
  },
  talk(c){
    const F = c.founder; if (F.cd.talk > 0) return fail(`${F.cd.talk}개월 후 가능합니다.`);
    if (F.energy < 15) return fail('체력이 부족합니다.');
    F.energy -= 8; F.rep += 4; c.brand += 2; F.cd.talk = 2; F.talks++;
    return '컨퍼런스 강연 — 평판 +4, 브랜드 +2, 체력 -8';
  },
  network(c){
    const F = c.founder; if (F.cd.net > 0) return fail(`${F.cd.net}개월 후 가능합니다.`);
    if (F.energy < 10) return fail('체력이 부족합니다.');
    F.energy -= 6; F.netBoost = 1; F.cd.net = 3; if (c.investorSeats()) c.board.conf += 6;
    return '투자자 네트워킹 — 다음 라운드 텀시트 +1·밸류 +5%' + (c.investorSeats() ? ', 이사회 신뢰 +6' : '');
  },
  mentor(c){
    const F = c.founder; if (F.cd.mentor > 0) return fail(`${F.cd.mentor}개월 후 가능합니다.`);
    if (c.cash < 1.5e7) return fail('비용 1,500만이 부족합니다.');
    c.cash -= 1.5e7; F.energy += 12; F.rep += 1; F.cd.mentor = 4;
    return '경영 코칭 — 체력 +12 (1,500만)';
  },
  /* 결정 */
  choose(c, [i]){
    const p = c.pending[0]; if (!p) return fail('결정할 일이 없습니다.');
    if (p.k === 'ev'){
      const ev = EV[p.id], chs = ev.choices(c, p.d); if (!Number.isInteger(i) || !chs[i]) return fail('잘못된 선택');
      const msg = chs[i].run(c, p.d, RNG(c, 'evc', c.month, p.id, i));
      c.pending.shift(); c.clampStats();
      if (c.over) finalize(c);
      return {msg, ev:p.id};
    }
    if (p.k === 'terms'){
      const R = ROUNDS[p.idx];
      if (i === -1){
        c.pending.shift(); c.raiseCooldown = p.failed ? 3 : 2;
        if (p.failed) story(c, 'money', `${R.name} 투자 유치에 실패했다`, 1, 'bad');
        return p.failed ? `${R.name} 투자 유치 실패` : `${R.name} 텀시트를 모두 거절`;
      }
      const o = p.offers[i]; if (!o) return fail('잘못된 선택');
      acceptOffer(c, o); c.pending.shift(); cue('money');
      offerCards(c, 'round');
      story(c, 'money', `round:${R.id}:${o.amount}:${o.vc}:${o.pre}`, R.id === 'seed' || R.id === 'A' ? 2 : 1, 'good');
      return `${R.name} ${won(o.amount)} 유치 — ${o.vc}, 프리머니 ${won(o.pre)}`;
    }
    if (p.k === 'angel'){
      c.pending.shift();
      if (i !== 0) return '';
      c.issue('엔젤 투자자', '엔젤', p.pre, p.amount, 1, false, 'friendly'); c.angelDone = true; c.lastRoundMonth = c.month;
      c.rounds.push({name:'엔젤', month:c.month, pre:p.pre, amount:p.amount, vc:'엔젤 투자자', pref:1});
      c.log(`엔젤 ${won(p.amount)}`, true); story(c, 'money', `엔젤 투자자에게서 ${won(p.amount)}을 받았다`, 1, 'good'); cue('coin');
      return `엔젤 투자 ${won(p.amount)} 유치 (지분 ${pct(p.amount / (p.pre + p.amount))})`;
    }
    return fail('잘못된 선택');
  },
  neg(c, [i]){
    const p = c.pending[0]; if (!p || p.k !== 'terms') return fail('협상할 텀시트가 없습니다.');
    const o = p.offers[i]; if (!o || o.neg) return fail('이미 협상했습니다.');
    const r = RNG(c, 'neg', c.month, p.idx, o.vk || o.vc);
    if (r() < 0.5 + (c.execs.cfo ? 0.15 : 0) + (c.founder.rep - 40) / 300){ o.pre = Math.round(o.pre * 1.1 / 1e7) * 1e7; o.neg = 1; return {msg:`${o.vc}가 프리머니를 10% 올렸습니다.`, okNeg:true}; }
    p.offers.splice(i, 1);
    return {msg:`${o.vc}가 테이블을 떠났습니다.`, okNeg:false};
  },
};
/* 결정이 남아 있을 때 허용되는 행동 */
const PENDING_OK = {choose:1, neg:1};

function act(c, a){
  resetOut();
  if (!Array.isArray(a) || typeof a[0] !== 'string') return {ok:false, msg:'잘못된 행동'};
  if (c.over) return {ok:false, msg:'게임이 끝났습니다.'};
  const f = ACTIONS[a[0]]; if (!f) return {ok:false, msg:'알 수 없는 행동'};
  if (c.pending.length && !PENDING_OK[a[0]]) return {ok:false, msg:'먼저 결정을 내려야 합니다.'};
  const res = f(c, a.slice(1));
  if (res && res.err) return {ok:false, msg:res.err};
  c.clampStats();
  const msg = typeof res === 'string' ? res : (res && res.msg) || '';
  return {ok:true, msg, res, out:OUT};
}
/* 결정 기록을 처음부터 다시 돌린다 (불러오기 · 서버 검증) */
function replay(params, acts){
  const c = newGame(params);
  const r = replayStep(c, acts, 0, Infinity);
  return r.ok ? {ok:true, c} : {ok:false, c, at:r.at, err:r.err};
}
/* 나눠 재생: from 번째 행동부터 월 마감(end)을 months 번 할 때까지 재생한다.
   서버는 요청마다 한 조각씩 진행하고 상태를 JSON으로 저장해 이어 간다. */
function replayStep(c, acts, from, months){
  let ends = 0, i = from;
  for (; i < acts.length; i++){
    if (c.over) return {ok:false, at:i, err:'게임 종료 후의 행동'};
    const a = acts[i];
    if (!Array.isArray(a) || typeof a[0] !== 'string') return {ok:false, at:i, err:'잘못된 행동 형식'};
    const r = act(c, a);
    if (!r.ok) return {ok:false, at:i, err:r.msg};
    if (a[0] === 'end' && ++ends >= months){ i++; break; }
  }
  resetOut();
  return {ok:true, next:i, done:i >= acts.length};
}
