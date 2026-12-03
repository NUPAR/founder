/* =====================================================================
   FOUNDER 온라인 랭킹 — Cloudflare Worker + D1
   tools/build-worker.js 가 이 파일 앞에 게임 코어(js/core/*.js)를 그대로 붙입니다.
   브라우저와 똑같은 코드로 결정 기록을 다시 재생해 점수를 확인한 것만 순위에 올립니다.

   POST /submit  {gv, params, acts, score}  → {id, status}
   POST /verify  {id}                       → 8개월씩 재생. 끝나면 {status:'verified', score, rank}
   GET  /run?id=                            → 진행 상태
   GET  /top?board=all|ind:saas|daily:YYYY-MM-DD|week:YYYY-Www&limit=50
   ===================================================================== */
/*__CORE__*/

const MONTHS_PER_STEP = 8;          // 무료 요금제 CPU 10ms 안에 들도록
const MAX_ACTS = 8000, MAX_BODY = 600000, MAX_STEPS = 40;
const HOUR_LIMIT = 40;              // IP 하나가 한 시간에 낼 수 있는 기록 수
const SALT = 'founder-rank-v1';

const HEADERS = {
  'content-type':'application/json; charset=utf-8',
  'access-control-allow-origin':'*',
  'access-control-allow-methods':'GET, POST, OPTIONS',
  'access-control-allow-headers':'content-type',
  'access-control-max-age':'86400',
};
const J = (o, status) => new Response(JSON.stringify(o), {status:status || 200, headers:HEADERS});
const bad = (msg, status) => J({error:msg}, status || 400);

async function sha256(s){
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const newId = () => { const a = new Uint8Array(9); crypto.getRandomValues(a); return [...a].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join(''); };
const kstDate = (t) => new Date((t || Date.now()) + 9 * 3600e3).toISOString().slice(0, 10);
function isoWeek(dateStr){
  const d = new Date(dateStr + 'T00:00:00Z'), day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const y = d.getUTCFullYear(), jan4 = new Date(Date.UTC(y, 0, 4));
  const w = 1 + Math.round(((d - jan4) / 864e5 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}
const dayDiff = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5);

/* 이름에 들어갈 수 있는 글자: 한글 · 영문 · 숫자 · 공백과 몇 가지 기호 */
const NAME_OK = /^[0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ .·&\-_'!?]+$/;
function checkParams(p){
  if (!p || typeof p !== 'object' || Array.isArray(p)) return '잘못된 설정';
  const keys = ['seed', 'ind', 'diff', 'bg', 'cof', 'name', 'founder', 'daily'];
  for (const k of Object.keys(p)) if (!keys.includes(k)) return '알 수 없는 설정 ' + k;
  if (typeof p.seed !== 'string' || p.seed.length !== 5 || [...p.seed].some(ch => !SEED_CHARS.includes(ch))) return '시드 형식';
  if (!IND[p.ind] || !DIFFS[p.diff] || !BACKGROUNDS[p.bg] || !COFOUNDERS[p.cof]) return '설정 값';
  for (const [k, n] of [['name', 12], ['founder', 10]]){
    const v = p[k];
    if (typeof v !== 'string' || !v.trim() || v.length > n || !NAME_OK.test(v)) return k === 'name' ? '회사 이름' : '대표 이름';
  }
  if (p.daily !== undefined && p.daily !== ''){
    if (typeof p.daily !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.daily)) return '챌린지 날짜';
    const sp = dailySpec(p.daily);
    if (sp.seed !== p.seed || sp.ind !== p.ind) return '챌린지 시드';
    const dd = dayDiff(kstDate(), p.daily);
    if (dd < -1 || dd > 7) return '챌린지 기간이 지났습니다';
  }
  return '';
}

async function submit(req, env){
  const text = await req.text();
  if (text.length > MAX_BODY) return bad('기록이 너무 큽니다', 413);
  let b; try { b = JSON.parse(text); } catch (e) { return bad('JSON 형식'); }
  if (b.gv !== GAME_VERSION) return bad(`게임 버전이 다릅니다 (서버 ${GAME_VERSION})`, 409);
  const err = checkParams(b.params); if (err) return bad(err);
  const acts = b.acts;
  if (!Array.isArray(acts) || !acts.length || acts.length > MAX_ACTS) return bad('결정 기록');
  let ends = 0;
  for (const a of acts){ if (!Array.isArray(a) || typeof a[0] !== 'string' || a.length > 4) return bad('결정 기록 형식'); if (a[0] === 'end') ends++; }
  if (ends > MAX_MONTHS) return bad('결정 기록이 너무 깁니다');
  const params = {seed:b.params.seed, ind:b.params.ind, diff:b.params.diff, bg:b.params.bg, cof:b.params.cof, name:b.params.name.trim(), founder:b.params.founder.trim(), daily:b.params.daily || ''};
  const body = JSON.stringify({params, acts}), hash = await sha256(body);
  const dup = await env.DB.prepare('SELECT id, status, score, err, steps FROM runs WHERE hash = ?').bind(hash).first();
  if (dup) return J(Object.assign(await runStatus(env, dup), {dup:true}));
  const ip = req.headers.get('cf-connecting-ip') || '';
  const iph = (await sha256(SALT + ip)).slice(0, 16), now = Date.now();
  const cnt = await env.DB.prepare('SELECT COUNT(*) AS n FROM runs WHERE iph = ? AND created > ?').bind(iph, now - 3600e3).first();
  if (cnt && cnt.n >= HOUR_LIMIT) return bad('잠시 후 다시 올려 주세요 (한 시간 제출 한도)', 429);
  const id = newId(), claimed = Number.isInteger(b.score) ? b.score : null;
  await env.DB.prepare('INSERT INTO runs (id, created, iph, hash, gv, params, acts, claimed, next, steps, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)')
    .bind(id, now, iph, hash, GAME_VERSION, JSON.stringify(params), JSON.stringify(acts), claimed, 'pending').run();
  return J({id, status:'pending', total:ends});
}

async function verify(req, env){
  let b; try { b = await req.json(); } catch (e) { return bad('JSON 형식'); }
  const id = String(b.id || '');
  const run = await env.DB.prepare('SELECT * FROM runs WHERE id = ?').bind(id).first();
  if (!run) return bad('없는 기록', 404);
  if (run.status !== 'pending') return J(await runStatus(env, run));
  if (run.gv !== GAME_VERSION) return reject(env, run, '서버 게임 버전이 바뀌었습니다');
  if (run.steps >= MAX_STEPS) return reject(env, run, '검증 단계가 너무 많습니다');
  const params = JSON.parse(run.params), acts = JSON.parse(run.acts);
  let c;
  try { c = run.state ? Company.restore(JSON.parse(run.state)) : newGame(params); }
  catch (e) { return reject(env, run, '상태 복원 실패'); }
  let r;
  try { r = replayStep(c, acts, run.next, MONTHS_PER_STEP); }
  catch (e) { return reject(env, run, '재생 중 오류: ' + (e && e.message)); }
  if (!r.ok) return reject(env, run, `${r.at}번째 결정이 맞지 않습니다: ${r.err}`);
  if (!r.done){
    const u = await env.DB.prepare('UPDATE runs SET state = ?, next = ?, steps = steps + 1 WHERE id = ? AND next = ?').bind(JSON.stringify(c), r.next, id, run.next).run();
    return J({id, status:'pending', month:c.month, progress:Math.min(0.99, c.month / MAX_MONTHS), raced:!u.meta.changes || undefined});
  }
  if (!c.over) return reject(env, run, '게임이 끝나지 않은 기록입니다');
  const o = c.over;
  if (!(o.score > 0)) return reject(env, run, '0점(파산) 기록은 순위에 오르지 않습니다');
  if (run.claimed != null && run.claimed !== o.score) return reject(env, run, `점수가 다릅니다 (보낸 점수 ${run.claimed}, 서버 ${o.score})`);
  const day = kstDate(run.created);
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO scores (id, created, score, name, founder, ind, diff, bg, cof, kind, month, seed, daily, week, gv) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, run.created, o.score, params.name, params.founder, params.ind, params.diff, params.bg, params.cof, o.kind, o.month, params.seed, params.daily || '', isoWeek(day), GAME_VERSION),
    env.DB.prepare("UPDATE runs SET status = 'verified', score = ?, state = NULL, next = ?, steps = steps + 1 WHERE id = ?").bind(o.score, r.next, id),
  ]);
  return J(await runStatus(env, Object.assign({}, run, {status:'verified', score:o.score})));
}
async function reject(env, run, msg){
  await env.DB.prepare("UPDATE runs SET status = 'rejected', err = ?, state = NULL WHERE id = ?").bind(msg, run.id).run();
  return J({id:run.id, status:'rejected', error:msg});
}
async function runStatus(env, run){
  const out = {id:run.id, status:run.status};
  if (run.status === 'rejected') out.error = run.err;
  if (run.status === 'verified'){
    const s = await env.DB.prepare('SELECT * FROM scores WHERE id = ?').bind(run.id).first();
    if (s){
      out.score = s.score;
      const above = q => env.DB.prepare(`SELECT COUNT(*) AS n FROM scores WHERE score > ? ${q}`);
      out.rank = {all:(await above('').bind(s.score).first()).n + 1, ind:(await above('AND ind = ?').bind(s.score, s.ind).first()).n + 1,
        week:(await above('AND week = ?').bind(s.score, s.week).first()).n + 1};
      if (s.daily) out.rank.daily = (await above('AND daily = ?').bind(s.score, s.daily).first()).n + 1;
    }
  }
  if (run.status === 'pending') out.progress = Math.min(0.99, (run.steps * MONTHS_PER_STEP) / MAX_MONTHS);
  return out;
}

async function top(url, env){
  const board = url.searchParams.get('board') || 'all';
  const limit = Math.max(1, Math.min(100, parseInt(url.searchParams.get('limit') || '50', 10) || 50));
  let where = '', arg = null;
  if (board.startsWith('ind:')){ where = 'WHERE ind = ?'; arg = board.slice(4); if (!IND[arg]) return bad('업종'); }
  else if (board.startsWith('daily:')){ where = 'WHERE daily = ?'; arg = board.slice(6); }
  else if (board.startsWith('week:')){ where = 'WHERE week = ?'; arg = board.slice(5); }
  else if (board !== 'all') return bad('순위표 이름');
  const stmt = q => arg != null ? env.DB.prepare(q).bind(arg) : env.DB.prepare(q);
  const rows = await stmt(`SELECT id, created, score, name, founder, ind, diff, kind, month, seed, daily FROM scores ${where} ORDER BY score DESC, created ASC LIMIT ${limit}`).all();
  const total = await stmt(`SELECT COUNT(*) AS n FROM scores ${where}`).first();
  return new Response(JSON.stringify({board, total:total.n, today:kstDate(), week:isoWeek(kstDate()), rows:rows.results}),
    {headers:Object.assign({}, HEADERS, {'cache-control':'public, max-age=20'})});
}

export default {
  async fetch(req, env){
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, {status:204, headers:HEADERS});
    try {
      if (url.pathname === '/' || url.pathname === '/health') return J({ok:true, game:'founder', gv:GAME_VERSION, today:kstDate(), week:isoWeek(kstDate())});
      if (url.pathname === '/submit' && req.method === 'POST') return await submit(req, env);
      if (url.pathname === '/verify' && req.method === 'POST') return await verify(req, env);
      if (url.pathname === '/run' && req.method === 'GET'){
        const run = await env.DB.prepare('SELECT id, status, score, err, steps FROM runs WHERE id = ?').bind(url.searchParams.get('id') || '').first();
        return run ? J(await runStatus(env, run)) : bad('없는 기록', 404);
      }
      if (url.pathname === '/top' && req.method === 'GET') return await top(url, env);
      return bad('없는 주소', 404);
    } catch (e) {
      return bad('서버 오류: ' + (e && e.message), 500);
    }
  },
};
