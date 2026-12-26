'use strict';
/* =====================================================================
   UI / APP — 화면 흐름: 창업 신고서 → 지면(게임) → 엔딩
   ===================================================================== */
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const app = $('#app');
let C = null;                       // 진행 중인 회사
const ui = {seen:new Set(), tab:'overview', feed:[], miles:[], mile:null, modal:null, speed:0, timer:0, lastMonth:0, feedAll:false, drag:false, nemQ:[], comboQ:[]};
const narrow = () => matchMedia('(max-width:860px)').matches;

/* ---------- 토스트 · 모달 ---------- */
function toast(t, tone){
  let box = $('.toasts'); if (!box){ box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  const el = document.createElement('div'); el.className = 'toast ' + (tone || ''); el.innerHTML = (tone === 'bad' ? ic('alert', 'sm') : '') + `<span>${esc(t)}</span>`;
  box.appendChild(el); setTimeout(() => el.remove(), tone === 'bad' ? 3800 : 2600);
  while (box.children.length > 3) box.firstChild.remove();
}
function openModal(html, o){
  closeModal(true);
  o = o || {};
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${o.wide ? 'wide' : ''}" role="dialog" aria-modal="true"${o.cat ? ` data-cat="${o.cat}"` : ''}${o.tone ? ` data-tone="${o.tone}"` : ''}>${o.close ? `<button class="btn ghost icon x" data-ui="close">${ic('close')}</button>` : ''}${html}</div>`;
  document.body.appendChild(bg);
  ui.modal = {el:bg, kind:o.kind || 'info', onKey:o.onKey || null, onClose:o.onClose || null};
  if (!narrow()){ const f = bg.querySelector('.choice:not(:disabled), .btn.primary'); if (f) f.focus({preventScroll:true}); }
  return bg;
}
function closeModal(silent){
  if (!ui.modal) return;
  const m = ui.modal; ui.modal = null; m.el.remove();
  if (!silent && m.onClose) m.onClose();
}

Cine.hooks.open = el => { if (ui.modal && ui.modal.el !== el) closeModal(true); ui.modal = {el, kind:'cine', onKey:k => { if (!Meet.key(k)) Cine.key(k); }, onClose:null}; };
Cine.hooks.close = () => { if (ui.modal && ui.modal.kind === 'cine') ui.modal = null; };

/* ---------- 행동 실행 ---------- */
function doAct(a, quiet, sure){
  if (!C || C.over) return null;
  if (!quiet && !sure && !C.pending.length && riskCheck(a)) return null;
  const r = act(C, a);
  if (!r.ok){ if (!quiet) toast(r.msg, 'bad'); return r; }
  Save.push(a, C);
  const out = r.out, isEnd = a[0] === 'end';
  if (isEnd){ Sound.play('page'); feedMonth(C.over ? C.month : C.month - 1); const h = ui.auto; ui.auto = null; if (h && h.hired) feedAdd('user', h.hired, 'good'); if (h && h.stopped) feedAdd('alert', h.stopped, 'bad'); }
  for (const n of out.notes){ if (isEnd && ui.seen.has(n.text)) continue; feedAdd(n.icon, esc(n.text) + (n.icon === 'headset' ? ` <small class="dim">· ${csShort(csInfo(C))}</small>` : ''), n.tone); }
  if (isEnd) ui.seen = new Set(out.notes.map(n => n.text));
  for (const nt of out.notices){ const ev = EV[nt.id]; feedAdd(ev.icon, `<b>${esc(ev.title)}</b> — ${ev.text(C, nt.d)}`, ev.tone === 'gold' ? 'gold' : ev.tone, true); }
  if (out.board){ const b = out.board; feedAdd('board', `분기 이사회 — 신뢰 ${b.d > 0 ? '+' : ''}${b.d} (지금 ${Math.round(b.conf)})`, b.d >= 0 ? 'good' : 'bad'); }
  if (out.projDone){ const p = PROJ[out.projDone]; feedAdd(p.icon, `<b>${esc(p.name)}</b> 개발 완료 — ${esc(p.desc)}`, 'good', true); }
  for (const m of out.miles) ui.miles.push(m);
  for (const q of out.cues) Sound.play(q);
  if (out.nem) for (const k of out.nem) nemNote(k);
  if (out.combos) for (const id of out.combos){ ui.comboQ.push(id); learnCombo(id); }
  if (isEnd) universeTick(true);
  if (r.msg && !isEnd){
    if (a[0] === 'choose' || a[0] === 'neg') {/* 모달에서 보여 줌 */}
    else { toast(r.msg); if (/채용|영입|합류|인수|이전|차입|유치|착수|매각|임명/.test(r.msg)) feedAdd('dot', esc(r.msg), ''); }
  }
  render();
  return r;
}
/* 채용·임원·사무실·핵심 인재 결정이 런웨이를 3개월 아래로 떨어뜨리면 한 번 묻는다 (막지는 않는다) */
function riskCheck(a){
  const im = actImpact(C, a); if (!im) return false;
  const before = rwEff(C), after = rwEff(C, im.up, im.burn);
  if (!(after < 3 && after < before - 0.05)) return false;
  ui.riskAct = a; stopAuto();
  openModal(`${evHead('alert', 'bad', '런웨이 경고', '이대로면 3개월 안에 돈이 떨어집니다')}<div class="body">
      <p><b>${esc(im.what)}</b> — 당장 ${won(im.up)}, 다달이 ${won(im.burn)}이 더 나갑니다.</p>
      <table class="t facts"><tr><td>지금 런웨이</td><td class="r num">${rwTxt(before)}</td></tr><tr><td>이 결정 후 런웨이</td><td class="r num bad">${rwTxt(after)}</td></tr></table>
      <p class="hint" style="margin-top:8px">현금에 남은 대출 한도까지 더해 지난달 적자로 나눈 기간입니다. 매출이 늘면 길어지고, 투자를 받으면 다시 넉넉해집니다.</p></div>
    <div class="foot"><button class="btn" data-ui="close">그만두기</button><button class="btn primary" data-ui="riskok">그래도 진행</button></div>`, {kind:'info', cat:'money', close:true});
  return true;
}
function nextMonth(){
  if (!C || C.over || ui.modal) return;
  if (C.pending.length){ flow(); return; }
  Sound.play('tick'); ui.mile = null;
  ui.auto = AutoHire.run(C);
  doAct(['end']);
  flow();
}
/* 결정 대기 · 호외 · 엔딩을 차례로 띄운다 */
function flow(){
  if (!C || ui.modal) return;
  if (C.over){
    stopAuto();
    ui.nemQ = []; ui.comboQ = [];
    if (!ui.endCine && !ui.ended && Cine.allows('key')){ ui.endCine = true; Cine.play(Cuts.ending(C), {id:'end:' + C.over.kind}).then(() => showEnding()); return; }
    showEnding(); return;
  }
  if (ui.comboQ.length){ showCombo(ui.comboQ.shift()); return; }
  if (ui.nemQ.length){
    const k = ui.nemQ.shift(), cl = Cuts.nem(C, k);
    if (cl && Cine.allows(cl.level)){ Cine.play(cl.script, {id:cl.id}).then(() => flow()); return; }
    return flow();
  }
  if (C.pending.length){ showPending(); return; }
  if (ui.miles.length){ const id = ui.miles.shift(); ui.mile = id; showMilestone(id); return; }
}

/* ---------- 평행우주: 매달 순위 · 예언 · 단신 ---------- */
const U_TIERS = [50, 25, 10, 5, 1];
function universeTick(announce){
  if (!C) return;
  const P = prophecy(C);
  if (P){
    const st = prophecyState(C, P);
    if (announce && ui.pstate === 'pending' && st === 'broken' && !C.over && P.k !== 'star'){
      feedAdd('star', `<b>예언을 깼다</b> — 창간호의 「${esc(P.t)}」(평행우주 ${P.p}%)는 빗나갔다.`, 'gold', true);
      toast(`예언을 깼습니다 — 「${P.t}」`); Sound.play('mile');
    }
    ui.pstate = st;
  }
  const M = C.month, r = Universe.rank(C, M, scoreNow(C));
  if (!r) return;
  ui.urank = ui.urank || {}; ui.urank[M] = r;
  const top = r / Universe.N * 100, tier = U_TIERS.filter(t => top <= t).length;
  if (ui.utier == null || !announce || M < 6) ui.utier = Math.max(ui.utier || 0, M < 6 ? 0 : tier);
  else if (tier > ui.utier){ ui.utier = tier; if (!C.over){ toast(`평행우주 상위 ${U_TIERS[tier - 1]}% 진입 — ${num(Universe.N)}개 중 ${num(r)}번째`); Sound.play('good'); } }
  if (announce && !C.over) for (const [tone, t] of universeNews(C, M - 1)) feedAdd(tone === 'good' ? 'trophy' : 'chartdown', esc(t), tone === 'good' ? 'gold' : '');
}
Universe.on(() => {
  const fp = $('#fate-prog'); if (fp) fp.textContent = Math.round(Universe.progress() * 100) + '%';
  const fs = $('.fate-screen'), fp2 = ui.fateParams;
  if (fs && fp2 && Universe.ready(fp2) && $('#fate-odds .wait')){
    $('#fate-odds').innerHTML = fateOddsHtml(fateStats(fp2)); const P = prophecy(fp2); if (P) $('#fate-proph').innerHTML = prophHtml(P); fateCountUp();
  }
  if (C && $('#game') && !C.over){
    if (Universe.ready(C)) universeTick(false);
    if (ui.tab === 'overview' && !ui.drag) render();
  }
  if (C && C.over && $('#fate-box')) $('#fate-box').outerHTML = Chron.fateBox(C);
});

/* ---------- 피드 ---------- */
function feedMonth(m){ ui.feed.unshift({m, items:[]}); if (ui.feed.length > 24) ui.feed.pop(); }
function feedAdd(icon, html, tone, big){
  if (!ui.feed.length) feedMonth(C.month);
  ui.feed[0].items.push({icon, html, tone:tone || '', big:!!big, fresh:true});
}
function renderFeed(){
  const el = $('#feed'); if (!el) return;
  let s = '';
  const groups = ui.feed.filter(g => g.items.length), lim = narrow() && !ui.feedAll ? 2 : groups.length;
  for (const g of groups.slice(0, lim)){
    s += `<div class="fmonth">${ym(g.m)}</div>`;
    for (const it of g.items){ s += `<div class="fi ${it.tone} ${it.big ? 'big' : ''} ${it.fresh ? 'new' : ''}">${ic(it.icon)}<span>${it.html}</span></div>`; it.fresh = false; }
  }
  if (groups.length > lim) s += `<button class="btn sm more" data-ui="feedall">지난 소식 ${groups.length - lim}개월 더 보기</button>`;
  el.innerHTML = s || '<p class="hint">다음 달로 넘기면 소식이 쌓입니다.</p>';
}

/* ---------- 게임 화면 ---------- */
function gameShell(){
  app.innerHTML = `<div class="screen" id="game">
    <header class="mast">
      <div class="mast-top"><span id="m-issue" class="num issue"></span><span class="sp"></span><span id="m-climate"></span><span class="sp"></span>
        <span id="m-score-s" class="num mscore"></span>
        <button class="btn ghost icon" data-ui="sound" title="소리">${ic(Sound.on ? 'sound' : 'mute')}</button>
        <button class="btn ghost icon" data-ui="menu" title="메뉴">${ic('menu')}</button></div>
      <div class="mast-band"></div>
      <div class="mast-name"><div class="logo-mark" id="m-logo"></div><div style="min-width:0"><h1 id="m-name"></h1><div class="sub" id="m-sub"></div></div>
        <div class="score"><div class="k">평가 점수</div><div class="v" id="m-score"></div></div></div>
      <div class="ticker" id="ticker"></div>
    </header>
    <div class="ctrl">
      <button class="btn primary" data-ui="next">${ic('next', 'sm')}<span>다음 달</span></button>
      <div class="seg" id="speed">
        <button data-ui="speed:0" title="정지 (P)">${ic('pause', 'sm')}</button><button data-ui="speed:1" title="자동 진행">${ic('play', 'sm')}</button><button data-ui="speed:2" title="빠르게">${ic('ff', 'sm')}</button>
      </div>
      <span class="status" id="status"></span>
      <span class="mo" id="mo"></span>
    </div>
    <nav class="tabs" id="tabs">${TABS.map(t => `<button data-ui="tab:${t.id}" style="--tc:${t.col}">${t.name}</button>`).join('')}</nav>
    <div id="guide"></div>
    <div class="layout">
      <main class="panel" id="panel"></main>
      <aside class="side">
        <figure class="photo"><div class="frame"><canvas id="office"></canvas></div><figcaption id="caption"></figcaption></figure>
        <section class="feed"><h3>${ic('doc', 'sm')}이달의 소식</h3><div class="feed-list" id="feed"></div></section>
      </aside>
    </div>
  </div>`;
  Scene.mount($('#office')); Guide.reset();
}
function render(){
  if (!C || !$('#game')) return;
  const c = C, L = c.last, prev = c.prevLast, rw = rwEff(c), onLoan = c.runway() < 1 && loanRoom(c) > 0, val = c.valuation();
  document.title = `${c.name} — 파운더`;
  $('#m-issue').innerHTML = `<span class="iss-l">제${c.month}호 · ${ym(c.month)}</span><span class="iss-s">${ym(c.month)}</span>`;
  const cl = climateLabel(c.Wm); $('#m-climate').innerHTML = `<span class="clim ${cl.tone}">${cl.t}</span>`;
  const sc = num(scoreNow(c));
  $('#m-score').textContent = sc; $('#m-score-s').textContent = '점수 ' + sc;
  const g = $('#game'); g.dataset.sec = ui.tab; g.style.setProperty('--ic', IND_COLOR[c.ind]);
  $('#m-logo').textContent = [...c.name][0] || '?';
  $('#m-name').textContent = c.name;
  $('#m-sub').innerHTML = `<span class="chip">${esc(c.I.name)}</span>대표 ${esc(c.founderName)}${c.cofounder && !c.cofounder.left ? ` · 공동창업 ${esc(c.cofounder.name)}` : ''} · 창업 ${c.month}개월 차${c.fate ? ` · <span class="fate-tag">${ic('dice', 'sm')}운명 ${fateNo(c.fate)}</span>` : ''}${Save.ch && !c.over ? ` · <span class="ch-goal">${ic('swords', 'sm')}「${esc(Save.ch.name)}」 ${num(Save.ch.score)}점에 도전 중</span>` : ''}`;
  /* 시세표: 국내 증시처럼 상승 ▲ 빨강, 하락 ▼ 파랑 */
  const d = (cur, p, f) => p == null || cur === p ? '<span class="dim">―</span>' : `<span class="${cur > p ? 'up' : 'dn'}">${cur > p ? '▲' : '▼'}${(f || won)(Math.abs(cur - p))}</span>`;
  const h = c.history, ph = h.length >= 2 ? h[h.length - 2] : null, hs = h.slice(-24);
  const T = [
    ['현금', won(c.cash), L ? d(c.cash, c.cash - L.net) : '', COL.gold, hs.map(x => x.cash)],
    ['월 매출', won(c.mrr), ph ? d(c.mrr, ph.mrr) : '', COL.blue, hs.map(x => x.mrr)],
    [c.I.who, num(c.customers), L ? d(L.newC - L.lost, 0, num) : '', COL.teal, hs.map(x => x.customers)],
    ['월 순이익', L ? won(L.net) : '—', L ? `<span class="dim">EBITDA ${won(L.ebitda)}</span>` : '', COL.green, hs.map(x => x.net)],
    ['런웨이', rwTxt(rw), rw < 6 ? `<span class="bad">위험${onLoan ? ' · 대출로 버팀' : ''}</span>` : rw === Infinity ? '<span class="good">자립</span>' : `<span class="dim">${onLoan ? '대출로 버티는 중' : '대출 한도 포함'}</span>`, COL.orange, null],
    ['기업가치', won(val), `<span class="dim">ARR ×${c.valMultiple().total.toFixed(1)}</span>`, COL.plum, null],
    ['내 지분', pct(c.founderPct()), `<span class="dim">${won(val * c.founderPct())}</span>`, COL.red, null],
  ];
  $('#ticker').innerHTML = T.map(([k, v, dd, col, sp], i) => `<div style="--tc:${col}"><div class="k">${k}</div><div class="v ${i === 3 && L ? toneOf(L.net) : i === 4 && rw < 6 ? 'bad' : ''}">${v}</div><div class="d">${dd || '&nbsp;'}</div>${sp ? sparkline(sp, col) : ''}</div>`).join('');
  $('#mo').innerHTML = `${ymS(c.month)}<b>${won(c.cash)}</b>`;
  $$('#speed button').forEach((b, i) => b.classList.toggle('on', i === ui.speed));
  const nb = $('#game .ctrl .btn.primary');
  if (c.over){ nb.dataset.ui = 'chron'; nb.innerHTML = `${ic('book', 'sm')}<span>연대기로 돌아가기</span>`; }
  const stEl = $('#status'); stEl.textContent = c.pending.length ? '결정을 기다리는 일이 있습니다' : c.raising ? `${ROUNDS[c.raising.idx].name} 투자 유치 중` : c.ipoPrep ? '상장 준비 중' : matchMedia('(hover:none)').matches ? '' : '스페이스 키로 다음 달';
  stEl.classList.toggle('hot', !!c.pending.length);
  $$('#tabs button').forEach(b => {
    const id = b.dataset.ui.slice(4); b.classList.toggle('on', id === ui.tab);
    const dot = (id === 'invest' && canRaise(c)) || (id === 'product' && !c.activeProj) || (id === 'team' && c.headcount > c.seats);
    b.innerHTML = TABS.find(t => t.id === id).name + (dot ? '<span class="dotn"></span>' : '');
  });
  const a = document.activeElement, dragging = ui.drag || (a && a.type === 'range' && $('#panel').contains(a));
  if (!dragging){
    const y = window.scrollY, TB = TABS.find(t => t.id === ui.tab);
    $('#panel').innerHTML = `<div class="secband"><span class="pg">${TB.pg}</span><span class="nm">${TB.name}</span><span class="ds">${TB.ds}</span></div>` + TB.f(c, ui);
    $$('#panel input[type=range]').forEach(fillRange);
    Cine.portraits($('#panel'));
    window.scrollTo(0, y);
  }
  Guide.render(c);
  $('#caption').innerHTML = Scene.caption(c);
  Scene.update(c);
  renderFeed();
}
function setTab(id){
  ui.tab = id; ui.mile = null; render();
  const p = $('#panel'); if (p && p.getBoundingClientRect().top < 0) window.scrollTo(0, window.scrollY + p.getBoundingClientRect().top - (narrow() ? $('#tabs').offsetHeight : 0));
  showTab();
}
/* 가로로 넘치는 탭 줄에서 지금 탭이 보이게 */
function showTab(){
  const tb = $('#tabs'), on = tb && tb.querySelector('.on'); if (!on || tb.scrollWidth <= tb.clientWidth) return;
  const r = on.getBoundingClientRect(), R = tb.getBoundingClientRect();
  if (r.left < R.left + 8) tb.scrollLeft += r.left - R.left - 30; else if (r.right > R.right - 8) tb.scrollLeft += r.right - R.right + 30;
}
function fillRange(el){ const lo = +el.min, hi = +el.max; el.style.setProperty('--p', (hi > lo ? (+el.value - lo) / (hi - lo) * 100 : 0) + '%'); }

/* ---------- 자동 진행 ---------- */
function setSpeed(s){ ui.speed = s; clearTimeout(ui.timer); if (s) tickAuto(); render(); }
function stopAuto(){ if (ui.speed){ ui.speed = 0; clearTimeout(ui.timer); } }
function tickAuto(){
  clearTimeout(ui.timer);
  if (!ui.speed || !C || C.over) return;
  ui.timer = setTimeout(() => {
    if (!ui.modal && C && !C.over && !C.pending.length) nextMonth();
    else if (C && C.pending.length && !ui.modal) flow();
    tickAuto();
  }, ui.speed === 1 ? 2000 : 800);
}

/* ---------- 결정 모달 ---------- */
const CAT = {board:'이사회', cofounder:'공동창업자', exit:'인수 제안', founder:'창업자', growth:'성장', legal:'법무·규제', life:'창업자의 삶', macro:'경제', money:'자금', ops:'운영', people:'핵심 인재', product:'제품', rival:'경쟁', team:'조직'};
function showPending(){
  const p = C.pending[0];
  if (p.k === 'ev' && p.id === 'mtg'){ stopAuto(); return Meet.open(C, p); }
  if (p.k === 'ev' && p.id === 'card') return showCards(p);
  if (p.k === 'ev'){
    const cl = ui.clipFor !== p && Cuts.clip(C, p);
    if (cl && Cine.allows(cl.level)){ ui.clipFor = p; stopAuto(); Cine.play(cl.script, {id:cl.id}).then(() => { if (C && C.pending[0] === p) showEvent(p); }); return; }
    return showEvent(p);
  }
  if (p.k === 'terms') return showTerms(p);
  if (p.k === 'angel') return showAngel(p);
}
function evHead(icon, tone, kicker, title){
  return `<div class="head"><div class="glyph">${ic(icon, 'lg')}</div><div><div class="kicker">${esc(kicker)}</div><h2>${esc(title)}</h2></div></div>`;
}
function showEvent(p){
  const ev = EV[p.id], chs = ev.choices(C, p.d), tone = ev.tone === 'gold' ? 'gold' : ev.tone;
  openModal(`${evHead(ev.icon, tone, CAT[ev.cat] || '소식', ev.title)}<div class="body">${ev.text(C, p.d)}</div>
    <div class="choices">${chs.map((ch, i) => `<button class="choice" data-ui="pick:${i}"><span class="n">${i + 1}</span><span><div class="l">${esc(ch.label)}</div><div class="s">${esc(ch.desc || '')}</div></span></button>`).join('')}</div>`,
    {kind:'ev', cat:ev.cat, onKey:k => { const i = +k - 1; if (i >= 0 && i < chs.length) pickEvent_(i); }});
  stopAuto();
}
function pickEvent_(i){
  const p = C.pending[0], ev = EV[p.id], label = ev.choices(C, p.d)[i].label, n0 = C.rounds.length, wl = C.nem ? C.nem.wins + ':' + C.nem.losses : '';
  const r = doAct(['choose', i]); if (!r || !r.ok) return;
  feedAdd(ev.icon, `<b>${esc(ev.title)}</b> — ${esc(label)}. ${esc(r.msg)}`, ev.tone === 'gold' ? 'gold' : ev.tone, true);
  renderFeed();
  const aft = Cuts.after(C, p.id, wl) || (!n0 && C.rounds.length === 1 ? Cuts.firstMoney(C, C.rounds[0]) : null);
  if (aft && Cine.allows(aft.lvl || 'key')){ closeModal(true); Cine.play(aft, {id:'after:' + p.id}).then(() => resultModal(ev, label, r.msg)); return; }
  const m = ui.modal.el.querySelector('.modal');
  m.querySelector('.choices').outerHTML = `<div class="result"><b>${esc(label)}</b><br>${esc(r.msg || '')}</div><div class="foot"><button class="btn primary" data-ui="close">계속</button></div>`;
  ui.modal.kind = 'result'; ui.modal.onKey = k => { if (k === 'Enter' || k === ' ') closeModal(); };
  ui.modal.onClose = () => flow();
  m.querySelector('.btn.primary').focus({preventScroll:true});
}
/* ---------- 경영 원칙 카드 ---------- */
const CARD_CAT = {money:['자금', '#c4870a'], growth:['성장', '#e2682b'], product:['제품', '#7c3f9c'], people:['사람', '#0b8793']};
const COMBO_KEY = 'founder.combos';
const knownCombos = () => new Set(Save.ls.get(COMBO_KEY) || []);
function learnCombo(id){ const k = knownCombos(); if (!k.has(id)){ k.add(id); Save.ls.set(COMBO_KEY, [...k]); } }
/* 이 카드를 들면 생기는 조합 (지금 손에 든 카드와) · 알려진 짝 */
function comboHint(k, held, known){
  const make = COMBOS.filter(cb => (cb.a === k && held.includes(cb.b)) || (cb.b === k && held.includes(cb.a)));
  if (make.length) return `<div class="pc-combo on">${ic('star', 'sm')}${make.map(cb => known.has(cb.id) ? `「${esc(cb.name)}」 완성` : '숨은 조합이 생긴다 ?').join(' · ')}</div>`;
  const kn = COMBOS.filter(cb => (cb.a === k || cb.b === k) && known.has(cb.id));
  if (kn.length) return `<div class="pc-combo">짝: ${kn.map(cb => `「${esc(CARDS[cb.a === k ? cb.b : cb.a].name)}」`).join(' · ')}</div>`;
  return '';
}
function cardTile(k, i, o){
  const K = CARDS[k], cat = CARD_CAT[K.cat];
  return `<button class="pcard" data-ui="pcard:${i}" style="--cc:${cat[1]}">
    <div class="pc-top"><span class="pc-cat">${cat[0]}</span><span class="n">${i + 1}</span></div>
    <div class="pc-name">${esc(K.name)}</div><div class="pc-flavor">${esc(K.flavor)}</div>
    <ul class="pc-up">${K.up.map(t => `<li>${esc(t)}</li>`).join('')}</ul><ul class="pc-down">${K.down.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    ${comboHint(k, o.held, o.known)}<div class="pc-go">${o.full ? '바꿔 끼우기' : '이 원칙으로'}</div></button>`;
}
function slotBar(c){
  const held = c.cards, slots = cardSlots(c), cb = combosOf(c);
  let s = held.map(k => `<span class="slot" style="--cc:${CARD_CAT[CARDS[k].cat][1]}">${esc(CARDS[k].name)}</span>`).join('');
  for (let i = held.length; i < slots; i++) s += '<span class="slot empty">빈 칸</span>';
  for (let i = slots; i < 3; i++) s += `<span class="slot locked">${i === 1 ? '시리즈 A · 2년 차에 열림' : '시리즈 B · 4년 차에 열림'}</span>`;
  return `<div class="slots">${s}${cb.map(x => `<span class="slot combo">${ic('star', 'sm')}${esc(x.name)}</span>`).join('')}</div>`;
}
function showCards(p){
  const d = p.d, held = C.cards, full = held.length >= cardSlots(C), known = knownCombos();
  const head = d.why === 'start' ? '창업 첫날 — 첫 번째 원칙' : d.why === 'round' ? `${d.round} 유치 기념 워크숍` : `${Math.ceil(C.month / 12)}년 차 연말 워크숍`;
  const lede = d.why === 'start' ? '회사가 무엇을 믿을지 정합니다. 세 장 중 한 장. 모든 원칙에는 대가가 붙어 있습니다.' : '세 장 중 한 장을 고릅니다. 지금 회사 사정에 맞는 원칙을 고르세요. 공짜 원칙은 없습니다.';
  openModal(`${evHead('star', 'gold', '경영 원칙', head)}<div class="body">${lede}${full ? ' <b>칸이 다 찼습니다.</b> 새 카드를 고르면 지금 원칙 하나를 내려놓습니다.' : ''}</div>
    ${slotBar(C)}<div class="pcards">${d.offer.map((k, i) => cardTile(k, i, {held, known, full})).join('')}</div>
    ${full ? '<div class="foot"><button class="btn" data-ui="pcard:3">지금 원칙을 지킨다</button></div>' : ''}`,
    {kind:'ev', wide:true, cat:'founder', onKey:k => { const i = +k - 1; if (i >= 0 && i < (full ? 4 : 3)) pickCard(i); }});
  stopAuto();
}
function pickCard(i){
  const p = C.pending[0]; if (!p || p.id !== 'card') return;
  const k = p.d.offer[i];
  const r = doAct(['choose', i]); if (!r || !r.ok) return;
  closeModal(true); Sound.play(k ? 'good' : 'click');
  if (k) feedAdd('star', `<b>경영 원칙</b> — ${esc(r.msg)}`, 'gold', true);
  if (!(C.pending[0] && C.pending[0].id === 'cardSwap') && !ui.comboQ.length) toast(r.msg);
  render(); flow();
}
function showCombo(id){
  const cb = COMBO[id]; if (!cb) return flow();
  const A = CARDS[cb.a], B = CARDS[cb.b], n = knownCombos().size;
  Sound.play('mile');
  openModal(`<div class="extra combo"><div class="band gold">숨은 조합 발견<small>${esc(C.name)} · 경영 원칙</small></div>
    <div class="combo-pair"><span class="slot" style="--cc:${CARD_CAT[A.cat][1]}">${esc(A.name)}</span><b>+</b><span class="slot" style="--cc:${CARD_CAT[B.cat][1]}">${esc(B.name)}</span></div>
    <h2>「${esc(cb.name)}」</h2><p class="lede" style="text-align:center">${esc(cb.d)}</p><p class="hint" style="text-align:center">지금까지 찾은 숨은 조합 ${n} / ${COMBOS.length}</p><div class="combo-stamp">발견</div></div>
    <div class="foot"><button class="btn primary" data-ui="close">계속</button></div>`,
    {kind:'mile', onClose:() => flow(), onKey:k => { if (k === 'Enter' || k === ' ') closeModal(); }});
  stopAuto();
}
/* 숙적 소식: 피드에 남기고, 컷신은 flow() 가 차례로 튼다 */
function nemNote(key){
  const N = C.nem; if (!N) return;
  const rv = nemRv(C), A = NEM_ARCH[N.arch], [k, fate] = key.split(':'), nm = esc(N.name), coRaw = rv ? rv.name : '', co = esc(coRaw);
  const T = {
    intro:[`<b>숙적 등장</b> — ${nm}(${esc(A.title)}), ${co} 대표. "${esc(nemLine(C, 'intro', 0))}"`, 'bad', true],
    raise:[`<b>숙적 ${co}</b> 투자 유치 — "${esc(nemLine(C, 'raise'))}"`, 'bad'],
    distress:[`<b>숙적 ${co}</b> 자금난 — "${esc(nemLine(C, 'distress'))}"`, 'good'],
    overtake:[`<b>숙적을 앞질렀다</b> — 고객 수에서 ${esc(josa(coRaw, '을/를'))} 역전. ${nm}: "${esc(nemLine(C, 'overtake'))}"`, 'good', true],
    overtaken:[`<b>숙적에게 추월당했다</b> — ${esc(josa(coRaw, '이/가'))} 고객 수에서 앞섰다. ${nm}: "${esc(nemLine(C, 'overtaken'))}"`, 'bad', true],
    back:[`<b>숙적의 귀환</b> — ${nm}, 새 회사 ${esc(josa(coRaw, '으로/로'))} 돌아왔다. "${esc(nemLine(C, 'back', 0))}"`, 'bad', true],
    down:[`<b>숙적 퇴장</b> — ${co} ${({bankrupt:'서비스 종료', acquired:'매각', withdraw:'사업 철수', ours:'우리 회사에 인수'})[fate] || '퇴장'}. 그 후 ${esc(josa(N.name, '은/는'))} ${esc(A.down[fate] || A.down.bankrupt)}`, fate === 'acquired' ? '' : 'gold', true],
  }[k];
  if (!T) return;
  if (k === 'intro' && N.gen > 1) T[0] = `<b>숙적의 새 회사</b> — ${co} 출시.`;
  feedAdd('swords', T[0], T[1], !!T[2]);
  if (k === 'overtake') toast(`숙적 ${josa(coRaw, '을/를')} 앞질렀습니다`);
  if (k === 'overtaken') toast(`숙적 ${coRaw}에게 추월당했습니다`, 'bad');
  ui.nemQ.push(key);
}
function resultModal(ev, label, msg){
  openModal(`${evHead(ev.icon, ev.tone === 'gold' ? 'gold' : ev.tone, CAT[ev.cat] || '소식', ev.title)}<div class="result"><b>${esc(label)}</b><br>${esc(msg || '')}</div><div class="foot"><button class="btn primary" data-ui="close">계속</button></div>`,
    {kind:'result', cat:ev.cat, onClose:() => flow(), onKey:k => { if (k === 'Enter' || k === ' ') closeModal(); }});
}
const TERM_TYPE = {clean:['깔끔한 조건', '이사 자리 없음'], lead:['리드 투자', '이사 1석'], structured:['구조화 조건', '높은 밸류 대신 우선 청산권']};
function showTerms(p, note){
  const R = ROUNDS[p.idx];
  if (p.failed || !p.offers.length){
    openModal(`${evHead('coin', 'bad', '투자', `${R.name} — 텀시트가 오지 않았다`)}<div class="body">투자사들이 지금 숫자로는 어렵다고 답했습니다. ${p.failed ? '성장률·품질·투자 분위기를 끌어올린 뒤 다시 도전하세요. 3개월 동안 재도전할 수 없습니다.' : '남은 제안이 없습니다.'}</div>
      <div class="foot"><button class="btn primary" data-ui="terms:-1">확인</button></div>`, {kind:'terms', tone:'bad'});
    stopAuto(); return;
  }
  const cards = p.offers.map((o, i) => {
    const dil = o.amount / (o.pre + o.amount), T = TERM_TYPE[o.type];
    return `<div class="term"><div class="vc">${esc(o.vc)}</div><div class="hint">${T[0]} · ${INVESTOR_STYLES[o.style].name}</div>
      <div class="kv"><span>투자금</span><b>${won(o.amount)}</b></div><div class="kv"><span>프리머니</span><b>${won(o.pre)}</b></div>
      <div class="kv"><span>희석</span><b>${pct(dil)}</b></div><div class="kv"><span>청산 우선권</span><b class="${o.pref > 1 ? 'bad' : ''}">${o.pref}배</b></div>
      <div class="kv"><span>이사회</span><b>${o.board ? '1석' : '없음'}</b></div>
      <div class="row" style="margin-top:6px"><button class="btn sm primary" data-ui="terms:${i}">수락</button><button class="btn sm" data-ui="neg:${i}"${o.neg ? ' disabled' : ''}>밸류 협상</button></div></div>`;
  }).join('');
  openModal(`${evHead('coin', 'gold', '투자', `${R.name} 텀시트 ${p.offers.length}장 도착`)}
    <div class="body" style="font-size:14.5px">하나를 고르거나 모두 거절할 수 있습니다. 협상은 성공하면 프리머니 +10%, 실패하면 그 투자사가 떠납니다. 우선 청산권은 매각 때 투자자가 먼저 가져가는 몫입니다.</div>
    ${note ? `<div class="result">${esc(note)}</div>` : ''}
    <div class="terms" style="margin-top:12px">${cards}</div>
    <div class="foot"><button class="btn" data-ui="terms:-1">모두 거절</button></div>`, {kind:'terms', wide:true, cat:'money'});
  stopAuto();
}
function showAngel(p){
  openModal(`${evHead('heart', 'gold', '투자', '엔젤 투자 제안')}<div class="body">선배 창업자가 <b>${won(p.amount)}</b>을 투자하겠다고 합니다. 기업가치 ${won(p.pre)} 기준, 지분 <b>${pct(p.amount / (p.pre + p.amount))}</b>를 내줍니다. 이사회 자리는 요구하지 않습니다.</div>
    <div class="foot"><button class="btn" data-ui="angel:1">거절</button><button class="btn primary" data-ui="angel:0">받는다</button></div>`, {kind:'angel', cat:'money', onKey:k => { if (k === '1') answer(['choose', 0]); }});
  stopAuto();
}
function answer(a){
  const n0 = C.rounds.length;
  const r = doAct(a); closeModal(true);
  if (r && r.ok && !n0 && C.rounds.length === 1 && Cine.allows('key')){ Cine.play(Cuts.firstMoney(C, C.rounds[0]), {id:'money1'}).then(() => { if (r.msg) toast(r.msg); flow(); }); return; }
  if (r && r.ok && r.msg) toast(r.msg);
  flow();
}
function showMilestone(id){
  const M = MILESTONES.find(m => m.id === id);
  Sound.play('mile');
  openModal(`<div class="extra"><div class="band">호외<small>${ym(C.month)} · ${esc(C.name)}</small></div><h2>${esc(C.name)},<br>${esc(M.name)}</h2>${MILE_LINES[id] ? `<p class="lede" style="text-align:center">${esc(MILE_LINES[id])}.</p>` : ''}</div><div class="foot"><button class="btn primary" data-ui="close">계속</button></div>`,
    {kind:'mile', onClose:() => flow(), onKey:k => { if (k === 'Enter' || k === ' ') closeModal(); }});
  feedAdd('star', `<b>${esc(M.name)}</b>`, 'gold', true);
  stopAuto();
}

/* ---------- 엔딩: 「창업 연대기」 ---------- */
const OVER_TXT = {
  ipo:['상장', '증권거래소에 상장했다', 'gold'], mna:['매각', '회사를 매각했다', 'gold'], time:['10년', '10년을 달렸다', 'blue'],
  bankrupt:['파산', '현금이 바닥났다', 'ink'], ousted:['해임', '이사회가 대표를 바꿨다', 'ink'],
};
function showEnding(){
  if (ui.ended) return; ui.ended = true;
  const c = C, o = c.over, T = OVER_TXT[o.kind];
  const rec = Save.finish(c), recs = Save.records(), best = o.score > 0 && recs[0] && recs[0].ts === rec.ts;
  const fresh = Chron.awardAch(c);
  ui.chron = {c, ch:Chron.build(c), fresh, best, office:Scene.snapshot(c)};
  // 마지막 장면을 잠깐 보여 준 뒤 연대기로 넘어간다
  openModal(`<div class="extra"><div class="band ${T[2]}">${T[0]}<small>${ym(o.month)} · ${esc(c.name)}</small></div><h2>${esc(c.name)},<br>${T[1]}</h2>
    <p class="lede" style="text-align:center">${o.month}개월의 기록이 한 편의 이야기로 엮였습니다.</p></div>
    <div class="foot"><button class="btn primary" data-ui="chron">${ic('book', 'sm')}창업 연대기 읽기</button></div>`,
    {kind:'end', onKey:k => { if (k === 'Enter' || k === ' ') renderChronicle(); }});
}
function renderChronicle(){
  const R = ui.chron; if (!R) return showTitle();
  Universe.start(R.c);
  const c = R.c, H = R.ch.head, parts = Chron.html(c, R.ch, {fresh:R.fresh, best:R.best, shared:!!R.shared});
  stopAuto(); closeModal(true);
  const tb = $('.toasts'); if (tb) tb.innerHTML = '';
  document.title = `${c.name} — 창업 연대기`;
  ui.onlineProg = null;
  app.innerHTML = `<div class="screen chron" id="chron">
    <div class="mast-top"><span class="num">${ym(c.over.month)} · 제${c.over.month}호</span><span class="sp"></span><span>${R.shared ? '친구가 보낸 창업 연대기' : '창업 연대기 특별판'}</span><span class="sp"></span>
      <button class="btn ghost icon" data-ui="sound" title="소리">${ic(Sound.on ? 'sound' : 'mute')}</button></div>
    <div class="mast-band"></div>
    ${R.shared ? `<div class="shared-band">${ic('share', 'sm')}<span><b>${esc(c.founderName)}</b> 대표가 보낸 연대기입니다. 서버가 모든 결정을 다시 재생해 확인한 기록입니다.</span><button class="btn sm" data-ui="accept">${ic('swords', 'sm')}같은 회사로 도전하기</button></div>` : ''}
    <header class="chron-head"><div class="band ${H.tone}">${esc(H.k)}</div><h1>${esc(H.t)}</h1><p class="deck">${esc(H.d)}</p>
      <p class="byline">${esc(c.name)} · ${esc(c.I.name)} · 대표 ${esc(c.founderName)}${c.cofounder ? ' · 공동창업 ' + esc(c.cofounder.name) : ''}</p></header>
    <div class="chron-grid">${parts.main}${parts.side}</div>
    <div class="foot-note">파운더 · 이지민 제작 · 모든 회사와 인물은 가상입니다</div>
  </div>`;
  window.scrollTo(0, 0);
  renderOnlineBox();
}
/* ---------- 온라인 랭킹 ----------
   순위표 이름 = 종류@기간 (all · fate · ind:saas … @ day · week · mon · yr · ever), 그리고 daily:날짜 · ch:id */
const PERIOD_NAME = {day:'오늘', week:'이번 주', mon:'이번 달', yr:'올해', ever:'역대'};
const RETAIN_NOTE = '최근 40일 기록은 모두 남습니다. 그보다 오래된 기록은 달마다 상위 10개, 해마다 상위 100개 · 업종별 상위 20개 · 운명 상위 50개만 「역대」 명예의 전당에 남고 나머지는 정리됩니다.';
function boardParts(b){
  if (b === 'all' || b === 'fate' || /^ind:[a-z]+$/.test(b)) b += '@ever';
  const [cat, per] = b.split('@');
  return PERIOD_NAME[per] ? {cat, per} : null;
}
const CAT_NAME = cat => cat === 'all' ? '종합' : cat === 'fate' ? '운명' : cat.startsWith('ind:') && IND[cat.slice(4)] ? IND[cat.slice(4)].short : cat;
function BOARD_NAME(b){
  const p = boardParts(b);
  if (p) return `${PERIOD_NAME[p.per]} ${CAT_NAME(p.cat)}`;
  return b.startsWith('daily:') ? '오늘의 챌린지' : b.startsWith('week:') ? '이번 주' : b;
}
function rankLine(r, c){
  if (!r || !r.all) return '';
  const parts = r.day ? [`오늘 <b>${r.day}위</b>`, `이번 주 ${r.week}위`, `이번 달 ${r.mon}위`, `올해 ${r.yr}위`, `역대 ${r.all}위`, `올해 ${IND[c.ind].short} ${r.ind}위`]
    : [`역대 <b>${r.all}위</b>`, `${IND[c.ind].short} ${r.ind}위`, `이번 주 ${r.week}위`];
  if (r.fate) parts.unshift(`이번 달 운명 <b>${r.fate}위</b>`);
  if (r.daily) parts.push(`오늘의 챌린지 <b>${r.daily}위</b>`);
  return parts.join(' · ');
}
function renderOnlineBox(){
  const el = $('#online-box'); if (!el || !ui.chron) return;
  const R = ui.chron, c = R.c;
  if (R.shared) return renderChallengeBox(el, R.shared);
  const L = Online.last();
  const mine = L && L.params && L.params.seed === c.seed && L.params.name === c.name && L.score === c.over.score;
  const chal = mine && L.ch, zero = !(c.over.score > 0);
  let s = `<h3>${chal ? '도전장 결과' : '온라인 랭킹 · 공유'}</h3>`;
  if (!mine){ el.innerHTML = s + '<p class="hint">이 기기에서 마지막으로 끝낸 게임만 올리고 공유할 수 있습니다.</p>'; return; }
  const sub = Online.subOf(L), np = Online.nameProblem(L.params), p = ui.onlineProg;
  if (chal) s += compareHtml(L.ch, c);
  if (zero) s += `<p class="note-x">${ic('alert', 'sm')}<span><b>파산(0점) 기록은 순위표에 오르지 않습니다.</b> 서버 검증을 거쳐 공유 링크와 도전장에만 쓰입니다. 순위표에는 0점보다 큰 기록만 오릅니다.</span></p>`;
  if (p != null) s += `<p class="hint">${p > 0 ? `서버가 결정 ${num(L.acts.length)}개를 처음부터 다시 재생해 점수를 확인하는 중…` : '기록을 서버로 보내는 중…'}</p><div class="bar"><i style="width:${Math.round(p * 100)}%"></i></div><p class="num dim" style="margin:4px 0 0;font-size:12px">${Math.round(p * 100)}%</p>`;
  else if (sub && sub.status === 'verified'){
    s += `<p class="ok">${ic('check', 'sm')} ${zero ? '공유 링크 준비 완료' : `검증 완료 — <span class="num">${num(sub.score)}</span>점`}</p>`;
    const rl = rankLine(sub.rank, c); if (rl) s += `<p class="hint">${rl}</p>`;
    s += `<div class="rank-list" id="ch-board"></div>
      <button class="btn primary" data-ui="share">${ic('share', 'sm')}친구에게 공유하기</button>
      ${zero ? '' : `<button class="btn sm" data-ui="board" data-b="${c.fate ? 'fate@mon' : c.daily ? 'daily:' + c.daily : 'all@day'}">${ic('rank', 'sm')}순위표 보기</button>`}`;
  }
  else if (np) s += `<p class="hint">${esc(np)}. 다음 회사부터 이름을 바꿔 주세요.</p>`;
  else {
    if (sub && (sub.status === 'rejected' || sub.status === 'error')) s += `<p class="bad" style="font-size:13px">${esc(sub.error || '올리지 못했습니다')}</p>`;
    const names = `회사 「${esc(c.name)}」${josa(c.name, '과/와').slice(c.name.length)} 대표 「${esc(c.founderName)}」 이름이`;
    s += `<p class="hint">${zero ? `친구에게 보여 줄 공유 링크는 만들 수 있습니다. ${names} 링크를 받은 사람에게 보입니다.`
      : `${names} 공개 순위표에 올라갑니다. 올리면 친구에게 보낼 공유 링크도 생깁니다.`}${chal ? ' 올려야 도전장 순위표에 함께 오릅니다.' : ''} 서버가 모든 결정을 다시 재생해 점수를 확인합니다.</p>
      <button class="btn primary" data-ui="submit">${ic(zero ? 'share' : 'rank', 'sm')}${sub && sub.status === 'pending' ? '검증 이어서 하기' : chal ? '도전 결과 올리기' : zero ? '공유 링크 만들기' : '온라인 랭킹에 올리기'}</button>`;
  }
  el.innerHTML = s;
  if (sub && sub.status === 'verified' && p == null) loadChBoard(sub.group || sub.id, false);
}
/* 도전장 결과: 도전장을 보낸 친구와 나란히 */
function compareHtml(h, c){
  const me = c.over, d = me.score - h.score, dm = me.month - h.month;
  const v = d > 0 ? ['good', `도전 성공 — ${num(d)}점 앞섰습니다`] : d < 0 ? ['bad', `도전 실패 — ${num(-d)}점 모자랐습니다`]
    : dm > 0 ? ['good', `같은 점수, ${dm}개월 더 버텼습니다`] : dm < 0 ? ['bad', `같은 점수, ${-dm}개월 먼저 끝났습니다`] : ['', '완전히 같은 결과입니다'];
  const row = (cls, n, f, sc, k, m) => `<div class="cmp-r ${cls}"><span><b>${esc(n)}</b><small>${esc(f)} · ${OVER_TXT[k] ? OVER_TXT[k][0] : ''} ${m}개월</small></span><span class="num">${num(sc)}</span></div>`;
  return `<div class="cmp"><p class="cmp-v ${v[0]}">${v[1]}</p>${row('host', h.name, h.founder, h.score, h.kind, h.month)}${row('me', c.name, c.founderName, me.score, me.kind, me.month)}</div>`;
}
/* 친구가 보낸 연대기: 도전장 정보와 그 도전장의 순위표 */
function renderChallengeBox(el, d){
  const P = d.params;
  let s = `<h3>도전장</h3><p class="hint"><b>${esc(P.founder)}</b> 대표의 「${esc(P.name)}」 — <span class="num">${num(d.score)}</span>점${d.ranked && d.rank && d.rank.all ? ` · 전체 ${d.rank.all}위` : ''}.
    같은 세상에서 같은 조건으로 시작해, 끝나면 이 도전장의 순위표에 함께 오릅니다.</p>
    <p class="hint">${esc(IND[P.ind].short)} · ${esc(DIFFS[P.diff].name)} · ${esc(BACKGROUNDS[P.bg].name)} · ${esc(COFOUNDERS[P.cof].name)} · 시드 <b class="num">${esc(P.seed)}</b></p>`;
  if (d.host) s += `<p class="hint">이 판도 「${esc(d.host.name)}」의 도전장에 도전한 기록입니다.</p>`;
  if (d.gv !== GAME_VERSION) s += '<p class="bad" style="font-size:13px">게임 버전이 바뀌어 이 도전장은 닫혔습니다.</p>';
  el.innerHTML = s + '<div class="rank-list" id="ch-board"></div>';
  loadChBoard(d.group || d.id, true, d.id);
}
async function loadChBoard(group, shared, sel){
  if (!$('#ch-board')) return;
  try {
    const d = await Online.top('ch:' + group, 30), el = $('#ch-board'); if (!el) return;
    if (d.total <= 1 && !shared){ el.innerHTML = '<p class="hint">링크를 받은 친구가 같은 회사로 도전하면 여기 도전장 순위표에 함께 오릅니다.</p>'; return; }
    el.innerHTML = `<div class="ch-h">도전장 순위 <small class="dim">${num(d.total)}명</small></div>` + boardRows(d, Online.myIds(), group, sel);
  } catch (e) { const el = $('#ch-board'); if (el) el.innerHTML = `<p class="hint">${esc(e.message)}</p>`; }
}
async function doSubmit(){
  const L = Online.last(); if (!L || Online.busy) return;
  ui.onlineProg = 0; renderOnlineBox();
  const st = await Online.submit(L, p => { ui.onlineProg = p; renderOnlineBox(); });
  ui.onlineProg = null; renderOnlineBox();
  if (!st) return;
  if (st.status === 'verified'){
    Sound.play('mile');
    const r = st.rank || {};
    toast(L.ch ? `도전 결과를 올렸습니다 — 도전장 ${r.ch || '?'}위` : st.ranked ? `온라인 랭킹에 올랐습니다 — 전체 ${r.all || '?'}위` : '공유 링크를 만들었습니다 (파산 기록은 순위표에 오르지 않습니다)');
  }
  else toast(st.error || '올리지 못했습니다', 'bad');
}
/* 공유: 휴대폰은 공유 시트, 컴퓨터는 글과 링크를 복사하고 창으로도 보여 준다 */
async function doShare(){
  const R = ui.chron, L = Online.last(), sub = L && Online.subOf(L); if (!R || !sub || sub.status !== 'verified') return;
  const c = R.c, url = Online.shareUrl(sub.id), r = sub.rank || {};
  const text = L.ch ? `「${L.ch.name}」의 도전장에 도전했습니다 — ${c.name} ${num(sub.score)}점${r.ch ? ` (도전장 ${r.ch}위)` : ''}. 같은 회사로 도전해 보세요!`
    : `${c.name} — ${num(sub.score)}점${r.all ? ` (전체 ${r.all}위)` : ''}. 파운더에서 같은 회사로 도전해 보세요!`;
  if (navigator.share && matchMedia('(pointer:coarse)').matches){
    try { await navigator.share({title:`파운더 — ${c.name}`, text, url}); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const all = text + '\n' + url, copied = await copyText(all);
  openModal(`<div class="head plain"><div><div class="kicker ink">공유 링크</div><h2>친구에게 보내기</h2></div></div>
    <p class="hint">${copied ? '아래 글과 링크를 복사했습니다. 메신저에 붙여 넣으세요.' : '아래 글과 링크를 복사해 메신저에 붙여 넣으세요.'}
      링크를 연 친구는 이 연대기를 그대로 읽고, 같은 회사로 도전할 수 있습니다.</p>
    <textarea class="share-text" id="share-text" readonly rows="3">${esc(all)}</textarea>
    <div class="foot"><button class="btn primary" data-ui="copyshare">${ic('copy', 'sm')}복사</button><button class="btn" data-ui="close">닫기</button></div>`, {close:true});
}
async function copyText(t){
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
  try {
    const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.parentNode.removeChild(ta); return ok;
  } catch (e) { return false; }
}
/* 공유 링크로 들어왔을 때: 서버에서 결정 기록을 받아 같은 연대기를 다시 펼친다 */
async function openShared(id){
  app.innerHTML = '<div class="screen"><p class="hint" style="text-align:center;padding:90px 20px">친구가 보낸 연대기를 펼치는 중…</p></div>';
  let d;
  try { d = await Online.share(id); }
  catch (e) { showTitle(); toast(e.message, 'bad'); return; }
  if (d.gv !== GAME_VERSION){ showTitle(); toast('게임 버전이 바뀌어 이 연대기는 다시 펼칠 수 없습니다.', 'bad'); return; }
  const r = replay(d.params, d.acts);
  if (!r.ok || !r.c.over){ showTitle(); toast('연대기를 다시 펼치지 못했습니다.', 'bad'); return; }
  C = r.c; ui.ended = true; ui.tab = 'overview'; ui.feed = []; ui.miles = [];
  ui.chron = {c:r.c, ch:Chron.build(r.c), fresh:[], best:false, office:Scene.snapshot(r.c), shared:d};
  renderChronicle();
}
function acceptChallenge(){
  const d = ui.chron && ui.chron.shared; if (!d) return;
  if (d.gv !== GAME_VERSION) return toast('게임 버전이 바뀌어 이 도전장은 닫혔습니다.', 'bad');
  const P = d.params, nm = form.name && form.name !== P.name ? form.name : makeCompany(P.ind, P.name);
  const T = OVER_TXT[d.kind] || ['', ''];
  openModal(`<div class="head plain"><div><div class="kicker ink">도전장</div><h2>「${esc(P.name)}」의 ${num(d.score)}점에 도전</h2></div></div>
    <p class="hint">같은 세상(시드 <b class="num">${esc(P.seed)}</b>)에서 같은 조건으로 시작합니다. 경기 흐름과 사건은 같지만, 무엇을 고를지는 당신의 몫입니다.</p>
    <table class="t facts"><tr><td>업종</td><td class="r">${esc(IND[P.ind].name)}</td></tr><tr><td>난이도</td><td class="r">${esc(DIFFS[P.diff].name)}</td></tr>
      <tr><td>창업자 이력</td><td class="r">${esc(BACKGROUNDS[P.bg].name)}</td></tr><tr><td>공동창업자</td><td class="r">${esc(COFOUNDERS[P.cof].name)}</td></tr>
      <tr><td>상대의 결과</td><td class="r">${T[0]} · ${d.month}개월 · <b class="num">${num(d.score)}</b>점</td></tr></table>
    <div class="names" style="margin-top:12px"><label><span class="label">대표자 성명</span><input type="text" maxlength="10" id="ch-founder" value="${esc(form.founder)}" placeholder="김창업"></label>
      <label><span class="label">회사 이름</span><input type="text" maxlength="12" id="ch-name" value="${esc(nm)}" placeholder="오늘랩스"></label></div>
    ${Save.read() ? '<p class="hint bad" style="margin-top:10px">진행 중인 회사가 있습니다. 도전을 시작하면 그 저장 기록은 지워집니다.</p>' : ''}
    <div class="foot"><button class="btn primary" data-ui="chstart">${ic('swords', 'sm')}도전 시작</button><button class="btn" data-ui="close">취소</button></div>`, {close:true});
}
function startChallenge(){
  const d = ui.chron && ui.chron.shared; if (!d) return;
  const P = d.params, f = ($('#ch-founder') || {}).value, n = ($('#ch-name') || {}).value;
  const params = {seed:P.seed, ind:P.ind, diff:P.diff, bg:P.bg, cof:P.cof, name:((n || '').trim() || '오늘랩스').slice(0, 12), founder:((f || '').trim() || '김창업').slice(0, 10), daily:''};
  const np = Online.nameProblem(params); if (np) return toast(np, 'bad');
  form.founder = params.founder; form.name = params.name;
  clearShareUrl();
  beginGame(params, {id:d.id, name:P.name, founder:P.founder, score:d.score, kind:d.kind, month:d.month});
}
function clearShareUrl(){ try { if (location.search) history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} }
function boardRows(d, mine, host, sel){
  if (!d.rows.length) return '<p class="hint">아직 기록이 없습니다. 첫 번째 주인공이 되어 보세요.</p>';
  const fb = d.board.startsWith('fate');
  return d.rows.map((r, i) => `<div class="r ${mine.has(r.id) ? 'me' : ''} ${r.id === sel ? 'sel' : ''}"><span class="n">${i + 1}</span><span>${esc(r.name)}${r.id === host ? ' <em class="tag">도전장</em>' : ''} <small class="dim">${esc(r.founder)} · ${r.fate ? `운명 ${fateNo(r.fate)} · ` : ''}${IND[r.ind] ? IND[r.ind].short : ''} · ${OVER_TXT[r.kind] ? OVER_TXT[r.kind][0] : ''} ${r.month}개월${fb ? ` · ${num(r.score)}점` : ''}</small></span><span class="s">${fb ? `상위 ${Math.round((100 - r.fpct) * 10) / 10}%` : num(r.score)}</span></div>`).join('');
}
async function loadTitleBoard(board){
  ui.tboard = board;
  $$('[data-ui="tboard"]').forEach(b => b.classList.toggle('on', b.dataset.b === board));
  const el = $('#title-board'); if (!el) return;
  el.innerHTML = '<p class="hint">불러오는 중…</p>';
  try {
    const d = await Online.top(board, 10);
    if (ui.tboard !== board || !$('#title-board')) return;
    const un = Online.unranked();
    $('#title-board').innerHTML = boardRows(d, Online.myIds()) + (d.total > 10 ? `<p class="hint" style="margin-top:6px">모두 ${num(d.total)}개 기록</p>` : '')
      + (un ? `<p class="note-x" style="margin-top:8px">${ic('alert', 'sm')}<span>내가 올린 파산(0점) 기록 ${un}개는 순위표에 없습니다. 공유 링크와 도전장에서만 보입니다.</span></p>` : '');
  } catch (e) { if ($('#title-board')) $('#title-board').innerHTML = `<p class="hint">${esc(e.message)}</p>`; }
}
async function showBoard(board){
  const p = boardParts(board), daily = 'daily:' + Online.today();
  if (p) board = p.cat + '@' + p.per;
  const cur = p || {cat:'all', per:'week'};
  // 위 줄: 무엇으로 겨루나 (종합 · 운명 · 업종 · 오늘의 챌린지)   아래 줄: 언제 (오늘 … 역대)
  const cats = [['all', '종합'], ['fate', '운명'], ...IND_KEYS.map(k => ['ind:' + k, IND[k].short])];
  const catBtns = cats.map(([k, n]) => `<button class="btn sm ${p && p.cat === k ? 'on' : ''}" data-ui="board" data-b="${k}@${cur.per}">${n}</button>`).join('')
    + `<button class="btn sm ${board === daily ? 'on' : ''}" data-ui="board" data-b="${daily}">오늘의 챌린지</button>`;
  const perBtns = Object.keys(PERIOD_NAME).map(k => `<button class="btn sm ${p && p.per === k ? 'on' : ''}" data-ui="board" data-b="${cur.cat}@${k}">${PERIOD_NAME[k]}</button>`).join('');
  openModal(`<div class="head plain"><div><div class="kicker ink">온라인 랭킹 · 서버가 재생해 확인한 점수</div><h2>${esc(BOARD_NAME(board))} 순위</h2></div></div>
    <div class="board-tabs">${catBtns}</div>
    <div class="board-tabs period">${perBtns}</div>
    <div class="rank-list board-list" id="board-list"><p class="hint">불러오는 중…</p></div>
    <p class="hint board-keep">${RETAIN_NOTE}</p>`, {close:true, wide:true});
  try {
    const d = await Online.top(board, 50), el = $('#board-list'); if (!el) return;
    const span = p && p.per !== 'ever' ? ` <span class="dim">(${p.per === 'day' ? d.today : p.per === 'week' ? d.week : p.per === 'mon' ? d.mon : d.yr})</span>` : '';
    el.innerHTML = boardRows(d, Online.myIds()) + `<p class="hint" style="margin-top:8px">모두 ${num(d.total)}개 기록 · 위 50개${span}</p>`;
  } catch (e) { const el = $('#board-list'); if (el) el.innerHTML = `<p class="hint">${esc(e.message)}</p>`; }
}
async function saveCard(btn){
  const R = ui.chron; if (!R) return;
  btn.disabled = true; const old = btn.innerHTML; btn.innerHTML = '이미지 만드는 중…';
  try { const r = await Chron.saveCard(R.c, R.ch, R.office); if (r === 'saved') toast('1면 이미지를 저장했습니다.'); else if (r === 'shared') toast('공유했습니다.'); }
  catch (e) { toast('이미지를 만들지 못했습니다: ' + e.message, 'bad'); }
  btn.disabled = false; btn.innerHTML = old;
}
/* 표지의 '지난 연대기': 마지막 게임의 결정 기록을 다시 재생해서 펼친다 */
function lastChronicle(){
  const L = Save.ls.get('founder.last.v1'); if (!L) return;
  const r = replay(L.params, L.acts);
  if (!r.ok || !r.c.over){ toast('지난 기록을 다시 펼치지 못했습니다. 게임 버전이 바뀌었을 수 있습니다.', 'bad'); return; }
  C = r.c; ui.ended = true; ui.tab = 'overview'; ui.feed = []; ui.miles = [];
  ui.chron = {c:r.c, ch:Chron.build(r.c), fresh:[], best:false, office:Scene.snapshot(r.c)};
  renderChronicle();
}

/* ---------- 창업 신고서 (타이틀) ---------- */
const form = {founder:'', name:'', ind:'saas', bg:'dev', cof:'none', diff:'normal', seedMode:'random', seed:''};
const KST = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
function randSeed(){ const a = new Uint32Array(5); crypto.getRandomValues(a); return Array.from(a, x => SEED_CHARS[x % SEED_CHARS.length]).join(''); }
const BG_COLOR = {dev:COL.blue, sales:COL.orange, consult:COL.slate, student:COL.teal, serial:COL.gold};
const COF_COLOR = {none:COL.slate, tech:COL.blue, sales:COL.orange, design:COL.plum};
const DIFF_COLOR = {easy:COL.green, normal:COL.blue, hard:COL.red};
/* 이름 짓기 — 대표자 · 회사 이름을 그때그때 새로 (시뮬레이션과 무관한 화면용 난수) */
const NAME_WORDS = ['오늘랩스', '모퉁이', '느린바람', '첫단추', '작은불꽃', '새벽공방', '다음칸', '한걸음', '푸른점', '나무상자',
  '반딧불', '징검다리', '낮달', '단비', '바람개비', '해오름', '너울', '초록별', '돌고래방', '소금빵', '들꽃', '고래상자', '봄날공장', '종이달',
  '오두막', '골목대장', '별똥별', '모래시계', '찻잔', '연필깎이', '파도소리', '다락방', '첫눈', '도깨비불', '밤하늘', '두레박', '등대지기', '구름빵집'];
const NAME_PRE = ['하이', '모아', '온', '리틀', '블루', '그린', '노바', '오르', '버디', '루트', '위드', '오픈', '플랜', '딥', '큐브', '피크닉',
  '마루', '누리', '가온', '한결', '다온', '라온', '새솔', '빛', '별', '달', '숲', '바다', '산들', '포근', '반짝', '단단', '말랑', '똑똑', '부릉', '쑥쑥'];
const NAME_SUF = {saas:['웍스', '클라우드', '데스크', '플로우', '스택', '오피스', '소프트', '랩스'], app:['톡', '노트', '메이트', '데이', '루틴', '스페이스', '앱', '로그'],
  commerce:['마켓', '상회', '박스', '바구니', '상점', '몰', '장터', '마트'], fintech:['페이', '뱅크', '머니', '금고', '캐시', '핀', '지갑', '자산'],
  game:['게임즈', '스튜디오', '엔터', '플레이', '픽셀', '아케이드', '팩토리', '하우스'], health:['헬스', '케어', '메디', '닥', '바이오', '클리닉', '웰', '바디']};
const rndOf = arr => arr[Math.floor(Math.random() * arr.length)];
function makeFounder(not){ let n; do n = rndOf(KR_LAST) + rndOf(KR_FIRST); while (n === not); return n; }
function makeCompany(ind, not){
  let n;
  do n = Math.random() < 0.3 ? rndOf(NAME_WORDS) : rndOf(NAME_PRE) + rndOf(NAME_SUF[ind] || NAME_SUF.saas);
  while (n === not || n.length > 12);
  return n;
}
/* ---------- 운명 뽑기 — 출생 신고 같은 호외 한 장 ---------- */
const FATE_BG = {dev:'개발자 출신', sales:'영업 출신', consult:'컨설턴트 출신', student:'대학 4학년'};
const fateNo = n => '#' + String(n).padStart(3, '0');
function drawFate(){
  readForm();
  const a = new Uint32Array(1); let n;
  do { crypto.getRandomValues(a); n = 1 + a[0] % FATE_N; } while (n === ui.fateN && FATE_N > 1);
  showFate(n);
}
/* 세상 예보: 시드가 정한 10년의 경기 흐름을 흐릿하게 (몇 년 차 무렵) */
function forecast(seed){
  const W = buildWorld(seed), out = [];
  let e = 0, v = 0; for (let m = 1; m <= 24; m++){ e += W[m].econ; v += W[m].climate; } e /= 24; v /= 24;
  out.push({t:`첫 2년 경기 ${e >= 1.02 ? '맑음' : e <= 0.98 ? '흐림' : '구름 조금'}`, tone:e >= 1.02 ? 'good' : e <= 0.98 ? 'bad' : ''});
  out.push({t:`첫 2년 투자 시장 ${v >= 1.1 ? '뜨거움' : v <= 0.92 ? '차가움' : '보통'}`, tone:v >= 1.1 ? 'good' : v <= 0.92 ? 'bad' : ''});
  const first = k => { for (let m = 1; m <= MAX_MONTHS; m++) if (W[m][k]) return m; return 0; };
  [['winter', '투자 혹한기', 'bad'], ['crash', '증시 폭락', 'bad'], ['boom', '투자 붐', 'good'], ['ai', 'AI 열풍', 'good'], ['rates', '금리 인상', 'bad']]
    .map(([k, t, tone]) => ({m:first(k), t, tone})).filter(x => x.m).sort((a, b) => a.m - b.m).slice(0, 3)
    .forEach(x => out.push({t:`${Math.ceil(x.m / 12)}년 차 무렵 ${x.t}`, tone:x.tone}));
  return out;
}
function fateOddsHtml(S){
  if (!S) return `<div class="odds wait"><span>평행우주를 계산하는 중… <b class="num" id="fate-prog">${Math.round(Universe.progress() * 100)}%</b></span></div>`;
  const P = v => Math.round(v / S.B * 100);
  return `<div class="odds">
    <div class="bad"><b class="num" data-count="${P(S.b36)}">0</b><i>%</i><small>3년 안에 파산</small></div>
    <div class="good"><b class="num" data-count="${P(S.ex)}">0</b><i>%</i><small>상장 · 매각</small></div>
    <div><b class="num" data-count="${S.med}">0</b><i>점</i><small>${S.med > 0 ? '점수 중앙값' : '중앙값 — 절반 넘게 파산'}</small></div></div>`;
}
function showFate(n){
  stopAuto(); C = null; closeModal(true); ui.fateN = n; { const tb = $('.toasts'); if (tb) tb.innerHTML = ''; }
  const f = fateSpec(n), diff = form.diff;
  if (!form.own){ form.founder = makeFounder(ui.fateParams && ui.fateParams.founder); form.name = makeCompany(f.ind, ui.fateParams && ui.fateParams.name); }
  const name = (form.name || '오늘랩스').slice(0, 12), founder = (form.founder || '김창업').slice(0, 10);
  const p = ui.fateParams = {seed:f.seed, ind:f.ind, diff, bg:f.bg, cof:f.cof, name, founder, daily:'', fate:n};
  Universe.start(p);
  const S = fateStats(p), P = prophecy(p), I = IND[f.ind], CF = COFOUNDERS[f.cof], R = fateRow(n, diff);
  const fc = forecast(f.seed), cofLine = f.cof === 'none' ? '곁에는 아무도 없습니다. 지분 100%, 모든 짐도 혼자 집니다.' : `곁에는 ${josa(CF.name, '이/가')} 있습니다. 지분 ${pct(CF.equity, 0)}를 나눕니다.`;
  const L = (d, html, cls) => `<div class="fl ${cls || ''}" style="--d:${d}">${html}</div>`;
  app.innerHTML = `<div class="screen fate-screen">
    <div class="mast-top"><span class="num">${KST().replace(/-/g, '.')}</span><span class="sp"></span><span class="fate-ex">호외</span><span class="sp"></span><span class="num">운명 ${fateNo(n)}</span></div>
    <div class="mast-band"></div>
    <div class="fate-paper">
      ${L(0, `<div class="kicker">운명 ${fateNo(n)} · ${esc(DIFFS[diff].name)}</div>`)}
      <h1 class="fate-h">${L(1, `${START_YEAR}년 1월,`)}${L(2, `${esc(FATE_BG[f.bg])} <u id="fate-founder">${esc(founder)}</u> 대표가`)}${L(3, `<em style="--tc:${IND_COLOR[f.ind]}">${ic(I.icon)}${esc(I.name)}</em> 회사 <span id="fate-name">「${esc(name)}」${esc(josa(name, '을/를').slice(name.length))}</span> 차립니다.`)}</h1>
      ${L(4, `<p class="fate-cof">${esc(cofLine)} <span class="dim">${esc(BACKGROUNDS[f.bg].desc)}</span></p>`)}
      <div class="fate-grid">
        ${L(5, `<div class="label">세상 예보</div><ul class="fc">${fc.map(x => `<li class="${x.tone}">${esc(x.t)}</li>`).join('')}</ul>`, 'fate-fc')}
        ${L(6, `<div class="label">같은 운명에서 출발한 평행우주 ${num(Universe.N)}개는</div><div id="fate-odds">${fateOddsHtml(S)}</div>`, 'fate-odds')}
      </div>
      ${R ? L(7, `<div class="label">출발선</div><div class="big">운명 ${FATE_N}개 가운데 <b>상위 ${R.sp}%</b></div><div class="track"><i style="left:${R.sp}%"></i><span>좋은 운명</span><span>나쁜 운명</span></div>`, 'fate-start') : ''}
      ${L(8, `<div id="fate-proph">${P ? prophHtml(P) : ''}</div>`, 'fate-proph')}
      ${L(9, `<p class="hint">이 운명의 판은 「운명」 순위표에 오릅니다. 그곳에선 점수가 아니라 <b>평행우주를 몇 % 이겼는지</b>로 순위를 매깁니다 — 나쁜 운명을 뒤집을수록 높이 오릅니다.</p>
        <div class="fate-acts"><button class="btn primary" data-ui="fatego">${ic('pen', 'sm')}이 운명으로 창업하기</button><button class="btn" data-ui="fate">${ic('dice', 'sm')}다시 뽑기</button><button class="btn ghost" data-ui="fatenames">${ic('pen', 'sm')}이름만 새로 짓기</button><button class="btn ghost" data-ui="title">직접 고르기</button></div>`)}
    </div>
    <div class="foot-note">파운더 · 이지민 제작 · 모든 회사와 인물은 가상입니다</div>
  </div>`;
  window.scrollTo(0, 0); Sound.play('page');
  fateCountUp();
  ui.fateTimers = [700, 1600, 2400].map((t, i) => setTimeout(() => { if ($('.fate-screen')) Sound.play(['tick', 'tick', 'notice'][i]); }, t));
}
/* 운명은 그대로 두고 대표자 · 회사 이름만 다시 */
function renameFate(){
  const p = ui.fateParams; if (!p) return;
  form.own = false; p.founder = form.founder = makeFounder(p.founder); p.name = form.name = makeCompany(p.ind, p.name);
  const fe = $('#fate-founder'), ne = $('#fate-name'), pe = $('#fate-proph');
  if (fe) fe.textContent = p.founder;
  if (ne) ne.textContent = `「${p.name}」${josa(p.name, '을/를').slice(p.name.length)}`;
  if (pe && pe.innerHTML){ const P = prophecy(p); if (P) pe.innerHTML = prophHtml(P); }
  Sound.play('tick');
}
function prophHtml(P){ return `<div class="kicker">창간호 예언</div><p>「${esc(P.t)}」</p><small>${esc(P.s)} <b>평행우주 ${P.p}%</b></small>`; }
/* 숫자가 0에서 올라간다 (줄이 나타나는 때에 맞춰) */
function fateCountUp(){
  for (const el of $$('[data-count]')){
    const to = +el.dataset.count, fl = el.closest('.fl'), delay = fl ? (+fl.style.getPropertyValue('--d') || 0) * 380 + 250 : 0;
    setTimeout(() => {
      const t0 = performance.now(), dur = 800;
      const step = t => { const k = Math.min(1, (t - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = num(v); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, delay);
  }
}
function startFate(){
  const p = ui.fateParams; if (!p) return;
  (ui.fateTimers || []).forEach(clearTimeout);
  beginGame(Object.assign({}, p), null);
}
function showTitle(){
  stopAuto(); C = null; { const tb = $('.toasts'); if (tb) tb.innerHTML = ''; } ui.ended = false; ui.chron = null; closeModal(true); clearShareUrl();
  document.title = '파운더 — 창업 시뮬레이션';
  const meta = Save.meta(), recs = Save.records(), unl = Save.unlocks(), daily = dailySpec(KST()), ach = Chron.achGot(), lastRec = !!Save.ls.get('founder.last.v1');
  if (!form.name) form.name = makeCompany(form.ind);
  if (!form.founder) form.founder = makeFounder();
  const opt = (k, v, t, d, extra, locked, col) => `<button class="opt ${form[k] === v ? 'on' : ''} ${locked ? 'locked' : ''}" data-ui="form:${k}:${v}"${locked ? ' disabled' : ''}${col ? ` style="--oc:${col}"` : ''}><span class="t">${t}</span><span class="d">${d}</span>${extra || ''}</button>`;
  const indLocked = form.seedMode === 'daily';
  app.innerHTML = `<div class="screen title">
    <div class="mast-top"><span class="num">${KST().replace(/-/g, '.')}</span><span class="sp"></span><span class="t-genre">창업 시뮬레이션</span><span class="sp"></span>
      ${Notes.button()}
      <button class="btn ghost icon" data-ui="sound" title="소리">${ic(Sound.on ? 'sound' : 'mute')}</button></div>
    <div class="mast-band"></div>
    <h1 class="logo">파운더<span>.</span></h1>
    <p class="tagline">회사 하나를 세우고, 지키고, 떠나보내기까지 — 10년의 기록</p>
    <p class="t-live" id="t-live" hidden></p>
    <section class="fate-band">
      <div class="fb-l"><div class="kicker">운명 모드</div><h2>운명에 맡기기</h2>
        <p>업종 · 창업자 이력 · 공동창업자 · 세상을 운명이 정합니다. 같은 운명에서 출발한 <b>평행우주의 당신 ${num(Universe.N)}명</b>과 10년을 겨루고,
        「운명」 순위표에서는 점수가 아니라 <b>평행우주를 몇 % 이겼는지</b>로 순위가 매겨집니다.</p></div>
      <div class="fb-r">
        <div class="seg">${Object.values(DIFFS).map(d => `<button class="${form.diff === d.key ? 'on' : ''}" data-ui="form:diff:${d.key}">${esc(d.name)}</button>`).join('')}</div>
        <button class="btn primary" data-ui="fate">${ic('dice', 'sm')}운명 뽑기</button>
        <span class="hint">${form.own ? '대표자 · 회사 이름은 신고서 01번에 직접 쓴 이름을 씁니다.' : '뽑을 때마다 대표자 · 회사 이름도 새로 짓습니다.'}</span>
      </div>
    </section>
    <div class="title-grid">
      <div class="form">
        <h2>창업 신고서</h2>
        <p class="lede">빈칸을 채우면 첫 달이 시작됩니다. 모든 선택은 기록되고, 같은 시드라면 언제나 같은 세상이 펼쳐집니다.</p>
        <div class="field"><span class="no">01</span><div><div class="q">대표자와 상호 <button class="btn ghost sm" data-ui="rename">${ic('dice', 'sm')}새로 짓기</button></div>
          <div class="names"><label><span class="label">대표자 성명</span><input type="text" maxlength="10" id="f-founder" value="${esc(form.founder)}" placeholder="김창업"></label>
          <label><span class="label">회사 이름</span><input type="text" maxlength="12" id="f-name" value="${esc(form.name)}" placeholder="오늘랩스"></label></div></div></div>
        <div class="field"><span class="no">02</span><div><div class="q">업종${indLocked ? '<small>오늘의 챌린지는 업종이 정해져 있습니다</small>' : ''}</div>
          <div class="opts ind">${IND_KEYS.map(k => { const I = IND[k]; return opt('ind', k, `${ic(I.icon, 'sm')}${I.name}`, I.desc, `<span class="stars">${'■'.repeat(I.stars)}${'□'.repeat(3 - I.stars)}</span>`, indLocked && k !== daily.ind, IND_COLOR[k]); }).join('')}</div></div></div>
        <div class="field"><span class="no">03</span><div><div class="q">창업자 이력</div>
          <div class="opts wide">${Object.values(BACKGROUNDS).map(b => opt('bg', b.key, b.name, b.lock && !unl[b.lock] ? '첫 엑싯(상장·매각)을 하면 열립니다.' : b.desc, '', b.lock && !unl[b.lock], BG_COLOR[b.key])).join('')}</div></div></div>
        <div class="field"><span class="no">04</span><div><div class="q">공동창업자</div>
          <div class="opts wide">${Object.values(COFOUNDERS).map(f => opt('cof', f.key, f.name, f.desc, '', false, COF_COLOR[f.key])).join('')}</div></div></div>
        <div class="field"><span class="no">05</span><div><div class="q">난이도</div>
          <div class="opts">${Object.values(DIFFS).map(f => opt('diff', f.key, f.name, f.desc, '', false, DIFF_COLOR[f.key])).join('')}</div></div></div>
        <div class="field"><span class="no">06</span><div><div class="q">세상(시드)</div>
          <div class="opts">${opt('seedMode', 'random', '새로운 세상', '처음 보는 경기 흐름과 사건', '', false, COL.teal)}${opt('seedMode', 'daily', '오늘의 챌린지', `${daily.date} · 모두 같은 세상 · ${IND[daily.ind].short}`, '', false, COL.red)}${opt('seedMode', 'code', '시드 입력', '친구와 같은 세상에서 겨루기', '', false, COL.plum)}</div>
          ${form.seedMode === 'code' ? `<div style="margin-top:8px;max-width:220px"><input type="text" id="f-seed" maxlength="5" value="${esc(form.seed)}" placeholder="예: K7Q2M" style="font-family:var(--mono);text-transform:uppercase;letter-spacing:.2em"></div>` : ''}</div></div>
        <div class="submit"><button class="btn primary" data-ui="start">${ic('pen', 'sm')}신고서 제출 — 창업하기</button><span class="hint">자동 저장됩니다. 언제든 이어서 할 수 있습니다.</span></div>
        <div class="guide-set"><span class="k">첫 1년 길잡이</span>${guideSeg()}<span class="hint">산업부 배 기자가 지금 할 일을 한 가지씩 짚어 줍니다. 처음이라면 켜 두세요.</span></div>
        <div class="guide-set music-set"><span class="k">배경음악</span>${Music.seg()}<span class="hint">회사 형편에 따라 곡이 바뀝니다. 오른쪽 위 스피커 버튼은 효과음까지 모두 끕니다.</span></div>
      </div>
      <aside class="aside-t">
        ${Notes.card()}
        ${meta ? `<h3>이어하기</h3><div class="cont"><div class="nm">${esc(meta.name)}</div><div class="hint">${esc(IND[meta.ind].name)} · ${ym(meta.month)} · 현금 ${won(meta.cash)} · 월 매출 ${won(meta.mrr)}</div>${meta.ch ? `<div class="hint ch-goal">${ic('swords', 'sm')}「${esc(meta.ch.name)}」 ${num(meta.ch.score)}점에 도전 중</div>` : ''}
          <div class="row" style="margin-top:10px"><button class="btn primary" data-ui="continue">${ic('play', 'sm')}이어하기</button><button class="btn ghost sm" data-ui="discard">기록 지우기</button></div></div>` : ''}
        ${lastRec ? `<button class="btn" style="width:100%;margin-bottom:18px" data-ui="lastchron">${ic('book', 'sm')}지난 회사의 연대기 다시 보기</button>` : ''}
        <h3>내 기록</h3>
        <div class="rank-list">${recs.length ? recs.slice(0, 10).map((r, i) => `<div class="r"><span class="n">${i + 1}</span><span>${esc(r.name)} <small class="dim">${IND[r.ind] ? IND[r.ind].short : ''} · ${OVER_TXT[r.kind] ? OVER_TXT[r.kind][0] : ''} ${r.month}개월</small></span><span class="s">${num(r.score)}</span></div>`).join('') : '<p class="hint">아직 끝까지 간 회사가 없습니다.</p>'}</div>
        <h3 style="margin-top:22px">온라인 랭킹</h3>
        <div class="board-tabs">${[['all@day', '오늘'], ['all@week', '이번 주'], ['all@mon', '이번 달'], ['all@yr', '올해'], ['all@ever', '역대'], ['fate@mon', '운명'], ['daily:' + Online.today(), '챌린지']].map(([b, n]) => `<button class="btn sm" data-ui="tboard" data-b="${b}">${n}</button>`).join('')}</div>
        <div class="rank-list" id="title-board"></div>
        <button class="btn sm ghost" style="margin-top:6px" data-ui="board">${ic('rank', 'sm')}순위표 전체 보기</button>
        <p class="hint">게임이 끝나면 연대기 화면에서 올릴 수 있습니다. 서버가 모든 결정을 다시 재생해 확인한 점수만 오르고, 파산(0점) 기록은 오르지 않습니다.</p>
        <p class="hint">${RETAIN_NOTE}</p>
        <h3 style="margin-top:22px">업적 <small class="num" style="float:right;font-weight:500">${Object.keys(ach).length} / ${Chron.ACH.length}</small></h3>
        <div class="ach-grid">${Chron.ACH.map(a => `<div class="ach ${ach[a.id] ? 'on' : ''}" title="${esc(a.d)}">${ic(a.icon)}<div><b>${esc(a.n)}</b><small>${esc(a.d)}</small></div></div>`).join('')}</div>
        <h3 style="margin-top:22px">점수는 이렇게</h3>
        <p class="hint">끝났을 때 창업자가 가진 것(지분 가치 + 개인 자산)을 억 단위로 셉니다. 상장·매각은 받은 값 그대로, 10년 완주는 지분 가치의 70%, 해임은 60%로 칩니다. 빨리 끝낼수록 최대 2배, 어려울수록 더 받습니다. 파산하면 0점. 게임 화면의 '평가 점수'는 지금 10년 완주로 끝난다고 칠 때의 점수입니다.</p>
      </aside>
    </div>
    <div class="foot-note">파운더 <button class="linkish num" data-ui="notes">v${APP_VERSION}</button> · 이지민 제작 · 모든 회사와 인물은 가상입니다</div>
  </div>`;
  loadTitleBoard(ui.tboard || 'all@week');
  loadTitleStats();
}
/* 누적 플레이어 · 지금 플레이 중 (서버가 셈 — 못 받아 오면 줄을 숨긴 채로 둔다) */
async function loadTitleStats(){
  let s; try { s = await Online.stats(); } catch (e) { return; }
  const el = $('#t-live');
  if (!el || !s || !Number.isFinite(s.players)) return;
  // online 이 없으면(서버가 오늘 몫을 다 써서 쉬는 중) 누적만 싣는다
  const live = Number.isFinite(s.online) ? `<span class="tl-now${s.online ? ' on' : ''}"><i></i><span>지금 <b class="num">${num(s.online)}</b>명 플레이 중</span></span>` : '';
  el.innerHTML = `<span>누적 플레이어 <b class="num">${num(s.players)}</b>명</span>${live}`;
  el.hidden = false;
}
function readForm(){
  const f = $('#f-founder'), n = $('#f-name'), s = $('#f-seed');
  if (f) form.founder = f.value.trim(); if (n) form.name = n.value.trim(); if (s) form.seed = s.value.trim().toUpperCase();
}
function startGame(){
  readForm();
  let seed = randSeed(), ind = form.ind, daily = '';
  if (form.seedMode === 'daily'){ const d = dailySpec(KST()); seed = d.seed; ind = d.ind; daily = d.date; }
  else if (form.seedMode === 'code'){
    if (!/^[A-Z2-9]{5}$/.test(form.seed) || [...form.seed].some(ch => !SEED_CHARS.includes(ch))) return toast('시드는 다섯 글자(영문 대문자·숫자, I·O·0·1 제외)입니다.', 'bad');
    seed = form.seed;
  }
  const B0 = BACKGROUNDS[form.bg]; if (B0.lock && !Save.unlocks()[B0.lock]) form.bg = 'dev';
  const params = {seed, ind, diff:form.diff, bg:form.bg, cof:form.cof, name:(form.name || '오늘랩스').slice(0, 12), founder:(form.founder || '김창업').slice(0, 10), daily};
  beginGame(params, null);
}
/* ch: 친구의 도전장으로 시작할 때 그 판의 요약 (끝나면 나란히 비교하고 도전장 순위표에 올린다) */
function beginGame(params, ch){
  closeModal(true);
  Music.fresh(); C = newGame(params); Save.start(params, ch); Save.flush(C); Online.beat();
  ui.feed = []; ui.miles = []; ui.mile = null; ui.tab = 'overview'; ui.ended = false; ui.feedAll = false; ui.chron = null;
  Universe.start(params); ui.urank = {}; ui.utier = 0; ui.pstate = null;
  gameShell(); feedMonth(1);
  feedAdd('pen', `<b>${esc(C.name)}</b> 법인 설립. 자본금 ${won(C.cash)}.`, '', true);
  if (C.cofounder) feedAdd('users', `${esc(C.cofounder.name)}이(가) 공동창업자로 합류했다.`, 'good');
  if (ch) feedAdd('swords', `「${esc(ch.name)}」의 도전장 — ${esc(ch.founder)} 대표는 이 세상에서 ${num(ch.score)}점을 냈다.`, '', true);
  render(); Sound.play('page');
  ui.endCine = false; ui.nemQ = []; ui.comboQ = [];
  if (Cine.allows('key')) Cine.play(Cuts.start(C), {id:'start'}).then(() => flow()); else flow();
}
function continueGame(){
  const s = Save.read(); if (!s) return showTitle();
  const r = replay(s.params, s.acts);
  if (!r.ok){ toast(`저장 기록을 재생하지 못했습니다 (${r.err}). 버전이 바뀌었을 수 있습니다.`, 'bad'); return; }
  Music.fresh(); C = r.c; Save.adopt(s.params, s.acts, s.ch, s.aux); Online.beat(); ui.endCine = false; ui.nemQ = []; ui.comboQ = [];
  ui.feed = []; ui.miles = []; ui.mile = null; ui.tab = 'overview'; ui.ended = false; ui.feedAll = false;
  Universe.start(s.params); ui.urank = {}; ui.utier = 0; ui.pstate = null;
  gameShell();
  feedMonth(C.month);
  for (const st of C.story.slice(-6)) feedAdd('dot', esc(storyLine(C, st)), st.tone);
  render(); flow();
}
const guideSeg = () => `<div class="seg">${[[1, '켜기'], [0, '끄기']].map(([v, n]) => `<button class="${Guide.on() === !!v ? 'on' : ''}" data-ui="guide:${v}" aria-pressed="${Guide.on() === !!v}">${n}</button>`).join('')}</div>`;
function showMenu(){
  openModal(`<div class="head plain"><div><div class="kicker ink">메뉴</div><h2>${esc(C.name)}</h2></div></div>
    <div class="items">
      <div class="item"><div class="glyph">${ic('save')}</div><div><div class="t">저장하고 표지로</div><div class="d">결정 기록이 자동 저장되어 있습니다.</div></div><div class="acts"><button class="btn sm" data-ui="title">나가기</button></div></div>
      <div class="item"><div class="glyph">${ic('sound')}</div><div><div class="t">배경음악</div><div class="d">${Music.title ? `지금 나오는 곡은 「${esc(Music.title)}」. ` : ''}회사 형편에 따라 곡이 바뀝니다.</div></div><div class="acts">${Music.seg()}</div></div>
      <div class="item"><div class="glyph">${ic('play')}</div><div><div class="t">연출</div><div class="d">컷신과 이벤트 짤을 얼마나 볼지 정합니다. 이사회 배틀은 늘 열립니다.</div></div><div class="acts seg-acts">${[['all', '전부'], ['key', '중요한 것만'], ['off', '끄기']].map(([k, n]) => `<button class="btn sm ${Cine.mode === k ? 'on' : ''}" data-ui="cine:${k}">${n}</button>`).join('')}</div></div>
      ${C.month <= Guide.MONTHS ? `<div class="item"><div class="glyph">${ic('chat')}</div><div><div class="t">첫 1년 길잡이</div><div class="d">산업부 배 기자가 지금 할 일을 한 가지씩 짚어 줍니다.</div></div><div class="acts">${guideSeg()}</div></div>` : ''}
      <div class="item"><div class="glyph">${ic('doc')}</div><div><div class="t">업데이트 노트 <small class="num dim">v${APP_VERSION}</small></div><div class="d">무엇이 새로 생기고 바뀌었는지 알려 드립니다.</div></div><div class="acts"><button class="btn sm nt-btn" data-ui="notes">보기${Notes.unread() ? '<span class="nt-new">NEW</span>' : ''}</button></div></div>
      <div class="item kbd-only"><div class="glyph">${ic('info')}</div><div><div class="t">단축키</div><div class="d">스페이스 다음 달 · P 자동 진행 · 1–9 지면 · 결정 창에서 숫자로 선택</div></div><div class="acts"></div></div>
      <div class="item"><div class="glyph">${ic('ban')}</div><div><div class="t">이 회사 포기</div><div class="d">저장 기록을 지우고 새로 시작합니다.</div></div><div class="acts"><button class="btn sm" data-ui="abandon">포기</button></div></div>
    </div>`, {close:true});
}

/* 스피커 버튼과 배경음악 단추를 지금 설정에 맞춘다 */
function soundUi(on){
  $$('[data-ui="sound"]').forEach(x => { x.innerHTML = ic(on ? 'sound' : 'mute'); });
  $$('[data-ui^="music:"]').forEach(x => { const y = x.dataset.ui === 'music:' + (on ? Music.level : 0); x.classList.toggle('on', y); x.setAttribute('aria-pressed', y); });
  Music.tick();
}

/* ---------- 입력 ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-ui]'); if (!b || b.disabled) return;
  if (b.dataset.a){ Sound.play('click'); doAct(JSON.parse(b.dataset.a)); flow(); return; }
  const [k, v, w] = b.dataset.ui.split(':');
  e.preventDefault();
  switch (k){
    case 'next': nextMonth(); break;
    case 'speed': setSpeed(+v); break;
    case 'tab': setTab(v); break;
    case 'close': closeModal(); break;
    case 'riskok': { const a = ui.riskAct; ui.riskAct = null; closeModal(true); if (a){ Sound.play('click'); doAct(a, false, true); flow(); } break; }
    case 'pick': pickEvent_(+v); break;
    case 'pcard': pickCard(+v); break;
    case 'terms': answer(['choose', +v]); break;
    case 'angel': answer(['choose', +v]); break;
    case 'neg': { const r = doAct(['neg', +v]); if (r && r.ok){ Sound.play(r.res.okNeg ? 'good' : 'fire'); showTerms(C.pending[0], r.msg); } break; }
    case 'sound': { const on = Sound.toggle(); soundUi(on); break; }
    case 'music': if (+v && !Sound.on) Sound.toggle(); Music.setLevel(v); Sound.play('click'); soundUi(Sound.on); break;
    case 'menu': showMenu(); break;
    case 'notes': Notes.open(); break;
    case 'cine': Cine.setMode(v); showMenu(); break;
    case 'guide': Guide.toggle(v === '1'); Sound.play('click'); if (C && $('#game')){ Save.flush(C); Guide.render(C); showMenu(); } else { readForm(); $$('.guide-set [data-ui^="guide:"]').forEach(x => { const on = x.dataset.ui === b.dataset.ui; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); } break;
    case 'gd': if (!C) break; Sound.play('click');
      if (v === 'go') Guide.go(C);
      else { if (v === 'ok') Guide.done(C); else if (v === 'later') Guide.later(C); else { Guide.toggle(false); toast('길잡이를 껐습니다. 메뉴에서 다시 켤 수 있습니다.'); } Save.flush(C); Guide.render(C); }
      break;
    case 'ah': if (!C || C.over) break; AutoHire.set(v, w); Sound.play('click'); Save.flush(C); render(); break;
    case 'title': Save.flush(C); showTitle(); break;
    case 'abandon': if (confirm('이 회사를 포기할까요? 저장 기록이 지워집니다.')){ Save.clear(); showTitle(); } break;
    case 'review': if (ui.chron){ C = ui.chron.c; ui.tab = 'overview'; ui.feed = []; gameShell(); feedMonth(C.over.month); for (const st of C.story.slice(-8)) feedAdd('dot', esc(storyLine(C, st)), st.tone); render(); window.scrollTo(0, 0); } else closeModal(true); break;
    case 'chron': renderChronicle(); break;
    case 'card': saveCard(b); break;
    case 'lastchron': lastChronicle(); break;
    case 'submit': doSubmit(); break;
    case 'board': showBoard(b.dataset.b || ui.tboard || 'all@week'); break;
    case 'tboard': loadTitleBoard(b.dataset.b || 'all@week'); break;
    case 'share': doShare(); break;
    case 'copyshare': { const t = $('#share-text'); if (t){ t.select(); copyText(t.value).then(ok => toast(ok ? '복사했습니다.' : '복사하지 못했습니다. 직접 선택해 복사해 주세요.', ok ? '' : 'bad')); } break; }
    case 'accept': acceptChallenge(); break;
    case 'chstart': startChallenge(); break;
    case 'form': readForm(); form[v] = w; if (v === 'seedMode' && w === 'daily') form.ind = dailySpec(KST()).ind; if (!form.own && (v === 'ind' || v === 'seedMode')) form.name = makeCompany(form.ind, form.name); Sound.play('click'); showTitle(); break;
    case 'feedall': ui.feedAll = true; renderFeed(); break;
    case 'start': startGame(); break;
    case 'fate': drawFate(); break;
    case 'fatego': startFate(); break;
    case 'fatenames': renameFate(); break;
    case 'rename': form.own = false; form.founder = makeFounder(form.founder); form.name = makeCompany(form.ind, form.name); { const a = $('#f-founder'), b = $('#f-name'); if (a) a.value = form.founder; if (b) b.value = form.name; } Sound.play('tick'); break;
    case 'continue': continueGame(); break;
    case 'discard': if (confirm('저장된 회사를 지울까요?')){ Save.clear(); showTitle(); } break;
  }
});
/* 슬라이더가 가리키는 값. 광고비는 눈금 번호라 금액으로 바꾼다 */
const setVal = el => el.dataset.mx ? stopsTo(+el.dataset.mx)[+el.value] : +el.value;
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'f-founder' || el.id === 'f-name') form.own = true; if (!el.dataset || !el.dataset.set) return;
  fillRange(el);
  const sh = $(`[data-show="${el.dataset.set}"]`), v = setVal(el);
  if (sh) sh.textContent = el.dataset.set === 'maint' ? v + '%' : won(v);
  if (el.dataset.mx) el.setAttribute('aria-valuetext', won(v));
});
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || !el.dataset.set) return;
  const v = setVal(el), [k, ch] = el.dataset.set.split(':');
  el.blur();
  doAct(k === 'budget' ? ['budget', ch, v] : [k, v]);
});
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.target.type === 'text'){ if (e.key === 'Enter'){ if ($('#ch-name')) startChallenge(); else if (!C) startGame(); } return; }
  if (ui.modal){
    if (e.key === 'Escape' && ui.modal.kind === 'info') closeModal();
    else if (ui.modal.onKey){ ui.modal.onKey(e.key); }
    if (e.key === ' ') e.preventDefault();
    return;
  }
  if (!C || !$('#game')) return;
  if (e.key === ' ' || e.key === 'Enter'){ if (e.target.tagName === 'BUTTON' && e.key === 'Enter') return; e.preventDefault(); nextMonth(); }
  else if (e.key === 'p' || e.key === 'P'){ setSpeed(ui.speed ? 0 : 1); }
  else if (/^[1-9]$/.test(e.key) && TABS[+e.key - 1]) setTab(TABS[+e.key - 1].id);
});
window.addEventListener('beforeunload', () => { if (C && !C.over) Save.flush(C); });
/* 손가락으로 슬라이더를 미는 동안에는 지면을 다시 그리지 않는다 (자동 진행 중에도) */
document.addEventListener('pointerdown', e => { if (e.target.type === 'range') ui.drag = true; }, true);
const endDrag = () => { if (ui.drag){ ui.drag = false; } };
document.addEventListener('pointerup', endDrag, true); document.addEventListener('pointercancel', endDrag, true);
/* 모바일 브라우저는 탭을 닫지 않고 백그라운드로 보내는 일이 많다 */
document.addEventListener('visibilitychange', () => { if (document.hidden && C && !C.over) Save.flush(C); liveBeat(); });
/* 「지금 플레이 중」 신호: 게임 화면이 보이는 동안만 (Online.beat 가 4분에 한 번으로 줄인다) */
const liveBeat = () => { if (C && !C.over && !document.hidden) Online.beat(); };
setInterval(liveBeat, 30e3);

/* 공유 링크(?s=기록id)로 들어오면 친구의 연대기부터 */
const SHARED_ID = new URLSearchParams(location.search).get('s');
if (SHARED_ID && /^[a-z2-9]{9}$/.test(SHARED_ID)) openShared(SHARED_ID); else showTitle();
