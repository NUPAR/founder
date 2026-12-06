'use strict';
/* =====================================================================
   CORE / MEETING — 이사회 배틀과 후반 장편 사건
   이사회 배틀: 이사가 회사의 실제 숫자로 몰아붙이면, 증거 카드 · 정공법 · 병맛 수단 중
   하나로 맞받아친다. 설득 게이지(0~100)가 끝에 몇이냐로 결재 도장이 찍힌다.
   한 차례 = 이벤트 'mtg' 하나 (선택 = choose 행동 하나) → 서버 재생 · 봇 · 저장이 그대로 돈다.
   종류: annual(정기 이사회) · warn(긴급 이사회) · vote(해임 표결) · agm(적대적 인수 주주총회)
   ===================================================================== */
const MTG = {
  annual:{name:'정기 이사회', n:3, win:60, draw:40},
  warn:{name:'긴급 이사회', n:3, win:60, draw:40},
  vote:{name:'해임 안건 임시 이사회', n:4, win:55},
  agm:{name:'임시 주주총회', n:4, win:55},
};
/* 회사 숫자 → 약점(공격거리)과 강점(증거 카드). sev: 약할수록 큼 · pow: 강할수록 큼 (0~1) */
function mtgMetrics(c){
  const L = c.last, g = c.growth3(), rw = c.runway(), margin = L && L.revenue > 0 ? L.ebitda / L.revenue : -1;
  const m = {};
  const put = (k, val, weak, sev, strong, pow) => { m[k] = {k, val, weak, sev:clamp(sev, 0, 1), strong, pow:clamp(pow, 0, 1)}; };
  put('growth', g, g < 0.02, (0.02 - g) / 0.05, g >= 0.045, (g - 0.045) / 0.08);
  put('profit', L ? L.ebitda : 0, !!L && L.ebitda < 0, L && L.revenue > 0 ? -margin : 1, margin >= 0.08, (margin - 0.08) / 0.25);
  put('cash', rw, rw < 10, (10 - Math.min(rw, 10)) / 10, rw >= 18, rw === Infinity ? 1 : (rw - 18) / 24);
  put('product', c.quality, c.quality < 52, (52 - c.quality) / 30, c.quality >= 68, (c.quality - 68) / 25);
  put('team', c.morale, c.morale < 52, (52 - c.morale) / 30, c.morale >= 70, (c.morale - 70) / 25);
  put('brand', c.brand, c.brand < 28, (28 - c.brand) / 25, c.brand >= 50, (c.brand - 50) / 40);
  put('pmf', c.pmf, c.pmf < 42, (42 - c.pmf) / 30, c.pmf >= 60, (c.pmf - 60) / 30);
  return m;
}
/* 이 공격을 무너뜨리는 증거 */
const MTG_COUNTER = {growth:['growth', 'pmf'], profit:['profit', 'cash', 'growth'], cash:['cash', 'profit'], product:['product', 'pmf'],
  team:['team', 'product'], brand:['brand', 'growth'], pmf:['pmf', 'growth', 'product'], nit:[]};
const MTG_PREF = {growth:['growth', 'pmf', 'brand'], profit:['profit', 'cash', 'team'], friendly:['product', 'team'], outside:[], raider:['profit', 'growth', 'cash'], retail:['brand', 'team'], pension:['profit', 'team']};
const MTG_NITS = [
  '회의실 화분이 시들었더군요. 회사의 미래를 보는 것 같습니다.',
  '대표님, 오늘 양말 짝이 다르시네요. 숫자도 이렇게 관리하십니까?',
  '지난 회의 다과가 너무 소박했습니다. 회사가 어렵다는 신호로 읽혔습니다.',
  '회사 로고가 제 조카가 그린 그림보다 못합니다. 전략적으로 우려됩니다.',
  '사내 메신저 이모티콘을 너무 많이 쓰십니다. 기강 문제 아닙니까?',
  '엘리베이터에서 인사를 안 받아 주셨습니다. 저는 기억합니다.',
];
const MTG_GAGS = [
  {id:'excel', label:'엑셀 시트 300장을 책상에 쏟는다', win:'숫자의 홍수 앞에서 이사들이 질문을 잊어버렸습니다.', fail:'종이 더미에 사외이사 한 명이 깔렸습니다.'},
  {id:'hockey', label:'화이트보드에 하키스틱 그래프를 그린다', win:'오른쪽 위로 치솟는 선에 이사들이 홀린 듯 고개를 끄덕였습니다.', fail:'손이 미끄러져 그래프가 미끄럼틀이 됐습니다.'},
  {id:'chicken', label:'회의 중에 치킨을 시킨다', win:'양념 반 후라이드 반 앞에서 회의실 공기가 풀렸습니다.', fail:'"지금 이게 무슨 짓입니까!" 이사가 닭다리를 내려놨습니다.'},
  {id:'vision', label:'"우리는 결국 우주로 갑니다" 비전을 선포한다', win:'아무도 이해하지 못했지만 모두 박수를 쳤습니다.', fail:'"…화성 말고 다음 분기 얘기를 합시다."'},
  {id:'ppt', label:'애니메이션 효과 47개짜리 PPT를 튼다', win:'회전하며 날아드는 글자에 이사들이 넋을 놓았습니다.', fail:'노트북이 멈췄고, 회의실에 팬 소리만 울렸습니다.'},
  {id:'stare', label:'3분 동안 말없이 창밖을 바라본다', win:'깊은 침묵에 이사들이 "뭔가 큰 그림이 있구나" 하고 물러섰습니다.', fail:'"대표님? 주무세요?"'},
  {id:'cheer', label:'사내 응원단을 회의실에 들여보낸다', win:'"우리 회사 최고!" 구호에 이사 한 명이 따라 외쳤습니다.', fail:'응원단 꽹과리 소리에 이사회가 10분 휴회됐습니다.'},
  {id:'tears', label:'공동창업자가 눈물로 호소한다', cof:true, win:'공동창업자의 떨리는 목소리에 이사들이 손수건을 꺼냈습니다.', fail:'"감정 말고 숫자로 말씀하시죠." 손수건이 허공을 갈랐습니다.'},
];
const MTG_ACC = {
  growth:m => `최근 석 달 월 성장률 ${pct(m.val)}. 이건 성장이 아니라 정체입니다. 아니, 화석입니다.`,
  profit:m => `지난달 적자 ${won(-m.val)}. 우리 돈이 난로 장작입니까?`,
  cash:m => `남은 런웨이 ${m.val === Infinity ? '-' : m.val.toFixed(1)}개월. 회사 통장이 다이어트 중이군요.`,
  product:m => `제품 품질 ${Math.round(m.val)}점. 리뷰에 "이걸 돈 받고 파냐"가 세 번 나옵니다.`,
  team:m => `직원 사기 ${Math.round(m.val)}. 탕비실 과자가 가장 빨리 줄고 있다더군요.`,
  brand:m => `브랜드 ${Math.round(m.val)}. 저희 어머니도 이 회사를 모르십니다.`,
  pmf:m => `제품-시장 적합도 ${Math.round(m.val)}. 고객들이 "없어도 되는 앱"이라 부른답니다.`,
};
const MTG_CARD = {
  growth:m => `월 성장률 ${pct(m.val)} 그래프`, profit:m => `영업이익 ${won(m.val)} 손익계산서`, cash:m => `런웨이 ${m.val === Infinity ? '무한' : Math.round(m.val) + '개월'} 통장 사본`,
  product:m => `품질 ${Math.round(m.val)}점 고객 리뷰 모음`, team:m => `사기 ${Math.round(m.val)} 인사 리포트`, brand:m => `브랜드 ${Math.round(m.val)} 언론 스크랩`,
  pmf:m => `적합도 ${Math.round(m.val)} 고객 인터뷰 녹취`, passion:() => '열정 가득한 손글씨 메모',
};

function mtgDirectors(c, type, arc){
  if (type === 'agm') return [{name:arc.buyer, style:'raider'}, {name:'소액주주 대표', style:'retail'}, {name:'연기금 운용역', style:'pension'}];
  const dirs = c.holders.filter(h => h.type === 'investor' && h.board && h.shares > 0).slice(-3).map(h => ({name:h.name, style:h.style || 'friendly'}));
  if (dirs.length < 2) dirs.push({name:'사외이사 ' + rpick(RNG(c, 'outside'), KR_LAST) + ' 교수', style:'outside'});
  return dirs;
}
/* 이번 차례: 누가 무엇으로 공격하나 · 내 손의 카드 4장 (증거 2 · 정공법 · 병맛) */
function mtgFill(c, d){
  const r = RNG(c, 'mtgT', c.month, d.type, d.turn), M = mtgMetrics(c);
  const who = d.dirs[(d.turn - 1) % d.dirs.length], pref = MTG_PREF[who.style] || [];
  const cand = [];
  for (const k in M){ const x = M[k]; if (x.weak && !d.usedAcc.includes(k)) cand.push([k, (0.3 + x.sev) * (pref.includes(k) ? 2 : 1)]); }
  cand.push(['nit', cand.length ? 0.35 : 2]);
  let tot = 0; for (const x of cand) tot += x[1];
  let t = r() * tot, key = cand[cand.length - 1][0];
  for (const [k, w] of cand){ if ((t -= w) <= 0){ key = k; break; } }
  d.usedAcc.push(key);
  d.acc = key === 'nit' ? {key, who:d.dirs.indexOf(who), line:MTG_NITS[Math.floor(r() * MTG_NITS.length)]} : {key, who:d.dirs.indexOf(who), line:MTG_ACC[key](M[key])};
  // 증거 카드: 강점 가운데 맞받아칠 수 있는 것 하나(있으면) + 다른 강점 하나
  const strong = Object.values(M).filter(x => x.strong);
  const hit = strong.filter(x => MTG_COUNTER[key].includes(x.k));
  const cards = [];
  if (hit.length) cards.push(hit[Math.floor(r() * hit.length)]);
  const rest = strong.filter(x => !cards.includes(x));
  while (cards.length < 2 && rest.length) cards.push(rest.splice(Math.floor(r() * rest.length), 1)[0]);
  const hand = cards.map(x => ({k:'ev', key:x.k, label:MTG_CARD[x.k](x), pow:Math.round(x.pow * 100) / 100}));
  const PASS = ['열정 가득한 손글씨 메모', '새벽 3시에 쓴 사업계획서 v27'];
  while (hand.length < 2) hand.push({k:'ev', key:'passion', label:PASS[hand.length], pow:0});
  if (r() < 0.5) hand.reverse();
  hand.push({k:'honest', label:'솔직하게 인정하고 개선안을 낸다'});
  const gags = MTG_GAGS.filter(gx => !d.usedGag.includes(gx.id) && (!gx.cof || c.cofActive));
  const gag = gags[Math.floor(r() * gags.length)] || MTG_GAGS[0];
  d.usedGag.push(gag.id);
  hand.push({k:'gag', id:gag.id, label:gag.label});
  d.hand = hand;
  return d;
}
function startMeeting(c, type, arc, opt){
  const T = MTG[type], dirs = mtgDirectors(c, type, arc);
  let g;
  if (type === 'vote') g = Math.round(14 + arc.p * 46);
  else if (type === 'agm') g = Math.round(30 + arc.def);
  else g = Math.round(clamp(38 + (c.board.conf - 50) * 0.45 + (c.founder.rep - 50) * 0.1, type === 'warn' ? 25 : 20, 70));
  const d = mtgFill(c, {type, turn:1, n:T.n, g, g0:g, dirs, usedAcc:[], usedGag:[], hits:0, arc:arc || null});
  if (opt && opt.next) pushNext(c, 'mtg', d); else pushEvent(c, 'mtg', d);
  c.flags.mtgN = (c.flags.mtgN || 0) + 1;
}
/* 지금 처리 중인 결정 바로 다음에 끼운다 (choose 가 앞의 것을 빼면 맨 앞이 된다) */
function pushNext(c, id, d){ c.lastEvents[id] = c.month; c.pending.splice(1, 0, {k:'ev', id, d}); }

function mtgPlay(c, d, i){
  const card = d.hand[i], r = RNG(c, 'mtg', c.month, d.type, d.turn, i), acc = d.acc.key;
  let delta = 0, hit = '', line = '';
  if (card.k === 'ev'){
    if (acc === 'nit'){ delta = card.key === 'passion' ? 8 : 3; hit = 'meh'; line = '"그건 지금 얘기가 아니잖습니까." 이사가 화분을 가리켰습니다.'; }
    else if (MTG_COUNTER[acc].includes(card.key)){
      delta = 16 + Math.round(card.pow * 10); hit = card.pow >= 0.5 ? 'crit' : 'ok'; d.hits++;
      line = hit === 'crit' ? `「${card.label}」을 내밀자 이사가 입을 다물었습니다. 결정적인 한 방입니다.` : `「${card.label}」로 반박했습니다. 이사가 마지못해 끄덕였습니다.`;
    } else { delta = card.key === 'passion' ? -3 : -7; hit = 'miss'; line = `「${card.label}」… 동문서답이었습니다. 이사들이 서로 눈짓을 주고받았습니다.`; }
  } else if (card.k === 'honest'){
    delta = acc === 'nit' ? 2 : 9 + (c.founder.rep >= 60 ? 4 : 0); hit = 'honest'; c.founder.energy -= 3;
    line = acc === 'nit' ? '너무 진지하게 사과해서 오히려 분위기가 이상해졌습니다.' : '변명 없이 인정하고 고칠 계획을 내놨습니다. 몇몇 이사가 펜을 내려놨습니다.';
  } else {
    const G = MTG_GAGS.find(x => x.id === card.id), p = clamp(0.42 + c.founder.rep / 300 + (acc === 'nit' ? 0.25 : 0), 0.2, 0.88);
    if (r() < p){ delta = 24; hit = 'gagWin'; line = G.win; } else { delta = -14; hit = 'gagFail'; line = G.fail; }
  }
  d.g = clamp(d.g + delta, 0, 100);
  c.board.mtgLast = {type:d.type, turn:d.turn, i, card:card.k, key:card.key || card.id || '', acc, delta, hit, g:d.g, n:d.n};
  if (d.turn < d.n){
    const nd = JSON.parse(JSON.stringify(d)); nd.turn++; mtgFill(c, nd); pushNext(c, 'mtg', nd);
    return line;
  }
  return line + ' ' + mtgVerdict(c, d);
}
function mtgVerdict(c, d){
  const T = MTG[d.type], g = d.g, L = c.board.mtgLast;
  const res = g >= T.win ? 'win' : T.draw != null && g >= T.draw ? 'draw' : 'lose';
  L.verdict = res;
  if (res === 'win') c.flags.mtgW = (c.flags.mtgW || 0) + 1;
  if (d.hits >= 3 || (res === 'win' && g >= 90)) c.flags.mtgPerfect = 1;
  if (d.type === 'annual'){
    if (res === 'win'){ c.board.conf += 12; c.founder.rep += 3; story(c, 'board', g >= 90 ? '정기 이사회에서 만장일치로 승인 도장을 받아냈다' : '정기 이사회를 무사히 넘기고 승인 도장을 받았다', g >= 90 ? 2 : 1, 'good'); return '「승인」 도장이 찍혔습니다. 이사회 신뢰 +12'; }
    if (res === 'draw'){ c.board.conf += 2; return '「보류」 도장이 찍혔습니다. 다음 분기에 다시 보자고 합니다.'; }
    c.board.conf -= 10; c.founder.energy -= 5; story(c, 'board', '정기 이사회에서 반려 도장을 받았다', 1, 'bad'); return '「반려」 도장이 찍혔습니다. 이사회 신뢰 -10';
  }
  if (d.type === 'warn'){
    if (res === 'win'){ c.board.conf += 18; story(c, 'board', '싸늘하던 긴급 이사회를 뒤집어 승인 도장을 받아냈다', 2, 'good'); return '「승인」 — 분위기가 뒤집혔습니다. 이사회 신뢰 +18'; }
    if (res === 'draw'){ c.board.conf += 6; return '「보류」 — 한숨 돌렸습니다. 이사회 신뢰 +6'; }
    c.board.conf -= 8; c.morale -= 4; story(c, 'board', '긴급 이사회에서 반려 도장을 받았다. 회의실 밖까지 고성이 새어 나왔다', 2, 'bad'); return '「반려」 — 이사회 신뢰 -8. 회의실 밖까지 고성이 새어 나왔습니다.';
  }
  if (d.type === 'vote'){
    c.board.vote = c.month;
    if (res === 'win'){ c.board.conf = 40; c.founder.rep += 5; story(c, 'board', '이사회가 창업자 해임 안건을 올렸다. 표 대결 끝에 「부결」 도장을 받아내 자리를 지켰다', 3); return '「부결」 — 자리를 지켰습니다.'; }
    c.over = {kind:'ousted'}; story(c, 'board', '이사회 표 대결에서 졌다. 직접 세운 회사에서 해임됐다', 3, 'bad'); return '「가결」 — 해임안이 통과됐습니다.';
  }
  // agm: 적대적 인수 방어전
  const A = d.arc; c.flags.ht = 'done';
  if (res === 'win'){ c.founder.rep += 8; c.brand += 5; c.board.conf += 10; story(c, 'glory', `${josa(A.buyer, '이/가')} 걸어온 적대적 인수를 주주총회 표 대결로 막아냈다`, 3, 'good'); return '「부결」 — 회사를 지켜냈습니다.'; }
  c.over = {kind:'mna', payout:A.mine, price:A.price, buyer:A.buyer, hostile:true};
  story(c, 'exit', `주주총회 표 대결에서 졌다. 회사는 ${A.buyer}에게 넘어갔다`, 3, 'bad');
  return `「가결」 — 회사가 ${A.buyer}에게 넘어갔습니다. 대신 주식은 비싸게 팔렸습니다.`;
}

defEvents([
  {id:'mtg', cat:'board', icon:'board', tone:'gold', w:() => 0, follow:true,
    title:'이사회 배틀',
    text:(c, d) => `<b>${MTG[d.type].name}</b> · ${d.turn}/${d.n}번째 공방 · 설득 ${d.g}<br>${esc(d.dirs[d.acc.who].name)}: "${esc(d.acc.line)}"`,
    choices:(c, d) => d.hand.map((h, i) => ({label:h.label, desc:h.k === 'ev' ? '증거 제출' : h.k === 'honest' ? '정공법 · 체력 -3' : '병맛 수단 · 대박 아니면 쪽박', run:() => mtgPlay(c, d, i)})),
  },
]);

/* ================= 후반 장편 사건 (몇 달에 걸쳐 이어진다) ================= */
const GX = {
  jp:{name:'일본', cost:3e8, p:0.6, tam:1.25, crisis:'현지 파트너가 6개월째 "검토해 보겠습니다"만 반복합니다.'},
  sea:{name:'동남아', cost:2e8, p:0.55, tam:1.3, crisis:'현지 법인 직원 전원이 한날한시에 경쟁사로 옮겼습니다.'},
  us:{name:'미국', cost:8e8, p:0.38, tam:1.6, crisis:'미국 법인장이 법인 카드로 스포츠카를 리스했습니다. 이름은 "마케팅 차량"입니다.'},
};
defEvents([
  /* ---- 해외 진출: 결정 → 현지 위기 → 결과 ---- */
  {id:'gx1', cat:'growth', icon:'globe', tone:'gold', arc:'gx',
    w:c => c.month >= 30 && c.roundIdx >= 2 && !c.flags.gx && c.cash > 5e8 ? 1.6 : 0,
    title:'해외 진출 제안',
    text:() => '이사회에서 해외 진출 이야기가 나왔습니다. 어디로 갈지, 아니면 안방을 지킬지 정해야 합니다.<br><small>성공하면 시장 크기가 영구히 커집니다. 실패하면 투입한 돈은 돌아오지 않습니다.</small>',
    choices:c => [
      ...Object.keys(GX).map(k => ({label:`${GX[k].name}로 간다`, desc:`초기 비용 ${won(GX[k].cost)} · 성공 시 시장 ×${GX[k].tam} · 기본 성공률 ${pct(GX[k].p, 0)}`, run:() => {
        if (c.cash < GX[k].cost) return '통장을 다시 보니 비행기표 값이 안 나왔습니다.';
        c.cash -= GX[k].cost; c.flags.gx = {k, m:c.month, p:GX[k].p}; addMod(c, 'salesMult', 0.9, 3);
        chain(c, 'gx', 'gx2', 4, {k}); story(c, 'growth', `${GX[k].name} 진출을 선언했다`, 1);
        return `${GX[k].name} 법인을 세웠습니다. 첫 출장 가방을 쌌습니다.`; }})),
      {label:'안방부터 지킨다', desc:'변화 없음', run:() => { c.flags.gx = {k:'none'}; return '"지금은 국내 1등이 먼저입니다."'; }},
    ]},
  {id:'gx2', cat:'growth', icon:'globe', tone:'bad', w:() => 0, follow:true, arc:'gx',
    title:'현지에서 온 급보',
    text:(c, d) => `${GX[d.k].name} 법인에서 급한 연락이 왔습니다. ${GX[d.k].crisis}`,
    choices:(c, d) => { const extra = Math.round(GX[d.k].cost * 0.5 / 1e7) * 1e7; return [
      {label:'돈을 더 붓는다', desc:`추가 ${won(extra)} · 성공률 +15%p`, run:() => { if (c.cash < extra) return '더 부을 돈이 없었습니다.'; c.cash -= extra; c.flags.gx.p += 0.15; chain(c, 'gx', 'gx3', 5, d); return '현지 팀을 새로 꾸렸습니다.'; }},
      {label:'대표가 직접 날아간다', desc:'체력 -15 · 성공률 +10%p · 2개월간 개발·영업 -10%', run:() => { c.founder.energy -= 15; c.flags.gx.p += 0.1; addMod(c, 'devMult', 0.9, 2); addMod(c, 'salesMult', 0.9, 2); chain(c, 'gx', 'gx3', 5, d); story(c, 'life', `${GX[d.k].name} 법인을 살리려고 석 달 동안 비행기에서 잤다`, 1); return '시차 적응은 포기했습니다.'; }},
      {label:'버텨 본다', desc:'성공률 그대로', run:() => { chain(c, 'gx', 'gx3', 5, d); return '"원래 처음엔 다 이래요."'; }},
    ]; }},
  {id:'gx3', cat:'growth', icon:'globe', tone:'gold', w:() => 0, follow:true, arc:'gx',
    title:'해외 진출, 그 결과',
    text:(c, d) => `${GX[d.k].name} 진출 9개월. 숫자가 나왔습니다.`,
    choices:(c, d) => [{label:'결과를 확인한다', desc:`성공률 ${pct(clamp(c.flags.gx.p, 0, 0.95), 0)}`, run:(c2, d2, r) => {
      const G = GX[d.k];
      if (r() < clamp(c.flags.gx.p, 0, 0.95)){
        c.bonus.tam *= G.tam; c.customers += Math.round(c.customers * 0.15); c.brand += 6; c.flags.gx.ok = 1;
        story(c, 'glory', `${G.name} 시장에서 자리를 잡았다. 회사의 지도가 넓어졌다`, 3, 'good'); cue('confetti');
        return `${G.name} 진출 성공! 시장이 ×${G.tam} 넓어지고 고객이 15% 늘었습니다.`;
      }
      c.cash -= Math.round(G.cost * 0.2 / 1e6) * 1e6; c.founder.rep -= 4; c.morale -= 5; c.flags.gx.ok = 0;
      story(c, 'crisis', `${G.name} 법인을 접었다. 철수 비용만 남았다`, 2, 'bad');
      return `${G.name}에서 철수합니다. 철수 비용 ${won(G.cost * 0.2)}.`;
    }}]},

  /* ---- 내부고발: 제보 → 조사 또는 취재 → 결말 ---- */
  {id:'wb1', cat:'legal', icon:'alert', tone:'bad', bad:true, arc:'wb',
    w:c => c.month >= 36 && c.headcount >= 25 && !c.flags.wb ? (c.execs.cfo ? 0.6 : 1.2) : 0,
    title:'익명의 제보 메일',
    text:c => `새벽 3시, 대표 메일함에 익명 메일이 도착했습니다. 제목: <b>"영업팀이 매출을 부풀리고 있습니다."</b><br><small>${c.execs.cfo ? 'CFO가 있어 조사가 빠릅니다.' : 'CFO가 없어 장부를 들여다볼 사람이 마땅치 않습니다.'}</small>`,
    choices:c => [
      {label:'외부 감사를 바로 부른다', desc:'비용 1억 · 사실이 빨리 드러납니다', run:() => { c.cash -= 1e8; c.flags.wb = 'audit'; chain(c, 'wb', 'wb2', 2, {m:'audit'}); return '회계법인 사람들이 회의실 하나를 통째로 차지했습니다.'; }},
      {label:'조용히 내부 조사', desc:'체력 -6 · 밖으로 새어 나갈 수도', run:() => { c.founder.energy -= 6; c.flags.wb = 'quiet'; chain(c, 'wb', 'wb2', 2, {m:'quiet'}); return '밤마다 장부를 넘겼습니다.'; }},
      {label:'못 본 걸로 한다', desc:'당장은 아무 일도 없습니다', run:() => { c.flags.wb = 'ignore'; chain(c, 'wb', 'wb2', 3, {m:'ignore'}); return '메일을 보관함으로 옮겼습니다.'; }},
    ]},
  {id:'wb2', cat:'legal', icon:'alert', tone:'bad', w:() => 0, follow:true, arc:'wb',
    prep:(c, d, r) => Object.assign({}, d, {leak:d.m === 'audit' ? false : d.m === 'quiet' ? r() < 0.4 : true, amt:Math.round(Math.max(1e7, c.mrr * 0.08) / 1e6) * 1e6}),
    title:'제보의 진실',
    text:(c, d) => d.leak
      ? `경제지 기자가 전화를 걸어왔습니다. "${esc(c.name)}이 매출을 부풀렸다는 제보를 받았습니다. 입장을 듣고 싶습니다." 부풀린 매출은 월 <b>${won(d.amt)}</b> 규모로 보입니다.`
      : `조사가 끝났습니다. 영업팀 일부가 실적을 맞추려고 월 <b>${won(d.amt)}</b>어치 매출을 부풀려 왔습니다. 아직 밖에서는 모릅니다.`,
    choices:(c, d) => d.leak ? [
      {label:'기자회견을 열고 전부 공개한다', desc:'브랜드 -8 · 평판 +3 · 이사회 신뢰 -6', run:() => { c.brand -= 8; c.founder.rep += 3; c.board.conf -= 6; c.flags.wb = 'open'; story(c, 'crisis', '매출 부풀리기를 스스로 기자회견에서 털어놨다', 2); return '카메라 플래시 앞에서 고개를 숙였습니다.'; }},
      {label:'"사실무근" 입장을 낸다', desc:'들키면 크게 다칩니다 (확률 55%)', run:(c2, d2, r) => {
        if (r() < 0.55){ c.brand -= 14; c.founder.rep -= 14; c.board.conf -= 20; c.cash -= d.amt * 3; c.flags.wb = 'busted'; c.flags.ipoBan = c.month + 18; story(c, 'crisis', '"사실무근"이라던 해명이 거짓으로 드러났다. 금융당국 조사가 시작됐다', 3, 'bad'); return '후속 보도가 터졌습니다. 금융당국이 조사에 나섰고 18개월간 상장 심사를 받을 수 없습니다.'; }
        c.flags.wb = 'buried'; return '기사는 작게 나가고 묻혔습니다. 마음 한켠이 무겁습니다.'; }},
    ] : [
      {label:'정정하고 투자자에게 먼저 알린다', desc:'이사회 신뢰 +8 · 평판 +5 · 고객 2% 이탈', run:() => { c.board.conf += 8; c.founder.rep += 5; loseCust(c, c.customers * 0.02); c.flags.wb = 'fixed'; story(c, 'board', '부풀린 매출을 바로잡고 투자자에게 먼저 털어놨다', 2, 'good'); return '"보고 드릴 게 있습니다." 이사회가 오히려 신뢰를 보냈습니다.'; }},
      {label:'관련자만 조용히 내보낸다', desc:'사기 -8 · 나중에 다시 불거질 수 있음', run:() => { c.morale -= 8; c.flags.wb = 'hushed'; chain(c, 'wb', 'wb3', 8, {amt:d.amt}); return '영업팀 자리 몇 개가 조용히 비었습니다.'; }},
    ]},
  {id:'wb3', cat:'legal', icon:'alert', tone:'bad', w:() => 0, follow:true, arc:'wb',
    prep:(c, d, r) => Object.assign({}, d, {back:r() < 0.5}),
    title:'덮어 둔 일',
    text:(c, d) => d.back ? '내보낸 영업팀장이 퇴사 인터뷰에서 모든 걸 폭로했습니다. 기사 제목은 「유니콘의 민낯」.' : '그 일은 다시 불거지지 않았습니다. 다만 대표는 그 뒤로 영업 보고서를 두 번씩 읽습니다.',
    choices:(c, d) => d.back ? [
      {label:'사과문을 올린다', desc:'브랜드 -10 · 평판 -8 · 이사회 신뢰 -12', run:() => { c.brand -= 10; c.founder.rep -= 8; c.board.conf -= 12; story(c, 'crisis', '덮어 둔 매출 부풀리기가 폭로 기사로 돌아왔다', 2, 'bad'); return '「유니콘의 민낯」은 그 주 가장 많이 읽힌 기사가 됐습니다.'; }},
    ] : [{label:'다행이다', desc:'', run:() => '조용히 넘어갔습니다.'}]},

  /* ---- 적대적 인수: 지분 매집 → 공개매수 → 주주총회 배틀 ---- */
  {id:'ht1', cat:'exit', icon:'swords', tone:'bad', arc:'ht',
    w:c => c.month >= 42 && c.roundIdx >= 3 && c.founderPct() < 0.5 && !c.flags.ht && !c.ipoPrep ? 1.5 : 0,
    init:(c, r) => ({buyer:BUYERS[Math.floor(r() * BUYERS.length)]}),
    title:'누군가 우리 주식을 사 모으고 있다',
    text:(c, d) => `주주명부에 낯선 이름들이 늘고 있습니다. 추적해 보니 뒤에 <b>${esc(d.buyer)}</b>이(가) 있습니다. 경영권을 노리는 것 같습니다.`,
    choices:(c, d) => [
      {label:'백기사를 찾아 나선다', desc:'체력 -10 · 방어력 +18', run:() => { c.founder.energy -= 10; c.flags.ht = 'on'; chain(c, 'ht', 'ht2', 3, Object.assign({}, d, {def:18})); return '우호적인 투자자들에게 밤새 전화를 돌렸습니다.'; }},
      {label:'직원과 우호 주주를 결집한다', desc:'비용 2억 · 사기 +5 · 방어력 +12', run:() => { c.cash -= 2e8; c.morale += 5; c.flags.ht = 'on'; chain(c, 'ht', 'ht2', 3, Object.assign({}, d, {def:12})); return '"우리 회사는 우리가 지킨다." 사내 게시판이 뜨거웠습니다.'; }},
      {label:'모른 척한다', desc:'방어력 0', run:() => { c.flags.ht = 'on'; chain(c, 'ht', 'ht2', 3, Object.assign({}, d, {def:0})); return '설마 하고 넘겼습니다.'; }},
    ]},
  {id:'ht2', cat:'exit', icon:'swords', tone:'bad', w:() => 0, follow:true, arc:'ht',
    prep:(c, d) => { const price = Math.round(c.valuation() * 1.4 / 1e8) * 1e8; return Object.assign({}, d, {price, mine:c.waterfall(price).founder || 0}); },
    title:'공개매수 선언',
    text:(c, d) => `<b>${esc(d.buyer)}</b>이(가) 시가보다 40% 비싼 <b>${won(d.price)}</b>에 회사를 사겠다고 공개 선언했습니다. 다음 달 임시 주주총회에서 표 대결이 벌어집니다.<br>팔면 당신의 몫은 <b class="hl">${won(d.mine)}</b>입니다.`,
    choices:(c, d) => [
      {label:'주주총회에서 맞선다', desc:`주주총회 배틀 (시작 설득 ${30 + d.def})`, run:() => { startMeeting(c, 'agm', d, {next:true}); return '주주총회 소집 통지서가 발송됐습니다.'; }},
      {label:`판다 (수령 ${won(d.mine)})`, desc:'게임이 끝나고 점수가 확정됩니다', run:() => { c.flags.ht = 'done'; c.over = {kind:'mna', payout:d.mine, price:d.price, buyer:d.buyer, hostile:true}; story(c, 'exit', `${josa(d.buyer, '의')} 공개매수에 응했다`, 3); return '도장을 찍었습니다.'; }},
    ]},
]);
