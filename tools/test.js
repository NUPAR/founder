// 코어 점검: 결정론(재생 일치) · 재생 속도 · 업종별 밸런스
// 실행: ELECTRON_RUN_AS_NODE=1 Code.exe tools/test.js [판 수]
const {loadCore} = require('./core');
const {playBot} = require('./bot');
const K = loadCore();
const N = +process.argv[2] || 6;
const styles = ['normal', 'active', 'lazy'];
const results = [];
let mismatches = 0, ckMismatch = 0, maxReplay = 0, maxActs = 0;
const t0 = Date.now();
for (const ind of K.IND_KEYS){
  for (let i = 0; i < N; i++){
    const seed = 'T' + ind.slice(0, 2).toUpperCase() + i;
    const params = {seed, ind, diff:'normal', bg:['dev', 'sales', 'consult', 'student'][i % 4], cof:['none', 'tech', 'sales', 'design'][i % 4], name:'테스트랩', founder:'김창업'};
    const style = styles[i % styles.length];
    const {c, acts} = playBot(K, params, {botSeed:i + 1, style, sell:i % 5 === 4});
    const ts = Date.now();
    const rp = K.replay(params, acts);
    const dt = Date.now() - ts; maxReplay = Math.max(maxReplay, dt); maxActs = Math.max(maxActs, acts.length);
    const same = rp.ok && JSON.stringify(rp.c) === JSON.stringify(c);
    if (!same){ mismatches++; console.log('MISMATCH', ind, seed, rp.ok ? '' : rp.err + ' at ' + rp.at); }
    // 나눠 검증: 15개월마다 상태를 JSON으로 저장·복원하며 재생해도 결과가 같아야 한다
    {
      let cc = K.newGame(params), from = 0, ok = true;
      while (true){
        const st = K.replayStep(cc, acts, from, 15);
        if (!st.ok){ ok = false; break; }
        cc = K.Company.restore(JSON.parse(JSON.stringify(cc)));
        from = st.next; if (st.done) break;
      }
      if (!ok || JSON.stringify(cc) !== JSON.stringify(c)){ ckMismatch++; console.log('CHECKPOINT MISMATCH', ind, seed); }
    }
    results.push({ind, style, kind:c.over.kind, month:c.over.month, score:c.over.score, peak:c.peak.mrr, rounds:c.roundIdx, pct:c.founderPct(),
      rivalsAlive:c.rivals.filter(r => r.alive && r.entered).length, talents:c.talents.length, pmf:c.milestones.pmf || 0, acts:acts.length, events:Object.keys(c.lastEvents).length});
  }
}
const won = x => x >= 1e12 ? (x / 1e12).toFixed(1) + '조' : x >= 1e8 ? (x / 1e8).toFixed(1) + '억' : Math.round(x / 1e4) + '만';
for (const r of results) console.log(`${r.ind.padEnd(8)} ${r.style.padEnd(6)} ${r.kind.padEnd(8)} ${String(r.month).padStart(3)}개월 점수 ${String(r.score).padStart(6)}  최고MRR ${won(r.peak).padStart(8)}  라운드 ${r.rounds} 지분 ${(r.pct * 100).toFixed(0)}%  PMF@${r.pmf} 인재 ${r.talents} 경쟁생존 ${r.rivalsAlive} 이벤트종류 ${r.events} acts ${r.acts}`);
const by = {};
for (const r of results){ const b = by[r.ind] = by[r.ind] || {n:0, bankrupt:0, ipo:0, mna:0, time:0, ousted:0, score:0}; b.n++; b[r.kind]++; b.score += r.score; }
console.log('\n업종별 요약');
for (const k in by){ const b = by[k]; console.log(`${k.padEnd(8)} 파산 ${b.bankrupt || 0} IPO ${b.ipo || 0} 매각 ${b.mna || 0} 완주 ${b.time || 0} 해임 ${b.ousted || 0} 평균점수 ${Math.round(b.score / b.n)}`); }
console.log(`\n재생 불일치 ${mismatches}건 · 나눠 검증 불일치 ${ckMismatch}건 · 최대 재생 시간 ${maxReplay}ms · 최대 행동 수 ${maxActs} · 총 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
