'use strict';
/* =====================================================================
   UI / CHRONICLE — 엔딩 「창업 연대기」
   회사가 남긴 기록(c.story · c.history · 사람 · 경쟁사)을 장(章)으로 나눠
   다큐멘터리 문체로 엮습니다. 문장 변주는 시드로 고르므로 다시 봐도 같습니다.
   ===================================================================== */
const Chron = (() => {
  const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
  const vp = (c, key, arr) => arr[hash(c.seed + '|' + c.name + '|' + key) % arr.length];
  const ko = (w, p) => josa(w, p);
  const yy = m => yearOf(m), mm = m => monOf(m);

  /* ---------- 장 나누기 ---------- */
  /* 한 기록이 장 제목이 될 수 있는 후보들 (구체적인 것 먼저) */
  const KIND_PRI = {cofounder:6, board:6, glory:6, turn:5, money:4, exit:4, growth:4, office:3, rival:3, crisis:2, people:2, life:1, proj:0};
  function titleCands(s){
    const t = String(s.t);
    switch (s.k){
      case 'turn': return t === 'pmf' ? ['시장이 대답하다', '고객이 먼저 찾아오다'] : /틀/.test(t) ? ['방향을 틀다'] : ['고집'];
      case 'money': {
        if (t.startsWith('round:')){ const R = ROUNDS.find(x => x.id === t.split(':')[1]); return R ? [R.name, '투자자의 방'] : ['투자자의 방']; }
        return s.tone === 'bad' ? ['닫힌 문들', '아무도 투자하지 않았다'] : /엔젤/.test(t) ? ['첫 투자자'] : ['돈을 구하러', '숨을 돌리다'];
      }
      case 'office': return OFFICES[+t] ? [josa(OFFICES[+t].name, '으로/로'), '이사하는 날'] : ['이사하는 날'];
      case 'glory': return t === 'm5' ? ['유니콘'] : ['이름이 알려지다', '박수 소리'];
      case 'growth': return {m1:['첫 1,000만원'], m3:['첫 흑자'], m4:['연 매출 100억'], m6:['연 매출 1,000억']}[t] || (/해외/.test(t) ? ['국경을 넘다'] : /대기업|본계약|은행|병원/.test(t) ? ['큰 계약'] : ['올라타다', '곡선이 꺾이다']);
      case 'exit': return ['팔지 않는다', '거절의 이유'];
      case 'rival': return /숙적/.test(t) ? (/귀환|돌아왔/.test(t) ? ['숙적의 귀환', '또 그 사람'] : /손잡/.test(t) ? ['적과의 동침'] : /맞받아|맞대결/.test(t) ? ['맞대결', '객석의 박수'] : ['숙적', '그 사람']) : /가격 전쟁/.test(t) ? ['가격 전쟁'] : /대기업/.test(t) ? ['대기업이 온다'] : /문을 닫|철수|팔려/.test(t) ? ['경쟁자의 퇴장', '한 곳이 사라지다'] : /인수했다/.test(t) ? ['어제의 적'] : ['싸움', '같은 시장의 사람들'];
      case 'cofounder': return /떠났다|떠나/.test(t) ? ['혼자 남다', '빈 책상'] : /부딪/.test(t) ? ['균열'] : ['둘이서', '함께 버틴 시간'];
      case 'board': return /해임|표 대결/.test(t) ? ['표 대결'] : ['이사회실'];
      case 'crisis': return /내보냈다/.test(t) ? ['가장 긴 하루'] : ['가장 긴 밤', '버티는 법'];
      case 'life': return /쓰러/.test(t) ? ['쓰러지다', '몸이 먼저 알았다'] : /어머니/.test(t) ? ['병실'] : ['보이지 않는 비용', '대표라는 자리'];
      case 'people': return /팀장/.test(t) ? ['팀장'] : /떠났|옮겼/.test(t) ? ['떠나는 사람, 남는 사람'] : ['사람들'];
      case 'proj': return ['만드는 사람들', '출시'];
    }
    return [];
  }
  function chapterTitle(c, items, idx, used){
    const ranked = items.slice().sort((a, b) => (b.w * 10 + (KIND_PRI[b.k] || 0)) - (a.w * 10 + (KIND_PRI[a.k] || 0)) || b.m - a.m);
    if (idx === 0 && !ranked.some(s => s.w >= 3)){ const t = vp(c, 'ch0', ['원룸에서', '첫 번째 책상', '시작']); used.add(t); return t; }
    for (const s of ranked) for (const t of titleCands(s)) if (!used.has(t)){ used.add(t); return t; }
    const t = vp(c, 'chx' + idx, ['그해', '계속되는 날들', '버티는 시간', '다음 장']); const u = used.has(t) ? t + ' ' + (idx + 1) : t; used.add(u); return u;
  }
  function chapters(c){
    const end = c.over ? c.over.month : c.month;
    const st = c.story.filter(s => s.m <= end);
    let cuts = [...new Set(st.filter(s => s.w >= 2).map(s => s.m))].sort((a, b) => a - b);
    // 구간: (이전 끝, 끝] — 큰 사건이 그 장의 절정
    let segs = []; let from = 1;
    for (const m of cuts){ if (m >= end) break; segs.push([from, m]); from = m + 1; }
    segs.push([from, end]);
    // 너무 짧은 장은 다음 장과 합친다 (8개월 미만)
    const merged = [];
    for (const s of segs){
      const last = merged[merged.length - 1];
      if (last && last[1] - last[0] + 1 < 8) last[1] = s[1]; else merged.push(s.slice());
    }
    if (merged.length > 1){ const l = merged[merged.length - 1]; if (l[1] - l[0] + 1 < 5){ merged.pop(); merged[merged.length - 1][1] = l[1]; } }
    // 많으면 가장 짧은 이웃끼리 합쳐 다섯 장까지
    while (merged.length > 5){
      let bi = 0, bl = Infinity;
      for (let i = 0; i < merged.length - 1; i++){ const len = merged[i + 1][1] - merged[i][0]; if (len < bl){ bl = len; bi = i; } }
      merged[bi][1] = merged[bi + 1][1]; merged.splice(bi + 1, 1);
    }
    // 사건이 하나도 없으면 해마다 한 장 (최대 세 장)
    if (merged.length === 1 && end > 24){
      const n = Math.min(3, Math.ceil(end / 24)), len = Math.ceil(end / n); merged.length = 0;
      for (let i = 0; i < n; i++) merged.push([i * len + 1, Math.min(end, (i + 1) * len)]);
    }
    const used = new Set();
    return merged.map(([a, b], i) => {
      const items = st.filter(s => s.m >= a && s.m <= b);
      return {no:i + 1, a, b, items, title:chapterTitle(c, items, i, used)};
    });
  }
  /* 장 안의 문장들: 시간 표지 + 기록 문장 */
  function chapterText(c, ch, seen){
    const items = ch.items.slice();
    // 중요한 것부터 고르되 제품 출시 소식은 장마다 둘까지
    // 같은 문장이 되풀이되는 사건(과로로 쓰러짐 등)은 처음 한 번만 적는다
    let proj = 0; const pick = [];
    for (const s of items.slice().sort((x, y) => y.w - x.w || x.m - y.m)){
      const line = storyLine(c, s); if (seen.has(line)) continue;
      if (s.k === 'proj' && ++proj > 2) continue;
      if (pick.length >= 7) break;
      pick.push(s); seen.add(line);
    }
    pick.sort((x, y) => x.m - y.m);
    const out = []; let prev = 0;
    for (const s of pick){
      let lead;
      if (!prev) lead = `${yy(s.m)}년 ${mm(s.m)}월,`;
      else if (s.m === prev) lead = vp(c, 'same' + s.m + s.k, ['같은 달,', '그 무렵', '같은 달에는']);
      else if (s.m - prev >= 6) lead = `${s.m - prev}개월 뒤,`;
      else if (yy(s.m) !== yy(prev)) lead = `${yy(s.m)}년 ${mm(s.m)}월,`;
      else lead = `${mm(s.m)}월,`;
      prev = s.m;
      out.push({lead, text:storyLine(c, s), w:s.w, tone:s.tone});
    }
    return out;
  }
  function hAt(c, m){ const h = c.history; for (let i = h.length - 1; i >= 0; i--) if (h[i].month <= m) return h[i]; return null; }
  function chapterNumbers(c, ch){
    const a = hAt(c, ch.a - 1) || {mrr:0, customers:0}, b = hAt(c, ch.b);
    if (!b) return '';
    const U = c.I.unit;
    return `이 시기 월 매출은 ${won(a.mrr)}에서 ${ko(won(b.mrr), '으로/로')}, ${ko(c.I.who, '은/는')} ${num(a.customers)}${U}에서 ${ko(num(b.customers) + U, '으로/로')} ${b.customers >= a.customers ? '늘었다' : '줄었다'}.`;
  }

  /* ---------- 처음과 끝 ---------- */
  const BG_PHRASE = {dev:'개발자 출신의', sales:'영업으로 잔뼈가 굵은', consult:'컨설팅 회사를 막 나온', student:'대학 4학년이던', serial:'회사를 한 번 팔아 본'};
  function prologue(c){
    const f = c.founderName, cf = c.cofounder, O = OFFICES[0];
    const cash0 = Math.round(START_CASH * DIFFS[c.diff].cash * BACKGROUNDS[c.bg].cash);
    let s = `${BG_PHRASE[c.bg] ? BG_PHRASE[c.bg] + ' ' : ''}${ko(f, '은/는')} ${yy(1)}년 ${mm(1)}월, ${c.I.name} 회사 「${c.name}」${ko(c.name, '을/를').slice(c.name.length)} 세웠다. `;
    s += `첫 사무실은 ${ko(O.name, '이었다/였다')}. `;
    if (cf) s += `곁에는 ${ROLES[cf.role].label} ${ko(cf.name, '이/가')} 있었다. 두 사람은 지분을 ${pct(1 - COFOUNDERS[c.cof].equity, 0)}와 ${pct(COFOUNDERS[c.cof].equity, 0)}로 나눴다.`;
    else s += vp(c, 'solo', ['공동창업자는 없었다. 모든 결정은 혼자의 몫이었다.', '혼자였다. 처음 몇 달은 책상도 하나면 충분했다.']);
    s += ` 자본금은 ${won(cash0)}이었다.`;
    return s;
  }
  function headline(c){
    const o = c.over, n = c.name;
    switch (o.kind){
      case 'ipo': return {k:'상장', t:`${n}, 증권거래소 상장`, d:`시가총액 ${won(o.val)}. 창업 ${o.month}개월 만이다.`, tone:'gold'};
      case 'mna': return {k:'매각', t:`${n}, ${ko(o.buyer, '이/가')} ${won(o.price)}에 인수`, d:`${c.founderName} 대표 몫은 ${won(o.payout)}. 창업 ${o.month}개월 만의 결말이다.`, tone:'gold'};
      case 'time': return {k:'10년', t:`${n}, 창업 10년`, d:`상장도 매각도 하지 않은 채 열 번째 해를 마감했다. 월 매출 ${won(c.mrr)}.`, tone:'blue'};
      case 'bankrupt': return {k:'폐업', t:`${n}, 창업 ${o.month}개월 만에 문을 닫다`, d:`마지막 달 월 매출 ${won(c.history.length ? c.history[c.history.length - 1].mrr : 0)}. 현금도, 빌릴 곳도 남지 않았다.`, tone:'ink'};
      case 'ousted': return o.resigned
        ? {k:'퇴임', t:`${c.founderName} 대표, ${n}에서 물러나다`, d:`이사회와 싸우는 대신 스스로 내려왔다. 지분 ${pct(o.pct)}는 그대로다.`, tone:'ink'}
        : {k:'해임', t:`${c.founderName} 대표, ${n}에서 해임`, d:`직접 세운 회사의 이사회 표 대결에서 졌다.`, tone:'ink'};
    }
    return {k:'끝', t:n, d:'', tone:'ink'};
  }
  function finale(c){
    const o = c.over, f = c.founderName, n = c.name, when = `${yy(o.month)}년 ${mm(o.month)}월`;
    switch (o.kind){
      case 'ipo': return `${when}, ${ko(n, '은/는')} 증권거래소에 이름을 올렸다. 시가총액은 ${won(o.val)}. ${f} 대표의 지분 ${pct(o.pct)}는 ${won(o.founderValue)}가 됐다. ` +
        vp(c, 'ipo', ['상장 기념식에서 대표는 원룸 시절 이야기를 꺼냈다. 그때 있던 사람 중 몇은 그 자리에 없었다.', '종을 치고 내려온 대표는 직원들과 사진을 찍었다. 사진 속 사람은 처음보다 백 배쯤 많았다.']);
      case 'mna': return `${when}, ${ko(n, '은/는')} ${o.hostile ? '적대적 인수 끝에 ' : ''}${o.rival ? '경쟁사 ' : ''}${o.buyer}의 일부가 됐다. 인수가는 ${won(o.price)}. 우선 청산권과 지분을 정산하고 ${f} 대표에게 돌아간 몫은 ${won(o.payout)}였다. ` +
        vp(c, 'mna', ['계약서에 서명한 날 저녁, 대표는 혼자 첫 사무실 앞을 걸었다.', '마지막 전체 회의에서 대표는 짧게 말했다. "여기까지 와 줘서 고맙습니다."']);
      case 'time': {
        const L = c.last, prof = L && L.ebitda > 0;
        return `창업 10년. ${ko(n, '은/는')} ${c.headcount}명이 일하는 회사가 됐다. 월 매출 ${won(c.mrr)}, ${prof ? `매달 ${won(L.ebitda)}의 영업이익을 낸다` : `아직 적자다 (월 ${won(L ? -L.net : 0)})`}. ` +
          vp(c, 'time', ['상장도 매각도 없었지만, 회사는 여전히 매달 월급을 주고 있다.', '열 번째 창립 기념일에 대표는 첫 직원에게 감사패를 건넸다.']);
      }
      case 'bankrupt': return `${when}, 통장 잔고가 바닥났다. 대출 한도도, 팔 자산도 남지 않았다. ${ko(n, '은/는')} 창업 ${o.month}개월 만에 문을 닫았다. ` +
        vp(c, 'bk', ['마지막 날 대표는 남은 직원들의 추천서를 한 장씩 썼다.', '사무실 열쇠를 반납하던 날, 대표는 화이트보드의 로드맵을 끝내 지우지 못했다.']);
      case 'ousted': return o.resigned
        ? `${when}, ${f} 대표는 마지막 전체 메일을 썼다. "이 회사가 저보다 오래 살아남기를 바랍니다." 지분 ${pct(o.pct)}는 남았지만, 책상은 비웠다.`
        : `${when}, 이사회 표 대결이 끝났다. ${f} 대표는 직접 세운 회사에서 해임됐다. 지분 ${pct(o.pct)}는 남았다. 출입증은 그날 저녁 반납했다.`;
    }
    return '';
  }

  /* ---------- 그 후 ---------- */
  const COF_AFTER = {
    dev:['작은 개발 스튜디오를 차렸다', '다른 스타트업의 CTO가 됐다', '오픈소스 프로젝트를 이끌고 있다'],
    sales:['다른 스타트업의 영업 총괄이 됐다', '자기 회사를 차렸다', '투자사 심사역이 됐다'],
    design:['디자인 에이전시를 열었다', '대기업 디자인 조직을 이끌고 있다', '두 번째 회사를 준비 중이다'],
  };
  function epilogue(c){
    const o = c.over, out = [], f = c.founderName, val = o.valNow || c.valuation();
    // 창업자
    let ft;
    if (o.kind === 'bankrupt') ft = vp(c, 'fbk', [`${ko(f, '은/는')} 1년 동안 빚을 갚았다. 그리고 다시 노트북을 열었다.`, `${ko(f, '은/는')} 한동안 다른 회사의 직원으로 일했다. 회사 이름은 아직 이력서 맨 위에 있다.`]);
    else if (o.kind === 'ousted') ft = `${ko(f, '은/는')} 1년 뒤 새 회사를 차렸다. 첫 투자자 중에는 예전 직원이 있었다.`;
    else if (o.kind === 'time') ft = `${ko(f, '은/는')} 지금도 ${c.name}의 대표다. 지분 가치는 ${won(o.founderValue / 0.7)}${c.personal > 0 ? `, 개인 자산은 ${won(c.personal)}` : ''}.`;
    else ft = vp(c, 'fex', [`${ko(f, '은/는')} 엑싯 이후 엔젤 투자자가 됐다. 첫 투자처는 대학생 팀이었다.`, `${ko(f, '은/는')} 1년을 쉬었다. 그리고 두 번째 회사를 차렸다.`, `${ko(f, '은/는')} 창업자들을 위한 작은 펀드를 만들었다.`]) + ` 손에 쥔 것은 ${won(o.wealth)}.`;
    const falls = c.story.filter(s => s.k === 'life' && /쓰러/.test(s.t)).length;
    if (falls >= 2) ft += ` 그동안 과로로 쓰러진 것만 ${falls}번이었다.`;
    else if (c.founder.energy < 25 && o.kind !== 'bankrupt') ft += ' 몸을 회복하는 데만 반년이 걸렸다.';
    out.push({who:f, role:'창업자', text:ft, tone:o.kind === 'bankrupt' || o.kind === 'ousted' ? 'bad' : 'good'});
    // 공동창업자
    const cf = c.cofounder;
    if (cf){
      const h = c.holder('cof'), share = h ? h.shares / c.totalShares() : 0;
      let t;
      if (cf.left) t = `${yy(cf.leftM)}년 ${mm(cf.leftM)}월에 회사를 떠났다. ${cf.amicable ? '웃으며 헤어졌다.' : '마지막 인사는 짧았다.'} 지금은 ${vp(c, 'cofa', COF_AFTER[cf.role] || COF_AFTER.dev)}.`;
      else t = '마지막 날까지 곁에 있었다. ' + ({bankrupt:'문을 닫는 서류에 둘이 함께 서명했다.', mna:`매각 대금을 나눠 받았다. 지분은 ${pct(share)}였다.`, ipo:`상장 날 지분 ${pct(share)}는 ${won(share * o.val)}가 됐다.`, ousted:'대표가 떠난 뒤에도 회사에 남았다.'}[o.kind] || `지분 ${pct(share)}, ${won(share * val)}어치를 지금도 갖고 있다.`);
      out.push({who:cf.name, role:'공동창업자 · ' + ROLES[cf.role].label, text:t, tone:cf.left ? 'bad' : 'good'});
    }
    // 핵심 인재 (남은 사람)
    let lastOne = false;
    for (const t of c.talents.slice().sort((a, b) => b.lvl - a.lvl).slice(0, 3)){
      const yrs = Math.max(1, Math.round((o.month - t.joined) / 12));
      let s = `${yy(t.joined)}년에 합류해 ${yrs}년을 함께했다.`;
      if (o.kind === 'bankrupt'){ s += lastOne ? vp(c, 'talbk' + t.name, [' 지금은 다른 스타트업에서 일한다.', ' 폐업 소식을 듣고 가장 먼저 전화를 걸어 왔다.', ' 대표의 다음 회사에 합류하겠다고 했다.']) : ' 마지막까지 남은 사람 중 하나였다.'; lastOne = true; }
      else if (t.lead) s += ` ${ROLES[t.role].label} 팀장으로 회사에 남았다.`;
      else s += vp(c, 'tal' + t.name + t.joined, [' 지금은 팀을 이끌고 있다.', ' 회사의 첫 번째 사내 강사가 됐다.', ' 스톡옵션으로 집을 샀다는 소문이 있다.', ' 신입 시절의 노트를 아직 책상에 두고 있다.', ' 얼마 전 자기 회사를 차리겠다며 사표를 냈다.', ' 사내에서 가장 오래 일한 사람 중 하나가 됐다.']);
      out.push({who:t.name, role:`${ROLES[t.role].label} · ${TRAITS[t.trait].name}`, text:s, tone:''});
    }
    // 떠난 사람 (눈에 띄는 사람만)
    for (const a of c.alumni.filter(a => a.lvl >= 3 || a.lead).slice(-2)){
      out.push({who:a.name, role:`${ROLES[a.role].label} · 전 직원`, text:`${yy(a.left)}년 ${mm(a.left)}월, ${a.to ? ko(a.to, '으로/로') + ' 옮겼다' : '회사를 떠났다'}. ${a.why === 'poach' || a.to ? '떠나는 날 대표에게 손편지를 남겼다.' : ''}`.trim(), tone:'bad'});
    }
    // 숙적
    const N = c.nem;
    if (N && (N.met || N.comps.length)){
      const A = NEM_ARCH[N.arch], rv = nemRv(c);
      const verb = x => ({bankrupt:'문을 닫자', acquired:'팔려 가자', withdraw:'시장에서 철수하자', ours:`${c.name}에 인수되자`})[x.fate] || '사라지자';
      let t = N.comps.map((x, i) => `${i ? '그 뒤 ' + josa(x.name, '으로/로') + ' 돌아왔지만 ' : ''}${yy(x.m)}년 ${mm(x.m)}월 ${josa(x.name, '이/가')} ${verb(x)} ${A.down[x.fate] || A.down.bankrupt}`).join(' ') + (N.comps.length ? ' ' : '');
      if (rv && rv.alive && rv.entered) t += `${N.comps.length ? '그리고 ' + josa(rv.name, '으로/로') + ' 돌아와 ' : ''}지금도 ${rv.name}의 대표다. `;
      t += `맞대결 전적은 ${N.wins}승 ${N.losses}패. `;
      const L = A.lines[o.kind]; if (L) t += `${c.name}의 마지막 소식을 듣고 남긴 말: "${L[0]}"`;
      out.push({who:N.name, role:'숙적 · ' + A.title, text:t.trim(), tone:'nem'});
    }
    // 경쟁사
    for (const rv of c.rivals.filter(r => r.entered)){
      let t;
      if (!rv.alive){
        const when = rv.fateM ? `${yy(rv.fateM)}년 ${mm(rv.fateM)}월` : '';
        t = {bankrupt:`${when} 문을 닫았다.`, acquired:`${when} ${rv.by || '대기업'}에 팔렸다.`, withdraw:`${when} 시장에서 철수했다.`, ours:`${when} ${c.name}에 인수됐다.`}[rv.fate] || '시장을 떠났다.';
      } else {
        const ratio = rv.cust / Math.max(1, c.customers), top = c.rivals.every(x => x === rv || !x.alive || x.cust <= rv.cust);
        t = ratio > 1.2 ? (top ? `여전히 시장 1위다. 고객 수는 ${c.name}의 ${ratio.toFixed(1)}배.` : `지금도 ${c.name}보다 크다. 고객 수는 ${ratio.toFixed(1)}배.`) : ratio < 0.8 ? `아직 버티고 있다. 고객 수는 ${c.name}의 ${pct(ratio, 0)} 수준.` : `지금도 ${ko(c.name, '과/와')} 엎치락뒤치락한다.`;
      }
      const nm = c.nem && (rv.id === c.nem.rid || c.nem.comps.some(x => x.name === rv.name)) && (c.nem.met || !rv.alive);
      out.push({who:rv.name, role:(nm ? '숙적의 회사 · ' : '경쟁사 · ') + RIVAL_TYPES[rv.type].name, text:t, tone:rv.alive ? '' : 'dim'});
    }
    return out;
  }
  function facts(c){
    const o = c.over, p = c.peak;
    return [
      ['운영 기간', `${o.month}개월`], ['최고 월 매출', won(p.mrr)], ['최대 인원', `${p.headcount}명`], ['최고 기업가치', won(p.val)],
      ['누적 투자', c.rounds.length ? `${won(c.totalRaised)} (${c.rounds.length}회)` : '없음'], ['최종 지분', pct(o.pct || c.founderPct())],
      ['창업자 몫', won(o.founderValue || 0)], ['개인 자산', won(c.personal)],
    ].concat(c.nem && (c.nem.met || c.nem.comps.length) ? [['숙적 전적', `${c.nem.wins}승 ${c.nem.losses}패`]] : []);
  }
  function build(c){
    const seen = new Set();
    const chs = chapters(c).map(ch => Object.assign(ch, {lines:chapterText(c, ch, seen), nums:chapterNumbers(c, ch)}));
    return {head:headline(c), prologue:prologue(c), chapters:chs, finale:finale(c), epilogue:epilogue(c), facts:facts(c)};
  }

  /* ---------- 업적 ---------- */
  const ACH = [
    {id:'exit',     n:'첫 엑싯',          d:'상장이나 매각으로 끝낸다',                 icon:'trophy', t:(c, o) => o.kind === 'ipo' || o.kind === 'mna'},
    {id:'ipo',      n:'종이 울렸다',       d:'상장한다',                                 icon:'bell',   t:(c, o) => o.kind === 'ipo'},
    {id:'mna',      n:'좋은 주인',         d:'회사를 매각한다',                           icon:'handshake', t:(c, o) => o.kind === 'mna'},
    {id:'decade',   n:'10년',              d:'120개월을 버틴다',                          icon:'calendar', t:(c, o) => o.kind === 'time'},
    {id:'fail',     n:'실패도 이력',       d:'파산한다',                                  icon:'chartdown', t:(c, o) => o.kind === 'bankrupt'},
    {id:'ousted',   n:'내 회사에서',       d:'이사회에 의해 물러난다',                     icon:'board',  t:(c, o) => o.kind === 'ousted'},
    {id:'unicorn',  n:'유니콘',            d:'기업가치 1조를 넘긴다',                      icon:'gem',    t:c => !!c.milestones.m5},
    {id:'arr100',   n:'연 매출 100억',     d:'ARR 100억을 넘긴다',                         icon:'chartup', t:c => !!c.milestones.m4},
    {id:'pmf12',    n:'빠른 대답',         d:'12개월 안에 PMF를 찾는다',                   icon:'target', t:c => c.milestones.pmf && c.milestones.pmf <= 12},
    {id:'speed',    n:'3년의 기적',        d:'36개월 안에 엑싯한다',                       icon:'bolt',   t:(c, o) => (o.kind === 'ipo' || o.kind === 'mna') && o.month <= 36},
    {id:'boot',     n:'부트스트랩',        d:'외부 투자 없이 흑자를 낸다',                 icon:'coin',   t:c => !!c.milestones.m3 && !c.rounds.length},
    {id:'control',  n:'경영권',            d:'지분 50% 이상을 지킨 채 엑싯한다',           icon:'key',    t:(c, o) => (o.kind === 'ipo' || o.kind === 'mna') && o.pct >= 0.5},
    {id:'together', n:'끝까지 함께',       d:'공동창업자와 3년 넘게 함께 끝까지 간다',     icon:'users',  t:(c, o) => c.cofounder && !c.cofounder.left && o.month >= 36 && o.kind !== 'bankrupt'},
    {id:'solo',     n:'혼자서',            d:'공동창업자 없이 엑싯한다',                   icon:'user',   t:(c, o) => !c.cofounder && (o.kind === 'ipo' || o.kind === 'mna')},
    {id:'edge',     n:'벼랑 끝에서',       d:'런웨이 1개월 아래까지 갔다가 엑싯한다',       icon:'alert',  t:(c, o) => c.flags.minRunway < 1 && (o.kind === 'ipo' || o.kind === 'mna')},
    {id:'rival',    n:'어제의 적',         d:'경쟁사를 인수한다',                          icon:'swords', t:c => c.rivals.some(r => r.fate === 'ours')},
    {id:'hq',       n:'사옥',              d:'본사 사옥으로 이전한다',                     icon:'building', t:c => c.office >= 4},
    {id:'team100',  n:'백 명의 회사',      d:'직원 100명을 넘긴다',                        icon:'users',  t:c => c.peak.headcount >= 100},
    {id:'hard',     n:'역경',              d:'어려움 난이도에서 엑싯한다',                 icon:'shield', t:(c, o) => c.diff === 'hard' && (o.kind === 'ipo' || o.kind === 'mna')},
    {id:'daily',    n:'오늘의 챌린지',     d:'오늘의 챌린지를 끝까지 플레이한다',           icon:'dice',   t:c => !!c.daily},
    {id:'s1000',    n:'1,000점',           d:'한 판에서 1,000점을 넘긴다',                  icon:'star',   t:(c, o) => o.score >= 1000},
    {id:'s10000',   n:'10,000점',          d:'한 판에서 10,000점을 넘긴다',                 icon:'rank',   t:(c, o) => o.score >= 10000},
    {id:'stamp',    n:'결재 완료',         d:'이사회 배틀에서 결정타 세 번 또는 설득 90 이상으로 이긴다',  icon:'board',  t:c => !!c.flags.mtgPerfect},
    {id:'abroad',   n:'바다 건너',         d:'해외 진출에 성공한다',                       icon:'globe',  t:c => !!(c.flags.gx && c.flags.gx.ok)},
    {id:'defend',   n:'백기사',            d:'적대적 인수를 주주총회에서 막아낸다',         icon:'shield', t:c => c.flags.ht === 'done' && !(c.over && c.over.hostile)},
    {id:'prophecy', n:'예언 깨기',         d:'창간호의 비관적인 예언을 뒤집는다',           icon:'star',   t:c => { const P = prophecy(c); return !!P && P.k !== 'star' && prophecyState(c, P) === 'broken'; }},
    {id:'defy',     n:'운명을 거스르다',   d:'출발선 하위 절반의 운명에서 평행우주 상위 10% 안에 든다', icon:'dice', t:(c, o) => { const R = c.fate && fateRow(c.fate, c.diff); return !!R && R.sp > 50 && fatePct(c.fate, c.diff, o.score) >= 90; }},
    {id:'nemdown',  n:'숙적 격파',         d:'숙적의 회사를 문 닫게 하거나 철수시키거나 인수한다', icon:'swords', t:c => !!c.nem && c.nem.comps.some(x => x.fate === 'bankrupt' || x.fate === 'withdraw' || x.fate === 'ours')},
    {id:'nemtruce', n:'적과의 동침',       d:'숙적과 손잡고 대기업에 맞선다',               icon:'handshake', t:c => !!c.nem && !!c.nem.truce},
    {id:'combo2',   n:'환상의 조합',       d:'한 판에서 숨은 조합을 두 개 찾는다',           icon:'star',   t:c => (c.flags.combos || []).length >= 2},
    {id:'all6',     n:'여섯 개의 시장',    d:'여섯 업종 모두에서 엑싯한다',                 icon:'globe',  t:(c, o, recs) => IND_KEYS.every(k => recs.some(r => r.ind === k && (r.kind === 'ipo' || r.kind === 'mna')))},
  ];
  const AKEY = 'founder.ach.v1';
  const achGot = () => Save.ls.get(AKEY) || {};
  function awardAch(c){
    const o = c.over, recs = Save.records(), got = achGot(), fresh = [];
    for (const a of ACH){ let ok = false; try { ok = !!a.t(c, o, recs); } catch (e) {} if (ok && !got[a.id]){ got[a.id] = Date.now(); fresh.push(a); } }
    if (fresh.length) Save.ls.set(AKEY, got);
    return fresh;
  }

  /* ---------- 평행우주 결과 상자 (평행우주 계산이 끝나면 app 이 다시 그린다) ---------- */
  function fateBox(c){
    const o = c.over, F = fateSummary(c);
    if (!F) return Universe.running(c) ? `<div class="fate-box" id="fate-box"><div class="k">평행우주</div><div class="hint">같은 세상의 평행우주 ${num(Universe.N)}개를 계산하는 중…</div></div>` : '<div id="fate-box"></div>';
    const S = F.S, N = S.B, P = v => Math.round(v / N * 100);
    const big = o.kind === 'bankrupt' ? `<div class="v bad">파산 <small>— 평행우주 ${num(S.z)}곳과 같은 결말</small></div>`
      : F.rank ? `<div class="v"><b class="num">${num(F.rank)}</b>번째 <small>상위 ${F.top}</small></div>` : `<div class="v">상위 <b class="num">${F.top}</b></div>`;
    const v = prophVerdict(F.P, F.st);
    return `<div class="fate-box" id="fate-box">
      <div class="k">${c.fate ? `운명 #${String(c.fate).padStart(3, '0')} · ` : ''}평행우주 ${num(N)}개의 당신 중</div>${big}
      ${F.beat != null && o.kind !== 'bankrupt' ? `<div class="hint">평행우주의 ${F.beat}%보다 잘했다</div>` : ''}
      ${stackBar([{v:S.z, c:'#cf3420', t:'파산'}, {v:N - S.z - S.ex, c:'#b9ae97', t:'버팀 · 해임'}, {v:S.ex, c:'#c4870a', t:'상장 · 매각'}])}
      <div class="legend"><span><i style="background:#cf3420"></i>파산 ${P(S.z)}%</span><span><i style="background:#b9ae97"></i>버팀 ${P(N - S.z - S.ex)}%</span><span><i style="background:#c4870a"></i>상장·매각 ${P(S.ex)}%</span></div>
      ${F.P ? `<div class="pv ${F.st}"><span>창간호 예언</span> 「${esc(F.P.t)}」 ${F.P.p}%${v ? ` — <b>${esc(v)}</b>` : ''}</div>` : ''}
      ${F.R ? `<div class="hint">출발선: 운명 ${FATE_N}개 가운데 상위 ${F.R.sp}%</div>` : ''}
    </div>`;
  }

  /* ---------- 화면 ---------- */
  function html(c, ch, extra){
    const o = c.over, H = ch.head;
    const e = extra || {};
    const prol = ch.prologue, first = [...prol][0];
    const F = fateSummary(c);
    let s = `<article class="chron-main">
      <p class="chron-prologue"><span class="dropcap">${esc(first)}</span>${esc(prol.slice(first.length))}</p>`;
    if (F && F.P) s += `<p class="chron-proph"><span class="k">창간호 예언</span>그달 창간호 1면은 이렇게 썼다. 「${esc(F.P.t)}」 ${esc(F.P.s)}</p>`;
    for (const k of ch.chapters){
      s += `<section class="chap"><div class="chap-h"><span class="no">${k.no}장</span><h2>${esc(k.title)}</h2><span class="when num">${ymS(k.a)} – ${ymS(k.b)}</span></div>`;
      if (k.lines.length){
        s += '<p>' + k.lines.map(l => `<span class="${l.w >= 3 ? 'big' : ''} ${l.tone}">${esc(l.lead)} ${esc(l.text)}.</span>`).join(' ') + '</p>';
      } else s += `<p>${esc(vp(c, 'quiet' + k.no, ['기록할 만한 큰일은 없었다. 매달 같은 일을 했고, 숫자는 조금씩 움직였다.', '조용한 시기였다. 사람들은 출근했고, 제품은 조금씩 나아졌다.']))}</p>`;
      if (k.nums) s += `<p class="chap-nums">${esc(k.nums)}</p>`;
      s += '</section>';
    }
    let fin = ch.finale;
    if (F){
      const v = prophVerdict(F.P, F.st);
      if (v) fin += ' ' + v;
      if (o.kind === 'bankrupt') fin += ` 같은 세상의 평행우주 ${num(F.S.B)}개 가운데 ${num(F.S.z)}곳이 같은 길을 걸었다.`;
      else if (F.rank) fin += ` 평행우주 ${num(F.S.B)}개의 ${ko(c.founderName, '이/가')} 걸은 길 가운데 ${num(F.rank)}번째로 좋은 결말이었다.`;
    }
    s += `<section class="chap finale"><div class="chap-h"><span class="no">끝</span><h2>${esc(H.k)}</h2><span class="when num">${ym(o.month)}</span></div><p>${esc(fin)}</p></section>`;
    s += `<section class="after"><h2>그 후</h2><div class="after-list">${ch.epilogue.map(p => `<div class="after-i ${p.tone}"><div class="who">${esc(p.who)}<small>${esc(p.role)}</small></div><p>${esc(p.text)}</p></div>`).join('')}</div></section>`;
    s += '</article>';
    // 옆 기둥: 점수 · 사실 · 그래프 · 업적 · 단추
    const h = c.history;
    let side = `<aside class="chron-side">
      <div class="scorebox ${H.tone}"><div class="k">최종 점수</div><div class="v num">${num(o.score)}</div>
        <div class="s">${e.best ? '<b>개인 최고 기록</b> · ' : ''}${DIFFS[c.diff].name} · 속도 ×${speedMult(o.month).toFixed(2)}</div></div>
      ${fateBox(c)}
      <table class="t facts">${ch.facts.map(([k, v]) => `<tr><td>${k}</td><td class="r num">${v}</td></tr>`).join('')}</table>
      ${(c.cards || []).length ? `<div class="chron-cards"><div class="label">마지막 경영 원칙</div><div class="slots">${c.cards.map(k => `<span class="slot" style="--cc:${CARD_CAT[CARDS[k].cat][1]}">${esc(CARDS[k].name)}</span>`).join('')}${combosOf(c).map(x => `<span class="slot combo">${ic('star', 'sm')}${esc(x.name)}</span>`).join('')}</div></div>` : ''}
      ${h.length > 1 ? `<div class="chart-card" style="--tc:#1f5fae;margin-top:14px"><h3><i></i>월 매출 10년<span class="num">${won(c.peak.mrr)}</span></h3>${lineChart([{v:h.map(x => x.mrr), color:'#1f5fae', w:2.2, fill:true}], {months:h.map(x => x.month), w:420, h:160})}</div>` : ''}
      ${e.fresh && e.fresh.length ? `<div class="newach"><h3>새로 얻은 업적</h3>${e.fresh.map(a => `<div class="ach on">${ic(a.icon)}<div><b>${esc(a.n)}</b><small>${esc(a.d)}</small></div></div>`).join('')}</div>` : ''}
      <div class="online-box" id="online-box"></div>
      <div class="chron-acts">
        ${e.shared ? `<button class="btn primary" data-ui="accept">${ic('swords', 'sm')}같은 회사로 도전하기</button>
        <button class="btn" data-ui="card">${ic('camera', 'sm')}1면 이미지로 저장</button>
        <button class="btn ink" data-ui="title">${ic('pen', 'sm')}내 회사 차리기</button>` : `<button class="btn primary" data-ui="card">${ic('camera', 'sm')}1면 이미지로 저장</button>
        <button class="btn" data-ui="review">${ic('search', 'sm')}회사 둘러보기</button>
        <button class="btn ink" data-ui="title">${ic('pen', 'sm')}새 회사 차리기</button>`}
      </div>
      <p class="hint">시드 <b class="num">${esc(c.seed)}</b> · ${esc(c.I.name)}${c.daily ? ' · 오늘의 챌린지 ' + esc(c.daily) : ''}. 같은 시드로 다시 하면 같은 세상이 펼쳐집니다.</p>
    </aside>`;
    return {main:s, side};
  }

  /* ---------- 신문 1면 카드 (PNG) ---------- */
  function wrap(g, text, maxW){
    const words = String(text).split(' '), lines = []; let cur = '';
    const push = w => {
      if (g.measureText(w).width <= maxW){ lines.push(w); return; }
      let part = ''; for (const ch of w){ if (g.measureText(part + ch).width > maxW){ lines.push(part); part = ch; } else part += ch; } cur = part;
    };
    for (const w of words){
      const t = cur ? cur + ' ' + w : w;
      if (g.measureText(t).width <= maxW) cur = t;
      else { if (cur) lines.push(cur); cur = ''; if (g.measureText(w).width > maxW) push(w); else cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  async function card(c, ch, office){
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), o = c.over, Hd = ch.head;
    const SERIF = "'Noto Serif KR', serif", SANS = "'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif", MONO = "'IBM Plex Mono', monospace";
    const toneCol = {gold:'#c4870a', blue:'#1f5fae', ink:'#1a1814'}[Hd.tone] || '#cf3420';
    // 글꼴이 실제로 필요한 글자를 받아 올 때까지 기다린다 (한글 웹폰트는 글자 범위별로 나뉘어 있음)
    const allText = [Hd.t, Hd.d, Hd.k, ch.prologue, c.name, '파운더 신문 창업 연대기 특별판 최종 점수 창업자 몫 운영 기간 최고 월 매출 누적 투자 월 매출 추이 사진 개월 0123456789,.억만원%×—·', ...ch.facts.flat(), Scene.caption(c).replace(/<[^>]+>/g, '')].join(' ');
    try { await Promise.race([Promise.all([`900 80px ${SERIF}`, `700 40px ${SERIF}`, `500 30px ${SERIF}`, `600 30px ${SANS}`, `400 26px ${SANS}`, `600 30px ${MONO}`].map(f => document.fonts.load(f, allText))), new Promise(r => setTimeout(r, 4000))]); } catch (e) {}
    const P = 64, IW = W - P * 2;
    g.fillStyle = '#f8f3e7'; g.fillRect(0, 0, W, H);
    // 제호
    g.fillStyle = '#cf3420'; g.fillRect(0, 0, W, 16);
    g.fillStyle = '#1a1814'; g.font = `600 22px ${SANS}`; g.textBaseline = 'alphabetic';
    g.textAlign = 'left'; g.fillText(`${ym(o.month)} · 제${o.month}호`, P, 62);
    g.textAlign = 'right'; g.fillText('창업 연대기 특별판', W - P, 62);
    g.textAlign = 'center'; g.font = `900 92px ${SERIF}`; g.fillText('파운더 신문', W / 2, 160);
    g.fillRect(P, 184, IW, 5); g.fillRect(P, 194, IW, 1.5);
    // 꼭지 + 제목
    g.textAlign = 'left';
    g.font = `800 26px ${SANS}`; const kw = g.measureText(Hd.k).width + 32;
    g.fillStyle = toneCol; g.fillRect(P, 228, kw, 44); g.fillStyle = '#fff'; g.fillText(Hd.k, P + 16, 260);
    g.fillStyle = '#1a1814'; g.font = `900 66px ${SERIF}`;
    let y = 352; for (const l of wrap(g, Hd.t, IW).slice(0, 3)){ g.fillText(l, P, y); y += 82; }
    g.fillStyle = '#443e36'; g.font = `500 30px ${SERIF}`;
    y += 2; for (const l of wrap(g, Hd.d, IW).slice(0, 2)){ g.fillText(l, P, y); y += 44; }
    y += 14; g.fillStyle = '#1a1814'; g.fillRect(P, y, IW, 1.5); y += 30;
    // 사진 + 숫자
    const colL = 560, gx = P + colL + 36, gw = IW - colL - 36;
    let py = y;
    if (office){
      const ow = colL, oh = Math.round(office.height / office.width * ow);
      g.fillStyle = '#fff'; g.fillRect(P, py, ow + 12, oh + 12); g.strokeStyle = '#1a1814'; g.lineWidth = 2; g.strokeRect(P, py, ow + 12, oh + 12);
      g.imageSmoothingEnabled = false; g.drawImage(office, P + 6, py + 6, ow, oh);
      py += oh + 12 + 30; g.fillStyle = '#443e36'; g.font = `400 21px ${SANS}`;
      for (const l of wrap(g, Scene.caption(c).replace(/<[^>]+>/g, ''), colL).slice(0, 2)){ g.fillText(l, P, py); py += 30; }
    } else {
      g.fillStyle = '#443e36'; g.font = `500 28px ${SERIF}`;
      for (const l of wrap(g, ch.prologue, colL).slice(0, 8)){ g.fillText(l, P, py + 30); py += 44; }
    }
    // 오른쪽 숫자 기둥
    let ry = y;
    g.fillStyle = toneCol; g.fillRect(gx, ry, gw, 8); ry += 46;
    g.fillStyle = '#443e36'; g.font = `600 24px ${SANS}`; g.fillText('최종 점수', gx, ry); ry += 72;
    g.fillStyle = '#cf3420'; g.font = `600 76px ${MONO}`; g.fillText(num(o.score), gx, ry); ry += 30;
    const rows = [['창업자 몫', won(o.founderValue || 0)], ['운영 기간', `${o.month}개월`], ['최고 월 매출', won(c.peak.mrr)], ['누적 투자', c.rounds.length ? won(c.totalRaised) : '없음']];
    const F = fateSummary(c);
    if (F && o.kind !== 'bankrupt' && (F.rank || F.top)) rows.splice(1, 0, ['평행우주', F.rank ? `${num(F.rank)}번째 / ${num(F.S.B)}` : '상위 ' + F.top]);
    for (const [k, v] of rows){
      ry += 26; g.fillStyle = '#d9cfb8'; g.fillRect(gx, ry, gw, 1.5); ry += 40;
      g.fillStyle = '#443e36'; g.font = `400 23px ${SANS}`; g.fillText(k, gx, ry);
      g.fillStyle = '#1a1814'; g.font = `600 30px ${MONO}`; g.textAlign = 'right'; g.fillText(v, gx + gw, ry); g.textAlign = 'left';
    }
    // 월 매출 그래프
    let cy = Math.max(py, ry) + 40;
    const chH = H - cy - 130;
    if (chH > 120 && c.history.length > 1){
      g.fillStyle = '#1a1814'; g.font = `800 28px ${SERIF}`; g.fillText('월 매출 추이', P, cy); cy += 20;
      const v = c.history.map(x => x.mrr), hi = Math.max(1, ...v), n = v.length;
      const X = i => P + i / (n - 1) * IW, Y = x => cy + chH - 10 - x / hi * (chH - 30);
      g.beginPath(); v.forEach((x, i) => i ? g.lineTo(X(i), Y(x)) : g.moveTo(X(i), Y(x)));
      g.lineTo(X(n - 1), cy + chH - 10); g.lineTo(X(0), cy + chH - 10); g.closePath(); g.fillStyle = 'rgba(31,95,174,.15)'; g.fill();
      g.beginPath(); v.forEach((x, i) => i ? g.lineTo(X(i), Y(x)) : g.moveTo(X(i), Y(x))); g.strokeStyle = '#1f5fae'; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke();
      g.fillStyle = '#1a1814'; g.fillRect(P, cy + chH - 10, IW, 2);
      g.font = `400 20px ${MONO}`; g.fillStyle = '#857c6b';
      g.fillText(ymS(c.history[0].month), P, cy + chH + 18); g.textAlign = 'right'; g.fillText(ymS(c.history[n - 1].month), W - P, cy + chH + 18);
      g.fillStyle = '#1f5fae'; g.font = `600 24px ${MONO}`; g.fillText(won(hi), W - P, cy + 14); g.textAlign = 'left';
    }
    // 바닥글
    g.fillStyle = '#1a1814'; g.fillRect(P, H - 86, IW, 1.5);
    g.font = `400 21px ${SANS}`; g.fillStyle = '#443e36';
    g.fillText(`${c.I.name} · ${DIFFS[c.diff].name} · 시드 ${c.seed}${c.daily ? ' · 오늘의 챌린지' : ''}`, P, H - 48);
    g.textAlign = 'right'; g.fillText('nupar.github.io/founder', W - P, H - 48); g.textAlign = 'left';
    g.fillStyle = '#cf3420'; g.fillRect(0, H - 16, W, 16);
    return cv;
  }
  async function saveCard(c, ch, office){
    const cv = await card(c, ch, office);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const fname = `파운더_${c.name}_${o2s(c.over.kind)}.png`;
    const file = typeof File === 'function' ? new File([blob], fname, {type:'image/png'}) : null;
    // 휴대폰은 공유 시트(사진 저장 · 메신저)가 더 편하다
    if (file && navigator.canShare && navigator.canShare({files:[file]}) && matchMedia('(pointer:coarse)').matches){
      try { await navigator.share({files:[file], title:`${c.name} — 창업 연대기`}); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return 'saved';
  }
  const o2s = k => ({ipo:'상장', mna:'매각', time:'10년', bankrupt:'폐업', ousted:'퇴임'})[k] || k;

  return {build, html, awardAch, achGot, ACH, card, saveCard, fateBox};
})();
