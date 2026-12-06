// 운명 표 만들기: 운명 번호(1..FATE_N) × 난이도마다 평행우주 봇 1,000판을 돌려 결과 분포를 js/core/fates.js 에 쓴다.
// 게임 코어나 봇(js/sim/bot.js)이 바뀌면 다시 만들어야 합니다 (표에 GAME_VERSION 이 박혀 있어 버전이 다르면 운명 순위가 꺼집니다).
// 실행: ELECTRON_RUN_AS_NODE=1 Code.exe tools/fates.js [프로세스 수]
const fs = require('fs');
const path = require('path');
const {spawn} = require('child_process');
const {loadCore} = require('./core');
const Bot = require('../js/sim/bot.js');

const BOTS = 1000, DIFFS = ['easy', 'normal', 'hard'];
const QS = 21;                     // 파산 아닌 판 점수의 0, 5, …, 100% 분위
const OUT = path.join(__dirname, '..', 'js', 'core', 'fates.js');

/* 운명 하나 · 난이도 하나의 평행우주를 돌린다 (브라우저의 Universe 와 같은 방식) */
function universeRow(K, n, diff){
  const f = K.fateSpec(n);
  const params = {seed:f.seed, ind:f.ind, diff, bg:f.bg, cof:f.cof, name:'평행우주', founder:'김창업', daily:'', fate:n};
  const scores = []; let z = 0, b36 = 0, ex = 0, ipo = 0;
  for (let i = 0; i < BOTS; i++){
    const r = Bot.run(K, params, i);
    if (r.score <= 0) z++;
    else scores.push(r.score);
    if (r.kind === 'bankrupt' && r.month <= 36) b36++;
    if (r.kind === 'ipo' || r.kind === 'mna') ex++;
    if (r.kind === 'ipo') ipo++;
  }
  scores.sort((a, b) => a - b);
  const all = Array(z).fill(0).concat(scores), med = all[Math.floor(BOTS / 2)];
  const q = [];
  for (let k = 0; k < QS; k++) q.push(scores.length ? scores[Math.min(scores.length - 1, Math.round(k / (QS - 1) * (scores.length - 1)))] : 0);
  return [z, b36, ex, ipo, med, 0].concat(q);
}

if (process.argv[2] === '--part'){
  const K = loadCore(), from = +process.argv[3], to = +process.argv[4], rows = {};
  for (let n = from; n <= to; n++) for (const d of DIFFS) rows[n + ':' + d] = universeRow(K, n, d);
  process.stdout.write(JSON.stringify(rows));
} else {
  const K = loadCore(), N = K.FATE_N, P = Math.max(1, +process.argv[2] || 15), t0 = Date.now();
  const per = Math.ceil(N / P), jobs = [];
  for (let p = 0; p < P; p++){
    const from = p * per + 1, to = Math.min(N, (p + 1) * per); if (from > to) break;
    jobs.push(new Promise((res, rej) => {
      const ch = spawn(process.execPath, [__filename, '--part', from, to], {env:Object.assign({}, process.env, {ELECTRON_RUN_AS_NODE:'1'})});
      let out = '', err = '';
      ch.stdout.on('data', d => out += d); ch.stderr.on('data', d => err += d);
      ch.on('close', code => { if (code) rej(new Error(`${from}-${to}: ${err}`)); else { process.stdout.write(`  ${from}-${to} 끝 (${((Date.now() - t0) / 1000).toFixed(0)}s)\n`); res(JSON.parse(out)); } });
    }));
  }
  Promise.all(jobs).then(parts => {
    const rows = Object.assign({}, ...parts), d = {};
    for (const diff of DIFFS){
      d[diff] = [];
      for (let n = 1; n <= N; n++) d[diff].push(rows[n + ':' + diff]);
      // 출발선: 같은 난이도의 운명들 가운데 이 운명이 상위 몇 %인가 (중앙값 → 상장·매각 수 → 파산 수)
      const order = d[diff].map((r, i) => i).sort((a, b) => { const x = d[diff][a], y = d[diff][b]; return y[4] - x[4] || y[2] - x[2] || x[0] - y[0]; });
      order.forEach((i, k) => d[diff][i][5] = Math.max(1, Math.round((k + 1) / N * 100)));
    }
    const body = `'use strict';
/* =====================================================================
   운명 표 — tools/fates.js 가 만든 파일입니다. 직접 고치지 마세요.
   운명 번호(1..${N}) × 난이도마다 평행우주 봇 ${BOTS}판의 결과:
   [파산 수, 3년 안 파산 수, 상장·매각 수, 상장 수, 점수 중앙값, 출발선 상위 %, 파산 아닌 판 점수의 0·5·…·100% 분위 ${QS}개]
   ===================================================================== */
const FATES = {gv:${JSON.stringify(K.GAME_VERSION)}, bots:${BOTS}, n:${N}, d:{
${DIFFS.map(diff => `${diff}:[\n${d[diff].map(r => JSON.stringify(r)).join(',\n')}]`).join(',\n')}}};
`;
    fs.writeFileSync(OUT, body);
    console.log(`운명 ${N}개 × ${DIFFS.length} 난이도 × 봇 ${BOTS}판 · ${((Date.now() - t0) / 1000).toFixed(0)}s · ${(body.length / 1024).toFixed(0)}KB → js/core/fates.js`);
  }).catch(e => { console.error(e.message); process.exit(1); });
}
