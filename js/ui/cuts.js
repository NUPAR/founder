'use strict';
/* =====================================================================
   UI / CUTS — 컷신 대본집: 간판 장면(창업 첫날 · 첫 투자 · 엔딩), 이벤트 짤, 장편 사건
   대본 문법은 cine.js 참고. 모든 인물 · 장면은 이 게임을 위해 새로 만든 것입니다.
   ===================================================================== */
const Cuts = (() => {
  const F = (c, x, o) => Object.assign({id:'f', who:'founder', name:c.founderName, x:x == null ? 60 : x}, o || {});
  const CF = (c, x, o) => c.cofounder && !c.cofounder.left ? Object.assign({id:'cf', who:'cof', name:c.cofounder.name, x:x == null ? 30 : x}, o || {}) : null;
  const E = (id, x, o) => Object.assign({id, who:id, name:'직원', x}, o || {});
  const add = list => ({add:list.filter(Boolean)});
  const vcStyle = c => { const h = c.holders.filter(x => x.type === 'investor' && x.shares > 0).pop(); return h ? h.style || 'growth' : 'growth'; };
  const vcName = c => { const h = c.holders.filter(x => x.type === 'investor' && x.shares > 0).pop(); return h ? h.name : '투자자'; };

  /* ---------- 간판 장면 ---------- */
  function start(c){
    const cf = CF(c, 250);
    return [{bg:'garage'}, {dark:0.25}, add([F(c, 120, {y:108, face:'n'}), {id:'lap', prop:'laptop', x:120, y:96, layer:'front'}]),
      {title:[c.name, '창간호 — 법인 설립']}, {wait:1400}, {title:null},
      {set:{f:{talk:true}}, sfx:'type', wait:500},
      {cap:`${c.founderName}, 창업 첫날. 자본금은 통장 하나, 사무실은 차고 하나.`},
      {say:['f', '…오늘부터 사장님이다.'], anim:{id:'f', a:'nod', t:800}},
      ...(cf ? [add([cf]), {move:{id:'cf', x:160, t:1200}, wait:1200}, {set:{cf:{dir:-1}}}, {say:['cf', '혼자 사장님 하게 둘 순 없지. 나도 껴.']}, {set:{f:{face:'h'}}, anim:{id:'f', a:'jump', t:500}, wait:400}]
        : [{set:{f:{face:'h'}}, anim:{id:'f', a:'jump', t:500}, wait:300}]),
      {stamp:'설립', tone:'blue', big:true, wait:1300}];
  }
  function firstMoney(c, r){
    const st = vcStyle(c), name = vcName(c);
    return [{bg:'boardroom'}, add([{id:'v', who:st, name, x:150, y:104, layer:'back', face:'m'}, F(c, 70, {y:126, face:'n'}), {id:'chk', prop:'check', x:120, y:96, layer:'front', hide:false}]),
      {say:['v', `${won(r.amount)}. 내일 아침 통장을 확인해 보시죠.`]},
      {set:{f:{face:'s'}}, anim:{id:'f', a:'shake', t:1200}, wait:500},
      {say:['f', '가, 감사합니다…!! (손이 떨려 펜이 안 잡힌다)']},
      {fx:'money', sfx:'money'}, {set:{f:{face:'h'}}, anim:{id:'f', a:'jump', t:600}, wait:600},
      {stamp:r.name === '엔젤' ? '첫 투자' : r.name + ' 유치', tone:'blue', big:true, wait:1400}];
  }
  function ending(c){ const s = ending0(c), t = nemCameo(c); return t ? s.concat(t) : s; }
  function ending0(c){
    const o = c.over, cf = CF(c, 30);
    if (o.kind === 'ipo') return [{bg:'exchange'}, add([{id:'bell', prop:'bell', x:120, y:100}, F(c, 96, {y:122}), cf && Object.assign(cf, {x:150, y:124}), E('emp1', 180, {y:126}), E('emp2', 60, {y:126})]),
      {title:[`${c.name} 상장`, `창업 ${o.month}개월`], wait:1300}, {title:null},
      {say:['f', '…쳐도 돼요? 진짜로요?']}, {anim:{id:'f', a:'slam', t:700}, sfx:'bell', wait:600}, {fx:'confetti', shake:300},
      {set:{f:{face:'h'}, emp1:{face:'h', pose:'cheer'}, emp2:{face:'h', pose:'cheer'}, ...(cf ? {cf:{face:'c'}} : {})}, wait:600},
      {cap:'전광판에 처음 보는 이름이 올라갔다. 빨간 화살표가 위를 가리켰다.'}, {stamp:'상장', tone:'red', big:true, wait:1500}];
    if (o.kind === 'mna') return [{bg:o.hostile ? 'hall' : 'boardroom'}, add([{id:'b', who:'raider', name:o.buyer || '인수자', x:160, y:o.hostile ? 118 : 104, layer:o.hostile ? 'front' : 'back', face:'m'}, F(c, 70, {y:126}), {id:'chk', prop:'check', x:118, y:96, layer:'front'}]),
      {say:['b', o.hostile ? '이제 이 회사는 우리 겁니다. 아, 주식값은 후하게 쳐드렸어요.' : '좋은 회사를 키우셨습니다. 이제 저희가 이어 가겠습니다.']},
      {set:{f:{face:o.hostile ? 'w' : 'n'}}, say:['f', o.hostile ? '…' : '잘 부탁드립니다. 우리 사람들도요.']}, {anim:{id:'f', a:'bow', t:900}, wait:800},
      {clear:true, bg:'office'}, add([F(c, 120, {face:'n'}), {id:'bx', prop:'box', x:132, y:110, layer:'front'}]), {cap:'짐은 상자 하나에 다 들어갔다. 그래도 통장은 처음으로 넉넉했다.'},
      {stamp:'매각', tone:'gold', big:true, wait:1400}];
    if (o.kind === 'bankrupt') return [{bg:'office'}, add([F(c, 120, {face:'w'})]), {cap:'마지막 직원이 퇴근했다.'},
      {dark:0.35, sfx:'switch', wait:500}, {dark:0.6, sfx:'switch', wait:500}, {set:{f:{face:'c'}}, wait:500},
      {clear:true, bg:'street'}, {fx:'rain'}, add([F(c, -10, {face:'c'}), {id:'bx', prop:'box', x:-2, y:110, layer:'front'}]), {move:[{id:'f', x:110, t:2200}, {id:'bx', x:122, t:2200}], wait:2300},
      {cap:'비가 왔다. 상자 안에는 처음 산 노트북이 있었다.'}, {stamp:'폐업', tone:'ink', big:true, wait:1500}];
    if (o.kind === 'ousted') return [{bg:'boardroom'}, add([{id:'d1', who:'profit', name:'이사', x:90, y:104, layer:'back', face:'a'}, {id:'d2', who:'growth', name:'이사', x:150, y:104, layer:'back', face:'m'}, F(c, 60, {y:126, face:'s'})]),
      {stamp:'가결', tone:'red', big:true, wait:1200}, {unstamp:true},
      add([{id:'gd', who:'guard', name:'경비', x:250, y:126}]), {move:{id:'gd', x:100, t:1100}, wait:1100},
      {say:['gd', '대표님… 아니, 전 대표님. 출입증 부탁드립니다.']}, {set:{f:{face:'c'}}, move:[{id:'f', x:-20, t:2200}, {id:'gd', x:20, t:2200}], wait:2300},
      {cap:'직접 지은 회사 이름이 엘리베이터 문 사이로 사라졌다.'}];
    // 10년 완주
    return [{bg:'rooftop'}, add([F(c, 120, {y:118, face:'h'}), cf && Object.assign(cf, {x:150}), E('emp1', 90), E('emp2', 180), E('emp3', 60)]),
      {cap:'10년. 우리는 아직 여기 있다.'}, {set:{emp1:{pose:'cheer', face:'h'}, emp2:{pose:'cheer', face:'h'}, emp3:{face:'h'}}, fx:'stars', at:{x:120, y:40}, wait:900},
      {say:['f', '다들… 고생 많았어. 내일도 출근하자.']}, {stamp:'10년', tone:'blue', big:true, wait:1400}];
  }

  /* ---------- 숙적 ---------- */
  const NA = {
    flex:{bg:'street', col:'#c4870a', prop:'car', fx:'gold', gag:'spin', react:['…네?', '(물이 안 나오면 그냥 조각상 아닌가.)']},
    grind:{bg:'rooftop', col:'#13805a', prop:'shaker', fx:'sweat', gag:'pump', react:['(…나는 방금 일어났는데.)', '(…초코 맛이면 마실게.)']},
    poet:{bg:'night', col:'#7c3f9c', prop:'flower', fx:'petals', gag:'dance', react:['…네?', '(그건 장애 공지로 올려야 하는 거 아닌가.)']},
    boss:{bg:'office', col:'#8a5a2b', prop:'folder', fx:'papers', gag:'slam', react:['(…부장님?! 회사 그만두셨어요?)', '(손으로 어떻게 돌려요…)']},
  };
  const N = (c, x, o) => Object.assign({id:'n', who:'nem_' + c.nem.arch, name:c.nem.name, x:x == null ? 160 : x}, o || {});
  const NP = (c, x, o) => { const a = NA[c.nem.arch]; return Object.assign({id:'np', prop:a.prop, x, y:a.prop === 'car' ? 118 : 100, layer:'front', c:a.prop === 'car' ? '#c4870a' : undefined}, o || {}); };
  const gagFx = (c, x, y) => { const a = NA[c.nem.arch]; return {fx:a.fx, at:{x, y}}; };
  /* 숙적이 등장하는 방식 — 성격마다 다르다 */
  function nemEntrance(c){
    const k = c.nem.arch;
    if (k === 'flex') return [add([{id:'np', prop:'car', c:'#c4870a', x:320, y:118}, N(c, 175, {hide:true, dir:-1})]), {move:{id:'np', x:190, t:1000}, sfx:'move', wait:1050},
      {set:{n:{hide:false}}, fx:'gold', wait:300}, {anim:{id:'n', a:'spin', t:900}, wait:900}];
    if (k === 'grind') return [add([N(c, 270, {dir:-1}), {id:'np', prop:'shaker', x:184, y:102, layer:'front', hide:true}]), {move:{id:'n', x:170, t:600}, wait:650},
      {anim:{id:'n', a:'pump', t:1100}, fx:'sweat', at:{x:170, y:84}, wait:1100}, {set:{np:{hide:false}}}];
    if (k === 'poet') return [{dark:0.15}, {fx:'petals'}, add([N(c, 270, {dir:-1}), {id:'np', prop:'flower', x:282, y:98, layer:'front'}]), {move:[{id:'n', x:165, t:2000}, {id:'np', x:177, t:2000}], wait:2050},
      {anim:{id:'n', a:'dance', t:900}, wait:900}];
    return [add([N(c, 270, {dir:-1}), {id:'np', prop:'folder', x:282, y:104, layer:'front'}]), {sfx:'door', wait:300}, {move:[{id:'n', x:165, t:1300}, {id:'np', x:153, t:1300}], wait:1350},
      {anim:{id:'n', a:'slam', t:700}, fx:'papers', at:{x:150, y:100}, wait:800}];
  }
  /* 숙적의 순간: intro · raise · distress · overtake · overtaken · down:<fate> · back */
  function nem(c, key){
    const Nm = c.nem; if (!Nm) return null;
    const A = NEM_ARCH[Nm.arch], S = NA[Nm.arch], rv = nemRv(c), [k, fate] = key.split(':');
    if (!rv) return null;
    const line = i => nemLine(c, k, i);
    if (k === 'intro' && Nm.gen < 2) return {id:'nem:intro:' + Nm.arch, level:'key', script:[{bg:S.bg}, add([F(c, 60, {face:'n'})]), ...nemEntrance(c),
      {set:{n:{dir:-1}}, zoom:{x:165, y:101, s:2, t:350}, intro:[Nm.name, A.title, S.col, `${rv.name} 대표`], sfx:'slam', shake:200, wait:2000}, {intro:null, zoom:null},
      {say:['n', line(0)]}, {set:{f:{face:'s', mark:'?'}}, say:['f', S.react[0]]}, {set:{f:{mark:''}}},
      {say:['n', line(1)]}, {set:{f:{face:'w'}}, say:['f', S.react[1]]},
      {stamp:'숙적 등장', tone:'red', big:true, wait:1200}]};
    if (k === 'intro') return {id:'nem:intro2', level:'all', script:[{bg:'press'}, add([N(c, 120, {face:'h'}), {id:'m', prop:'mic', x:138, y:118, layer:'front'}]), {fx:'flash'}, {anim:{id:'n', a:S.gag === 'slam' ? 'nod' : S.gag, t:900}, wait:900},
      {say:['n', `「${rv.name}」, 오늘 정식 출시합니다. 이번엔 진짜예요.`]}, {title:[`${rv.name} 출시`, '숙적의 새 회사'], wait:1100}, {title:null}]};
    if (k === 'back') return {id:'nem:back', level:'key', script:[{bg:'night'}, add([F(c, 60, {y:108, face:'z'}), {id:'lap', prop:'laptop', x:60, y:96, layer:'front'}]), {dark:0.45}, {cap:'숙적이 사라지고 1년. 평화로운 밤이었다.'},
      {sfx:'door', wait:400}, {dark:0}, add([N(c, 175, {dir:-1, face:'h'})]), {anim:{id:'n', a:'jump', t:500}, ...gagFx(c, 175, 70), shake:250, wait:500}, {set:{f:{face:'s', mark:'!'}}, anim:{id:'f', a:'jump', t:400}},
      {zoom:{x:175, y:101, s:2, t:350}, intro:[Nm.name, A.title + ' · 다시', S.col, `${rv.name} 대표`], sfx:'slam', wait:1900}, {intro:null, zoom:null, set:{f:{mark:''}}},
      {say:['n', line(0)]}, {set:{f:{face:'w'}}, say:['f', '(…또?)']}, {stamp:'숙적 귀환', tone:'red', big:true, wait:1200}]};
    if (k === 'raise') return {id:'nem:raise', level:'all', script:[{bg:'press'}, add([N(c, 120, {face:'h'}), {id:'m', prop:'mic', x:138, y:118, layer:'front'}]), {fx:Nm.arch === 'flex' ? 'gold' : 'money', sfx:'money'}, {fx:'flash'},
      {say:['n', line()]}, {title:[`${rv.name} 투자 유치`, `숙적 ${Nm.name}`], wait:1000}, {title:null}]};
    if (k === 'distress') return {id:'nem:distress', level:'all', script:[{bg:'street'}, {fx:'rain'}, add([N(c, 120, {face:'w', sweat:1}), {id:'ph', prop:'phone', x:132, y:100, layer:'front'}]),
      {say:['n', line()]}, {set:{n:{face:'c'}}, title:['숙적의 자금난', rv.name], wait:1000}, {title:null}]};
    if (k === 'overtake') return {id:'nem:overtake', level:'all', script:[{bg:'office'}, add([F(c, 80, {face:'h'}), E('emp1', 50, {face:'h'}), N(c, 190, {dir:-1, face:'s'})]),
      {fx:'confetti', sfx:'confetti'}, {anim:[{id:'f', a:'jump', t:500}, {id:'emp1', a:'cheer', t:1000}], wait:500},
      {say:['n', line()]}, {anim:{id:'n', a:'fall', t:800}, wait:700}, {stamp:'역전', tone:'blue', big:true, wait:1100}]};
    if (k === 'overtaken') return {id:'nem:overtaken', level:'all', script:[{bg:S.bg}, add([N(c, 150, {dir:-1, face:'h'}), F(c, 60, {face:'s'})]),
      {anim:{id:'n', a:S.gag === 'slam' ? 'cheer' : S.gag, t:1100}, ...gagFx(c, 150, 70), wait:900},
      {say:['n', line()]}, {set:{f:{face:'a'}}, anim:{id:'f', a:'shake', t:700}, wait:600}, {stamp:'추월당함', tone:'red', big:true, wait:1100}]};
    if (k === 'down'){
      const gag = A.down[fate] || A.down.bankrupt;
      let first;
      if (fate === 'acquired') first = [{bg:'boardroom'}, add([{id:'b', who:'raider', name:rv.by || '대기업', x:160, y:104, layer:'back', face:'m'}, N(c, 80, {y:126, face:'w'})]),
        {say:['b', '로고는 내일 내리세요. 사람은… 필요한 만큼만 데려가겠습니다.']}, {anim:{id:'n', a:'bow', t:900}, wait:800}];
      else if (fate === 'ours') first = [{bg:'boardroom'}, add([F(c, 150, {y:104, layer:'back', face:'h'}), N(c, 80, {y:126, face:'w'})]),
        {say:['n', '…잘 부탁드립니다. 대표님.']}, {anim:{id:'n', a:'bow', t:900}, set:{f:{face:'m'}}, wait:800}];
      else if (fate === 'withdraw') first = [{bg:'street'}, add([N(c, 120, {face:'c'}), {id:'bg1', prop:'bag', x:132, y:118}]),
        {cap:`${rv.name}, 사업 철수.`}, {move:[{id:'n', x:280, t:1800}, {id:'bg1', x:292, t:1800}], wait:1600}];
      else first = [{bg:'street'}, {fx:'rain'}, add([N(c, 260, {face:'c', dir:-1}), {id:'bx', prop:'box', x:272, y:110, layer:'front'}]),
        {move:[{id:'n', x:110, t:2000}, {id:'bx', x:98, t:2000}], wait:2000}, {cap:`${rv.name}, 서비스 종료.`}];
      return {id:'nem:down:' + fate, level:'key', script:[...first, {clear:true, bg:'blank'}, add([N(c, 120, {face:'h'}), fate === 'bankrupt' && Nm.arch === 'flex' ? {id:'np', prop:'chicken', x:146, y:110, layer:'front'} : NP(c, 146, {y:110})]),
        {anim:{id:'n', a:S.gag === 'slam' ? 'nod' : S.gag, t:1000}, ...gagFx(c, 120, 70)}, {title:['그 후, 숙적은', Nm.name], wait:900}, {title:null}, {cap:gag},
        {stamp:fate === 'acquired' ? '숙적 퇴장' : '숙적 격파', tone:'gold', big:true, wait:1200}]};
    }
    return null;
  }
  /* 엔딩 끝: 숙적의 한마디 */
  function nemCameo(c){
    const Nm = c.nem, o = c.over; if (!Nm || !(Nm.met || Nm.comps.length)) return null;
    const A = NEM_ARCH[Nm.arch], L = A.lines[o.kind]; if (!L) return null;
    const wreath = o.kind === 'ipo' || o.kind === 'bankrupt' || o.kind === 'time';
    return [{clear:true, bg:'night'}, {unstamp:true}, add([N(c, 110, {face:o.kind === 'bankrupt' || o.kind === 'ousted' ? 'n' : 'w'}), wreath && {id:'wr', prop:'wreath', x:170, y:118, c:o.kind === 'bankrupt' ? '#f4efe4' : '#c63d6c', c2:o.kind === 'bankrupt' ? '#d9d3b8' : '#ffd56a', r:o.kind === 'bankrupt' ? '#1a1814' : '#cf3420'}]),
      {cap:`그 시각, 숙적 ${Nm.name}.`}, {say:['n', L[0]]}];
  }

  /* ---------- 이벤트 짤 (3~5초) ---------- */
  const CAT_CLIP = {
    product:(c, ev) => [{bg:'office'}, add([E('emp1', 70), F(c, 250)]), {fx:'sparks', at:{x:86, y:80}, sfx:'crash'}, {set:{emp1:{face:'s'}}, anim:{id:'emp1', a:'jump', t:500}, wait:400}, {move:{id:'f', x:120, t:700}, set:{f:{face:'w'}}, wait:700}],
    growth:(c, ev) => ev.tone === 'bad'
      ? [{bg:'office'}, add([F(c, 120, {face:'w'})]), {anim:{id:'f', a:'shake', t:800}, wait:900}]
      : [{bg:'office'}, add([F(c, 120, {face:'h'}), E('emp1', 70, {face:'h'})]), {fx:'stars', at:{x:120, y:50}}, {anim:[{id:'f', a:'jump', t:500}, {id:'emp1', a:'cheer', t:1000}], sfx:'good', wait:900}],
    people:(c, ev) => [{bg:'office'}, add([E('emp1', 120, {face:ev.tone === 'bad' ? 'm' : 'h'}), F(c, 70, {face:ev.tone === 'bad' ? 'w' : 'n'})]), {anim:{id:'emp1', a:'nod', t:900}, wait:900}],
    team:(c, ev) => [{bg:'office'}, add([E('emp1', 100), E('emp2', 140), F(c, 50, {face:'w'})]), {set:{emp1:{face:'a'}, emp2:{face:'a'}}, anim:[{id:'emp1', a:'shake', t:800}, {id:'emp2', a:'shake', t:800}], wait:900}],
    rival:(c, ev) => [{bg:'street'}, add([{id:'r', who:'raider', name:'경쟁사 대표', x:160, face:'m'}, F(c, 70, {face:'a'})]), {set:{r:{dir:-1, pose:'point'}}, wait:300}, {anim:{id:'f', a:'shake', t:700}, wait:800}],
    legal:(c, ev) => [{bg:'press'}, add([{id:'o', who:'profit', name:'조사관', x:150, face:'a'}, F(c, 80, {face:'w'}), {id:'pp', prop:'papers', x:150, y:96, layer:'front'}]), {fx:'flash'}, {wait:700}],
    money:(c, ev) => [{bg:'boardroom'}, add([F(c, 120, {y:126, face:ev.tone === 'bad' ? 'w' : 's'}), {id:'chk', prop:'check', x:120, y:96, layer:'front'}]), {anim:{id:'f', a:ev.tone === 'bad' ? 'shake' : 'jump', t:700}, wait:900}],
    board:(c, ev) => [{bg:'boardroom'}, {dark:0.2}, add([{id:'d1', who:'profit', name:'이사', x:90, y:104, layer:'back', face:'a'}, {id:'d2', who:'growth', name:'이사', x:150, y:104, layer:'back', face:'m'}, F(c, 50, {y:126, face:'w'})]), {shake:200, sfx:'slam', wait:900}],
    founder:(c, ev) => [{bg:'night'}, add([F(c, 95, {y:108, face:'n'}), {id:'lap', prop:'laptop', x:95, y:96, layer:'front'}]), {set:{f:{talk:true}}, wait:900}],
    life:(c, ev) => [{bg:'night'}, add([F(c, 95, {y:108, face:'z'}), {id:'ph', prop:'phone', x:115, y:96, layer:'front'}]), {sfx:'notice', wait:500}, {set:{f:{face:'s'}}, anim:{id:'f', a:'jump', t:400}, wait:600}],
    cofounder:(c, ev) => [{bg:'office'}, add([F(c, 80, {face:'w'}), CF(c, 150, {dir:-1, face:ev.tone === 'bad' ? 'a' : 'h'}) || E('emp1', 150, {dir:-1})]), {anim:{id:'cf', a:'nod', t:900}, wait:1000}],
    macro:(c, ev) => [{bg:'night'}, add([{id:'tv', prop:'tv', x:150, y:100}, F(c, 70, {y:118, face:'s'})]), {sfx:'notice', wait:1000}],
    exit:(c, ev) => [{bg:'boardroom'}, add([{id:'b', who:'raider', name:'인수 제안자', x:160, y:104, layer:'back', face:'m'}, F(c, 70, {y:126, face:'s'}), {id:'chk', prop:'check', x:118, y:96, layer:'front'}]), {set:{b:{pose:'point', dir:-1}}, wait:1000}],
    ops:(c, ev) => [{bg:'server'}, add([E('emp1', 120, {face:'w'})]), {anim:{id:'emp1', a:'shake', t:800}, wait:900}],
  };
  const EV_CLIP = {
    outage:c => [{bg:'server'}, add([E('emp1', 110, {face:'s'})]), {fx:'sparks', at:{x:60, y:60}, sfx:'crash', shake:400}, {fx:'sparks', at:{x:170, y:40}}, {anim:{id:'emp1', a:'jump', t:500}, wait:500}, {set:{emp1:{face:'c'}}, wait:600}],
    viral:c => [{bg:'office'}, add([F(c, 120, {face:'s'}), {id:'ph', prop:'phone', x:132, y:100, layer:'front'}]), {fx:'stars', at:{x:132, y:70}, sfx:'viral', wait:400}, {set:{f:{face:'h', mark:'!'}}, anim:{id:'f', a:'jump', t:600}, fx:'confetti', wait:900}],
    poach:c => [{bg:'street'}, add([{id:'r', who:'raider', name:'헤드헌터', x:170, dir:-1, face:'m'}, E('emp1', 120, {face:'h', dir:1})]), {move:[{id:'emp1', x:150, t:900}], wait:900}, {set:{emp1:{mark:'♥'}}, wait:700}],
    union:c => [{bg:'office'}, add([E('emp1', 80, {face:'a'}), E('emp2', 120, {face:'a'}), E('emp3', 160, {face:'a'}), F(c, 220, {dir:-1, face:'w'})]), {set:{emp1:{pose:'up'}, emp2:{pose:'up'}, emp3:{pose:'up'}}, shake:200, wait:1100}],
    collapse:c => [{bg:'office'}, add([F(c, 120, {face:'z'})]), {anim:{id:'f', a:'fall', t:900}, wait:700}, {set:{f:{pose:''}}, shake:200, sfx:'slam', wait:800}],
    giantEntry:c => [{bg:'street'}, add([{id:'gi', who:'raider', name:'대기업', x:150, scale:2.2, face:'m'}, F(c, 50, {face:'s'})]), {shake:500, sfx:'slam', wait:700}, {anim:{id:'f', a:'shake', t:900}, wait:900}],
    rivalCopy:c => [{bg:'press'}, add([{id:'r', who:'raider', name:'경쟁사 대표', x:120, face:'m'}, {id:'sc', prop:'screen', x:120, y:84, layer:'back', c:'#2f6fc4'}]), {fx:'flash'}, {say:['r', '저희가 새로 만든 혁신적인… (어디서 많이 본 화면)'], hold:900}],
    taxAudit:c => [{bg:'boardroom'}, add([{id:'o', who:'profit', name:'세무 조사관', x:150, y:104, layer:'back', face:'a'}, {id:'pp', prop:'papers', x:120, y:96, layer:'front'}, F(c, 60, {y:126, face:'w'})]), {fx:'papers', at:{x:120, y:90}, wait:900}],
    priceWar:c => [{bg:'street'}, add([{id:'r', who:'raider', name:'경쟁사', x:170, face:'m', dir:-1}, F(c, 70, {face:'a'})]), {set:{r:{pose:'point'}}, fx:'money', wait:1100}],
    cofLeave:c => [{bg:'office'}, add([CF(c, 120, {face:'c'}) || E('emp1', 120), {id:'bx', prop:'box', x:132, y:110, layer:'front'}, F(c, 60, {face:'s'})]), {move:[{id:'cf', x:260, t:1800}, {id:'bx', x:272, t:1800}], wait:1800}],
    brink:c => [{bg:'night'}, {fx:'rain'}, add([F(c, 95, {y:108, face:'w'}), {id:'ph', prop:'phone', x:110, y:98, layer:'front'}]), {cap:'통장 잔고: 마이너스.', hold:900}, {set:{f:{face:'c'}}, wait:500}],
    wedding:c => [{bg:'blank'}, add([F(c, 120, {face:'w'}), {id:'ck', prop:'cake', x:160, y:118}, {id:'ph', prop:'phone', x:132, y:100, layer:'front'}]), {sfx:'notice', wait:900}],
    ceoVote:c => [{bg:'boardroom'}, {dark:0.35}, add([{id:'d1', who:'profit', name:'이사', x:80, y:104, layer:'back', face:'m'}, {id:'d2', who:'growth', name:'이사', x:120, y:104, layer:'back', face:'m'}, {id:'d3', who:'raider', name:'이사', x:160, y:104, layer:'back', face:'m'}, F(c, 40, {y:126, face:'s'})]),
      {cap:'임시 이사회. 안건은 하나다. 「전문 경영인 선임의 건」', hold:1200}, {shake:300, sfx:'slam', wait:600}],
    phishing:c => CAT_CLIP.ops(c, {}), hackathon:c => CAT_CLIP.growth(c, {tone:'good'}),
    nmTaunt:c => [{bg:'night'}, add([F(c, 60, {y:108, face:'n'}), {id:'ph', prop:'phone', x:74, y:98, layer:'front'}, N(c, 175, {dir:-1, face:'m'}), {id:'ph2', prop:'phone', x:163, y:100, layer:'front'}]),
      {set:{n:{talk:true}}, sfx:'type', wait:700}, {set:{n:{talk:false}}, sfx:'notice', wait:300}, {set:{f:{face:'a'}}, anim:{id:'f', a:'shake', t:800}, wait:900}],
    nmExpo:c => [{bg:'hall'}, add([N(c, 150, {y:96, dir:-1}), {id:'m', prop:'mic', x:136, y:96}, F(c, 40, {y:96, face:'s'})]), {fx:'flash'}, {anim:{id:'n', a:NA[c.nem.arch].gag === 'slam' ? 'nod' : NA[c.nem.arch].gag, t:1000}, ...gagFx(c, 150, 50), wait:1000}, {set:{f:{sweat:1}}, wait:600}],
    nmTruce:c => [{bg:'night'}, {dark:0.25}, add([{id:'gi', who:'raider', name:'대기업', x:205, scale:2.4, face:'m', layer:'back'}, N(c, 130, {dir:-1, face:'w', sweat:1}), F(c, 60, {face:'s'})]),
      {shake:400, sfx:'slam', wait:700}, {set:{n:{pose:'point'}}, wait:900}],
  };
  /* ---------- 장편 사건 (대사가 길다) ---------- */
  const MK = {jp:'일본', sea:'동남아', us:'미국'};
  const ARC_CLIP = {
    gx1:c => [{bg:'boardroom'}, add([{id:'d1', who:'growth', name:'성장파 이사', x:150, y:104, layer:'back', face:'h'}, F(c, 60, {y:126})]),
      {say:['d1', '국내는 좁습니다. 바다 건너로 갑시다! 일본, 동남아, 미국… 지도가 우리를 부르고 있어요!']},
      {set:{f:{mark:'?'}}, say:['f', '(…지도는 원래 아무도 안 부르는데.)']}, {set:{f:{mark:''}}},
      {clear:true, bg:'airport'}, add([F(c, 120, {face:'h'}), {id:'bg1', prop:'bag', x:136, y:118}]), {cap:'출국장 전광판에 낯선 도시 이름들이 깜빡였다.'}],
    gx2:(c, p) => {
      const k = p.d.k;
      if (k === 'us') return [{bg:'street'}, add([{id:'car', prop:'car', x:150, y:118}, {id:'m', who:'growth', name:'미국 법인장', x:110, face:'h'}, {id:'ph', prop:'phone', x:40, y:100, layer:'front'}]),
        {say:['m', '대표님! 이건 사치가 아니라 「마케팅 차량」입니다. 고객들이 우리 로고를 보고 감동해요!']}, {fx:'flash'}, {cap:'차에는 로고가 없었다.'}];
      if (k === 'sea') return [{bg:'office'}, add([E('emp1', 80, {face:'h'}), E('emp2', 120, {face:'h'}), E('emp3', 160, {face:'h'})]), {move:[{id:'emp1', x:300, t:1600}, {id:'emp2', x:320, t:1700}, {id:'emp3', x:340, t:1800}], wait:1500},
        {cap:'월요일 아침, 현지 사무실에는 화분 하나만 남아 있었다.'}];
      return [{bg:'boardroom'}, add([{id:'p', who:'pension', name:'현지 파트너', x:150, y:104, layer:'back'}, F(c, 60, {y:126, face:'n'})]),
        {say:['p', '검토해 보겠습니다.'], anim:{id:'p', a:'bow', t:600}}, {say:['p', '…검토해 보겠습니다.'], anim:{id:'p', a:'bow', t:600}}, {set:{f:{face:'w'}}, say:['p', '긍정적으로, 검토해 보겠습니다.'], anim:{id:'p', a:'bow', t:600}}, {cap:'6개월째 같은 대답이었다.'}];
    },
    gx3:(c, p) => [{bg:'airport'}, add([F(c, 120, {face:'n'}), {id:'bg1', prop:'bag', x:136, y:118}]), {cap:`${MK[p.d.k]} 진출 9개월. 오늘 숫자가 나온다.`}, {set:{f:{face:'w'}}, anim:{id:'f', a:'shake', t:800}, wait:800}],
    wb1:c => [{bg:'night'}, add([F(c, 95, {y:108, face:'z'}), {id:'lap', prop:'laptop', x:95, y:96, layer:'front'}]), {cap:'새벽 3시.'}, {sfx:'notice', wait:500},
      {set:{f:{face:'s', mark:'!'}}, anim:{id:'f', a:'jump', t:400}, wait:500}, {cap:'제목: 「영업팀이 매출을 부풀리고 있습니다.」 보낸 사람: 익명.'}],
    wb2:(c, p) => p.d.leak
      ? [{bg:'press'}, add([{id:'rp', who:'reporter', name:'기자', x:170, dir:-1, face:'m'}, F(c, 90, {face:'w'})]), {fx:'flash'}, {wait:250}, {fx:'flash'}, {say:['rp', '매출을 부풀렸다는 제보, 사실입니까? 한 말씀만 해 주시죠!']}, {fx:'flash'}]
      : [{bg:'boardroom'}, add([{id:'au', who:'profit', name:'회계사', x:150, y:104, layer:'back', face:'a'}, {id:'pp', prop:'papers', x:120, y:96, layer:'front'}, F(c, 60, {y:126, face:'w'})]), {say:['au', '대표님, 이 숫자… 설명해 주시겠습니까? 고객 이름이 「테스트」인 계약이 마흔 건입니다.']}],
    wb3:(c, p) => p.d.back ? [{bg:'night'}, add([{id:'tv', prop:'tv', x:120, y:104}, F(c, 50, {y:118, face:'s'})]), {cap:'속보 — 「유니콘의 민낯」'}, {shake:300}] : null,
    ht1:(c, p) => [{bg:'night'}, {dark:0.3}, add([{id:'sc', prop:'screen', x:150, y:100, c:'#13805a'}, {id:'b', who:'raider', name:p.d.buyer, x:80, face:'m'}]),
      {say:['b', '조금씩, 조금씩… 아무도 눈치 못 채게.'], anim:{id:'b', a:'nod', t:900}}, {cap:`${c.name} 주주명부에 낯선 이름이 하나둘 늘어났다.`}],
    ht2:(c, p) => [{bg:'office'}, add([{id:'tv', prop:'tv', x:160, y:100}, F(c, 70, {face:'n'}), {id:'ph', prop:'phone', x:82, y:100, layer:'front'}]),
      {cap:`속보 — ${p.d.buyer}, ${c.name} 공개매수 선언. 프리미엄 40%.`}, {set:{f:{face:'s'}, ph:{y:118}}, shake:300, sfx:'slam', wait:700}],
  };
  /* 이벤트 앞에 틀 짤: {script, id, level} 또는 null */
  function clip(c, p){
    const ev = EV[p.id]; if (!ev || p.id === 'mtg' || p.id === 'card' || p.id === 'cardSwap') return null;
    if (p.id.startsWith('nm') && !c.nem) return null;
    if (ARC_CLIP[p.id]){ const s = ARC_CLIP[p.id](c, p); return s ? {script:s, id:'arc:' + p.id, level:'key', long:true} : null; }
    const keyIds = ['ceoVote', 'brink', 'giantEntry', 'cofLeave', 'collapse'];
    const f = EV_CLIP[p.id] || CAT_CLIP[ev.cat];
    if (!f) return null;
    const s = f(c, ev);
    s.push({title:[ev.title, CAT_NAME_SHORT[ev.cat] || ''], wait:900}, {title:null});
    return {script:s, id:'ev:' + p.id, level:keyIds.includes(p.id) ? 'key' : 'all'};
  }
  const CAT_NAME_SHORT = {board:'이사회', cofounder:'공동창업자', exit:'인수 제안', founder:'창업자', growth:'성장', legal:'법무 · 규제', life:'창업자의 삶', macro:'경제', money:'자금', ops:'운영', people:'핵심 인재', product:'제품', rival:'경쟁', team:'조직'};
  /* 결정 뒤에 틀 짤 (결과에 따라) */
  function after(c, id, before){
    if ((id === 'nmTaunt' || id === 'nmExpo') && c.nem && before){
      const [w, l] = before.split(':').map(Number), Nm = c.nem;
      if (Nm.wins > w){ const s = [{bg:id === 'nmExpo' ? 'hall' : 'night'}, add([N(c, 150, {dir:-1, face:'s', y:id === 'nmExpo' ? 96 : 118}), F(c, 70, {face:'h', y:id === 'nmExpo' ? 96 : 118})]), {fx:'confetti', sfx:'confetti'}, {anim:[{id:'f', a:'jump', t:500}, {id:'n', a:'fall', t:800}], wait:900}, {stamp:'완승', tone:'blue', big:true, wait:1100}]; s.lvl = 'all'; return s; }
      if (Nm.losses > l){ const s = [{bg:id === 'nmExpo' ? 'hall' : 'night'}, add([N(c, 150, {dir:-1, face:'h', y:id === 'nmExpo' ? 96 : 118}), F(c, 70, {face:'c', y:id === 'nmExpo' ? 96 : 118})]), {anim:{id:'n', a:NA[Nm.arch].gag === 'slam' ? 'cheer' : NA[Nm.arch].gag, t:1100}, ...gagFx(c, 150, 60), sfx:'boo', wait:1100}, {stamp:id === 'nmExpo' ? '방송 사고' : '역풍', tone:'red', big:true, wait:1100}]; s.lvl = 'all'; return s; }
      return null;
    }
    if (id === 'gx3' && c.flags.gx){
      return c.flags.gx.ok
        ? [{bg:'rooftop'}, add([F(c, 110, {face:'h'}), {id:'fl', prop:'flag', x:140, y:100, c:'#1f5fae'}]), {fx:'confetti', sfx:'confetti'}, {anim:{id:'f', a:'jump', t:600}, wait:700}, {stamp:'진출 성공', tone:'blue', big:true, wait:1300}]
        : [{bg:'airport'}, {fx:'rain'}, add([F(c, 250, {face:'c', dir:-1}), {id:'bg1', prop:'bag', x:262, y:118}]), {move:[{id:'f', x:100, t:1800}, {id:'bg1', x:112, t:1800}], wait:1800}, {stamp:'철수', tone:'ink', big:true, wait:1200}];
    }
    if (id === 'wb2' && c.flags.wb === 'busted') return [{bg:'press'}, add([{id:'rp', who:'reporter', name:'기자', x:170, dir:-1}, F(c, 90, {face:'c'})]), {fx:'flash'}, {wait:200}, {fx:'flash'}, {wait:200}, {fx:'flash'}, {stamp:'거짓 해명', tone:'red', big:true, wait:1200}];
    return null;
  }
  return {start, firstMoney, ending, clip, after, nem, F, CF, E, add};
})();
