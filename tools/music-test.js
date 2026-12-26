// 배경음악 악보 점검: 박자 합 · 코드 · 선율과 코드의 어울림 · 음역 · 화음 옮김
// 실행: ELECTRON_RUN_AS_NODE=1 Code.exe tools/music-test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'music.js'), 'utf8').split('/* 연주자:')[0];
const ctx = {}; vm.createContext(ctx); vm.runInContext(src + '\n;globalThis.__m = {SONGS, Score};', ctx);
const {SONGS, Score} = ctx.__m;
// 코드 위에서 길게 끌면 거슬리는 음 (뿌리음에서의 반음 수)
const AVOID = {maj9:[1, 3, 5, 6, 8, 10], '69':[1, 3, 5, 6, 8, 10], m7:[1, 4, 6, 8, 11], m9:[1, 4, 6, 8, 11], m6:[1, 4, 6, 8, 10], '9':[1, 3, 5, 6, 8, 11], '13':[1, 3, 5, 6, 8, 11], '7b9':[2, 5, 6, 11], m7b5:[1, 4, 7, 9, 11]};
let bad = 0; const fail = (...m) => { bad++; console.log('실패:', ...m); };
for (const id in SONGS){
  const S = SONGS[id], tr = S.tr || 0; let T, lo = 999, hi = 0, notes = 0, jump = 0, vlo = 999, vhi = 0, prev = null;
  if (S.ch.length !== S.mel.length) fail(id, '코드', S.ch.length, '선율', S.mel.length);
  try { T = Score.read(S); } catch (e) { fail(id, e.message); continue; }
  T.forEach((M, i) => {
    const sum = M.mel.reduce((s, x) => s + x.dur, 0); if (Math.abs(sum - S.beats) > 1e-9) fail(id, `${i + 1}마디 박자 합 ${sum}`);
    for (const c of M.cs){ if (!c.v || c.v.length < 3) fail(id, i + 1, c.sym, '화음을 못 잡음'); vlo = Math.min(vlo, c.v[0]); vhi = Math.max(vhi, c.v[c.v.length - 1]); if (prev) jump = Math.max(jump, Math.abs(c.v[0] - prev[0])); prev = c.v; }
    for (const x of M.mel){ if (x.n === null) continue; notes++; lo = Math.min(lo, x.n + tr); hi = Math.max(hi, x.n + tr);
      if (x.at % 1 && x.at % 1 !== 0.5) fail(id, `${i + 1}마디 엇박 자리`, x.at);
      const c = M.cs[x.at >= (M.split || 99) && M.cs[1] ? 1 : 0], iv = ((x.n - c.root) % 12 + 12) % 12, q = c.sym.replace(/^[A-G][#b]?/, '');
      if (x.dur >= 1 && AVOID[q].includes(iv)) fail(id, `${i + 1}마디 ${c.sym} 위의 ${S.mel[i]} — ${x.at + 1}박 음이 부딪힘 (간격 ${iv})`); }
  });
  const sec = T.length * S.beats * 60 / S.bpm;
  if (lo < 55 || hi > 90) fail(id, '선율 음역', lo, hi);
  console.log(`${id.padEnd(7)} ${S.name.padEnd(12)} ${T.length}마디 ${sec.toFixed(0)}초 × 편성 ${S.cast.length}가지 = ${(sec * S.cast.length / 60).toFixed(1)}분 · 음 ${notes}개 (${lo}–${hi}) · 화음 ${vlo}–${vhi}, 가장 큰 이동 ${jump}`);
}
console.log(bad ? `실패 ${bad}건` : '모두 통과'); process.exit(bad ? 1 : 0);
