'use strict';
/* =====================================================================
   UI / CHARTS — 지면용 작은 선 그래프 (SVG 문자열)
   ===================================================================== */
function lineChart(series, o){
  o = Object.assign({w:640, h:180, fmt:won, pad:[10, 8, 20, 52], zero:true, months:null}, o || {});
  const [pt, pr, pb, pl] = o.pad, iw = o.w - pl - pr, ih = o.h - pt - pb;
  const n = Math.max(...series.map(s => s.v.length));
  if (n < 2) return `<svg class="chart" viewBox="0 0 ${o.w} ${o.h}"><text x="${o.w / 2}" y="${o.h / 2}" text-anchor="middle">한 달이 지나면 그래프가 그려집니다</text></svg>`;
  let lo = o.zero ? 0 : Infinity, hi = -Infinity;
  for (const s of series) for (const v of s.v){ if (v == null || !isFinite(v)) continue; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (hi === lo) hi = lo + 1;
  const step = niceStep((hi - lo) / 4) || 1;
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const X = i => pl + i / (n - 1) * iw, Y = v => pt + (1 - (v - lo) / (hi - lo)) * ih;
  let s = `<svg class="chart" viewBox="0 0 ${o.w} ${o.h}" preserveAspectRatio="none">`;
  for (let v = lo; v <= hi + step / 2; v += step){
    const y = Y(v).toFixed(1);
    s += `<line x1="${pl}" x2="${o.w - pr}" y1="${y}" y2="${y}" stroke="${Math.abs(v) < step / 2 ? '#1b1915' : '#cbc2ad'}" stroke-width="${Math.abs(v) < step / 2 ? 1 : .6}"/>`;
    s += `<text x="${pl - 6}" y="${(+y + 3).toFixed(1)}" text-anchor="end">${esc(o.fmt(v))}</text>`;
  }
  if (o.months){
    const every = Math.max(1, Math.ceil(n / 6));
    for (let i = 0; i < n; i += every) s += `<text x="${X(i).toFixed(1)}" y="${o.h - 5}" text-anchor="middle">${ymS(o.months[i])}</text>`;
  }
  for (const se of series){
    let d = '';
    se.v.forEach((v, i) => { if (v == null || !isFinite(v)) return; d += (d ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); });
    s += `<path d="${d}" fill="none" stroke="${se.color || '#1b1915'}" stroke-width="${se.w || 1.6}"${se.dash ? ' stroke-dasharray="3 3"' : ''} stroke-linejoin="round"/>`;
  }
  return s + '</svg>';
}
function legend(items){ return `<div class="legend">${items.map(([t, c]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join('')}</div>`; }
/* 가로 막대 비율 (유입 경로 등) */
function stackBar(parts){
  const tot = parts.reduce((a, p) => a + Math.max(0, p.v), 0) || 1;
  return `<div style="display:flex;height:14px;border:1px solid var(--ink)">${parts.filter(p => p.v > 0).map(p => `<span title="${esc(p.t)}" style="width:${(p.v / tot * 100).toFixed(2)}%;background:${p.c}"></span>`).join('')}</div>`;
}
