'use strict';
/* =====================================================================
   CORE / NEMESIS — 숙적: 기술 중심형 경쟁사의 대표 한 명
   얼굴 · 이름 · 성격(네 가지 중 하나)이 붙고, 판 내내 다시 나타난다.
   - 첫 등장 · 투자 유치 · 자금난 · 역전 · 몰락 순간마다 OUT.nem 으로 화면에 알린다
   - 회사가 망해도 한 번은 새 회사로 돌아온다
   - 맞대결 사건 셋: 공개 저격 · 발표회 맞대결 · 대기업 앞 휴전
   이름 · 성격은 시뮬레이션과 따로 도는 난수(RNG 'nem')로 정한다.
   ===================================================================== */
const NEM_ARCH = {
  flex:{name:'허세왕', title:'허세의 신', back:n => `${n} 프로 맥스`,
    lines:{
      intro:['혁신? 그거 내가 어제 점심 먹으면서 했어.', '우리 회사 로비엔 분수가 있지. 물은 안 나오지만.'],
      raise:['투자금으로 회사 이름이 박힌 요트를 샀다. 회사 이름은 아직 오타가 있다.', '돈이 너무 많아서 걱정이야. 진짜야. 걱정이야.'],
      distress:['…법인카드가 안 긁혀. 기계가 고장 났나 봐.', '요트는 팔았다. 분수는 원래 물이 안 나왔다.'],
      overtake:['우리가 진 게 아니야. 너희가 이긴 거지. …그게 그건가?', '순위표가 고장 났다. 수리 기사를 불러라.'],
      overtaken:['역시 1등 자리가 편하네. 의자도 금색이야.', '축하 파티에 너도 불러 줄게. 주차는 알아서 해.'],
      taunt:['「요즘 어떤 회사들은 아직도 무료 플랜이 있더라ㅋㅋ」 #혁신 #리더십 #요트', '「2등 회사 대표님께: 열심히 사는 모습 보기 좋습니다」 #응원 #나는1등'],
      expo:['오늘 발표 자료는 금박 슬라이드야. 한 장에 30만 원.'],
      truce:['자존심? 그건 저 대기업이 먼저 밟고 갔어. 손잡자. 대신 사진은 내 쪽 얼굴이 크게.'],
      back:['왕은 돌아온다. 이번엔 리무진으로.'],
      ipo:['…상장 축하 화환을 보냈다. 내 이름을 제일 크게 써서.'], mna:['팔았다고? 나라면 두 배는 받았지. …진짜야.'],
      bankrupt:['근조 화환을 보냈다. 「내 숙적에게 — 금박 리본」'], time:['10년? 나는 11년 버틸 거야.'], ousted:['쫓겨났다고? 우리 회사 오면 고문 시켜 줄게. 금색 명패로.'],
    },
    down:{bankrupt:'금가루 뿌린 후라이드를 파는 「허세 치킨」을 차렸다. 의외로 줄이 길다.', acquired:'대기업 상무가 됐다. 명함이 금색이다.', withdraw:'「잠시 쉬어 가겠다」며 요트… 는 팔았으니 오리배를 타러 갔다.', ours:'우리 회사 「최고 허세 책임자(CFO: Chief Flex Officer)」가 됐다.'}},
  grind:{name:'갓생러', title:'새벽 4시의 CEO', back:n => `${n} 리부트`,
    lines:{
      intro:['나는 오늘 벌써 하프 마라톤을 뛰고 회의 세 개를 끝냈다. 너는?', '잠은 상장하고 자는 거야. 단백질 쉐이크 마실래?'],
      raise:['투자 유치 기념으로 철인 3종을 뛰었다. 투자자도 같이 뛰게 했다.', '이번 라운드는 플랭크 자세로 계약서에 서명했다.'],
      distress:['…새벽 4시에 일어났는데 할 일이 없다. 통장이 쉬고 있어서.', '단백질 쉐이크를 물에 타 마신다. 우유값도 아낀다.'],
      overtake:['괜찮아. 이건 그냥 인터벌 트레이닝이야. 쉬는 구간.', '오늘부터 새벽 3시에 일어난다.'],
      overtaken:['역전했다. 기념으로 계단 50층을 뛰어 올라왔다. 엘리베이터는 너희가 타.', '봐, 루틴의 힘이지. 냉수마찰도 해 봐.'],
      taunt:['「새벽 4시 기상 1,000일째. 어떤 회사 대표는 아직 자고 있겠지?」 #갓생 #미라클모닝', '「경쟁사 대표님 인스타 마지막 업로드: 치킨」 #자기관리'],
      expo:['발표 전에 푸시업 100개. 오늘 데모는 땀으로 빛난다.'],
      truce:['혼자 뛰면 빠르고 같이 뛰면 멀리 간다. …그리고 저 대기업은 오토바이를 탔어. 손잡자.'],
      back:['넘어져도 일어난다. 오늘 기상 시간은 새벽 3시 30분.'],
      ipo:['상장 축하해. 나는 그 시간에 하프 마라톤 뛰었어.'], mna:['팔았다고? 체력은 남았지? 같이 뛰자.'],
      bankrupt:['힘내. 내일 새벽 4시에 데리러 갈게. 러닝화 챙겨.'], time:['10년 완주라니. 인정한다. 이건 울트라 마라톤이야.'], ousted:['괜찮아. 해고는 쿨다운이야. 다음 세트 가자.'],
    },
    down:{bankrupt:'「갓생 피트니스 — 새벽 4시 오픈」을 차렸다. 회원은 아직 본인뿐이다.', acquired:'대기업 사내 체육대회 MVP가 됐다.', withdraw:'에베레스트에 간다며 떠났다. 베이스캠프에서 스타트업 강의를 한다.', ours:'우리 회사 아침 체조 담당이 됐다. 아무도 안 나온다.'}},
  poet:{name:'감성 시인', title:'슬라이드 위의 시인', back:n => `다시, ${n}`,
    lines:{
      intro:['경쟁이란… 서로의 그림자를 밟는 일이지요.', '우리의 서버는 별처럼… 가끔 꺼집니다.'],
      raise:['투자금이 들어온 날, 시를 한 편 썼습니다. 제목은 「통장」.', '돈은 바람 같아요. 들어왔다가… 아, 아직 안 나갔습니다.'],
      distress:['잔고가… 가을 낙엽처럼… 바스락거립니다.', '월세가 밀렸습니다. 이것도 시가 될까요.'],
      overtake:['진다는 것도… 하나의 계절이지요.', '…오늘은 시가 안 써집니다.'],
      overtaken:['이긴다는 건… 생각보다 쓸쓸하군요. (활짝 웃는다)', '고객 그래프가 시처럼 오르네요. 운율도 맞아요.'],
      taunt:['「어떤 앱은 / 기능이 많지만 / 영혼이 없다」 — 오늘의 시', '「1등은 외롭다 / 2등은 더 외롭다 / 너는 몇 등이니」'],
      expo:['오늘 발표는 슬라이드 없이 낭송으로 합니다.'],
      truce:['거인 앞에서… 우리는 같은 풀잎이에요. 손을 잡아요. 바람이 붑니다.'],
      back:['끝은 언제나… 다음 연의 첫 행이지요.'],
      ipo:['당신의 상장을 위해 축시를 썼습니다. 47연입니다.'], mna:['떠나보낸다는 것… 그것도 사랑이지요.'],
      bankrupt:['당신을 위한 추모시를 썼습니다. 낭송은 사양하셔도 됩니다.'], time:['10년… 한 편의 서사시였어요.'], ousted:['쫓겨난 왕의 노래를 지어 드릴게요.'],
    },
    down:{bankrupt:'시집 「실패에 관하여」를 냈다. 베스트셀러가 됐다. 회사보다 잘 팔린다.', acquired:'대기업 사보 편집장이 됐다. 사보가 갑자기 시집이 됐다.', withdraw:'제주도로 내려가 감귤 농사를 짓는다. 귤마다 시가 적혀 있다.', ours:'우리 회사 공지사항 담당이 됐다. 공지가 전부 운율이 맞는다.'}},
  boss:{name:'전 직장 부장님', title:'라떼의 화신', back:n => `${n} 2.0`,
    lines:{
      intro:['자네, 아직도 그 회사 하나? 내가 나와서 차렸어. 자네 따라 한 거 아니야.', '라떼는 말이야, 서버를 손으로 돌렸어.'],
      raise:['투자자들한테 「요즘 젊은 것들」 얘기를 세 시간 했더니 돈을 주더군.', '이번 투자 보고서는 한글 파일로 냈다. 감동하더라고.'],
      distress:['…회식비가 없어서 회식을 못 해. 이게 무슨 회사야.', '결재판이 텅 비었다. 결재할 돈이 없다.'],
      overtake:['자네가 이겼다고? …보고서 다시 써 와.', '이건 반칙이야. 내가 가르친 대로 했잖아.'],
      overtaken:['역시 경험이 무섭지? 다음 주 월요일 7시 회의 들어와.', '그러니까 내가 엑셀 말고 한글로 하라고 했잖아.'],
      taunt:['「요즘 젊은 대표들은 회식을 안 한다더군」 #라떼 #조직문화 #3차까지', '「전 부하 직원이 창업했는데 아직 소식이 없네요」 #걱정 #진심'],
      expo:['발표 자료는 47장. 첫 장은 목차의 목차다.'],
      truce:['자네, 이번만 내가 숙이지. 대신 회식은 내가 정한다. 삼겹살.'],
      back:['정년은 없다. 다시 출근한다.'],
      ipo:['…잘했네. 내가 가르친 덕이지. 화환 리본에 그렇게 써 놨어.'], mna:['팔았다고? 퇴직금은 두둑이 받았나?'],
      bankrupt:['괜찮아, 자네. 우리 회사로 와. 대리부터 다시 시작하게.'], time:['10년이라… 나 때는 30년이었어.'], ousted:['쫓겨났다고? 나 때는 그걸 「명예퇴직」이라고 불렀지.'],
    },
    down:{bankrupt:'원래 다니던 대기업에 부장으로 재입사했다. 첫 출근 날 자기 자리가 없었다.', acquired:'대기업 「자문 위원」이 됐다. 아무도 자문을 구하지 않는다.', withdraw:'등산 동호회 회장이 됐다. 회칙이 47조다.', ours:'우리 회사 인턴이 됐다. 「인턴 부장님」이라고 불린다.'}},
};
const NEM_KEYS = Object.keys(NEM_ARCH);
const nemRv = c => c.nem && c.rivals.find(r => r.id === c.nem.rid);
const nemLine = (c, k, i) => { const L = NEM_ARCH[c.nem.arch].lines[k] || ['…']; return L[(i == null ? c.month : i) % L.length]; };
const nemPush = (c, k) => { (OUT.nem = OUT.nem || []).push(k); };

function initNemesis(c){
  const rv = c.rivals.find(r => r.type === 'tech'); if (!rv) return;
  const r = RNG(c, 'nem');
  c.nem = {rid:rv.id, name:personName(r), arch:rpick(r, NEM_KEYS), gen:1, met:0, round:0, dist:0, lead:null, lastFlip:-99, flips:0,
    wins:0, losses:0, truce:0, comps:[], downM:0, back:0};
}
/* 매달 마감 뒤: 숙적의 순간을 찾아 알린다 */
function nemMonth(c){
  const N = c.nem, rv = nemRv(c); if (!N || !rv) return;
  if (rv.entered && !N.met){ N.met = c.month; N.round = rv.round; nemPush(c, 'intro'); story(c, 'rival', `숙적 ${N.name}(${NEM_ARCH[N.arch].title}), ${josa(rv.name, '을/를')} 들고 나타났다`, 1, 'bad'); }
  if (!rv.alive){
    if (!N.downM){
      N.downM = c.month; N.comps.push({name:rv.name, fate:rv.fate, m:c.month, by:rv.by || ''});
      nemPush(c, 'down:' + (rv.fate || 'bankrupt'));
      if (N.gen < 2 && c.month <= 84) chain(c, 'nemBack', 'nemBack', 10 + Math.floor(RNG(c, 'nemb')() * 5));
    }
    return;
  }
  if (!N.met) return;
  if (rv.round > N.round){ N.round = rv.round; nemPush(c, 'raise'); }
  if (rv.distress && !N.dist){ N.dist = c.month; nemPush(c, 'distress'); } else if (!rv.distress) N.dist = 0;
  if (c.month - N.met >= 3){
    const lead = c.customers > rv.cust * 1.05 ? true : c.customers * 1.05 < rv.cust ? false : N.lead;
    if (N.lead !== null && lead !== N.lead && c.month - N.lastFlip >= 6){ N.flips++; N.lastFlip = c.month; nemPush(c, lead ? 'overtake' : 'overtaken'); }
    N.lead = lead;
  }
}
/* 숙적이 새 회사로 돌아온다 (한 번) */
function nemComeback(c){
  const N = c.nem, old = c.rivals.find(r => r.id === N.rid), T = RIVAL_TYPES.tech, I = c.I, r = RNG(c, 'nemback');
  const id = 'r' + c.rivals.length, name = NEM_ARCH[N.arch].back(old ? old.name : '리벤지랩스').slice(0, 16);
  c.rivals.push({id, name, type:'tech', enter:c.month + 1, alive:true, entered:false, cust:0, q:T.q[0] + r() * (T.q[1] - T.q[0]) + 4, b:T.b0 + 8,
    price:Math.round(I.market * T.price / I.pStep) * I.pStep, runway:T.runway[0] + Math.floor(r() * (T.runway[1] - T.runway[0] + 1)),
    round:0, raised:0, push:1.1, pushUntil:c.month + 8, distress:false, profitable:false, fate:null, fateM:0, by:null, lastAct:0, back:true});
  N.rid = id; N.gen = 2; N.met = 0; N.downM = 0; N.round = 0; N.dist = 0; N.lead = null; N.back = c.month;
  return name;
}

defEvents([
  {id:'nemBack', cat:'rival', icon:'swords', tone:'bad', w:() => 0, follow:true, title:'숙적의 귀환',
    now:(c, d) => { d.name = nemComeback(c); story(c, 'rival', `숙적 ${josa(c.nem.name, '이/가')} 새 회사 「${d.name}」${josa(d.name, '으로/로').slice(d.name.length)} 돌아왔다`, 1, 'bad'); nemPush(c, 'back'); },
    text:(c, d) => `${esc(josa(c.nem.name, '이/가'))} 새 회사 <b>${esc(d.name || '')}</b>${josa(d.name || '회사', '을/를').slice((d.name || '회사').length)} 차렸습니다. "${esc(nemLine(c, 'back', 0))}"`},

  {id:'nmTaunt', cat:'rival', icon:'swords', tone:'bad', title:'숙적의 공개 저격',
    w:c => { const rv = nemRv(c); return rv && rv.alive && rv.entered && c.nem.met && c.month - c.nem.met >= 4 ? 0.9 : 0; },
    init:c => ({line:nemLine(c, 'taunt')}),
    text:(c, d) => `${esc(c.nem.name)} 대표가 SNS에 글을 올렸습니다. 누가 봐도 우리 얘기입니다.<br><b>"${esc(d.line)}"</b><br><small>직원 단톡방이 불타고 있습니다.</small>`,
    choices:(c, d) => {
      const rv = nemRv(c), p = clamp(0.3 + (c.brand - rv.b) / 120 + (c.founder.rep - 50) / 200, 0.15, 0.85);
      return [
        {label:'맞받아친다', desc:`성공 확률 약 ${Math.round(p * 100)}% (브랜드 · 평판이 높을수록) · 이기면 브랜드 +5, 지면 평판 -5`, run:(c2, d2, r) => {
          if (r() < p){ c.brand += 5; rv.b = Math.max(0, rv.b - 5); c.nem.wins++; story(c, 'rival', `숙적의 SNS 저격에 정면으로 맞받아쳐 이겼다`, 1, 'good'); return '댓글 여론이 우리 편입니다. 숙적은 게시물을 내렸습니다.'; }
          c.founder.rep -= 5; rv.b += 3; c.nem.losses++; return '역풍이 불었습니다. 「대표끼리 유치하다」는 기사가 났습니다.'; }},
        {label:'밈으로 승화한다', desc:'비용 3,000만 · 브랜드 +2 · 사기 +3 (직원들이 짤을 만듭니다)', run:() => { c.cash -= 3e7; c.brand += 2; c.morale += 3; return '숙적의 글로 만든 짤이 우리 광고보다 많이 퍼졌습니다.'; }},
        {label:'무시한다', desc:'사기 -3 (팀이 억울해합니다) · 대신 대표 체력 +3', run:() => { c.morale -= 3; c.founder.energy += 3; return '대표는 휴대폰을 엎어 두고 잤습니다. 팀은 조금 억울합니다.'; }},
      ];
    }},

  {id:'nmExpo', cat:'rival', icon:'swords', tone:'gold', title:'업계 행사 맞대결',
    w:c => { const rv = nemRv(c); return rv && rv.alive && rv.entered && c.month >= 10 && c.quality > 30 ? 0.7 : 0; },
    init:c => ({line:nemLine(c, 'expo')}),
    text:(c, d) => `업계 최대 행사에서 우리와 숙적 ${esc(c.nem.name)}의 발표가 연달아 잡혔습니다. 객석이 꽉 찼습니다.<br><b>${esc(c.nem.name)}: "${esc(d.line)}"</b>`,
    choices:(c, d) => {
      const rv = nemRv(c), p = clamp(0.35 + (c.quality - rv.q) / 100 - c.debt / 300, 0.1, 0.85);
      return [
        {label:'라이브 데모로 승부', desc:`성공 확률 약 ${Math.round(p * 100)}% (품질이 숙적보다 높고 기술부채가 낮을수록) · 성공하면 브랜드 +7 · 고객 +4%, 실패하면 브랜드 -4 · 사기 -5`, run:(c2, d2, r) => {
          if (r() < p){ c.brand += 7; c.customers += Math.round(c.customers * 0.04); rv.b = Math.max(0, rv.b - 3); c.nem.wins++; story(c, 'rival', '업계 행사 맞대결에서 라이브 데모로 객석을 뒤집었다', 2, 'good'); return '데모가 끝나자 기립 박수가 나왔습니다. 숙적은 박수를 치는 척 손을 비볐습니다.'; }
          c.brand -= 4; c.morale -= 5; rv.b += 3; c.nem.losses++; return '데모 중 화면이 멈췄습니다. 숙적이 객석에서 제일 크게 웃었습니다.'; }},
        {label:'준비한 영상으로 안전하게', desc:'비용 5,000만 · 브랜드 +3', run:() => { c.cash -= 5e7; c.brand += 3; return '영상은 무난했습니다. 아무도 기억하지 못하지만 아무도 비웃지 않았습니다.'; }},
        {label:'불참하고 일한다', desc:'대표 체력 +4 · 숙적 브랜드 +4', run:() => { c.founder.energy += 4; rv.b += 4; return '숙적은 빈 무대를 가리키며 「겁먹었나 보네요」라고 했습니다.'; }},
      ];
    }},

  {id:'nmTruce', cat:'rival', icon:'handshake', tone:'gold', title:'숙적의 휴전 제안',
    w:c => { const rv = nemRv(c), G = c.rivals.find(x => x.type === 'giant' && x.alive && x.entered); return rv && rv.alive && rv.entered && G && !c.nem.truce && !c.flags.nmTruce ? 1.2 : 0; },
    init:c => ({line:nemLine(c, 'truce', 0)}),
    text:(c, d) => `대기업이 시장을 휩쓸자, ${esc(c.nem.name)} 대표가 늦은 밤 전화를 걸어왔습니다.<br><b>"${esc(d.line)}"</b>`,
    choices:(c, d) => {
      const rv = nemRv(c), G = c.rivals.find(x => x.type === 'giant' && x.alive && x.entered);
      return [
        {label:'손잡는다', desc:'12개월 동안 대기업의 공세 약화 · 숙적 품질 +3', run:() => {
          c.flags.nmTruce = c.month; c.nem.truce = c.month;
          if (G){ G.push = 0.75; G.pushUntil = c.month + 12; }
          rv.q = Math.min(95, rv.q + 3);
          story(c, 'rival', `숙적 ${josa(c.nem.name, '과/와')} 손잡고 대기업에 맞섰다`, 2, 'good');
          return '어색한 악수 사진이 업계 뉴스 1면에 실렸습니다.'; }},
        {label:'거절한다', desc:'사기 +2 (우리 길을 간다)', run:() => { c.flags.nmTruce = c.month; c.morale += 2; return '「우린 우리 길을 갑니다.」 전화를 끊자 팀이 박수를 쳤습니다.'; }},
        {label:'대기업에 숙적을 소개해 준다', desc:'평판 -4 · 숙적 고객 15%가 대기업으로', run:() => {
          c.flags.nmTruce = c.month; c.founder.rep -= 4;
          const moved = Math.round(rv.cust * 0.15); rv.cust -= moved; if (G) G.cust += moved;
          story(c, 'rival', '숙적의 휴전 제안을 대기업에 넘겼다', 1, 'bad');
          return '대기업이 숙적의 고객을 빼 갔습니다. 업계에 「저 대표 무섭다」는 소문이 돌았습니다.'; }},
      ];
    }},
]);
