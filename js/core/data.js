'use strict';
/* =====================================================================
   CORE / DATA — 밸런스 상수와 공용 도우미 (DOM 없음 · 서버와 공유)
   ===================================================================== */
const GAME_VERSION = '1.3';   // 1.1: 파산 직전 「벼랑 끝」 결정 · 1.2: 이사회 배틀 · 후반 장편 사건
const MAX_MONTHS = 120, START_YEAR = 2027, START_CASH = 5e7;

/* ---------- 도우미 ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function grp(n){ const s = String(Math.round(Math.abs(n))); return (n < 0 && Math.round(Math.abs(n)) ? '-' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function fx(v, d){ return d === 0 ? grp(v) : v.toFixed(d).replace(/\.?0+$/, ''); }
function won(x){
  if (!isFinite(x)) return '∞';
  const s = x < 0 ? '-' : ''; x = Math.abs(x);
  if (x >= 1e12) return s + fx(x / 1e12, x >= 1e14 ? 0 : x >= 1e13 ? 1 : 2) + '조';
  if (x >= 1e8)  return s + fx(x / 1e8, x >= 1e11 ? 0 : x >= 1e10 ? 1 : 2) + '억';
  if (x >= 1e4)  return s + grp(x / 1e4) + '만';
  return s + grp(x) + '원';
}
const num = x => grp(x);
const pct = (x, d = 1) => (x * 100).toFixed(d) + '%';
const yearOf = m => START_YEAR + Math.floor((m - 1) / 12);
const monOf = m => (m - 1) % 12 + 1;
const ym = m => `${yearOf(m)}년 ${monOf(m)}월`;
const ymS = m => `${String(yearOf(m)).slice(2)}.${String(monOf(m)).padStart(2, '0')}`;
const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const speedMult = months => 1 + Math.max(0, MAX_MONTHS - months) / MAX_MONTHS;
function niceStep(x){ if (x <= 0) return 0; let p = 1; while (p * 10 <= x) p *= 10; while (p > x) p /= 10; const f = x / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }
/* 한국어 조사 — 받침 유무 */
function josa(word, pair){
  const ch = String(word).charCodeAt(String(word).length - 1);
  const has = ch >= 0xac00 && ch <= 0xd7a3 ? (ch - 0xac00) % 28 > 0 : /[013678lmnr]$/i.test(String(word));
  const [a, b] = pair.split('/'); return word + (has ? a : b);
}

/* ---------- 업종 ---------- */
const IND = {
  saas: {key:'saas', code:'SAAS', name:'B2B SaaS', short:'SaaS', icon:'puzzle', stars:2, unit:'개사', who:'고객사',
    desc:'기업용 협업툴. 영업과 품질이 성장 엔진이고, 이탈이 낮아 기업가치 배수가 큽니다.',
    tip:'영업 인력과 엔터프라이즈 플랜이 성장 엔진입니다. 보안 인증을 일찍 따두세요.',
    price:300000, market:330000, minP:50000, maxP:1500000, pStep:10000, elasticity:1.1,
    churn:0.028, unitCost:30000, fee:0.03, tam:80000, csCap:60, salesRate:6,
    viral:0.008, organic:4, contentYield:1.6, prCost:2e7, decay:0,
    cac:{search:2.4e6, social:3.4e6, partner:1.5e6}, capB:{search:1.5e8, social:2.5e8, partner:4e8}, multiple:9,
    rivalNames:['워크플로우','팀노트','오피스허브','싱크웍스','데스크원','플로잇'], giantSuffix:'클라우드',
    rivalMore:['결재왕','칸반하우스','스프레드원','메일링크','미팅룸','업무다락','클립보드','정시퇴근','에이전다','회의록닷컴']},
  app: {key:'app', code:'APP', name:'구독형 앱', short:'앱', icon:'phone', stars:3, unit:'명', who:'구독자',
    desc:'B2C 구독 앱. 광고와 바이럴 싸움입니다. 이탈이 높고 앱스토어 수수료가 30%입니다.',
    tip:'이탈률과의 전쟁입니다. 웹 결제와 커뮤니티 기능으로 수익성과 리텐션을 잡으세요.',
    price:9900, market:11000, minP:1900, maxP:29900, pStep:100, elasticity:1.6,
    churn:0.075, unitCost:400, fee:0.30, tam:3000000, csCap:8000, salesRate:30,
    viral:0.015, organic:90, contentYield:220, prCost:1.5e7, decay:0,
    cac:{search:16000, social:10000, partner:7000}, capB:{search:1.2e8, social:4e8, partner:2e8}, multiple:5,
    rivalNames:['핏모아','루틴메이트','마인드온','스터디캣','하루한컷','데일리업'], giantSuffix:'랩스',
    rivalMore:['밤산책','오늘의습관','물마시기','토끼잠','글쓰는밤','한줄일기','걸음수','잠깐명상','동네친구','포토로그']},
  commerce: {key:'commerce', code:'COM', name:'D2C 커머스', short:'커머스', icon:'box', stars:3, unit:'명', who:'회원',
    desc:'정기배송 커머스. 매출은 빨리 크지만 원가가 높아 마진이 얇습니다.',
    tip:'매출은 쉽게 늘지만 현금이 빨리 탑니다. 물류 자동화와 PB 상품으로 마진을 만드세요.',
    price:45000, market:48000, minP:15000, maxP:120000, pStep:1000, elasticity:1.8,
    churn:0.06, unitCost:28000, fee:0.03, tam:1500000, csCap:1200, salesRate:15,
    viral:0.018, organic:25, contentYield:40, prCost:1.5e7, decay:0,
    cac:{search:6e4, social:4.5e4, partner:3e4}, capB:{search:1.5e8, social:4e8, partner:2.5e8}, multiple:3,
    rivalNames:['신선한끼','매일장보기','박스앤','그린바구니','데일리박스','오늘한상'], giantSuffix:'마켓',
    rivalMore:['새벽시장','장바구니앤','못난이농장','동네정육','반찬가게','한입과일','빵집지도','꾸러미','산지직송','제철한상']},
  fintech: {key:'fintech', code:'FIN', name:'핀테크', short:'핀테크', icon:'card', stars:3, unit:'명', who:'이용자',
    desc:'개인 자산관리 구독 서비스. 전자금융업 등록 전에는 시장의 30%만 열려 있습니다.',
    tip:'초반에 전자금융업 등록을 서두르세요. 등록 전에는 시장의 30%만 열려 있습니다. 신뢰가 곧 성장입니다.',
    price:7900, market:8900, minP:1900, maxP:19900, pStep:100, elasticity:1.3,
    churn:0.03, unitCost:900, fee:0.02, tam:2500000, csCap:6000, salesRate:20,
    viral:0.014, organic:85, contentYield:180, prCost:1.5e7, decay:0,
    cac:{search:20000, social:14000, partner:8000}, capB:{search:1.2e8, social:3e8, partner:3e8}, multiple:7,
    gate:{proj:'license', tam:0.3},
    rivalNames:['머니로그','페이링','자산노트','핀다움','캐시플로','코인박스'], giantSuffix:'페이',
    rivalMore:['잔돈모아','더치페이지','가계부요정','적금친구','동전통','카드지기','월급날','환전소','소비일기','이자계산기']},
  game: {key:'game', code:'GAME', name:'모바일 게임', short:'게임', icon:'gamepad', stars:3, unit:'명', who:'유저',
    desc:'시즌패스 기반 모바일 게임. 콘텐츠가 빨리 낡아 꾸준한 업데이트가 필요하고, 흥행 변동이 큽니다.',
    tip:'품질이 매달 더 빨리 떨어집니다. 시즌 업데이트를 주기적으로 돌리고, 바이럴로 폭발을 노리세요.',
    price:12000, market:13000, minP:3000, maxP:39000, pStep:500, elasticity:1.7,
    churn:0.085, unitCost:300, fee:0.30, tam:2500000, csCap:15000, salesRate:5,
    viral:0.02, organic:140, contentYield:220, prCost:1.2e7, decay:1.0,
    cac:{search:18000, social:9000, partner:6000}, capB:{search:1e8, social:5e8, partner:2e8}, multiple:4,
    rivalNames:['스튜디오 하늘','픽셀하우스','루나게임즈','블루포션','드래곤테일','모노웍스'], giantSuffix:'엔터테인먼트',
    rivalMore:['고양이성','망치공방','달토끼게임즈','슬라임하우스','성냥팔이','레트로팩','버섯왕국','던전빵집','종이배','두더지랩']},
  health: {key:'health', code:'MED', name:'디지털 헬스케어', short:'헬스케어', icon:'pulse', stars:2, unit:'곳', who:'병원',
    desc:'병원용 진료 SaaS. 인허가 전에는 도입이 더디지만, 한번 들어가면 거의 떠나지 않습니다.',
    tip:'식약처 인허가가 핵심입니다. 그 전까지는 전환율이 크게 낮으니, 개발력을 먼저 키우세요.',
    price:450000, market:480000, minP:100000, maxP:2000000, pStep:10000, elasticity:0.9,
    churn:0.015, unitCost:60000, fee:0.03, tam:30000, csCap:40, salesRate:3.5,
    viral:0.004, organic:2, contentYield:1.0, prCost:2e7, decay:0,
    cac:{search:3.5e6, social:5e6, partner:2e6}, capB:{search:1e8, social:1.5e8, partner:4e8}, multiple:11,
    gate:{proj:'mfds', conv:0.4},
    rivalNames:['메디브릿지','닥터노트','케어링크','바이탈랩','클리닉원','헬시로그'], giantSuffix:'헬스케어',
    rivalMore:['약알림','동네의원','숨쉬기','튼튼관절','잠닥터','마음상담소','진료예약','비타민로그','혈압일기','걷기처방']},
};
const IND_KEYS = Object.keys(IND);

const DIFFS = {
  easy:   {key:'easy',   name:'쉬움',   cash:1.6, score:0.7, evBad:0.75, rescue:2, desc:'자본금 8,000만 · 악재 적음 · 파산 직전 기회 2번 · 점수 ×0.7'},
  normal: {key:'normal', name:'보통',   cash:1,   score:1,   evBad:1,    rescue:1, desc:'자본금 5,000만 · 파산 직전 기회 1번 · 점수 ×1.0'},
  hard:   {key:'hard',   name:'어려움', cash:0.6, score:1.3, evBad:1.3,  rescue:1, desc:'자본금 3,000만 · 악재 많음 · 파산 직전 기회 1번 · 점수 ×1.3'},
};

/* ---------- 창업자 배경 · 공동창업자 ---------- */
const BACKGROUNDS = {
  dev:     {key:'dev',     name:'개발자 출신',   desc:'직접 코드를 짭니다. 품질 +8, 개발력 +10%.', cash:1, quality:8, brand:0, rep:20, hustle:1, dev:1.1, val:1},
  sales:   {key:'sales',   name:'영업 출신',     desc:'발로 뛰어 계약을 따옵니다. 창업자 직접 영업 ×1.8.', cash:1, quality:0, brand:2, rep:25, hustle:1.8, dev:1, val:1},
  consult: {key:'consult', name:'컨설턴트 출신', desc:'숫자로 투자자를 설득합니다. 투자 밸류 +8%, 이사회 신뢰 +10.', cash:1.1, quality:0, brand:0, rep:30, hustle:1, dev:1, val:1.08},
  student: {key:'student', name:'대학생 창업',   desc:'잃을 게 없습니다. 자본금 ×0.7, 체력 회복 +2, 점수 ×1.1.', cash:0.7, quality:0, brand:0, rep:10, hustle:1.2, dev:1, val:1, energy:2, score:1.1},
  serial:  {key:'serial',  name:'연쇄 창업자',   desc:'한 번 해봤습니다. 자본금 ×1.6, 브랜드 +8, 평판 +25.', cash:1.6, quality:4, brand:8, rep:45, hustle:1.2, dev:1, val:1.05, lock:'firstExit'},
};
const COFOUNDERS = {
  none:   {key:'none',   name:'혼자 시작',      equity:0,    role:null,     desc:'지분 100%를 지킵니다. 대신 모든 짐을 혼자 집니다 (체력 소모 +30%).'},
  tech:   {key:'tech',   name:'개발자 친구',    equity:0.3,  role:'dev',    desc:'개발력이 크게 늘고 기술 판단을 맡깁니다. 지분 30%.'},
  sales:  {key:'sales',  name:'영업 선배',      equity:0.25, role:'sales',  desc:'첫 고객들을 직접 데려옵니다. 지분 25%.'},
  design: {key:'design', name:'디자이너 동기',  equity:0.25, role:'design', desc:'첫인상이 달라집니다. 전환율과 PMF가 오릅니다. 지분 25%.'},
};

/* ---------- 직군 · 임원 · 사무실 ---------- */
const ROLE_KEYS = ['dev', 'sales', 'mkt', 'cs', 'ops', 'design'];
const ROLES = {
  dev:    {label:'개발자',   salary:550e4, color:'#3f6e9e', icon:'code',     desc:'개발력 → 품질·로드맵'},
  sales:  {label:'영업',     salary:420e4, color:'#b8862b', icon:'handshake',desc:'계약·제휴 체결 (석 달 적응)'},
  mkt:    {label:'마케터',   salary:450e4, color:'#a8466e', icon:'megaphone',desc:'광고 집행 역량 +2,500만/월'},
  cs:     {label:'고객지원', salary:320e4, color:'#3c8562', icon:'headset',  desc:'고객 응대 (부족하면 이탈 증가)'},
  ops:    {label:'경영지원', salary:400e4, color:'#6d5c97', icon:'folder',   desc:'관리 부담 12명분 완화, 채용 +2'},
  design: {label:'디자이너', salary:480e4, color:'#c2683a', icon:'pen',      desc:'전환율·이탈·PMF 개선 (개발자 6명당 1명 적정)'},
};
const EXECS = {
  cto: {name:'CTO',     icon:'cpu',      salary:1800e4, equity:2,   req:0, desc:'개발력 +30%, 기술부채 발생 -30%'},
  cpo: {name:'CPO',     icon:'target',   salary:1500e4, equity:1,   req:1, desc:'전환율 +10%, PMF +8'},
  cmo: {name:'CMO',     icon:'megaphone',salary:1500e4, equity:1,   req:2, desc:'광고 관리 역량 ×1.6'},
  vps: {name:'영업 VP', icon:'handshake',salary:1500e4, equity:1,   req:2, desc:'영업 성과 +30%'},
  coo: {name:'COO',     icon:'gear',     salary:1600e4, equity:1,   req:2, desc:'관리 부담 -40명분, 채용 +5, 사기 +5, 창업자 체력 소모 감소'},
  cfo: {name:'CFO',     icon:'doc',      salary:1600e4, equity:0.8, req:2, desc:'투자 밸류 +15%, 대출 한도 +50%, IPO 필수'},
};
const OFFICES = [
  {name:'원룸 사무실',   seats:4,   rent:7e5,   cost:0,     cols:2,  rows:2, theme:'garage', slots:2},
  {name:'공유오피스',    seats:12,  rent:6e6,   cost:1.2e7, cols:4,  rows:3, theme:'cowork', slots:3},
  {name:'사무실 한 층',  seats:35,  rent:2.2e7, cost:6e7,   cols:7,  rows:5, theme:'floor',  slots:5},
  {name:'빌딩 세 개 층', seats:120, rent:8e7,   cost:3e8,   cols:10, rows:8, theme:'tower',  slots:7},
  {name:'본사 사옥',     seats:400, rent:2.5e8, cost:1.5e9, cols:10, rows:8, theme:'hq',     slots:8},
];
const FOUNDER_SALARY = [{n:'무급', v:0}, {n:'최저 생활비', v:250e4}, {n:'시장가', v:900e4}];

/* ---------- 핵심 인재 특성 ---------- */
const TRAITS = {
  genius:  {name:'천재형',   desc:'혼자 몫이 두 배. 대신 마음이 쉽게 흔들립니다.', loyal:-0.8},
  leader:  {name:'리더형',   desc:'같은 직군 전체 성과 +12%, 회사 사기 +3.', loyal:0.2},
  steady:  {name:'꾸준형',   desc:'화려하진 않지만 좀처럼 떠나지 않습니다.', loyal:0.9},
  star:    {name:'업계 스타', desc:'이름값으로 브랜드가 오르고 채용이 쉬워집니다.', loyal:-0.3},
  mentor:  {name:'멘토형',   desc:'같은 직군 신입의 적응 속도가 크게 빨라집니다.', loyal:0.4},
  hustler: {name:'야망가',   desc:'성과 ×1.5. 대신 1년마다 더 큰 몫을 요구합니다.', loyal:-0.4},
};
const TRAIT_KEYS = Object.keys(TRAITS);

/* ---------- 경쟁사 ---------- */
const RIVAL_TYPES = {
  cheap: {name:'가격 파괴형', desc:'싼 가격과 물량 공세. 현금을 빠르게 태웁니다.', price:0.8, q:[14,26], qGrow:0.18, b0:8,  bGrow:0.9,  share:0.10, runway:[14,22], enter:[2,7]},
  tech:  {name:'기술 중심형', desc:'제품이 좋고 꾸준합니다. 시간이 갈수록 무서워집니다.', price:1.05, q:[30,42], qGrow:0.6,  b0:4,  bGrow:0.35, share:0.08, runway:[20,30], enter:[1,10]},
  giant: {name:'대기업 신사업', desc:'자본이 끝없습니다. 늦게 들어오지만 한번 들어오면 크게 흔듭니다.', price:0.95, q:[38,50], qGrow:0.35, b0:25, bGrow:0.6, share:0.14, runway:[999,999], enter:[20,38]},
};
const GIANTS = ['한빛그룹','대양그룹','메가테크','유니버스','타이탄','네오플래닛','동방그룹','청운그룹','대한산업','오성그룹','미래물산','태평양그룹','한라테크','금강그룹','백두그룹','온누리그룹'];

/* ---------- 로드맵 ---------- */
const PROJECTS = [
  // 공통
  {id:'onboard',   name:'온보딩 개선',             icon:'door',    cost:60,   desc:'가입 전환율 +15%', apply:e => { e.conv *= 1.15; }},
  {id:'brandkit',  name:'브랜드 리뉴얼',           icon:'pen',     cost:80,   desc:'브랜드 즉시 +8, 전환율 +5%', apply:e => { e.conv *= 1.05; }, onDone:c => { c.brand = Math.min(100, c.brand + 8); }},
  {id:'billing',   name:'결제·구독 관리 고도화',   icon:'card',    cost:90,   desc:'이탈률 -12%', apply:e => { e.churn *= 0.88; }},
  {id:'dataroom',  name:'투자자 리포팅 자동화',     icon:'doc',     cost:90,   desc:'이사회 신뢰 하락 완화, IR 기간 2개월 → 1개월', apply:e => { e.raiseFast = true; e.boardCalm = true; }},
  {id:'designsys', name:'디자인 시스템',           icon:'grid',    cost:100,  desc:'디자이너 효과 ×1.3, 품질 즉시 +4', apply:e => { e.designMult *= 1.3; }, onDone:c => { c.quality = Math.min(100, c.quality + 4); }},
  {id:'referral',  name:'추천인 프로그램',         icon:'gift',    cost:110,  desc:'추천 유입 +60%', apply:e => { e.viral *= 1.6; }},
  {id:'analytics', name:'데이터 분석 인프라',      icon:'chart',   cost:120,  desc:'마케팅 효율 +12%', apply:e => { e.mktEff *= 1.12; }},
  {id:'pricing',   name:'가격 실험 플랫폼',        icon:'tag',     cost:130,  req:['analytics'], desc:'가격 저항 -8%', apply:e => { e.priceTol *= 1.08; }},
  {id:'i18n',      name:'다국어·현지화',           icon:'globe',   cost:140,  desc:'해외 진출의 선행 조건, 전환율 +3%', apply:e => { e.conv *= 1.03; }},
  {id:'automation',name:'사내 업무 자동화',        icon:'gear',    cost:150,  desc:'관리 부담 15명분 완화, 고객지원 효율 +15%', apply:e => { e.opsBonus += 15; e.csEff *= 1.15; }},
  {id:'crm',       name:'고객 성공 플랫폼',        icon:'headset', cost:160,  desc:'고객지원 효율 +40%, 이탈률 -5%', apply:e => { e.csEff *= 1.4; e.churn *= 0.95; }},
  {id:'uptime',    name:'무중단 배포·모니터링',    icon:'pulse',   cost:160,  desc:'서버 장애 위험 -70%, 기술부채 발생 -15%', apply:e => { e.outage *= 0.3; e.debtGen *= 0.85; }},
  {id:'mobile',    name:'모바일 앱 출시',          icon:'phone',   cost:180,  ind:['saas','commerce','fintech','health'], desc:'시장 규모 +25%, 전환율 +8%', apply:e => { e.tam *= 1.25; e.conv *= 1.08; }},
  {id:'infra',     name:'인프라 비용 최적화',      icon:'cloud',   cost:180,  desc:'고객당 원가 -30%', apply:e => { e.unitCost *= 0.7; }},
  {id:'security',  name:'정보보호 인증 (ISMS)',    icon:'shield',  cost:200,  desc:'유출 사고 차단, 이탈률 -5%', apply:e => { e.security = true; e.churn *= 0.95; }},
  {id:'refactor',  name:'아키텍처 리팩터링',       icon:'broom',   cost:250,  desc:'즉시 기술부채 -40, 개발 속도 +10%', apply:e => { e.devMult *= 1.1; }, onDone:c => { c.debt = Math.max(0, c.debt - 40); }},
  {id:'api',       name:'파트너 API',              icon:'plug',    cost:280,  desc:'제휴·파트너 채널 해금', apply:e => { e.partner = true; }},
  {id:'ai',        name:'AI 기능 탑재',            icon:'spark',   cost:420,  req:['analytics'], key:true, desc:'전환율 +20%, 가격 저항 -15%', apply:e => { e.conv *= 1.2; e.priceTol *= 1.15; e.aiReady = true; }},
  {id:'sea',       name:'동남아 진출',             icon:'globe',   cost:450,  req:['i18n'], key:true, desc:'시장 규모 +40% (가격 저항 +5%)', apply:e => { e.tam *= 1.4; e.priceTol *= 0.95; }},
  {id:'japan',     name:'일본 진출',               icon:'globe',   cost:500,  req:['i18n'], key:true, desc:'시장 규모 +60%', apply:e => { e.tam *= 1.6; }},
  {id:'europe',    name:'유럽 진출 (GDPR)',        icon:'globe',   cost:900,  req:['usa','security'], key:true, desc:'시장 규모 +50%', apply:e => { e.tam *= 1.5; }},
  {id:'usa',       name:'미국 진출',               icon:'flag',    cost:1000, req:['japan'], key:true, desc:'시장 규모 +150%', apply:e => { e.tam *= 2.5; }},
  {id:'llm',       name:'자체 AI 모델',            icon:'cpu',     cost:1200, req:['ai'], key:true, desc:'전환율 +15%, 원가 -15%, 기업가치 배수 +10%', apply:e => { e.conv *= 1.15; e.unitCost *= 0.85; e.multBonus *= 1.1; }},
  {id:'platform',  name:'플랫폼화',                icon:'layers',  cost:1400, req:['api','ai'], key:true, desc:'ARPU +25%, 추천 +40%, 전환율 +10%', apply:e => { e.arpu *= 1.25; e.viral *= 1.4; e.conv *= 1.1; }},
  // SaaS
  {id:'sso',       name:'통합인증·권한관리',        icon:'key',     cost:150,  ind:['saas'], desc:'이탈률 -8%', apply:e => { e.churn *= 0.92; }},
  {id:'enterprise',name:'엔터프라이즈 플랜',        icon:'building',cost:260,  ind:['saas'], req:['security'], key:true, desc:'ARPU +40%, 영업 성과 +25%', apply:e => { e.arpu *= 1.4; e.salesMult *= 1.25; }},
  {id:'csap',      name:'공공 클라우드 인증',       icon:'gov',     cost:350,  ind:['saas'], req:['security'], desc:'시장 규모 +30%', apply:e => { e.tam *= 1.3; }},
  {id:'appstore',  name:'앱 마켓플레이스',          icon:'grid',    cost:600,  ind:['saas'], req:['api'], desc:'ARPU +10%, 추천 +20%', apply:e => { e.arpu *= 1.1; e.viral *= 1.2; }},
  // 앱
  {id:'widget',    name:'위젯·알림 고도화',         icon:'bell',    cost:90,   ind:['app'], desc:'이탈률 -8%', apply:e => { e.churn *= 0.92; }},
  {id:'family',    name:'가족 요금제',             icon:'users',   cost:140,  ind:['app'], desc:'ARPU +12%, 이탈률 -7%', apply:e => { e.arpu *= 1.12; e.churn *= 0.93; }},
  {id:'webpay',    name:'웹 결제 도입',            icon:'card',    cost:150,  ind:['app','game'], key:true, desc:'스토어 수수료 30% → 15%', apply:e => { e.fee = Math.min(e.fee, 0.15); }},
  {id:'premium',   name:'프리미엄 요금제',          icon:'gem',     cost:160,  ind:['app'], desc:'ARPU +25%', apply:e => { e.arpu *= 1.25; }},
  {id:'community', name:'커뮤니티 기능',            icon:'chat',    cost:200,  ind:['app','game'], desc:'이탈률 -15%, 추천 +30%', apply:e => { e.churn *= 0.85; e.viral *= 1.3; }},
  // 커머스
  {id:'subscribe', name:'정기배송 엔진',            icon:'repeat',  cost:120,  ind:['commerce'], desc:'이탈률 -12%', apply:e => { e.churn *= 0.88; }},
  {id:'live',      name:'라이브 커머스',            icon:'video',   cost:200,  ind:['commerce'], desc:'전환율 +15%, 추천 +20%', apply:e => { e.conv *= 1.15; e.viral *= 1.2; }},
  {id:'pb',        name:'자체 브랜드(PB) 상품',     icon:'tag',     cost:220,  ind:['commerce'], desc:'ARPU +15%, 원가 -6%', apply:e => { e.arpu *= 1.15; e.unitCost *= 0.94; }},
  {id:'logistics', name:'물류 자동화 센터',         icon:'truck',   cost:300,  ind:['commerce'], key:true, desc:'원가 -18%', apply:e => { e.unitCost *= 0.82; }},
  {id:'coldchain', name:'신선 콜드체인',            icon:'snow',    cost:350,  ind:['commerce'], req:['logistics'], desc:'시장 규모 +35%', apply:e => { e.tam *= 1.35; }},
  // 핀테크
  {id:'license',   name:'전자금융업 등록',          icon:'gov',     cost:130,  ind:['fintech'], key:true, desc:'규제 샌드박스 한도 해제 (시장 30% → 100%)', apply:e => { e.licensed = true; }},
  {id:'fds',       name:'이상거래탐지(FDS)',        icon:'shield',  cost:220,  ind:['fintech'], req:['license'], desc:'금융사기 사고 차단, 이탈률 -10%', apply:e => { e.fraudShield = true; e.churn *= 0.9; }},
  {id:'card',      name:'제휴 카드 출시',           icon:'card',    cost:300,  ind:['fintech'], req:['license'], desc:'ARPU +20%', apply:e => { e.arpu *= 1.2; }},
  {id:'mydata',    name:'마이데이터 사업자',        icon:'layers',  cost:400,  ind:['fintech'], req:['license','security'], key:true, desc:'시장 규모 +40%, 전환율 +10%', apply:e => { e.tam *= 1.4; e.conv *= 1.1; }},
  // 게임
  {id:'season',    name:'시즌 업데이트',            icon:'flag',    cost:120,  ind:['game'], rep:true, desc:'4개월간 전환율 +25%·이탈률 -15%, 품질 즉시 +6 (반복할수록 비용 +20%)', onDone:c => { c.flags.lastSeason = c.month; c.quality = Math.min(100, c.quality + 6); c.mods.push({key:'conv', v:1.25, until:c.month + 4}, {key:'churn', v:0.85, until:c.month + 4}); }},
  {id:'fairbm',    name:'확률 공개·BM 개선',        icon:'scale',   cost:110,  ind:['game'], desc:'이탈률 -10%, 브랜드 즉시 +5, 확률형 규제 면역', apply:e => { e.churn *= 0.9; e.gachaSafe = true; }, onDone:c => { c.brand = Math.min(100, c.brand + 5); }},
  {id:'pc',        name:'PC·콘솔 크로스플랫폼',     icon:'monitor', cost:450,  ind:['game'], key:true, desc:'시장 규모 +50%', apply:e => { e.tam *= 1.5; }},
  {id:'ugc',       name:'유저 창작 콘텐츠',         icon:'pen',     cost:500,  ind:['game'], desc:'품질 노후화 절반, 추천 +20%', apply:e => { e.decay *= 0.5; e.viral *= 1.2; }},
  {id:'esports',   name:'이스포츠 리그',            icon:'trophy',  cost:600,  ind:['game'], req:['pc'], desc:'브랜드 즉시 +15, 추천 +30%', apply:e => { e.viral *= 1.3; }, onDone:c => { c.brand = Math.min(100, c.brand + 15); }},
  // 헬스케어
  {id:'emr',       name:'병원 EMR 연동',            icon:'plug',    cost:220,  ind:['health'], desc:'전환율 +20%, 이탈률 -10%', apply:e => { e.conv *= 1.2; e.churn *= 0.9; }},
  {id:'clinical',  name:'임상 근거 논문',           icon:'book',    cost:280,  ind:['health'], desc:'브랜드 즉시 +10, 가격 저항 -15%', apply:e => { e.priceTol *= 1.15; }, onDone:c => { c.brand = Math.min(100, c.brand + 10); }},
  {id:'mfds',      name:'식약처 인허가',            icon:'gov',     cost:300,  ind:['health'], key:true, desc:'의료기기 인증 — 병원 도입 장벽 해제 (전환율 ×2.5)', apply:e => { e.certified = true; }},
  {id:'remote',    name:'비대면 진료 모듈',         icon:'video',   cost:350,  ind:['health'], req:['mfds'], desc:'시장 규모 +40%', apply:e => { e.tam *= 1.4; }},
  {id:'insurance', name:'건강보험 수가 적용',       icon:'doc',     cost:500,  ind:['health'], req:['mfds'], key:true, desc:'ARPU +30%', apply:e => { e.arpu *= 1.3; }},
];
const PROJ = Object.fromEntries(PROJECTS.map(p => [p.id, p]));
const projCost = (c, p) => p.rep ? Math.round(p.cost * (1 + 0.2 * (c.repCount[p.id] || 0))) : p.cost;

/* ---------- 마케팅 ---------- */
const CHANNELS = [
  {id:'search',  name:'검색 광고',     icon:'search',   color:'#3f6e9e', desc:'즉시 효과. 지출을 늘릴수록 단가가 오릅니다.'},
  {id:'social',  name:'SNS 광고',      icon:'phone',    color:'#a8466e', desc:'대규모 확장에 유리합니다.'},
  {id:'content', name:'콘텐츠·SEO',    icon:'pen',      color:'#3c8562', desc:'느리지만 쌓입니다. 쌓인 콘텐츠가 매달 무료 유입을 만듭니다.'},
  {id:'pr',      name:'PR·인플루언서', icon:'mic',      color:'#b8862b', desc:'브랜드를 올려 모든 채널의 효율을 높입니다.'},
  {id:'partner', name:'제휴·파트너',   icon:'handshake',color:'#6d5c97', desc:'파트너 API 출시 후 사용 가능. 획득 단가가 낮습니다.'},
];
const SOURCE_META = {
  search:['검색','#1f5fae'], social:['SNS','#c63d6c'], content:['콘텐츠','#13805a'], pr:['PR','#c4870a'],
  partner:['제휴','#7c3f9c'], sales:['영업','#8a5a2b'], organic:['자연유입','#a39b8a'], viral:['추천','#0b8793'],
};
function budgetMax(c, ch){
  const I = c.I, e = c.effects();
  if (ch === 'content') return niceStep(I.capB.search * 1.5);
  if (ch === 'pr') return niceStep(I.prCost * 15);
  return niceStep(I.capB[ch] * e.tam * 2.5);
}

/* ---------- 투자 ---------- */
const ROUNDS = [
  {id:'seed',   name:'시드',     mrr:1e7,   growth:0.08, floor:2.5e9,  raise:[0.16,0.26], pool:0.10, expect:0.08},
  {id:'A',      name:'시리즈 A', mrr:7e7,   growth:0.05, floor:8e9,    raise:[0.15,0.25], pool:0.10, expect:0.06},
  {id:'B',      name:'시리즈 B', mrr:5e8,   growth:0.04, floor:4e10,   raise:[0.12,0.2],  pool:0.08, expect:0.045},
  {id:'C',      name:'시리즈 C', mrr:1.5e9, growth:0.03, floor:1.5e11, raise:[0.1,0.16],  pool:0.06, expect:0.035},
  {id:'preipo', name:'프리 IPO', mrr:3e9,   growth:0.02, floor:3e11,   raise:[0.06,0.1],  pool:0,    expect:0.025},
];
const VCS = [
  {n:'블루웨일 벤처스', s:'growth'}, {n:'북극성 인베스트먼트', s:'profit'}, {n:'모멘텀 캐피탈', s:'growth'},
  {n:'그린필드 파트너스', s:'friendly'}, {n:'하이퍼스케일 VC', s:'growth'}, {n:'새벽 벤처스', s:'friendly'},
  {n:'오로라 캐피탈', s:'profit'}, {n:'퀀텀리프 파트너스', s:'growth'}, {n:'은하수 인베스트', s:'friendly'},
  {n:'라이트하우스 벤처스', s:'profit'}, {n:'아틀라스 그로스펀드', s:'growth'}, {n:'노스스타 글로벌', s:'profit'},
];
const VC_NAMES = {
  growth:['블루웨일 벤처스','모멘텀 캐피탈','하이퍼스케일 VC','퀀텀리프 파트너스','아틀라스 그로스펀드','로켓부스터 벤처스','스프린트 캐피탈','제트스트림 파트너스','빅뱅 인베스트','터보 그로스','가속도 벤처스','폭주기관차 캐피탈'],
  profit:['북극성 인베스트먼트','오로라 캐피탈','라이트하우스 벤처스','노스스타 글로벌','반석 인베스트먼트','계산기 파트너스','단단 캐피탈','흑자 인베스트','돌다리 벤처스','주판 캐피탈'],
  friendly:['그린필드 파트너스','새벽 벤처스','은하수 인베스트','햇살 캐피탈','동행 파트너스','온기 벤처스','디딤돌 인베스트','마중물 캐피탈','언덕 벤처스'],
};
/* 이 판에서 VCS[i] 자리에 붙는 이름 — 시뮬레이션 난수열과 따로 섞는다 */
function vcName(c, v){
  const i = VCS.indexOf(v); if (i < 0) return v.n;
  const k = v.s, pool = shuffle(RNG(c, 'vcn', k), VC_NAMES[k].slice());
  return pool[VCS.slice(0, i).filter(x => x.s === k).length] || v.n;
}
const INVESTOR_STYLES = {
  growth:   {name:'성장 중시',   desc:'성장률이 기대에 못 미치면 크게 실망합니다.'},
  profit:   {name:'수익성 중시', desc:'적자 폭과 런웨이를 깐깐하게 봅니다.'},
  friendly: {name:'창업자 친화', desc:'웬만하면 경영진을 믿어줍니다.'},
};
const BUYERS = ['메가테크','글로벌소프트','한빛그룹','타이탄 코퍼레이션','네오플래닛','유니버스 홀딩스','동방그룹','청운홀딩스','오성전자','태평양 캐피탈','금강그룹','미래물산','아스트라 인더스트리','페가수스 글로벌','한라테크','백두홀딩스'];
const TARGET_NAMES = ['코드너츠','데일리핏','블루스프링','모아모아','핀치','루프메이트','하이브웍스','스택랩','버터플라이','오렌지박스',
  '도토리랩','몽글','빵굽는코드','달팽이','반짝','고등어소프트','톱니바퀴','레몬트리','구름다리','꿀벌상회','파란펭귄','작은거인','양말공장','두부랩스','호두까기','종이비행기'];

const ASSETS = [
  {id:'deposit', name:'예금',         risk:'무위험',    desc:'연 3% 고정'},
  {id:'bond',    name:'국채',         risk:'낮음',      desc:'연 3.5% 내외'},
  {id:'index',   name:'주가지수 ETF', risk:'중간',      desc:'시장 평균. 폭락장이 있습니다.'},
  {id:'growth',  name:'기술 성장주',  risk:'높음',      desc:'고수익·고위험'},
  {id:'crypto',  name:'가상자산',     risk:'매우 높음', desc:'투자자들이 싫어합니다.'},
];
const LOANS = [
  {id:'policy',  name:'정책자금 대출', rate:0.03,  desc:'정부 보증 창업 대출 · 한도 3억', limit:c => 3e8 + (c.bonus.policy || 0)},
  {id:'bank',    name:'은행 대출',     rate:0.065, desc:'한도 = 월매출 × 6 (CFO ×1.5)', limit:c => c.mrr * 6 * (c.execs.cfo ? 1.5 : 1) * cardLoan(c)},
  {id:'venture', name:'벤처 대출',     rate:0.11,  desc:'시리즈 A 이후 · 누적 투자금의 25%', limit:c => c.roundIdx >= 2 ? c.totalRaised * 0.25 * cardLoan(c) : 0},
];

const MILESTONES = [
  {id:'pmf', short:'PMF',       name:'제품-시장 적합성 확보',     test:c => c.pmf >= 50, prog:c => c.pmf / 50, txt:c => `PMF ${Math.round(c.pmf)} / 50`},
  {id:'m1',  short:'MRR 1천만', name:'월 매출 1,000만원',          test:c => c.mrr >= 1e7,  prog:c => c.mrr / 1e7, txt:c => `MRR ${won(c.mrr)} / 1,000만`},
  {id:'m2',  short:'MRR 1억',   name:'월 매출 1억 (ARR 12억)',      test:c => c.mrr >= 1e8,  prog:c => c.mrr / 1e8, txt:c => `MRR ${won(c.mrr)} / 1억`},
  {id:'m3',  short:'흑자',      name:'흑자 전환 (MRR 1억 이상)',    test:c => !!c.last && c.last.ebitda > 0 && c.mrr >= 1e8,
    prog:c => c.mrr < 1e8 ? c.mrr / 1e8 * 0.5 : 0.5 + 0.5 * clamp(c.last ? c.last.gross / Math.max(1, c.last.gross - c.last.ebitda) : 0, 0, 1),
    txt:c => c.last ? `EBITDA ${won(c.last.ebitda)}` : ''},
  {id:'m4',  short:'ARR 100억', name:'연 매출 100억',               test:c => c.mrr * 12 >= 1e10, prog:c => c.mrr * 12 / 1e10, txt:c => `ARR ${won(c.mrr * 12)} / 100억`},
  {id:'m5',  short:'유니콘',    name:'유니콘 — 기업가치 1조',       test:c => c.valuation() >= 1e12, prog:c => c.valuation() / 1e12, txt:c => `기업가치 ${won(c.valuation())} / 1조`},
  {id:'m6',  short:'ARR 1천억', name:'연 매출 1,000억',             test:c => c.mrr * 12 >= 1e11, prog:c => c.mrr * 12 / 1e11, txt:c => `ARR ${won(c.mrr * 12)} / 1,000억`},
  {id:'m7',  short:'IPO',       name:'IPO 상장',                    test:c => false, prog:c => ipoChecks(c).filter(x => x[1]).length / 5, txt:c => `상장 요건 ${ipoChecks(c).filter(x => x[1]).length}/5 충족`},
];

const KR_LAST = '김김김김이이이박박최정강조윤장임김이박최정강조윤장임한오서신권황안송류홍전고문양손배백허남심노하곽성차주우구민유나진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예경봉'.split('').concat(['남궁','제갈','황보','선우','독고','사공']);
const KR_FIRST = ['지민','서준','하은','도윤','민서','예준','지우','시우','수아','하준','유나','태오','은우','다인','현우','서연','준호','채원',
  '민재','지아','소율','건우','나은','우진','재윤','소희','정우','가은','승민','예린','동현','수빈','태윤','하린','진혁','보람','성훈','윤아','기현','다은',
  '영수','미경','정희','상철','경자','순자','영호','명숙','광수','옥순','덕배','말순','춘식','용팔','종구','금순','봉남','칠성','복희','만수',
  '은비','슬기','한별','초롱','가람','나래','다솜','미르','보라','새롬','아름','여울','우람','이슬','하늘','한결','해솔','누리','시내','바다',
  '규리','다현','상우','동하','윤호','세은','가빈','태경','은호','나윤','준서','하율','지후','서아','도하','유찬','민준','소은','재희','윤슬',
  '혜진','소연','지현','유진','수진','은정','미나','선영','현정','지영','윤정','혜원','민정','수연','지혜','은영','정민','소영','주희','연경',
  '태식','강산','도현','시원','주원','지환','한솔','승우','예찬','로운','이안','라온','다온','하랑','도담','서윤','시아','아린','채이','로아'];
