'use strict';
/* =====================================================================
   CORE / CARDS — 경영 원칙 카드: 세 장 중 한 장을 고르고, 슬롯(최대 3칸)에 끼운다.
   모든 카드에는 장점과 단점이 함께 있다 — 무조건 좋은 카드는 없다.
   두 장이 맞물리면 숨은 조합이 생겨 단점 일부를 덜어 준다 (조합도 공짜 강화가 아니라 계획의 보상).
   e(e)  : 회사 효과(effects)에 곱하거나 더한다
   fx(f) : 효과 밖의 값 — 채용 여력 · 급여 · 운영비 · 임대료 · 체력 · 브랜드 · 사건 · 투자 제안 · 희석 · 대출
   ===================================================================== */
const CARDS = {
  thrift:  {name:'짠물 경영',        cat:'money',   flavor:'탕비실 커피가 보리차로 바뀌었다. 아무도 모르는 척했다.',
    up:['운영비 · 임대료 -25%'], down:['직원 사기 목표 -8'],
    e:e => { e.morale -= 8; }, fx:f => { f.other *= 0.75; f.rent *= 0.75; }},
  blitz:   {name:'일단 지르고 본다',  cat:'growth',  flavor:'광고비 결재란에 도장 대신 엄지척이 찍혀 있다.',
    up:['마케팅 효율 +25%'], down:['이탈률 +15%'],
    e:e => { e.mktEff *= 1.25; e.churn *= 1.15; }},
  craft:   {name:'장인 정신',         cat:'product', flavor:'버튼 모서리 둥글기로 사흘째 회의 중이다.',
    up:['품질 하락 속도 -50%', '기술부채 발생 -40%', '이탈률 -5%', 'PMF +4'], down:['개발 속도 -10%'],
    e:e => { e.decay *= 0.5; e.debtGen *= 0.6; e.churn *= 0.95; e.pmfAdd += 4; e.devMult *= 0.9; }},
  grind:   {name:'갈아 넣기',         cat:'people',  flavor:'사무실에 간이침대 열두 개가 입고됐다.',
    up:['개발 속도 +20%'], down:['퇴사율 ×2', '직원 사기 목표 -7'],
    e:e => { e.devMult *= 1.2; e.attr *= 2; e.morale -= 7; }},
  flat:    {name:'수평 조직',         cat:'people',  flavor:'모두가 「님」이다. 대표님도 그냥 「님」이다.',
    up:['직원 사기 목표 +10', '퇴사율 -25%'], down:['관리 부담 8명분 증가'],
    e:e => { e.morale += 10; e.attr *= 0.75; e.opsBonus -= 8; }},
  premium: {name:'프리미엄 가격',     cat:'money',   flavor:'가격표 글씨를 명조체로 바꿨다. 왠지 비싸 보인다.',
    up:['고객당 매출 +13%'], down:['전환율 -18%', '이탈률 +8%'],
    e:e => { e.arpu *= 1.13; e.conv *= 0.82; e.churn *= 1.08; }},
  volume:  {name:'박리다매',          cat:'growth',  flavor:'「오늘만 이 가격」 배너를 365일 걸어 두었다.',
    up:['전환율 +30%'], down:['고객당 매출 -10%'],
    e:e => { e.conv *= 1.3; e.arpu *= 0.9; }},
  meme:    {name:'밈 경영',           cat:'growth',  flavor:'제품 업데이트보다 밈 계정 팔로워가 빨리 는다.',
    up:['입소문 ×1.5'], down:['품질 하락 속도 ×1.4'],
    e:e => { e.viral *= 1.5; e.decay *= 1.4; }},
  cx:      {name:'고객이 왕',         cat:'product', flavor:'고객 문의 한 줄에 개발팀 전체가 출동한다.',
    up:['이탈률 -18%', '고객지원 효율 +25%'], down:['개발 속도 -10%'],
    e:e => { e.churn *= 0.82; e.csEff *= 1.25; e.devMult *= 0.9; }},
  hustle:  {name:'대표가 영업왕',     cat:'growth',  flavor:'대표 명함이 한 달에 2,000장씩 나간다.',
    up:['영업 성과 +35%'], down:['대표 체력 매달 -1.5'],
    e:e => { e.salesMult *= 1.35; }, fx:f => { f.energy += 1.5; }},
  vcpet:   {name:'투자자 바라기',     cat:'money',   flavor:'IR 자료가 제품 기획서보다 두껍다.',
    up:['투자 제안 +1곳', '이사회 신뢰 하락 완화', '투자 유치 기간 1개월'], down:['라운드마다 스톡옵션 풀 +4%p (내 지분 희석)'],
    e:e => { e.boardCalm = true; e.raiseFast = true; }, fx:f => { f.offers += 1; f.pool += 0.04; }},
  boot:    {name:'부트스트랩 정신',   cat:'money',   flavor:'법인카드 대신 대표 개인 포인트 카드를 쓴다.',
    up:['고객당 원가 -12%', '흑자인 달마다 평판 +1'], down:['투자 제안 -1곳'],
    e:e => { e.unitCost *= 0.88; }, fx:f => { f.repProfit += 1; f.offers -= 1; }},
  press:   {name:'언론 플레이',       cat:'growth',  flavor:'보도자료를 하루 세 번 뿌린다. 점심 메뉴도 뿌린다.',
    up:['브랜드 매달 +0.7'], down:['홍보 대행비 매달 500만', '나쁜 사건이 일어날 확률 ×1.3'],
    fx:f => { f.brand += 0.7; f.fixed += 5e6; f.evBad *= 1.3; }},
  data:    {name:'데이터 신봉',       cat:'growth',  flavor:'회의실 이름이 「대시보드 1」, 「대시보드 2」로 바뀌었다.',
    up:['마케팅 효율 +15%'], down:['직원 사기 목표 -5', '대표 체력 매달 -1'],
    e:e => { e.mktEff *= 1.15; e.morale -= 5; }, fx:f => { f.energy += 1; }},
  magnet:  {name:'인재 블랙홀',       cat:'people',  flavor:'채용 공고에 「연봉은 당신이 정하세요」라고 썼다. 후회 중이다.',
    up:['매달 채용 여력 +3명'], down:['인건비 +5%'],
    fx:f => { f.hire += 3; f.pay *= 1.05; }},
  remote:  {name:'원격 근무',         cat:'people',  flavor:'회의 첫 5분은 언제나 「제 목소리 들리세요?」다.',
    up:['임대료 -50%', '직원 사기 목표 +4'], down:['개발 속도 -10%', '디자인 효과 -15%'],
    e:e => { e.morale += 4; e.devMult *= 0.9; e.designMult *= 0.85; }, fx:f => { f.rent *= 0.5; }},
  leverage:{name:'빚도 자산',         cat:'money',   flavor:'은행 지점장과 주말마다 등산을 간다.',
    up:['은행 · 벤처 대출 한도 ×1.6'], down:['대출 이자 ×1.5', '투자 제안 기업가치 -10% (빚 많은 회사)'],
    fx:f => { f.loanLim *= 1.6; f.loanRate *= 1.5; f.valOffer *= 0.9; }},
  global:  {name:'글로벌 마인드',     cat:'growth',  flavor:'회의는 영어로 한다. 아무도 못 알아듣는다.',
    up:['시장 규모 +20%'], down:['고객당 원가 +20%'],
    e:e => { e.tam *= 1.2; e.unitCost *= 1.2; }},
};
const CARD_KEYS = Object.keys(CARDS);
/* 숨은 조합: 두 장이 함께 있으면 생긴다 */
const COMBOS = [
  {id:'frugal', a:'thrift', b:'boot',     name:'자린고비 듀오',   d:'사기 페널티 절반 · 운영비 추가 -8%', e:e => { e.morale += 3.5; }, fx:f => { f.other *= 0.92; }},
  {id:'memes',  a:'blitz',  b:'meme',     name:'밈 대폭발',       d:'입소문 추가 ×1.2 · 브랜드 매달 +0.5', e:e => { e.viral *= 1.2; }, fx:f => { f.brand += 0.5; }},
  {id:'diner',  a:'craft',  b:'cx',       name:'단골 맛집',       d:'이탈률 추가 -10%', e:e => { e.churn *= 0.9; }},
  {id:'luxury', a:'premium', b:'craft',   name:'명품 공방',       d:'가격 저항 -10%', e:e => { e.priceTol *= 1.1; }},
  {id:'night',  a:'grind',  b:'flat',     name:'자율 야근',       d:'갈아 넣기의 퇴사율 증가 일부 상쇄 (×0.75)', e:e => { e.attr *= 0.75; }},
  {id:'lever',  a:'vcpet',  b:'leverage', name:'돈이 돈을 번다',  d:'대출 이자 증가 일부 상쇄 (×0.8)', fx:f => { f.loanRate *= 0.8; }},
  {id:'abroad', a:'global', b:'press',    name:'해외 토픽',       d:'시장 규모 추가 +8%', e:e => { e.tam *= 1.08; }},
  {id:'slack',  a:'remote', b:'data',     name:'메신저 제국',     d:'원격 근무의 개발 속도 감소 상쇄 (×1.06)', e:e => { e.devMult *= 1.06; }},
];
const COMBO = {}; for (const cb of COMBOS) COMBO[cb.id] = cb;

const cardsOf = c => c.cards || [];
const jo = (w, p) => josa(w, p).slice(String(w).length);   // 「이름」 뒤에 붙는 조사만
function combosOf(c){ const h = cardsOf(c); return COMBOS.filter(cb => h.includes(cb.a) && h.includes(cb.b)); }
/* 회사 효과에 카드 · 조합을 얹는다 (Company._effects 에서 부른다) */
function cardEffects(c, e){
  for (const k of cardsOf(c)){ const C = CARDS[k]; if (C && C.e) C.e(e); }
  for (const cb of combosOf(c)) if (cb.e) cb.e(e);
}
/* 효과 밖의 값 */
function cardFx(c){
  const f = {hire:0, pay:1, other:1, rent:1, fixed:0, energy:0, brand:0, repProfit:0, evBad:1, offers:0, pool:0, loanLim:1, loanRate:1, valOffer:1};
  for (const k of cardsOf(c)){ const C = CARDS[k]; if (C && C.fx) C.fx(f); }
  for (const cb of combosOf(c)) if (cb.fx) cb.fx(f);
  return f;
}
const cardLoan = c => cardFx(c).loanLim;
/* 슬롯: 처음 1칸 · 시리즈 A(또는 24개월) 2칸 · 시리즈 B(또는 48개월) 3칸 */
function cardSlots(c){ return 1 + (c.roundIdx >= 2 || c.month >= 24 ? 1 : 0) + (c.roundIdx >= 3 || c.month >= 48 ? 1 : 0); }

/* 세 장을 내민다. why: start · round · year */
function offerCards(c, why){
  if (c.over) return;
  const pool = CARD_KEYS.filter(k => !cardsOf(c).includes(k)), r = RNG(c, 'card', c.cardN || 0);
  c.cardN = (c.cardN || 0) + 1; c.cardLast = c.month;
  const offer = shuffle(r, pool.slice()).slice(0, 3);
  const R = why === 'round' && ROUNDS[c.roundIdx - 1];
  c.pending.push({k:'ev', id:'card', d:{offer, why, round:R ? R.name : ''}});
}
function cardEquip(c, k, swapOut){
  const before = combosOf(c).map(cb => cb.id);
  if (swapOut != null){
    const old = c.cards[swapOut]; c.cards[swapOut] = k;
    const L = c.cardLog.find(x => x.k === old && !x.out); if (L) L.out = c.month;
  } else c.cards.push(k);
  c.cardLog.push({k, m:c.month});
  const fresh = combosOf(c).filter(cb => !before.includes(cb.id));
  c.flags.combos = c.flags.combos || [];
  for (const cb of fresh){
    if (!c.flags.combos.includes(cb.id)){ c.flags.combos.push(cb.id); story(c, 'turn', `「${CARDS[cb.a].name}」${jo(CARDS[cb.a].name, '과/와')} 「${CARDS[cb.b].name}」${jo(CARDS[cb.b].name, '이/가')} 맞물려 「${cb.name}」${jo(cb.name, '이/가')} 됐다`, 1, 'good'); }
    (OUT.combos = OUT.combos || []).push(cb.id);
  }
  c._ek = '';
  cue('good');
  return fresh.length ? `「${CARDS[k].name}」 채택 — 숨은 조합 「${fresh[0].name}」 발견! ${fresh[0].d}` : `「${CARDS[k].name}」${jo(CARDS[k].name, '을/를')} 경영 원칙으로 삼았습니다.`;
}

defEvents([
  {id:'card', cat:'founder', icon:'star', tone:'gold', w:() => 0, follow:true,
    title:'경영 원칙',
    text:(c, d) => {
      const why = d.why === 'start' ? '창업 첫날, 회사가 무엇을 믿을지 정합니다.' : d.why === 'round' ? `${d.round} 유치 기념 워크숍. 회사의 원칙을 다시 씁니다.` : '연말 워크숍. 내년의 원칙을 정합니다.';
      const full = cardsOf(c).length >= cardSlots(c);
      return `${why}<br><small>원칙 ${cardsOf(c).length}/${cardSlots(c)}칸${full ? ' — 칸이 다 찼습니다. 새 카드를 고르면 하나를 내려놓아야 합니다.' : ''}</small>`;
    },
    choices:(c, d) => {
      const full = cardsOf(c).length >= cardSlots(c);
      const list = d.offer.map(k => ({label:CARDS[k].name, desc:`▲ ${CARDS[k].up.join(' · ')}  ▼ ${CARDS[k].down.join(' · ')}`, card:k,
        run:() => { if (!full) return cardEquip(c, k); pushNext(c, 'cardSwap', {k}); return '어떤 원칙을 내려놓을지 정합니다.'; }}));
      if (full) list.push({label:'지금 원칙을 지킨다', desc:'아무것도 바꾸지 않습니다', run:() => '지금의 원칙을 그대로 지키기로 했습니다.'});
      return list;
    }},
  {id:'cardSwap', cat:'founder', icon:'star', tone:'gold', w:() => 0, follow:true,
    title:'원칙 내려놓기',
    text:(c, d) => `「${CARDS[d.k].name}」${jo(CARDS[d.k].name, '을/를')} 새 원칙으로 삼으려면 하나를 내려놓아야 합니다.`,
    choices:(c, d) => cardsOf(c).map((k, i) => ({label:`「${CARDS[k].name}」${jo(CARDS[k].name, '을/를')} 내려놓는다`, desc:`사라지는 것: ▲ ${CARDS[k].up.join(' · ')}  ▼ ${CARDS[k].down.join(' · ')}`,
        run:() => cardEquip(c, d.k, i)}))
      .concat([{label:'마음을 바꾼다', desc:'새 카드를 받지 않습니다', run:() => '원래 원칙을 지키기로 했습니다.'}])},
]);
