'use strict';
/* =====================================================================
   UI / SCENE — 신문 사진처럼 보이는 사무실 픽셀 그림
   256×160 캔버스를 키워 보여 줍니다. 차분한 색, 사람은 4×8 픽셀.
   ===================================================================== */
const Scene = (() => {
  let W = 256, H = 160, FLOOR = 58;
  const DIMS = [[144, 90], [176, 110], [224, 140], [256, 160], [256, 160]];
  let cv, g, company = null, people = [], desks = [], theme = 'garage', night = false, t = 0, last = 0, raf = 0, sig = '';
  const P = {
    wall:{garage:'#ead7b2', cowork:'#e4ecee', floor:'#f1e7d3', tower:'#dfe8ec', hq:'#efe5d3'},
    floor:{garage:'#b58b5b', cowork:'#c4a27a', floor:'#8f9db0', tower:'#71899a', hq:'#b8865a'},
    trim:'#5b4f40', desk:'#9b7448', deskTop:'#c99d63', deskDark:'#6a4d2e', mon:'#26272b', monLit:'#6cc4ea', monNight:'#b2e6fa',
    skin:['#f0c9a2', '#ddae86', '#c69068', '#f5d5b4'], hair:['#2a2420', '#3d2f25', '#5a4636', '#1d1b1a', '#7a5a3a'],
    plant:'#3c9a4c', pot:'#c45f38', glass:'#b9d8e2', sky:'#9fd2ee', skyN:'#26304c', city:'#7aa3bb', cityN:'#3c4a68', win:'#ffd56a',
  };
  const ROLE_C = {dev:'#2f6fc4', sales:'#e2892b', mkt:'#d4447c', cs:'#1fa06b', ops:'#8b62cc', design:'#e8683a', exec:'#2e2c28', talent:'#cf3420', founder:'#1f1d1a', cof:'#4a3d92'};
  const rnd = (a => () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; })(7);
  function rect(x, y, w, h, c){ g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); }

  function mount(canvas){
    cv = canvas; cv.width = W; cv.height = H; g = cv.getContext('2d'); sig = '';
    if (!raf) raf = requestAnimationFrame(loop);
  }
  /* 회사 상태가 바뀌면 자리 배치와 사람을 다시 맞춘다 */
  function update(c){
    company = c;
    const O = OFFICES[c.office];
    theme = O.theme; night = c.crunch === 2;
    const dm = DIMS[c.office];
    if (cv && (cv.width !== dm[0] || W !== dm[0])){ W = dm[0]; H = dm[1]; FLOOR = Math.round(H * 0.36); cv.width = W; cv.height = H; sig = ''; }
    const roster = [{k:'founder'}];
    if (c.cofActive) roster.push({k:'cof'});
    for (const k in c.execs) roster.push({k:'exec'});
    for (const tl of c.talents) roster.push({k:'talent', role:tl.role});
    for (const k of ROLE_KEYS) for (let i = 0; i < c.staff[k]; i++) roster.push({k});
    const s = c.office + '|' + roster.length + '|' + roster.map(r => r.k[0]).join('');
    if (s === sig) return; sig = s;
    layout(O, roster.length);
    const old = people; people = [];
    roster.forEach((r, i) => {
      const d = desks[i % desks.length], prev = old[i];
      people.push({k:r.k, c:ROLE_C[r.k] || ROLE_C.dev, skin:prev ? prev.skin : P.skin[(rnd() * 4) | 0], hair:prev ? prev.hair : P.hair[(rnd() * 5) | 0],
        desk:d, x:d.x + 9, y:d.y - 8, mode:'sit', tx:0, ty:0, wait:20 + rnd() * 200, ph:rnd() * 10, stand:i >= desks.length});
    });
  }
  function layout(O, n){
    desks = [];
    const caps = [[2, 2], [4, 2], [5, 3], [6, 4], [6, 4]][company.office];
    const cols = caps[0], rows = caps[1], total = cols * rows;
    const dw = 26, gapX = Math.min(14, (W - 24 - cols * dw) / Math.max(1, cols - 1));
    const x0 = (W - (cols * dw + (cols - 1) * gapX)) / 2;
    const rowH = (H - FLOOR - 16) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      desks.push({x:x0 + c * (dw + gapX), y:FLOOR + 18 + r * rowH, used:false});
    desks.sort((a, b) => a.y - b.y || Math.abs(a.x - W / 2) - Math.abs(b.x - W / 2));
    desks.length = Math.min(total, Math.max(n, Math.min(total, O.seats)));
  }

  /* ---------- 배경 ---------- */
  function drawRoom(){
    const wall = P.wall[theme], fl = P.floor[theme];
    rect(0, 0, W, FLOOR, wall);
    rect(0, FLOOR, W, H - FLOOR, fl);
    // 바닥 결
    g.fillStyle = 'rgba(0,0,0,.06)';
    if (theme === 'garage') for (let y = FLOOR + 6; y < H; y += 8) g.fillRect(0, y, W, 1);
    else for (let x = 0; x < W; x += 16) for (let y = FLOOR + ((x / 16) % 2) * 8; y < H; y += 16) g.fillRect(x, y, 8, 8);
    rect(0, FLOOR - 3, W, 3, P.trim);
    if (theme === 'garage'){
      window_(12, 6, 34, FLOOR - 16);
      const mx = W - 66; rect(mx, 8, 22, 16, '#ece4d2'); rect(mx + 2, 10, 18, 2, '#b8ab90'); rect(mx + 2, 14, 13, 2, '#b8ab90'); rect(mx + 2, 18, 16, 2, '#b8ab90'); // 붙여 둔 메모
      rect(W - 36, 6, 2, FLOOR - 12, '#8f7f66'); // 행거
      rect(W - 22, FLOOR - 20, 14, 20, '#5f93ad'); rect(W - 20, FLOOR - 18, 10, 6, '#86b6cc'); // 냉장고
      rect(W / 2 + 8, 0, 1, 8, '#555'); rect(W / 2 + 4, 8, 9, 3, night ? '#f1dc9a' : '#c9b98d'); // 전등
    } else if (theme === 'cowork'){
      for (let x = 10; x < W - 40; x += 58) window_(x, 8, 46, FLOOR - 18);
      plant(4, FLOOR - 14); plant(W - 14, FLOOR - 14);
      rect(100, 44, 56, 2, '#a49e90');
    } else if (theme === 'floor'){
      for (let x = 8; x < W - 110; x += 46) window_(x, 8, 38, FLOOR - 22);
      const bx = W - 82; rect(bx, 10, 66, FLOOR - 24, '#f4f2ec');
      g.strokeStyle = '#7e786c'; g.strokeRect(bx + .5, 10.5, 66, FLOOR - 24);
      for (let i = 0; i < 5; i++){ g.fillStyle = ['#2f6fc4', '#1fa06b', '#e2892b', '#d4447c', '#cf3420'][i]; g.fillRect(bx + 6 + i * 11, FLOOR - 18 - i * 4, 7, 4 + i * 4); } // 보드 위 막대그래프
      plant(W - 12, FLOOR - 14);
    } else {
      // 전면 유리창 + 도시
      rect(0, 4, W, FLOOR - 10, night ? P.skyN : P.sky);
      for (let i = 0, x = 0; x < W; i++){ const bw = 10 + ((i * 37) % 17), bh = 12 + ((i * 53) % 30); rect(x, FLOOR - 6 - bh, bw, bh, night ? P.cityN : P.city);
        if (night) for (let wy = FLOOR - 4 - bh; wy < FLOOR - 9; wy += 4) for (let wx = x + 2; wx < x + bw - 2; wx += 4) if (((wx * 7 + wy * 3 + i) % 5) === 0) rect(wx, wy, 1, 1, P.win);
        x += bw + 2; }
      g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < W; x += 32) g.fillRect(x, 4, 1, FLOOR - 10);
      rect(0, 2, W, 2, P.trim);
      if (theme === 'hq'){ rect(W / 2 - 30, 10, 60, 10, '#e9e4d6'); g.fillStyle = '#3b3833'; g.font = '7px monospace'; g.textAlign = 'center'; g.fillText((company && company.name || '').slice(0, 10), W / 2, 18); plant(4, FLOOR - 14); plant(W - 14, FLOOR - 14); }
    }
    // 커피 머신 (걷는 목적지)
    if (theme !== 'garage'){ rect(W - 30, FLOOR - 16, 12, 16, '#c0392b'); rect(W - 28, FLOOR - 14, 8, 4, '#e8e2d6'); }
  }
  function window_(x, y, w, h){
    rect(x - 1, y - 1, w + 2, h + 2, P.trim);
    rect(x, y, w, h, night ? P.skyN : P.sky);
    if (!night){ rect(x, y + h - 9, w, 9, P.city); rect(x + 4, y + h - 15, 7, 6, P.city); rect(x + w - 14, y + h - 13, 9, 4, P.city); }
    else { rect(x + 6, y + 5, 2, 2, '#d9d3b8'); }
    rect(x + w / 2, y, 1, h, P.trim);
  }
  function plant(x, y){ rect(x + 2, y + 8, 8, 6, P.pot); rect(x + 1, y, 10, 8, P.plant); rect(x + 4, y - 3, 4, 3, P.plant); }

  /* ---------- 사람 · 책상 ---------- */
  function drawDesk(d){
    rect(d.x, d.y, 26, 3, P.deskTop); rect(d.x, d.y + 3, 26, 6, P.desk); rect(d.x + 1, d.y + 9, 2, 3, P.deskDark); rect(d.x + 23, d.y + 9, 2, 3, P.deskDark);
  }
  function drawMonitor(d, on){ rect(d.x + 15, d.y - 7, 9, 6, P.mon); rect(d.x + 16, d.y - 6, 7, 4, on ? (night ? P.monNight : P.monLit) : '#4a4a47'); rect(d.x + 18, d.y - 1, 3, 1, P.mon); }
  function drawPerson(p, sitting){
    const bob = sitting && ((t / 6 + p.ph) | 0) % 9 === 0 ? 1 : 0;
    const x = Math.round(p.x), y = Math.round(p.y) + bob;
    rect(x, y, 4, 3, p.skin); rect(x, y - 1, 4, 1, p.hair); rect(x - (p.k === 'founder' ? 0 : 0), y, 1, 1, p.hair);
    rect(x - 1, y + 3, 6, 4, p.c);
    if (p.k === 'talent'){ rect(x + 4, y + 3, 1, 1, '#d8c98a'); }
    if (p.k === 'founder'){ rect(x + 1, y + 3, 2, 1, '#e7e2d5'); }
    if (!sitting){ const step = ((t / 4) | 0) % 2; rect(x, y + 7, 1, 2 + step, '#3c3a36'); rect(x + 3, y + 7, 1, 3 - step, '#3c3a36'); }
  }
  function step(p){
    if (p.mode === 'sit'){
      if (--p.wait <= 0 && !p.stand){ p.mode = 'go'; p.tx = theme === 'garage' ? 230 : W - 26 + rnd() * 6; p.ty = FLOOR + 2 + rnd() * 6; }
      return;
    }
    const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy);
    if (dist < 1){
      if (p.mode === 'go'){ p.mode = 'stay'; p.wait = 40 + rnd() * 60; }
      else if (p.mode === 'stay'){ if (--p.wait <= 0){ p.mode = 'back'; p.tx = p.desk.x + 9; p.ty = p.desk.y - 8; } }
      else { p.mode = 'sit'; p.wait = 300 + rnd() * 900; p.x = p.tx; p.y = p.ty; }
      return;
    }
    const sp = 0.55; p.x += dx / dist * sp; p.y += dy / dist * sp;
  }
  function draw(){
    drawRoom();
    if (!company) return;
    const seated = new Set();
    for (const p of people) if (p.mode === 'sit' && !p.stand) seated.add(p.desk);
    const ds = desks.slice().sort((a, b) => a.y - b.y);
    for (const d of ds){
      for (const p of people) if (p.desk === d && p.mode === 'sit' && !p.stand) drawPerson(p, true);
      drawDesk(d); drawMonitor(d, seated.has(d));
    }
    const walkers = people.filter(p => p.mode !== 'sit' || p.stand).sort((a, b) => a.y - b.y);
    for (const p of walkers){ if (p.stand && p.mode === 'sit'){ p.x = p.desk.x + 30 > W - 8 ? p.desk.x - 6 : p.desk.x + 28; p.y = p.desk.y - 6; } drawPerson(p, false); }
    if (night){ g.fillStyle = 'rgba(20,24,40,.28)'; g.fillRect(0, 0, W, H); for (const d of ds) if (seated.has(d)){ g.fillStyle = 'rgba(240,220,150,.10)'; g.fillRect(d.x - 4, d.y - 12, 34, 22); } }
  }
  function loop(ts){
    raf = requestAnimationFrame(loop);
    if (ts - last < 80 || document.hidden || !cv || !cv.isConnected) return;
    last = ts; t++;
    for (const p of people) step(p);
    draw();
  }
  /* 사진 설명 — 지금의 사무실을 한 문장으로 */
  function caption(c){
    const O = OFFICES[c.office], hc = c.headcount;
    const mood = c.crunch === 2 ? '자정이 넘었지만 불이 꺼지지 않았다' : c.morale > 75 ? '사무실 분위기가 밝다' : c.morale < 40 ? '말수가 눈에 띄게 줄었다' : c.headcount > c.seats ? '자리가 모자라 회의실까지 책상이 들어찼다' : '모니터 불빛 아래 각자의 일에 몰두해 있다';
    return `<b>${esc(ym(c.month))}</b>, ${esc(O.name)}. ${esc(c.name)} 구성원 ${hc}명. ${mood}.`;
  }
  /* 엔딩 카드용: 지금 사무실을 별도 캔버스에 한 장 찍는다 */
  function snapshot(c){
    const keep = [cv, g, sig, people, desks, company, W, H, FLOOR, theme, night];
    const tmp = document.createElement('canvas'); cv = tmp; g = tmp.getContext('2d'); sig = ''; W = 0;
    try { update(c); for (const p of people){ p.mode = 'sit'; p.x = p.desk.x + 9; p.y = p.desk.y - 8; } draw(); }
    finally { [cv, g, sig, people, desks, company, W, H, FLOOR, theme, night] = keep; }
    return tmp;
  }
  return {mount, update, caption, snapshot};
})();
