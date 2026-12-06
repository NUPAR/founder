'use strict';
/* =====================================================================
   CORE / DMATH — 엔진마다 결과가 같은 수학 함수와 시드 난수
   Math.pow·log·exp·sin 은 브라우저마다 마지막 자리가 다를 수 있어,
   시뮬레이션은 사칙연산만으로 만든 아래 함수를 씁니다.
   (같은 결정 기록 → 서버에서도 정확히 같은 결과 → 점수 검증)
   ===================================================================== */
const DM = (() => {
  const LN2 = 0.6931471805599453, LN10 = 2.302585092994046, PI = 3.141592653589793, TAU = 6.283185307179586;
  function exp(x){
    if (x !== x) return NaN;
    if (x > 709) return Infinity;
    if (x < -740) return 0;
    const k = Math.round(x / LN2), r = x - k * LN2;
    let term = 1, sum = 1;
    for (let i = 1; i < 18; i++){ term = term * r / i; sum += term; }
    let n = k;
    if (n > 0){ while (n >= 30){ sum *= 1073741824; n -= 30; } while (n-- > 0) sum *= 2; }
    else { while (n <= -30){ sum *= 9.313225746154785e-10; n += 30; } while (n++ < 0) sum *= 0.5; }
    return sum;
  }
  function log(x){
    if (x !== x || x < 0) return NaN;
    if (x === 0) return -Infinity;
    if (x === Infinity) return Infinity;
    let e = 0;
    while (x >= 4294967296){ x *= 2.3283064365386963e-10; e += 32; }
    while (x < 2.3283064365386963e-10){ x *= 4294967296; e -= 32; }
    while (x >= 1.5){ x *= 0.5; e++; }
    while (x < 0.75){ x *= 2; e--; }
    const s = (x - 1) / (x + 1), s2 = s * s;
    let term = s, sum = 0;
    for (let i = 1; i < 28; i += 2){ sum += term / i; term *= s2; }
    return 2 * sum + e * LN2;
  }
  function pow(a, b){
    if (b === 0) return 1;
    if (a === 0) return b > 0 ? 0 : Infinity;
    if (b === 1) return a;
    if (b === 2) return a * a;
    if (b === 0.5) return Math.sqrt(a);
    if (a < 0){
      if (Math.round(b) !== b) return NaN;
      const v = exp(b * log(-a));
      return Math.abs(b) % 2 === 1 ? -v : v;
    }
    return exp(b * log(a));
  }
  function sin(x){
    const k = Math.round(x / TAU); let r = x - k * TAU;
    if (r > PI / 2) r = PI - r; else if (r < -PI / 2) r = -PI - r;
    const r2 = r * r; let term = r, sum = r;
    for (let i = 1; i < 14; i++){ term = -term * r2 / ((2 * i) * (2 * i + 1)); sum += term; }
    return sum;
  }
  const cos = x => sin(x + PI / 2);
  const log10 = x => log(x) / LN10;
  return {exp, log, pow, sin, cos, log10, PI, TAU};
})();

/* ---------- 시드 난수 (정수 연산만 사용) ---------- */
function xmur3(str){
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++){ h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
function mulberry32(a){
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function gauss(r){ let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * DM.log(u)) * DM.cos(DM.TAU * r()); }
function rpick(r, arr){ return arr[Math.floor(r() * arr.length)]; }
function shuffle(r, arr){
  for (let i = arr.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  return arr;
}
/* 회사 시드 + 용도별 키로 독립된 난수열을 만든다 */
function RNG(c, ...k){ return mulberry32(xmur3(c.seed + '|' + k.join('|'))()); }

const SEED_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function seedFromHash(h){ let s = ''; for (let i = 0; i < 5; i++) s += SEED_CHARS[h() % SEED_CHARS.length]; return s; }
/* 오늘의 챌린지 — 날짜 문자열(YYYY-MM-DD, 한국 시간)로 시드와 업종이 정해진다 */
function dailySpec(dateStr){
  const h = xmur3('founder-daily|' + dateStr), seed = seedFromHash(h);
  const inds = ['saas', 'app', 'commerce', 'fintech', 'game', 'health'];
  return {seed, ind:inds[h() % inds.length], date:dateStr};
}
/* 운명 — 번호 하나(1..FATE_N)가 세상(시드)과 출발 조건(업종 · 이력 · 공동창업자)을 정한다.
   번호마다 평행우주 1,000개의 결과를 미리 계산해 둔 표(fates.js)가 있어 서버도 같은 기준으로 순위를 매긴다. */
const FATE_N = 200;
function fateSpec(n){
  const h = xmur3('founder-fate|' + n), seed = seedFromHash(h);
  const inds = ['saas', 'app', 'commerce', 'fintech', 'game', 'health'], bgs = ['dev', 'sales', 'consult', 'student'], cofs = ['none', 'tech', 'sales', 'design'];
  return {n, seed, ind:inds[h() % inds.length], bg:bgs[h() % bgs.length], cof:cofs[h() % cofs.length]};
}
