/* =====================================================================
   FOUNDER 온라인 랭킹 — Cloudflare Worker + D1
   tools/build-worker.js 가 이 파일 앞에 게임 코어(js/core/*.js)를 그대로 붙입니다.
   브라우저와 똑같은 코드로 결정 기록을 다시 재생해 점수를 확인한 것만 순위에 올립니다.

   POST /submit  {gv, params, acts, score, ch?} → {id, status}   (ch = 받은 도전장의 기록 id)
   POST /verify  {id}                       → 8개월씩 재생. 끝나면 {status:'verified', score, rank}
   GET  /run?id=                            → 진행 상태
   GET  /share?id=                          → 공유된 판의 결정 기록 (친구 기기에서 연대기를 다시 펼친다)
   GET  /s/:id                              → 메신저 미리보기용 페이지 → 게임으로 넘긴다
   POST /ping   {d}                         → 게임 중인 기기의 신호 (d = 기기마다 무작위로 만든 16자 번호, 개인정보 없음)
   GET  /stats                              → {players: 누적 플레이어(게임을 시작한 기기 수), online: 최근 5분 안에 신호를 보낸 수}
   GET  /top?board=종류@기간&limit=50       종류: all | fate | ind:saas …   기간: day(오늘) | week | mon | yr(올해) | ever(역대)
        board=daily:YYYY-MM-DD (오늘의 챌린지) | ch:id (도전장)   — 예전 이름(all, fate, week:…, ind:…)도 받는다
   0점(파산) 기록도 검증은 하지만 순위표(ranked = 0)에는 오르지 않고 공유·도전장에만 쓰입니다.

   기록 정리 (매일 한국 시간 0시 20분, Cron):
   - 검증이 끝나지 않은 제출은 하루 뒤 지운다
   - 최근 KEEP_DAYS 일 기록은 모두 남긴다 (오늘 · 이번 주 · 이번 달 순위표와 공유 링크)
   - 그보다 오래된 기록은 「명예의 전당」에 드는 것만 남긴다: 각 달 상위 KEEP_MON, 각 해 상위 KEEP_YR,
     각 해 업종별 상위 KEEP_IND, 각 해 운명 상위 KEEP_FATE
   - 기록이 MAX_ROWS 개를 넘으면 명예의 전당 밖의 오래된 것부터 지운다 (무료 요금제 500MB 안전장치)
   - pin = 1 인 기록(손으로 지정)은 언제까지나 남긴다
   ===================================================================== */
/*__CORE__*/

const MONTHS_PER_STEP = 8;          // 무료 요금제 CPU 10ms 안에 들도록
const MAX_ACTS = 8000, MAX_BODY = 600000, MAX_STEPS = 40;
const KEEP_DAYS = 40, KEEP_MON = 10, KEEP_YR = 100, KEEP_IND = 20, KEEP_FATE = 50, MAX_ROWS = 30000;
const PERIODS = {day:'오늘', week:'이번 주', mon:'이번 달', yr:'올해', ever:'역대'};
const HOUR_LIMIT = 40;              // IP 하나가 한 시간에 낼 수 있는 기록 수
const SALT = 'founder-rank-v1';     // 예전 값. 지금은 워커 비밀(env.IP_SALT)을 섞는다 — 저장소에 공개된 값으로는 IP를 되돌릴 수 있어서
/* 플레이어 수: 부풀리기 · 무료 한도 소진을 막는 장치 */
const DEV_OK = /^[a-z2-9]{16}$/;
const LIVE_MS = 5.5 * 60e3;         // 이 시간 안에 신호를 보낸 기기를 「지금 플레이 중」으로 센다 (게임은 4분마다 보냄)
const PING_GAP = 3 * 60e3;          // 같은 기기의 신호는 3분에 한 번만 기록 (쓰기 한도 아끼기)
const NEWDEV_PER_IP = 3;            // IP 하나에서 하루에 새로 셀 수 있는 기기 수
const LIVE_PER_IP = 3;              // 「지금 플레이 중」에 IP 하나가 보탤 수 있는 최대 수
const PING_PER_MIN = 30;            // IP 하나의 분당 신호 (넘으면 DB에 닿지 않고 돌려보낸다, 워커 인스턴스마다)
const COUNTER_BUDGET = 30000;       // 플레이어 수가 하루(한국 시간)에 쓸 수 있는 D1 쓰기 행 — 무료 한도 10만 중 7만은 랭킹 몫으로 남긴다
const GAME_URL = 'https://nupar.github.io/founder/';
const KIND_TXT = {ipo:'상장', mna:'매각', time:'10년 완주', bankrupt:'파산', ousted:'해임'};
const ID_OK = /^[a-z2-9]{9}$/;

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
/* 접속 주소는 그대로 두지 않고, 비밀 값을 섞어 되돌릴 수 없게 가린 앞 16자만 쓴다.
   IPv6 는 앞 64비트(/64)로 묶는다 — 휴대폰 한 대 · 집 한 곳이 /64 를 통째로 받아서, 끝자리를 바꾸면 IP 제한을 얼마든지 피할 수 있다 */
function ipKey(ip){
  ip = String(ip || '').trim().toLowerCase();
  if (!ip.includes(':')) return ip;
  const m4 = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/); if (m4) return m4[1];
  const [h, t] = ip.split('::'), head = h ? h.split(':') : [], tail = t ? t.split(':') : [];
  const full = ip.includes('::') ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return full.slice(0, 4).map(g => (parseInt(g, 16) || 0).toString(16)).join(':') + '::/64';
}
const ipHash = async (env, req) => (await sha256((env.IP_SALT || SALT) + ipKey(req.headers.get('cf-connecting-ip')))).slice(0, 16);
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
  const keys = ['seed', 'ind', 'diff', 'bg', 'cof', 'name', 'founder', 'daily', 'fate'];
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
  // 운명 모드: 번호가 정한 시드 · 업종 · 이력 · 공동창업자와 같아야 한다
  if (p.fate !== undefined && p.fate !== 0){
    if (!Number.isInteger(p.fate) || p.fate < 1 || p.fate > FATE_N) return '운명 번호';
    if (p.daily) return '운명과 챌린지는 함께할 수 없습니다';
    const f = fateSpec(p.fate);
    if (f.seed !== p.seed || f.ind !== p.ind || f.bg !== p.bg || f.cof !== p.cof) return '운명과 조건이 다릅니다';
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
  if (b.params.fate) params.fate = b.params.fate;
  // 도전장: 같은 시드·업종·난이도·이력·공동창업자여야 하고, 도전장끼리는 처음 판(뿌리) 하나로 묶는다
  let ch = '';
  if (b.ch != null && b.ch !== ''){
    const host = await env.DB.prepare('SELECT id, gv, params, status, ch FROM runs WHERE id = ?').bind(String(b.ch)).first();
    if (!host || host.status !== 'verified') return bad('도전장을 찾을 수 없습니다', 404);
    if (host.gv !== GAME_VERSION) return bad('게임 버전이 바뀌어 이 도전장은 닫혔습니다', 409);
    const hp = JSON.parse(host.params);
    if (['seed', 'ind', 'diff', 'bg', 'cof'].some(k => hp[k] !== params[k]) || (hp.fate || 0) !== (params.fate || 0)) return bad('도전장과 조건(시드·업종·난이도·이력·공동창업자·운명)이 다릅니다');
    ch = host.ch || host.id;
  }
  const body = JSON.stringify(ch ? {params, acts, ch} : {params, acts}), hash = await sha256(body);
  const dup = await env.DB.prepare('SELECT id, status, score, err, steps FROM runs WHERE hash = ?').bind(hash).first();
  if (dup) return J(Object.assign(await runStatus(env, dup), {dup:true}));
  const iph = await ipHash(env, req), now = Date.now();
  const cnt = await env.DB.prepare('SELECT COUNT(*) AS n FROM runs WHERE iph = ? AND created > ?').bind(iph, now - 3600e3).first();
  if (cnt && cnt.n >= HOUR_LIMIT) return bad('잠시 후 다시 올려 주세요 (한 시간 제출 한도)', 429);
  const id = newId(), claimed = Number.isInteger(b.score) ? b.score : null;
  await env.DB.prepare('INSERT INTO runs (id, created, iph, hash, gv, params, acts, claimed, next, steps, status, ch) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)')
    .bind(id, now, iph, hash, GAME_VERSION, JSON.stringify(params), JSON.stringify(acts), claimed, 'pending', ch).run();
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
  if (run.claimed != null && run.claimed !== o.score) return reject(env, run, `점수가 다릅니다 (보낸 점수 ${run.claimed}, 서버 ${o.score})`);
  const day = kstDate(run.created), ranked = o.score > 0 ? 1 : 0;
  // 운명 판: 미리 계산한 평행우주 표로 몇 %를 이겼는지 (표가 이 게임 버전 것일 때만)
  const fate = params.fate && fateRow(params.fate, params.diff) ? params.fate : 0, fpct = fate && ranked ? fatePct(fate, params.diff, o.score) : 0;
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO scores (id, created, score, name, founder, ind, diff, bg, cof, kind, month, seed, daily, week, gv, ch, ranked, fate, fpct, day, mon, yr) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, run.created, o.score, params.name, params.founder, params.ind, params.diff, params.bg, params.cof, o.kind, o.month, params.seed, params.daily || '', isoWeek(day), GAME_VERSION, run.ch || '', ranked, fate, fpct, day, day.slice(0, 7), day.slice(0, 4)),
    env.DB.prepare("UPDATE runs SET status = 'verified', score = ?, state = NULL, next = ?, steps = steps + 1 WHERE id = ?").bind(o.score, r.next, id),
  ]);
  memo.clear();   // 새 기록이 순위표에 바로 보이게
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
      out.score = s.score; out.ranked = !!s.ranked; out.group = s.ch || s.id; out.rank = {};
      const above = async (q, ...a) => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM scores WHERE ranked = 1 AND score > ? ${q}`).bind(s.score, ...a).first()).n + 1;
      if (s.ranked){
        // 기간별 순위: 이 기록이 올라간 날 · 주 · 달 · 해 안에서
        if (s.day){ out.rank.day = await above('AND day = ?', s.day); out.rank.mon = await above('AND mon = ?', s.mon); out.rank.yr = await above('AND yr = ?', s.yr); }
        out.rank.week = await above('AND week = ?', s.week);
        out.rank.all = await above('');
        out.rank.ind = s.yr ? await above('AND ind = ? AND yr = ?', s.ind, s.yr) : await above('AND ind = ?', s.ind);
        if (s.daily) out.rank.daily = await above('AND daily = ?', s.daily);
        if (s.fate){
          out.fate = s.fate; out.fpct = s.fpct;
          out.rank.fate = (await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE ranked = 1 AND fate > 0 AND mon = ? AND (fpct > ? OR (fpct = ? AND score > ?))').bind(s.mon, s.fpct, s.fpct, s.score).first()).n + 1;
        }
      }
      // 도전장 안에서의 순위 (같은 점수면 더 오래 버틴 쪽이 위)
      const g = await env.DB.prepare('SELECT COUNT(*) AS n, SUM(CASE WHEN score > ? OR (score = ? AND month > ?) THEN 1 ELSE 0 END) AS a FROM scores WHERE id = ? OR ch = ?')
        .bind(s.score, s.score, s.month, out.group, out.group).first();
      out.chTotal = g.n; out.rank.ch = (g.a || 0) + 1;
    }
  }
  if (run.status === 'pending') out.progress = Math.min(0.99, (run.steps * MONTHS_PER_STEP) / MAX_MONTHS);
  return out;
}

/* 순위표 응답은 잠깐(15초) 이 워커 안에 들고 있는다 — 표지를 열 때마다 D1을 읽지 않도록 (하루 읽기 한도) */
const memo = new Map(), MEMO_MS = 15000;
function periodsNow(){ const d = kstDate(); return {day:d, week:isoWeek(d), mon:d.slice(0, 7), yr:d.slice(0, 4)}; }
async function top(url, env){
  const raw = url.searchParams.get('board') || 'all@week';
  const limit = Math.max(1, Math.min(100, parseInt(url.searchParams.get('limit') || '50', 10) || 50));
  const key = raw + '|' + limit, hit = memo.get(key), hdr = {headers:Object.assign({}, HEADERS, {'cache-control':'public, max-age=20'})};
  if (hit && Date.now() - hit.t < MEMO_MS) return new Response(hit.body, hdr);
  const P = periodsNow();
  let where = 'WHERE ranked = 1', args = [], order = 'score DESC, created ASC', board = raw;
  if (board === 'all' || board === 'fate' || /^ind:[a-z]+$/.test(board)) board += '@ever';   // 예전 이름
  if (board.startsWith('daily:')){ where += ' AND daily = ?'; args = [board.slice(6)]; }
  else if (board.startsWith('week:')){ where += ' AND week = ?'; args = [board.slice(5)]; }
  else if (board.startsWith('ch:')){ const g = board.slice(3); where = 'WHERE (id = ? OR ch = ?)'; args = [g, g]; order = 'score DESC, month DESC, created ASC'; }
  else {
    const [cat, per] = board.split('@');
    if (!PERIODS[per]) return bad('순위표 기간');
    if (cat === 'fate'){ where += ' AND fate > 0'; order = 'fpct DESC, score DESC, created ASC'; }
    else if (cat.startsWith('ind:')){ if (!IND[cat.slice(4)]) return bad('업종'); where += ' AND ind = ?'; args.push(cat.slice(4)); }
    else if (cat !== 'all') return bad('순위표 이름');
    if (per !== 'ever'){ where += ` AND ${per} = ?`; args.push(P[per]); }
  }
  const stmt = q => args.length ? env.DB.prepare(q).bind(...args) : env.DB.prepare(q);
  const rows = await stmt(`SELECT id, created, score, name, founder, ind, diff, kind, month, seed, daily, ch, ranked, fate, fpct FROM scores ${where} ORDER BY ${order} LIMIT ${limit}`).all();
  const total = await stmt(`SELECT COUNT(*) AS n FROM scores ${where}`).first();
  const body = JSON.stringify({board:raw, total:total.n, today:P.day, week:P.week, mon:P.mon, yr:P.yr, rows:rows.results});
  if (memo.size > 200) memo.clear();
  memo.set(key, {t:Date.now(), body});
  return new Response(body, hdr);
}

/* ---------- 플레이어 수 ----------
   게임을 시작한 기기는 무작위 번호(d)를 하나 만들어 4분마다 신호를 보낸다.
   - devices: 한 번이라도 센 기기 번호와 처음 본 때 (IP는 두지 않는다)
   - live:    최근 신호 (기기 번호 · 가린 IP · 시각) — 10분 지나면 지운다
   - newdev:  IP별로 새 기기를 하루 몇 개 셌는지 (가린 IP · 시각) — 이틀 지나면 지운다
   - stats:   누적 플레이어 수 (행 하나 — 셀 때마다 표 전체를 읽지 않도록) */
const pingSeen = new Map();
function pingThrottled(iph, now){
  const s = pingSeen.get(iph);
  if (!s || now - s.t > 60e3){ if (pingSeen.size > 5000) pingSeen.clear(); pingSeen.set(iph, {t:now, n:1}); return false; }
  return ++s.n > PING_PER_MIN;
}
/* 하루 쓰기 예산: 플레이어 수가 랭킹의 몫을 먹지 못하게. 워커 인스턴스마다 쓴 양을 모았다가 25행마다 한 번에 더한다 */
const cw = {day:'', local:0, global:0, at:0};
async function budgetOk(env, now){
  const day = kstDate(now);
  if (cw.day !== day){ cw.day = day; cw.local = 0; cw.global = 0; cw.at = 0; }
  if (now - cw.at > 60e3){ const r = await env.DB.prepare('SELECT v FROM stats WHERE k = ?').bind('cw:' + day).first(); cw.global = r ? r.v : 0; cw.at = now; }
  return cw.global + cw.local < COUNTER_BUDGET;
}
async function spend(env, rows){
  cw.local += rows;
  if (cw.local < 25) return;
  const add = cw.local; cw.local = 0;
  const r = await env.DB.prepare('INSERT INTO stats (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = v + excluded.v RETURNING v').bind('cw:' + cw.day, add).first();
  if (r){ cw.global = r.v; cw.at = Date.now(); }
}
async function ping(req, env){
  const text = await req.text();
  if (text.length > 200) return bad('신호가 너무 큽니다', 413);
  let b; try { b = JSON.parse(text); } catch (e) { return bad('JSON 형식'); }
  const d = b && typeof b.d === 'string' ? b.d : '';
  if (!DEV_OK.test(d)) return bad('기기 번호 형식');
  const now = Date.now(), iph = await ipHash(env, req);
  if (pingThrottled(iph, now)) return J({ok:true, counted:false});
  if (!(await budgetOk(env, now))) return J({ok:true, counted:false});                // 오늘 몫을 다 씀 — 랭킹을 위해 멈춘다
  const live = await env.DB.prepare('SELECT t, iph FROM live WHERE id = ?').bind(d).first();
  if (live && now - live.t < PING_GAP) return J({ok:true, counted:true});            // 방금 받은 신호 — 쓰지 않는다
  if (!live && !(await env.DB.prepare('SELECT 1 AS k FROM devices WHERE id = ?').bind(d).first())){
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM newdev WHERE iph = ? AND t > ?').bind(iph, now - 864e5).first()).n;
    if (n >= NEWDEV_PER_IP) return J({ok:true, counted:false});                       // 한 IP에서 새 기기를 너무 많이 — 세지 않는다
    await env.DB.batch([
      env.DB.prepare('INSERT OR IGNORE INTO devices (id, first) VALUES (?, ?)').bind(d, now),
      // 동시에 두 번 와도 한 번만 더하도록: 방금 이 요청이 넣은 행일 때만
      env.DB.prepare("UPDATE stats SET v = v + 1 WHERE k = 'players' AND EXISTS (SELECT 1 FROM devices WHERE id = ? AND first = ?)").bind(d, now),
      env.DB.prepare('INSERT INTO newdev (iph, t) VALUES (?, ?)').bind(iph, now),
    ]);
    await spend(env, 5);
  }
  // 새로 「하는 중」에 들어올 때(처음 · 쉬었다 돌아옴 · IP가 바뀜): 이 IP에서 이미 셋이 하는 중이면 더 적지 않는다
  // (며칠 모은 기기 번호로 한꺼번에 부풀리지 못하게 — 아직 안 치운 옛 줄이 있어도 마찬가지)
  if (!(live && live.iph === iph && now - live.t < LIVE_MS)){
    const others = await env.DB.prepare('SELECT COUNT(*) AS n FROM live WHERE iph = ? AND t > ? AND id != ?').bind(iph, now - LIVE_MS, d).first();
    if (others.n >= LIVE_PER_IP) return J({ok:true, counted:false});
  }
  if (live && live.iph === iph){                                                       // 같은 곳에서 이어서 — 시각만 고친다 (색인을 건드리지 않아 쓰기 1행)
    await env.DB.prepare('UPDATE live SET t = ? WHERE id = ?').bind(now, d).run();
    await spend(env, 1);
  } else {
    await env.DB.prepare('INSERT INTO live (id, iph, t) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET iph = excluded.iph, t = excluded.t').bind(d, iph, now).run();
    await spend(env, 3);
  }
  return J({ok:true, counted:true});
}
let liveSwept = 0;
async function stats(env){
  const hit = memo.get('stats'), hdr = {headers:Object.assign({}, HEADERS, {'cache-control':'public, max-age=30'})};
  if (hit && Date.now() - hit.t < 30e3) return new Response(hit.body, hdr);
  const now = Date.now();
  const p = await env.DB.prepare("SELECT v FROM stats WHERE k = 'players'").first();
  // IP 하나가 보탤 수 있는 수에 상한을 둔다 (한 집 · 한 사무실의 여러 기기는 셈하되, 한 곳에서 부풀리지 못하게)
  const on = await env.DB.prepare('SELECT COALESCE(SUM(MIN(n, ?)), 0) AS n FROM (SELECT COUNT(*) AS n FROM live WHERE t > ? GROUP BY iph)').bind(LIVE_PER_IP, now - LIVE_MS).first();
  const full = !(await budgetOk(env, now));   // 오늘 쓰기 몫을 다 쓴 날은 신호를 안 받으니 「지금」이 0으로 보일 것 — 싣지 않는다
  // 지난 신호는 10분 뒤 치운다 — 셀 때 읽는 줄이 「지금 하는 사람 수」 정도로 작게 유지되도록 (하루 읽기 한도)
  if (now - liveSwept > 60e3){ liveSwept = now; const r = await env.DB.prepare('DELETE FROM live WHERE t < ?').bind(now - 10 * 60e3).run(); if (r.meta.changes) await spend(env, r.meta.changes * 2); }
  const body = JSON.stringify({players:p ? p.v : 0, online:full ? null : (on ? on.n : 0)});
  memo.set('stats', {t:now, body});
  return new Response(body, hdr);
}

/* 매일 기록 정리 — 맨 위 설명 참고. dry = true 면 지울 개수만 센다 */
const HALL = `SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY mon ORDER BY score DESC, created) AS r FROM scores WHERE ranked = 1 AND mon != '') WHERE r <= ${KEEP_MON}
  UNION SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY yr ORDER BY score DESC, created) AS r FROM scores WHERE ranked = 1 AND yr != '') WHERE r <= ${KEEP_YR}
  UNION SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY yr, ind ORDER BY score DESC, created) AS r FROM scores WHERE ranked = 1 AND yr != '') WHERE r <= ${KEEP_IND}
  UNION SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY yr ORDER BY fpct DESC, score DESC, created) AS r FROM scores WHERE ranked = 1 AND fate > 0 AND yr != '') WHERE r <= ${KEEP_FATE}`;
async function cleanup(env, now, dry){
  now = now || Date.now();
  const old = now - KEEP_DAYS * 864e5, out = {};
  const q = async (k, sql, ...a) => {
    if (dry){ const s = sql.replace(/^DELETE FROM (\w+) WHERE/, 'SELECT COUNT(*) AS n FROM $1 WHERE'); out[k] = (await env.DB.prepare(s).bind(...a).first()).n; }
    else out[k] = (await env.DB.prepare(sql).bind(...a).run()).meta.changes;
  };
  await q('unfinished', "DELETE FROM runs WHERE status != 'verified' AND created < ?", now - 864e5);
  await q('old', `DELETE FROM scores WHERE created < ? AND pin = 0 AND id NOT IN (${HALL})`, old);
  // 안전장치: 그래도 너무 많으면 명예의 전당 밖의 오래된 것부터
  await q('overflow', `DELETE FROM scores WHERE pin = 0 AND id NOT IN (${HALL}) AND id IN (SELECT id FROM scores ORDER BY created DESC LIMIT -1 OFFSET ${MAX_ROWS})`);
  if (!dry) await q('runs', "DELETE FROM runs WHERE status = 'verified' AND id NOT IN (SELECT id FROM scores)");
  // 플레이어 수: 지난 신호와 IP별 새 기기 기록은 오래 두지 않는다
  await q('live', 'DELETE FROM live WHERE t < ?', now - 864e5);
  await q('newdev', 'DELETE FROM newdev WHERE t < ?', now - 2 * 864e5);
  await q('budget', "DELETE FROM stats WHERE k LIKE 'cw:%' AND k < ?", 'cw:' + kstDate(now - 2 * 864e5));
  // 기록의 가린 IP는 한 시간 제출 제한에만 쓴다 — 하루 지나면 비운다
  if (!dry) await q('iph', "UPDATE runs SET iph = '' WHERE iph != '' AND created < ?", now - 864e5);
  memo.clear();
  return out;
}

/* 공유: 친구 기기가 결정 기록을 받아 같은 연대기를 다시 펼친다 */
async function share(id, env){
  const run = ID_OK.test(id) ? await env.DB.prepare('SELECT id, status, score, err, steps, gv, params, acts FROM runs WHERE id = ?').bind(id).first() : null;
  if (!run || run.status !== 'verified') return bad('공유할 수 없는 기록입니다 (오래된 기록은 정리되었을 수 있어요)', 404);
  const st = await runStatus(env, run), s = await env.DB.prepare('SELECT * FROM scores WHERE id = ?').bind(id).first();
  if (!s) return bad('공유할 수 없는 기록입니다', 404);
  const host = s.ch ? await env.DB.prepare('SELECT id, name, founder, score, kind, month FROM scores WHERE id = ?').bind(s.ch).first() : null;
  return new Response(JSON.stringify(Object.assign(st, {gv:run.gv, params:JSON.parse(run.params), acts:JSON.parse(run.acts), kind:s.kind, month:s.month, created:s.created, host:host || null})),
    {headers:Object.assign({}, HEADERS, {'cache-control':'public, max-age=30'})});
}
/* 메신저 미리보기: 판마다 다른 제목·설명을 단 작은 페이지. 사람은 곧바로 게임으로 넘어간다 */
async function sharePage(id, url, env){
  const s = ID_OK.test(id) ? await env.DB.prepare('SELECT * FROM scores WHERE id = ?').bind(id).first() : null;
  const to = GAME_URL + (s ? '?s=' + id : '');
  let title = '파운더 — 창업 시뮬레이션', desc = '회사 하나를 세우고, 지키고, 떠나보내기까지. 10년짜리 창업 시뮬레이션.';
  if (s){
    const r = s.ranked && s.yr ? (await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE ranked = 1 AND yr = ? AND score > ?').bind(s.yr, s.score).first()).n + 1 : 0;
    title = `${s.name} — ${num(s.score)}점${r ? ` · ${s.yr}년 ${r}위` : ''}${s.fate && s.ranked ? ` · 평행우주 상위 ${Math.round((100 - s.fpct) * 10) / 10}%` : ''}`;
    desc = `${s.founder} 대표 · ${IND[s.ind] ? IND[s.ind].name : ''} · ${KIND_TXT[s.kind] || ''} ${s.month}개월. 같은 회사로 도전해 보세요 — 파운더`;
  }
  const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta property="og:type" content="website"><meta property="og:site_name" content="파운더">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${GAME_URL}og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:url" content="${esc(url.origin + url.pathname)}"><meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${esc(to)}"></head>
<body style="font-family:sans-serif;background:#f8f3e7;padding:40px"><p><a href="${esc(to)}">파운더에서 열기</a></p><script>location.replace(${JSON.stringify(to)})</script></body></html>`;
  return new Response(html, {headers:{'content-type':'text/html; charset=utf-8', 'cache-control':'public, max-age=300'}});
}

export default {
  async fetch(req, env){
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, {status:204, headers:HEADERS});
    try {
      if (url.pathname === '/' || url.pathname === '/health') return J({ok:true, game:'founder', gv:GAME_VERSION, fates:!!fateRow(1, 'normal'), today:kstDate(), week:isoWeek(kstDate())});
      if (url.pathname === '/submit' && req.method === 'POST') return await submit(req, env);
      if (url.pathname === '/verify' && req.method === 'POST') return await verify(req, env);
      if (url.pathname === '/run' && req.method === 'GET'){
        const run = await env.DB.prepare('SELECT id, status, score, err, steps FROM runs WHERE id = ?').bind(url.searchParams.get('id') || '').first();
        return run ? J(await runStatus(env, run)) : bad('없는 기록', 404);
      }
      if (url.pathname === '/top' && req.method === 'GET') return await top(url, env);
      if (url.pathname === '/ping' && req.method === 'POST') return await ping(req, env);
      if (url.pathname === '/stats' && req.method === 'GET') return await stats(env);
      if (url.pathname === '/share' && req.method === 'GET') return await share(url.searchParams.get('id') || '', env);
      if (url.pathname.startsWith('/s/') && req.method === 'GET') return await sharePage(url.pathname.slice(3), url, env);
      return bad('없는 주소', 404);
    } catch (e) {
      return bad('서버 오류: ' + (e && e.message), 500);
    }
  },
  // 매일 0시 20분(한국) 기록 정리 — tools/deploy.js 가 Cron 을 건다
  async scheduled(event, env, ctx){ ctx.waitUntil(cleanup(env)); },
};
