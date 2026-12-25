'use strict';
/* =====================================================================
   UI / CINE — 짧은 픽셀 컷신 엔진 (이미지 파일 없이 코드로 그린다)
   240×135 캔버스를 키워 보여 주고, 대사 · 자막 · 도장은 HTML로 얹는다.
   대본 = 단계 배열. 단계마다 기다렸다가 다음으로 (탭하면 빨리, 건너뛰기로 끝까지).
   연출 설정: all(전부) · key(중요한 것만) · off(끄기) — localStorage founder.cine
   ===================================================================== */
const Cine = (() => {
  const W = 240, H = 135, GROUND = 118;
  let mode = localStorage.getItem('founder.cine') || 'all';
  let el = null, cv = null, g = null, raf = 0, t0 = 0, now = 0, last = 0;
  let S = null;              // 지금 장면: {bg, actors, parts, dark, zoom, shake, flash}
  let waiters = [], skipping = false, typing = null, speed = 1, playId = 0;   // playId: 새 컷신이 열리면 앞의 것은 멈춘다
  const hooks = {open:null, close:null};
  const seen = new Set(JSON.parse(localStorage.getItem('founder.cineSeen') || '[]'));

  /* ---------- 생김새 ---------- */
  const SKIN = ['#f0c9a2', '#e2b48c', '#c99470', '#f5d6b6'], HAIRC = ['#2a2420', '#3d2f25', '#5a4636', '#1d1b1a', '#7a4a2a', '#8a8f96'];
  const hash = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
  function lookFrom(name, base){
    const h = hash(name);
    return Object.assign({skin:SKIN[h % 4], hair:['short', 'long', 'bun', 'spiky', 'bowl', 'short'][(h >> 3) % 6], hairC:HAIRC[(h >> 6) % 5],
      suit:['#2f6fc4', '#3b3833', '#cf3420', '#13805a', '#7c3f9c', '#e2682b'][(h >> 9) % 6], tie:'', shirt:'#f4efe4', acc:(h >>> 21) % 10 < 2 ? 'glasses' : '', pants:'#2e2c28'}, base || {});
  }
  const LOOKS = {
    growth:{skin:SKIN[0], hair:'slick', hairC:'#1d1b1a', suit:'#1f2a44', tie:'#cf3420', acc:'shades'},
    profit:{skin:SKIN[1], hair:'short', hairC:'#9aa0a6', suit:'#5c6470', tie:'#1f5fae', acc:'glasses', mus:1},
    friendly:{skin:SKIN[3], hair:'bald', hairC:'#8a8f96', suit:'#8a5a2b', tie:'', shirt:'#efe3c8', def:'h'},
    outside:{skin:SKIN[0], hair:'short', hairC:'#e8e4da', suit:'#6b5b4a', tie:'#13805a', acc:'glasses', def:'z'},
    raider:{skin:SKIN[1], hair:'slick', hairC:'#151515', suit:'#151515', tie:'#cf3420', def:'m'},
    retail:{skin:SKIN[3], hair:'perm', hairC:'#5a3d2e', suit:'#c63d6c', tie:'', shirt:'#fbe3ec'},
    pension:{skin:SKIN[2], hair:'bowl', hairC:'#2a2420', suit:'#b8a988', tie:'#4c5c6e', acc:'glasses'},
    guard:{skin:SKIN[2], hair:'short', hairC:'#151515', suit:'#151515', tie:'#151515', acc:'shades'},
    reporter:{skin:SKIN[0], hair:'bun', hairC:'#3d2f25', suit:'#b0782a', tie:'', shirt:'#e4ecee'},
    mentor:{skin:SKIN[2], hair:'beret', hairC:'#8f8b84', hatC:'#4c5c6e', suit:'#b39b6e', tie:'#7a2f24', shirt:'#f4efe4', acc:'glasses', mus:1},   // 길잡이 — 산업부 배 기자
    rider:{skin:SKIN[1], hair:'helmet', hairC:'#cf3420', suit:'#e2682b', tie:'', shirt:'#e2682b'},
    staff:{skin:SKIN[2], hair:'short', hairC:'#3d2f25', suit:'#1fa06b', tie:''},
    // 숙적 — 허세왕 · 갓생러 · 감성 시인 · 전 직장 부장님
    nem_flex:{skin:SKIN[0], hair:'slick', hairC:'#1d1b1a', suit:'#c4870a', tie:'', shirt:'#1a1814', acc:'shades', chain:1, def:'m'},
    nem_grind:{skin:SKIN[2], hair:'band', hairC:'#1d1b1a', band:'#cf3420', suit:'#13805a', tie:'', shirt:'#13805a', stripe:1, pants:'#13805a', def:'h'},
    nem_poet:{skin:SKIN[3], hair:'beret', hairC:'#3d2f25', hatC:'#7c3f9c', suit:'#1a1814', tie:'', shirt:'#1a1814', scarf:'#c63d6c', def:'d'},
    nem_boss:{skin:SKIN[1], hair:'combover', hairC:'#3b3833', suit:'#6b5b4a', tie:'#7c3f9c', acc:'glasses', mus:1, belly:1, def:'m'},
  };
  function look(who, name){
    if (who === 'founder') return lookFrom(name || 'founder');
    if (who === 'cof') return lookFrom((name || 'cof') + '#', {suit:'#4a3d92'});
    if (who && who.startsWith('emp')) return lookFrom(who + (name || ''), {suit:['#2f6fc4', '#e2892b', '#d4447c', '#1fa06b', '#8b62cc', '#e8683a'][hash(who) % 6]});
    return Object.assign({shirt:'#f4efe4', pants:'#2e2c28'}, LOOKS[who] || LOOKS.staff);
  }

  /* ---------- 그리기 도구 ---------- */
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const frame = (x, y, w, h, c) => { R(x, y, w, 1, c); R(x, y + h - 1, w, 1, c); R(x, y, 1, h, c); R(x + w - 1, y, 1, h, c); };
  const INK = '#1a1814', MOUTH = '#8a3b2a', TEAR = '#7cc4f0';

  function drawActor(a){
    if (a.hide) return;
    const L = a.look, p = a.anim ? clamp01((now - a.anim.t0) / a.anim.dur) : 1, an = a.anim && p < 1 ? a.anim.a : a.pose || '';
    let x = a.x, y = a.y, rot = 0;
    if (a.walk){ const q = clamp01((now - a.walk.t0) / a.walk.dur); x = a.walk.x0 + (a.walk.x1 - a.walk.x0) * q; if (q >= 1){ a.x = a.walk.x1; a.walk = null; } }
    const walking = !!a.walk;
    if (an === 'jump') y -= Math.sin(Math.PI * p) * 10;
    if (an === 'shake') x += ((now / 40) | 0) % 2 ? 1 : -1;
    if (an === 'fall') rot = Math.min(1, p * 1.6) * Math.PI / 2 * (a.dir > 0 ? -1 : 1);
    if (an === 'cheer' || an === 'nod') y -= ((now / 120) | 0) % 2;
    if (an === 'dance') x += ((now / 130) | 0) % 2 ? 2 : -2;
    if (an === 'pump') y -= ((now / 90) | 0) % 2 ? 3 : 0;
    if (!an && !walking) y -= ((now / 600 + a.ph) | 0) % 2 ? 0 : 0;
    if (a.sit) y += 0;
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (rot) g.rotate(rot);
    if (a.scale) g.scale(a.scale, a.scale);
    if (an === 'spin'){ const k = Math.cos(p * Math.PI * 6); g.scale(Math.abs(k) < 0.15 ? 0.15 * (k < 0 ? -1 : 1) : k, 1); }
    const face = a.face || L.def || 'n';
    // 다리 · 몸
    const step = walking ? (((now / 110) | 0) % 2) : 0;
    if (!a.sit){ R(-5, -6, 4, 6 - step, L.pants); R(1, -6, 4, 5 + step, L.pants); R(-6, -1 - step, 5, 1, '#151515'); R(1, -1, 5, 1, '#151515'); }
    R(-7, -17, 14, 11, L.suit);
    if (L.belly){ R(-8, -13, 16, 6, L.suit); R(0, -11, 1, 1, '#1a1814'); R(0, -8, 1, 1, '#1a1814'); }
    R(-2, -17, 4, 4, L.shirt);
    if (L.tie) R(-1, -16, 2, 7, L.tie);
    if (L.stripe){ R(-7, -17, 1, 11, '#f4efe4'); R(6, -17, 1, 11, '#f4efe4'); if (!a.sit){ R(-5, -6, 1, 5, '#f4efe4'); R(4, -6, 1, 5, '#f4efe4'); } }
    if (L.chain){ R(-4, -17, 1, 2, '#e8b923'); R(3, -17, 1, 2, '#e8b923'); R(-3, -15, 2, 1, '#e8b923'); R(1, -15, 2, 1, '#e8b923'); R(-1, -14, 2, 2, '#ffd56a'); }
    if (L.scarf){ R(-6, -18, 12, 3, L.scarf); R(2, -16, 3, 7, L.scarf); R(2, -10, 1, 1, L.scarf); R(4, -10, 1, 1, L.scarf); }
    // 팔
    const arm = (side, kind) => {
      const ax = side < 0 ? -10 : 7;
      if (kind === 'up'){ R(ax, -27, 3, 11, L.suit); R(ax, -29, 3, 2, L.skin); }
      else if (kind === 'out'){ const ox = side < 0 ? -18 : 7; R(ox, -15, 11, 3, L.suit); R(side < 0 ? ox - 2 : ox + 11, -15, 2, 3, L.skin); }
      else { R(ax, -16, 3, 9, L.suit); R(ax, -7, 3, 2, L.skin); }
    };
    const dir = a.dir || 1;
    let la = '', ra = '';
    if (an === 'slam') ra = p < 0.45 ? 'up' : '';
    if (an === 'point' || a.pose === 'point') (dir > 0 ? (ra = 'out') : (la = 'out'));
    if (an === 'dance'){ const u = ((now / 130) | 0) % 2; la = u ? 'up' : 'out'; ra = u ? 'out' : 'up'; }
    if (an === 'cheer' || a.pose === 'cheer'){ const u = ((now / 160) | 0) % 2; la = u ? 'up' : ''; ra = u ? '' : 'up'; }
    if (a.pose === 'up') la = ra = 'up';
    arm(-1, la); arm(1, ra);
    // 머리
    const hy = -29 + (an === 'bow' ? 3 : 0) + (an === 'nod' && ((now / 120) | 0) % 2 ? 1 : 0), hx = -6;
    R(hx, hy, 12, 12, L.skin); R(hx - 1, hy + 5, 1, 3, L.skin); R(hx + 12, hy + 5, 1, 3, L.skin);
    hair(L, hx, hy);
    const ex = hx + 2 + (dir > 0 ? 1 : 0), ey = hy + 6;
    if (L.acc !== 'glasses') eyes(face, ex, ey, hx, hy);
    if (L.acc === 'glasses'){ R(ex - 1, ey - 1, 4, 4, '#dcecf2'); R(ex + 4, ey - 1, 4, 4, '#dcecf2'); frame(ex - 1, ey - 1, 4, 4, '#6b7280'); frame(ex + 4, ey - 1, 4, 4, '#6b7280'); R(ex + 3, ey, 1, 1, '#6b7280'); eyes(face, ex, ey, hx, hy); }
    if (L.acc === 'shades'){ R(ex - 1, ey - 1, 10, 3, '#151515'); R(ex, ey - 1, 2, 1, '#555'); }
    if (L.mus) R(hx + 3, hy + 9, 6, 1, L.hairC);
    mouth(face, hx, hy, a.talk && ((now / 140) | 0) % 2);
    g.restore();
    // 머리 위 표시
    const top = y - 34;
    if (face === 'w') R(x + 7, top + 8 + ((now / 200) | 0) % 3, 2, 3, TEAR);
    if (a.sweat) R(x - 9, top + 10 + ((now / 150) | 0) % 4, 2, 3, TEAR);
    if (face === 'a'){ R(x + 6, top + 2, 3, 1, '#cf3420'); R(x + 7, top + 1, 1, 3, '#cf3420'); }
    if (face === 'z'){ g.fillStyle = '#4c5c6e'; g.font = '7px monospace'; g.fillText('z', x + 7, top + 6 - ((now / 300) | 0) % 4); }
    if (a.mark === '!'){ R(x - 1, top - 6, 2, 5, '#cf3420'); R(x - 1, top, 2, 1, '#cf3420'); }
    if (a.mark === '?'){ g.fillStyle = '#1f5fae'; g.font = 'bold 9px monospace'; g.fillText('?', x - 2, top); }
    if (a.mark === '♥'){ R(x - 3, top - 3, 2, 2, '#c63d6c'); R(x + 1, top - 3, 2, 2, '#c63d6c'); R(x - 3, top - 1, 6, 2, '#c63d6c'); R(x - 1, top + 1, 2, 1, '#c63d6c'); }
  }
  function hair(L, hx, hy){
    const c = L.hairC;
    switch (L.hair){
      case 'slick': R(hx - 1, hy - 1, 14, 4, c); R(hx + 2, hy, 3, 1, 'rgba(255,255,255,.35)'); break;
      case 'long': R(hx - 1, hy - 1, 14, 4, c); R(hx - 2, hy + 2, 2, 11, c); R(hx + 12, hy + 2, 2, 11, c); break;
      case 'bun': R(hx - 1, hy - 1, 14, 4, c); R(hx + 4, hy - 4, 5, 4, c); break;
      case 'spiky': R(hx, hy - 1, 12, 4, c); R(hx + 1, hy - 3, 2, 2, c); R(hx + 5, hy - 4, 2, 3, c); R(hx + 9, hy - 3, 2, 2, c); break;
      case 'bowl': R(hx - 1, hy - 1, 14, 5, c); break;
      case 'perm': R(hx - 2, hy - 2, 16, 5, c); R(hx - 3, hy + 2, 3, 5, c); R(hx + 12, hy + 2, 3, 5, c); for (let i = 0; i < 5; i++) R(hx - 1 + i * 3, hy - 2, 1, 1, 'rgba(0,0,0,.25)'); break;
      case 'bald': R(hx - 1, hy + 4, 1, 3, c); R(hx + 12, hy + 4, 1, 3, c); R(hx + 3, hy + 1, 3, 1, 'rgba(255,255,255,.45)'); break;
      case 'band': R(hx, hy - 1, 12, 4, c); R(hx - 1, hy, 1, 5, c); R(hx + 12, hy, 1, 5, c); R(hx - 1, hy + 2, 14, 2, L.band || '#cf3420'); R(hx + 13, hy + 3, 2, 1, L.band || '#cf3420'); R(hx + 14, hy + 4, 1, 2, L.band || '#cf3420'); break;
      case 'beret': R(hx - 1, hy + 1, 1, 5, c); R(hx + 12, hy + 1, 1, 5, c); R(hx - 3, hy - 2, 16, 4, L.hatC || '#1a1814'); R(hx - 1, hy - 3, 11, 1, L.hatC || '#1a1814'); R(hx + 4, hy - 5, 2, 2, L.hatC || '#1a1814'); break;
      case 'combover': R(hx - 1, hy + 3, 1, 5, c); R(hx + 12, hy + 3, 1, 5, c); R(hx + 3, hy + 1, 4, 1, 'rgba(255,255,255,.45)'); R(hx - 1, hy - 1, 13, 1, c); R(hx + 1, hy, 2, 1, c); R(hx + 5, hy, 2, 1, c); R(hx + 9, hy, 2, 1, c); break;
      case 'helmet': R(hx - 2, hy - 3, 16, 7, c); R(hx - 2, hy + 3, 16, 1, '#333'); R(hx + 2, hy - 2, 4, 1, 'rgba(255,255,255,.4)'); break;
      default: R(hx, hy - 1, 12, 4, c); R(hx - 1, hy, 1, 5, c); R(hx + 12, hy, 1, 5, c);
    }
  }
  function eyes(f, ex, ey, hx, hy){
    const e = (x) => {
      if (f === 'h'){ R(x, ey, 2, 1, INK); R(x - 1, ey + 1, 1, 1, INK); R(x + 2, ey + 1, 1, 1, INK); }
      else if (f === 'z' || f === 'c'){ R(x, ey + 1, 2, 1, INK); }
      else if (f === 'd'){ R(x - 1, ey + 1, 1, 1, INK); R(x, ey + 2, 2, 1, INK); R(x + 2, ey + 1, 1, 1, INK); }
      else if (f === 'm'){ R(x, ey + 1, 2, 1, INK); R(x - 1, ey, 4, 1, INK); }
      else if (f === 's'){ R(x - 1, ey - 1, 4, 4, '#fff'); R(x, ey, 2, 2, INK); }
      else R(x, ey, 2, 2, INK);
    };
    e(ex); e(ex + 5);
    if (f === 'a'){ R(ex - 1, ey - 2, 2, 1, INK); R(ex + 1, ey - 1, 2, 1, INK); R(ex + 4, ey - 1, 2, 1, INK); R(ex + 6, ey - 2, 2, 1, INK); }
    if (f === 'c'){ const k = ((now / 120) | 0) % 3; R(ex, ey + 2, 1, 3 + k, TEAR); R(ex + 5, ey + 2, 1, 3 + ((k + 1) % 3), TEAR); }
  }
  function mouth(f, hx, hy, open){
    const mx = hx + 4, my = hy + 9;
    if (open && f !== 'z'){ R(mx + 1, my, 3, 2, MOUTH); return; }
    if (f === 'h'){ R(mx, my, 5, 2, MOUTH); R(mx + 1, my, 3, 1, '#fff'); }
    else if (f === 'a'){ R(mx, my + 1, 5, 1, MOUTH); R(mx, my + 2, 1, 1, MOUTH); R(mx + 4, my + 2, 1, 1, MOUTH); }
    else if (f === 's'){ R(mx + 1, my, 3, 3, MOUTH); }
    else if (f === 'c'){ R(mx, my + 1, 2, 1, MOUTH); R(mx + 2, my, 1, 1, MOUTH); R(mx + 3, my + 1, 2, 1, MOUTH); }
    else if (f === 'm'){ R(mx + 2, my + 1, 3, 1, MOUTH); R(mx + 4, my, 1, 1, MOUTH); }
    else if (f === 'w'){ R(mx + 1, my + 1, 3, 1, MOUTH); }
    else if (f === 'd'){ R(mx + 1, my + 1, 1, 1, MOUTH); R(mx + 2, my + 2, 2, 1, MOUTH); R(mx + 4, my + 1, 1, 1, MOUTH); }
    else R(mx + 1, my + 1, 3, 1, MOUTH);
  }
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

  /* ---------- 소품 ---------- */
  function drawProp(a){
    if (a.hide) return;
    let px = a.x;
    if (a.walk){ const q = clamp01((now - a.walk.t0) / a.walk.dur); px = a.walk.x0 + (a.walk.x1 - a.walk.x0) * q; if (q >= 1){ a.x = a.walk.x1; a.walk = null; } }
    const x = Math.round(px), y = Math.round(a.y);
    switch (a.prop){
      case 'laptop': R(x - 8, y - 7, 16, 7, '#3b3833'); R(x - 7, y - 6, 14, 5, '#6cc4ea'); R(x - 10, y, 20, 2, '#8a8f96'); break;
      case 'box': R(x - 9, y - 10, 18, 10, '#c99d63'); R(x - 9, y - 10, 18, 2, '#9b7448'); R(x - 2, y - 8, 4, 3, '#e8e2d6'); break;
      case 'bell': R(x - 1, y - 30, 2, 8, '#5b4f40'); R(x - 6, y - 22, 12, 9, '#c4870a'); R(x - 8, y - 14, 16, 2, '#c4870a'); R(x - 1, y - 12, 2, 2, '#5b4f40'); R(x - 10, y - 10, 20, 10, '#4c5c6e'); break;
      case 'chicken': R(x - 7, y - 5, 14, 5, '#e8e2d6'); R(x - 6, y - 9, 12, 4, '#c4701a'); R(x - 3, y - 11, 4, 3, '#9b4a14'); R(x + 2, y - 10, 3, 2, '#c4701a'); break;
      case 'papers': for (let i = 0; i < 6; i++) R(x - 8 + (i % 3), y - 2 - i * 2, 14, 2, i % 2 ? '#f4f2ec' : '#e4dac3'); break;
      case 'check': R(x - 10, y - 6, 20, 8, '#f4efe4'); frame(x - 10, y - 6, 20, 8, '#13805a'); R(x - 7, y - 3, 8, 1, '#13805a'); R(x + 3, y - 3, 4, 2, '#cf3420'); break;
      case 'phone': R(x - 2, y - 6, 5, 8, '#1a1814'); R(x - 1, y - 5, 3, 5, '#6cc4ea'); break;
      case 'flag': R(x, y - 30, 1, 30, '#5b4f40'); R(x + 1, y - 30, 14, 9, a.c || '#cf3420'); break;
      case 'car': R(x - 20, y - 9, 40, 7, a.c || '#cf3420'); R(x - 12, y - 14, 20, 6, a.c || '#cf3420'); R(x - 10, y - 13, 7, 4, '#9fd2ee'); R(x - 1, y - 13, 7, 4, '#9fd2ee'); R(x - 15, y - 3, 6, 4, '#151515'); R(x + 9, y - 3, 6, 4, '#151515'); break;
      case 'bag': R(x - 6, y - 10, 12, 10, '#2f6fc4'); R(x - 3, y - 12, 6, 2, '#1a1814'); R(x - 6, y - 5, 12, 1, '#1a1814'); break;
      case 'mic': R(x - 1, y - 18, 2, 18, '#3b3833'); R(x - 2, y - 21, 4, 4, '#151515'); break;
      case 'board': R(x - 22, y - 30, 44, 26, '#f4f2ec'); frame(x - 22, y - 30, 44, 26, '#7e786c'); R(x - 2, y - 4, 4, 4, '#7e786c'); break;
      case 'tv': R(x - 30, y - 40, 60, 36, '#1a1814'); R(x - 27, y - 37, 54, 30, '#24324c'); R(x - 27, y - 15, 54, 8, '#cf3420'); break;
      case 'screen': R(x - 34, y - 40, 68, 34, '#1a1814'); R(x - 32, y - 38, 64, 30, a.c || '#2f6fc4'); break;
      case 'shaker': R(x - 3, y - 12, 6, 12, '#f4efe4'); R(x - 3, y - 14, 6, 2, '#13805a'); R(x - 1, y - 16, 2, 2, '#13805a'); R(x - 2, y - 8, 4, 4, '#8a5a2b'); break;
      case 'ramen': R(x - 7, y - 5, 14, 5, '#cf3420'); R(x - 6, y - 7, 12, 2, '#f1dc9a'); R(x - 2, y - 6, 4, 1, '#f4efe4'); R(x + 2, y - 14, 1, 8, '#9b7448'); R(x + 4, y - 14, 1, 8, '#9b7448'); break;
      case 'book': R(x - 6, y - 8, 12, 8, a.c || '#7c3f9c'); R(x - 1, y - 8, 2, 8, '#e4dac3'); R(x - 5, y - 6, 3, 1, '#ffd56a'); break;
      case 'folder': R(x - 7, y - 10, 14, 10, '#4c5c6e'); R(x - 5, y - 8, 10, 6, '#f4f2ec'); R(x - 4, y - 7, 6, 1, '#7e786c'); R(x - 4, y - 5, 8, 1, '#7e786c'); R(x - 2, y - 11, 4, 2, '#8a8f96'); break;
      case 'dumbbell': R(x - 9, y - 7, 3, 7, '#26272b'); R(x + 6, y - 7, 3, 7, '#26272b'); R(x - 6, y - 5, 12, 2, '#8a8f96'); break;
      case 'flower': R(x, y - 10, 1, 10, '#13805a'); R(x + 1, y - 6, 2, 1, '#13805a'); R(x - 2, y - 14, 5, 4, a.c || '#c63d6c'); R(x, y - 13, 1, 2, '#ffd56a'); break;
      case 'wreath': { R(x - 8, y - 8, 1, 8, '#5b4f40'); R(x + 7, y - 8, 1, 8, '#5b4f40'); R(x - 8, y - 9, 16, 1, '#5b4f40');
        for (let i = 0; i < 12; i++){ const t = i / 12 * Math.PI * 2; R(x + Math.cos(t) * 9 - 2, y - 24 + Math.sin(t) * 9 - 2, 4, 4, i % 2 ? (a.c || '#f4efe4') : (a.c2 || '#ffd56a')); }
        R(x - 6, y - 21, 2, 13, a.r || '#f4efe4'); R(x + 4, y - 21, 2, 13, a.r || '#f4efe4'); break; }
      case 'cake': R(x - 8, y - 7, 16, 7, '#f4efe4'); R(x - 8, y - 9, 16, 2, '#c63d6c'); R(x - 1, y - 13, 2, 4, '#c4870a'); break;
    }
  }

  /* ---------- 배경 ---------- */
  function sky(day){ R(0, 0, W, 104, day ? '#9fd2ee' : '#26304c'); }
  function city(y, c, lit){ for (let i = 0, x = 0; x < W; i++){ const bw = 12 + ((i * 37) % 18), bh = 14 + ((i * 53) % 34); R(x, y - bh, bw, bh, c); if (lit) for (let wy = y - bh + 3; wy < y - 3; wy += 5) for (let wx = x + 2; wx < x + bw - 2; wx += 4) if (((wx * 7 + wy * 3 + i) % 4) === 0) R(wx, wy, 2, 2, '#ffd56a'); x += bw + 2; } }
  const BG = {
    boardroom:{back(){ R(0, 0, W, 96, '#e9dcc0'); R(14, 10, 120, 54, '#9fd2ee'); city(64, '#7aa3bb'); R(14, 10, 120, 54, 'rgba(255,255,255,.08)'); frame(13, 9, 122, 56, '#5b4f40'); R(73, 9, 2, 56, '#5b4f40');
        R(150, 14, 74, 44, '#f4f2ec'); frame(150, 14, 74, 44, '#7e786c'); for (let i = 0; i < 5; i++) R(158 + i * 12, 50 - i * 6, 8, 4 + i * 6, ['#2f6fc4', '#1fa06b', '#e2892b', '#d4447c', '#cf3420'][i]);
        R(0, 96, W, H - 96, '#8a5a2b'); R(0, 96, W, 2, '#5b4f40'); },
      front(){ R(18, 98, 204, 7, '#6a4d2e'); R(18, 96, 204, 3, '#9b7448'); R(26, 105, 4, 14, '#4a3520'); R(210, 105, 4, 14, '#4a3520'); for (let i = 0; i < 6; i++) R(36 + i * 32, 95, 8, 1, '#e8e2d6'); }},
    office:{back(){ R(0, 0, W, 80, '#e4ecee'); for (let x = 10; x < W - 20; x += 60){ R(x, 8, 46, 40, '#9fd2ee'); city(48, '#7aa3bb'); frame(x - 1, 7, 48, 42, '#5b4f40'); }
        R(0, 80, W, H - 80, '#c4a27a'); R(0, 78, W, 3, '#5b4f40'); for (let i = 0; i < 4; i++){ const dx = 16 + i * 58; R(dx, 86, 34, 4, '#c99d63'); R(dx, 90, 34, 6, '#9b7448'); R(dx + 18, 78, 12, 8, '#26272b'); R(dx + 19, 79, 10, 6, '#6cc4ea'); } }},
    garage:{back(){ R(0, 0, W, 84, '#d9c39a'); for (let y = 6; y < 84; y += 10) R(0, y, W, 1, 'rgba(0,0,0,.06)'); R(20, 12, 40, 30, '#26304c'); frame(19, 11, 42, 32, '#5b4f40'); R(30, 18, 2, 2, '#d9d3b8');
        R(118, 0, 1, 14, '#555'); R(112, 14, 13, 4, '#f1dc9a'); R(0, 84, W, H - 84, '#8f6f4a'); R(0, 84, W, 2, '#5b4f40'); R(176, 60, 30, 24, '#5f93ad'); R(180, 64, 22, 6, '#86b6cc');
        R(60, 96, 120, 4, '#9b7448'); R(64, 100, 3, 18, '#6a4d2e'); R(172, 100, 3, 18, '#6a4d2e'); R(196, 92, 20, 26, '#c99d63'); R(198, 82, 16, 10, '#c99d63'); }},
    exchange:{back(){ R(0, 0, W, H, '#1c2540'); R(10, 8, 220, 40, '#0f1424'); for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++){ const up = ((i * 7 + r * 3) % 5) > 1; R(16 + ((i * 26 + now / 40 + r * 9) % 216), 12 + r * 9, 18, 5, up ? '#cf3420' : '#2f6fc4'); }
        R(0, 100, W, H - 100, '#2e3a5c'); R(60, 80, 120, 22, '#c4870a'); R(62, 82, 116, 18, '#e2b04a'); }},
    street:{back(){ sky(false); city(100, '#3c4a68', true); R(0, 100, W, H - 100, '#2a2c34'); for (let x = 0; x < W; x += 24) R(x, 116, 12, 2, '#d9d3b8'); R(200, 40, 2, 60, '#4c5c6e'); R(194, 38, 14, 3, '#4c5c6e'); R(196, 41, 10, 4, '#ffd56a'); g.fillStyle = 'rgba(255,213,106,.12)'; g.fillRect(186, 45, 30, 55); }},
    airport:{back(){ R(0, 0, W, 90, '#e4ecee'); R(6, 8, 228, 62, '#9fd2ee'); for (let x = 6; x < 234; x += 38) R(x, 8, 2, 62, '#8f9db0'); const px = 20 + (now / 30) % 260 - 20; R(px, 40, 40, 6, '#f4f2ec'); R(px + 14, 34, 10, 18, '#f4f2ec'); R(px + 34, 36, 6, 6, '#cf3420'); R(0, 70, W, 20, '#7aa3bb');
        R(0, 90, W, H - 90, '#b8b2a4'); R(160, 74, 70, 14, '#1a1814'); for (let i = 0; i < 3; i++) R(164, 77 + i * 3, 30 + (i * 13) % 30, 2, '#ffd56a'); }},
    press:{back(){ R(0, 0, W, 96, '#1f5fae'); for (let x = 6; x < W; x += 30) for (let y = 8; y < 90; y += 22) R(x + ((y / 22) % 2) * 15, y, 10, 4, 'rgba(255,255,255,.25)'); R(0, 96, W, H - 96, '#4c5c6e'); R(90, 84, 60, 34, '#3b3833'); R(92, 86, 56, 4, '#5b4f40'); }},
    hall:{back(){ R(0, 0, W, H, '#5a2830'); R(30, 6, 180, 16, '#f4efe4'); R(32, 8, 176, 12, '#cf3420'); R(0, 64, W, 6, '#3a1820'); R(40, 30, 160, 34, '#7a3a44'); R(0, 70, W, H - 70, '#3a3030');
        for (let r = 0; r < 3; r++) for (let x = 6 + r * 5; x < W; x += 14){ R(x, 102 + r * 11, 8, 7, SKIN[(x + r) % 4]); R(x - 1, 101 + r * 11, 10, 3, HAIRC[(x * 3 + r) % 5]); } }},
    night:{back(){ R(0, 0, W, H, '#1b2034'); R(150, 14, 60, 40, '#26304c'); frame(149, 13, 62, 42, '#3c4a68'); R(176, 22, 3, 3, '#d9d3b8'); R(0, 96, W, H - 96, '#2a2c34'); R(40, 92, 110, 4, '#4a3520'); R(46, 96, 3, 22, '#3a2810'); R(140, 96, 3, 22, '#3a2810');
        g.fillStyle = 'rgba(108,196,234,.18)'; g.fillRect(70, 60, 50, 34); }},
    rooftop:{back(){ const bands = ['#e2682b', '#ec8a3a', '#f1a94e', '#f6c56a', '#f8dc96']; for (let i = 0; i < 5; i++) R(0, i * 18, W, 18, bands[i]); R(170, 54, 22, 22, '#fbe9b0'); city(100, '#5a3d4e'); R(0, 100, W, H - 100, '#6b6157'); R(0, 98, W, 3, '#4a423a'); }},
    server:{back(){ R(0, 0, W, H, '#14181f'); for (let i = 0; i < 6; i++){ const x = 10 + i * 38; R(x, 14, 28, 92, '#262c36'); for (let r = 0; r < 10; r++){ R(x + 3, 18 + r * 9, 22, 6, '#1a1f28'); R(x + 5, 20 + r * 9, 2, 2, ((now / 160 + i * 3 + r) | 0) % 3 ? '#1fa06b' : '#cf3420'); } } R(0, 106, W, H - 106, '#20252e'); }},
    blank:{back(){ R(0, 0, W, H, '#f8f3e7'); }},
  };

  /* ---------- 입자 ---------- */
  function burst(kind, o){
    o = o || {}; const n = o.n || (kind === 'sweat' ? 14 : 40), P = S.parts;
    for (let i = 0; i < n; i++){
      const rr = Math.random;
      if (kind === 'confetti') P.push({k:'sq', x:rr() * W, y:-rr() * 60, vx:(rr() - .5) * .6, vy:.6 + rr() * .9, c:['#cf3420', '#1f5fae', '#c4870a', '#13805a', '#c63d6c'][i % 5], s:2, life:260});
      else if (kind === 'papers') P.push({k:'sq', x:(o.x || 120) + (rr() - .5) * 20, y:(o.y || 90), vx:(rr() - .5) * 4, vy:-2 - rr() * 3, g:.12, c:i % 2 ? '#f4f2ec' : '#e4dac3', s:4, h:3, life:140});
      else if (kind === 'money') P.push({k:'sq', x:rr() * W, y:-rr() * 80, vx:(rr() - .5) * .8, vy:.7 + rr() * .7, c:'#3a9a5a', s:6, h:3, life:260});
      else if (kind === 'rain') P.push({k:'sq', x:rr() * W, y:rr() * H, vx:-.6, vy:4, c:'rgba(160,190,230,.7)', s:1, h:4, life:9999, loop:1});
      else if (kind === 'sparks') P.push({k:'sq', x:o.x || 120, y:o.y || 60, vx:(rr() - .5) * 5, vy:-rr() * 4, g:.2, c:i % 2 ? '#ffd56a' : '#e2682b', s:2, life:50});
      else if (kind === 'stars') P.push({k:'sq', x:(o.x || 120) + (rr() - .5) * 60, y:(o.y || 40) + (rr() - .5) * 30, vx:0, vy:-.2, c:'#ffd56a', s:2, life:60 + rr() * 60, tw:1});
      else if (kind === 'petals') P.push({k:'sq', x:rr() * W - 20, y:-rr() * 70, vx:.35 + rr() * .4, vy:.35 + rr() * .5, c:i % 2 ? '#e98aa8' : '#f4c2d2', s:2, life:320});
      else if (kind === 'gold') P.push({k:'sq', x:rr() * W, y:-rr() * 70, vx:(rr() - .5) * .5, vy:.5 + rr() * .7, c:i % 3 ? '#e8b923' : '#fff1a8', s:2, life:280, tw:1});
      else if (kind === 'sweat') P.push({k:'sq', x:(o.x || 120) + (rr() - .5) * 14, y:(o.y || 80), vx:(rr() - .5) * 2.4, vy:-1 - rr() * 1.6, g:.13, c:TEAR, s:2, h:3, life:70});
      else if (kind === 'excel') P.push({k:'sq', x:(o.x || 120) + (rr() - .5) * 10, y:(o.y || 80), vx:(rr() - .5) * 6, vy:-3 - rr() * 3, g:.15, c:i % 3 ? '#f4f2ec' : '#1fa06b', s:5, h:4, life:180});
    }
  }
  function stepParts(){
    const P = S.parts;
    for (let i = P.length - 1; i >= 0; i--){
      const q = P[i]; q.x += q.vx; q.y += q.vy; if (q.g) q.vy += q.g; q.life--;
      if (q.loop && q.y > H){ q.y = -4; q.x = Math.random() * W; }
      if (q.life <= 0 || q.y > H + 10) P.splice(i, 1);
    }
  }
  function drawParts(){ for (const q of S.parts){ if (q.tw && ((now / 100 + q.x) | 0) % 2) continue; R(q.x, q.y, q.s, q.h || q.s, q.c); } }

  /* ---------- 그리기 루프 ---------- */
  function draw(){
    if (!S || !g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    let sx = 0, sy = 0;
    if (S.shake && now < S.shake){ sx = (Math.random() - .5) * 4; sy = (Math.random() - .5) * 3; }
    const z = S.zoom;
    if (z){ const q = clamp01((now - z.t0) / z.dur), s = 1 + (z.s - 1) * q; g.setTransform(s, 0, 0, s, -z.x * s + W / 2 + sx, -z.y * s + H / 2 + sy); }
    else g.setTransform(1, 0, 0, 1, sx, sy);
    g.fillStyle = '#000'; g.fillRect(-W, -H, W * 3, H * 3);
    const B = BG[S.bg] || BG.blank;
    B.back();
    const acts = Object.values(S.actors).sort((a, b) => (a.z || 0) - (b.z || 0) || a.y - b.y);
    for (const a of acts) if (a.layer === 'back') a.prop ? drawProp(a) : drawActor(a);
    if (B.front) B.front();
    for (const a of acts) if (a.layer !== 'back') a.prop ? drawProp(a) : drawActor(a);
    drawParts();
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (S.dark) { g.fillStyle = `rgba(10,12,25,${S.dark})`; g.fillRect(0, 0, W, H); }
    if (S.flash && now < S.flash){ g.fillStyle = `rgba(255,255,255,${(S.flash - now) / 250})`; g.fillRect(0, 0, W, H); }
  }
  function loop(ts){
    raf = requestAnimationFrame(loop);
    if (!el || !el.isConnected){ cancelAnimationFrame(raf); raf = 0; return; }
    now = ts - t0;
    if (ts - last < 45) return;
    last = ts; stepParts(); draw();
  }

  /* ---------- 대본 실행 ---------- */
  const wait = (ms, soft) => new Promise(res => {
    if (skipping) return res();
    const w = {res, soft}; waiters.push(w);
    w.tm = setTimeout(() => { waiters = waiters.filter(x => x !== w); res(); }, ms / speed);
  });
  function wakeAll(softOnly){ for (const w of waiters.slice()) if (!softOnly || w.soft){ clearTimeout(w.tm); w.res(); waiters = waiters.filter(x => x !== w); } }
  const actor = id => S.actors[id];
  function names(){ return S.names || {}; }
  async function say(who, text, o){
    const box = el.querySelector('.cine-box'), nm = box.querySelector('.who'), tx = box.querySelector('.say');
    const a = who && actor(who);
    box.hidden = false; box.classList.toggle('cap', !who);
    nm.textContent = a ? a.name || '' : ''; nm.style.background = a ? a.look.suit : '';
    if (a) a.talk = true;
    if (skipping){ tx.textContent = text; if (a) a.talk = false; return; }
    tx.textContent = '';
    const chars = [...text];
    typing = {done:false};
    for (let i = 0; i < chars.length && !typing.done && !skipping; i++){ tx.textContent += chars[i]; if (i % 2 === 0) await new Promise(r => setTimeout(r, 26 / speed)); }
    tx.textContent = text; typing = null;
    if (a) a.talk = false;
    await wait((o && o.hold) || Math.max(1100, chars.length * 55), true);
  }
  function stamp(text, tone, big){
    const s = el.querySelector('.cine-stamp');
    s.className = 'cine-stamp ' + (tone || 'red') + (big ? ' big' : '');
    s.textContent = text; void s.offsetWidth; s.classList.add('on');
    if (typeof Sound !== 'undefined') Sound.play('stamp');
    S.shake = now + 220;
  }
  /* 인물 소개 이름표: 색 띠 위에 큰 이름 · 별명 · 소속 */
  function intro(name, sub, col, org){
    const t = el.querySelector('.cine-intro');
    if (!name){ t.classList.remove('on'); return; }
    t.style.setProperty('--ic', col || '#cf3420');
    t.innerHTML = `<i></i><small>${esc(sub || '')}</small><b>${esc(name)}</b>${org ? `<em>${esc(org)}</em>` : ''}`;
    void t.offsetWidth; t.classList.add('on');
  }
  function title(a, b){ const t = el.querySelector('.cine-title'); t.innerHTML = a ? `<b>${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ''}` : ''; t.classList.toggle('on', !!a); }
  async function step(st){
    if (st.clear){ S.actors = {}; S.parts = []; S.dark = 0; S.zoom = null; }
    if (st.bg){ S.bg = st.bg; S.parts = S.parts.filter(p => !p.loop); }
    if (st.add){ for (const o of [].concat(st.add)){ S.actors[o.id] = Object.assign({dir:1, ph:Math.random() * 3, y:GROUND, look:o.prop ? null : look(o.who, o.name), name:o.name || ''}, o); } }
    if (st.del) for (const id of [].concat(st.del)) delete S.actors[id];
    if (st.set) for (const id in st.set) Object.assign(actor(id) || {}, st.set[id]);
    if (st.dark != null) S.dark = st.dark;
    if (st.move){ for (const m of [].concat(st.move)){ const a = actor(m.id); if (!a) continue; a.walk = {x0:a.x, x1:m.x, t0:now, dur:(m.t || 800) / speed}; if (m.x !== a.x) a.dir = m.x > a.x ? 1 : -1; } }
    if (st.anim){ for (const m of [].concat(st.anim)){ const a = actor(m.id); if (a) a.anim = {a:m.a, t0:now, dur:(m.t || 600) / speed}; } if (st.anim.a === 'slam' || [].concat(st.anim).some(m => m.a === 'slam')) setTimeout(() => { S.shake = now + 200; if (typeof Sound !== 'undefined') Sound.play('slam'); }, 260 / speed); }
    if (st.fx){ const f = st.fx.split(':'); if (f[0] === 'flash'){ S.flash = now + 250; if (typeof Sound !== 'undefined') Sound.play('shutter'); } else burst(f[0], st.at || {}); }
    if (st.shake) S.shake = now + st.shake;
    if (st.zoom !== undefined) S.zoom = st.zoom ? Object.assign({t0:now, dur:(st.zoom.t || 500) / speed}, st.zoom) : null;
    if (st.sfx && typeof Sound !== 'undefined') Sound.play(st.sfx);
    if (st.title !== undefined) title(...[].concat(st.title || []));
    if (st.intro !== undefined) intro(...[].concat(st.intro || []));
    if (st.stamp) stamp(st.stamp, st.tone, st.big);
    if (st.unstamp){ const s = el.querySelector('.cine-stamp'); s.className = 'cine-stamp'; }
    if (st.say) await say(st.say[0], st.say[1], st);
    else if (st.cap) await say(null, st.cap, st);
    if (st.wait) await wait(st.wait, st.soft);
  }

  /* ---------- 열기 · 닫기 ---------- */
  function open(o){
    o = o || {};
    if (el && el.isConnected){ el.dataset.kind = o.kind || 'clip'; return el; }
    playId++;
    el = document.createElement('div'); el.className = 'cine'; el.dataset.kind = o.kind || 'clip';
    el.innerHTML = `<div class="cine-wrap"><div class="cine-stage"><canvas width="${W}" height="${H}"></canvas><div class="cine-title"></div><div class="cine-intro"></div><div class="cine-stamp"></div><div class="cine-hud"></div></div>
      <div class="cine-box" hidden><span class="who"></span><p class="say"></p></div><div class="cine-panel"></div>
      <div class="cine-ctl"><span class="tap">탭하면 빨리 넘어갑니다</span><button class="btn sm ghost" data-cine="skip">건너뛰기 ▶▶</button></div></div>`;
    document.body.appendChild(el);
    cv = el.querySelector('canvas'); g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    S = {bg:'blank', actors:{}, parts:[], dark:0, zoom:null, shake:0, flash:0, names:{}};
    t0 = performance.now(); now = 0; last = 0; skipping = false; speed = 1;
    if (!raf) raf = requestAnimationFrame(loop);
    if (hooks.open) hooks.open(el);
    return el;
  }
  function close(){
    wakeAll(); skipping = false;
    if (el){ el.remove(); el = null; }
    if (hooks.close) hooks.close();
  }
  /* 대본 재생. o.id 가 있으면 본 적 있는 컷신은 빠르게, o.keep 이면 끝나도 닫지 않는다 */
  async function play(script, o){
    o = o || {};
    open(o);
    skipping = false;
    speed = o.id && seen.has(o.id) ? 1.8 : 1;
    el.classList.toggle('fast', speed > 1);
    el.querySelector('.cine-ctl').hidden = !!o.noSkip;
    const my = ++playId;
    for (const st of script){ if (my !== playId || !el || !el.isConnected) break; await step(st); }
    if (o.id){ seen.add(o.id); try { localStorage.setItem('founder.cineSeen', JSON.stringify([...seen].slice(-300))); } catch (e) {} }
    skipping = false;
    if (!o.keep && my === playId) close();
  }
  function tap(){ if (typing) typing.done = true; else wakeAll(true); }
  function skip(){ skipping = true; if (typing) typing.done = true; wakeAll(); }
  document.addEventListener('click', e => {
    if (!el || !el.contains(e.target)) return;
    const b = e.target.closest('[data-cine]');
    if (b && b.dataset.cine === 'skip'){ skip(); return; }
    if (!e.target.closest('button')) tap();
  });
  function key(k){ if (k === 'Escape') skip(); else if (k === ' ' || k === 'Enter') tap(); }
  /* 초상화 — 지면의 작은 캔버스에 인물을 그린다 (canvas[data-portrait]) */
  function portrait(cv, who, o){
    o = o || {};
    const g0 = g, n0 = now;
    g = cv.getContext('2d'); g.imageSmoothingEnabled = false; now = 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    drawActor({look:look(who, o.name), x:cv.width / 2, y:cv.height + 9, dir:o.dir || 1, face:o.face, ph:0});
    g = g0; now = n0;
  }
  function portraits(root){ for (const cv of (root || document).querySelectorAll('canvas[data-portrait]')) portrait(cv, cv.dataset.portrait, {face:cv.dataset.face || ''}); }
  /* 설정: all · key · off */
  const allows = level => mode === 'all' || (mode === 'key' && level === 'key');
  function setMode(m){ mode = m; localStorage.setItem('founder.cine', m); }
  return {play, open, close, step, stamp, title, say, portrait, portraits, allows, setMode, get mode(){ return mode; }, hooks, key, skip,
    get el(){ return el; }, get scene(){ return S; }, look, W, H, GROUND};
})();
