'use strict';
/* =====================================================================
   CORE / WORLD — 시드로 정해지는 거시 경제 (경기 · 투자 분위기 · 시장 수익률)
   ===================================================================== */
function buildWorld(seed){
  const r = mulberry32(xmur3(seed + '|world')());
  const ph1 = r() * 42, ph2 = r() * 56;
  const wStart = 20 + Math.floor(r() * 55), wLen = 10 + Math.floor(r() * 12);
  const bStart = Math.floor(r() * 100), bLen = 8 + Math.floor(r() * 10);
  const crashes = [30 + Math.floor(r() * 80)]; if (r() < 0.6) crashes.push(10 + Math.floor(r() * 100));
  const aiStart = 24 + Math.floor(r() * 60), aiLen = 14 + Math.floor(r() * 14);
  const rateStart = 12 + Math.floor(r() * 80), rateLen = 12 + Math.floor(r() * 12);
  const W = [null];
  for (let m = 1; m <= MAX_MONTHS + 10; m++){
    let econ = 1 + 0.07 * DM.sin(DM.TAU * (m + ph1) / 42) + 0.015 * gauss(r);
    let vc = 1 + 0.25 * DM.sin(DM.TAU * (m + ph2) / 56) + 0.04 * gauss(r);
    const winter = m >= wStart && m < wStart + wLen, boom = m >= bStart && m < bStart + bLen && !winter;
    const ai = m >= aiStart && m < aiStart + aiLen, rates = m >= rateStart && m < rateStart + rateLen;
    if (winter){ vc -= 0.4; econ -= 0.05; }
    if (boom) vc += 0.3;
    if (rates){ vc -= 0.1; econ -= 0.02; }
    let zm = gauss(r); const crash = crashes.includes(m);
    if (crash){ zm = -3.2; vc -= 0.15; }
    if (winter) zm -= 0.3; if (boom) zm += 0.3;
    const g2 = gauss(r), g3 = gauss(r), gb = gauss(r);
    W.push({
      econ: clamp(econ, 0.8, 1.15), climate: clamp(vc, 0.45, 1.6), crash, winter, boom, ai, rates,
      ret: {deposit:0.0025, bond:0.003 + 0.002 * gb,
        index: clamp(0.006 + 0.042 * zm, -0.4, 0.4),
        growth: clamp(0.009 + 0.085 * (0.8 * zm + 0.6 * g2), -0.6, 0.8),
        crypto: clamp(0.012 + 0.2 * (0.5 * zm + 0.87 * g3), -0.75, 1.5)},
    });
  }
  return W;
}
function climateLabel(w){
  if (w.winter) return {t:'투자 혹한기', k:'winter', tone:'bad'};
  if (w.climate > 1.2) return {t:'투자 호황', k:'hot', tone:'good'};
  if (w.climate < 0.85) return {t:'투자 위축', k:'cold', tone:'bad'};
  return {t:'투자 보통', k:'mild', tone:''};
}
