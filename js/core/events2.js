'use strict';
/* =====================================================================
   CORE / EVENTS — (2/2: 공동창업자 · 창업자의 삶 · 인재 · 경쟁사 · 이사회 · 거시)
   ===================================================================== */
const cofLabel = c => c.cofounder ? `공동창업자 ${c.cofounder.name}` : '공동창업자';
function cofDepart(c, amicable){
  const cf = c.cofounder, h = c.holder('cof'), keep = cofVested(c);
  h.shares *= keep; cf.left = true; cf.leftM = c.month; cf.amicable = !!amicable; cf.kept = keep;
  h.name = `${cf.name} (전 공동창업자)`;
  c.morale -= amicable ? 2 : 6;
  c.log(`공동창업자 ${cf.name} 퇴사`, true);
  story(c, 'cofounder', amicable
    ? `공동창업자 ${josa(cf.name, '이/가')} 새 길을 찾아 떠났다. 마지막 날, 둘은 처음 계약서를 쓴 원룸 앞에서 사진을 찍었다`
    : `공동창업자 ${josa(cf.name, '이/가')} 회사를 떠났다. 함께 원룸을 구했던 사람이었다`, 3, amicable ? '' : 'bad');
}
function founderGivesShares(c, pctOfCompany, toId){
  const f = c.holder('founder'), sh = c.totalShares() * pctOfCompany / 100;
  if (f.shares <= sh) return false;
  f.shares -= sh;
  if (toId === 'investors'){
    const inv = c.holders.filter(h => h.type === 'investor' && h.shares > 0); let tot = 0; for (const h of inv) tot += h.shares;
    for (const h of inv) h.shares += sh * h.shares / tot;
  } else c.holder(toId).shares += sh;
  return true;
}

defEvents([
  /* ================= 공동창업자 ================= */
  {id:'cofVision', cat:'cofounder', icon:'users', tone:'gold',
    w:c => c.cofActive && c.month > 6 ? 0.8 : 0,
    title:'공동창업자와의 갈등',
    text:c => {
      const t = {dev:'"지금 기능을 더 얹으면 다 무너져. 석 달은 기술부채부터 갚자."', sales:'"제품 다듬는 건 그만하고 지금 팔 수 있는 걸 팔자."', design:'"이대로는 아무도 안 써. 첫 화면부터 다시 만들자."'}[c.cofounder.role];
      return `${esc(cofLabel(c))}이(가) 회의실 문을 닫았습니다.<br>${t}`;
    },
    choices:c => {
      const cf = c.cofounder;
      const follow = {
        dev:{desc:'유지보수 비중 60%로 · 품질 +4 · 관계 +10', run:() => { c.maintPct = Math.max(c.maintPct, 60); c.quality += 4; cf.rel += 10; return '석 달 동안 부채를 갚기로 했습니다.'; }},
        sales:{desc:'3개월간 영업 성과 +20% · 품질 -3 · 관계 +10', run:() => { addMod(c, 'salesMult', 1.2, 3); c.quality -= 3; cf.rel += 10; return '팔 수 있는 것부터 팔기로 했습니다.'; }},
        design:{desc:'PMF +6 · 로드맵 -30pt · 관계 +10', run:() => { c.pmf = Math.min(100, c.pmf + 6); roadmapHit(c, 30); cf.rel += 10; return '첫 화면을 다시 그리기로 했습니다.'; }},
      }[cf.role];
      return [
        {label:'공동창업자의 의견을 따른다', desc:follow.desc, run:follow.run},
        {label:'내 판단대로 간다', desc:'관계 -15', run:() => { cf.rel -= 15; cf.fights++; if (cf.fights >= 2) story(c, 'cofounder', `${josa(cf.name, '와/과')} 또 부딪쳤다. 회의실 문 닫히는 소리가 잦아졌다`, 1, 'bad'); return '문이 조금 세게 닫혔습니다.'; }},
        {label:'밤새 이야기한다', desc:'체력 -12 · 관계 +4', run:() => { c.founder.energy -= 12; cf.rel += 4; return '새벽 네 시, 편의점 앞에서 결론을 냈습니다. 반반씩 양보하기로.'; }},
      ];
    }},
  {id:'cofBurnout', cat:'cofounder', icon:'tired', tone:'bad', bad:true,
    w:c => c.cofActive && c.cofounder.out <= 0 && (c.crunch === 2 || c.cofounder.rel < 55) && c.month > 8 ? 0.9 : 0,
    title:'공동창업자의 번아웃',
    text:c => `${esc(cofLabel(c))}의 얼굴이 많이 상했습니다. 요즘 말수가 부쩍 줄었습니다.`,
    choices:c => [
      {label:'두 달 쉬게 한다', desc:'2개월간 공동창업자 부재 · 관계 +12', run:() => { c.cofounder.out = 2; c.cofounder.rel += 12; return '"고마워." 짧은 메시지가 왔습니다.'; }},
      {label:'조금만 더 버텨달라', desc:'관계 -12', run:() => { c.cofounder.rel -= 12; return '대답이 없었습니다.'; }},
    ]},
  {id:'cofHero', cat:'cofounder', icon:'star', tone:'good',
    w:c => c.cofActive && c.cofounder.out <= 0 && c.cofounder.rel >= 60 && c.month > 4 ? 0.6 : 0,
    title:'공동창업자의 한 방',
    text:c => {
      const cf = c.cofounder;
      return {dev:`${esc(cf.name)}이(가) 주말 내내 핵심 모듈을 갈아엎었습니다. <b>품질 +6, 기술부채 -10</b>`,
        sales:`${esc(cf.name)}이(가) 업계 선배를 설득해 대형 고객 여럿을 데려왔습니다. <b>+${num(Math.round(c.I.salesRate * 8))}${U(c)}</b>`,
        design:`${esc(cf.name)}이(가) 다시 그린 첫 화면이 반응을 뒤집었습니다. <b>브랜드 +5, PMF +6</b>`}[cf.role];
    },
    now:c => {
      const cf = c.cofounder; cf.hero++; cf.rel += 3;
      if (cf.role === 'dev'){ c.quality += 6; c.debt -= 10; }
      else if (cf.role === 'sales') c.customers += Math.round(c.I.salesRate * 8);
      else { c.brand += 5; c.pmf = Math.min(100, c.pmf + 6); }
      if (cf.hero === 1) story(c, 'cofounder', {dev:`공동창업자 ${josa(cf.name, '이/가')} 주말 내내 핵심 코드를 다시 짰다`, sales:`공동창업자 ${josa(cf.name, '이/가')} 발로 뛰어 첫 큰 고객들을 데려왔다`, design:`공동창업자 ${josa(cf.name, '이/가')} 다시 그린 화면이 모든 것을 바꿨다`}[cf.role], 2, 'good');
      return ''; }},
  {id:'cofLeave', cat:'cofounder', icon:'door', tone:'bad', w:() => 0,
    title:'공동창업자의 결심',
    text:c => `${esc(cofLabel(c))}이(가) 할 말이 있다고 합니다.<br>"나… 그만할게. 우리 이제 같은 회사를 보고 있지 않은 것 같아."<br><small>지금 떠나면 베스팅된 지분 ${pct(cofVested(c), 0)}만 가져갑니다.</small>`,
    choices:c => {
      const ch = [];
      if (c.founderPct() > 0.12) ch.push({label:'내 지분 3%를 내밀며 붙잡는다', desc:'창업자 지분 -3% · 관계 50으로', run:() => { founderGivesShares(c, 3, 'cof'); c.cofounder.rel = 50; story(c, 'cofounder', `떠나려는 ${josa(c.cofounder.name, '을/를')} 지분을 내밀며 붙잡았다`, 2); return '한참 말이 없던 공동창업자가 고개를 끄덕였습니다.'; }});
      ch.push({label:'보내준다', desc:'공동창업자 퇴사 · 미베스팅 지분 회수 · 사기 -6', run:() => { cofDepart(c, false); return '짐 상자 하나를 들고 문을 나섰습니다.'; }});
      return ch;
    }},
  {id:'cofOffer', cat:'cofounder', icon:'building', tone:'gold',
    w:c => c.cofActive && c.month > 30 && c.cofounder.rel > 50 && !c.flags.cofOffer ? 0.35 : 0,
    title:'공동창업자에게 온 제안',
    text:c => `빅테크가 ${esc(cofLabel(c))}에게 임원 자리를 제안했습니다. 공동창업자는 당신의 생각을 먼저 묻습니다.`,
    choices:c => [
      {label:'남아달라고 한다', desc:'창업자 지분 1%를 넘김 · 관계 +10', run:() => { c.flags.cofOffer = 1; founderGivesShares(c, 1, 'cof'); c.cofounder.rel += 10; return '"끝까지 가보자." 공동창업자가 웃었습니다.'; }},
      {label:'축하하며 보내준다', desc:'공동창업자 퇴사 (좋은 이별)', run:() => { c.flags.cofOffer = 1; cofDepart(c, true); return '송별회는 늦게까지 이어졌습니다.'; }},
    ]},

  /* ================= 창업자의 삶 ================= */
  {id:'family', cat:'life', icon:'heart', tone:'bad', bad:true,
    w:c => c.month > 10 && !c.flags.family ? 0.45 : 0,
    title:'어머니의 입원',
    text:() => '새벽에 전화가 왔습니다. 어머니가 쓰러지셔서 병원에 계신다고 합니다.',
    choices:c => [
      {label:'한 달 곁을 지킨다', desc:'1개월간 개발·영업 -10% · 체력 +8', run:() => { c.flags.family = 1; addMod(c, 'devMult', 0.9, 1); addMod(c, 'salesMult', 0.9, 1); c.founder.energy += 8; story(c, 'life', '어머니가 입원하셨을 때, 한 달 동안 회사를 팀에게 맡기고 병실을 지켰다', 2); return '팀이 생각보다 잘 버텨주었습니다.'; }},
      {label:'병실에서 일한다', desc:'체력 -15', run:() => { c.flags.family = 2; c.founder.energy -= 15; story(c, 'life', '어머니가 입원하신 병원 복도에서도 노트북을 덮지 못했다', 2); return '보조 침대 위에서 투자자 메일에 답장을 썼습니다.'; }},
    ]},
  {id:'collapse', cat:'life', icon:'pulse', tone:'bad', w:() => 0,
    title:'창업자 쓰러짐',
    text:() => '회의 도중 눈앞이 하얘졌습니다. 정신을 차려 보니 응급실이었습니다. 과로라고 합니다.',
    now:c => { c.founder.energy = 45; c.flags.collapsed = (c.flags.collapsed || 0) + 1; addMod(c, 'devMult', 0.85, 1); addMod(c, 'salesMult', 0.85, 1); c.board.conf -= 6;
      story(c, 'life', '창업자가 과로로 쓰러져 응급실에 실려 갔다', 3, 'bad'); return ''; }},
  {id:'mentorCall', cat:'life', icon:'phone', tone:'good',
    w:c => c.founder.energy < 50 && c.month > 6 ? 0.5 : 0,
    title:'선배 창업자의 전화',
    text:() => '10년 먼저 길을 간 선배가 전화를 걸어왔습니다. "다들 그 시기를 지나. 밥은 먹고 다니냐?" <b>체력 +12</b>',
    now:c => { c.founder.energy += 12; c.founder.rep += 1; return ''; }},
  {id:'wedding', cat:'life', icon:'heart', tone:'gold',
    w:c => c.month > 4 && !c.flags.wedding ? 0.3 : 0,
    title:'오랜 친구의 결혼식',
    text:() => '대학 동기가 결혼식 축사를 부탁했습니다. 하필 투자자 미팅과 같은 날입니다.',
    choices:c => [
      {label:'결혼식에 간다', desc:'체력 +8 · 이사회 신뢰 -2', run:() => { c.flags.wedding = 1; c.founder.energy += 8; c.board.conf -= 2; return '오랜만에 크게 웃었습니다.'; }},
      {label:'미팅에 간다', desc:'체력 -4 · 이사회 신뢰 +2', run:() => { c.flags.wedding = 2; c.founder.energy -= 4; c.board.conf += 2; story(c, 'life', '친구의 결혼식 대신 투자자 미팅에 갔다', 1); return '축의금만 계좌로 보냈습니다.'; }},
    ]},
  {id:'insomnia', cat:'life', icon:'moon', tone:'bad', bad:true,
    w:c => c.founder.energy < 35 ? 0.9 : 0,
    title:'잠들지 못하는 밤',
    text:() => '새벽 세 시. 런웨이 계산을 세 번째 다시 하고 있습니다.',
    choices:c => [
      {label:'상담을 받는다', desc:'비용 300만 · 체력 +15', run:() => { c.cash -= 3e6; c.founder.energy += 15; return '말하고 나니 조금 가벼워졌습니다.'; }},
      {label:'버틴다', desc:'체력 -8', run:() => { c.founder.energy -= 8; return '커피가 늘었습니다.'; }},
    ]},
  {id:'alumniCall', cat:'people', icon:'user', tone:'gold',
    w:c => c.month > 10 && c.talents.length < c.slots ? 0.5 : 0,
    init:(c, r) => ({t:makeTalent(c, r, {trait:'steady', lvl:3, origin:'옛 동료'})}),
    title:'옛 동료의 연락',
    text:(c, d) => `전 직장 동료 <b>${esc(d.t.name)}</b>(${ROLES[d.t.role].label}, 레벨 ${d.t.lvl})이 "너랑 다시 일해보고 싶다"고 연락해 왔습니다.`,
    choices:(c, d) => [
      {label:'함께하자고 한다', desc:`사이닝 ${won(talentSigning(d.t))} · 월 ${won(d.t.salary)}${d.t.equity ? ` · 지분 ${d.t.equity}%` : ''}`, run:() => { if (c.talents.length >= c.slots) return '핵심 인재 자리가 꽉 찼습니다.'; hireTalent(c, d.t); return `${d.t.name}이(가) 합류했습니다.`; }},
      {label:'지금은 어렵다', desc:'변화 없음', run:() => '나중에 꼭 같이 하자고 했습니다.'},
    ]},
  {id:'editTwist', cat:'founder', icon:'video', tone:'bad', bad:true,
    w:c => c.founder.rep >= 40 && c.month > 12 ? 0.4 : 0,
    title:'악마의 편집',
    text:() => '예능 프로그램에 짧게 출연했는데, 편집 탓에 "직원 갈아 넣는 사장"처럼 비쳤습니다.',
    choices:c => [
      {label:'정정 보도를 요청한다', desc:'평판 -2 · 체력 -4', run:() => { c.founder.rep -= 2; c.founder.energy -= 4; return '정정 보도가 작게 실렸습니다.'; }},
      {label:'웃어넘긴다', desc:'평판 -6 · 브랜드 +2', run:() => { c.founder.rep -= 6; c.brand += 2; return '덕분에 이름은 알려졌습니다.'; }},
    ]},

  /* ================= 핵심 인재 ================= */
  {id:'talentEquity', cat:'people', icon:'coin', tone:'gold',
    w:c => c.talents.some(t => t.trait === 'hustler' && c.month - t.joined >= 12 && c.month - t.ask >= 12) ? 1.2 : 0,
    init:c => ({tid:c.talents.find(t => t.trait === 'hustler' && c.month - t.joined >= 12 && c.month - t.ask >= 12).id}),
    title:'야망가의 요구',
    text:(c, d) => { const t = findT(c, d.tid); return `<b>${esc(t.name)}</b>이(가) 연봉 협상 자리에 계산기를 들고 왔습니다. "제 몫이 이것밖에 안 된다고 생각하지 않습니다."`; },
    choices:(c, d) => { const t = findT(c, d.tid); return [
      {label:'지분 0.5%를 준다', desc:'충성도 +30', run:() => { t.ask = c.month; c.grantEquity(t.name, 'talent', 0.5); t.equity += 0.5; t.loyal += 30; return '악수가 길었습니다.'; }},
      {label:'연봉 20% 인상', desc:`월 ${won(t.salary * 0.2)} 추가 · 충성도 +15`, run:() => { t.ask = c.month; t.salary = Math.round(t.salary * 1.2 / 1e5) * 1e5; t.loyal += 15; return '일단 만족한 표정입니다.'; }},
      {label:'거절한다', desc:'충성도 -30', run:() => { t.ask = c.month; t.loyal -= 30; return '표정이 굳었습니다.'; }},
    ]; }},
  {id:'talentClash', cat:'people', icon:'swords', tone:'bad', bad:true,
    w:c => c.talents.length >= 2 ? 0.6 : 0,
    init:(c, r) => { const ts = shuffle(r, c.talents.slice()); return {a:ts[0].id, b:ts[1].id}; },
    title:'핵심 인재 간의 충돌',
    text:(c, d) => { const a = findT(c, d.a), b = findT(c, d.b); return `<b>${esc(a.name)}</b>(${ROLES[a.role].label})과 <b>${esc(b.name)}</b>(${ROLES[b.role].label})이 회의 중 언성을 높였습니다. 서로 상대가 일을 망치고 있다고 합니다.`; },
    choices:(c, d) => { const a = findT(c, d.a), b = findT(c, d.b); return [
      {label:`${a.name}의 손을 든다`, desc:`${a.name} 충성도 +10 · ${b.name} -25`, run:() => { a.loyal += 10; b.loyal -= 25; return `${b.name}은(는) 말없이 자리로 돌아갔습니다.`; }},
      {label:`${b.name}의 손을 든다`, desc:`${b.name} 충성도 +10 · ${a.name} -25`, run:() => { b.loyal += 10; a.loyal -= 25; return `${a.name}은(는) 말없이 자리로 돌아갔습니다.`; }},
      {label:'둘을 앉혀 중재한다', desc:'체력 -10 · 둘 다 충성도 -5', run:() => { c.founder.energy -= 10; a.loyal -= 5; b.loyal -= 5; return '앙금은 남았지만 일은 굴러갑니다.'; }},
    ]; }},
  {id:'talentFame', cat:'people', icon:'mic', tone:'good',
    w:c => c.talents.some(t => t.trait === 'star' || t.lvl >= 4) ? 0.5 : 0,
    init:c => ({tid:(c.talents.find(t => t.trait === 'star') || c.talents.find(t => t.lvl >= 4)).id}),
    title:'업계 컨퍼런스 기조연설',
    text:(c, d) => { const t = findT(c, d.tid); return `<b>${esc(t.name)}</b>의 컨퍼런스 발표 영상이 화제가 됐습니다. <b>브랜드 +5</b>. 다만 헤드헌터들의 연락도 늘었습니다 (충성도 -8).`; },
    now:(c, d) => { const t = findT(c, d.tid); c.brand += 5; t.loyal -= 8; return ''; }},
  {id:'talentBurn', cat:'people', icon:'tired', tone:'bad', bad:true,
    w:c => c.crunch === 2 && c.talents.some(t => t.out <= 0) ? 1 : 0,
    init:(c, r) => ({tid:rpick(r, c.talents.filter(t => t.out <= 0)).id}),
    title:'핵심 인재 번아웃',
    text:(c, d) => `<b>${esc(findT(c, d.tid).name)}</b>이(가) 며칠째 출근하지 못하고 있습니다.`,
    choices:(c, d) => { const t = findT(c, d.tid); return [
      {label:'한 달 휴가를 준다', desc:'1개월 부재 · 충성도 +12', run:() => { t.out = 1; t.loyal += 12; return '푹 쉬고 오라고 했습니다.'; }},
      {label:'복귀를 재촉한다', desc:'충성도 -18 · 30% 확률로 퇴사', run:(c2, d2, r) => { t.loyal -= 18; if (r() < 0.3){ talentLeaves(c, t, 'burnout'); return `${t.name}이(가) 사직서를 냈습니다.`; } return '출근은 했지만 눈빛이 달라졌습니다.'; }},
    ]; }},
  {id:'talentGrow', cat:'people', icon:'chartup', tone:'good',
    w:c => c.talents.some(t => t.lvl < 5 && t.loyal > 60 && c.month - t.joined >= 6) ? 0.6 : 0,
    init:c => ({tid:c.talents.find(t => t.lvl < 5 && t.loyal > 60 && c.month - t.joined >= 6).id}),
    title:'성장한 동료',
    text:(c, d) => { const t = findT(c, d.tid); return `<b>${esc(t.name)}</b>이(가) 한 단계 성장했습니다. <b>레벨 ${t.lvl} → ${t.lvl + 1}</b>, 연봉 +15%`; },
    now:(c, d) => { const t = findT(c, d.tid); t.lvl++; t.salary = Math.round(t.salary * 1.15 / 1e5) * 1e5; return ''; }},

  /* ================= 경쟁사 ================= */
  {id:'priceWar', cat:'rival', icon:'tag', tone:'bad', bad:true,
    w:c => { const rv = c.rivals.find(x => x.type === 'cheap' && x.alive && x.entered); return rv && c.month - rv.enter >= 4 && c.month - (c.flags.lastWar || -99) >= 9 ? 1.6 : 0; },
    init:c => ({rid:c.rivals.find(x => x.type === 'cheap' && x.alive && x.entered).id}),
    title:'가격 전쟁',
    text:(c, d) => { const rv = rvById(c, d.rid); return `<b>${esc(rv.name)}</b>이(가) 가격을 20% 내렸습니다. "업계 최저가"라는 광고가 곳곳에 걸렸습니다.<br><small>현재 우리 가격 ${won(c.price)} · 경쟁사 ${won(Math.round(rv.price * 0.8))}</small>`; },
    choices:(c, d) => { const rv = rvById(c, d.rid), war = () => { rv.price = Math.round(rv.price * 0.8 / c.I.pStep) * c.I.pStep; rv.runway -= 3; c.flags.lastWar = c.month; c.flags.wars++; }; return [
      {label:'맞불 — 우리도 15% 인하', desc:'단가 하락 · 경쟁사 출혈 가속', run:() => { war(); c.price = Math.max(c.I.minP, Math.round(c.price * 0.85 / c.I.pStep) * c.I.pStep); rv.runway -= 3; story(c, 'rival', `${josa(rv.name, '이/가')} 시작한 가격 전쟁에 맞불을 놓았다`, 2); return '치킨 게임이 시작됐습니다.'; }},
      {label:'품질로 승부', desc:'4개월간 전환율 +6% · 유지보수 비중 50% 이상', run:() => { war(); c.maintPct = Math.max(50, c.maintPct); addMod(c, 'conv', 1.06, 4); story(c, 'rival', `가격 전쟁에 뛰어들지 않고 제품으로 버텼다`, 1); return '"싼 게 비지떡"이라는 후기가 늘기 시작했습니다.'; }},
      {label:'무시한다', desc:'3개월간 이탈률 +1.2%p', run:() => { war(); addMod(c, 'churnAdd', 0.012, 3); return '경쟁사의 공세를 지켜보기로 했습니다.'; }},
    ]; }},
  {id:'rivalPoach', cat:'rival', icon:'user', tone:'bad', bad:true,
    w:c => c.talents.some(t => t.loyal < 55) && c.rivals.some(x => x.alive && x.entered && x.type !== 'cheap') ? 1.2 : 0,
    init:(c, r) => { const t = c.talents.filter(x => x.loyal < 55).sort((a, b) => a.loyal - b.loyal)[0]; const rv = rpick(r, c.rivals.filter(x => x.alive && x.entered && x.type !== 'cheap')); return {tid:t.id, rid:rv.id}; },
    title:'경쟁사의 스카우트',
    text:(c, d) => { const t = findT(c, d.tid), rv = rvById(c, d.rid); return `<b>${esc(rv.name)}</b>이(가) 우리 ${ROLES[t.role].label} <b>${esc(t.name)}</b>에게 연봉 1.5배를 제시했습니다. (충성도 ${Math.round(t.loyal)})`; },
    choices:(c, d) => { const t = findT(c, d.tid), rv = rvById(c, d.rid), ch = [
      {label:'연봉 30% 인상으로 붙잡기', desc:`월 ${won(t.salary * 0.3)} 추가 · 충성도 +25`, run:() => { t.salary = Math.round(t.salary * 1.3 / 1e5) * 1e5; t.loyal += 25; return `${t.name}이(가) 남기로 했습니다.`; }},
      {label:'보내준다', desc:`${t.name} 이탈 · ${rv.name} 품질 +4`, run:() => { talentLeaves(c, t, 'poached', rv.name); rv.q = Math.min(95, rv.q + 4); return `${t.name}이(가) ${rv.name}로 떠났습니다.`; }},
    ];
      if (c.poolPct() > 0.003) ch.splice(1, 0, {label:'스톡옵션 0.3% 부여', desc:'충성도 +20', run:() => { c.grantEquity(t.name, 'talent', 0.3); t.equity += 0.3; t.loyal += 20; return '지분으로 마음을 붙잡았습니다.'; }});
      return ch; }},
  {id:'rivalCopy', cat:'rival', icon:'copy', tone:'bad', bad:true,
    w:c => c.month > 12 && c.rivals.some(x => x.alive && x.entered && x.type !== 'cheap') && !c.chains.suit ? 0.7 : 0,
    init:(c, r) => ({rid:rpick(r, c.rivals.filter(x => x.alive && x.entered && x.type !== 'cheap')).id}),
    title:'베끼기',
    text:(c, d) => `<b>${esc(rvById(c, d.rid).name)}</b>이(가) 우리 핵심 기능을 화면 배치까지 그대로 베껴 출시했습니다.`,
    choices:(c, d) => { const rv = rvById(c, d.rid); return [
      {label:'소송을 건다', desc:'비용 5,000만 · 결과는 넉 달 뒤', run:() => { c.cash -= 5e7; chain(c, 'suit', 'suitResult', 4, {rid:d.rid}); return '변호사를 선임했습니다.'; }},
      {label:'더 빨리 앞서간다', desc:'2개월간 개발력 +15% · 사기 -5', run:() => { addMod(c, 'devMult', 1.15, 2); c.morale -= 5; return '"따라오지 못하게 만들자." 팀이 달리기 시작했습니다.'; }},
      {label:'무시한다', desc:`4개월간 전환율 -6% · ${rv.name} 품질 +3`, run:() => { addMod(c, 'conv', 0.94, 4); rv.q = Math.min(95, rv.q + 3); return '시장은 원조를 알아볼 거라 믿었습니다.'; }},
    ]; }},
  {id:'suitResult', cat:'rival', icon:'scale', tone:'gold', follow:true, w:() => 0,
    init:(c, r) => ({ok:r() < 0.5 + (c.execs.cfo ? 0.05 : 0) + c.founder.rep / 400}),
    title:'소송 판결',
    text:(c, d) => { const rv = rvById(c, d.rid); return d.ok ? `법원이 우리 손을 들어줬습니다. <b>${esc(rv.name)}</b>은(는) 해당 기능을 내리고 배상금 <b>${won(2e8)}</b>을 지급합니다.` : '법원은 "아이디어는 보호 대상이 아니다"라며 소송을 기각했습니다.'; },
    now:(c, d) => { const rv = rvById(c, d.rid); if (d.ok){ c.cash += 2e8; rv.q = Math.max(0, rv.q - 6); rv.b = Math.max(0, rv.b - 5); story(c, 'rival', `베끼기 소송에서 ${josa(rv.name, '을/를')} 상대로 이겼다`, 1, 'good'); } return ''; }},
  {id:'rivalScandal', cat:'rival', icon:'lock', tone:'good',
    w:c => c.rivals.some(x => x.alive && x.entered && x.cust > 50) ? 0.6 : 0,
    init:(c, r) => ({rid:rpick(r, c.rivals.filter(x => x.alive && x.entered && x.cust > 50)).id}),
    title:'경쟁사의 사고',
    text:(c, d) => `<b>${esc(rvById(c, d.rid).name)}</b>에서 대규모 개인정보 유출 사고가 났습니다. 그쪽 고객들이 대안을 찾고 있습니다.`,
    choices:(c, d) => { const rv = rvById(c, d.rid), gain = Math.round(rv.cust * 0.12), cost = Math.round(gain * c.I.cac.search * 0.4); return [
      {label:'갈아타기 프로모션', desc:`비용 ${won(cost)} · +${num(gain)}${U(c)}`, run:() => { rv.b -= 15; rv.cust *= 0.85; c.cash -= cost; c.customers += gain; return '갈아타는 고객이 몰려들었습니다.'; }},
      {label:'우리 보안부터 점검', desc:'평판 +3 · 브랜드 +2', run:() => { rv.b -= 15; rv.cust *= 0.9; c.founder.rep += 3; c.brand += 2; return '"남의 불행을 이용하지 않았다"는 평이 돌았습니다.'; }},
    ]; }},
  {id:'rivalCollapse', cat:'rival', icon:'door', tone:'gold',
    w:c => c.flags.collapse && c.month - c.flags.collapse.m <= 1 && !c.flags.collapse.used ? 8 : 0,
    init:c => ({rid:c.flags.collapse.id, cust:c.flags.collapse.cust}),
    title:'경쟁사 폐업',
    text:(c, d) => `<b>${esc(rvById(c, d.rid).name)}</b>이(가) 서비스 종료를 발표했습니다. 남겨진 고객 ${num(d.cust)}${U(c)}과 개발자들이 갈 곳을 찾고 있습니다.`,
    choices:(c, d) => { const gain = Math.round(d.cust * 0.35), cost = Math.round(gain * c.I.cac.search * 0.3), devs = Math.max(2, Math.round(c.staff.dev * 0.2)); return [
      {label:'이전 고객 환영 프로모션', desc:`비용 ${won(cost)} · +${num(gain)}${U(c)}`, run:() => { c.flags.collapse.used = 1; c.cash -= cost; c.customers += gain; return '난민 고객들이 들어왔습니다.'; }},
      {label:'개발자들을 채용한다', desc:`개발자 +${devs}명 (숙련도 70%) · 사이닝 ${won(devs * ROLES.dev.salary)}`, run:() => { c.flags.collapse.used = 1; c.cash -= devs * ROLES.dev.salary; const n = c.staff.dev; c.ramp.dev = (c.ramp.dev * n + 0.7 * devs) / (n + devs); c.staff.dev += devs; return '경쟁사 개발자들이 합류했습니다.'; }},
      {label:'조용히 지켜본다', desc:'변화 없음', run:() => { c.flags.collapse.used = 1; return '남의 일 같지 않았습니다.'; }},
    ]; }},
  {id:'giantEntry', cat:'rival', icon:'building', tone:'bad', bad:true,
    w:c => { const g = c.rivals.find(x => x.type === 'giant'); return g && g.entered && g.alive && c.month - g.enter <= 2 && !c.flags.giantMet ? 9 : 0; },
    init:c => ({rid:c.rivals.find(x => x.type === 'giant').id}),
    title:'대기업이 온다',
    text:(c, d) => `<b>${esc(rvById(c, d.rid).name)}</b>이(가) 우리 시장에 진출했습니다. 첫해 마케팅 예산만 우리 누적 투자금보다 큽니다. 팀 단톡방이 조용해졌습니다.`,
    choices:(c, d) => { const rv = rvById(c, d.rid); return [
      {label:'틈새에 집중한다', desc:'시장 규모 영구 -8% · 6개월간 전환율 +8% · 이탈률 -10%', run:() => { c.flags.giantMet = 1; c.bonus.tam *= 0.92; addMod(c, 'conv', 1.08, 6); addMod(c, 'churn', 0.9, 6); story(c, 'rival', `대기업과 정면으로 붙지 않고 우리가 가장 잘하는 고객에게 집중했다`, 2); return '우리가 이길 수 있는 곳에서만 싸우기로 했습니다.'; }},
      {label:'정면 승부', desc:`비용 ${won(Math.max(1e8, c.mrr * 1.5))} · 브랜드 +6`, run:() => { c.flags.giantMet = 1; c.cash -= Math.max(1e8, c.mrr * 1.5); c.brand += 6; story(c, 'rival', `대기업의 진출 발표 다음 날, 맞불 캠페인을 걸었다`, 2); return '"골리앗에 맞서는 다윗" 프레임이 먹혔습니다.'; }},
      {label:'제휴를 제안한다', desc:'50% 확률로 경쟁 완화 (상대 공세 약화)', run:(c2, d2, r) => { c.flags.giantMet = 1; if (r() < 0.5){ rv.push = 0.7; rv.pushUntil = c.month + 12; c.flags.giantAlly = 1; story(c, 'rival', `${josa(rv.name, '와/과')} 전략적 제휴를 맺었다`, 2); return '제휴가 성사됐습니다. 당분간 서로 공세를 자제합니다.'; } return '"검토해보겠다"는 답만 돌아왔습니다.'; }},
    ]; }},
  {id:'rivalBid', cat:'exit', icon:'handshake', tone:'gold', kind:'mna',
    w:c => { const g = c.rivals.find(x => x.type === 'giant' && x.alive && x.entered); return g && c.valuation() > 8e9 && c.month > 24 && !c.ipoPrep && c.month - (c.flags.bidM || -99) > 18 ? 0.6 : 0; },
    init:(c, r) => { const g = c.rivals.find(x => x.type === 'giant' && x.alive && x.entered), val = c.valuation(), price = Math.round(val * (1.2 + 0.4 * r()) / 1e8) * 1e8; return {rid:g.id, val, price, mine:c.waterfall(price).founder || 0}; },
    title:'경쟁 대기업의 인수 제안',
    text:(c, d) => `<b>${esc(rvById(c, d.rid).name)}</b>이(가) 싸우는 대신 사겠다고 합니다. 제안가 <b>${won(d.price)}</b> (현재 가치 ${won(d.val)}).<br>당신의 수령액은 <b class="hl">${won(d.mine)}</b>입니다.`,
    choices:(c, d) => [
      {label:'거절한다', desc:'계속 싸웁니다', run:() => { c.flags.bidM = c.month; story(c, 'exit', `경쟁 대기업의 ${won(d.price)} 인수 제안을 거절했다`, 2); return '"우리는 팔지 않습니다."'; }},
      {label:`매각한다 (수령 ${won(d.mine)})`, desc:'게임이 끝나고 점수가 확정됩니다', run:() => { c.over = {kind:'mna', payout:d.mine, price:d.price, buyer:rvById(c, d.rid).name, rival:true}; return '경쟁사의 일부가 되기로 했습니다.'; }},
    ]},
  {id:'rivalDefector', cat:'rival', icon:'user', tone:'gold',
    w:c => c.rivals.some(x => x.alive && x.entered && x.distress) && c.talents.length < c.slots ? 1 : 0,
    init:(c, r) => { const rv = rpick(r, c.rivals.filter(x => x.alive && x.entered && x.distress)); return {rid:rv.id, t:makeTalent(c, r, {lvl:3 + (r() < 0.4 ? 1 : 0), origin:rv.name})}; },
    title:'경쟁사 핵심 인력의 이직 문의',
    text:(c, d) => `자금난에 빠진 <b>${esc(rvById(c, d.rid).name)}</b>의 ${ROLES[d.t.role].label} <b>${esc(d.t.name)}</b>(${TRAITS[d.t.trait].name}, 레벨 ${d.t.lvl})이 조용히 연락해 왔습니다.`,
    choices:(c, d) => { const rv = rvById(c, d.rid); return [
      {label:'영입한다', desc:`사이닝 ${won(talentSigning(d.t))} · 월 ${won(d.t.salary)} · ${rv.name} 품질 -5`, run:() => { if (c.talents.length >= c.slots) return '핵심 인재 자리가 꽉 찼습니다.'; hireTalent(c, d.t); rv.q = Math.max(0, rv.q - 5); return `${d.t.name}이(가) 합류했습니다.`; }},
      {label:'정중히 거절', desc:'변화 없음', run:() => '업계 도의를 지켰습니다.'},
    ]; }},

  /* ================= 이사회 ================= */
  {id:'boardWarn', cat:'board', icon:'board', tone:'bad', w:() => 0,
    title:'이사회의 경고',
    text:c => `분기 이사회 분위기가 싸늘합니다. 신뢰도 <b>${Math.round(c.board.conf)}</b>. 한 이사가 말합니다. "다음 분기에도 이러면 다른 선택지를 검토하겠습니다."`,
    choices:c => [
      {label:'비용 절감 계획을 낸다', desc:'모든 광고비 -30% · 사기 -6 · 신뢰 +12', run:() => { for (const k in c.budgets) c.budgets[k] = Math.round(c.budgets[k] * 0.7 / 1e6) * 1e6; c.morale -= 6; c.board.conf += 12; return '허리띠를 졸라맸습니다.'; }},
      {label:'성장을 약속한다', desc:'신뢰 +6 · 6개월 뒤 약속 이행 점검', run:() => { c.board.conf += 6; c.flags.promise = {m:c.month + 6, mrr:c.mrr}; return '"6개월 안에 매출을 50% 키우겠습니다."'; }},
      {label:'솔직하게 털어놓는다', desc:c.founder.rep >= 50 ? '신뢰 +10 · 체력 -8' : '신뢰 +3 · 체력 -8 (평판이 높을수록 효과적)', run:() => { c.founder.energy -= 8; c.board.conf += c.founder.rep >= 50 ? 10 : 3; return '숫자 뒤의 이야기를 꺼냈습니다.'; }},
    ]},
  {id:'promiseCheck', cat:'board', icon:'board', tone:'gold', w:() => 0,
    init:c => ({ok:c.mrr >= c.flags.promise.mrr * 1.5}),
    title:'약속의 날',
    text:(c, d) => d.ok ? '6개월 전 약속을 지켰습니다. 이사들이 처음으로 박수를 쳤습니다. <b>신뢰 +15</b>' : '약속한 숫자에 닿지 못했습니다. 이사회실에 긴 침묵이 흘렀습니다. <b>신뢰 -15</b>',
    now:(c, d) => { c.board.conf += d.ok ? 15 : -15; c.flags.promise = null; if (d.ok) story(c, 'board', '이사회에 한 약속을 지켜냈다', 1, 'good'); return ''; }},
  {id:'ceoVote', cat:'board', icon:'board', tone:'bad', w:() => 0,
    init:c => ({p:clamp(0.2 + c.founder.rep / 200 + (c.cofActive && c.cofounder.rel > 50 ? 0.15 : 0) + (c.founderPct() > 0.3 ? 0.15 : 0) + (c.growth3() > 0.03 ? 0.1 : 0), 0.1, 0.85)}),
    title:'CEO 교체 안건',
    text:(c, d) => `임시 이사회가 소집됐습니다. 안건은 하나입니다. <b>"전문 경영인 선임의 건."</b><br>투자자 이사 ${c.investorSeats()}석, 창업자 측 ${c.founderSeats()}석.<br><small>표 대결 승산 약 ${pct(d.p, 0)}</small>`,
    choices:(c, d) => {
      const ch = [
        {label:'표 대결에 나선다', desc:`승산 ${pct(d.p, 0)} · 지면 회사를 떠납니다`, run:(c2, d2, r) => {
          c.board.vote = c.month;
          if (r() < d.p){ c.board.conf = 40; c.founder.rep += 5; story(c, 'board', '이사회가 창업자 해임 안건을 올렸다. 표 대결 끝에 자리를 지켰다', 3); return '한 표 차이로 자리를 지켰습니다.'; }
          c.over = {kind:'ousted'}; story(c, 'board', '이사회 표 대결에서 졌다. 직접 세운 회사에서 해임됐다', 3, 'bad'); return '해임안이 가결됐습니다.'; }},
        {label:'스스로 물러난다', desc:'회사를 떠납니다 (지분은 유지)', run:() => { c.board.vote = c.month; c.over = {kind:'ousted', resigned:true}; story(c, 'board', '이사회와 싸우는 대신 스스로 CEO 자리에서 내려왔다', 3); return '마지막 전체 메일을 썼습니다.'; }},
      ];
      if (c.founderPct() > 0.08) ch.splice(1, 0, {label:'지분 3%를 내놓고 타협한다', desc:'창업자 지분 -3% (투자자에게) · 신뢰 45로', run:() => { c.board.vote = c.month; founderGivesShares(c, 3, 'investors'); c.board.conf = 45; story(c, 'board', '해임 위기 앞에서 지분 3%를 내주고 자리를 지켰다', 3); return '자리는 지켰지만 대가는 컸습니다.'; }});
      return ch;
    }},
  {id:'boardGrowth', cat:'board', icon:'chartup', tone:'gold',
    w:c => c.holders.some(h => h.type === 'investor' && h.board && h.style === 'growth') && c.board.conf < 75 && c.month > 12 ? 0.5 : 0,
    title:'더 빨리, 더 크게',
    text:() => '성장형 투자자가 공격적 확장을 요구합니다. "지금은 점유율이 전부입니다. 돈은 우리가 더 넣겠습니다."',
    choices:c => [
      {label:'받아들인다', desc:'모든 광고비 +50% · 신뢰 +8', run:() => { for (const k in c.budgets) c.budgets[k] = Math.round(c.budgets[k] * 1.5 / 1e6) * 1e6; c.board.conf += 8; return '액셀을 끝까지 밟았습니다.'; }},
      {label:'우리 속도로 간다', desc:'신뢰 -6', run:() => { c.board.conf -= 6; return '이사의 표정이 굳었습니다.'; }},
    ]},
  {id:'boardProfit', cat:'board', icon:'coin', tone:'gold',
    w:c => c.holders.some(h => h.type === 'investor' && h.board && h.style === 'profit') && c.last && c.last.ebitda < 0 && c.month > 18 ? 0.5 : 0,
    title:'흑자 전환 요구',
    text:() => '수익성형 투자자가 흑자 전환 계획을 요구합니다. "다음 라운드가 안 열리면 어떻게 하실 겁니까?"',
    choices:c => [
      {label:'받아들인다', desc:'모든 광고비 -40% · 신뢰 +8', run:() => { for (const k in c.budgets) c.budgets[k] = Math.round(c.budgets[k] * 0.6 / 1e6) * 1e6; c.board.conf += 8; return '성장보다 생존을 택했습니다.'; }},
      {label:'성장이 먼저다', desc:'신뢰 -6', run:() => { c.board.conf -= 6; return '"기록해 두겠습니다."'; }},
    ]},

  /* ================= 거시 ================= */
  {id:'rateHike', cat:'macro', icon:'bank', tone:'bad',
    w:c => c.Wm.rates && !c.flags.rateNews ? 5 : 0,
    title:'기준금리 인상',
    text:() => '중앙은행이 기준금리를 크게 올렸습니다. 대출 이자가 30% 늘고, 투자 시장이 얼어붙기 시작합니다.',
    now:c => { c.flags.rateNews = 1; return ''; }},
  {id:'aiWave', cat:'macro', icon:'spark', tone:'gold',
    w:c => c.Wm.ai && !c.flags.aiNews ? 5 : 0,
    title:'AI 붐',
    text:c => c.effects().aiReady ? '시장이 AI에 열광합니다. AI 기능을 갖춘 우리 회사의 <b>기업가치 배수가 15% 오르고</b>, 전환율도 높아집니다.' : '시장이 AI에 열광합니다. AI 기능이 없는 서비스는 낡아 보이기 시작했습니다. <b>AI 기능을 개발하면 기업가치가 오릅니다.</b>',
    now:c => { c.flags.aiNews = 1; return ''; }},
  {id:'policyFund', cat:'macro', icon:'gov', tone:'good',
    w:c => c.month < 60 && !c.flags.policy ? 0.4 : 0,
    title:'정책자금 확대',
    text:() => '정부가 창업 정책자금 한도를 늘렸습니다. <b>정책자금 대출 한도 +2억</b>',
    now:c => { c.flags.policy = 1; c.bonus.policy = (c.bonus.policy || 0) + 2e8; return ''; }},
]);

/* ---------- 벼랑 끝: 현금·대출을 다 쓰고 파산하기 직전 (endMonth 가 띄움, 난이도별 횟수 제한) ---------- */
defEvents([
  {id:'brink', cat:'money', icon:'alert', tone:'bad', w:() => 0, cue:'crash',
    init:c => {
      const need = Math.ceil(-c.cash / 1e6) * 1e6, L = c.last, burn = Math.max(0, -(L ? L.net : 0));
      // 구조조정: 직군마다 40%, 임원 전원, 광고 중단 (마지막 한 명은 남긴다)
      const cut = {}; let nCut = 0;
      for (const k of ROLE_KEYS){ cut[k] = Math.round(c.staff[k] * 0.4); nCut += cut[k]; }
      while (nCut > 0 && c.staffTotal - nCut < 1){ const k = ROLE_KEYS.find(x => cut[x] > 0); cut[k]--; nCut--; }
      const execs = Object.keys(c.execs);
      let sev = 0, saved = 0;
      for (const k of ROLE_KEYS){ sev += cut[k] * ROLES[k].salary * c.salaryLevel * 0.5; saved += cut[k] * (ROLES[k].salary * c.salaryLevel * 1.1 + 4e5); }
      for (const k of execs){ sev += EXECS[k].salary; saved += EXECS[k].salary * 1.1; }
      saved += c.totalSpend();
      const newBurn = Math.max(0, burn - saved), loan = Math.ceil((need + sev + newBurn * 3) / 1e7) * 1e7;
      const hasInv = c.holders.some(h => h.type === 'investor' && h.shares > 0);
      const bridge = hasInv ? {amt:Math.ceil((need + burn * 4) / 1e7) * 1e7, pre:Math.max(2e8, Math.round(c.valuation() * 0.35 / 1e7) * 1e7)} : null;
      const own = Math.max(0, c.personal) + (c.bg === 'student' ? 3e7 : 1e8);
      return {need, burn, cut, nCut, execs, sev:Math.round(sev), newBurn:Math.round(newBurn), loan, bridge, own:Math.round(own),
        left:(DIFFS[c.diff].rescue || 0) - (c.flags.rescues || 0)};
    },
    title:'벼랑 끝',
    text:(c, d) => `통장 잔고가 <b>${won(d.need)}</b> 모자랍니다. 정책자금·은행 대출도 한도까지 다 썼습니다. 이대로면 이번 달 회사 문을 닫아야 합니다.<br>
      <small>지난달 적자 ${won(d.burn)}. 이런 기회는 ${d.left > 0 ? `이번 게임에서 ${d.left}번 더 있습니다` : '이번이 마지막입니다'} (${DIFFS[c.diff].name}). 다음에 또 돈이 떨어지면 그대로 파산합니다.</small>`,
    choices:(c, d) => {
      const list = [];
      list.push({label:'구조조정과 긴급 정책자금',
        desc:`직원 ${d.nCut}명${d.execs.length ? `·임원 ${d.execs.length}명` : ''} 내보내기 · 광고 중단 · 위로금 ${won(d.sev)} · 긴급 대출 ${won(d.loan)} (줄인 비용으로 약 3개월) · 사기 -20 · 평판 -8`,
        run:() => {
          for (const k of ROLE_KEYS) c.staff[k] = Math.max(0, c.staff[k] - (d.cut[k] || 0));
          for (const k of d.execs) delete c.execs[k];
          for (const k in c.budgets) c.budgets[k] = 0;
          c.bonus.policy = (c.bonus.policy || 0) + d.loan; c.loans.policy += d.loan; c.cash += d.loan - d.sev;
          c.morale -= 20; c.founder.rep -= 8; c.brand -= 3; c.board.conf -= 10;
          c.flags.layoffs += d.nCut; c.flags.bigLayoff = Math.max(c.flags.bigLayoff, d.nCut); c.flags.crises++;
          story(c, 'crisis', d.nCut ? `돈이 바닥난 날, 직원 ${d.nCut}명을 내보내고 긴급 정책자금으로 버텼다` : '돈이 바닥난 날, 모든 비용을 끊고 긴급 정책자금으로 버텼다', 3, 'bad');
          return '남은 사람들의 얼굴을 한 명씩 보며 다시 시작하자고 말했습니다.';
        }});
      if (d.bridge) list.push({label:'기존 투자자의 브리지 투자',
        desc:`${won(d.bridge.amt)} 유치 · 프리머니 ${won(d.bridge.pre)} (헐값) · 2배 우선 청산권 · 이사회 신뢰 -25`,
        run:() => {
          const lead = c.holders.filter(h => h.type === 'investor' && h.shares > 0).pop(), vc = lead ? lead.name : '기존 투자자';
          c.issue(`${vc} (브리지)`, '브리지', d.bridge.pre, d.bridge.amt, 2, false, lead ? lead.style : 'profit');
          c.rounds.push({name:'브리지', month:c.month, pre:d.bridge.pre, amount:d.bridge.amt, vc, pref:2});
          c.board.conf -= 25; c.founder.rep -= 4; c.flags.crises++;
          story(c, 'crisis', `파산 직전, ${josa(vc, '이/가')} 헐값에 브리지 투자 ${won(d.bridge.amt)}을 넣었다`, 3, 'bad');
          return '살았습니다. 대신 회사의 큰 몫이 넘어갔습니다.';
        }});
      if (d.own >= d.need) list.push({label:'사재를 턴다',
        desc:`모아 둔 돈과 집 담보 대출 ${won(d.own)} 투입 · 개인 자산이 그만큼 줄어 점수에서 빠집니다 · 체력 -15`,
        run:() => {
          c.cash += d.own; c.personal -= d.own; c.founder.energy -= 15; c.flags.crises++;
          story(c, 'life', '파산 직전, 모아 둔 돈과 집을 담보로 받은 대출을 회사에 넣었다', 3, 'bad');
          return '가족에게는 아직 말하지 못했습니다.';
        }});
      list.push({label:'파산을 받아들인다', desc:'회사를 정리합니다 · 0점', run:() => { c.over = {kind:'bankrupt'}; return '회사를 정리하기로 했습니다.'; }});
      return list;
    }},
]);

/* ---------- 이벤트 띄우기 · 고르기 ---------- */
function pushEvent(c, id, d){
  const ev = EV[id]; if (!ev) return;
  d = d || (ev.init ? ev.init(c, RNG(c, 'evi', c.month, id)) : {});
  c.lastEvents[id] = c.month;
  if (ev.cue) cue(ev.cue);
  if (ev.choices){ c.pending.push({k:'ev', id, d}); return; }
  ev.now(c, d, RNG(c, 'evn', c.month, id));
  c.clampStats();
  OUT.notices.push({id, d});
}
function pickEvent(c){
  const r = RNG(c, 'ev', c.month), bad = DIFFS[c.diff].evBad;
  const list = [];
  for (const e of EVENTS){
    if (e.follow) continue;
    if (c.month - (c.lastEvents[e.id] || -99) < 6) continue;
    let w = e.w(c); if (!(w > 0)) continue;
    if (e.bad) w *= bad;
    list.push([e, w]);
  }
  if (!list.length) return null;
  let tot = 0; for (const x of list) tot += x[1];
  let t = r() * tot, chosen = list[list.length - 1][0];
  for (const [e, w] of list){ if ((t -= w) <= 0){ chosen = e; break; } }
  return chosen.id;
}
