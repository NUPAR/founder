// 화면 쪽 계산 점검: 길잡이 · 자동 채용 · 숫자 풀이 (DOM 없이, 화면 파일을 코어와 한 스코프에 이어 붙여 돌린다)
// 실행: ELECTRON_RUN_AS_NODE=1 Code.exe tools/ui-test.js [업종마다 판 수]   (업종마다 프로세스를 하나씩 띄워 동시에 돈다)
//  1. 풀이의 합 = 예상값이고, 예상값이 다음 달 실제 값과 맞는가 (이탈률 · 생산성 · 고정비)
//  2. 자동 채용이 자리 · 런웨이 선을 지키고, 그 기록을 재생하면 똑같은 회사가 나오는가
//  3. 길잡이 말대로 하면 실제로 덜 망하는가 (길잡이가 끝난 뒤에는 둘 다 같은 방식으로 플레이)
const fs = require('fs'), path = require('path'), vm = require('vm');
const {coreSource} = require('./core');
const UI = ['icons', 'save', 'charts', 'why', 'tabs', 'hire', 'guide'];
const N = +process.argv[2] || 30, ONE = process.argv[3] || '', HOR = 36;
const store = {};
const el0 = () => ({style:{}, firstChild:null, appendChild(){}, prepend(){}, insertBefore(){}, setAttribute(){}});
const ctx = {console, document:{createElement:el0, body:el0(), head:el0(), addEventListener(){}, querySelector:() => null, querySelectorAll:() => []}, localStorage:{getItem:k => k in store ? store[k] : null, setItem:(k, v) => { store[k] = String(v); }, removeItem:k => { delete store[k]; }}, setTimeout:() => 0, clearTimeout:() => {}};
vm.createContext(ctx);
vm.runInContext('"use strict";\n' + coreSource() + '\nlet C = null;\n' + UI.map(f => fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', f + '.js'), 'utf8').replace(/^'use strict';\s*/, '')).join('\n')
  + '\n;globalThis.__k = {newGame, act, replay, Save, Guide, AutoHire, churnInfo, prodInfo, costNow, rwEff, budgetStops, stopAt, tabTeam, tabGrowth, alerts, projCost, budgetMax, canRaise, IND_KEYS, PROJECTS, OFFICES, CHANNELS, EV, ROLE_KEYS, setC:c => { C = c; }};', ctx, {filename:'ui.js'});
const K = ctx.__k;
let bad = 0; const fail = (...m) => { if (++bad <= 20) console.log('실패:', ...m); };
const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const D = {churn:[], prod:[], cost:[]}, tipCount = {};
let autoHires = 0, stuck = 0;

function run(params, guided, seed, horizon){
  const c = K.newGame(params), r = mul(seed); K.Save.start(params, null); K.setC(c);
  const d = a => { const x = K.act(c, a); if (x.ok) K.Save.push(a, c); return x.ok; };
  const decide = () => { let g = 0; while (c.pending.length && !c.over && g++ < 40){
    const p = c.pending[0];
    if (p.k === 'terms'){ let b = p.offers.length ? 0 : -1; p.offers.forEach((o, i) => { if (o.pre > p.offers[b].pre) b = i; }); d(['choose', b]); }
    else if (p.k === 'angel') d(['choose', 0]);
    else if (!d(['choose', Math.floor(r() * K.EV[p.id].choices(c, p.d).length)])) d(['choose', 0]);
  } };
  while (!c.over && c.month <= horizon){
    decide(); if (c.over) break;
    if (guided && c.month <= K.Guide.MONTHS + 1) follow(c, d, decide); else typical(c, d, decide);
    if (c.over) break;
    // 자동 채용: 계획한 만큼만, 자리와 런웨이 선 안에서
    const p = K.AutoHire.plan(c), before = K.ROLE_KEYS.map(k => c.pipeline[k]), n0 = p.list.reduce((s, x) => s + x[1], 0);
    K.AutoHire.run(c);
    const got = K.ROLE_KEYS.reduce((s, k, i) => s + c.pipeline[k] - before[i], 0); autoHires += got;
    if (got !== n0) fail('자동 채용이 계획과 다름', got, n0);
    if (got && c.headcount + K.ROLE_KEYS.reduce((s, k) => s + c.pipeline[k], 0) > c.seats) fail('자동 채용이 자리를 넘김');
    if (got && K.rwEff(c) < (K.AutoHire.cfg().guard || 6) - 1e-6) fail('자동 채용이 런웨이 선을 넘김', K.rwEff(c));
    // 풀이
    const W = K.churnInfo(c), P = K.prodInfo(c), cost = K.costNow(c);
    const s1 = W.base + W.parts.reduce((s, x) => s + x.v, 0), s2 = P.base + P.parts.reduce((s, x) => s + x.v, 0);
    if (W.total > 0.0041 && W.total < 0.499 && Math.abs(s1 - W.total) > 0.0004) fail('이탈률 풀이의 합이 다름', s1, W.total);
    if (Math.abs(s2 - P.total) > 0.001) fail('생산성 풀이의 합이 다름', s2, P.total);
    if (c.month % 9 === 0) for (const h of [K.tabTeam(c), K.tabGrowth(c), JSON.stringify(K.alerts(c))]) if (/NaN|undefined|Infinity/.test(h)) fail('화면에 깨진 값', h.match(/.{40}(NaN|undefined|Infinity).{20}/));
    d(['end']);
    const L = c.last;
    D.churn.push(Math.abs(L.churn - W.total)); D.prod.push(Math.abs(L.prod - P.total));
    D.cost.push(Math.abs(L.payroll + L.welfare + L.other + L.rent + L.mkt - cost) / cost);
  }
  const rp = K.replay(params, K.Save.acts);
  if (!rp.ok || JSON.stringify(rp.c) !== JSON.stringify(c)) fail('재생이 다름', params.seed, params.ind, rp.err || '');
  return {dead:!!c.over && c.over.kind === 'bankrupt', m:c.month, mrr:c.mrr, round:c.roundIdx};
}
/* 길잡이 말을 그대로 따른다 */
function follow(c, d, decide){
  let g = 0;
  while (g++ < 40){
    const x = K.Guide.tip(c); if (!x) return;
    if (/NaN|undefined|null/.test(x.t)) fail('길잡이 문장이 깨짐', x.t);
    tipCount[x.id] = (tipCount[x.id] || 0) + 1;
    if (x.k === 'learn' || x.k === 'bye'){ K.Guide.done(c); continue; }
    if (x.k === 'idle') return;
    if (x.ui){ const [, k, v] = x.ui.split(':'); K.AutoHire.set(k, v); continue; }
    if (!x.acts){ K.Guide.later(c); continue; }
    const ok = x.acts.every(a => d(a)); decide(); if (c.over) return;
    if (!ok){ fail('길잡이가 할 수 없는 일을 시킴', x.id, JSON.stringify(x.acts)); K.Guide.later(c); }
  }
  stuck++; fail('길잡이가 같은 달에 끝없이 시킴', c.month, K.Guide.tip(c).id);
}
/* 보통 사람의 플레이: 사람을 꾸준히 늘리고, 형편이 되면 광고한다 */
function typical(c, d, decide){
  const L = c.last, rw = L ? (L.net >= 0 ? Infinity : K.rwEff(c)) : 99, I = c.I;
  if (!c.activeProj){ const av = K.PROJECTS.filter(p => !c.done[p.id] && (!p.ind || p.ind.includes(c.ind)) && (p.req || []).every(x => c.done[x])).sort((a, b) => K.projCost(c, a) - K.projCost(c, b));
    const g = I.gate && av.find(p => p.id === I.gate.proj); if (g || av[0]) d(['proj', (g || av[0]).id]); }
  d(['maint', c.debt > 55 ? 50 : c.quality < 45 ? 40 : 25]);
  if (!c.angelDone && c.roundIdx === 0 && c.month >= 3){ d(['angel']); decide(); }
  if (K.canRaise(c)) d(['raise']);
  const ok = rw > 8;
  if (ok && c.cash > 2e7){
    let s = c.seats - c.headcount - K.ROLE_KEYS.reduce((a, k) => a + c.pipeline[k], 0);
    const h = (k, n) => { n = Math.min(n, s); if (n > 0 && d(['hire', k, n])) s -= n; }, p = c.pipeline, need = c.customers / (I.csCap * c.effects().csEff);
    if (need > 0.3) h('cs', Math.ceil(need * 1.1) - c.staff.cs - p.cs);
    h('dev', Math.min(2 + Math.floor(c.month / 4), 20) - c.staff.dev - p.dev);
    if (I.salesRate < 10) h('sales', 1 + c.roundIdx * 2 - c.staff.sales - p.sales);
    h('mkt', Math.ceil((c.totalSpend() - 5e6) / 2.5e7) - c.staff.mkt - p.mkt); h('ops', Math.floor(c.headcount / 14) - c.staff.ops - p.ops);
    if (c.headcount >= c.seats - 1 && c.office < 4 && c.cash > K.OFFICES[c.office + 1].cost * 2.5) d(['office']);
  }
  const t = c.quality >= 35 ? Math.min(c.mktCapacity(), c.cash * (ok ? 0.06 : 0.01)) : 0;
  for (const [ch, k] of [['search', .4], ['social', .4], ['content', .2]]){ const S = K.budgetStops(c, ch); d(['budget', ch, S[K.stopAt(S, t * k)]]); }
  if (rw < 3 && c.staffTotal > 3) for (const k of ['sales', 'design', 'mkt', 'dev']) if (c.staff[k] > (k === 'dev' ? 1 : 0)){ d(['fire', k, 1]); break; }
  if (c.founder.energy < 35) d(['vacation']);
}

const A = 'ABCDEFGHJKMNPQRSTUVWXYZ', T0 = Date.now(), res = {};
for (const ind of ONE ? [ONE] : []){
  res[ind] = {};
  for (const guided of [false, true]){
    const R = [];
    for (let i = 0; i < N; i++) R.push(run({seed:A[i % 23] + A[(i * 7 + 3) % 23] + '7' + A[(i * 5 + 1) % 23] + '4', ind, diff:'normal', bg:['dev', 'sales', 'consult', 'student'][i % 4], cof:['none', 'tech', 'sales', 'design'][(i >> 2) % 4], name:'테스트랩', founder:'김창업', daily:''}, guided, i + 1, HOR));
    const S = R.map(x => x.mrr).sort((a, b) => a - b);
    res[ind][guided] = {dead:R.filter(x => x.dead).length, y1:R.filter(x => x.dead && x.m <= 13).length, seed:R.filter(x => x.round > 0).length, mrr:S[N >> 1]};
  }
  // 광고비 눈금
  const c = K.newGame({seed:'AAAA2', ind, diff:'normal', bg:'dev', cof:'none', name:'가', founder:'나', daily:''});
  for (const ch of K.CHANNELS){ const S = K.budgetStops(c, ch.id); if (S[0] !== 0 || S[S.length - 1] !== K.budgetMax(c, ch.id) || S.some((v, i) => !Number.isInteger(v) || (i && v <= S[i - 1]))) fail('광고비 눈금이 이상함', ind, ch.id, S.join()); }
}
if (ONE){ fs.writeSync(1, '\n@@' + JSON.stringify({res, D, tipCount, autoHires, bad}) + '\n'); process.exit(0); }
const kid = ind => new Promise(ok => { const p = require('child_process').spawn(process.execPath, [__filename, N, ind], {env:process.env}); let s = ''; p.stdout.on('data', x => { s += x; }); p.stderr.on('data', x => { s += x; }); p.on('close', () => ok([ind, s])); });
(async () => {
for (const [ind, s] of await Promise.all(K.IND_KEYS.map(kid))){
  const i = s.lastIndexOf('\n@@'), log = (i < 0 ? s : s.slice(0, i)).trim(); if (log) console.log(ind, log);
  if (i < 0){ fail('점검이 중간에 멈춤', ind); continue; }
  const r = JSON.parse(s.slice(i + 3)); Object.assign(res, r.res); bad += r.bad; autoHires += r.autoHires;
  for (const k in D) D[k] = D[k].concat(r.D[k]);
  for (const k in r.tipCount) tipCount[k] = (tipCount[k] || 0) + r.tipCount[k];
}
const stat = a => { a.sort((x, y) => x - y); return [a.reduce((s, x) => s + x, 0) / a.length, a[Math.floor(a.length * 0.99)], a[a.length - 1]]; };
const f = (a, u) => stat(a).map(x => (x * 100).toFixed(2) + u).join(' / ');
console.log('업종      보통: 파산(1년 안) 시드 월매출중앙   길잡이: 파산(1년 안) 시드 월매출중앙');
const sum = {false:0, true:0};
for (const ind in res){ const g = k => { const x = res[ind][k]; sum[k] += x.dead; return `${String(Math.round(x.dead / N * 100)).padStart(3)}% (${Math.round(x.y1 / N * 100)}%)  ${String(Math.round(x.seed / N * 100)).padStart(3)}%  ${String(Math.round(x.mrr / 1e4)).padStart(6)}만`; }; console.log(ind.padEnd(9), g(false), '      ', g(true)); }
const n = N * K.IND_KEYS.length;
console.log(`3년 안 파산: 보통 ${(sum.false / n * 100).toFixed(1)}% → 길잡이 ${(sum.true / n * 100).toFixed(1)}%`);
console.log(`예상과 실제의 차이 (평균 / 상위 1% / 최대): 이탈률 ${f(D.churn, '%p')} · 생산성 ${f(D.prod, '%p')} · 고정비 ${f(D.cost, '%')}`);
console.log('자동 채용', autoHires, '명 · 조언 횟수', Object.entries(tipCount).map(([k, v]) => k + ' ' + v).join(', '));
if (sum.true >= sum.false && n >= 60) fail('길잡이를 따라도 덜 망하지 않음');
console.log(`${((Date.now() - T0) / 1000).toFixed(1)}초 · ` + (bad ? `실패 ${bad}건` : '모두 통과'));
process.exit(bad ? 1 : 0);
})();
