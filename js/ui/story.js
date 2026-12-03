'use strict';
/* =====================================================================
   UI / STORY — 회사 연대기 기록을 문장으로 (엔딩 「창업 연대기」의 재료)
   ===================================================================== */
const MILE_LINES = {
  pmf:'고객이 먼저 찾아오기 시작했다. 제품이 시장에 맞았다',
  m1:'처음으로 월 매출 1,000만원을 넘겼다',
  m3:'창업 후 처음으로 흑자를 냈다',
  m4:'연 매출 100억 회사가 됐다',
  m5:'기업가치 1조, 유니콘이 됐다',
  m6:'연 매출 1,000억을 넘어섰다',
};
function storyLine(c, s){
  const t = s.t;
  if (s.k === 'proj' && PROJ[t]) { const n = PROJ[t].name; return `「${n}」${josa(n, '을/를').slice(n.length)} 완성했다`; }
  if ((s.k === 'turn' || s.k === 'growth' || s.k === 'glory') && MILE_LINES[t]) return MILE_LINES[t];
  if (s.k === 'money' && t.startsWith('round:')){
    const [, id, amount, vc, pre] = t.split(':'); const R = ROUNDS.find(x => x.id === id);
    return `${vc}에게서 ${R ? R.name : ''} ${won(+amount)}을 투자받았다 (기업가치 ${won(+pre)})`;
  }
  if (s.k === 'office' && OFFICES[+t]) return `${josa(OFFICES[+t].name, '으로/로')} 이사했다`;
  return t;
}
const STORY_KIND = {proj:'제품', turn:'전환점', growth:'성장', glory:'영광', money:'투자', office:'사무실', people:'사람', crisis:'위기',
  rival:'경쟁', cofounder:'공동창업자', life:'창업자', board:'이사회', exit:'엑싯'};
