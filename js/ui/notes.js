'use strict';
/* =====================================================================
   업데이트 노트 — 「편집국에서 알립니다」
   배포할 때마다 맨 위에 한 판씩 더한다.
   버전: 가운데 자리 = 게임 규칙 버전(GAME_VERSION, 바뀌면 랭킹 검증·저장 재생이 달라짐)
         끝자리       = 화면·버그만 고친 패치 (규칙은 그대로)
   kind: 'major' = 규칙이 바뀐 큰 업데이트, 'patch' = 작은 패치
   항목 꼬리표: new 새 기능 · change 바뀜 · fix 고침 · info 안내
   ===================================================================== */
const NOTES = [
  {v:'1.3.2', date:'2026-12-12', kind:'patch', title:'휴대폰에서 표가 더 이상 잘리지 않습니다',
    lede:'작은 화면에서 글자가 세로로 쪼개지거나 버튼이 화면 밖으로 밀리던 곳들을 정리했습니다.',
    items:[
      ['fix', '시장 탭 경쟁사 표, 재무 탭 대출 · 자산 운용 표에서 이름이 한 글자씩 끊기던 문제'],
      ['fix', '좁은 화면(320px)에서 아래 진행 막대의 빨리 감기 버튼이 가려지던 문제'],
      ['fix', '맨 위 날짜가 "2027년 3 / 월"처럼 두 줄로 갈리던 문제'],
      ['change', '휴대폰에서는 표를 이름 한 줄 · 숫자 한 줄 · 버튼 한 줄로 나눠 보여 줍니다'],
      ['new', '업데이트 노트를 만들었습니다. 표지와 게임 메뉴에서 볼 수 있습니다'],
      ['info', '게임 규칙은 그대로입니다. 진행 중인 게임과 랭킹에는 영향이 없습니다'],
    ]},
  {v:'1.3.1', date:'2026-12-12', kind:'patch', title:'고객지원 경고가 이유를 말해 줍니다',
    lede:'"고객지원을 아무리 뽑아도 계속 부족하다고 뜬다"는 제보를 받고 살펴봤습니다. 계산은 맞았지만 이유가 화면에 보이지 않았습니다. 응대 능력은 인원 × 적응도 × 생산성이라, 막 뽑은 신입(적응도 30%에서 시작)이나 자리 부족(모두의 생산성 −30%) 때문에 머릿수보다 적게 일합니다.',
    items:[
      ['change', '1면 경고에 다음 달 응대 능력과 필요 인원, 그리고 할 일(기다리기 · 사무실 이전 · 몇 명 더)을 함께 보여 줍니다'],
      ['new', '사람 탭에 「고객 응대」 막대와 계산 풀이를 더했습니다'],
      ['change', '이달의 소식의 고객지원 부족 알림 뒤에 원인을 짧게 붙입니다'],
      ['fix', '휴대폰 사람 탭이 화면보다 넓게 그려져 오른쪽이 잘리던 문제. 직원 표는 두 줄로 정리했습니다'],
      ['info', '게임 규칙은 그대로입니다. 진행 중인 게임과 랭킹에는 영향이 없습니다'],
    ]},
  {v:'1.3', date:'2026-12-07', kind:'major', title:'경영 원칙 카드와 숙적 대표가 등장했습니다',
    lede:'회사가 무엇을 믿을지 고르는 카드, 그리고 10년 내내 따라다니는 라이벌이 생겼습니다.',
    items:[
      ['new', '경영 원칙 카드 18장 — 창업 첫날 세 장 중 한 장을 고르고, 시리즈 A(또는 2년 차) · 시리즈 B(또는 4년 차)에 칸이 늘어납니다. 모든 카드에는 대가가 붙어 있어 언제나 좋은 카드는 없습니다'],
      ['new', '원칙 조합 8가지 — 어울리는 원칙을 함께 쥐면 숨은 효과가 생깁니다. 찾은 조합은 창업자 탭에 모입니다'],
      ['new', '숙적 대표 — 창업 초기에 라이벌 회사 대표가 나타나 끝까지 시비를 겁니다. 맞대결 전적이 쌓이고, 엔딩과 연대기에도 등장합니다'],
      ['new', '숙적 사건 — 공개 저격, 업계 행사 맞대결, 휴전 제안'],
      ['new', '업적 3개 추가 (모두 31개)'],
      ['info', '게임 규칙이 바뀌어, 이전 버전에서 시작한 게임은 이어서 할 수 없거나 결과가 달라질 수 있습니다'],
    ]},
  {v:'1.2', date:'2026-12-06', kind:'major', title:'이사회가 한 판 승부가 되었습니다',
    lede:'분기 이사회가 말싸움 대결이 되었고, 회사의 중요한 순간마다 짧은 장면이 나옵니다.',
    items:[
      ['new', '이사회 배틀 — 투자자 이사들과 공방을 주고받으며 설득 점수를 쌓아 안건을 통과시킵니다'],
      ['new', '컷신 — 창업, 첫 투자, 상장 같은 순간을 도트 장면으로 보여 줍니다. 메뉴에서 전부 · 중요한 것만 · 끄기를 고를 수 있습니다'],
      ['new', '후반 장편 사건 — 회사가 커진 뒤, 결과가 두세 달 뒤에 나오는 굵직한 사건들'],
      ['change', '운명을 뽑을 때마다 대표자와 회사 이름을 새로 짓고, 등장인물과 회사 이름이 훨씬 다양해졌습니다'],
      ['info', '게임 규칙이 바뀌어, 이전 버전에서 시작한 게임은 이어서 할 수 없거나 결과가 달라질 수 있습니다'],
    ]},
  {v:'1.1', date:'2026-12-06', kind:'major', title:'벼랑 끝에서 한 번 더, 그리고 운명 모드',
    lede:'초반 파산이 너무 갑작스럽다는 의견을 반영했고, 같은 운명의 나와 겨루는 모드가 생겼습니다.',
    items:[
      ['new', '벼랑 끝 결정 — 돈이 바닥나 파산하기 직전, 마지막 한 수를 고를 기회가 옵니다'],
      ['change', '런웨이를 남은 대출 한도까지 포함해 계산하고, 돈이 드는 결정 전에 런웨이가 어떻게 바뀌는지 미리 보여 줍니다'],
      ['new', '운명 모드 — 업종 · 이력 · 공동창업자 · 세상을 운명이 정하고, 같은 운명에서 출발한 평행우주의 나 1,000명과 겨룹니다'],
      ['new', '기간별 순위표 — 오늘 · 이번 주 · 이번 달 · 올해 · 역대'],
      ['change', '파산(0점) 기록은 순위표에 오르지 않는다는 안내를 분명히 했습니다'],
    ]},
  {v:'1.0', date:'2026-12-03', kind:'major', title:'창간호 — 파운더가 문을 열었습니다',
    lede:'회사 하나를 세우고, 지키고, 떠나보내기까지 10년의 기록을 경제지 지면으로 펼칩니다.',
    items:[
      ['new', '6개 업종, 120개월의 창업 시뮬레이션 — 모든 결정이 기록되고 자동 저장됩니다'],
      ['new', '창업 연대기 엔딩, 신문 1면 이미지 저장, 업적'],
      ['new', '온라인 랭킹 — 서버가 모든 결정을 다시 재생해 확인한 점수만 오릅니다'],
      ['new', '친구에게 공유하기 · 같은 세상에서 겨루는 도전장'],
      ['new', '휴대폰 · 태블릿 화면 대응'],
    ]},
];
const APP_VERSION = NOTES[0].v;

const Notes = (() => {
  const KEY = 'founder.notes.seen', TAG = {new:'새 기능', change:'바뀜', fix:'고침', info:'안내'};
  const unread = () => Save.ls.get(KEY) !== APP_VERSION;
  const dateTxt = d => { const [y, m, dd] = d.split('-').map(Number); return `${y}년 ${m}월 ${dd}일`; };
  const newMark = () => unread() ? '<span class="nt-new">NEW</span>' : '';
  /* 표지 · 메뉴에 다는 버튼과 안내 */
  const button = cls => `<button class="btn ${cls || 'ghost sm'} nt-btn" data-ui="notes">${ic('doc', 'sm')}<span><span class="nt-ver">v${APP_VERSION} </span>업데이트 노트</span>${newMark()}</button>`;
  function card(){
    const N = NOTES[0];
    return `<div class="nt-card"><div class="kicker ink">편집국에서 알립니다 ${newMark()}</div>
      <div class="nt-card-t"><span class="num">v${N.v}</span> ${esc(N.title)}</div>
      <button class="btn sm" data-ui="notes">${ic('doc', 'sm')}업데이트 노트 보기</button></div>`;
  }
  function entry(N, i){
    return `<details class="nt ${N.kind}" ${i === 0 ? 'open' : ''}>
      <summary><span class="nt-v num">v${N.v}</span><span class="nt-d">${dateTxt(N.date)}</span><b class="nt-t">${esc(N.title)}</b></summary>
      <div class="nt-body">${N.lede ? `<p class="nt-lede">${esc(N.lede)}</p>` : ''}
        <ul class="nt-items">${N.items.map(([k, t]) => `<li><span class="nt-tag k-${k}">${TAG[k]}</span><span>${esc(t)}</span></li>`).join('')}</ul></div>
    </details>`;
  }
  function open(){
    const was = unread();
    openModal(`<div class="head plain"><div><div class="kicker ink">편집국에서 알립니다</div><h2>업데이트 노트</h2></div></div>
      <p class="nt-intro">가운데 숫자가 바뀌면 게임 규칙이 바뀐 큰 업데이트, 끝자리가 바뀌면 화면 · 버그만 고친 작은 패치입니다.</p>
      <div class="nt-list">${NOTES.map(entry).join('')}</div>`, {close:true, wide:true, kind:'notes'});
    Save.ls.set(KEY, APP_VERSION);
    if (was) document.querySelectorAll('.nt-new').forEach(e => e.remove());
  }
  return {open, button, card, unread};
})();
