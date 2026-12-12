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
  let raw, env, mod;
  if (remote){
    raw = (method, p, body) => fetch(remote + p, {method, headers:{'content-type':'application/json'}, body:body ? JSON.stringify(body) : undefined, redirect:'manual'});
  } else {
    execSync();
    mod = await import('file:///' + path.join(ROOT, 'server', 'dist', 'worker.js').replace(/\\/g, '/'));
    env = {DB:mockD1()};
    raw = (method, p, body) => mod.default.fetch(new Request('https://x' + p, {method, headers:{'content-type':'application/json', 'cf-connecting-ip':ips[0]}, body:body ? JSON.stringify(body) : undefined}), env);
  }
  const call = async (method, p, body) => { const r = await raw(method, p, body); return {status:r.status, j:await r.json()}; };
  const runAll = async body => { const s = await call('POST', '/submit', body); let st = s.j; while (st.status === 'pending') st = (await call('POST', '/verify', {id:s.j.id})).j; return st; };
  const ids = [];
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
    ids.push({id:s.j.id, params, score:g.over.score});
  }
  // 도전장: 첫 판과 같은 조건으로 다른 사람이 도전
  const host = ids[0];
  if (host){
    const p2 = Object.assign({}, host.params, {name:'도전자랩스', founder:'이도전'});
    const b2 = playBot(K, p2, {botSeed:77}), g2 = K.replay(p2, b2.acts).c;
    const st2 = await runAll({gv:K.GAME_VERSION, params:p2, acts:b2.acts, score:g2.over.score, ch:host.id});
    console.log('도전장 도전 →', st2.status, st2.score, '도전장 순위', st2.rank && st2.rank.ch, '/', st2.chTotal, '묶음', st2.group === host.id ? '첫 판' : st2.group);
    const p3 = Object.assign({}, p2, {name:'도전자둘', founder:'박도전'});
    const b3 = playBot(K, p3, {botSeed:78}), g3 = K.replay(p3, b3.acts).c;
    const st3 = await runAll({gv:K.GAME_VERSION, params:p3, acts:b3.acts, score:g3.over.score, ch:st2.id});
    console.log('도전장의 도전장 →', st3.status, '묶음', st3.group === host.id ? '첫 판으로 묶임' : st3.group, '/', st3.chTotal);
    const wrong = await call('POST', '/submit', {gv:K.GAME_VERSION, params:Object.assign({}, p2, {seed:'ZZZZ3'}), acts:b2.acts, score:1, ch:host.id});
    console.log('조건이 다른 도전 →', wrong.status, wrong.j.error);
    const chb = await call('GET', '/top?board=ch:' + host.id);
    console.log('도전장 순위표', chb.j.total + '건', chb.j.rows.map(r => `${r.name} ${r.score}`).join(' · '));
    const sh = await call('GET', '/share?id=' + st2.id);
    console.log('공유 데이터 →', sh.status, sh.j.params && sh.j.params.name, '결정', sh.j.acts && sh.j.acts.length, '도전장 주인', sh.j.host && sh.j.host.name);
    const page = await raw('GET', '/s/' + st2.id), html = await page.text();
    console.log('미리보기 페이지 →', page.status, (html.match(/og:title" content="([^"]*)"/) || [])[1], '|', (html.match(/og:description" content="([^"]*)"/) || [])[1]);
  }
  const zero = ids.find(x => x.score === 0);
  if (zero){
    const sh = await call('GET', '/share?id=' + zero.id), allb = await call('GET', '/top?board=all&limit=100');
    console.log('0점 기록 → 공유', sh.status, sh.j.ranked === false ? '(순위 밖)' : sh.j.ranked, '· 전체 순위표에', allb.j.rows.some(r => r.id === zero.id) ? '있음 (잘못)' : '없음');
  }
  // 운명 모드: 번호가 정한 조건으로 두 판 → 「운명」 순위표 (평행우주를 몇 % 이겼나)
  if (K.fateRow(1, 'normal')){
    for (const [n, bs] of [[7, 11], [12, 12]]){
      const f = K.fateSpec(n), fp = {seed:f.seed, ind:f.ind, diff:'normal', bg:f.bg, cof:f.cof, name:'운명랩스' + n, founder:'최운명', daily:'', fate:n};
      const fb = playBot(K, fp, {botSeed:bs}), fg = K.replay(fp, fb.acts).c;
      const fs2 = await runAll({gv:K.GAME_VERSION, params:fp, acts:fb.acts, score:fg.over.score});
      console.log(`운명 ${fateLabel(n)} ${fp.ind} ${fg.over.kind} ${fg.over.score}점 →`, fs2.status, '평행우주', fs2.fpct + '% 이김 (로컬 ' + K.fatePct(n, 'normal', fg.over.score) + '%)', '운명 순위', fs2.rank && fs2.rank.fate);
    }
    const f9 = K.fateSpec(9);
    const wrongF = await call('POST', '/submit', {gv:K.GAME_VERSION, params:{seed:f9.seed, ind:f9.ind === 'saas' ? 'app' : 'saas', diff:'normal', bg:f9.bg, cof:f9.cof, name:'가짜운명', founder:'누군가', daily:'', fate:9}, acts:[['end']], score:0});
    console.log('조건이 다른 운명 →', wrongF.status, wrongF.j.error);
    const fbd = await call('GET', '/top?board=fate');
    console.log('운명 순위표', fbd.j.total + '건', fbd.j.rows.map(r => `${r.name} 상위 ${Math.round((100 - r.fpct) * 10) / 10}% (${r.score}점)`).join(' · '));
  } else console.log('운명 표 없음 — 운명 점검 건너뜀');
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
  if (!remote) await periodTest(call, mod, env);
  if (!remote) await playersTest(call, env);
  times.sort((a, b) => a - b);
  console.log(`검증 성공 ${ok}/${N} · 검증 요청 ${times.length}번 · 걸린 시간 중앙값 ${times[times.length >> 1].toFixed(1)}ms · 최대 ${times[times.length - 1].toFixed(1)}ms`);
}
// 플레이어 수: 신호(/ping)와 집계(/stats) — 부풀리기 · 한도 소진을 막는 장치가 도는지
async function playersTest(call, env){
  const db = env.DB.raw, realNow = Date.now;
  let skew = 0; Date.now = () => realNow() + skew;                       // 시간을 앞으로 돌려 본다 (집계는 30초 들고 있음)
  const later = ms => { skew += ms; };
  const stats = async () => { later(31e3); return (await call('GET', '/stats')).j; };
  const dev = i => 'test' + String(i).padStart(4, '0').replace(/\d/g, x => 'abcdefghjk'[x]) + 'mnpqrstu';   // 숫자 → 글자 (번호 형식에 맞게)
  const ping = async (d, ip) => { ips[0] = ip || '5.5.5.5'; const r = await call('POST', '/ping', {d}); ips[0] = '1.1.1.1'; return r; };
  const writes = () => db.prepare('SELECT (SELECT COUNT(*) FROM devices) AS d, (SELECT COUNT(*) FROM live) AS l, (SELECT COUNT(*) FROM newdev) AS n').get();
  const out = [];
  const s0 = await stats(); out.push(`처음 ${s0.players}/${s0.online}`);
  await ping(dev(1)); const s1 = await stats(); out.push(`한 기기 → 누적 ${s1.players} · 지금 ${s1.online}`);
  const w1 = writes(); await ping(dev(1)); await ping(dev(1)); const w2 = writes();
  out.push(`같은 기기 연달아 → 새로 쓴 줄 ${w2.d - w1.d + w2.l - w1.l + w2.n - w1.n}`);
  for (let i = 2; i <= 8; i++) await ping(dev(i));                         // 같은 IP에서 기기 7개 더
  const s2 = await stats(); out.push(`같은 IP 기기 8개 → 누적 ${s2.players} (하루 3개까지) · 지금 ${s2.online} (IP당 3)`);
  for (let i = 10; i < 14; i++) await ping(dev(i), '9.9.9.' + i);         // 다른 IP 넷
  const s3 = await stats(); out.push(`다른 IP 4대 더 → 누적 ${s3.players} · 지금 ${s3.online}`);
  later(6 * 60e3); const s4 = await stats(); out.push(`6분 조용 → 지금 ${s4.online}`);
  await ping(dev(1)); const s5 = await stats(); out.push(`돌아온 기기 → 누적 ${s5.players} (그대로) · 지금 ${s5.online}`);
  later(864e5); for (let i = 20; i < 23; i++) await ping(dev(i)); const s6 = await stats(); out.push(`하루 뒤 같은 IP 새 기기 3 → 누적 ${s6.players}`);
  const bad1 = await call('POST', '/ping', {d:'짧음'}), bad2 = await call('POST', '/ping', {d:'x'.repeat(300)}), bad3 = await call('POST', '/ping', {d:'ABCDEFGHJKLMNPQR'});
  out.push(`잘못된 번호 → ${bad1.status} · 큰 본문 → ${bad2.status} · 대문자 → ${bad3.status}`);
  let thr = 0; for (let i = 0; i < 40; i++){ const r = await ping(dev(1), '7.7.7.7'); if (r.j.counted === false) thr++; }   // 1분 30번까지는 읽고, 그 뒤로는 DB도 안 본다
  out.push(`한 IP 1분에 40번 → 세지 않음 ${thr}번`);
  const ipl = db.prepare('SELECT iph FROM live LIMIT 1').get();
  out.push(`가린 IP ${ipl ? ipl.iph.length + '자' : '-'} · 기기 표에 IP 열 ${db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('devices') WHERE name LIKE 'ip%'").get().n}개`);
  // IPv6: 끝자리만 바꾼 주소는 한 곳으로 (/64)
  const p0 = (await stats()).players;
  const v6 = ['2001:db8:aa:1::1', '2001:db8:aa:1::2', '2001:DB8:AA:1:ffff:1:2:3', '2001:0db8:00aa:0001::9', '2001:db8:aa:1:1::', '2001:db8:aa:1::abcd'];
  for (let i = 0; i < v6.length; i++) await ping(dev(300 + i), v6[i]);
  const p1 = (await stats()).players;
  await ping(dev(310), '2001:db8:aa:2::1'); const p2 = (await stats()).players;
  const m4 = await ping(dev(311), '::ffff:5.5.5.5');                                       // 5.5.5.5 는 오늘 새 기기 3대를 이미 씀
  out.push(`IPv6 같은 /64 에서 주소 6개 → 누적 +${p1 - p0} · 옆 /64 → +${p2 - p1} · ::ffff:5.5.5.5 → ${m4.j.counted ? '셈 (틀림)' : '5.5.5.5 와 같은 곳'}`);
  // 기기 번호 모아 두기: 어제 3대 + 오늘 3대를 한꺼번에 「지금」에 올리려 하면
  for (let i = 0; i < 3; i++) await ping(dev(400 + i), '8.8.4.4');
  later(864e5 + 6 * 60e3);
  for (let i = 3; i < 6; i++) await ping(dev(400 + i), '8.8.4.4');
  let back = 0; for (let i = 0; i < 3; i++){ const r = await ping(dev(400 + i), '8.8.4.4'); if (r.j.counted) back++; }
  const liveN = db.prepare('SELECT COUNT(*) AS n FROM live WHERE iph = (SELECT iph FROM live WHERE id = ?) AND t > ?').get(dev(403), Date.now() - 5.5 * 60e3).n;
  out.push(`어제 모은 3대 + 오늘 3대 → 어제 것 다시 들어감 ${back}대 · 그 IP의 「지금」 줄 ${liveN}개`);
  // 하루 쓰기 예산을 다 쓴 날: 신호를 받지 않고, 「지금」을 싣지 않는다 (랭킹 몫 보호)
  const kday = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const used = db.prepare('SELECT v FROM stats WHERE k = ?').get('cw:' + kday);
  db.prepare('INSERT OR REPLACE INTO stats (k, v) VALUES (?, 30000)').run('cw:' + kday); later(61e3);
  const dv0 = writes().d, full = await ping(dev(500), '6.6.6.6'), sFull = await stats(), dv1 = writes().d;
  db.prepare('DELETE FROM stats WHERE k = ?').run('cw:' + kday); later(61e3);
  const okAgain = await ping(dev(500), '6.6.6.6'), sOk = await stats();
  out.push(`쓰기 예산(오늘 ${used ? used.v : 0}행 썼음) 다 씀 → 신호 ${full.j.counted ? '받음 (틀림)' : '안 받음'} · 새 줄 ${dv1 - dv0} · 지금 ${sFull.online} · 다음 날 → ${okAgain.j.counted ? '다시 받음' : '틀림'} (지금 ${sOk.online})`);
  Date.now = realNow;
  console.log('플레이어 수', out.join(' | '));
}
// 기간별 순위표 + 매일 정리: 지난 기록을 직접 넣고 Cron 을 돌려, 남은 것이 규칙(명예의 전당)과 같은지 본다
async function periodTest(call, mod, env){
  const per = ['day', 'week', 'mon', 'yr', 'ever'];
  const tot = async b => { const r = await call('GET', '/top?board=' + b); return r.status === 200 ? r.j.total : 'x' + r.status; };
  console.log('기간별 종합', (await Promise.all(per.map(p => tot('all@' + p)))).join(' / '), '· 운명 이번 달', await tot('fate@mon'), '· SaaS 올해', await tot('ind:saas@yr'), '· 잘못된 기간', await tot('all@decade'));
  const db = env.DB.raw, DAY = 864e5, now = Date.now(), inds = ['saas', 'app', 'fintech', 'game'];
  const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
  const before = db.prepare('SELECT id FROM scores').all().map(r => r.id);
  const fake = [];
  // 1년 넘은 기록 160개(작년, 여러 달에 흩어짐) + 50일 전 0점 기록 5개 + 50일 전 운명 기록 20개
  for (let i = 0; i < 185; i++){
    const created = i < 160 ? now - (370 + (i % 90)) * DAY : now - 50 * DAY - i * 1000;
    const d = kst(created), ranked = i >= 160 && i < 165 ? 0 : 1;
    fake.push({id:'old' + String(i).padStart(6, '0'), created, score:ranked ? 1000 + ((i * 7919) % 5000) : 0, ind:inds[i % 4], ranked, fate:i >= 165 ? 1 + (i % 9) : 0, fpct:i >= 165 ? (i * 37) % 100 : 0, day:d, mon:d.slice(0, 7), yr:d.slice(0, 4)});
  }
  const ins = db.prepare("INSERT INTO scores (id, created, score, name, founder, ind, diff, bg, cof, kind, month, seed, daily, week, gv, ch, ranked, fate, fpct, day, mon, yr) VALUES (?, ?, ?, '옛랩스', '옛대표', ?, 'normal', 'dev', 'none', 'time', 120, 'AAAA2', '', '', 'old', '', ?, ?, ?, ?, ?, ?)");
  const insR = db.prepare("INSERT INTO runs (id, created, iph, hash, gv, params, acts, status) VALUES (?, ?, 'x', ?, 'old', '{}', '[]', ?)");
  for (const f of fake){ ins.run(f.id, f.created, f.score, f.ind, f.ranked, f.fate, f.fpct, f.day, f.mon, f.yr); insR.run(f.id, f.created, 'h' + f.id, 'verified'); }
  db.prepare("UPDATE scores SET pin = 1 WHERE id = 'old000160'").run();   // 손으로 지정한 0점 기록 → 남아야 한다
  insR.run('stalepend', now - 2 * DAY, 'hstale', 'pending'); insR.run('freshpend', now - 3600e3, 'hfresh', 'pending');
  // 규칙대로 남아야 할 것 (JS로 따로 계산)
  const all = db.prepare('SELECT id, created, score, ind, ranked, fate, fpct, mon, yr, pin FROM scores').all(), keep = new Set(all.filter(r => r.pin).map(r => r.id));
  const topBy = (rows, key, n, cmp) => { const g = {}; for (const r of rows) (g[key(r)] = g[key(r)] || []).push(r); for (const k in g) g[k].sort(cmp).slice(0, n).forEach(r => keep.add(r.id)); };
  const bySc = (a, b) => b.score - a.score || a.created - b.created, rk = all.filter(r => r.ranked && r.yr);
  topBy(rk, r => r.mon, 10, bySc); topBy(rk, r => r.yr, 100, bySc); topBy(rk, r => r.yr + r.ind, 20, bySc);
  topBy(rk.filter(r => r.fate > 0), r => r.yr, 50, (a, b) => b.fpct - a.fpct || bySc(a, b));
  const expect = all.filter(r => r.created >= now - 40 * DAY || keep.has(r.id)).map(r => r.id).sort();
  let job; await mod.default.scheduled({cron:'20 15 * * *'}, env, {waitUntil:p => { job = p; }}); const res = await job;
  const left = db.prepare('SELECT id FROM scores').all().map(r => r.id).sort();
  const same = left.length === expect.length && left.every((x, i) => x === expect[i]);
  const runsLeft = db.prepare('SELECT id FROM runs').all().map(r => r.id);
  console.log('정리 →', JSON.stringify(res), `· 남은 기록 ${left.length}/${all.length} (규칙 계산 ${expect.length}) ${same ? '일치' : '불일치!'}`,
    '· 최근 기록 보존', before.every(id => left.includes(id)) ? '예' : '아니오!',
    '· 오래된 0점', left.filter(id => fake.find(f => f.id === id && !f.ranked)).join(',') === 'old000160' ? '지움 (지정한 1개는 보존)' : '틀림!',
    '· 묵은 미검증', runsLeft.includes('stalepend') ? '남음!' : '지움', '· 새 미검증', runsLeft.includes('freshpend') ? '보존' : '지움!',
    '· 기록 없는 run', runsLeft.filter(id => id.startsWith('old') && !left.includes(id)).length + '개',
    '· 가린 IP: 하루 지난 기록', db.prepare("SELECT COUNT(*) AS n FROM runs WHERE iph != '' AND created < ?").get(now - DAY).n + '개 남음',
    '/ 최근 기록', db.prepare("SELECT COUNT(*) AS n FROM runs WHERE iph != '' AND created > ?").get(now - DAY).n + '개 보존');
  const ever = await call('GET', '/top?board=all@ever&limit=3'), yr = await call('GET', '/top?board=all@yr&limit=3');
  console.log('정리 뒤 역대', ever.j.total + '건 (맨 위 ' + ever.j.rows[0].name + ' ' + ever.j.rows[0].score + ')', '· 올해', yr.j.total + '건', '· 예전 이름 all', await tot('all'));
}
const fateLabel = n => '#' + String(n).padStart(3, '0');
function execSync(){ require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'deploy.js'), 'build'], {env:Object.assign({}, process.env, {ELECTRON_RUN_AS_NODE:'1'})}); }
main().catch(e => { console.error(e); process.exit(1); });
