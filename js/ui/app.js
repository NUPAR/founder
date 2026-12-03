'use strict';
/* =====================================================================
   UI / APP — 화면 흐름: 창업 신고서 → 지면(게임) → 엔딩
   ===================================================================== */
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const app = $('#app');
let C = null;                       // 진행 중인 회사
const ui = {seen:new Set(), tab:'overview', feed:[], miles:[], mile:null, modal:null, speed:0, timer:0, lastMonth:0};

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
  bg.innerHTML = `<div class="modal ${o.wide ? 'wide' : ''}" role="dialog" aria-modal="true">${o.close ? `<button class="btn ghost icon x" data-ui="close">${ic('close')}</button>` : ''}${html}</div>`;
  document.body.appendChild(bg);
  ui.modal = {el:bg, kind:o.kind || 'info', onKey:o.onKey || null, onClose:o.onClose || null};
  const f = bg.querySelector('.choice:not(:disabled), .btn.primary'); if (f) f.focus({preventScroll:true});
  return bg;
}
function closeModal(silent){
  if (!ui.modal) return;
  const m = ui.modal; ui.modal = null; m.el.remove();
  if (!silent && m.onClose) m.onClose();
}

/* ---------- 행동 실행 ---------- */
function doAct(a, quiet){
  if (!C || C.over) return null;
  const r = act(C, a);
  if (!r.ok){ if (!quiet) toast(r.msg, 'bad'); return r; }
  Save.push(a, C);
  const out = r.out, isEnd = a[0] === 'end';
  if (isEnd){ Sound.play('page'); feedMonth(C.over ? C.month : C.month - 1); }
  for (const n of out.notes){ if (isEnd && ui.seen.has(n.text)) continue; feedAdd(n.icon, esc(n.text), n.tone); }
  if (isEnd) ui.seen = new Set(out.notes.map(n => n.text));
  for (const nt of out.notices){ const ev = EV[nt.id]; feedAdd(ev.icon, `<b>${esc(ev.title)}</b> — ${ev.text(C, nt.d)}`, ev.tone === 'gold' ? 'gold' : ev.tone, true); }
  if (out.board){ const b = out.board; feedAdd('board', `분기 이사회 — 신뢰 ${b.d > 0 ? '+' : ''}${b.d} (지금 ${Math.round(b.conf)})`, b.d >= 0 ? 'good' : 'bad'); }
  if (out.projDone){ const p = PROJ[out.projDone]; feedAdd(p.icon, `<b>${esc(p.name)}</b> 개발 완료 — ${esc(p.desc)}`, 'good', true); }
  for (const m of out.miles) ui.miles.push(m);
  for (const q of out.cues) Sound.play(q);
  if (r.msg && !isEnd){
    if (a[0] === 'choose' || a[0] === 'neg') {/* 모달에서 보여 줌 */}
    else { toast(r.msg); if (/채용|영입|합류|인수|이전|차입|유치|착수|매각|임명/.test(r.msg)) feedAdd('dot', esc(r.msg), ''); }
  }
  render();
  return r;
}
function nextMonth(){
  if (!C || C.over || ui.modal) return;
  if (C.pending.length){ flow(); return; }
  Sound.play('tick'); ui.mile = null;
  doAct(['end']);
  flow();
}
/* 결정 대기 · 호외 · 엔딩을 차례로 띄운다 */
function flow(){
  if (!C || ui.modal) return;
  if (C.over){ stopAuto(); showEnding(); return; }
  if (C.pending.length){ showPending(); return; }
  if (ui.miles.length){ const id = ui.miles.shift(); ui.mile = id; showMilestone(id); return; }
}

/* ---------- 피드 ---------- */
function feedMonth(m){ ui.feed.unshift({m, items:[]}); if (ui.feed.length > 24) ui.feed.pop(); }
function feedAdd(icon, html, tone, big){
  if (!ui.feed.length) feedMonth(C.month);
  ui.feed[0].items.push({icon, html, tone:tone || '', big:!!big, fresh:true});
}
function renderFeed(){
  const el = $('#feed'); if (!el) return;
  let s = '';
  for (const g of ui.feed){
    if (!g.items.length) continue;
    s += `<div class="fmonth">${ym(g.m)}</div>`;
    for (const it of g.items){ s += `<div class="fi ${it.tone} ${it.big ? 'big' : ''} ${it.fresh ? 'new' : ''}">${ic(it.icon)}<span>${it.html}</span></div>`; it.fresh = false; }
  }
  el.innerHTML = s || '<p class="hint">다음 달로 넘기면 소식이 쌓입니다.</p>';
}

/* ---------- 게임 화면 ---------- */
function gameShell(){
  app.innerHTML = `<div class="screen" id="game">
    <header class="mast">
      <div class="mast-top"><span id="m-issue" class="num"></span><span class="sp"></span><span id="m-climate"></span><span class="sp"></span>
        <span id="m-score" class="num"></span>
        <button class="btn ghost icon" data-ui="sound" title="소리">${ic(Sound.on ? 'sound' : 'mute')}</button>
        <button class="btn ghost icon" data-ui="menu" title="메뉴">${ic('menu')}</button></div>
      <div class="mast-name"><h1 id="m-name"></h1><div class="sub" id="m-sub"></div></div>
      <div class="ticker" id="ticker"></div>
    </header>
    <div class="ctrl">
      <button class="btn primary" data-ui="next">${ic('next', 'sm')}<span>다음 달</span></button>
      <div class="seg" id="speed">
        <button data-ui="speed:0" title="정지 (P)">${ic('pause', 'sm')}</button><button data-ui="speed:1" title="자동 진행">${ic('play', 'sm')}</button><button data-ui="speed:2" title="빠르게">${ic('ff', 'sm')}</button>
      </div>
      <span class="status" id="status"></span>
    </div>
    <nav class="tabs" id="tabs">${TABS.map(t => `<button data-ui="tab:${t.id}">${t.name}</button>`).join('')}</nav>
    <div class="layout">
      <main class="panel" id="panel"></main>
      <aside class="side">
        <figure class="photo"><div class="frame"><canvas id="office"></canvas></div><figcaption id="caption"></figcaption></figure>
        <section class="feed"><h3>${ic('doc', 'sm')}이달의 소식</h3><div class="feed-list" id="feed"></div></section>
      </aside>
    </div>
  </div>`;
  Scene.mount($('#office'));
}
function render(){
  if (!C || !$('#game')) return;
  const c = C, L = c.last, prev = c.prevLast, rw = c.runway(), val = c.valuation();
  document.title = `${c.name} — 파운더`;
  $('#m-issue').textContent = `제${c.month}호 · ${ym(c.month)}`;
  const cl = climateLabel(c.Wm); $('#m-climate').innerHTML = `<span class="${cl.tone}">${cl.t}</span>`;
  $('#m-score').textContent = `평가 점수 ${num(scoreNow(c))}`;
  $('#m-name').textContent = c.name;
  $('#m-sub').innerHTML = `${esc(c.I.name)} · 대표 ${esc(c.founderName)}${c.cofounder && !c.cofounder.left ? ` · 공동창업 ${esc(c.cofounder.name)}` : ''}<br>창업 ${c.month}개월 차`;
  const d = (cur, p, f) => p == null ? '' : `<span class="${toneOf(cur - p)}">${sgn(cur - p, f)}</span>`;
  const h = c.history, ph = h.length >= 2 ? h[h.length - 2] : null;
  const T = [
    ['현금', won(c.cash), L ? d(c.cash, c.cash - L.net) : ''],
    ['월 매출', won(c.mrr), ph ? d(c.mrr, ph.mrr) : ''],
    [c.I.who, num(c.customers), L ? d(L.newC - L.lost, 0, num) : ''],
    ['월 순이익', L ? won(L.net) : '—', ''],
    ['런웨이', rwTxt(rw), ''],
    ['기업가치', won(val), ''],
    ['내 지분', pct(c.founderPct()), ''],
  ];
  $('#ticker').innerHTML = T.map(([k, v, dd], i) => `<div><div class="k">${k}</div><div class="v ${i === 3 && L ? toneOf(L.net) : i === 4 && rw < 6 ? 'bad' : ''}">${v}</div><div class="d">${dd || '&nbsp;'}</div></div>`).join('');
  $$('#speed button').forEach((b, i) => b.classList.toggle('on', i === ui.speed));
  $('#status').textContent = c.pending.length ? '결정을 기다리는 일이 있습니다' : c.raising ? `${ROUNDS[c.raising.idx].name} 투자 유치 중` : c.ipoPrep ? '상장 준비 중' : '스페이스 키로 다음 달';
  $$('#tabs button').forEach(b => {
    const id = b.dataset.ui.slice(4); b.classList.toggle('on', id === ui.tab);
    const dot = (id === 'invest' && canRaise(c)) || (id === 'product' && !c.activeProj) || (id === 'team' && c.headcount > c.seats);
    b.innerHTML = TABS.find(t => t.id === id).name + (dot ? '<span class="dotn"></span>' : '');
  });
  const a = document.activeElement, dragging = a && a.type === 'range' && $('#panel').contains(a);
  if (!dragging){ const y = window.scrollY; $('#panel').innerHTML = TABS.find(t => t.id === ui.tab).f(c, ui); window.scrollTo(0, y); }
  $('#caption').innerHTML = Scene.caption(c);
  Scene.update(c);
  renderFeed();
}
function setTab(id){ ui.tab = id; ui.mile = null; render(); const p = $('#panel'); if (p && p.getBoundingClientRect().top < 0) $('#tabs').scrollIntoView({block:'start'}); }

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
  if (p.k === 'ev') return showEvent(p);
  if (p.k === 'terms') return showTerms(p);
  if (p.k === 'angel') return showAngel(p);
}
function evHead(icon, tone, kicker, title){
  return `<div class="head"><div class="glyph ${tone}">${ic(icon, 'lg')}</div><div><div class="kicker">${esc(kicker)}</div><h2>${esc(title)}</h2></div></div>`;
}
function showEvent(p){
  const ev = EV[p.id], chs = ev.choices(C, p.d), tone = ev.tone === 'gold' ? 'gold' : ev.tone;
  openModal(`${evHead(ev.icon, tone, CAT[ev.cat] || '소식', ev.title)}<div class="body">${ev.text(C, p.d)}</div>
    <div class="choices">${chs.map((ch, i) => `<button class="choice" data-ui="pick:${i}"><span class="n">${i + 1}</span><span><div class="l">${esc(ch.label)}</div><div class="s">${esc(ch.desc || '')}</div></span></button>`).join('')}</div>`,
    {kind:'ev', onKey:k => { const i = +k - 1; if (i >= 0 && i < chs.length) pickEvent_(i); }});
  stopAuto();
}
function pickEvent_(i){
  const p = C.pending[0], ev = EV[p.id], label = ev.choices(C, p.d)[i].label;
  const r = doAct(['choose', i]); if (!r || !r.ok) return;
  feedAdd(ev.icon, `<b>${esc(ev.title)}</b> — ${esc(label)}. ${esc(r.msg)}`, ev.tone === 'gold' ? 'gold' : ev.tone, true);
  renderFeed();
  const m = ui.modal.el.querySelector('.modal');
  m.querySelector('.choices').outerHTML = `<div class="result"><b>${esc(label)}</b><br>${esc(r.msg || '')}</div><div class="foot"><button class="btn primary" data-ui="close">계속</button></div>`;
  ui.modal.kind = 'result'; ui.modal.onKey = k => { if (k === 'Enter' || k === ' ') closeModal(); };
  ui.modal.onClose = () => flow();
  m.querySelector('.btn.primary').focus({preventScroll:true});
}
const TERM_TYPE = {clean:['깔끔한 조건', '이사 자리 없음'], lead:['리드 투자', '이사 1석'], structured:['구조화 조건', '높은 밸류 대신 우선 청산권']};
function showTerms(p, note){
  const R = ROUNDS[p.idx];
  if (p.failed || !p.offers.length){
    openModal(`${evHead('coin', 'bad', '투자', `${R.name} — 텀시트가 오지 않았다`)}<div class="body">투자사들이 지금 숫자로는 어렵다고 답했습니다. ${p.failed ? '성장률·품질·투자 분위기를 끌어올린 뒤 다시 도전하세요. 3개월 동안 재도전할 수 없습니다.' : '남은 제안이 없습니다.'}</div>
      <div class="foot"><button class="btn primary" data-ui="terms:-1">확인</button></div>`, {kind:'terms'});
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
    <div class="foot"><button class="btn" data-ui="terms:-1">모두 거절</button></div>`, {kind:'terms', wide:true});
  stopAuto();
}
function showAngel(p){
  openModal(`${evHead('heart', 'gold', '투자', '엔젤 투자 제안')}<div class="body">선배 창업자가 <b>${won(p.amount)}</b>을 투자하겠다고 합니다. 기업가치 ${won(p.pre)} 기준, 지분 <b>${pct(p.amount / (p.pre + p.amount))}</b>를 내줍니다. 이사회 자리는 요구하지 않습니다.</div>
    <div class="foot"><button class="btn" data-ui="angel:1">거절</button><button class="btn primary" data-ui="angel:0">받는다</button></div>`, {kind:'angel', onKey:k => { if (k === '1') answer(['choose', 0]); }});
  stopAuto();
}
function answer(a){
  const r = doAct(a); closeModal(true);
  if (r && r.ok && r.msg) toast(r.msg);
  flow();
}
function showMilestone(id){
  const M = MILESTONES.find(m => m.id === id);
  Sound.play('mile');
  openModal(`<div class="extra"><div class="kicker">호외 · ${ym(C.month)}</div><h2>${esc(C.name)},<br>${esc(M.name)}</h2><p class="lede" style="text-align:center">${esc(MILE_LINES[id] || M.name)}.</p></div><div class="foot"><button class="btn primary" data-ui="close">계속</button></div>`,
    {kind:'mile', onClose:() => flow(), onKey:k => { if (k === 'Enter' || k === ' ') closeModal(); }});
  feedAdd('star', `<b>${esc(M.name)}</b>`, 'gold', true);
  stopAuto();
}

/* ---------- 엔딩 (4단계에서 「창업 연대기」로 확장) ---------- */
const OVER_TXT = {
  ipo:['상장', '증권거래소에 상장했다'], mna:['매각', '회사를 매각했다'], time:['10년', '10년을 달렸다'],
  bankrupt:['파산', '현금이 바닥났다'], ousted:['해임', '이사회가 대표를 바꿨다'],
};
function showEnding(){
  if (ui.ended) return; ui.ended = true;
  const c = C, o = c.over, T = OVER_TXT[o.kind];
  const rec = Save.finish(c), best = Save.records()[0];
  openModal(`<div class="extra"><div class="kicker">${T[0]} · ${ym(o.month)}</div><h2>${esc(c.name)},<br>${T[1]}</h2></div>
    <div class="stats" style="grid-template-columns:repeat(3,1fr)">${stat('최종 점수', num(o.score), best && best.ts === rec.ts ? '<span class="gold">개인 최고 기록</span>' : '')}${stat('창업자 몫', won(o.founderValue), `지분 ${pct(o.pct)}`)}${stat('걸린 시간', o.month + '개월', `속도 ×${speedMult(o.month).toFixed(2)}`)}</div>
    <p class="hint">창업 연대기(엔딩 이야기)와 온라인 랭킹은 다음 단계에서 붙습니다.</p>
    <div class="foot"><button class="btn" data-ui="review">회사 둘러보기</button><button class="btn primary" data-ui="title">새 회사 차리기</button></div>`, {kind:'end'});
}

/* ---------- 창업 신고서 (타이틀) ---------- */
const form = {founder:'', name:'', ind:'saas', bg:'dev', cof:'none', diff:'normal', seedMode:'random', seed:''};
const KST = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
function randSeed(){ const a = new Uint32Array(5); crypto.getRandomValues(a); return Array.from(a, x => SEED_CHARS[x % SEED_CHARS.length]).join(''); }
const NAME_IDEAS = ['오늘랩스', '모퉁이', '느린바람', '첫단추', '작은불꽃', '새벽공방', '다음칸', '한걸음', '푸른점', '나무상자'];
function showTitle(){
  stopAuto(); C = null; ui.ended = false; closeModal(true);
  document.title = '파운더 — 창업 시뮬레이션';
  const meta = Save.meta(), recs = Save.records(), unl = Save.unlocks(), daily = dailySpec(KST());
  if (!form.name) form.name = NAME_IDEAS[Math.floor(Math.random() * NAME_IDEAS.length)];
  const opt = (k, v, t, d, extra, locked) => `<button class="opt ${form[k] === v ? 'on' : ''} ${locked ? 'locked' : ''}" data-ui="form:${k}:${v}"${locked ? ' disabled' : ''}><span class="t">${t}</span><span class="d">${d}</span>${extra || ''}</button>`;
  const indLocked = form.seedMode === 'daily';
  app.innerHTML = `<div class="screen title">
    <div class="mast-top"><span class="num">${KST().replace(/-/g, '.')}</span><span class="sp"></span><span>창업 시뮬레이션</span><span class="sp"></span>
      <button class="btn ghost icon" data-ui="sound" title="소리">${ic(Sound.on ? 'sound' : 'mute')}</button></div>
    <h1 class="logo">파운더</h1>
    <p class="tagline">회사 하나를 세우고, 지키고, 떠나보내기까지 — 10년의 기록</p>
    <div class="title-grid">
      <div class="form">
        <h2>창업 신고서</h2>
        <p class="lede">빈칸을 채우면 첫 달이 시작됩니다. 모든 선택은 기록되고, 같은 시드라면 언제나 같은 세상이 펼쳐집니다.</p>
        <div class="field"><span class="no">01</span><div><div class="q">대표자와 상호</div>
          <div class="names"><label><span class="label">대표자 성명</span><input type="text" maxlength="10" id="f-founder" value="${esc(form.founder)}" placeholder="김창업"></label>
          <label><span class="label">회사 이름</span><input type="text" maxlength="12" id="f-name" value="${esc(form.name)}" placeholder="오늘랩스"></label></div></div></div>
        <div class="field"><span class="no">02</span><div><div class="q">업종${indLocked ? '<small>오늘의 챌린지는 업종이 정해져 있습니다</small>' : ''}</div>
          <div class="opts">${IND_KEYS.map(k => { const I = IND[k]; return opt('ind', k, `${ic(I.icon, 'sm')}${I.name}`, I.desc, `<span class="stars">${'■'.repeat(I.stars)}${'□'.repeat(3 - I.stars)}</span>`, indLocked && k !== daily.ind); }).join('')}</div></div></div>
        <div class="field"><span class="no">03</span><div><div class="q">창업자 이력</div>
          <div class="opts wide">${Object.values(BACKGROUNDS).map(b => opt('bg', b.key, b.name, b.lock && !unl[b.lock] ? '첫 엑싯(상장·매각)을 하면 열립니다.' : b.desc, '', b.lock && !unl[b.lock])).join('')}</div></div></div>
        <div class="field"><span class="no">04</span><div><div class="q">공동창업자</div>
          <div class="opts wide">${Object.values(COFOUNDERS).map(f => opt('cof', f.key, f.name, f.desc)).join('')}</div></div></div>
        <div class="field"><span class="no">05</span><div><div class="q">난이도</div>
          <div class="opts">${Object.values(DIFFS).map(f => opt('diff', f.key, f.name, f.desc)).join('')}</div></div></div>
        <div class="field"><span class="no">06</span><div><div class="q">세상(시드)</div>
          <div class="opts">${opt('seedMode', 'random', '새로운 세상', '처음 보는 경기 흐름과 사건')}${opt('seedMode', 'daily', '오늘의 챌린지', `${daily.date} · 모두 같은 세상 · ${IND[daily.ind].short}`)}${opt('seedMode', 'code', '시드 입력', '친구와 같은 세상에서 겨루기')}</div>
          ${form.seedMode === 'code' ? `<div style="margin-top:8px;max-width:220px"><input type="text" id="f-seed" maxlength="5" value="${esc(form.seed)}" placeholder="예: K7Q2M" style="font-family:var(--mono);text-transform:uppercase;letter-spacing:.2em"></div>` : ''}</div></div>
        <div class="submit"><button class="btn primary" data-ui="start">${ic('pen', 'sm')}신고서 제출 — 창업하기</button><span class="hint">자동 저장됩니다. 언제든 이어서 할 수 있습니다.</span></div>
      </div>
      <aside class="aside-t">
        ${meta ? `<h3>이어하기</h3><div class="cont"><div class="nm">${esc(meta.name)}</div><div class="hint">${esc(IND[meta.ind].name)} · ${ym(meta.month)} · 현금 ${won(meta.cash)} · 월 매출 ${won(meta.mrr)}</div>
          <div class="row" style="margin-top:10px"><button class="btn primary" data-ui="continue">${ic('play', 'sm')}이어하기</button><button class="btn ghost sm" data-ui="discard">기록 지우기</button></div></div>` : ''}
        <h3>내 기록</h3>
        <div class="rank-list">${recs.length ? recs.slice(0, 10).map((r, i) => `<div class="r"><span class="n">${i + 1}</span><span>${esc(r.name)} <small class="dim">${IND[r.ind] ? IND[r.ind].short : ''} · ${OVER_TXT[r.kind] ? OVER_TXT[r.kind][0] : ''} ${r.month}개월</small></span><span class="s">${num(r.score)}</span></div>`).join('') : '<p class="hint">아직 끝까지 간 회사가 없습니다.</p>'}</div>
        <h3 style="margin-top:22px">온라인 랭킹</h3>
        <p class="hint">서버가 모든 결정을 다시 재생해 점수를 검증하는 랭킹입니다. 곧 열립니다.</p>
        <h3 style="margin-top:22px">점수는 이렇게</h3>
        <p class="hint">끝났을 때 창업자가 가진 것(지분 가치 + 개인 자산)을 억 단위로 셉니다. 빨리 끝낼수록 최대 2배, 어려울수록 더 받습니다. 파산하면 0점.</p>
      </aside>
    </div>
    <div class="foot-note">파운더 · 이지민 제작 · 모든 회사와 인물은 가상입니다</div>
  </div>`;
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
  C = newGame(params); Save.start(params); Save.flush(C);
  ui.feed = []; ui.miles = []; ui.mile = null; ui.tab = 'overview'; ui.ended = false;
  gameShell(); feedMonth(1);
  feedAdd('pen', `<b>${esc(C.name)}</b> 법인 설립. 자본금 ${won(C.cash)}.`, '', true);
  if (C.cofounder) feedAdd('users', `${esc(C.cofounder.name)}이(가) 공동창업자로 합류했다.`, 'good');
  render(); Sound.play('page');
}
function continueGame(){
  const s = Save.read(); if (!s) return showTitle();
  const r = replay(s.params, s.acts);
  if (!r.ok){ toast(`저장 기록을 재생하지 못했습니다 (${r.err}). 버전이 바뀌었을 수 있습니다.`, 'bad'); return; }
  C = r.c; Save.adopt(s.params, s.acts);
  ui.feed = []; ui.miles = []; ui.mile = null; ui.tab = 'overview'; ui.ended = false;
  gameShell();
  feedMonth(C.month);
  for (const st of C.story.slice(-6)) feedAdd('dot', esc(storyLine(C, st)), st.tone);
  render(); flow();
}
function showMenu(){
  openModal(`<div class="head"><div><div class="kicker ink">메뉴</div><h2>${esc(C.name)}</h2></div></div>
    <div class="items">
      <div class="item"><div class="glyph">${ic('save')}</div><div><div class="t">저장하고 표지로</div><div class="d">결정 기록이 자동 저장되어 있습니다.</div></div><div class="acts"><button class="btn sm" data-ui="title">나가기</button></div></div>
      <div class="item"><div class="glyph">${ic('info')}</div><div><div class="t">단축키</div><div class="d">스페이스 다음 달 · P 자동 진행 · 1–9 지면 · 결정 창에서 숫자로 선택</div></div><div class="acts"></div></div>
      <div class="item"><div class="glyph">${ic('ban')}</div><div><div class="t">이 회사 포기</div><div class="d">저장 기록을 지우고 새로 시작합니다.</div></div><div class="acts"><button class="btn sm" data-ui="abandon">포기</button></div></div>
    </div>`, {close:true});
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
    case 'pick': pickEvent_(+v); break;
    case 'terms': answer(['choose', +v]); break;
    case 'angel': answer(['choose', +v]); break;
    case 'neg': { const r = doAct(['neg', +v]); if (r && r.ok){ Sound.play(r.res.okNeg ? 'good' : 'fire'); showTerms(C.pending[0], r.msg); } break; }
    case 'sound': { const on = Sound.toggle(); b.innerHTML = ic(on ? 'sound' : 'mute'); break; }
    case 'menu': showMenu(); break;
    case 'title': Save.flush(C); showTitle(); break;
    case 'abandon': if (confirm('이 회사를 포기할까요? 저장 기록이 지워집니다.')){ Save.clear(); showTitle(); } break;
    case 'review': closeModal(true); break;
    case 'form': readForm(); form[v] = w; if (v === 'seedMode' && w === 'daily') form.ind = dailySpec(KST()).ind; Sound.play('click'); showTitle(); break;
    case 'start': startGame(); break;
    case 'continue': continueGame(); break;
    case 'discard': if (confirm('저장된 회사를 지울까요?')){ Save.clear(); showTitle(); } break;
  }
});
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset || !el.dataset.set) return;
  const sh = $(`[data-show="${el.dataset.set}"]`), v = +el.value;
  if (sh) sh.textContent = el.dataset.set === 'maint' ? v + '%' : won(v);
});
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || !el.dataset.set) return;
  const v = +el.value, [k, ch] = el.dataset.set.split(':');
  el.blur();
  doAct(k === 'budget' ? ['budget', ch, v] : [k, v]);
});
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.target.type === 'text'){ if (e.key === 'Enter' && !C) startGame(); return; }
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

showTitle();
