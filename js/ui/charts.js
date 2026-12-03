'use strict';
/* =====================================================================
   UI / CHARTS — 지면용 그래프 (SVG 문자열). 선 + 옅은 면, 막대, 작은 추세선
   ===================================================================== */
function niceAxis(vals, zero){
  let lo = zero ? 0 : Infinity, hi = -Infinity;
  for (const v of vals){ if (v == null || !isFinite(v)) continue; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (!isFinite(lo)) lo = 0; if (!isFinite(hi)) hi = 1;
  if (zero){ lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  if (hi === lo) hi = lo + 1;
  const step = niceStep((hi - lo) / 4) || 1;
  return {lo:Math.floor(lo / step) * step, hi:Math.ceil(hi / step) * step, step};
}
function axisSvg(o, ax, X, Y, n){
  let s = '';
  for (let v = ax.lo; v <= ax.hi + ax.step / 2; v += ax.step){
    const y = Y(v).toFixed(1), z = Math.abs(v) < ax.step / 2;
    s += `<line x1="${o.pad[3]}" x2="${o.w - o.pad[1]}" y1="${y}" y2="${y}" stroke="${z ? '#1a1814' : '#ddd3bd'}" stroke-width="${z ? 1 : .7}"${z ? '' : ' stroke-dasharray="2 3"'}/>`;
    s += `<text x="${o.pad[3] - 6}" y="${(+y + 3).toFixed(1)}" text-anchor="end">${esc(o.fmt(v))}</text>`;
  }
  if (o.months){
    const every = Math.max(1, Math.ceil(n / 6));
    for (let i = 0; i < n; i += every) s += `<text x="${X(i).toFixed(1)}" y="${o.h - 5}" text-anchor="middle">${ymS(o.months[i])}</text>`;
  }
  return s;
}
function lineChart(series, o){
  o = Object.assign({w:640, h:180, fmt:won, pad:[12, 10, 20, 52], zero:true, months:null}, o || {});
  const [pt, pr, pb, pl] = o.pad, iw = o.w - pl - pr, ih = o.h - pt - pb;
  const n = Math.max(...series.map(s => s.v.length));
  if (n < 2) return `<svg class="chart" viewBox="0 0 ${o.w} ${o.h}"><text x="${o.w / 2}" y="${o.h / 2}" text-anchor="middle">한 달이 지나면 그래프가 그려집니다</text></svg>`;
  const ax = niceAxis(series.flatMap(s => s.v), o.zero);
  const X = i => pl + i / (n - 1) * iw, Y = v => pt + (1 - (v - ax.lo) / (ax.hi - ax.lo)) * ih;
  let s = `<svg class="chart" viewBox="0 0 ${o.w} ${o.h}">` + axisSvg(o, ax, X, Y, n);
  const base = Y(clamp(0, ax.lo, ax.hi)).toFixed(1);
  for (const se of series){
    let d = '', first = -1, lastI = -1;
    se.v.forEach((v, i) => { if (v == null || !isFinite(v)) return; if (first < 0) first = i; lastI = i; d += (d ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); });
    if (!d) continue;
    const col = se.color || '#1a1814';
    if (se.fill) s += `<path d="${d}L${X(lastI).toFixed(1)} ${base}L${X(first).toFixed(1)} ${base}Z" fill="${col}" fill-opacity="${se.fill === true ? .14 : se.fill}"/>`;
    s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${se.w || 1.8}"${se.dash ? ' stroke-dasharray="4 3"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
    if (se.dot !== false && lastI >= 0) s += `<circle cx="${X(lastI).toFixed(1)}" cy="${Y(se.v[lastI]).toFixed(1)}" r="${(se.w || 1.8) + 1.6}" fill="${col}" stroke="#fffcf4" stroke-width="1.5"/>`;
  }
  return s + '</svg>';
}
/* 막대: 양수는 pos 색, 음수는 neg 색 */
function barChart(vals, o){
  o = Object.assign({w:640, h:170, fmt:won, pad:[12, 10, 20, 52], months:null, pos:'#13805a', neg:'#cf3420'}, o || {});
  const [pt, pr, pb, pl] = o.pad, iw = o.w - pl - pr, ih = o.h - pt - pb, n = vals.length;
  if (n < 2) return lineChart([{v:vals}], o);
  const ax = niceAxis(vals, true);
  const bw = iw / n, X = i => pl + (i + .5) * bw, Y = v => pt + (1 - (v - ax.lo) / (ax.hi - ax.lo)) * ih;
  let s = `<svg class="chart" viewBox="0 0 ${o.w} ${o.h}">` + axisSvg(o, ax, X, Y, n);
  const y0 = Y(clamp(0, ax.lo, ax.hi)), w = Math.max(1, bw * .72);
  vals.forEach((v, i) => { if (!isFinite(v) || !v) return; const y = Y(v); s += `<rect x="${(X(i) - w / 2).toFixed(1)}" y="${Math.min(y, y0).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(.8, Math.abs(y - y0)).toFixed(1)}" fill="${v >= 0 ? o.pos : o.neg}"/>`; });
  return s + '</svg>';
}
/* 시세표용 작은 추세선 */
function sparkline(vals, col){
  const v = vals.filter(x => x != null && isFinite(x)); if (v.length < 2) return '';
  let lo = Math.min(...v), hi = Math.max(...v); if (hi === lo){ hi += 1; lo -= 1; }
  const W = 100, H = 18, X = i => i / (v.length - 1) * W, Y = x => 2 + (1 - (x - lo) / (hi - lo)) * (H - 4);
  const d = v.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1)).join('');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}L${W} ${H}L0 ${H}Z" fill="${col}" fill-opacity=".14"/><path d="${d}" fill="none" stroke="${col}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}
function legend(items){ return `<div class="legend">${items.map(([t, c]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join('')}</div>`; }
/* 가로 막대 비율 (유입 경로 등) */
function stackBar(parts){
  const tot = parts.reduce((a, p) => a + Math.max(0, p.v), 0) || 1;
  return `<div class="stackbar">${parts.filter(p => p.v > 0).map(p => `<span title="${esc(p.t)}" style="width:${(p.v / tot * 100).toFixed(2)}%;background:${p.c}"></span>`).join('')}</div>`;
}
