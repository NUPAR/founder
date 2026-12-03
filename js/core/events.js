'use strict';
/* =====================================================================
   CORE / EVENTS — 시드로 정해지는 경영 이벤트 (1/2: 일반 · 업종)
   형식: {id, cat, icon, tone, bad?, w(c), init?(c,r)→d, title, text(c,d),
          now?(c,d,r)→결과문 | choices(c,d)→[{label, desc, run(c,d,r)→결과문}]}
   init 은 상태를 바꾸지 않고, 효과는 now/run 에서만 일어납니다.
   ===================================================================== */
const U = c => c.I.unit;
const findT = (c, id) => c.talents.find(t => t.id === id);
const rvById = (c, id) => c.rivals.find(r => r.id === id);
function chain(c, key, id, months, d){ c.chains[key] = {id, due:c.month + months, d:d || {}}; }
function loseCust(c, n){ c.customers = Math.max(0, c.customers - n); }
function roadmapHit(c, pts){ if (c.activeProj) c.projProgress[c.activeProj] = Math.max(0, (c.projProgress[c.activeProj] || 0) - pts); }

const EVENTS = [];
const EV = {};
function defEvents(list){ for (const e of list){ EVENTS.push(e); EV[e.id] = e; } }

defEvents([
  /* ================= 일반 ================= */
  {id:'outage', cat:'product', icon:'fire', tone:'bad', bad:true,
    w:c => c.customers > 30 ? (0.6 + c.debt / 40) * c.effects().outage : 0,
    init:c => ({lost:Math.max(1, Math.round(c.customers * (0.02 + c.debt / 100 * 0.08))), coupon:Math.round(c.mrr * 0.1)}),
    title:'서버 장애 발생', cue:'crash',
    text:(c, d) => `트래픽이 몰리며 서비스가 6시간 동안 멈췄습니다.<br><small>기술부채(${Math.round(c.debt)})가 높을수록 피해가 커집니다.</small>`,
    choices:(c, d) => [
      {label:'전원 비상 대응', desc:`이탈 ${num(d.lost * 0.4)}${U(c)} · 사기 -6 · 창업자 체력 -8`, run:() => {
        loseCust(c, d.lost * 0.4); c.morale -= 6; c.founder.energy -= 8;
        if (c.headcount >= 5) story(c, 'crisis', '서버가 멈춘 밤, 전 직원이 사무실에서 아침을 맞았다', 1);
        return '밤샘 복구로 피해를 최소화했지만 팀은 지쳤습니다.'; }},
      {label:'보상 쿠폰 지급', desc:`비용 ${won(d.coupon)} · 이탈 ${num(d.lost * 0.25)}${U(c)} · 브랜드 +1`, run:() => { c.cash -= d.coupon; loseCust(c, d.lost * 0.25); c.brand += 1; return '빠른 보상으로 신뢰를 지켰습니다.'; }},
      {label:'공지만 올린다', desc:`이탈 ${num(d.lost)}${U(c)} · 브랜드 -4`, run:() => { loseCust(c, d.lost); c.brand -= 4; return '불만 글이 커뮤니티에 퍼졌습니다.'; }},
    ]},
  {id:'viral', cat:'growth', icon:'spark', tone:'good', cue:'viral',
    w:c => c.customers > 10 ? 0.8 : 0,
    init:(c, r) => ({gain:Math.round(c.customers * (0.05 + 0.08 * r()) + c.I.organic * 3 * (c.quality / 50))}),
    title:'입소문이 터졌다',
    text:(c, d) => `유명 크리에이터가 제품을 극찬하는 영상을 올렸습니다.<br><b>+${num(d.gain)}${U(c)}</b>, 브랜드 +6`,
    now:(c, d) => { c.customers += d.gain; c.brand += 6; if (d.gain > 200 || d.gain > c.customers * 0.15) story(c, 'growth', `영상 한 편에 ${josa(num(d.gain) + U(c), "이/가")} 몰려들었다`, 1, 'good'); return ''; }},
  {id:'press', cat:'founder', icon:'mic', tone:'gold',
    w:() => 0.7,
    title:'경제지 인터뷰 요청',
    text:c => '경제지 기자가 창업자 인터뷰를 요청했습니다.',
    choices:c => [
      {label:'응한다', desc:c.quality < 40 ? '제품 품질이 낮아 혹평 위험' : '브랜드 +5 · 평판 +4 · 체력 -4', run:() => {
        c.founder.energy -= 4;
        if (c.quality < 40){ c.brand -= 3; c.founder.rep -= 2; return '"아직 갈 길이 멀다"는 기사가 났습니다.'; }
        c.brand += 5; c.founder.rep += 4; return '좋은 기사가 나갔습니다.'; }},
      {label:'정중히 거절', desc:'변화 없음', run:() => '제품으로 말하기로 했습니다.'},
    ]},
  {id:'grant', cat:'money', icon:'gov', tone:'good',
    w:c => c.month < 40 ? 1.1 : 0,
    init:(c, r) => ({amt:Math.round((1 + 2 * r()) * 1e8 / 1e7) * 1e7}),
    title:'정부 R&D 지원사업 공고',
    text:(c, d) => `최대 <b>${won(d.amt)}</b> 규모의 비희석 지원금 사업입니다. 서류 준비에 개발팀 시간이 듭니다.`,
    choices:(c, d) => [
      {label:'신청한다', desc:'선정 확률 60% · 1개월간 개발력 -10%', run:(c2, d2, r) => {
        addMod(c, 'devMult', 0.9, 1);
        if (r() < 0.6){ c.cash += d.amt; cue('money'); c.log(`정부지원금 ${won(d.amt)}`); if (c.month < 18) story(c, 'money', `정부 지원금 ${won(d.amt)}으로 숨을 돌렸다`, 1, 'good'); return `선정됐습니다. ${won(d.amt)}을 지분 희석 없이 확보했습니다.`; }
        return '아쉽게 탈락했습니다.'; }},
      {label:'패스', desc:'변화 없음', run:() => '이번 공고는 넘겼습니다.'},
    ]},
  {id:'patent', cat:'legal', icon:'scale', tone:'bad', bad:true,
    w:c => c.mrr > 5e7 ? 0.7 : 0,
    init:c => ({settle:Math.max(3e7, c.mrr)}),
    title:'특허 소송',
    text:() => '특허 괴물이 침해 소송을 걸어왔습니다.',
    choices:(c, d) => [
      {label:'합의한다', desc:`비용 ${won(d.settle)}`, run:() => { c.cash -= d.settle; return '합의로 빠르게 정리했습니다.'; }},
      {label:'끝까지 싸운다', desc:`55% 승소 (비용 ${won(d.settle * 0.3)}) · 패소 시 ${won(d.settle * 2.5)}`, run:(c2, d2, r) => {
        if (r() < 0.55){ c.cash -= d.settle * 0.3; c.brand += 2; c.founder.rep += 3; return '승소했습니다.'; }
        c.cash -= d.settle * 2.5; story(c, 'crisis', `특허 소송에서 져 ${won(d.settle * 2.5)}을 물어냈다`, 1, 'bad'); return '패소했습니다. 큰 비용이 나갔습니다.'; }},
    ]},
  {id:'burnout', cat:'team', icon:'tired', tone:'bad', bad:true,
    w:c => c.crunch === 2 ? 2.5 : c.morale < 45 ? 1 : 0,
    init:c => ({bonus:c.staffTotal * 1e6}),
    title:'팀 번아웃 경고',
    text:() => '구성원들이 지쳐 있습니다. 퇴사 조짐이 보입니다.',
    choices:(c, d) => [
      {label:'2주 리프레시 휴가', desc:'1개월간 개발·영업 -15% · 사기 +12', run:() => { c.morale += 12; addMod(c, 'devMult', 0.85, 1); addMod(c, 'salesMult', 0.85, 1); if (c.crunch === 2) c.crunch = 1; return '팀이 재충전했습니다.'; }},
      {label:'보너스 지급', desc:`비용 ${won(d.bonus)} · 사기 +7`, run:() => { c.cash -= d.bonus; c.morale += 7; return '보너스로 사기를 끌어올렸습니다.'; }},
      {label:'버틴다', desc:'50% 확률로 2명 퇴사', run:(c2, d2, r) => {
        c.morale -= 5;
        if (r() < 0.5){ for (let i = 0; i < 2; i++){ const ks = ROLE_KEYS.filter(k => c.staff[k] > 0 && c.staffTotal > 1); if (ks.length) c.staff[rpick(r, ks)]--; } return '두 명이 사표를 냈습니다.'; }
        return '일단 버텼습니다.'; }},
    ]},
  {id:'poach', cat:'team', icon:'user', tone:'bad', bad:true,
    w:c => c.staff.dev >= 2 && !c.talents.length ? 0.9 : 0,
    init:c => ({raise:ROLES.dev.salary * c.salaryLevel * 6}),
    title:'개발자 이직 제안',
    text:() => '빅테크가 우리 개발자에게 두 배 연봉을 제안했습니다.',
    choices:(c, d) => {
      const ch = [
        {label:'연봉 인상으로 붙잡기', desc:`비용 ${won(d.raise)}`, run:() => { c.cash -= d.raise; c.morale += 2; return '개발자가 남기로 했습니다.'; }},
        {label:'보내준다', desc:'개발자 -1 · 품질 -3 · 사기 -4', run:() => { c.staff.dev--; c.quality -= 3; c.morale -= 4; return '개발자가 떠났습니다.'; }},
      ];
      if (c.poolPct() > 0.004) ch.splice(1, 0, {label:'스톡옵션 0.3% 부여', desc:'현금 대신 지분으로', run:() => { c.grantEquity('직원 스톡옵션', 'esop', 0.3); c.morale += 3; return '스톡옵션으로 붙잡았습니다.'; }});
      return ch;
    }},
  {id:'influencer', cat:'growth', icon:'video', tone:'gold',
    w:c => (c.ind === 'app' || c.ind === 'commerce' || c.ind === 'game' || c.ind === 'fintech') ? 0.9 : 0,
    init:c => ({cost:Math.max(2e7, c.mrr * 0.15)}),
    title:'크리에이터 협업 제안',
    text:(c, d) => `구독자 200만 크리에이터가 협업을 제안했습니다. 비용 <b>${won(d.cost)}</b>.`,
    choices:(c, d) => [
      {label:'진행한다', desc:'결과는 영상 반응에 따라 크게 달라집니다', run:(c2, d2, r) => {
        c.cash -= d.cost; const hit = r(), gain = Math.round(d.cost / c.I.cac.social * (hit < 0.3 ? 0.3 : hit < 0.8 ? 1.3 : 4));
        c.customers += gain; c.brand += hit < 0.3 ? 1 : 5; if (hit >= 0.8) cue('viral');
        return hit < 0.3 ? `반응이 미지근했습니다. +${num(gain)}${U(c)}` : hit < 0.8 ? `괜찮은 성과입니다. +${num(gain)}${U(c)}` : `대박이 났습니다. +${num(gain)}${U(c)}`; }},
      {label:'거절', desc:'변화 없음', run:() => '이번 기회는 넘겼습니다.'},
    ]},
  {id:'mna', cat:'exit', icon:'handshake', tone:'gold', kind:'mna',
    w:c => c.valuation() > 2e10 && !c.ipoPrep && c.month > 18 ? 0.7 : 0,
    init:(c, r) => { const buyer = rpick(r, BUYERS), val = c.valuation(), price = Math.round(val * (1.1 + 0.5 * r()) / 1e8) * 1e8; return {buyer, val, price, mine:c.waterfall(price).founder || 0}; },
    title:'인수 제안 도착',
    text:(c, d) => `<b>${esc(d.buyer)}</b>가 회사를 <b>${won(d.price)}</b>에 인수하겠다고 합니다 (현재 가치 ${won(d.val)}).<br>우선청산권을 반영한 당신의 수령액은 <b class="hl">${won(d.mine)}</b>입니다.`,
    choices:(c, d) => [
      {label:'거절하고 계속 성장', desc:'더 큰 엑싯을 노립니다', run:() => { story(c, 'exit', `${d.buyer}의 ${won(d.price)} 인수 제안을 거절했다`, 2); return '제안을 거절했습니다. 더 큰 그림을 그립니다.'; }},
      {label:`매각한다 (수령 ${won(d.mine)})`, desc:'게임이 끝나고 점수가 확정됩니다', run:() => { c.over = {kind:'mna', payout:d.mine, price:d.price, buyer:d.buyer}; return `${d.buyer}에 회사를 매각했습니다.`; }},
    ]},
  {id:'globalPartner', cat:'growth', icon:'globe', tone:'gold',
    w:c => c.month > 18 ? 0.5 : 0,
    init:c => ({cost:Math.max(1e8, c.mrr * 0.8)}),
    title:'해외 유통 파트너 제안',
    text:() => '동남아 대형 유통사가 독점 파트너십을 제안했습니다.',
    choices:(c, d) => [
      {label:'계약한다', desc:`비용 ${won(d.cost)} · 시장 규모 영구 +10%`, run:() => { c.cash -= d.cost; c.bonus.tam *= 1.1; c.log('동남아 파트너십', true); return '새 시장이 열렸습니다.'; }},
      {label:'보류', desc:'변화 없음', run:() => '아직 때가 아니라고 판단했습니다.'},
    ]},
  {id:'hackathon', cat:'team', icon:'bolt', tone:'good', cue:'hack',
    w:c => c.staff.dev >= 3 ? 0.7 : 0,
    title:'사내 해커톤 대성공',
    text:() => '주말 해커톤에서 뜻밖의 기능이 나왔습니다. <b>품질 +3, 사기 +4</b>',
    now:c => { c.quality += 3; c.morale += 4; return ''; }},
  {id:'regulation', cat:'legal', icon:'doc', tone:'bad', bad:true,
    w:c => c.month > 12 ? 0.6 : 0,
    init:c => ({cost:Math.max(5e7, c.mrr * 0.6)}),
    title:'신규 규제 시행',
    text:() => '업계에 새로운 규제가 시행됩니다.',
    choices:(c, d) => [
      {label:'법무 대응', desc:`비용 ${won(d.cost)}`, run:() => { c.cash -= d.cost; return '규제에 맞춰 서비스를 정비했습니다.'; }},
      {label:'일부 기능 중단', desc:'고객 -5% · 2개월간 전환율 -10%', run:() => { c.customers *= 0.95; addMod(c, 'conv', 0.9, 2); return '일부 기능을 내렸습니다.'; }},
    ]},
  {id:'headhunt', cat:'people', icon:'star', tone:'gold',
    w:c => c.roundIdx >= 1 && c.talents.length < c.slots ? 0.7 : 0,
    init:(c, r) => ({t:makeTalent(c, r, {role:'dev', lvl:4, trait:r() < 0.5 ? 'star' : 'genius', origin:'오픈소스'})}),
    title:'스타 개발자 영입 기회',
    text:(c, d) => `유명 오픈소스 메인테이너 <b>${esc(d.t.name)}</b>(${TRAITS[d.t.trait].name}, 레벨 ${d.t.lvl})이 합류 의사를 밝혔습니다.`,
    choices:(c, d) => [
      {label:'영입한다', desc:`사이닝 ${won(talentSigning(d.t))} · 월 ${won(d.t.salary)}${d.t.equity ? ` · 지분 ${d.t.equity}%` : ''}`, run:() => {
        if (c.talents.length >= c.slots) return '핵심 인재 자리가 꽉 찼습니다.';
        hireTalent(c, d.t); return `${d.t.name}이(가) 합류했습니다.`; }},
      {label:'아쉽지만 패스', desc:'변화 없음', run:() => '예산을 아끼기로 했습니다.'},
    ]},
  {id:'taxAudit', cat:'money', icon:'doc', tone:'bad', bad:true,
    w:c => c.mrr > 3e8 ? 0.45 : 0,
    init:c => ({fine:c.mrr * 0.3 * (c.execs.cfo ? 0.5 : 1)}),
    title:'세무조사',
    text:(c, d) => `정기 세무조사 결과 추징금 <b>${won(d.fine)}</b>이 부과됐습니다.${c.execs.cfo ? '<br><small>CFO 덕분에 절반으로 줄였습니다.</small>' : ''}`,
    now:(c, d) => { c.cash -= d.fine; return ''; }},
  {id:'award', cat:'founder', icon:'trophy', tone:'good', cue:'confetti',
    w:() => 0.6,
    title:'올해의 스타트업 수상',
    text:() => '브랜드 +8, 사기 +6, 평판 +5. 사무실 선반에 트로피가 하나 늘었습니다.',
    now:c => { c.brand += 8; c.morale += 6; c.founder.rep += 5; c.awards++; if (c.awards === 1) story(c, 'glory', '처음으로 올해의 스타트업상을 받았다', 1, 'good'); return ''; }},
  {id:'cryptoScold', cat:'board', icon:'alert', tone:'bad', bad:true,
    w:c => c.treasury.crypto > Math.max(1e7, c.cash * 0.3) && c.investorSeats() ? 2.5 : 0,
    title:'투자자 경고',
    text:() => '투자자들이 회사 돈을 가상자산에 넣은 것을 문제 삼고 있습니다.',
    choices:c => [
      {label:'즉시 전량 매도', desc:'가상자산 → 현금', run:() => { c.cash += c.treasury.crypto; c.treasury.crypto = 0; c.trBasis.crypto = 0; return '가상자산을 정리했습니다.'; }},
      {label:'무시한다', desc:'이사회 신뢰 -15', run:() => { c.board.conf -= 15; return '투자자 신뢰가 떨어졌습니다.'; }},
    ]},
  {id:'accelerator', cat:'money', icon:'flag', tone:'gold',
    w:c => c.month >= 2 && c.month <= 10 && c.roundIdx === 0 && !c.flags.accel ? 1.4 : 0,
    title:'액셀러레이터 합류 제안',
    text:() => '이름난 액셀러레이터가 <b>1억</b> 투자와 3개월 프로그램을 제안했습니다. 대가는 지분 <b>5%</b>입니다.',
    choices:c => [
      {label:'합류한다', desc:'현금 +1억 · 지분 5% · 평판 +6 · 3개월 뒤 데모데이', run:() => {
        c.flags.accel = 1; const pre = 19e8; c.issue('스파크 액셀러레이터', '액셀러레이터', pre, 1e8, 1, false, 'friendly');
        c.rounds.push({name:'액셀러레이터', month:c.month, pre, amount:1e8, vc:'스파크 액셀러레이터', pref:1});
        c.founder.rep += 6; c.founder.energy += 6; chain(c, 'demoday', 'demoday', 3);
        story(c, 'money', '액셀러레이터에 합류해 첫 외부 투자 1억을 받았다', 1, 'good');
        return '프로그램에 합류했습니다. 멘토들이 붙었습니다.'; }},
      {label:'우리 힘으로 간다', desc:'변화 없음', run:() => { c.flags.accel = 1; return '지분을 지키기로 했습니다.'; }},
    ]},
  {id:'demoday', cat:'money', icon:'mic', tone:'gold', follow:true, w:() => 0,
    title:'데모데이',
    text:c => `수백 명의 투자자 앞에서 5분 동안 발표합니다. 지금 월 매출은 <b>${won(c.mrr)}</b>, PMF는 <b>${Math.round(c.pmf)}</b>입니다.`,
    choices:c => [
      {label:'숫자로 승부한다', desc:'성장률과 PMF가 좋을수록 반응이 큽니다', run:(c2, d, r) => {
        const s = c.growth3() * 6 + c.pmf / 60 + r() * 0.4;
        if (s > 1){ c.flags.angelBoost = 1.35; c.founder.rep += 6; story(c, 'money', '데모데이 발표가 끝나자 투자자들이 줄을 섰다', 2, 'good'); return '발표가 끝나자 투자자들이 명함을 들고 줄을 섰습니다. 엔젤 투자 조건이 좋아집니다.'; }
        c.flags.angelBoost = 1.1; return '반응은 무난했습니다.'; }},
      {label:'비전으로 승부한다', desc:'평판이 높을수록 반응이 큽니다', run:(c2, d, r) => {
        if (c.founder.rep / 80 + r() * 0.5 > 0.8){ c.flags.angelBoost = 1.3; c.founder.rep += 4; return '비전에 매료된 투자자들이 연락해 왔습니다.'; }
        c.founder.rep -= 2; return '"숫자가 없다"는 피드백을 받았습니다.'; }},
    ]},
  {id:'pivot', cat:'product', icon:'repeat', tone:'gold',
    w:c => c.month >= 8 && c.month <= 30 && c.pmf < 28 && !c.flags.pivots ? 2 : 0,
    title:'피벗 제안',
    text:c => `PMF가 ${Math.round(c.pmf)}에서 움직이지 않습니다. 팀이 조용히 말을 꺼냅니다. "방향을 바꿔야 하지 않을까요?"`,
    choices:c => [
      {label:'피벗한다', desc:'고객 60% 이탈 · 품질 -15% · PMF +18 · 6개월간 전환율 +30%', run:() => {
        c.flags.pivots = c.month; c.customers = Math.round(c.customers * 0.4); c.quality *= 0.85; c.pmf = Math.min(100, c.pmf + 18);
        addMod(c, 'conv', 1.3, 6); c.morale += 4; c.log('피벗', true);
        story(c, 'turn', '아무도 쓰지 않는 제품을 붙든 지 반년, 회사는 방향을 틀었다. 남은 고객 대부분이 떠났지만 팀은 처음으로 확신을 얻었다', 3);
        return '방향을 틀었습니다. 고객 대부분이 떠났지만, 이번엔 다릅니다.'; }},
      {label:'믿고 버틴다', desc:'사기 -5', run:() => { c.flags.pivots = -1; c.morale -= 5; story(c, 'turn', '피벗하자는 목소리를 누르고 원래 길을 고집했다', 1); return '원래 길을 가기로 했습니다.'; }},
    ]},
  {id:'bigClient', cat:'growth', icon:'building', tone:'bad', bad:true,
    w:c => (c.ind === 'saas' || c.ind === 'health') && c.customers > 20 ? 0.8 : 0,
    init:c => ({n:Math.max(1, Math.round(c.customers * 0.04))}),
    title:'핵심 고객사의 최후통첩',
    text:(c, d) => `가장 큰 ${josa(c.I.who, "이/가")} 맞춤 기능을 만들어주지 않으면 계약을 끊겠다고 합니다. 그 ${josa(c.I.who, "을/를")} 따라 ${josa(num(d.n) + U(c), "이/가")} 움직일 수 있습니다.`,
    choices:(c, d) => [
      {label:'맞춤 개발한다', desc:'로드맵 진행 -60pt · 기술부채 +5', run:() => { roadmapHit(c, 60); c.debt += 5; return '고객을 지켰지만 로드맵이 밀렸습니다.'; }},
      {label:'할인으로 달랜다', desc:`비용 ${won(c.price * d.n * 3)}`, run:() => { c.cash -= c.price * d.n * 3; return '석 달 치 요금을 깎아주고 붙잡았습니다.'; }},
      {label:'원칙대로 거절', desc:`고객 -${num(d.n)}${U(c)} · 품질 +2`, run:() => { loseCust(c, d.n); c.quality += 2; return '고객은 떠났지만 제품의 방향은 지켰습니다.'; }},
    ]},
  {id:'reviewBomb', cat:'growth', icon:'chartdown', tone:'bad', bad:true,
    w:c => (c.ind === 'app' || c.ind === 'game' || c.ind === 'commerce') && c.customers > 500 ? 0.7 : 0,
    title:'별점 테러',
    text:() => '업데이트에 불만을 품은 사용자들이 별점 1점 리뷰를 쏟아내고 있습니다.',
    choices:c => [
      {label:'하나하나 답변한다', desc:'2개월간 고객지원 효율 -20% · 브랜드 +2', run:() => { addMod(c, 'csEff', 0.8, 2); c.brand += 2; return '진심이 통했습니다. 별점이 회복되고 있습니다.'; }},
      {label:'업데이트 롤백', desc:'로드맵 -40pt', run:() => { roadmapHit(c, 40); return '이전 버전으로 되돌렸습니다.'; }},
      {label:'지나가길 기다린다', desc:'브랜드 -5 · 2개월간 전환율 -10%', run:() => { c.brand -= 5; addMod(c, 'conv', 0.9, 2); return '별점은 한동안 바닥을 쳤습니다.'; }},
    ]},
  {id:'cloudCredit', cat:'money', icon:'cloud', tone:'good',
    w:c => c.month < 36 && !c.flags.credit ? 0.6 : 0,
    title:'클라우드 스타트업 크레딧',
    text:() => '클라우드 회사의 스타트업 지원 프로그램에 선정됐습니다. <b>6개월간 고객당 원가 -20%</b>',
    now:c => { c.flags.credit = 1; addMod(c, 'unitCost', 0.8, 6); return ''; }},
  {id:'union', cat:'team', icon:'users', tone:'bad', bad:true,
    w:c => c.headcount >= 40 && c.morale < 60 ? 1 : 0,
    title:'처우 개선 요구',
    text:() => '직원 대표들이 연봉과 근무 환경 개선을 공식 요구했습니다.',
    choices:c => [
      {label:'연봉 수준을 올린다', desc:'연봉 수준 120%로 · 사기 +10', run:() => { c.salaryLevel = Math.max(c.salaryLevel, 1.2); c.morale += 10; return '연봉을 올렸습니다. 분위기가 풀렸습니다.'; }},
      {label:'타운홀 미팅', desc:`비용 ${won(c.headcount * 2e5)} · 사기 +5 · 체력 -6`, run:() => { c.cash -= c.headcount * 2e5; c.morale += 5; c.founder.energy -= 6; return '솔직하게 이야기했습니다. 일부는 납득했습니다.'; }},
      {label:'지금은 어렵다', desc:'사기 -10 · 평판 -3 · 3개월간 퇴사율 1.5배', run:() => { c.morale -= 10; c.founder.rep -= 3; addMod(c, 'attr', 1.5, 3); return '실망한 사람들이 이력서를 고치기 시작했습니다.'; }},
    ]},
  {id:'blind', cat:'team', icon:'chat', tone:'bad', bad:true,
    w:c => c.headcount >= 15 && (c.morale < 45 || c.crunch === 2) ? 1.1 : 0,
    title:'익명 커뮤니티 폭로 글',
    text:() => '직장인 익명 커뮤니티에 "야근 강요, 성과 압박"이라는 글이 올라왔습니다. 조회수가 빠르게 오릅니다.',
    choices:c => [
      {label:'공개 사과하고 개선', desc:'개발 강도 보통으로 · 사기 +8 · 평판 -2', run:() => { if (c.crunch === 2) c.crunch = 1; c.morale += 8; c.founder.rep -= 2; return '잘못을 인정하고 바꾸기로 했습니다.'; }},
      {label:'법적 대응', desc:'평판 -8 · 브랜드 -4', run:() => { c.founder.rep -= 8; c.brand -= 4; story(c, 'crisis', '직원의 폭로 글에 법적 대응으로 맞섰다가 여론이 등을 돌렸다', 1, 'bad'); return '"입막음"이라는 비판이 쏟아졌습니다.'; }},
      {label:'침묵한다', desc:'평판 -5 · 사기 -4', run:() => { c.founder.rep -= 5; c.morale -= 4; return '글은 잊혔지만 사람들은 기억합니다.'; }},
    ]},
  {id:'documentary', cat:'founder', icon:'video', tone:'gold',
    w:c => c.founder.rep >= 45 && c.month > 24 && !c.flags.docu ? 0.6 : 0,
    title:'다큐멘터리 출연 제의',
    text:() => '방송사에서 창업자의 한 달을 따라가는 다큐멘터리를 찍고 싶어 합니다.',
    choices:c => [
      {label:'출연한다', desc:'체력 -10 · 브랜드 +8 · 평판 +6', run:() => { c.flags.docu = 1; c.founder.energy -= 10; c.brand += 8; c.founder.rep += 6; story(c, 'glory', '창업자의 한 달이 다큐멘터리로 방송됐다', 1, 'good'); return '방송이 나간 뒤 지원자가 늘었습니다.'; }},
      {label:'사양한다', desc:'변화 없음', run:() => { c.flags.docu = 1; return '카메라 앞보다 사무실이 편합니다.'; }},
    ]},
  {id:'officeIssue', cat:'team', icon:'alert', tone:'bad', bad:true,
    w:() => 0.4,
    init:c => ({cost:Math.max(3e6, OFFICES[c.office].rent * 0.5)}),
    title:'사무실 정전',
    text:(c, d) => `건물 전체가 하루 동안 정전됐습니다. 복구 비용 <b>${won(d.cost)}</b>, 1개월간 개발력 -10%.`,
    now:(c, d) => { c.cash -= d.cost; addMod(c, 'devMult', 0.9, 1); return ''; }},
  {id:'globalBuyer', cat:'growth', icon:'globe', tone:'gold',
    w:c => c.month > 12 && c.customers > 100 ? 0.5 : 0,
    title:'해외 바이어 미팅',
    text:() => '해외 대형 바이어가 실사 미팅을 요청했습니다. 두 달 동안 준비가 필요합니다.',
    choices:c => [
      {label:'준비한다', desc:'2개월간 영업 -10% · 결과는 두 달 뒤', run:() => { addMod(c, 'salesMult', 0.9, 2); chain(c, 'buyer', 'globalBuyerResult', 2); return '실사 자료를 준비하기 시작했습니다.'; }},
      {label:'국내에 집중', desc:'변화 없음', run:() => '지금은 국내가 먼저입니다.'},
    ]},
  {id:'globalBuyerResult', cat:'growth', icon:'globe', tone:'gold', follow:true, w:() => 0,
    init:(c, r) => ({ok:r() < 0.35 + c.quality / 200 + (c.has('i18n') ? 0.15 : 0), gain:Math.round(c.customers * (0.08 + 0.08 * r()))}),
    title:'해외 바이어의 답장',
    text:(c, d) => d.ok ? `계약이 성사됐습니다. <b>+${num(d.gain)}${U(c)}</b>, 시장 규모 영구 +5%` : '정중한 거절 메일이 왔습니다. 현지화가 부족하다는 이유였습니다.',
    now:(c, d) => { if (d.ok){ c.customers += d.gain; c.bonus.tam *= 1.05; story(c, 'growth', '첫 해외 계약을 따냈다', 1, 'good'); } return ''; }},

  /* ================= SaaS ================= */
  {id:'poc', cat:'growth', icon:'building', tone:'gold',
    w:c => c.ind === 'saas' && c.quality > 45 && !c.chains.poc ? 0.9 : 0,
    init:(c, r) => ({deal:Math.round((5e7 + c.mrr * 1.5) * (0.7 + 0.6 * r()) / 1e6) * 1e6}),
    title:'대기업 PoC 제안',
    text:() => '대기업이 3개월 시범 도입(PoC)을 제안했습니다. 성공하면 대형 계약이지만 개발팀 일부가 묶입니다.',
    choices:(c, d) => [
      {label:'수락한다', desc:`착수금 ${won(d.deal * 0.3)} · 3개월간 개발력 -20% · 결과는 석 달 뒤`, run:() => {
        c.cash += d.deal * 0.3; addMod(c, 'devMult', 0.8, 3); chain(c, 'poc', 'pocResult', 3, {deal:d.deal}); return '시범 도입이 시작됐습니다.'; }},
      {label:'제품에 집중', desc:'변화 없음', run:() => '로드맵에 집중하기로 했습니다.'},
    ]},
  {id:'pocResult', cat:'growth', icon:'building', tone:'gold', follow:true, w:() => 0,
    init:(c, r) => ({ok:r() < clamp(c.quality / 100 + 0.25, 0.3, 0.9)}),
    title:'PoC 결과 발표',
    text:(c, d) => d.ok ? `본계약이 체결됐습니다. 잔금 <b>${won(d.deal * 0.7)}</b>, 계열사 30곳 도입.` : 'PoC가 끝났지만 본계약은 무산됐습니다. "내부 사정"이라는 짧은 메일이 왔습니다.',
    now:(c, d) => { if (d.ok){ c.cash += d.deal * 0.7; c.customers += 30; c.brand += 4; cue('money'); story(c, 'growth', '석 달의 PoC 끝에 첫 대기업 본계약을 따냈다', 2, 'good'); } else c.morale -= 4; return ''; }},
  {id:'securityAudit', cat:'legal', icon:'shield', tone:'bad', bad:true,
    w:c => c.ind === 'saas' && c.customers > 50 && !c.effects().security ? 0.8 : 0,
    init:c => ({n:Math.max(2, Math.round(c.customers * 0.05))}),
    title:'고객사 보안 심사',
    text:(c, d) => `대형 고객사들이 보안 인증 증빙을 요구합니다. 없으면 ${num(d.n)}개사가 재계약을 보류합니다.`,
    choices:(c, d) => [
      {label:'외부 컨설팅으로 급히 대응', desc:`비용 ${won(8e7)}`, run:() => { c.cash -= 8e7; return '임시 대응으로 넘겼습니다. 인증은 따로 받아야 합니다.'; }},
      {label:'보안 인증 개발을 서두른다', desc:'로드맵을 정보보호 인증으로 전환 · 고객 -절반', run:() => { if (!c.has('security')) c.activeProj = 'security'; loseCust(c, d.n / 2); return '정보보호 인증 개발을 시작했습니다.'; }},
      {label:'그냥 보낸다', desc:`고객 -${num(d.n)}개사`, run:() => { loseCust(c, d.n); return '보안이 약하다는 소문이 돌기 시작했습니다.'; }},
    ]},
  {id:'channelPartner', cat:'growth', icon:'handshake', tone:'gold',
    w:c => c.ind === 'saas' && c.month > 10 && !c.flags.si ? 0.6 : 0,
    title:'SI 총판 계약 제안',
    text:() => '대형 SI 업체가 총판을 맡겠다고 합니다. 영업력은 커지지만 매출의 일부를 나눠야 합니다.',
    choices:c => [
      {label:'계약한다', desc:'12개월간 영업 성과 +40% · ARPU -10%', run:() => { c.flags.si = 1; addMod(c, 'salesMult', 1.4, 12); addMod(c, 'arpu', 0.9, 12); return '총판 계약을 맺었습니다.'; }},
      {label:'직접 판다', desc:'변화 없음', run:() => { c.flags.si = 1; return '직판을 고수하기로 했습니다.'; }},
    ]},

  /* ================= 앱 · 게임 ================= */
  {id:'featured', cat:'growth', icon:'star', tone:'good', cue:'viral',
    w:c => (c.ind === 'app' || c.ind === 'game') ? 1.1 : 0,
    init:(c, r) => ({gain:Math.round(c.I.tam * c.effects().tam * (0.002 + 0.004 * r()) * (c.quality / 60))}),
    title:'앱스토어 투데이 선정',
    text:(c, d) => `앱스토어 첫 화면에 소개됐습니다. <b>+${num(d.gain)}${U(c)}</b>`,
    now:(c, d) => { c.customers += d.gain; c.brand += 4; return ''; }},
  {id:'appReject', cat:'product', icon:'ban', tone:'bad', bad:true,
    w:c => (c.ind === 'app' || c.ind === 'game') && c.month > 3 ? 0.7 : 0,
    title:'앱 심사 거절',
    text:() => '주요 업데이트가 스토어 심사에서 거절됐습니다.',
    choices:c => [
      {label:'정책에 맞게 수정', desc:'로드맵 진행 -40pt', run:() => { roadmapHit(c, 40); return '수정 후 통과했습니다.'; }},
      {label:'이의 제기', desc:'40% 즉시 통과 · 실패 시 2개월간 전환율 -20%', run:(c2, d, r) => { if (r() < 0.4) return '이의 제기가 받아들여졌습니다.'; addMod(c, 'conv', 0.8, 2); return '거절이 유지됐습니다. 업데이트가 늦어집니다.'; }},
    ]},
  {id:'shortform', cat:'growth', icon:'video', tone:'good', cue:'viral',
    w:c => (c.ind === 'app' || c.ind === 'commerce' || c.ind === 'game') && c.customers > 50 ? 0.6 : 0,
    init:(c, r) => ({gain:Math.round(c.I.organic * (8 + 14 * r()) * (0.5 + c.brand / 50))}),
    title:'숏폼 밈이 되다',
    text:(c, d) => `우리 서비스 화면을 패러디한 숏폼 영상이 유행하고 있습니다. <b>+${num(d.gain)}${U(c)}</b>, 브랜드 +3`,
    now:(c, d) => { c.customers += d.gain; c.brand += 3; return ''; }},
  {id:'storePolicy', cat:'legal', icon:'phone', tone:'bad', bad:true,
    w:c => (c.ind === 'app' || c.ind === 'game') && c.month > 10 ? 0.5 : 0,
    title:'스토어 정책 변경',
    text:c => `앱스토어가 구독 결제 정책을 바꿨습니다.${c.has('webpay') ? ' 웹 결제를 갖춘 덕분에 영향이 적습니다.' : ' 2개월간 전환율 -12%.'}`,
    now:c => { if (!c.has('webpay')) addMod(c, 'conv', 0.88, 2); return ''; }},

  /* ================= 커머스 ================= */
  {id:'logistics', cat:'ops', icon:'truck', tone:'bad', bad:true,
    w:c => c.ind === 'commerce' ? 1.1 : 0,
    init:c => ({air:Math.round((c.last ? c.last.cogs : 1e7) * 0.15)}),
    title:'물류 대란',
    text:() => '택배 파업으로 배송이 줄줄이 밀리고 있습니다.',
    choices:(c, d) => [
      {label:'항공·퀵 긴급 배송', desc:`비용 ${won(d.air)}`, run:() => { c.cash -= d.air; return '비용을 들여 배송 약속을 지켰습니다.'; }},
      {label:'배송 지연 공지', desc:'1개월간 이탈 +3%p · 브랜드 -4', run:() => { addMod(c, 'churnAdd', 0.03, 1); c.brand -= 4; return '고객 불만이 쌓였습니다.'; }},
    ]},
  {id:'counterfeit', cat:'ops', icon:'box', tone:'bad', bad:true,
    w:c => c.ind === 'commerce' && c.customers > 300 ? 0.7 : 0,
    init:c => ({cost:Math.round(Math.max(2e7, c.mrr * 0.25))}),
    title:'불량 제품 클레임',
    text:() => '특정 생산분에서 불량이 발견됐습니다. 사진이 커뮤니티에 올라오기 시작했습니다.',
    choices:(c, d) => [
      {label:'전량 회수·환불', desc:`비용 ${won(d.cost)} · 브랜드 +3`, run:() => { c.cash -= d.cost; c.brand += 3; story(c, 'crisis', `불량 제품을 전량 회수했다. ${won(d.cost)}이 들었지만 신뢰는 남았다`, 1); return '빠른 회수로 오히려 신뢰를 얻었습니다.'; }},
      {label:'개별 보상', desc:`비용 ${won(d.cost * 0.2)} · 브랜드 -4`, run:() => { c.cash -= d.cost * 0.2; c.brand -= 4; return '불만이 완전히 가라앉지는 않았습니다.'; }},
    ]},
  {id:'holiday', cat:'growth', icon:'gift', tone:'gold',
    w:c => c.ind === 'commerce' && (monOf(c.month) === 1 || monOf(c.month) === 8) && c.customers > 100 ? 2.5 : 0,
    init:(c, r) => ({cost:Math.round(Math.max(3e7, c.mrr * 0.4)), hit:r()}),
    title:'명절 특수',
    text:() => '명절 선물 수요가 몰리는 시기입니다. 재고를 늘릴까요?',
    choices:(c, d) => [
      {label:'재고를 두 배로', desc:`비용 ${won(d.cost)} · 결과는 수요에 따라`, run:() => {
        c.cash -= d.cost;
        if (d.hit < 0.65){ const g = Math.round(d.cost / c.I.price * 1.4); c.customers += g; c.cash += d.cost * 1.3; return `완판했습니다. 신규 +${num(g)}명.`; }
        return '수요가 예상보다 적어 재고가 남았습니다.'; }},
      {label:'평소대로', desc:'변화 없음', run:() => '무리하지 않았습니다.'},
    ]},
  {id:'supplierHike', cat:'ops', icon:'chartup', tone:'bad', bad:true,
    w:c => c.ind === 'commerce' && c.month > 6 ? 0.6 : 0,
    title:'원자재 가격 급등',
    text:() => '원자재 값이 올랐습니다. <b>6개월간 고객당 원가 +10%</b>',
    now:c => { addMod(c, 'unitCost', 1.1, 6); return ''; }},

  /* ================= 핀테크 ================= */
  {id:'fss', cat:'legal', icon:'gov', tone:'bad', bad:true,
    w:c => c.ind === 'fintech' && c.month > 6 ? 0.8 : 0,
    init:c => ({fine:Math.max(5e7, c.mrr * 0.8)}),
    title:'금융당국 현장 검사',
    text:() => '금융감독원이 현장 검사를 나왔습니다. 2주 동안 자료 요청이 쏟아집니다.',
    choices:(c, d) => [
      {label:'전담팀을 꾸린다', desc:'1개월간 개발력 -15% · 비용 3,000만', run:() => { addMod(c, 'devMult', 0.85, 1); c.cash -= 3e7; return '깔끔하게 검사를 마쳤습니다.'; }},
      {label:'최소한으로 대응', desc:`40% 확률로 제재 (과징금 ${won(d.fine)}, 브랜드 -6)`, run:(c2, d2, r) => { if (r() < 0.4){ c.cash -= d.fine; c.brand -= 6; story(c, 'crisis', '금융당국 검사에서 제재를 받았다', 1, 'bad'); return '제재 처분을 받았습니다.'; } return '무사히 넘어갔습니다.'; }},
    ]},
  {id:'phishing', cat:'legal', icon:'lock', tone:'bad', bad:true,
    w:c => c.ind === 'fintech' && c.customers > 2000 && !c.effects().fraudShield ? 1 : 0,
    init:c => ({cost:Math.round(Math.max(3e7, c.mrr * 0.5))}),
    title:'금융사기 악용 사고',
    text:() => '보이스피싱 조직이 우리 서비스를 송금 통로로 악용했습니다. 피해자들이 보상을 요구합니다.<br><small>이상거래탐지(FDS)가 있었다면 막을 수 있었습니다.</small>',
    choices:(c, d) => [
      {label:'선제 보상', desc:`비용 ${won(d.cost)} · 브랜드 +2`, run:() => { c.cash -= d.cost; c.brand += 2; return '피해자에게 먼저 보상했습니다.'; }},
      {label:'약관대로', desc:'브랜드 -8 · 2개월간 이탈 +1.5%p', run:() => { c.brand -= 8; addMod(c, 'churnAdd', 0.015, 2); return '"책임 회피"라는 기사가 났습니다.'; }},
    ]},
  {id:'bankPartner', cat:'growth', icon:'bank', tone:'gold',
    w:c => c.ind === 'fintech' && c.has('license') && !c.flags.bank ? 0.8 : 0,
    title:'시중은행 제휴 제안',
    text:() => '시중은행이 앱 안에 우리 서비스를 넣자고 제안했습니다.',
    choices:c => [
      {label:'제휴한다', desc:'시장 규모 영구 +15% · ARPU -5%', run:() => { c.flags.bank = 1; c.bonus.tam *= 1.15; addMod(c, 'arpu', 0.95, 120); c.log('은행 제휴', true); story(c, 'growth', '시중은행과 손을 잡았다', 1, 'good'); return '은행 고객에게 서비스가 노출되기 시작했습니다.'; }},
      {label:'독립을 지킨다', desc:'변화 없음', run:() => { c.flags.bank = 1; return '우리 브랜드로 가기로 했습니다.'; }},
    ]},

  /* ================= 게임 ================= */
  {id:'seasonBuzz', cat:'growth', icon:'flag', tone:'gold',
    w:c => c.ind === 'game' && c.flags.lastSeason && c.month - c.flags.lastSeason <= 1 ? 3 : 0,
    init:(c, r) => ({hit:r() * (0.6 + c.quality / 120)}),
    title:'새 시즌 반응',
    text:(c, d) => d.hit > 0.75 ? '새 시즌이 커뮤니티를 뒤집어 놓았습니다. 접속자 수가 기록을 경신했습니다.' : d.hit > 0.35 ? '새 시즌 반응은 무난합니다.' : '새 시즌이 혹평을 받았습니다. "밸런스 붕괴"라는 글이 쏟아집니다.',
    now:(c, d) => {
      if (d.hit > 0.75){ c.customers += Math.round(c.customers * 0.12 + 500); c.brand += 6; story(c, 'growth', '새 시즌이 흥행하며 동시 접속자 기록을 갈아치웠다', 1, 'good'); }
      else if (d.hit <= 0.35){ c.brand -= 4; addMod(c, 'churnAdd', 0.02, 2); }
      return ''; }},
  {id:'gachaReg', cat:'legal', icon:'scale', tone:'bad', bad:true,
    w:c => c.ind === 'game' && c.month > 12 && !c.effects().gachaSafe ? 0.9 : 0,
    title:'확률형 아이템 규제',
    text:() => '확률형 아이템 표기 의무화 법안이 통과됐습니다. 지금 BM으로는 위반 소지가 있습니다.',
    choices:c => [
      {label:'즉시 BM 개편', desc:'로드맵 -40pt · 6개월간 ARPU -8% · 브랜드 +3', run:() => { roadmapHit(c, 40); addMod(c, 'arpu', 0.92, 6); c.brand += 3; return '확률을 공개하고 BM을 고쳤습니다.'; }},
      {label:'버틴다', desc:'50% 확률로 과징금과 브랜드 -10', run:(c2, d, r) => { if (r() < 0.5){ c.cash -= Math.max(5e7, c.mrr * 0.8); c.brand -= 10; return '과징금이 부과되고 기사가 쏟아졌습니다.'; } return '아직은 괜찮습니다.'; }},
    ]},
  {id:'streamer', cat:'growth', icon:'video', tone:'good', cue:'viral',
    w:c => c.ind === 'game' && c.quality > 35 ? 0.9 : 0,
    init:(c, r) => ({gain:Math.round((3000 + c.customers * 0.06) * (0.4 + r()) * (c.quality / 60))}),
    title:'유명 스트리머의 방송',
    text:(c, d) => `구독자 수백만의 스트리머가 우리 게임을 6시간 동안 방송했습니다. <b>+${num(d.gain)}명</b>`,
    now:(c, d) => { c.customers += d.gain; c.brand += 4; return ''; }},
  {id:'cheaters', cat:'product', icon:'bug', tone:'bad', bad:true,
    w:c => c.ind === 'game' && c.customers > 5000 ? 0.8 : 0,
    title:'핵·매크로 대란',
    text:() => '불법 프로그램 사용자가 랭킹을 휩쓸고 있습니다. 정상 유저들이 분노하고 있습니다.',
    choices:c => [
      {label:'보안팀 총동원', desc:'1개월간 개발력 -15% · 브랜드 +2', run:() => { addMod(c, 'devMult', 0.85, 1); c.brand += 2; return '대규모 계정 정지를 단행했습니다.'; }},
      {label:'다음 패치 때', desc:'2개월간 이탈 +2%p · 브랜드 -4', run:() => { addMod(c, 'churnAdd', 0.02, 2); c.brand -= 4; return '유저들이 하나둘 떠나고 있습니다.'; }},
    ]},

  /* ================= 헬스케어 ================= */
  {id:'hospitalPilot', cat:'growth', icon:'pulse', tone:'gold',
    w:c => c.ind === 'health' && c.quality > 40 && !c.chains.pilot ? 0.9 : 0,
    title:'대학병원 시범 도입',
    text:() => '대학병원 한 곳이 4개월 시범 도입을 제안했습니다. 의료진 요구사항을 맞추려면 개발팀이 붙어야 합니다.',
    choices:c => [
      {label:'수락한다', desc:'3개월간 개발력 -15% · 결과는 넉 달 뒤', run:() => { addMod(c, 'devMult', 0.85, 3); chain(c, 'pilot', 'pilotResult', 4); return '병원 현장에 팀이 상주하기 시작했습니다.'; }},
      {label:'아직 이르다', desc:'변화 없음', run:() => '제품을 더 다듬기로 했습니다.'},
    ]},
  {id:'pilotResult', cat:'growth', icon:'pulse', tone:'gold', follow:true, w:() => 0,
    init:(c, r) => ({ok:r() < clamp(c.quality / 100 + 0.2, 0.3, 0.9)}),
    title:'시범 도입 결과',
    text:(c, d) => d.ok ? '병원이 정식 도입을 결정하고, 학회에서 사례를 발표했습니다. <b>+12곳, 브랜드 +8</b>' : '현장 반응은 좋았지만 예산 문제로 정식 도입이 미뤄졌습니다.',
    now:(c, d) => { if (d.ok){ c.customers += 12; c.brand += 8; story(c, 'growth', '대학병원 시범 도입이 성공하며 학회에 사례가 소개됐다', 2, 'good'); } return ''; }},
  {id:'medLaw', cat:'legal', icon:'gov', tone:'gold',
    w:c => c.ind === 'health' && c.month > 18 && !c.flags.medlaw ? 0.7 : 0,
    title:'원격의료 법 개정 논의',
    text:() => '국회에서 원격의료 확대 법안이 논의되고 있습니다.',
    choices:c => [
      {label:'협회 활동에 적극 참여', desc:'비용 5,000만 · 체력 -6 · 60% 확률로 시장 규모 +20%', run:(c2, d, r) => { c.flags.medlaw = 1; c.cash -= 5e7; c.founder.energy -= 6; if (r() < 0.6){ c.bonus.tam *= 1.2; story(c, 'growth', '원격의료 법 개정에 힘을 보탰고, 법은 통과됐다', 1, 'good'); return '법안이 통과됐습니다. 시장이 넓어졌습니다.'; } return '법안은 다음 국회로 넘어갔습니다.'; }},
      {label:'관망한다', desc:'변화 없음', run:() => { c.flags.medlaw = 1; return '지켜보기로 했습니다.'; }},
    ]},
  {id:'kol', cat:'growth', icon:'star', tone:'good',
    w:c => c.ind === 'health' && c.quality > 50 ? 0.6 : 0,
    title:'유명 전문의의 추천',
    text:() => '방송에 자주 나오는 전문의가 강연에서 우리 서비스를 언급했습니다. <b>+5곳, 브랜드 +6</b>',
    now:c => { c.customers += 5; c.brand += 6; return ''; }},
]);
