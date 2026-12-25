'use strict';
/* =====================================================================
   UI / GUIDE — 첫 판 길잡이. 산업부 배 기자가 창업 첫 1년 동안 지금 할 일을 한 가지씩 짚어 준다.
   조언만 할 뿐 대신 눌러 주지 않는다. tips(c) 는 급한 순서로 조언을 내놓고, 화면에는 맨 앞 하나만 띄운다.
     k     now 급한 일 · do 할 일 · learn 한 번만 하는 설명 · idle 할 일 없음 · bye 작별
     acts  그 조언을 따르는 행동 — 화면에서는 강조할 곳을 찾는 데, tools/ui-test.js 에서는 봇이 그대로 따라 하는 데 쓴다
     ui    act() 가 아닌 화면 조작 (자동 채용 켜기 · 다음 달)
   설정: founder.guide (true/false, 없으면 끝까지 해 본 적 없는 기기에서만 켜짐). 진도는 저장 파일의 aux.guide 에.
   ===================================================================== */
const Guide = (() => {
  const KEY = 'founder.guide', MONTHS = 12;
  const st = () => { const a = Save.aux; a.guide = a.guide || {}; a.guide.mute = a.guide.mute || {}; a.guide.seen = a.guide.seen || {}; return a.guide; };
  const on = () => { const v = Save.ls.get(KEY); return v === null ? !Save.records().length : !!v; };
  const setOn = v => Save.ls.set(KEY, !!v);
  const pipe = c => ROLE_KEYS.reduce((s, k) => s + c.pipeline[k], 0);
  /* 로드맵 추천: 규제가 있는 업종은 인허가부터, 게임은 시즌부터 */
  const ORDER = ['season', 'onboard', 'fairbm', 'referral', 'billing', 'subscribe', 'widget', 'webpay', 'premium', 'family', 'community', 'analytics', 'pb', 'logistics', 'enterprise', 'security'];
  const WHY = {onboard:'구경 온 손님이 가입까지 가게 만드는 게 먼저다', season:'게임은 금방 낡는다. 새 시즌부터 준비해', referral:'손님이 손님을 데려오게 만들 차례다',
    billing:'이제 새는 손님을 막자', subscribe:'이제 새는 손님을 막자', widget:'이제 새는 손님을 막자', webpay:'스토어에 떼이는 수수료가 아깝다'};
  function nextProj(c){
    const av = PROJECTS.filter(p => !c.done[p.id] && (!p.ind || p.ind.includes(c.ind)) && (p.req || []).every(r => c.done[r])), g = c.I.gate;
    return (g && av.find(p => p.id === g.proj)) || ORDER.map(id => av.find(p => p.id === id)).find(Boolean) || av.sort((a, b) => projCost(c, a) - projCost(c, b))[0] || null;
  }
  /* 광고비: 현금의 6%쯤을 검색 · SNS · 콘텐츠에 4:4:2 로 (관리 역량 안에서, 슬라이더 눈금에 맞춰) */
  function adPlan(c, total){
    return [['search', 0.4], ['social', 0.4], ['content', 0.2]].map(([ch, k]) => { const S = budgetStops(c, ch); return ['budget', ch, S[stopAt(S, total * k)]]; });
  }
  const adTxt = p => p.filter(a => a[2] > 0).map(a => `${({search:'검색', social:'SNS', content:'콘텐츠'})[a[1]]} ${won(a[2])}`).join(' · ');

  function tips(c){
    const out = [], add = (id, k, t, o) => out.push(Object.assign({id, k, t}, o));
    const L = c.last, m = c.month, rw = rwEff(c), e = c.effects(), sp = c.totalSpend(e), cap = c.mktCapacity(e), hire = AutoHire.cfg();
    const dev = c.staff.dev + c.pipeline.dev, full = c.headcount + pipe(c), free = c.seats - full, nx = OFFICES[c.office + 1];
    const S = csInfo(c), angel = !c.angelDone && c.roundIdx === 0, ad = clamp(c.cash * 0.06, 0, cap);
    if (m > MONTHS){ add('bye', 'bye', '1년을 버텼군. 내 잔소리는 여기까지다. 다음엔 취재하러 오지. 그때까지 망하지 마.'); return out; }

    // 급한 일
    if (rw < 4){
      const cut = ['sales', 'design', 'mkt', 'dev'].find(k => c.staff[k] > (k === 'dev' ? 1 : 0));
      const head = `이대로면 ${Math.max(1, Math.floor(rw))}개월 뒤에 문 닫는다.`;
      if (c.raising) add('rw', 'now', `${head} 투자 결과가 나올 때까지 한 푼도 더 쓰지 마.`);
      else if (canRaise(c)) add('rw', 'now', `${head} 투자받을 조건은 됐으니 지금 당장 시작해.`, {tab:'invest', acts:[['raise']]});
      else if (angel) add('rw', 'now', `${head} 엔젤 투자를 아직 안 받았지? 지금이 쓸 때다.`, {tab:'invest', acts:[['angel']]});
      else if (sp > 2e6) add('rw', 'now', `${head} 광고비부터 반으로 줄여.`, {tab:'growth', acts:CHANNELS.filter(ch => c.budgets[ch.id] > 0).map(ch => { const B0 = budgetStops(c, ch.id); return ['budget', ch.id, B0[Math.max(0, Math.min(stopAt(B0, c.budgets[ch.id]) - 1, stopAt(B0, c.budgets[ch.id] / 2)))]]; })});
      else if (cut) add('rw', 'now', `${head} 미안한 말이지만 사람을 줄여야 산다. ${ROLES[cut].label}부터 봐.`, {tab:'team', acts:[['fire', cut, 1]]});
      else add('rw', 'now', `${head} 새로 쓰는 돈은 전부 멈춰.`);
    }
    if (c.founder.energy < 35){
      if (!(c.founder.cd.vac > 0)) add('energy', 'now', `얼굴이 말이 아니군. 체력 ${Math.round(c.founder.energy)}이다. 쓰러지기 전에 휴가부터 다녀와.`, {tab:'founder', acts:[['vacation']]});
      else if (!(c.founder.cd.mentor > 0) && c.cash > 6e7) add('energy', 'now', `체력이 ${Math.round(c.founder.energy)}밖에 안 남았어. 휴가를 벌써 썼으면 경영 코칭이라도 받아.`, {tab:'founder', acts:[['mentor']]});
    }
    if (full > c.seats){
      if (nx && c.cash > nx.cost * 1.5) add('crowd', 'now', '자리가 모자란다. 한 명만 넘쳐도 전원이 30%씩 덜 일해. 사무실부터 옮겨.', {tab:'team', acts:[['office']]});
      else add('crowd', 'now', '자리가 모자라서 전원이 30%씩 덜 일하고 있어. 이전할 돈이 모일 때까지 사람은 그만 뽑아.');
    }
    if (S.need > 0.5 && S.gap > 0.1 && hire.cs === undefined) add('cs', 'now', '손님 문의가 밀렸다. 자동 채용에서 고객지원을 「필요한 만큼」으로 켜 둬. 그럼 매달 알아서 맞춘다.', {tab:'team', ui:'ah:cs:auto'});
    if (sp > cap * 1.2 && hire.mkt === undefined) add('adcap', 'now', `광고비가 지금 인원으로 다룰 수 있는 ${won(cap)}을 넘었다. 넘길수록 효율이 뚝 떨어진다. 줄여.`, {tab:'growth', acts:adPlan(c, ad)});
    else if (sp > 5e6 && rw < 12 && sp > c.cash * 0.2) add('adcut', 'now', `광고비가 매달 현금의 ${Math.round(sp / Math.max(1, c.cash) * 100)}%씩 나간다. 과해. ${adTxt(adPlan(c, ad))}쯤으로 낮춰.`, {tab:'growth', acts:adPlan(c, ad)});

    // 할 일
    if (m === 1) add('hello', 'learn', '망하는 회사를 하도 많이 봐서 하는 말인데, 첫 1년만 옆에서 봐 주지. 목표는 하나다. 돈이 떨어지기 전에 시드 투자를 받는 것.', {ok:'부탁드립니다'});
    if (canRaise(c)) add('raise', 'do', `${ROUNDS[c.roundIdx].name} 투자 조건이 찼다. 지금 시작해. 결과가 나오는 데 ${e.raiseFast ? 1 : 2}개월 걸린다.`, {tab:'invest', acts:[['raise']]});
    if (!c.activeProj){ const p = nextProj(c); if (p) add('proj', 'do', `개발자가 놀고 있군. 「${p.name}」부터 시작해. ${c.I.gate && p.id === c.I.gate.proj ? '이걸 끝내야 시장이 제대로 열린다' : WHY[p.id] || p.desc}.`, {tab:'product', acts:[['proj', p.id]]}); }
    if (c.debt > 55 && c.maintPct < 50) add('maint', 'do', `기술부채가 ${Math.round(c.debt)}까지 쌓였다. 유지보수를 50%로 올려. 안 그러면 개발이 계속 느려져.`, {tab:'product', acts:[['maint', 50]]});
    else if (c.quality < 45 && c.maintPct < 40) add('maint', 'do', '제품이 아직 엉성해. 유지보수 비중을 40%로 올려 둬. 품질이 낮으면 데려온 손님이 그대로 빠져나간다.', {tab:'product', acts:[['maint', 40]]});
    else if (c.quality >= 50 && c.debt < 45 && c.maintPct >= 40) add('maint', 'do', '이제 쓸 만한 물건이 됐군. 유지보수를 25%로 내리고 로드맵에 힘을 실어.', {tab:'product', acts:[['maint', 25]]});
    if (sp < ad * 0.5 && ad >= 1e6 && rw > 6){ const p = adPlan(c, ad); add('ads', 'do', sp > 0 ? `주머니 사정이 나아졌으니 광고를 ${adTxt(p)}까지 올려도 되겠어.` : `광고는 처음부터 조금씩 해. ${adTxt(p)}. 현금의 6%쯤이면 버틴다.`, {tab:'growth', acts:p}); }
    if (angel && m >= 3) add('angel', 'do', '아는 사람 돈, 엔젤 투자를 받아 둬. 시드 전에 딱 한 번뿐이고, 지분은 10% 안팎이 나간다.', {tab:'invest', acts:[['angel']]});
    const auto = AutoHire.active() ? AutoHire.plan(c) : null;
    if (auto && auto.short && auto.key === 'seat' && nx && c.cash > nx.cost * 1.5 && rwEff(c, nx.cost, nx.rent - OFFICES[c.office].rent) > 6) add('office', 'do', `자리가 없어서 자동 채용이 멈췄다. ${nx.name}로 옮겨.`, {tab:'team', acts:[['office']]});
    if (rw > 12){
      const want = c.mrr < 1e7 ? 1 : 2 + c.roundIdx * 2, over = hire.ops === undefined && c.overload(e) > 0;
      if (over) add('ops', 'do', `식구가 늘어서 관리가 안 되는군. 자동 채용에서 경영지원도 「필요한 만큼」으로 켜 둬.`, {tab:'team', ui:'ah:ops:auto'});
      if (c.I.salesRate < 10 && m >= 3 && !(c.staff.sales + c.pipeline.sales) && free > 0 && c.hireCapacity() > 0 && c.cash > 2e7) add('sales', 'do', `${josa(c.I.who, '은/는')} 광고보다 사람이 뚫는다. 영업을 한 명만 뽑아 봐.`, {tab:'team', acts:[['hire', 'sales', 1]]});
      if (dev < want && c.cash > 2e7){
        if (free > 0 && c.hireCapacity() > 0) add('dev', 'do', c.roundIdx ? `투자금이 들어왔으니 개발자를 ${want}명까지 천천히 늘려.` : '월 매출이 1,000만 원을 넘었군. 이제 개발자를 한 명 더 뽑아도 된다.', {tab:'team', acts:[['hire', 'dev', 1]]});
        else if (free <= 0 && nx && c.cash > nx.cost * 2.5) add('office', 'do', `더 뽑고 싶어도 자리가 없군. ${nx.name}로 옮길 때가 됐다.`, {tab:'team', acts:[['office']]});
      }
    }
    // 배울 것 — 한 달에 하나씩만
    if (!(st().lm >= m)){
      if (m >= 2) add('l-runway', 'learn', '런웨이부터 외워. 지금 속도로 돈을 쓰면 몇 달 버티는지다. 뭘 하든 6개월 밑으로는 내리지 마.', {tab:'overview'});
      if (m >= 2 && c.mrr < 1e7 && dev <= 2) add('l-lean', 'learn', '사람부터 뽑다가 망한 회사가 신문에 제일 많이 나온다. 월 매출 1,000만 원이 되기 전에는 개발자 한 명이면 충분해.', {tab:'team'});
      if (L && m >= 3) add('l-churn', 'learn', '손님은 데려오는 것보다 안 떠나게 하는 게 싸다. 왜 떠나는지는 「이탈률 풀이」에 다 나와 있어.', {tab:'growth', sel:'.why'});
      if (m >= 4 && c.roundIdx === 0) add('l-seed', 'learn', `시드 투자는 월 매출 1,000만 원부터다. 지금 ${won(c.mrr)}이지. 최근 성장률까지 보니까 꾸준히 올려.`, {tab:'invest'});
      if (m >= 4) add('l-auto', 'learn', '할 일이 없는 달엔 자동 진행을 눌러 둬. 결정할 일이 생기면 알아서 멈춘다.', {sel:'#speed'});
      if (m >= 5) add('l-pmf', 'learn', 'PMF는 시장이 이 물건을 원하는 정도다. 50을 넘기면 입소문이 붙는다. 품질을 올리고 이탈을 줄이면 따라 올라와.', {tab:'product'});
      if (m >= 6 && c.headcount >= 3) add('l-prod', 'learn', '사람만 늘린다고 일이 느는 게 아니야. 「생산성 풀이」를 한번 봐. 자리, 사기, 관리가 다 걸려 있다.', {tab:'team', sel:'.why'});
      if (m >= 8) add('l-score', 'learn', '마지막에 남는 점수는 회사 값이 아니라 자네 몫이다. 투자를 받을 때마다 지분이 얼마나 나가는지 봐 둬.', {tab:'invest'});
    }
    if (m <= 2) add('next', 'idle', '이달 할 일은 끝났다. 「다음 달」을 눌러.', {ui:'next'});
    else add('idle', 'idle', c.raising ? '투자사들이 검토하는 중이다. 결과가 나올 때까지 돈을 아껴.' : c.roundIdx === 0 ? `급한 건 없어. 시드 투자까지 월 매출 ${won(c.mrr)} / 1,000만.` : '급한 건 없어. 계속 가.');
    return out;
  }
  const hidden = (x, c) => { const s = st(); return s.seen[x.id] || (s.mute[x.id] || 0) > c.month; };
  function tip(c){
    if (!c || c.over || c.pending.length || st().bye || c.month > MONTHS + 2) return null;
    return tips(c).find(x => !hidden(x, c)) || null;
  }
  /* 나중에: 급한 일은 다음 달에, 나머지는 석 달 뒤에 다시 · 알겠어요: 다시 말하지 않는다 */
  function later(c){ const x = tip(c); if (x) st().mute[x.id] = c.month + (x.k === 'now' ? 1 : 3); }
  function done(c){
    const x = tip(c); if (!x) return;
    st().seen[x.id] = c.month;
    if (x.k === 'learn' && x.id !== 'hello') st().lm = c.month;
    if (x.k === 'bye'){ st().bye = 1; setOn(false); }                              // 1년을 함께했으면 다음 판부터는 꺼 둔다
  }
  const live = c => on() && !!c && !c.over && !st().bye && c.month <= MONTHS + 2;

  /* ---------- 화면 ---------- */
  let shown = '', went = '';                                                    // went: 「가 보기」로 하러 간 조언
  function reset(){ shown = went = ''; }
  function html(c){
    const x = tip(c); if (!x) return '';
    const go = x.tab || x.sel || x.ui, b = (ui, l, cls) => `<button class="btn sm ${cls || ''}" data-ui="${ui}">${l}</button>`;
    const btn = x.k === 'bye' ? b('gd:ok', '고맙습니다', 'primary')
      : x.k === 'learn' ? (go ? b('gd:go', '가 보기') : '') + b('gd:ok', x.ok || '알겠어요', 'primary')
      : (go ? b('gd:go', x.ui === 'next' ? '어디 있죠?' : '가 보기', x.k === 'idle' ? '' : 'primary') : '') + (x.k === 'idle' ? '' : b('gd:later', '나중에'));
    return `<div class="gd ${x.k}" role="note" aria-label="길잡이"><canvas width="30" height="30" data-portrait="mentor" data-face="${x.k === 'now' ? 'm' : x.k === 'bye' || x.k === 'idle' ? 'h' : ''}" aria-hidden="true"></canvas>
      <p><b>산업부 배 기자</b><span>${x.t}</span></p><div class="gd-b">${btn}</div>
      <button class="gd-x" data-ui="gd:off" title="길잡이 끄기" aria-label="길잡이 끄기">${ic('close', 'sm')}</button></div>`;
  }
  function render(c){
    const el = $('#guide'); if (!el) return;
    if (c && c.pending.length && live(c)) return;                                  // 결정 창이 떠 있는 동안은 그대로 둔다
    const h = live(c) ? html(c) : '';
    if (h === shown && el.firstChild) return;
    shown = h; el.innerHTML = h; if (!h) return;
    Cine.portraits(el);
    const x = tip(c);
    if (went && x.id !== went){ went = ''; setTimeout(back, 450); }               // 시킨 일을 마쳤으면 다음 조언이 보이는 곳으로
  }
  const smooth = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
  function back(){
    const el = $('#guide'); if (!el || !el.firstChild || ui.modal) return;
    const top = el.getBoundingClientRect().top, bar = narrow() ? $('#tabs').offsetHeight : 0;
    if (top < bar) window.scrollTo({top:window.scrollY + top - bar - 6, behavior:smooth()});
  }
  /* 가 보기: 그 지면으로 옮기고 누를 곳을 잠깐 표시한다 */
  function target(x){
    if (x.sel) return $$(x.sel);
    if (x.ui === 'next') return [$('.ctrl .btn.primary')];
    if (x.ui) return $$('[data-ui]').filter(b => b.dataset.ui === x.ui).map(b => b.closest('.ah-row') || b);
    return (x.acts || []).map(a => a[0] === 'maint' ? $('[data-set="maint"]') : a[0] === 'budget' ? $(`[data-set="budget:${a[1]}"]`) : $$('[data-a]').find(b => b.dataset.a === JSON.stringify(a)))
      .filter(Boolean).map(el => el.type === 'range' ? el.closest('.ctl') : el.closest('.item, tr') || el);
  }
  function go(c){
    const x = tip(c); if (!x) return;
    if (x.tab && ui.tab !== x.tab) setTab(x.tab);
    went = x.k === 'learn' || x.k === 'idle' ? '' : x.id;
    const T = target(x).filter(Boolean); if (!T.length) return;
    const r = T[0].getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight - 90) T[0].scrollIntoView({block:'center', behavior:smooth()});
    for (const el of T){ el.classList.remove('gd-hl'); void el.offsetWidth; el.classList.add('gd-hl'); setTimeout(() => el.classList.remove('gd-hl'), 4200); }
  }
  return {on, toggle:setOn, tips, tip, later, done, live, render, reset, go, state:st, MONTHS};
})();
