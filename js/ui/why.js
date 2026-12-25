'use strict';
/* =====================================================================
   UI / WHY — 숫자 풀이: 이탈률과 생산성이 왜 그 값인지 쪼개서 보여 준다.
   시뮬레이션(js/core/company.js 의 simulateMonth · productivity)과 같은 식을 쓴다.
   식을 고치면 여기도 같이 고칠 것 — tools/ui-test.js 가 실제 값과 맞는지 잰다.
   ===================================================================== */
/* 다음 달 사람들: 뽑아 둔 사람이 입사한 상태의 회사 (사본) */
function nextStaff(c, tf){
  const st = {}, rp = {};
  for (const k of ROLE_KEYS){
    const n = c.staff[k], p = c.pipeline[k], s0 = Math.min(1, 0.3 * tf.rampMul[k]);
    st[k] = n + p; rp[k] = n + p ? (c.ramp[k] * n + s0 * p) / (n + p) : c.ramp[k];
  }
  const P = Object.create(c); P.staff = st; P.ramp = rp;
  return P;
}
/* 다음 달 이탈률 예상과 그 속사정. v 는 비율(0.01 = 1%p), 합치면 total */
function churnInfo(c){
  const I = c.I, e = c.effects(), tf = c.tfx(), P = nextStaff(c, tf), S = csInfo(c), comp = competition(c, e);
  const dr = P.designRatio(tf, e), over = Math.max(0, c.price / (I.market * e.priceTol) - 1);
  let feat = 1;                                                                  // 출시한 기능이 바꾼 몫만 따로
  for (const id in c.done){ const p = PROJ[id]; if (!p || !p.apply) continue; const x = {churn:1}; p.apply(x); feat *= x.churn; }
  const parts = [], add = (k, label, note, v, tab) => { if (Math.abs(v) >= 0.00005) parts.push({k, label, note, v, tab}); };
  let run = I.churn; const mul = (k, label, note, f, tab) => { add(k, label, note, run * (f - 1), tab); run *= f; };
  mul('quality', '제품 품질', `품질 ${Math.round(c.quality)}`, 1.35 - c.quality / 100 * 0.7, 'product');
  mul('feature', '출시한 기능', '', feat, 'product');
  mul('effect', '경영 원칙 · 사건', '', e.churn / feat, 'founder');
  mul('design', '디자인', '', 1 - 0.07 * dr, 'team');
  add('cs', '고객지원 부족', `${csTxt(S.cap)} / ${csTxt(S.need)}명분`, S.gap * 0.05, 'team');
  add('price', '비싼 가격', `시장 평균의 ${Math.round(c.price / I.market * 100)}%`, over * 0.06, 'market');
  add('debt', '기술부채', `부채 ${Math.round(c.debt)}`, c.debt / 100 * 0.012, 'product');
  add('rival', '경쟁사의 유혹', '', comp.churnAdd, 'market');
  add('extra', '원칙 · 사건의 추가분', '', e.churnAdd, 'founder');
  add('econ', '경기 둔화', '', c.Wm.econ < 0.95 ? 0.003 : 0, '');
  const total = clamp(I.churn + parts.reduce((s, p) => s + p.v, 0), 0.004, 0.5);
  return {base:I.churn, total, parts:parts.sort((a, b) => b.v - a.v)};
}
/* 다음 달 생산성과 그 속사정 */
function prodInfo(c){
  const e = c.effects(), tf = c.tfx(), P = nextStaff(c, tf), parts = [];
  let run = 0.55 + c.morale / 100 * 0.6;
  parts.push({k:'morale', label:'사기', note:`사기 ${Math.round(c.morale)}`, v:run - 0.55, tab:'team'});
  const mul = (k, label, note, f, tab) => { if (f < 0.9995) parts.push({k, label, note, v:run * (f - 1), tab}); run *= f; };
  const en = c.founder.energy, ov = P.overload(e, tf);
  mul('crowd', '자리 부족', `${P.headcount}명 / ${c.seats}석`, P.headcount > c.seats ? 0.7 : 1, 'team');
  mul('energy', '대표 체력', `체력 ${Math.round(en)}`, en < 35 ? 0.85 + en / 35 * 0.15 : 1, 'founder');
  mul('over', '관리 부담', `${ov}명분 초과`, 1 / (1 + ov * 0.012), 'team');
  return {base:0.55, total:run, parts};
}
/* 가운데 선에서 왼쪽 = 줄이는 몫, 오른쪽 = 늘리는 몫. good: 늘면 좋은 숫자인가 */
function whyTable(W, o){
  const mx = Math.max(...W.parts.map(p => Math.abs(p.v)), 1e-6), f = v => (Math.abs(v) * 100).toFixed(o.dp) + '%p';
  const rows = W.parts.map(p => {
    const up = p.v > 0, bad = up !== !!o.good, w = Math.max(1.5, Math.abs(p.v) / mx * 50);
    return `<div class="why-r"><span class="l">${p.tab && p.tab !== o.tab ? `<button class="linkish" data-ui="tab:${p.tab}">${p.label}</button>` : p.label}${p.note ? `<small>${p.note}</small>` : ''}</span>
      <span class="bar2" aria-hidden="true"><i class="${bad ? 'bad' : 'good'} ${up ? 'up' : 'dn'}" style="width:${w.toFixed(1)}%"></i></span>
      <span class="num v">${up ? '+' : '−'}${f(p.v)}</span></div>`;
  }).join('');
  return `<div class="why" role="group" aria-label="${o.label}"><div class="why-r sum"><span class="l">${o.base}</span><span></span><span class="num v">${pct(W.base, o.dp)}</span></div>${rows}
    <div class="why-r sum total"><span class="l">${o.label}</span><span></span><span class="num v">${pct(W.total, o.dp)}</span></div></div>`;
}
const CHURN_TIP = {
  cs:c => { const p = AutoHire.cfg().cs === undefined ? null : AutoHire.plan(c); return !p ? '「사람」 지면의 자동 채용에서 고객지원을 「필요한 만큼」으로 켜 두면 매달 맞춰집니다.' : p.short ? `자동 채용이 멈춰 있습니다 (${p.stop}).` : csAdvice(csInfo(c))[1]; },
  quality:'품질이 낮으면 떠납니다. 「제품」 지면에서 유지보수 비중을 올리세요.',
  price:'시장 평균보다 비쌉니다. 「시장」 지면에서 가격을 내리거나 가격 저항을 줄이는 프로젝트를 고르세요.', debt:'기술부채가 쌓였습니다. 유지보수 비중을 올리세요.',
  rival:'경쟁사 제품이 더 매력적입니다. 품질 · 브랜드를 올리거나 가격을 살피세요.', effect:'지금 걸린 경영 원칙이나 사건의 영향입니다.', extra:'지금 걸린 경영 원칙이나 사건의 영향입니다.',
  econ:'경기가 나빠 모두가 지갑을 닫는 시기입니다.', feature:'', design:''};
function churnSec(c){
  if (c.over) return '';
  const W = churnInfo(c), top = W.parts[0], L = c.last;
  return sec('이탈률 풀이', whyTable(W, {dp:1, base:`${c.I.name} 업종 기본`, label:'다음 달 예상 이탈률', tab:'growth'})
    + `<p class="hint">${L ? `지난달 실제 이탈률은 ${pct(L.churn)}였습니다. ` : ''}${top && top.v > 0.0005 ? `가장 큰 구멍은 <b>${top.label}</b>입니다. ${typeof CHURN_TIP[top.k] === 'function' ? CHURN_TIP[top.k](c) : CHURN_TIP[top.k]}` : '크게 새는 곳이 없습니다.'}</p>`, '지금 설정 그대로 넘긴다면');
}
function prodSec(c){
  if (c.over) return '';
  const W = prodInfo(c);
  return sec('생산성 풀이', whyTable(W, {dp:0, good:true, base:'기본', label:'다음 달 예상 생산성', tab:'team'})
    + `<p class="hint">생산성은 모든 직원이 해내는 일의 양에 곱해집니다. 자리가 한 석만 모자라도 전원이 30% 덜 일합니다.</p>`, '모든 직군에 적용');
}
