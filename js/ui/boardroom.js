'use strict';
/* =====================================================================
   UI / BOARDROOM — 이사회 배틀 화면
   이사가 숫자로 공격 → 카드 4장 중 하나 → 반응 연출 · 설득 게이지 → 마지막에 결재 도장.
   규칙은 js/core/meeting.js, 여기서는 doAct(['choose', i]) 로 고르고 연출만 한다.
   ===================================================================== */
const Meet = (() => {
  const KEYNAME = {growth:'성장', profit:'적자', cash:'현금', product:'품질', team:'사기', brand:'인지도', pmf:'시장 적합도', nit:'트집'};
  const CARDNAME = {growth:'성장', profit:'수익', cash:'현금', product:'품질', team:'사기', brand:'브랜드', pmf:'적합도', passion:'열정'};
  const STAMP = {
    annual:{win:['승인', 'blue'], draw:['보류', 'gold'], lose:['반려', 'red']},
    warn:{win:['승인', 'blue'], draw:['보류', 'gold'], lose:['반려', 'red']},
    vote:{win:['부결', 'blue'], lose:['가결', 'red']},
    agm:{win:['부결', 'blue'], lose:['가결', 'red']},
  };
  const INTRO = {annual:'올해도 어김없이 그날이 왔다. 정기 이사회.', warn:'회의실 공기가 싸늘하다. 누군가 블라인드를 내렸다.',
    vote:'안건은 하나. 「전문 경영인 선임의 건」. 오늘 지면 짐을 싸야 한다.', agm:'강당이 꽉 찼다. 무대 위에는 회사를 사겠다는 사람이 앉아 있다.'};
  let active = false, waitPick = false, d = null;
  const anim = () => Cine.mode !== 'off';

  function dirX(n, i){ return n === 2 ? [95, 150][i] : [75, 122, 169][i]; }
  function build(c, D){
    Cine.open({kind:'meet'});
    const agm = D.type === 'agm';
    const acts = D.dirs.map((x, i) => ({id:'d' + i, who:x.style, name:x.name, x:dirX(D.dirs.length, i), y:agm ? 116 : 104, layer:agm ? 'front' : 'back', dir:-1}));
    acts.push({id:'f', who:'founder', name:c.founderName, x:30, y:128, dir:1});
    if (c.cofActive && c.cofounder) acts.push({id:'cf', who:'cof', name:c.cofounder.name, x:214, y:128, dir:-1});
    Cine.step({clear:true, bg:agm ? 'hall' : 'boardroom', add:acts});
    Cine.el.querySelector('.cine-ctl').hidden = false;
  }
  function hud(){
    const T = MTG[d.type], h = Cine.el && Cine.el.querySelector('.cine-hud'); if (!h) return;
    const lo = d.type === 'vote' || d.type === 'agm' ? '가결' : '반려', hi = d.type === 'vote' || d.type === 'agm' ? '부결' : '승인';
    h.innerHTML = `<div class="mg"><span class="lo">${lo}</span><div class="bar"><b style="left:${T.win}%"></b>${T.draw != null ? `<b class="dr" style="left:${T.draw}%"></b>` : ''}<i style="left:${d.g}%"></i></div><span class="hi">${hi}</span></div>
      <div class="mt">${esc(T.name)} · 공방 ${d.turn}/${d.n} · 설득 <b class="num">${d.g}</b></div>`;
  }
  function setG(g){ const i = Cine.el && Cine.el.querySelector('.cine-hud .bar i'); if (i) i.style.left = g + '%'; const b = Cine.el && Cine.el.querySelector('.cine-hud .mt b'); if (b) b.textContent = g; }
  function panel(html){ const p = Cine.el.querySelector('.cine-panel'); p.innerHTML = html; }

  async function open(c, p){
    d = p.d; active = true;
    if (!Cine.el || Cine.el.dataset.kind !== 'meet'){
      build(c, d); hud();
      if (d.turn === 1 && anim()){
        Cine.el.querySelector('.cine-ctl').hidden = false;
        await Cine.step({dark:0.55});
        await Cine.step({title:[MTG[d.type].name, `${c.name} · ${ym(c.month)}`], sfx:'door', wait:1200});
        await Cine.step({title:null, dark:0});
        await Cine.step({cap:INTRO[d.type]});
      }
    }
    hud(); turn(c);
  }
  async function turn(c){
    const who = 'd' + d.acc.who, nit = d.acc.key === 'nit';
    Cine.step({set:{[who]:{face:nit ? 'm' : 'a', pose:'point'}}});
    panel('');
    await Cine.say(who, d.acc.line, {hold:150});
    Cine.step({set:{[who]:{pose:''}}});
    const tag = h => h.k === 'ev' ? `<em>증거 · ${CARDNAME[h.key]}</em>` : h.k === 'honest' ? '<em>정공법</em>' : '<em class="gag">병맛 · 대박 아니면 쪽박</em>';
    panel(`<div class="mk-acc">공격 — <b>${KEYNAME[d.acc.key]}</b>${nit ? ' (숫자와 상관없는 트집)' : ''}</div><div class="mcards">${d.hand.map((h, i) =>
      `<button class="mcard ${h.k}" data-mcard="${i}"><span class="n">${i + 1}</span>${tag(h)}<b>${esc(h.label)}</b></button>`).join('')}</div>`);
    waitPick = true;
  }
  async function pick(c, i){
    if (!waitPick || !d.hand[i]) return;
    waitPick = false;
    const card = d.hand[i], D = d;
    const r = doAct(['choose', i]);
    if (!r || !r.ok){ waitPick = true; return; }
    panel('');
    const L = c.board.mtgLast, line = String(r.msg || '').split(' 「')[0];
    feedAdd('board', `<b>${esc(MTG[D.type].name)}</b> ${D.turn}/${D.n} — ${esc(card.label)}. ${esc(line)}`, L.delta >= 0 ? 'good' : 'bad');
    if (anim()) await react(c, D, card, L);
    setG(L.g);
    await Cine.say(null, line, {hold:900});
    // 표정 되돌리기
    const reset = {f:{face:'', pose:'', mark:''}}; D.dirs.forEach((x, k) => { reset['d' + k] = {face:'', pose:'', mark:''}; }); if (Cine.scene.actors.cf) reset.cf = {face:'', pose:''};
    Cine.step({set:reset, del:['rd', 'ck', 'em1', 'em2', 'em3', 'sc', 'xx'], unstamp:true});
    const nx = c.pending[0];
    if (nx && nx.id === 'mtg'){ d = nx.d; hud(); return turn(c); }
    return verdict(c, D, L);
  }
  async function verdict(c, D, L){
    const v = L.verdict || 'lose', [txt, tone] = STAMP[D.type][v] || ['반려', 'red'];
    if (anim()){
      const all = {}; D.dirs.forEach((x, k) => { all['d' + k] = {face:v === 'win' ? 'h' : v === 'draw' ? 'n' : 'm'}; });
      all.f = {face:v === 'win' ? 'h' : v === 'draw' ? 'w' : 'c'};
      await Cine.step({set:all, wait:300});
    }
    Cine.stamp(txt, tone, true); Sound.play(v === 'win' ? 'win' : v === 'draw' ? 'notice' : 'lose');
    if (v === 'win' && anim()) Cine.step({fx:'confetti'});
    const msg = (c.story.length && c.story[c.story.length - 1].m === c.month && c.story[c.story.length - 1].k === 'board') ? storyLine(c, c.story[c.story.length - 1]) : '';
    panel(`<div class="mverdict"><p>${esc(VTEXT[D.type][v] || '')}</p>${msg ? `<small>${esc(msg)}</small>` : ''}<button class="btn primary" data-mend="1">회의장을 나선다</button></div>`);
    const b = Cine.el.querySelector('[data-mend]'); if (b) b.focus({preventScroll:true});
  }
  const VTEXT = {
    annual:{win:'승인 도장이 찍혔습니다. 이사회 신뢰 +12 · 평판 +3', draw:'보류. 다음 분기에 다시 보자고 합니다. 신뢰 +2', lose:'반려. 이사회 신뢰 -10 · 체력 -5'},
    warn:{win:'분위기가 뒤집혔습니다. 이사회 신뢰 +18', draw:'한숨 돌렸습니다. 이사회 신뢰 +6', lose:'반려. 이사회 신뢰 -8 · 사기 -4'},
    vote:{win:'해임안이 부결됐습니다. 자리를 지켰습니다.', lose:'해임안이 가결됐습니다.'},
    agm:{win:'적대적 인수를 막아냈습니다. 평판 +8 · 브랜드 +5', lose:'주주들이 매각에 손을 들었습니다.'},
  };
  function finish(){
    active = false; waitPick = false; d = null;
    Cine.close(); render(); flow();
  }
  /* 카드별 반응 연출 */
  async function react(c, D, card, L){
    const who = 'd' + D.acc.who, others = D.dirs.map((x, k) => 'd' + k).filter(x => x !== who);
    const S = steps => steps.reduce((p, s) => p.then(() => Cine.step(s)), Promise.resolve());
    const setAll = (ids, o) => { const s = {}; for (const id of ids) s[id] = Object.assign({}, o); return s; };
    if (L.hit === 'crit') return S([{anim:{id:'f', a:'slam', t:700}, fx:'papers', at:{x:60, y:100}, wait:350}, {set:{[who]:{face:'s'}}, anim:{id:who, a:'shake', t:700}, stamp:'인정!', tone:'blue', wait:900}]);
    if (L.hit === 'ok') return S([{set:{f:{pose:'point'}}, wait:300}, {set:Object.assign({[who]:{face:'w'}}, setAll(others, {face:'n'})), anim:others.map(id => ({id, a:'nod', t:700})), wait:800}]);
    if (L.hit === 'miss') return S([{set:Object.assign({f:{face:'w'}}, setAll(others, {face:'m'})), wait:400}, {stamp:'동문서답', tone:'ink', wait:900}]);
    if (L.hit === 'meh') return S([{set:{[who]:{face:'m', mark:'?'}}, wait:800}]);
    if (L.hit === 'honest') return S([{anim:{id:'f', a:'bow', t:900}, wait:700}, {set:setAll(D.dirs.map((x, k) => 'd' + k), {face:'n'}), wait:500}]);
    const win = L.hit === 'gagWin', all = D.dirs.map((x, k) => 'd' + k);
    const end = win ? [{set:setAll(all, {face:'h'}), stamp:'대박!', tone:'gold', sfx:'good', wait:1000}] : [{set:setAll(all, {face:'a'}), stamp:'쪽박…', tone:'ink', sfx:'boo', wait:1000}];
    switch (card.id){
      case 'excel': return S([{anim:{id:'f', a:'slam', t:600}, fx:'excel', at:{x:120, y:96}, wait:300}, {fx:'excel', at:{x:130, y:96}, wait:500}, ...(win ? [{set:setAll(all, {face:'s'}), wait:500}] : [{anim:{id:who, a:'fall', t:800}, wait:700}]), ...end]);
      case 'hockey': return S([{move:{id:'f', x:182, t:900}, wait:900}, {set:{f:{pose:'point', dir:1}}, fx:win ? 'stars' : 'sparks', at:{x:200, y:30}, wait:700}, ...end, {move:{id:'f', x:30, t:700}, set:{f:{dir:1}}, wait:500}]);
      case 'chicken': return S([{add:{id:'rd', who:'rider', name:'배달', x:260, y:128, dir:-1}}, {move:{id:'rd', x:150, t:1000}, wait:1000}, {add:{id:'ck', prop:'chicken', x:150, y:96, layer:'front'}, say:['rd', '양념 반 후라이드 반 나왔습니다~'], hold:400}, {move:{id:'rd', x:270, t:800}}, ...end]);
      case 'vision': return S([{set:{f:{pose:'up', face:'h'}}, fx:'stars', at:{x:30, y:60}, say:['f', '우리는 결국… 우주로 갑니다!'], hold:300}, ...end]);
      case 'ppt': return S([{add:{id:'sc', prop:'screen', x:74, y:62, layer:'back', c:'#2f6fc4'}, wait:300}, {set:{sc:{c:'#cf3420'}}, fx:'flash', wait:300}, {set:{sc:{c:win ? '#c4870a' : '#1a1814'}}, wait:500}, ...end]);
      case 'stare': return S([{set:{f:{dir:-1}}, wait:1200}, {set:setAll(all, {mark:'?'}), wait:700}, ...(win ? [] : [{say:[who, '대표님? 주무세요?'], hold:300}]), ...end]);
      case 'cheer': return S([{add:[{id:'em1', who:'emp1', name:'응원단', x:250, y:128}, {id:'em2', who:'emp2', name:'응원단', x:270, y:128}, {id:'em3', who:'emp3', name:'응원단', x:290, y:128}]}, {move:[{id:'em1', x:150, t:900}, {id:'em2', x:175, t:900}, {id:'em3', x:200, t:900}], wait:900}, {set:{em1:{pose:'cheer', face:'h'}, em2:{pose:'cheer', face:'h'}, em3:{pose:'cheer', face:'h'}}, sfx:'party', shake:win ? 0 : 400, wait:900}, ...end]);
      case 'tears': return S([{set:{cf:{face:'c'}}, anim:{id:'cf', a:'shake', t:1000}, wait:1000}, ...end]);
    }
    return S(end);
  }
  document.addEventListener('click', e => {
    if (!active || !Cine.el || !Cine.el.contains(e.target)) return;
    const b = e.target.closest('[data-mcard]'); if (b){ Sound.play('click'); pick(C, +b.dataset.mcard); return; }
    if (e.target.closest('[data-mend]')) finish();
  });
  function key(k){
    if (!active) return false;
    if (waitPick && /^[1-4]$/.test(k)){ pick(C, +k - 1); return true; }
    if ((k === 'Enter' || k === ' ') && Cine.el && Cine.el.querySelector('[data-mend]')){ finish(); return true; }
    return false;
  }
  return {open, key, get active(){ return active; }};
})();
