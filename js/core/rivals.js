'use strict';
/* =====================================================================
   CORE / RIVALS — 같은 시장을 두고 싸우는 세 경쟁사
   가격 파괴형 · 기술 중심형 · 대기업 신사업. 각자 고객·품질·브랜드·자금을 갖고
   우리 전환율과 시장 포화에 영향을 줍니다.
   ===================================================================== */
function attract(q, b, priceRatio, el){
  return (0.35 + q / 100 * 1.1) * (0.85 + b / 100 * 0.5) * clamp(DM.pow(1 / Math.max(0.05, priceRatio), el * 0.7), 0.4, 1.8);
}
function activeRivals(c){ return c.rivals.filter(r => r.alive && r.entered); }
function myAttract(c, e){ return attract(c.quality, c.brand, c.price / (c.I.market * e.priceTol), c.I.elasticity); }
function rivalAttract(c, rv){ return attract(rv.q, rv.b, rv.price / c.I.market, c.I.elasticity); }

function competition(c, e){
  const act = activeRivals(c);
  const Ame = myAttract(c, e);
  if (!act.length) return {comp:1, churnAdd:0, rivalCust:0, Abar:0, Ame};
  let sw = 0, sa = 0, rc = 0;
  for (const rv of act){ const w = rv.cust + 1; sw += w; sa += rivalAttract(c, rv) * w; rc += rv.cust; }
  const Abar = sa / sw;
  const presence = clamp(rc / Math.max(1, c.customers + rc) * 2.2, 0, 1);
  const raw = clamp(Ame / (0.6 * Ame + 0.4 * Abar), 0.6, 1.35);
  const comp = 1 + (raw - 1) * presence;
  const churnAdd = Abar > Ame * 1.15 ? clamp((Abar / Ame - 1.15) * 0.02, 0, 0.02) * presence : 0;
  return {comp, churnAdd, rivalCust:rc, Abar, Ame};
}

function initRivals(c){
  const r = RNG(c, 'rivals'), I = c.I;
  const names = shuffle(r, I.rivalNames.slice());
  const giant = rpick(r, GIANTS) + ' ' + I.giantSuffix;
  const pretty = shuffle(RNG(c, 'rvn'), I.rivalNames.concat(I.rivalMore || []));
  c.rivals = ['cheap', 'tech', 'giant'].map((type, i) => {
    const T = RIVAL_TYPES[type];
    return {id:'r' + i, name:type === 'giant' ? giant : pretty[i] || names[i], type,
      enter:T.enter[0] + Math.floor(r() * (T.enter[1] - T.enter[0] + 1)),
      alive:true, entered:false, cust:0, q:T.q[0] + r() * (T.q[1] - T.q[0]), b:T.b0,
      price:Math.round(I.market * T.price / I.pStep) * I.pStep,
      runway:T.runway[0] + Math.floor(r() * (T.runway[1] - T.runway[0] + 1)),
      round:0, raised:0, push:1, pushUntil:0, distress:false, profitable:false, fate:null, fateM:0, by:null, lastAct:0};
  });
}

const RIVAL_ROUNDS = ['시드', '시리즈 A', '시리즈 B', '시리즈 C', '시리즈 D', '시리즈 E'];
function rivalsMonth(c, e){
  const I = c.I, m = c.month, W = c.Wm, tam = I.tam * e.tam, Ame = myAttract(c, e);
  for (const rv of c.rivals){
    if (!rv.alive || m < rv.enter) continue;
    const T = RIVAL_TYPES[rv.type], r = RNG(c, 'rv', rv.id, m);
    if (!rv.entered){
      rv.entered = true; rv.cust = Math.round(tam * 0.0015 * (0.5 + r()) + 2);
      if (rv.type === 'giant'){
        rnews(c, rv.id, `${rv.name}, 우리 시장에 정식 진출 선언`, 'bad');
        story(c, 'rival', `대기업 ${josa(rv.name, '이/가')} 같은 시장에 뛰어들었다`, 2, 'bad');
      } else rnews(c, rv.id, `경쟁 서비스 ${rv.name} 출시`, '');
    }
    rv.q = clamp(rv.q + T.qGrow * (1 - rv.q / 100) * (0.4 + r()) * (rv.push > 1 ? 1.3 : 1), 0, 95);
    rv.b = clamp(rv.b + T.bGrow * rv.push * (1 - rv.b / 100) * (0.5 + r()) - rv.b * 0.02, 0, 90);
    const Ar = rivalAttract(c, rv);
    const maturity = Math.min(1, (m - rv.enter + 6) / 48);
    const target = tam * T.share * maturity * clamp(DM.pow(Ar / Ame, 1.2), 0.25, 2.5) * rv.push;
    rv.cust = Math.max(0, rv.cust + (target - rv.cust) * (0.05 + 0.04 * r()));
    if (rv.pushUntil && m >= rv.pushUntil){ rv.push = 1; rv.pushUntil = 0; }
    const share = rv.cust / tam;
    if (rv.type === 'giant'){
      if (m - rv.enter > 30 && share < 0.02 && r() < 0.08) rivalDies(c, rv, 'withdraw');
      continue;
    }
    rv.profitable = rv.type === 'tech' ? share > 0.05 && rv.q > 55 : share > 0.12;
    if (!rv.profitable) rv.runway -= 1;
    if (rv.runway <= 7 && (m - rv.lastAct) >= 2){
      rv.lastAct = m;
      const p = clamp(0.25 + (W.climate - 1) * 0.6 + (Ar / Ame - 1) * 0.5 + share * 2 - rv.round * 0.04, 0.03, 0.85);
      if (r() < p){
        const amt = Math.round((rv.cust * rv.price * 12 * I.multiple * (0.15 + 0.1 * r()) + 2e9 * (rv.round + 1)) / 1e8) * 1e8;
        rv.raised += amt; rv.runway += 16 + Math.floor(r() * 10); rv.distress = false;
        rv.push = rv.type === 'cheap' ? 1.35 : 1.2; rv.pushUntil = m + 6;
        rnews(c, rv.id, `${rv.name}, ${RIVAL_ROUNDS[Math.min(rv.round, 5)]} ${won(amt)} 투자 유치`, 'bad');
        rv.round++;
      } else if (!rv.distress){
        rv.distress = true;
        rnews(c, rv.id, `${rv.name} 투자 유치 난항 — 업계에 자금난 소문`, 'good');
      }
    }
    if (rv.runway <= 0) rivalDies(c, rv, 'bankrupt');
  }
}
function rivalDies(c, rv, how){
  rv.alive = false; rv.fate = how; rv.fateM = c.month;
  const giant = c.rivals.find(x => x.type === 'giant' && x.alive && x.entered && x !== rv);
  if (how === 'bankrupt' && giant && RNG(c, 'rvdie', rv.id)() < 0.4){
    rv.fate = 'acquired'; rv.by = giant.name; giant.cust += rv.cust * 0.5;
    rnews(c, rv.id, `${josa(giant.name, '이/가')} ${josa(rv.name, '을/를')} 헐값에 인수`, 'bad');
    story(c, 'rival', `경쟁사 ${josa(rv.name, '은/는')} 자금이 바닥나 ${giant.name}에 팔려 갔다`, 1);
  } else if (how === 'bankrupt'){
    rnews(c, rv.id, `${rv.name}, 서비스 종료 발표`, 'good');
    story(c, 'rival', `경쟁사 ${josa(rv.name, '이/가')} 문을 닫았다`, 2);
    c.flags.collapse = {id:rv.id, m:c.month, cust:Math.round(rv.cust)};
  } else if (how === 'withdraw'){
    rnews(c, rv.id, `${rv.name}, 사업 철수 결정`, 'good');
    story(c, 'rival', `${josa(rv.name, '은/는')} 끝내 시장에서 철수했다`, 2);
  }
  rv.cust = 0;
}
function rivalValue(c, rv){
  const v = rv.cust * rv.price * 12 * c.I.multiple * 0.6 * (rv.distress || rv.runway <= 7 ? 0.6 : 1) * (0.8 + rv.q / 250);
  return Math.max(5e8, Math.round(v / 1e7) * 1e7);
}
function rivalBuyable(c, rv){
  return rv.alive && rv.entered && rv.type !== 'giant' && c.roundIdx >= 1 && (rv.distress || rv.runway <= 8 || rv.cust < c.customers * 0.4);
}
function rivalStatus(rv){
  if (!rv.entered) return {t:'출시 전', tone:''};
  if (!rv.alive) return {t:{bankrupt:'폐업', acquired:'피인수', withdraw:'철수', ours:'우리가 인수'}[rv.fate] || '퇴장', tone:'dim'};
  if (rv.type === 'giant') return {t:'자금 무제한', tone:'bad'};
  if (rv.profitable) return {t:'흑자 경영', tone:'bad'};
  if (rv.distress || rv.runway <= 6) return {t:'자금 위기', tone:'good'};
  if (rv.runway <= 12) return {t:'자금 압박', tone:''};
  return {t:'자금 여유', tone:'bad'};
}
