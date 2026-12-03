// 랭킹 서버 로컬 점검: 빌드된 워커를 메모리 SQLite(D1 흉내)에 붙여
// 봇 게임을 제출 → 검증 끝까지 돌리고, 요청마다 걸린 시간을 잽니다.
//   node tools/server-test.js [판 수]
// (원격 서버 점검: node tools/server-test.js remote https://founder-rank.nupar.workers.dev)
const fs = require('fs');
const path = require('path');
const {DatabaseSync} = require('node:sqlite');
const {loadCore} = require('./core.js');
const {playBot} = require('./bot.js');

const ROOT = path.join(__dirname, '..');
function mockD1(){
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT, 'server', 'schema.sql'), 'utf8'));
  const wrap = (sql, args) => ({
    bind:(...a) => wrap(sql, a),
    first:async () => db.prepare(sql).get(...(args || [])) || null,
    all:async () => ({results:db.prepare(sql).all(...(args || []))}),
    run:async () => { const r = db.prepare(sql).run(...(args || [])); return {meta:{changes:r.changes}}; },
    _run(){ return db.prepare(sql).run(...(args || [])); },
  });
  return {prepare:sql => wrap(sql), batch:async list => { for (const s of list) s._run(); return []; }, raw:db};
}
const ips = ['1.1.1.1'];
async function main(){
  const remote = process.argv[2] === 'remote' ? process.argv[3] : null;
  const N = remote ? 2 : (+process.argv[2] || 6);
  let call;
  if (remote){
    call = async (method, p, body) => { const r = await fetch(remote + p, {method, headers:{'content-type':'application/json'}, body:body ? JSON.stringify(body) : undefined}); return {status:r.status, j:await r.json()}; };
  } else {
    execSync();
    const mod = await import('file:///' + path.join(ROOT, 'server', 'dist', 'worker.js').replace(/\\/g, '/'));
    const env = {DB:mockD1()};
    call = async (method, p, body) => {
      const req = new Request('https://x' + p, {method, headers:{'content-type':'application/json', 'cf-connecting-ip':ips[0]}, body:body ? JSON.stringify(body) : undefined});
      const r = await mod.default.fetch(req, env); return {status:r.status, j:await r.json()};
    };
  }
  const K = loadCore(), inds = K.IND_KEYS;
  const times = []; let ok = 0;
  for (let i = 0; i < N; i++){
    const ind = inds[i % inds.length], seed = 'ABCDEFGHJK'[i % 10] + 'Q7M' + '23456789'[i % 8];
    const params = {seed, ind, diff:'normal', bg:'dev', cof:['none', 'tech', 'sales'][i % 3], name:'테스트랩스' + i, founder:'김검증', daily:''};
    const {acts} = playBot(K, params, {botSeed:i + 1, sell:i % 2 === 1});
    const g = K.replay(params, acts).c;
    let s = await call('POST', '/submit', {gv:K.GAME_VERSION, params, acts, score:g.over.score});
    if (!s.j.id){ console.log('제출 실패', s.j); continue; }
    let st = s.j, steps = 0;
    while (st.status === 'pending' && steps < 50){
      const t0 = performance.now(); const r = await call('POST', '/verify', {id:s.j.id}); times.push(performance.now() - t0);
      st = r.j; steps++;
    }
    console.log(`${ind.padEnd(8)} ${g.over.kind.padEnd(8)} ${String(g.over.month).padStart(3)}개월 점수 ${String(g.over.score).padStart(6)} 행동 ${acts.length} → ${st.status} ${st.score ?? ''} ${st.error || ''} (요청 ${steps}번) 순위 ${JSON.stringify(st.rank || '')}`);
    if (st.status === 'verified' && st.score === g.over.score) ok++;
  }
  // 조작 시도: 점수만 부풀린 제출, 행동 한 개를 바꾼 제출
  const params = {seed:'ZZZZ2', ind:'saas', diff:'normal', bg:'dev', cof:'none', name:'조작', founder:'누군가', daily:''};
  const {acts} = playBot(K, params, {botSeed:99});
  const g = K.replay(params, acts).c;
  const fake = await call('POST', '/submit', {gv:K.GAME_VERSION, params, acts, score:g.over.score * 10});
  let st = fake.j; while (st.status === 'pending') st = (await call('POST', '/verify', {id:fake.j.id})).j;
  console.log('점수 부풀리기 →', st.status, st.error || '');
  const acts2 = acts.map(a => a[0] === 'hire' ? ['hire', a[1], 50] : a);
  const fake2 = await call('POST', '/submit', {gv:K.GAME_VERSION, params, acts:acts2, score:g.over.score});
  st = fake2.j; while (st.status === 'pending') st = (await call('POST', '/verify', {id:fake2.j.id})).j;
  console.log('행동 조작 →', st.status, st.error || '');
  const dup = await call('POST', '/submit', {gv:K.GAME_VERSION, params, acts, score:g.over.score * 10});
  console.log('같은 기록 다시 →', dup.j.status, dup.j.dup ? '(중복 인식)' : '');
  const badName = await call('POST', '/submit', {gv:K.GAME_VERSION, params:Object.assign({}, params, {name:'<script>'}), acts, score:1});
  console.log('이상한 이름 →', badName.status, badName.j.error);
  const topR = await call('GET', '/top?board=all&limit=5');
  console.log('순위표', topR.j.total + '건', topR.j.rows.map(r => `${r.name} ${r.score}`).join(' · '));
  const ind = await call('GET', '/top?board=ind:saas');
  console.log('SaaS 순위표', ind.j.total + '건');
  times.sort((a, b) => a - b);
  console.log(`검증 성공 ${ok}/${N} · 검증 요청 ${times.length}번 · 걸린 시간 중앙값 ${times[times.length >> 1].toFixed(1)}ms · 최대 ${times[times.length - 1].toFixed(1)}ms`);
}
function execSync(){ require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'deploy.js'), 'build'], {env:Object.assign({}, process.env, {ELECTRON_RUN_AS_NODE:'1'})}); }
main().catch(e => { console.error(e); process.exit(1); });
