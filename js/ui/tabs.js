'use strict';
/* =====================================================================
   UI / TABS — 지면(탭)별 화면. 모두 HTML 문자열을 돌려주고,
   버튼은 data-a='["행동", ...]' 로 act() 를 부릅니다.
   ===================================================================== */
const A = a => `data-a='${esc(JSON.stringify(a))}'`;
function B(label, a, o){
  o = o || {};
  return `<button class="btn ${o.cls || 'sm'}" ${a ? A(a) : ''}${o.ui ? ` data-ui="${o.ui}"` : ''}${o.dis ? ' disabled' : ''}${o.title ? ` title="${esc(o.title)}"` : ''}>${o.icon ? ic(o.icon, 'sm') : ''}${label}</button>`;
}
function seg(opts, cur, mk, dis){ return `<div class="seg">${opts.map(([v, l]) => `<button class="${v === cur ? 'on' : ''}" ${A(mk(v))}${dis ? ' disabled' : ''}>${l}</button>`).join('')}</div>`; }
function meter(k, v, max, tone, txt){ const p = clamp(v / max, 0, 1) * 100; return `<div class="meter"><span>${k}</span><div class="bar ${tone || ''}"><i style="width:${p.toFixed(1)}%"></i></div><span class="num">${txt != null ? txt : Math.round(v)}</span></div>`; }
function stat(k, v, s, tone){ return `<div class="stat"><div class="k">${k}</div><div class="v ${tone || ''}">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`; }
function sec(title, body, right){ return `<section class="sec"><h2>${title}<span class="sp"></span>${right ? `<small>${right}</small>` : ''}</h2>${body}</section>`; }
const sgn = (x, f) => (x > 0 ? '+' : x < 0 ? '−' : '') + (f || won)(Math.abs(x));
const toneOf = x => x > 0 ? 'good' : x < 0 ? 'bad' : '';
const rwTxt = rw => rw === Infinity ? '흑자' : rw >= 99 ? '99+개월' : rw.toFixed(1) + '개월';
/* 화면에 보여 주는 런웨이: 현금이 모자라면 정책자금·은행·벤처 대출이 자동으로 메우므로 남은 대출 한도까지 친다.
   (게임 규칙 쪽 c.runway() 는 이사회 평가에 쓰이므로 그대로 둔다) */
function loanRoom(c){ let s = 0; for (const l of LOANS) s += Math.max(0, l.limit(c) - c.loans[l.id]); return s; }
/* 지난달 순이익에, 그 뒤로 바뀐 고정비(감원·이사·광고 중단 등)를 반영한 값 */
/* 뽑아 두고 아직 입사하지 않은 사람의 몫과 경영 원칙의 비용 효과까지 (simulateMonth 의 손익과 같은 식) */
function costNow(c){
  const F = cardFx(c); let pay = c.payroll(), hc = c.headcount;
  for (const k of ROLE_KEYS){ pay += ROLES[k].salary * c.pipeline[k] * c.salaryLevel * F.pay; hc += c.pipeline[k]; }
  return pay * 1.1 + hc * [0, 3e5, 8e5][c.welfare] + (3e6 + hc * 4e5) * F.other + F.fixed + OFFICES[c.office].rent * F.rent + c.totalSpend();
}
function monthlyNet(c){
  const l = c.last; if (!l) return -costNow(c);
  return l.net + (l.payroll + l.welfare + l.other + l.rent + l.mkt) - costNow(c);
}
function rwEff(c, up, burn){
  const net = monthlyNet(c) - (burn || 0);
  if (net >= 0) return Infinity;
  return Math.max(0, c.cash + c.treasuryTotal() + loanRoom(c) - (up || 0)) / -net;
}
/* 행동 하나가 드는 돈: up = 당장 나가는 돈, burn = 다달이 늘어나는 비용 */
function actImpact(c, a){
  const F = cardFx(c), per = 4e5 * F.other + [0, 3e5, 8e5][c.welfare];      // 한 사람 앞의 기타 운영비 · 복지
  if (a[0] === 'hire'){ const R = ROLES[a[1]], n = Math.min(a[2], c.hireCapacity()); if (!R || n <= 0) return null;
    return {up:n * R.salary * c.salaryLevel * 0.5, burn:n * (R.salary * c.salaryLevel * F.pay * 1.1 + per), what:`${R.label} ${n}명 채용`}; }
  if (a[0] === 'exec'){ const E = EXECS[a[1]]; if (!E) return null; return {up:E.salary * 2, burn:E.salary * F.pay * 1.1 + per, what:`${E.name} 영입`}; }
  if (a[0] === 'office'){ const nx = OFFICES[c.office + 1]; if (!nx) return null; return {up:nx.cost, burn:(nx.rent - OFFICES[c.office].rent) * F.rent, what:`${nx.name}로 이전`}; }
  if (a[0] === 'talent'){ const t = c.tpool[a[1]]; if (!t) return null; return {up:talentSigning(t), burn:t.salary * F.pay * 1.1 + per, what:`${t.name} 영입`}; }
  return null;
}
/* "월 −1,800만 · 런웨이 4.1 → 2.3개월" */
function rwArrow(c, a){
  const im = actImpact(c, a); if (!im) return '—';
  const af = rwEff(c, im.up, im.burn);
  return `<span class="${af < 3 ? 'bad' : af < 6 ? 'gold' : ''}">${rwTxt(af)}</span>`;
}
function impactTxt(c, a){
  const im = actImpact(c, a); if (!im) return '';
  const b = rwEff(c), af = rwEff(c, im.up, im.burn);
  return `월 −${won(im.burn)}${im.up ? ` · 당장 ${won(im.up)}` : ''} · 런웨이 ${rwTxt(b)} → ${rwTxt(af)}`;
}
const lvDots = n => `<span class="lv">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const unitOf = c => c.I.unit;
const COL = {red:'#cf3420', blue:'#1f5fae', green:'#13805a', gold:'#c4870a', orange:'#e2682b', plum:'#7c3f9c', teal:'#0b8793', rose:'#c63d6c', slate:'#4c5c6e', brown:'#8a5a2b', ink:'#1a1814'};
const IND_COLOR = {saas:COL.blue, app:COL.plum, commerce:COL.orange, fintech:COL.green, game:COL.rose, health:COL.teal};
const chartCard = (t, v, col, svg) => `<div class="chart-card" style="--tc:${col}"><h3><i></i>${t}<span class="num">${v}</span></h3>${svg}</div>`;

/* ---------- 1면 머리기사 ---------- */
function headline(c, ui){
  const L = c.last, rw = rwEff(c), h = c.history, n = h.length;
  const g = n >= 2 && h[n - 2].mrr > 0 ? h[n - 1].mrr / h[n - 2].mrr - 1 : 0;
  if (ui.mile){ const M = MILESTONES.find(x => x.id === ui.mile); if (M) return {k:'호외', t:`${c.name}, ${M.name}`, s:`창업 ${c.month - 1}개월 만의 일이다.`}; }
  if (c.raising) return {k:'투자', t:`${c.name}, ${ROUNDS[c.raising.idx].name} 투자 유치 착수`, s:`투자사들과 미팅이 이어지고 있다. 결과는 ${c.raising.left}개월 뒤에 나온다.`};
  if (c.ipoPrep) return {k:'증권', t:`${c.name}, 상장 절차 돌입`, s:`주관사 실사가 진행 중이다. 상장까지 ${c.ipoPrep.left}개월.`};
  if (!L) return {k:'창업', t:`${c.founderName} 대표, ${c.name} 창업`, s:`${c.I.name} 시장에 도전장을 냈다. 자본금 ${won(c.cash)}, 직원은 개발자 한 명.`};
  if (rw < 3) return {k:'경영 위기', t:`${c.name}, 대출까지 ${rw.toFixed(1)}개월 치 남았다`, s:`월 ${won(-L.net)}씩 나가고 있다. 투자 유치·비용 절감 중 하나는 지금 해야 한다.`};
  if (L.ebitda > 0 && c.prevLast && c.prevLast.ebitda <= 0) return {k:'실적', t:`${c.name}, 흑자 전환`, s:`이번 달 영업이익 ${won(L.ebitda)}.`};
  if (g > 0.15 && h[n - 1].mrr > 5e6) return {k:'성장', t:`월 매출 ${won(h[n - 1].mrr)}, 한 달 새 ${Math.round(g * 100)}% 늘었다`, s:`신규 ${num(L.newC)}${unitOf(c)} · 이탈 ${num(L.lost)}${unitOf(c)}.`};
  if (g < -0.08 && n > 3) return {k:'실적', t:`${c.name} 매출 ${Math.round(-g * 100)}% 감소`, s:`이탈률 ${pct(L.churn)}. 원인을 찾아야 한다.`};
  const ar = activeRivals(c).sort((a, b) => b.cust - a.cust)[0];
  if (ar && ar.cust > c.customers * 1.5 && c.month > 6) return {k:'시장', t:`${ar.name}에 밀리는 ${c.name}`, s:`경쟁사 고객이 우리의 ${(ar.cust / Math.max(1, c.customers)).toFixed(1)}배다.`};
  return {k:'오늘의 회사', t:`${c.name}, 창업 ${c.month - 1}개월 차 — 월 매출 ${won(c.mrr)}`, s:`${c.I.who} ${num(c.customers)}${unitOf(c)}, 직원 ${c.headcount}명. 지난달 순이익 ${sgn(L.net)}.`};
}
/* 고객지원 점검 — 시뮬레이션과 같은 식으로 다음 달 응대 능력을 계산해 원인을 보여 준다.
   응대 능력 = (인원 × 적응도 + 인재) × 배율 × 생산성 · 필요 = 고객 ÷ (1명당 응대 고객 × 효율) */
function csInfo(c){
  const e = c.effects(), tf = c.tfx(), I = c.I, P = nextStaff(c, tf);       // 다음 달: 뽑아 둔 사람이 입사한 상태 (why.js)
  const prod = P.productivity(e, tf), mul = tf.mul.cs, n = P.staff.cs, ov = P.overload(e, tf), crowd = P.headcount > c.seats;
  const per = I.csCap * e.csEff, need = c.customers / per;
  const cap = P.eff('cs', tf) * prod;                                       // 적응도 · 생산성까지 반영한 실제 응대 능력
  const full = (n + tf.add.cs) * mul * prod;                                // 전원이 적응을 마쳤을 때
  const raw = (n + tf.add.cs) * mul;                                        // 적응 100% · 생산성 100%라면
  const gapOf = x => need > 0.3 ? Math.max(0, need - x) / Math.max(1, need) : 0;
  const more = Math.max(0, Math.ceil((need - full) / Math.max(0.1, mul * prod)));
  const why = [];
  if (full - cap >= 0.5) why.push(`신입 적응도 ${Math.round(P.ramp.cs * 100)}%`);
  if (crowd) why.push(`자리 부족 ${P.headcount}명/${c.seats}석(전원 생산성 −30%)`);
  if (ov > 0) why.push(`관리 부담 ${ov}명분 초과`);
  if (c.morale < 45) why.push(`사기 ${Math.round(c.morale)}`);
  if (c.founder.energy < 35) why.push('대표 체력 저하');
  return {need, cap, full, raw, more, prod, per, n, ramp:P.ramp.cs, crowd, ov, why, gap:gapOf(cap), gapFull:gapOf(full)};
}
const csTxt = x => x >= 10 ? Math.round(x) + '' : x.toFixed(1);
const csShort = S => S.gap <= 0.25 ? '다음 달엔 해소 예상' : S.gapFull <= 0.25 ? '신입 적응 중 — 더 뽑지 않아도 됨'
  : S.raw >= S.need ? (S.crowd ? '인원은 충분, 자리 부족이 원인' : '인원은 충분, 생산성 저하가 원인') : `약 ${S.more}명 더 필요`;
/* 경고 문구: 지금 무엇을 하면 되는지까지 */
function csAdvice(S){
  const why = S.why.length ? S.why.join(' · ') : `생산성 ${Math.round(S.prod * 100)}%`;
  if (S.gap <= 0.25) return ['gold', '다음 달에는 버틸 만합니다.'];
  if (S.gapFull <= 0.25) return ['gold', `뽑아 둔 인원으로 충분합니다. ${S.crowd ? '자리 부족을 풀거나 ' : ''}1~2개월 적응하면 해소됩니다. 더 뽑지 않아도 됩니다.`];
  if (S.raw >= S.need) return ['bad', `인원(${S.n}명)은 충분하지만 ${why} 때문에 다 돌지 못합니다. ${S.crowd ? '사무실 이전이 먼저입니다 — 더 뽑으면 더 붐빕니다.' : S.ov > 0 ? '운영 인력이나 COO로 관리 부담부터 줄이세요.' : '사기·체력을 회복하면 나아집니다.'}`];
  return ['bad', `약 ${S.more}명 더 필요합니다.${S.why.length ? ` 응대를 깎는 요인: ${why}.` : ''}${S.crowd ? ' 자리도 함께 늘리세요.' : ''}`];
}
function alerts(c){
  const out = [], L = c.last, rw = rwEff(c), cashRw = c.runway(), room = loanRoom(c), e = c.effects();
  if (rw < 4) out.push(['bad', 'alert', `런웨이 ${rw.toFixed(1)}개월 (남은 대출 한도 포함) — 이대로면 ${Math.max(1, Math.floor(rw))}개월 뒤 파산 위기입니다.`]);
  else if (rw < 8) out.push(['gold', 'alert', `런웨이 ${rw.toFixed(1)}개월 (남은 대출 한도 포함). 투자 유치나 비용 조정을 준비하세요.`]);
  if (cashRw < 1 && room > 0 && rw !== Infinity) out.push(['gold', 'bank', `현금이 바닥나 대출로 메우는 중입니다. 남은 대출 한도 ${won(room)} — 새 비용을 늘리기 전에 런웨이를 확인하세요.`]);
  if (L && L.gap > 0.25){
    const S = csInfo(c), [tone, tip] = csAdvice(S);
    out.push([tone, 'headset', `고객지원 부족으로 지난달 이탈이 늘었습니다. 다음 달 응대 능력 ${csTxt(S.cap)} / 필요 ${csTxt(S.need)}명분 — ${tip}`]);
  }
  else if (L && c.month > 3 && L.churn > c.I.churn * 1.5){
    const top = churnInfo(c).parts[0];
    if (top && top.v > 0) out.push(['gold', 'chartdown', `지난달 이탈률 ${pct(L.churn)} — 업종 기본 ${pct(c.I.churn)}보다 많이 떠납니다. 가장 큰 원인은 <b>${top.label}</b>. <a href="#" data-ui="tab:growth">이탈률 풀이 보기</a>`]);
  }
  if (c.headcount > c.seats) out.push(['bad', 'seat', `자리가 ${c.headcount - c.seats}석 모자랍니다. 사무실을 옮기세요.`]);
  if (c.debt > 60) out.push(['gold', 'bug', `기술부채 ${Math.round(c.debt)} — 유지보수 비중을 늘리세요.`]);
  if (c.overload(e) > 0) out.push(['gold', 'folder', `관리 부담 ${c.overload(e)}명분 초과 — 경영지원 인력이 필요합니다.`]);
  if (c.founder.energy < 30) out.push(['bad', 'tired', `창업자 체력 ${Math.round(c.founder.energy)} — 쓰러지기 전에 쉬어야 합니다.`]);
  if (c.investorSeats() && c.board.conf < 35) out.push(['bad', 'board', `이사회 신뢰 ${Math.round(c.board.conf)} — 경영권이 흔들립니다.`]);
  if (c.cofActive && c.cofounder.rel < 35) out.push(['bad', 'users', `공동창업자와의 관계가 위태롭습니다 (${Math.round(c.cofounder.rel)}).`]);
  if (!c.activeProj) out.push(['gold', 'code', '진행 중인 로드맵이 없습니다. 개발력의 70%가 놀고 있어요.']);
  if (canRaise(c)) out.push(['good', 'coin', `${ROUNDS[c.roundIdx].name} 투자 유치 조건을 충족했습니다.`]);
  return out;
}

/* ---------- 평행우주 · 창간호 예언 ---------- */
function prophStrip(c){
  const P = prophecy(c); if (!P) return '';
  const st = prophecyState(c, P);
  const s = st === 'broken' ? (P.k === 'star' ? '기대가 무너졌다' : '예언을 깼다') : st === 'kept' ? '예언대로 됐다'
    : P.k === 'doom' ? `3년까지 ${P.until - c.month}개월` : P.k === 'nobig' ? '아직 엑싯 전' : '기대 속에';
  return `<div class="proph ${st} ${P.k}"><span class="k">${ic('star', 'sm')}창간호 예언</span><b>「${esc(P.t)}」</b><span class="p num">평행우주 ${P.p}%</span><span class="st">${s}</span></div>`;
}
/* 생존 곡선: 파산하지 않은 평행우주 (검정 선) · 상장·매각한 곳 (금색) · 지금 달 (빨강) */
function survivalSvg(S, M){
  const W = 320, H = 104, pl = 4, pr = 6, pt = 8, pb = 17, N = S.B, MM = MAX_MONTHS;
  const X = m => pl + (m - 1) / (MM - 1) * (W - pl - pr), Y = v => pt + (1 - v / N) * (H - pt - pb);
  let a = '', e = '';
  for (let m = 1; m <= MM; m++){ a += (m > 1 ? 'L' : 'M') + X(m).toFixed(1) + ' ' + Y(S.alive[m]).toFixed(1); e += (m > 1 ? 'L' : 'M') + X(m).toFixed(1) + ' ' + Y(S.exited[m]).toFixed(1); }
  const base = `L${X(MM).toFixed(1)} ${Y(0).toFixed(1)}L${X(1).toFixed(1)} ${Y(0).toFixed(1)}Z`, m = clamp(M, 1, MM);
  let ticks = '';
  for (let y = 1; y <= 10; y++){ const x = X(y * 12).toFixed(1); ticks += `<line x1="${x}" x2="${x}" y1="${Y(0)}" y2="${Y(0) + 3}" stroke="#857c6b"/>`; if (y === 1 || y === 5 || y === 10) ticks += `<text x="${x}" y="${H - 3}" text-anchor="${y === 10 ? 'end' : 'middle'}">${y}년</text>`; }
  return `<svg class="surv" viewBox="0 0 ${W} ${H}" role="img" aria-label="평행우주 생존 곡선">
    <path d="${a}${base}" fill="#13805a" fill-opacity=".13"/><path d="${e}${base}" fill="#c4870a" fill-opacity=".38"/>
    <path d="${a}" fill="none" stroke="#1a1814" stroke-width="1.6" stroke-linejoin="round"/>
    <line x1="${pl}" x2="${W - pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="#1a1814"/>${ticks}
    <line x1="${X(m).toFixed(1)}" x2="${X(m).toFixed(1)}" y1="${pt}" y2="${Y(0)}" stroke="#cf3420" stroke-width="1.2" stroke-dasharray="3 2"/>
    <circle cx="${X(m).toFixed(1)}" cy="${Y(S.alive[m]).toFixed(1)}" r="3.6" fill="#cf3420" stroke="#fffcf4" stroke-width="1.4"/></svg>`;
}
const topTxt = (r, N) => { const t = r / N * 100; return (t < 10 ? t.toFixed(1) : Math.round(t)) + '%'; };
function universeSec(c, ui){
  const N = Universe.N;
  if (Universe.running(c)) return sec('평행우주', `<div class="uni-wait"><span>같은 세상에서 출발한 평행우주 ${num(N)}개를 여는 중</span><div class="bar"><i style="width:${(Universe.progress() * 100).toFixed(1)}%"></i></div></div>`, '같은 세상 · 같은 조건 · 다른 선택');
  if (!Universe.ready(c)) return '';
  const S = Universe.sum(c), M = clamp(c.month, 1, MAX_MONTHS), r = Universe.rank(c, M, scoreNow(c)), pr = M > 2 && ui.urank && ui.urank[M - 1];
  const alive = S.alive[M], ex = S.exited[M];
  const delta = pr && pr !== r ? `<span class="${r < pr ? 'up' : 'dn'}">${r < pr ? '▲' : '▼'}${num(Math.abs(pr - r))}</span>` : '';
  const news = universeNews(c, M - 1);
  const rankHtml = M <= 1 && !c.over ? `<div class="label">${num(N)}개의 당신</div><div class="v"><span>모두 같은 출발선</span></div><div class="hint">다음 달부터 선택이 갈립니다</div>`
    : `<div class="label">${num(N)}개의 당신 중</div><div class="v"><b class="num">${num(r)}</b><span>번째</span>${delta}</div><div class="hint">상위 ${topTxt(r, N)} · 지금 평가 점수로</div>`;
  return sec('평행우주', `<div class="uni">
      <div class="uni-rank">${rankHtml}</div>
      <div class="uni-chart">${survivalSvg(S, M)}</div>
      <div class="uni-cnt"><div><b class="num">${num(alive - ex)}</b><small>버티는 중</small></div><div class="gold"><b class="num">${num(ex)}</b><small>상장·매각</small></div><div class="bad"><b class="num">${num(N - alive)}</b><small>파산</small></div></div>
    </div>${news.length ? `<div class="uni-news">${news.map(([t, x]) => `<div class="${t}">${ic(t === 'good' ? 'trophy' : 'chartdown', 'sm')}<span>${esc(x)}</span></div>`).join('')}</div>` : ''}`, '같은 세상 · 같은 조건 · 다른 선택');
}

/* ---------- 개요 ---------- */
function tabOverview(c, ui){
  const L = c.last, h = c.history, e = c.effects(), hd = headline(c, ui);
  const prev = h.length >= 2 ? h[h.length - 2] : null, rw = rwEff(c), room = loanRoom(c);
  let s = `<div class="kicker">${hd.k}</div><h2 class="headline">${esc(hd.t)}</h2><p class="lede">${esc(hd.s)}</p>`;
  s += prophStrip(c);
  const al = alerts(c);
  if (al.length) s += `<div class="alerts">${al.map(([t, i, x]) => `<div class="alert ${t}">${ic(i, 'sm')}<span>${x}</span></div>`).join('')}</div>`;
  s += `<div class="stats">
    ${stat('월 매출 (MRR)', won(c.mrr), prev ? `<span class="${toneOf(c.mrr - prev.mrr)}">${sgn(c.mrr - prev.mrr)}</span> 전월 대비` : '첫 달')}
    ${stat(c.I.who, num(c.customers) + `<small>${unitOf(c)}</small>`, L ? `<span class="good">+${num(L.newC)}</span> / <span class="bad">−${num(L.lost)}</span>` : '')}
    ${stat('월 순이익', L ? won(L.net) : '—', L ? `EBITDA ${won(L.ebitda)}` : '', L ? toneOf(L.net) : '')}
    ${stat('런웨이', rwTxt(rw), `현금 ${won(c.cash + c.treasuryTotal())}${room > 0 ? ` · 대출 여유 ${won(room)}` : ''}`, rw < 6 ? 'bad' : '')}
  </div>`;
  s += cardStrip(c);
  s += universeSec(c, ui);
  const ms = h.map(x => x.month);
  s += `<div class="grid2" style="margin-bottom:18px">${chartCard('월 매출', won(c.mrr), COL.blue, lineChart([{v:h.map(x => x.mrr), color:COL.blue, w:2.2, fill:true}], {months:ms, w:420, h:170}))}${chartCard('현금', won(c.cash), COL.gold, lineChart([{v:h.map(x => x.cash), color:COL.gold, w:2.2, fill:true}], {months:ms, w:420, h:170}))}</div>`;
  const next = MILESTONES.find(m => !c.milestones[m.id]);
  let side = '';
  if (next) side += `<div class="label">다음 목표</div><div class="serif" style="font-weight:800;font-size:16px;margin:2px 0 6px">${next.name}</div><div class="bar gold"><i style="width:${(clamp(next.prog(c), 0, 1) * 100).toFixed(1)}%"></i></div><div class="hint" style="margin-top:4px">${esc(next.txt(c))}</div>`;
  const P = c.activeProj && PROJ[c.activeProj];
  let prj = P ? `<div class="label">개발 중</div><div class="row"><b>${P.name}</b><span class="sp"></span><span class="num">${Math.round((c.projProgress[P.id] || 0) / projCost(c, P) * 100)}%</span></div><div class="bar"><i style="width:${clamp((c.projProgress[P.id] || 0) / projCost(c, P), 0, 1) * 100}%"></i></div>`
    : `<div class="label">개발 중</div><div class="hint">없음 — <a href="#" data-ui="tab:product">제품 지면</a>에서 고르세요.</div>`;
  const W = c.Wm, cl = climateLabel(W);
  s += `<div class="front-grid">
    <div style="--tc:${COL.gold}">${side || '<div class="hint">모든 목표를 이뤘습니다.</div>'}</div>
    <div style="--tc:${COL.plum}">${prj}</div>
    <div style="--tc:${cl.tone === 'good' ? COL.green : cl.tone === 'bad' ? COL.red : COL.blue}"><div class="label">바깥 사정</div><div class="row" style="margin:2px 0 4px"><b class="${cl.tone}">${cl.t}</b></div>
      <div class="hint">경기 ${W.econ >= 1.03 ? '호조' : W.econ <= 0.95 ? '둔화' : '보합'}${W.rates ? ' · 고금리' : ''}${W.ai ? ' · AI 열풍' : ''}${W.boom ? ' · 투자 붐' : ''}</div></div>
  </div>`;
  return s;
}

/* ---------- 경영 원칙 ---------- */
const cardCol = k => CARD_CAT[CARDS[k].cat][1];
function cardStrip(c){
  const held = c.cards || [], slots = cardSlots(c), cb = combosOf(c);
  let chips = held.map(k => `<span class="slot" style="--cc:${cardCol(k)}">${esc(CARDS[k].name)}</span>`).join('');
  for (let i = held.length; i < slots; i++) chips += '<span class="slot empty">빈 칸</span>';
  chips += cb.map(x => `<span class="slot combo">${ic('star', 'sm')}${esc(x.name)}</span>`).join('');
  return `<div class="principles"><span class="label">경영 원칙 ${held.length}/${slots}</span><div class="slots">${chips}</div><a href="#" data-ui="tab:founder" class="more">자세히</a></div>`;
}
function cardsSec(c){
  const held = c.cards || [], slots = cardSlots(c), known = knownCombos();
  const since = k => { const L = (c.cardLog || []).filter(x => x.k === k && !x.out).pop(); return L ? ymS(L.m) + '부터' : ''; };
  let s = '<div class="items">';
  for (const k of held){ const K = CARDS[k];
    s += `<div class="item"><div class="glyph" style="color:${cardCol(k)}">${ic('star')}</div><div><div class="t">${esc(K.name)} <small class="dim">${CARD_CAT[K.cat][0]} · ${since(k)}</small></div>
      <div class="d"><span class="good">▲ ${esc(K.up.join(' · '))}</span><br><span class="bad">▼ ${esc(K.down.join(' · '))}</span></div></div><div class="acts"></div></div>`; }
  for (let i = held.length; i < slots; i++) s += '<div class="item off"><div class="glyph">' + ic('plus') + '</div><div><div class="t">빈 칸</div><div class="d">다음 워크숍에서 채울 수 있습니다.</div></div><div class="acts"></div></div>';
  for (const cb of combosOf(c)) s += `<div class="item"><div class="glyph fill">${ic('star')}</div><div><div class="t">숨은 조합 「${esc(cb.name)}」</div><div class="d">${esc(CARDS[cb.a].name)} + ${esc(CARDS[cb.b].name)} — ${esc(cb.d)}</div></div><div class="acts"></div></div>`;
  s += '</div>';
  s += `<p class="hint">새 원칙은 창업 첫날 · 투자 유치 · 연말 워크숍에 세 장씩 옵니다. 칸은 시리즈 A(또는 2년 차)와 시리즈 B(또는 4년 차)에 하나씩 늘어납니다. 모든 원칙에는 단점이 있으니, 회사 사정이 바뀌면 바꿔 끼우세요.</p>`;
  s += `<div class="combo-book">${COMBOS.map(cb => known.has(cb.id) ? `<span class="on">${esc(cb.name)}<small>${esc(CARDS[cb.a].name)} + ${esc(CARDS[cb.b].name)}</small></span>` : '<span>???<small>아직 찾지 못한 조합</small></span>').join('')}</div>`;
  return s;
}

/* ---------- 숙적 ---------- */
const NEM_COL = {flex:'#c4870a', grind:'#13805a', poet:'#7c3f9c', boss:'#8a5a2b'};
function nemPanel(c){
  const N = c.nem; if (!N) return '';
  const rv = nemRv(c), A = NEM_ARCH[N.arch];
  if (!N.met && !N.comps.length) return sec('숙적', `<div class="nem-card unknown"><div class="nem-face q">?</div><div><div class="kicker">숙적</div><h3>아직 정체를 모른다</h3><p class="hint">${rv ? esc(josa(rv.name, '이/가')) + ' 시장에 들어오면 그 회사 대표와 만나게 됩니다.' : ''} 소문으로는 꽤 이상한 사람이라고 합니다.</p></div></div>`);
  const alive = rv && rv.alive;
  const rec = [`맞대결 <b>${N.wins}승 ${N.losses}패</b>`, `역전 ${N.flips}번`].concat(N.truce ? ['휴전 중'] : []);
  const past = N.comps.map(x => `${esc(x.name)} (${({bankrupt:'폐업', acquired:'매각', withdraw:'철수', ours:'우리가 인수'})[x.fate] || '퇴장'})`).join(' → ');
  const line = alive ? nemLine(c, N.lead === true ? 'overtake' : N.lead === false ? 'overtaken' : 'intro', alive ? c.month : 0) : (A.down[(N.comps[N.comps.length - 1] || {}).fate] || '');
  return sec('숙적', `<div class="nem-card" style="--nc:${NEM_COL[N.arch]}"><canvas class="nem-face" width="30" height="30" data-portrait="nem_${N.arch}"></canvas>
    <div><div class="kicker">${esc(A.name)} · ${esc(A.title)}</div><h3>${esc(N.name)}<small>${alive ? esc(rv.name) + ' 대표' : '지금은 회사가 없다'}</small></h3>
    <p class="q">${alive ? '"' + esc(line) + '"' : esc(line)}</p>
    <div class="nem-rec">${rec.join(' · ')}${past ? `<br><small class="dim">거쳐 간 회사: ${past}</small>` : ''}</div></div></div>`, alive ? (N.lead === true ? '고객 수 우리가 앞섬' : N.lead === false ? '고객 수 숙적이 앞섬' : '') : '');
}

/* ---------- 시장 ---------- */
function tabMarket(c){
  const I = c.I, e = c.effects(), L = c.last, tam = I.tam * e.tam;
  const act = c.rivals.filter(r => r.entered);
  let s = `<p class="lede">${I.desc}</p>`;
  s += `<div class="stats">
    ${stat('시장 규모', num(tam) + `<small>${unitOf(c)}</small>`, I.gate && !(e.licensed || e.certified) ? '<span class="bad">규제로 일부만 열림</span>' : '전체')}
    ${stat('우리 점유율', pct(c.customers / tam), `${num(c.customers)}${unitOf(c)}`)}
    ${stat('경쟁 압력', L ? (L.comp >= 1 ? '우세' : '열세') : '—', L ? `전환 ×${L.comp.toFixed(2)}` : '', L ? (L.comp >= 1 ? 'good' : 'bad') : '')}
    ${stat('시장 포화', L ? pct(1 - L.sat, 0) : '—', '높을수록 신규 유입이 어렵습니다')}
  </div>`;
  const ratio = c.price / I.market;
  s += sec('가격', `<div class="ctl"><span class="k">${ic('tag', 'sm')}월 요금</span>
    <input type="range" min="${I.minP}" max="${I.maxP}" step="${I.pStep}" value="${c.price}" data-set="price">
    <span class="v" data-show="price">${won(c.price)}</span>
    <span class="note">시장 평균 ${won(I.market)} · 지금 <b class="${ratio > 1.15 ? 'bad' : ratio < 0.85 ? 'gold' : ''}">${Math.round(ratio * 100)}%</b>. 비싸면 전환이 줄고 이탈이 늘며, 싸면 매출이 줄어듭니다. 가격 민감도 ${I.elasticity}</span></div>`);
  s += nemPanel(c);
  const isNem = rv => c.nem && (rv.id === c.nem.rid || c.nem.comps.some(x => x.name === rv.name));
  let rows = '';
  for (const rv of c.rivals){
    const st = rivalStatus(rv), T = RIVAL_TYPES[rv.type];
    const acts = rv.alive && rv.entered ? B('비교 광고', ['rivalAd', rv.id], {dis:c.month - (c.flags.rivalAdM || -99) < 3, title:'3개월에 한 번. 비용 = max(5천만, MRR×0.5)'})
      + (rivalBuyable(c, rv) ? B(`인수 ${won(rivalValue(c, rv))}`, ['rivalBuy', rv.id], {dis:rivalValue(c, rv) > c.cash}) : '') : '';
    rows += `<tr class="${rv.alive ? '' : 'sub'}"><td><b>${esc(rv.name)}</b>${isNem(rv) && (c.nem.met || !rv.alive) ? ' <span class="tag bad">숙적</span>' : ''}<br><small class="dim">${T.name}</small></td>
      <td class="r num">${rv.entered ? num(rv.cust) : '—'}</td><td class="r num">${rv.entered ? Math.round(rv.q) : '—'}</td><td class="r num">${rv.entered ? Math.round(rv.b) : '—'}</td>
      <td class="r num">${won(rv.price)}</td><td class="lead"><span class="tag ${st.tone}">${st.t}</span></td><td class="r rest">${acts}</td></tr>`;
  }
  rows = `<tr class="us"><td><b>${esc(c.name)}</b><br><small class="dim">우리</small></td><td class="r num">${num(c.customers)}</td><td class="r num">${Math.round(c.quality)}</td><td class="r num">${Math.round(c.brand)}</td><td class="r num">${won(c.price)}</td><td></td><td></td></tr>` + rows;
  s += sec('경쟁 구도', `<div class="tw"><table class="t stack" style="--n:4"><tr><th>회사</th><th class="r">고객</th><th class="r">품질</th><th class="r">브랜드</th><th class="r">가격</th><th class="mx">상태</th><th class="mx"></th></tr>${rows}</table></div>
    <p class="hint">출시 전 경쟁사는 언젠가 시장에 들어옵니다. 자금난에 빠진 경쟁사는 시리즈 시드 이후 인수할 수 있습니다.</p>`);
  if (c.history.length > 1){
    const cols = [COL.blue, COL.teal, COL.plum, COL.orange, COL.slate];
    const ser = [{v:c.history.map(x => x.customers), color:COL.red, w:2.6, fill:.1}].concat(c.rivals.map((rv, i) => ({v:c.history.map(x => x.rivals ? x.rivals[i] || 0 : 0), color:cols[i % cols.length], w:1.2})));
    s += sec('고객 수 추이', lineChart(ser, {months:c.history.map(x => x.month), fmt:v => num(v)}) + legend([[c.name, COL.red]].concat(c.rivals.map((rv, i) => [rv.name, cols[i % cols.length]]))));
  }
  if (c.rnews.length) s += sec('업계 소식', `<div class="feed-list">${c.rnews.slice(-10).reverse().map(n => `<div class="fi ${n.tone}">${ic('swords')}<span><span class="num dim">${ymS(n.m)}</span> ${esc(n.t)}</span></div>`).join('')}</div>`);
  return s;
}

/* ---------- 팀 ---------- */
function tabTeam(c){
  const e = c.effects(), tf = c.tfx(), O = OFFICES[c.office], nx = OFFICES[c.office + 1];
  let s = `<div class="stats">
    ${stat('구성원', `${c.headcount}<small>/${c.seats}석</small>`, c.headcount > c.seats ? '<span class="bad">자리 부족</span>' : O.name, c.headcount > c.seats ? 'bad' : '')}
    ${stat('월 인건비', won(c.payroll() * 1.1), '4대보험 포함')}
    ${stat('이번 달 채용 여력', c.hireCapacity() + '명', '경영지원·브랜드·평판으로 늘어남')}
    ${stat('생산성', Math.round(c.productivity(e, tf) * 100) + '%', c.overload(e, tf) ? `<span class="bad">관리 부담 ${c.overload(e, tf)}명분 초과</span>` : '관리 부담 없음')}
  </div>`;
  s += meter('사기', c.morale, 100, c.morale < 40 ? 'bad' : c.morale > 70 ? 'good' : '');
  const S = csInfo(c), csOn = S.need > 0.3;
  if (csOn) s += `<div class="cs-meter">${meter('고객 응대', S.cap, S.need, S.gap > 0.25 && csAdvice(S)[0] === 'bad' ? 'bad' : S.cap >= S.need ? 'good' : '', `${csTxt(S.cap)} / ${csTxt(S.need)}명분`)}</div>`;
  let rows = '';
  const hn = Math.min(3, c.hireCapacity()) || 3;
  for (const k of ROLE_KEYS){
    const R = ROLES[k], n = c.staff[k], p = c.pipeline[k];
    rows += `<tr><td>${ic(R.icon, 'sm')} <b>${R.label}</b><br><small class="dim">${R.desc}</small></td>
      <td class="r num">${n}${p ? ` <small class="good">+${p}</small>` : ''}</td><td class="r num">${n ? Math.round(c.ramp[k] * 100) + '%' : '—'}</td>
      <td class="r num">${won(R.salary * c.salaryLevel)}</td>
      <td class="r num rw-after"><small class="m-only dim">${hn}명 더 뽑으면 런웨이 </small>${c.hireCapacity() ? rwArrow(c, ['hire', k, Math.min(3, c.hireCapacity())]) : '—'}</td>
      <td class="r acts">${B('−1', ['fire', k, 1], {dis:!n})} ${B('+1', ['hire', k, 1], {dis:!c.hireCapacity(), title:impactTxt(c, ['hire', k, 1])})} ${B('+3', ['hire', k, 3], {dis:c.hireCapacity() < 2, title:impactTxt(c, ['hire', k, 3])})}</td></tr>`;
  }
  const rwNow = rwEff(c);
  s += sec('직원', `<div class="tw"><table class="t staff"><tr><th>직군</th><th class="r">인원</th><th class="r">적응도</th><th class="r">월급</th><th class="r">${hn}명 더 뽑으면<br><small class="dim">런웨이</small></th><th></th></tr>${rows}</table></div>
    <p class="hint">지금 런웨이 <b>${rwTxt(rwNow)}</b> (남은 대출 한도 포함). 채용하면 수수료(월급의 절반)를 내고 다음 달에 입사합니다. 내보내면 월급 1개월 치 위로금과 사기 하락이 따릅니다.</p>
    ${csOn ? `<p class="hint cs-hint">${ic('headset', 'sm')} <b>다음 달 고객 응대</b> — 고객지원 ${S.n}명 × 적응도 ${Math.round(S.ramp * 100)}% × 생산성 ${Math.round(S.prod * 100)}%${tf.add.cs || tf.mul.cs !== 1 ? ' (핵심 인재 포함)' : ''} = <b>${csTxt(S.cap)}명분</b>.
      필요한 응대는 ${c.I.who} ${num(c.customers)}${unitOf(c)} ÷ 1명당 ${num(Math.round(S.per))}${unitOf(c)} = <b>${csTxt(S.need)}명분</b>.
      ${S.gap > 0.25 ? `<span class="bad">${csAdvice(S)[1]}</span>` : '신입은 30%에서 시작해 2~3개월에 걸쳐 적응하고, 자리가 모자라면 모두의 생산성이 30% 떨어집니다.'}</p>` : ''}`);
  s += AutoHire.section(c);
  s += prodSec(c);
  s += sec('인사 정책', `
    <div class="ctl"><span class="k">연봉 수준</span>${seg([[0.9, '−10%'], [1, '시장'], [1.2, '+20%'], [1.5, '+50%']], c.salaryLevel, v => ['salary', v])}<span class="v">${c.salaryLevel === 1 ? '시장 평균' : (c.salaryLevel > 1 ? '+' : '') + Math.round((c.salaryLevel - 1) * 100) + '%'}</span></div>
    <div class="ctl"><span class="k">복지</span>${seg([[0, '기본'], [1, '좋음'], [2, '최고']], c.welfare, v => ['welfare', v])}<span class="v">${won(c.headcount * [0, 3e5, 8e5][c.welfare])}/월</span></div>
    <div class="ctl"><span class="k">근무 강도</span>${seg([[0, '여유'], [1, '보통'], [2, '야근']], c.crunch, v => ['crunch', v])}<span class="v">개발 ×${[0.85, 1, 1.3][c.crunch]}</span>
      <span class="note">야근은 개발 속도를 30% 올리지만 사기·기술부채·창업자 체력·공동창업자 관계를 깎습니다.</span></div>
    <div class="row wrap" style="margin-top:10px">${B(`전사 워크숍 ${won(c.headcount * 3e5)}`, ['party'], {dis:c.partyCooldown > 0, icon:'users'})}
      ${B('스톡옵션 1% 부여', ['esop'], {dis:c.poolPct() < 0.01, icon:'gift', title:'사기 +8, 12개월간 퇴사율 절반'})}
      <span class="hint">${c.partyCooldown ? `워크숍은 ${c.partyCooldown}개월 후 다시 열 수 있습니다.` : ''}</span></div>`);
  // 핵심 인재
  let cards = '';
  if (c.cofounder){
    const cf = c.cofounder;
    cards += `<div class="person cof"><div class="row"><span class="nm">${esc(cf.name)}</span><span class="sp"></span><span class="tag">공동창업자</span></div>
      <div class="meta">${ROLES[cf.role].label} · 지분 ${pct(c.holder('cof').shares / c.totalShares())} · 베스팅 ${pct(cofVested(c), 0)}</div>
      ${cf.left ? `<div class="bad">${ymS(cf.leftM)} 회사를 떠났다</div>` : meter('관계', cf.rel, 100, cf.rel < 35 ? 'bad' : cf.rel > 70 ? 'good' : '')}
      ${!cf.left && cf.out > 0 ? `<div class="hint">휴식 중 (${cf.out}개월)</div>` : ''}</div>`;
  }
  for (const t of c.talents){
    const T = TRAITS[t.trait];
    cards += `<div class="person"><div class="row"><span class="nm">${esc(t.name)}</span><span class="sp"></span>${lvDots(t.lvl)}</div>
      <div class="meta">${ROLES[t.role].label}${t.lead ? ' 팀장' : ''} · <b>${T.name}</b> · 월 ${won(t.salary)}${t.equity ? ` · 지분 ${t.equity}%` : ''}</div>
      <div class="hint">${T.desc}</div>
      ${meter('충성도', t.loyal, 100, t.loyal < 30 ? 'bad' : t.loyal > 70 ? 'good' : '')}
      <div class="row wrap">${B('팀장 임명', ['tlead', t.id], {dis:t.lead || t.lvl < 3 || c.talents.some(x => x.lead && x.role === t.role)})}
        ${B('연봉 +15%', ['traise', t.id], {dis:c.month - (t.raisedM || 0) < 6})}${B('내보내기', ['tlet', t.id])}</div></div>`;
  }
  s += sec('핵심 인재', (cards ? `<div class="cards">${cards}</div>` : '<p class="hint">아직 핵심 인재가 없습니다.</p>'), `${c.talents.length}/${c.slots}석 · 자리는 사무실 크기로 늘어납니다`);
  let pool = '';
  for (let i = 0; i < c.tpool.length; i++){
    const t = c.tpool[i], T = TRAITS[t.trait], sign = talentSigning(t);
    pool += `<div class="person cand"><div class="row"><span class="nm">${esc(t.name)}</span><span class="sp"></span>${lvDots(t.lvl)}</div>
      <div class="meta">${ROLES[t.role].label} · <b>${T.name}</b> · 월 ${won(t.salary)}${t.equity ? ` · 지분 ${t.equity}% 요구` : ''}</div>
      <div class="hint">${T.desc}</div>
      <div class="impact">${impactTxt(c, ['talent', i])}</div>
      ${B(`영입 (사이닝 ${won(sign)})`, ['talent', i], {dis:c.talents.length >= c.slots || sign > c.cash, cls:'sm'})}</div>`;
  }
  s += sec('영입 후보', pool ? `<div class="cards">${pool}</div>` : '<p class="hint">이번 분기 후보를 모두 만났습니다.</p>', '분기마다 새 후보');
  // 임원
  let ex = '';
  for (const k in EXECS){
    const E = EXECS[k], has = c.execs[k];
    ex += `<div class="item ${has ? '' : c.roundIdx < E.req ? 'off' : ''}"><div class="glyph ${has ? 'fill' : ''}">${ic(E.icon)}</div>
      <div><div class="t">${E.name}${has ? ` <small class="dim">${ymS(has)} 합류</small>` : ''}</div><div class="d">${E.desc} · 월 ${won(E.salary)} · 지분 ${E.equity}%</div>${!has && c.roundIdx >= E.req ? `<div class="impact">${impactTxt(c, ['exec', k])}</div>` : ''}</div>
      <div class="acts">${has ? '<span class="tag good">재직</span>' : c.roundIdx < E.req ? `<span class="tag dim">${ROUNDS[E.req - 1].name} 이후</span>` : B(`영입 ${won(E.salary * 2)}`, ['exec', k], {dis:E.salary * 2 > c.cash})}</div></div>`;
  }
  s += sec('임원진', `<div class="items">${ex}</div>`);
  s += sec('사무실', `<div class="item"><div class="glyph fill">${ic('building')}</div><div><div class="t">${O.name}</div><div class="d">${O.seats}석 · 월세 ${won(O.rent)} · 핵심 인재 ${O.slots}석</div></div><div class="acts"></div></div>
    ${nx ? `<div class="item"><div class="glyph">${ic('arrow')}</div><div><div class="t">${nx.name}</div><div class="d">${nx.seats}석 · 월세 ${won(nx.rent)} · 핵심 인재 ${nx.slots}석 · 이전 비용 ${won(nx.cost)}</div><div class="impact">${impactTxt(c, ['office'])}${c.headcount <= O.seats * 0.6 ? ' · 아직 지금 자리의 60%도 차지 않았습니다' : ''}</div></div><div class="acts">${B('이전', ['office'], {dis:nx.cost > c.cash})}</div></div>` : ''}`);
  return s;
}

/* ---------- 제품 ---------- */
function tabProduct(c){
  const e = c.effects(), dp = c.devPoints(e), road = dp * (1 - c.maintPct / 100);
  let s = `<div class="stats">
    ${stat('품질', Math.round(c.quality), c.quality < 40 ? '<span class="bad">불만이 쌓입니다</span>' : c.quality > 70 ? '<span class="good">입소문이 납니다</span>' : '보통', '')}
    ${stat('기술부채', Math.round(c.debt), c.debt > 60 ? '<span class="bad">개발이 느려집니다</span>' : '관리 가능', c.debt > 60 ? 'bad' : '')}
    ${stat('PMF', Math.round(c.pmf), c.pmf >= 50 ? '<span class="good">시장이 원한다</span>' : '50이 되면 시장 적합', c.pmf >= 50 ? 'good' : '')}
    ${stat('월 개발력', Math.round(dp), `로드맵 ${Math.round(road)} · 유지보수 ${Math.round(dp - road)}`)}
  </div>`;
  s += `<div class="ctl"><span class="k">${ic('broom', 'sm')}유지보수 비중</span><input type="range" min="0" max="100" step="5" value="${c.maintPct}" data-set="maint"><span class="v" data-show="maint">${c.maintPct}%</span>
    <span class="note">높이면 품질이 오르고 기술부채가 줄지만, 로드맵이 느려집니다.</span></div>`;
  const P = c.activeProj && PROJ[c.activeProj];
  if (P){
    const cost = projCost(c, P), prog = c.projProgress[P.id] || 0, left = Math.max(0, cost - prog);
    s += sec('개발 중', `<div class="item active"><div class="glyph fill">${ic(P.icon)}</div><div><div class="t">${P.name}</div><div class="d">${P.desc}</div>
      <div class="bar" style="margin-top:6px"><i style="width:${(prog / cost * 100).toFixed(1)}%"></i></div><div class="hint">${Math.round(prog)} / ${cost} · 약 ${road > 0 ? Math.ceil(left / road) : '∞'}개월 남음</div></div>
      <div class="acts">${B('중단', ['projStop'])}</div></div>`);
  }
  const avail = [], locked = [], done = [];
  for (const p of PROJECTS){
    if (p.ind && !p.ind.includes(c.ind)) continue;
    if (c.done[p.id]) done.push(p);
    else if ((p.req || []).every(r => c.done[r])) avail.push(p); else locked.push(p);
  }
  avail.sort((a, b) => (b.key ? 1 : 0) - (a.key ? 1 : 0) || projCost(c, a) - projCost(c, b));
  const row = (p, kind) => {
    const cost = projCost(c, p), prog = c.projProgress[p.id] || 0, active = c.activeProj === p.id;
    const est = road > 0 ? Math.ceil(Math.max(0, cost - prog) / road) : '∞';
    return `<div class="item ${kind === 'locked' ? 'off' : ''} ${active ? 'active' : ''}"><div class="glyph ${p.key ? 'fill' : ''}">${ic(p.icon)}</div>
      <div><div class="t">${p.name}${p.key ? ' <span class="tag gold">핵심</span>' : ''}${p.rep && c.repCount[p.id] ? ` <small class="dim">${c.repCount[p.id]}회 완료</small>` : ''}</div>
      <div class="d">${p.desc}${kind === 'locked' ? ` · <b>선행: ${(p.req || []).filter(r => !c.done[r]).map(r => PROJ[r].name).join(', ')}</b>` : ''}</div></div>
      <div class="acts"><span class="num dim" style="font-size:12px">${cost}${prog > 0 ? ` (${Math.round(prog / cost * 100)}%)` : ''} · ${est}개월</span>${kind === 'avail' && !active ? B(c.activeProj ? '전환' : '시작', ['proj', p.id]) : ''}</div></div>`;
  };
  s += sec('로드맵', `<div class="items">${avail.map(p => row(p, 'avail')).join('')}</div>`, '숫자는 필요한 개발력 · 중단해도 진행분은 남습니다');
  if (locked.length) s += sec('잠긴 프로젝트', `<div class="items">${locked.map(p => row(p, 'locked')).join('')}</div>`);
  if (done.length) s += sec('출시한 것', `<div class="items">${done.map(p => `<div class="item"><div class="glyph">${ic(p.icon)}</div><div><div class="t">${p.name}</div><div class="d">${p.desc}</div></div><div class="acts"><span class="num dim">${ymS(c.done[p.id])}</span></div></div>`).join('')}</div>`);
  return s;
}

/* ---------- 성장 ---------- */
/* 광고비 눈금: 적은 금액은 촘촘히(50만부터), 많은 금액은 예전처럼 고르게. 슬라이더 값은 눈금 번호다 */
const budgetStops = (c, ch) => stopsTo(budgetMax(c, ch));
function stopsTo(mx){
  const step = Math.max(1e5, niceStep(mx / 50)), out = [0];
  for (let p = 1e5; p < step * 5; p *= 10) for (const f of [1, 1.5, 2, 3, 4, 5, 7]){ const v = Math.round(f * p); if (v >= 5e5 && v < step * 5 && v < mx) out.push(v); }
  for (let v = step * 5; v < mx; v += step) out.push(v);
  out.push(mx);
  return out;
}
function stopAt(st, v){ let b = 0; for (let i = 1; i < st.length; i++) if (Math.abs(st[i] - v) < Math.abs(st[b] - v)) b = i; return b; }

function tabGrowth(c){
  const e = c.effects(), L = c.last, cap = c.mktCapacity(e), sp = c.totalSpend(e);
  let s = `<div class="stats">
    ${stat('월 광고비', won(sp), `관리 역량 ${won(cap)}`, sp > cap ? 'bad' : '')}
    ${stat('브랜드', Math.round(c.brand), '모든 채널 효율에 영향')}
    ${stat('지난달 이탈률', L ? pct(L.churn) : '—', `업종 평균 ${pct(c.I.churn)}`, L && L.churn > c.I.churn * 1.3 ? 'bad' : '')}
    ${stat('지난달 신규', L ? num(L.newC) + `<small>${unitOf(c)}</small>` : '—', L && L.newC ? `고객당 광고비 ${won(sp / Math.max(1, L.chan.search + L.chan.social + L.chan.partner + L.chan.pr))}` : '')}
  </div>`;
  if (sp > cap) s += `<div class="alert">${ic('alert', 'sm')}<span>광고비가 마케터가 관리할 수 있는 한도를 넘었습니다. 넘는 만큼 효율이 떨어집니다. 마케터를 늘리세요.</span></div>`;
  let ctl = '';
  for (const ch of CHANNELS){
    const st = budgetStops(c, ch.id), off = ch.id === 'partner' && !e.partner;
    ctl += `<div class="ctl"><span class="k">${ic(ch.icon, 'sm')}${ch.name}</span>
      <input type="range" min="0" max="${st.length - 1}" step="1" value="${stopAt(st, c.budgets[ch.id])}" data-set="budget:${ch.id}" data-mx="${budgetMax(c, ch.id)}" aria-label="${ch.name} 월 예산" aria-valuetext="${won(c.budgets[ch.id])}"${off ? ' disabled' : ''}>
      <span class="v" data-show="budget:${ch.id}">${won(c.budgets[ch.id])}</span><span class="note">${ch.desc}</span></div>`;
  }
  s += sec('마케팅 예산', ctl, '매달 집행 · 왼쪽일수록 촘촘하게 조절됩니다');
  s += churnSec(c);
  if (L){
    const parts = Object.keys(SOURCE_META).map(k => ({t:SOURCE_META[k][0], c:SOURCE_META[k][1], v:L.chan[k] || 0}));
    s += sec('지난달 유입 경로', stackBar(parts) + `<div class="legend">${parts.filter(p => p.v > 0.5).map(p => `<span><i style="background:${p.c}"></i>${p.t} ${num(p.v)}</span>`).join('')}</div>`);
  }
  if (c.history.length > 1) s += sec('신규와 이탈', lineChart([{v:c.history.map(x => x.newC), color:COL.green, w:2.2, fill:.12}, {v:c.history.map(x => x.lost), color:COL.red, w:2}], {months:c.history.map(x => x.month), fmt:v => num(v)}) + legend([['신규', COL.green], ['이탈', COL.red]]));
  return s;
}

/* ---------- 재무 ---------- */
function tabFinance(c){
  const L = c.last;
  let s = '';
  if (L){
    const r = (k, v, cls) => `<tr class="${cls || ''}"><td>${k}</td><td class="r num ${v < 0 ? 'bad' : ''}">${won(v)}</td><td class="r num dim">${L.revenue > 0 ? pct(v / L.revenue, 0) : ''}</td></tr>`;
    s += sec(`손익계산서 <small>${ym(c.month - 1)}</small>`, `<div class="tw"><table class="t"><tr><th>항목</th><th class="r">금액</th><th class="r">매출 대비</th></tr>
      ${r('매출', L.revenue)}${r('결제·스토어 수수료', -L.fees, 'sub')}${r('매출원가', -L.cogs, 'sub')}${r('매출총이익', L.gross)}
      ${r('인건비', -L.payroll, 'sub')}${r('복지', -L.welfare, 'sub')}${r('임대료', -L.rent, 'sub')}${r('기타 운영비', -L.other, 'sub')}${r('마케팅', -L.mkt, 'sub')}
      ${r('EBITDA', L.ebitda)}${r('이자', -L.interest, 'sub')}${r('법인세', -L.tax, 'sub')}${r('순이익', L.net, 'total')}</table></div>`);
  }
  if (c.history.length > 1) s += sec('월 순이익', barChart(c.history.map(x => x.net), {months:c.history.map(x => x.month)}) + legend([['흑자', COL.green], ['적자', COL.red]]));
  let lr = '';
  for (const l of LOANS){
    const lim = l.limit(c), bal = c.loans[l.id];
    lr += `<tr><td><b>${l.name}</b><br><small class="dim">${l.desc}</small></td><td class="r num">${pct(l.rate)}${c.Wm.rates ? ' <small class="bad">↑</small>' : ''}</td><td class="r num">${won(bal)}</td><td class="r num">${won(Math.max(0, lim))}</td>
      <td class="r full" style="white-space:nowrap">${B('차입', ['borrow', l.id], {dis:lim - bal <= 0})} ${B('상환', ['repay', l.id], {dis:bal <= 0})}</td></tr>`;
  }
  s += sec('대출', `<div class="tw"><table class="t stack" style="--n:3"><tr><th>상품</th><th class="r">금리</th><th class="r">잔액</th><th class="r">한도</th><th class="mx"></th></tr>${lr}</table></div><p class="hint">현금이 바닥나면 운용 자산을 팔고, 그래도 모자라면 한도 안에서 자동으로 빌립니다. 그마저 안 되면 파산입니다.</p>`);
  let tr = '';
  for (const a of ASSETS){
    const v = c.treasury[a.id], b = c.trBasis[a.id], g = v - b;
    tr += `<tr><td><b>${a.name}</b><br><small class="dim">${a.desc} · 위험 ${a.risk}</small></td><td class="r num">${won(v)}</td><td class="r num ${toneOf(g)}">${v ? sgn(g) : ''}</td>
      <td class="r full" style="white-space:nowrap"><small class="m-only dim">현금의 n% 매수 </small>${[0.1, 0.25, 0.5].map(p => B(Math.round(p * 100) + '%', ['buy', a.id, p], {dis:c.cash < 1e6 / p})).join(' ')} ${B('매도', ['sell', a.id], {dis:v <= 0})}</td></tr>`;
  }
  s += sec('여유 자금 운용', `<div class="tw"><table class="t stack" style="--n:2"><tr><th>자산</th><th class="r">평가액</th><th class="r">손익</th><th class="r mx">현금의 n% 매수</th></tr>${tr}</table></div>`, `운용 합계 ${won(c.treasuryTotal())}`);
  return s;
}

/* ---------- 투자 ---------- */
function tabInvest(c){
  const R = ROUNDS[c.roundIdx], vm = c.valMultiple(), val = c.valuation();
  let s = `<div class="stats">
    ${stat('기업가치', won(val), `ARR × ${vm.total.toFixed(1)}배`)}
    ${stat('내 지분', pct(c.founderPct()), `평가액 ${won(val * c.founderPct())}`)}
    ${stat('누적 투자 유치', won(c.totalRaised), c.rounds.length ? `${c.rounds.length}회` : '아직 없음')}
    ${stat('3개월 성장률', pct(c.growth3()), '월평균')}
  </div>`;
  if (R){
    const ch = roundChecks(c);
    s += sec(`다음 라운드 — ${R.name}`, `<div class="items">${ch.map(([t, ok, need]) => `<div class="item"><div class="glyph ${ok ? 'fill' : ''}">${ic(ok ? 'check' : need ? 'close' : 'dot')}</div><div><div class="t" style="font-weight:600">${t}</div></div><div class="acts"></div></div>`).join('')}</div>
      <div class="row wrap" style="margin-top:10px">${c.raising ? `<span class="tag gold">진행 중 — ${c.raising.left}개월 남음</span>` : B(`${R.name} 투자 유치 시작`, ['raise'], {dis:!canRaise(c), cls:'', icon:'coin'})}
      ${!c.angelDone && c.roundIdx === 0 ? B('엔젤 투자 받기', ['angel'], {cls:'', icon:'heart', title:'시드 전 한 번. 지인 투자자에게 소액을 받습니다.'}) : ''}</div>
      <p class="hint">투자 유치를 시작하면 ${c.effects().raiseFast ? 1 : 2}개월 동안 창업자가 IR에 매달립니다(개발·영업 효율 소폭 하락). 끝나면 텀시트가 도착합니다.</p>`);
  }
  let cap = '';
  const tot = c.totalShares();
  for (const h of c.holders.filter(h => h.shares > 0).sort((a, b) => b.shares - a.shares)){
    cap += `<tr><td><b>${esc(h.id === 'founder' ? c.founderName + ' (나)' : h.name)}</b>${h.round ? ` <small class="dim">${h.round}</small>` : ''}${h.board ? ' <span class="tag">이사</span>' : ''}${h.pref > 1 ? ` <span class="tag bad">${h.pref}배 우선</span>` : ''}${h.style && h.type === 'investor' ? ` <small class="dim">${INVESTOR_STYLES[h.style].name}</small>` : ''}</td>
      <td class="r num">${pct(h.shares / tot)}</td><td class="r num">${won(val * h.shares / tot)}</td></tr>`;
  }
  s += sec('주주 명부', `<div class="tw"><table class="t"><tr><th>주주</th><th class="r">지분</th><th class="r">평가액</th></tr>${cap}</table></div>`);
  if (c.investorSeats()){
    const Bd = c.board;
    s += sec('이사회', `${meter('신뢰', Bd.conf, 100, Bd.conf < 35 ? 'bad' : Bd.conf > 65 ? 'good' : '')}
      <p class="hint">투자자 이사 ${c.investorSeats()}석 · 창업자 측 ${c.founderSeats()}석. 분기마다 성장률(기대치 ${pct(ROUNDS[Math.max(0, c.roundIdx - 1)].expect, 1)}/월)과 런웨이를 평가합니다. 신뢰가 바닥나고 투자자 이사가 더 많으면 대표 해임 안건이 올라올 수 있습니다.</p>
      ${Bd.last ? `<p class="hint">최근 회의 ${ymS(Bd.last.month)}: 신뢰 <b class="${toneOf(Bd.last.d)}">${Bd.last.d > 0 ? '+' : ''}${Bd.last.d}</b></p>` : ''}
      ${Bd.history.length > 1 ? lineChart([{v:Bd.history.map(x => x.conf), color:COL.gold, w:2.2, fill:true}], {h:120, fmt:v => Math.round(v), zero:true}) : ''}`);
  }
  const ic5 = ipoChecks(c);
  s += sec('상장 (IPO)', `<div class="items">${ic5.map(([t, ok]) => `<div class="item"><div class="glyph ${ok ? 'fill' : ''}">${ic(ok ? 'check' : 'close')}</div><div><div class="t" style="font-weight:600">${t}</div></div><div class="acts"></div></div>`).join('')}</div>
    <div class="row wrap" style="margin-top:10px">${c.ipoPrep ? `<span class="tag gold">상장 준비 — ${c.ipoPrep.left}개월 남음</span>` : B('IPO 추진 (10억)', ['ipo'], {dis:!ic5.every(x => x[1]) || c.cash < 1e9, cls:'', icon:'flag'})}
    ${c.roundIdx >= 3 ? B('구주 1% 매각', ['secondary'], {dis:c.month - c.lastSecondary < 12, title:'개인 자산으로 현금화. 12개월에 한 번'}) : ''}</div>`);
  if (c.targets.length){
    s += sec('인수 후보', `<div class="items">${c.targets.map((t, i) => `<div class="item ${t.bought ? 'off' : ''}"><div class="glyph">${ic(t.kind === 'tech' ? 'cpu' : 'users')}</div>
      <div><div class="t">${t.name} <small class="dim">${t.kind === 'tech' ? '기술 인수' : '고객 인수'}</small></div><div class="d">고객 ${num(t.cust)}${unitOf(c)} · 개발자 ${t.devs}명</div></div>
      <div class="acts">${t.bought ? '<span class="tag">인수 완료</span>' : B(`인수 ${won(t.price)}`, ['acquire', i], {dis:t.price > c.cash})}</div></div>`).join('')}</div>`, '6개월마다 바뀜');
  }
  if (c.rounds.length) s += sec('투자 이력', `<div class="tw"><table class="t"><tr><th>라운드</th><th>시기</th><th>투자사</th><th class="r">금액</th><th class="r">프리머니</th></tr>${c.rounds.map(r => `<tr><td><b class="nw">${r.name}</b></td><td class="num">${ymS(r.month)}</td><td>${esc(r.vc)}</td><td class="r num">${won(r.amount)}</td><td class="r num">${won(r.pre)}</td></tr>`).join('')}</table></div>`);
  return s;
}

/* ---------- 창업자 ---------- */
function tabFounder(c){
  const F = c.founder, B0 = BACKGROUNDS[c.bg];
  let s = `<p class="lede">${esc(c.founderName)} 대표 · ${B0.name}. ${B0.desc}</p>`;
  s += `<div class="stats">
    ${stat('체력', Math.round(F.energy), F.energy < 30 ? '<span class="bad">위험</span>' : '', F.energy < 30 ? 'bad' : '')}
    ${stat('평판', Math.round(F.rep), '채용·투자 협상에 영향')}
    ${stat('개인 자산', won(c.personal), '급여 저축·구주 매각')}
    ${stat('현재 평가 점수', num(scoreNow(c)), `지분 가치 70% 기준 · 속도 ×${speedMult(c.month).toFixed(2)}`)}
  </div>`;
  s += meter('체력', F.energy, 100, F.energy < 30 ? 'bad' : F.energy > 70 ? 'good' : '') + meter('평판', F.rep, 100, 'gold');
  s += sec('경영 원칙', cardsSec(c), `${(c.cards || []).length}/${cardSlots(c)}칸 · 숨은 조합 ${knownCombos().size}/${COMBOS.length} 발견`);
  s += sec('대표 급여', `<div class="ctl"><span class="k">월 급여</span>${seg(FOUNDER_SALARY.map((x, i) => [i, x.n]), F.salary, v => ['fsalary', v])}<span class="v">${won(FOUNDER_SALARY[F.salary].v)}</span>
    <span class="note">무급이면 체력이 더 빨리 닳습니다. 적자인데 시장가를 받으면 이사회가 싫어합니다. 공동창업자도 같은 급여를 받습니다.</span></div>`);
  const cd = F.cd, row = (icon, t, d, a, k, extra) => `<div class="item"><div class="glyph">${ic(icon)}</div><div><div class="t">${t}</div><div class="d">${d}</div></div><div class="acts">${cd[k] > 0 ? `<span class="tag dim">${cd[k]}개월 후</span>` : B('하기', a, {dis:extra})}</div></div>`;
  s += sec('창업자의 한 달', `<div class="items">
    ${row('moon', '휴가', '체력 +35. 이번 달 개발·영업 −8%. 6개월에 한 번.', ['vacation'], 'vac')}
    ${row('mic', '컨퍼런스 강연', '평판 +4, 브랜드 +2, 체력 −8.', ['talk'], 'talk', F.energy < 15)}
    ${row('handshake', '투자자 네트워킹', '다음 텀시트 +1·밸류 +5%. 이사회 신뢰 +6. 체력 −6.', ['network'], 'net', F.energy < 10)}
    ${row('book', '경영 코칭', '체력 +12, 평판 +1. 비용 1,500만.', ['mentor'], 'mentor', c.cash < 1.5e7)}
  </div>`);
  return s;
}

/* ---------- 기록 ---------- */
function tabRecord(c){
  let s = '';
  s += sec('이정표', `<div class="items">${MILESTONES.map(m => `<div class="item ${c.milestones[m.id] ? '' : 'off'}"><div class="glyph ${c.milestones[m.id] ? 'fill' : ''}">${ic(c.milestones[m.id] ? 'check' : 'flag')}</div><div><div class="t">${m.name}</div><div class="d">${c.milestones[m.id] ? ym(c.milestones[m.id]) + ' 달성' : esc(m.txt(c))}</div></div><div class="acts"></div></div>`).join('')}</div>`);
  const st = c.story.slice().reverse();
  s += sec('회사 연대기', st.length ? `<div class="feed-list">${st.map(x => `<div class="fi ${x.tone} ${x.w >= 2 ? 'big' : ''}">${ic(x.w >= 3 ? 'star' : 'dot')}<span><span class="num dim">${ymS(x.m)}</span> <small class="dim">${STORY_KIND[x.k] || ''}</small> ${esc(storyLine(c, x))}</span></div>`).join('')}</div>` : '<p class="hint">아직 기록할 만한 일이 없습니다.</p>', '게임이 끝나면 한 편의 이야기로 엮입니다');
  if (c.alumni.length) s += sec('떠난 사람들', `<div class="feed-list">${c.alumni.map(a => `<div class="fi">${ic('door')}<span>${esc(a.name)} · ${ROLES[a.role].label} · ${ymS(a.joined)}–${ymS(a.left)}${a.to ? ' → ' + esc(a.to) : ''}</span></div>`).join('')}</div>`);
  s += `<p class="hint">시드 <b class="num">${esc(c.seed)}</b> · ${c.I.name} · ${DIFFS[c.diff].name}${c.daily ? ` · 오늘의 챌린지 ${esc(c.daily)}` : ''}. 같은 시드와 같은 선택이면 언제나 같은 결과가 나옵니다.</p>`;
  return s;
}

/* 지면: 이름 · 면 번호 · 색 · 한 줄 설명 */
const TABS = [
  {id:'overview', name:'1면', pg:'A1', col:COL.red, ds:'종합 — 이달의 회사', f:tabOverview},
  {id:'market', name:'시장', pg:'B1', col:COL.blue, ds:'경쟁 구도와 가격', f:tabMarket},
  {id:'team', name:'사람', pg:'C1', col:COL.teal, ds:'채용 · 핵심 인재 · 임원 · 사무실', f:tabTeam},
  {id:'product', name:'제품', pg:'D1', col:COL.plum, ds:'품질 · 기술부채 · 로드맵', f:tabProduct},
  {id:'growth', name:'성장', pg:'E1', col:COL.orange, ds:'마케팅 예산과 유입', f:tabGrowth},
  {id:'finance', name:'재무', pg:'F1', col:COL.green, ds:'손익 · 대출 · 자금 운용', f:tabFinance},
  {id:'invest', name:'투자', pg:'G1', col:COL.gold, ds:'라운드 · 주주 · 이사회 · 상장', f:tabInvest},
  {id:'founder', name:'창업자', pg:'H1', col:COL.rose, ds:'체력 · 평판 · 급여 · 경영 원칙', f:tabFounder},
  {id:'record', name:'기록', pg:'Z1', col:COL.slate, ds:'이정표와 연대기', f:tabRecord},
];
