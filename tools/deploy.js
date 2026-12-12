// 랭킹 서버 빌드 · 배포 (Cloudflare API를 직접 부릅니다. wrangler 필요 없음)
//   node tools/deploy.js          빌드 + D1 준비 + 워커 업로드
//   node tools/deploy.js build    server/dist/worker.js 만 만들기
// 토큰은 .env (깃에 올라가지 않음) 의 CF_API_TOKEN · CF_ACCOUNT_ID 에서 읽습니다.
const fs = require('fs');
const path = require('path');
const {coreSource} = require('./core.js');

const ROOT = path.join(__dirname, '..');
const NAME = 'founder-rank', DB_NAME = 'founder-rank';
const CRON = '20 15 * * *';   // 매일 UTC 15:20 = 한국 0시 20분, 기록 정리
// 기간 열(day · mon · yr)이 생기기 전 기록 채우기 (한국 시간 기준)
const BACKFILL = "UPDATE scores SET day = date(created / 1000, 'unixepoch', '+9 hours'), mon = strftime('%Y-%m', created / 1000, 'unixepoch', '+9 hours'), yr = strftime('%Y', created / 1000, 'unixepoch', '+9 hours') WHERE day = ''";
const MIGRATIONS = [
  "ALTER TABLE runs ADD COLUMN ch TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE scores ADD COLUMN ch TEXT NOT NULL DEFAULT ''",
  'ALTER TABLE scores ADD COLUMN ranked INTEGER NOT NULL DEFAULT 1',
  'ALTER TABLE scores ADD COLUMN fate INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE scores ADD COLUMN fpct REAL NOT NULL DEFAULT 0',
  "ALTER TABLE scores ADD COLUMN day TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE scores ADD COLUMN mon TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE scores ADD COLUMN yr TEXT NOT NULL DEFAULT ''",
  'ALTER TABLE scores ADD COLUMN pin INTEGER NOT NULL DEFAULT 0',
];

function build(){
  const src = fs.readFileSync(path.join(ROOT, 'server', 'worker.js'), 'utf8');
  const out = src.replace('/*__CORE__*/', '"use strict";\n' + coreSource());
  fs.mkdirSync(path.join(ROOT, 'server', 'dist'), {recursive:true});
  fs.writeFileSync(path.join(ROOT, 'server', 'dist', 'worker.js'), out);
  return out;
}
function env(){
  const e = {};
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)){
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m) e[m[1]] = m[2];
  }
  if (!e.CF_API_TOKEN || !e.CF_ACCOUNT_ID) throw new Error('.env 에 CF_API_TOKEN, CF_ACCOUNT_ID 가 필요합니다');
  // IP를 가릴 때 섞는 비밀 값 — 없으면 한 번 만들어 .env 에 적어 둔다 (깃에 올라가지 않음, 바꾸면 한 시간 제출 한도만 새로 센다)
  if (!e.IP_SALT){
    e.IP_SALT = require('crypto').randomBytes(24).toString('hex');
    fs.appendFileSync(path.join(ROOT, '.env'), `\nIP_SALT=${e.IP_SALT}\n`);
    console.log('IP_SALT 새로 만듦 (.env)');
  }
  return e;
}
async function cf(E, method, p, body, isForm){
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${E.CF_ACCOUNT_ID}${p}`, {
    method, headers:Object.assign({Authorization:`Bearer ${E.CF_API_TOKEN}`}, isForm || !body ? {} : {'Content-Type':'application/json'}),
    body:isForm ? body : body ? JSON.stringify(body) : undefined,
  });
  const j = await res.json().catch(() => ({success:false, errors:[{message:res.status + ' ' + res.statusText}]}));
  if (!j.success) throw new Error(`${method} ${p}: ${JSON.stringify(j.errors)}`);
  return j.result;
}
async function deploy(){
  const E = env(), code = build();
  console.log('빌드', (code.length / 1024).toFixed(0) + 'KB');
  // D1
  let db = (await cf(E, 'GET', `/d1/database?name=${DB_NAME}`)).find(d => d.name === DB_NAME);
  if (!db){ db = await cf(E, 'POST', '/d1/database', {name:DB_NAME}); console.log('D1 생성', db.uuid); }
  else console.log('D1 있음', db.uuid);
  // 예전 DB에 새 열 붙이기 (이미 있거나 표가 아직 없으면 실패해도 그냥 넘어간다)
  for (const sql of MIGRATIONS){
    try { await cf(E, 'POST', `/d1/database/${db.uuid}/query`, {sql}); console.log('마이그레이션', sql.slice(0, 50)); }
    catch (e) { if (!/duplicate column|no such table/i.test(e.message)) throw e; }
  }
  const schema = fs.readFileSync(path.join(ROOT, 'server', 'schema.sql'), 'utf8');
  await cf(E, 'POST', `/d1/database/${db.uuid}/query`, {sql:schema});
  const bf = await cf(E, 'POST', `/d1/database/${db.uuid}/query`, {sql:BACKFILL});
  console.log('스키마 적용 · 기간 채움', bf[0].meta.changes);
  // 워커 (ES 모듈 + D1 바인딩)
  const fd = new FormData();
  fd.append('metadata', new Blob([JSON.stringify({main_module:'worker.js', compatibility_date:'2026-11-01',
    bindings:[{type:'d1', name:'DB', id:db.uuid}, {type:'secret_text', name:'IP_SALT', text:E.IP_SALT}]})], {type:'application/json'}));
  fd.append('worker.js', new Blob([code], {type:'application/javascript+module'}), 'worker.js');
  await cf(E, 'PUT', `/workers/scripts/${NAME}`, fd, true);
  console.log('워커 업로드');
  await cf(E, 'PUT', `/workers/scripts/${NAME}/schedules`, [{cron:CRON}]);
  console.log('Cron', CRON, '(매일 기록 정리)');
  await cf(E, 'POST', `/workers/scripts/${NAME}/subdomain`, {enabled:true, previews_enabled:false});
  const sub = await cf(E, 'GET', '/workers/subdomain');
  console.log(`주소 https://${NAME}.${sub.subdomain}.workers.dev`);
}

if (process.argv[2] === 'build'){ build(); console.log('server/dist/worker.js'); }
else deploy().catch(e => { console.error('실패:', e.message); process.exit(1); });
