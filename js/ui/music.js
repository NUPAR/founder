'use strict';
/* =====================================================================
   UI / MUSIC — 배경음악. 음원 파일 없이 악보(SONGS)를 그 자리에서 연주한다.
   편집국 한구석의 작은 재즈 트리오: 전자 피아노 · 비브라폰 · 콘트라베이스 · 브러시.
   화면과 회사 형편에 따라 곡이 바뀐다 (mood). 게임 규칙 · 저장 · 랭킹과는 무관하다.

   악보 읽는 법
     ch   마디마다 코드 하나. 'Dm9 G13' 처럼 두 개면 마디를 나눠 쓴다 (4박: 2+2, 3박: 2+1)
     mel  마디마다 '음/박자' (r = 쉼표). 한 마디의 박자 합은 beats 와 같아야 한다
     sw   여덟 분음표 엇박의 자리 (0.5 = 고르게, 0.62 = 스윙)
   한 바퀴(코러스)마다 편성이 달라진다: 선율(비브라폰) → 선율(피아노) → 반주만 → …  오래 들어도 덜 물리게.
   tools/music-test.js 가 박자 합 · 선율과 코드의 어울림 · 음역을 잰다.
   ===================================================================== */
const SONGS = (() => {
  const A1 = ['Cmaj9', 'Am9', 'Dm9', 'G13', 'Em7', 'A7b9', 'Dm9', 'G13'], A2 = ['Cmaj9', 'Am9', 'Dm9', 'G13', 'Em7', 'A7b9', 'Dm9 G13', 'C69'];
  const a = ['r/1 E5/.5 G5/.5 A5/1 G5/1', 'E5/2.5 r/1.5', 'r/1 D5/.5 F5/.5 A5/1 F5/1', 'E5/2.5 r/1.5', 'r/1 G5/.5 B5/.5 D6/1 B5/1', 'Bb5/1.5 A5/.5 G5/1 E5/1'];
  const desk1 = a.concat(['F5/1.5 E5/.5 D5/1 A4/1', 'B4/1 D5/1 r/2']), desk2 = a.concat(['F5/1 E5/1 D5/1 B4/1', 'C5/3 r/1']);
  const U1 = ['Cmaj9', 'D13', 'Bm7', 'Em9', 'Am9', 'D13', 'Gmaj9', 'G9'], U2 = U1.slice(0, 6).concat(['Gmaj9', 'G69']);
  const u = ['r/.5 G5/.5 B5/1 D6/1 B5/1', 'A5/1.5 F#5/.5 r/2', 'r/.5 F#5/.5 A5/1 D6/1 A5/1', 'G5/1.5 F#5/.5 E5/1 r/1', 'r/.5 E5/.5 G5/1 C6/1 B5/1', 'A5/1 B5/1 F#5/2'];
  const l = ['r/1 A4/1 D5/1 E5/1', 'F5/3 r/1', 'r/1 D5/1 F5/1 A5/1', 'G5/2 E5/1 C#5/1', 'r/1 Bb4/1 D5/1 F5/1', 'E5/2 D5/1 A4/1'];
  const W = ['Fmaj9', 'Dm9', 'Gm9', 'C13', 'Am7', 'Dm9', 'Gm9', 'C7b9', 'Fmaj9', 'F9', 'Bbmaj9', 'Bbm6', 'Am7', 'D7b9', 'Gm9 C13', 'F69'];
  const w = ['C5/1 A5/2', 'F5/1 E5/2', 'D5/1 Bb5/2', 'A5/3', 'r/1 G5/1 E5/1', 'F5/1 A5/2', 'G5/1 F5/1 D5/1', 'E5/2 Db5/1', 'C5/1 A5/2', 'G5/1 Eb5/2', 'D5/1 F5/1 A5/1', 'Db5/1 F5/1 G5/1', 'E5/1 G5/1 C6/1', 'C6/1 A5/1 F#5/1', 'Bb5/1 A5/1 E5/1', 'F5/3'];
  return {
    title:{name:'창간호', bpm:88, beats:3, sw:.5, vol:1, bass:'waltz', comp:'waltz', drum:'waltz', cast:['vib', 'ep', '', 'vib'], ch:W, mel:w},
    desk:{name:'편집국의 오후', bpm:94, beats:4, sw:.62, vol:.92, bass:'two', comp:'swing', drum:'brush', cast:['vib', '', 'ep', '', 'vib'],
      ch:A1.concat(A2, ['Fmaj9', 'Fm6', 'Em7', 'A7b9', 'Dm9', 'D9', 'Dm9', 'G7b9'], A2),
      mel:desk1.concat(desk2, ['A5/2 G5/1 E5/1', 'Ab5/2 G5/1 D5/1', 'G5/2 E5/1 B4/1', 'C#5/1 E5/1 G5/1 Bb5/1', 'A5/2 F5/1 E5/1', 'F#5/2 A5/1 C6/1', 'C6/1.5 A5/.5 F5/1 D5/1', 'Ab5/1 F5/1 D5/1 B4/1'], desk2)},
    up:{name:'호외요, 호외', bpm:118, beats:4, sw:.5, vol:.86, tr:-2, bass:'bossa', comp:'bossa', drum:'bossa', cast:['vib', 'ep', '', 'vib', ''],
      ch:U1.concat(U2, ['Cmaj9', 'Cm6', 'Bm7', 'E7b9', 'Am9', 'A9', 'Am9', 'D13'], U2),
      mel:u.concat(['F#5/1.5 G5/.5 D5/2', 'r/2 F5/1 A5/1'], u, ['G5/3 r/1', 'r/4'], ['E6/2 D6/1 B5/1', 'Eb6/2 D6/1 A5/1', 'D6/2 A5/1 F#5/1', 'D6/1 B5/1 G#5/1 F5/1', 'E5/1 G5/1 C6/2', 'C#6/2 B5/1 G5/1', 'C6/1.5 B5/.5 G5/1 E5/1', 'F#5/1 A5/1 B5/1 r/1'], u, ['G5/3 r/1', 'r/4'])},
    low:{name:'마감 전날 밤', bpm:68, beats:4, sw:.5, vol:1.06, bass:'heart', comp:'pad', drum:'clock', cast:['ep', '', 'vib', ''],
      ch:['Dm9', 'Dm9', 'Bbmaj9', 'A7b9', 'Gm9', 'Dm9', 'Em7b5', 'A7b9', 'Dm9', 'Dm9', 'Bbmaj9', 'A7b9', 'Gm9', 'Dm9', 'Em7b5 A7b9', 'Dm6'],
      mel:l.concat(['Bb4/1 D5/1 G5/2', 'E5/2 C#5/2'], l, ['Bb4/1 D5/1 E5/1 C#5/1', 'D5/4'])},
    board:{name:'안건은 하나', bpm:106, beats:4, sw:.5, vol:.95, bass:'pizz', comp:'stab', drum:'wood', cast:['mar', '', 'mar'],
      ch:['Dm6', 'Dm6', 'Bb9', 'A7b9', 'Dm6', 'Gm6', 'Em7b5 A7b9', 'Dm6'],
      mel:['D5/.5 r/.5 F5/.5 r/.5 E5/.5 r/.5 F5/.5 D5/.5', 'A4/.5 r/3.5', 'D5/.5 r/.5 F5/.5 r/.5 Ab5/.5 r/.5 F5/.5 D5/.5', 'C#5/.5 r/1.5 E5/.5 r/.5 G5/.5 r/.5', 'A5/.5 r/.5 F5/.5 r/.5 E5/.5 r/.5 F5/.5 A5/.5', 'Bb5/.5 r/.5 G5/.5 r/.5 E5/.5 r/.5 D5/1', 'E5/.5 r/.5 G5/.5 r/.5 Bb5/.5 A5/.5 G5/.5 E5/.5', 'D5/1 r/3']},
    // 연대기: 표지의 왈츠가 돌아온다. 잘 끝났으면 느긋하게, 망했으면 단조로
    finale:{name:'창간호 (마지막 회)', bpm:76, beats:3, sw:.5, vol:1, bass:'waltz', comp:'waltz', drum:'', cast:['ep', 'vib', ''], ch:W, mel:w},
    fall:{name:'폐간호', bpm:66, beats:3, sw:.5, vol:1.06, bass:'waltz', comp:'waltz', drum:'', cast:['ep', '', 'vib'],
      ch:['Fm9', 'Dbmaj9', 'Bbm9', 'C7b9', 'Abmaj9', 'Dbmaj9', 'Gm7b5', 'C7b9', 'Fm9', 'F7b9', 'Bbm9', 'Bbm6', 'Abmaj9', 'Dbmaj9', 'Gm7b5 C7b9', 'Fm6'],
      mel:['C5/1 Ab5/2', 'F5/1 Eb5/2', 'Db5/1 Bb5/2', 'G5/3', 'r/1 G5/1 Eb5/1', 'F5/1 Ab5/2', 'G5/1 F5/1 Db5/1', 'E5/2 Db5/1', 'C5/1 Ab5/2', 'Gb5/1 Eb5/2', 'Db5/1 F5/1 Ab5/1', 'Db5/1 F5/1 G5/1', 'Eb5/1 G5/1 C6/1', 'C6/1 Ab5/1 F5/1', 'Bb5/1 G5/1 E5/1', 'F5/3']},
  };
})();

const Score = (() => {
  const PC = {C:0, D:2, E:4, F:5, G:7, A:9, B:11};
  const QUAL = {maj9:[4, 7, 11, 14], '69':[4, 7, 9, 14], m7:[3, 7, 10, 12], m9:[3, 7, 10, 14], m6:[3, 7, 9, 12], '9':[4, 7, 10, 14], '13':[4, 10, 14, 21], '7b9':[4, 7, 10, 13], m7b5:[3, 6, 10, 12]};
  const acc = s => s === '#' ? 1 : s === 'b' ? -1 : 0;
  function chord(sym){
    const m = /^([A-G])([#b]?)(.+)$/.exec(sym); if (!m || !QUAL[m[3]]) throw new Error('모르는 코드 ' + sym);
    return {sym, root:(PC[m[1]] + acc(m[2]) + 12) % 12, iv:QUAL[m[3]], fifth:QUAL[m[3]].includes(6) ? 6 : 7, third:m[3][0] === 'm' && !m[3].startsWith('maj') ? 3 : 4};
  }
  function midi(n){ const m = /^([A-G])([#b]?)(\d)$/.exec(n); if (!m) throw new Error('모르는 음 ' + n); return PC[m[1]] + acc(m[2]) + (+m[3] + 1) * 12; }
  function bar(str){ let at = 0; return str.split(' ').map(x => { const [n, d] = x.split('/'), o = {at, dur:+d, n:n === 'r' ? null : midi(n)}; at += +d; return o; }); }
  /* 가까운 자리로 옮겨 가는 화음 (E3–A4 언저리) */
  function voice(c, prev){
    const pcs = c.iv.map(i => (c.root + i) % 12).sort((x, y) => x - y); let best = null, bs = 1e9;
    for (let r = 0; r < pcs.length; r++) for (const lo of [51, 53, 55]){
      const v = []; let p = lo; for (let i = 0; i < pcs.length; i++){ const pc = pcs[(r + i) % pcs.length]; while (p % 12 !== pc) p++; v.push(p); p++; }
      if (v[v.length - 1] > 71) continue;
      let s = Math.abs(v.reduce((a, b) => a + b, 0) / v.length - 60) * 1.5; for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] === 1) s += i === 1 ? 6 : 2;
      if (prev) for (let i = 0; i < v.length; i++) s += Math.abs(v[i] - prev[Math.min(i, prev.length - 1)]);
      if (s < bs){ bs = s; best = v; }
    }
    return best;
  }
  /* 악보 → 마디 목록 (화음 자리까지 정해 둔다) */
  function read(S){
    let prev = null;
    return S.ch.map((x, i) => { const cs = x.split(' ').map(chord); for (const c of cs) prev = c.v = voice(c, prev);
      return {cs, split:cs.length > 1 ? 2 : 99, mel:bar(S.mel[i])}; });
  }
  return {chord, midi, bar, voice, read};
})();

/* 악기 상자: 악기 소리를 처음 한 번만 만들어 한 줄로 이어 녹음해 둔다 (세 반음마다 하나, 사이는 빠르기로 맞춘다).
   연주할 때마다 합성하면 휴대폰이 뜨거워진다. 여기 악기를 고치면 소리 전체가 바뀐다 */
const Kit = (() => {
  const RANGE = {ep:[50, 74, 3.4], vib:[60, 87, 2.6], mar:[70, 82, 0.6], bass:[38, 56, 2.2]}, HISS = 1.6;
  let job = null;
  function build(ctx, seg){
    const env = (t, vol, a, d) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setTargetAtTime(0, t + a, d); g.connect(ctx.destination); return g; };
    const osc = (f, t, end, to, type) => { const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = f; o.connect(to); o.start(t); o.stop(end); };
    const INS = {
      /* 전자 피아노: 부드러운 몸통 + 때릴 때만 반짝이는 높은 소리 */
      ep(f, t, end){ const c = ctx.createOscillator(), g = env(t, 0.5, 0.006, 0.9), mg = ctx.createGain(); c.frequency.value = f; c.connect(g); c.start(t); c.stop(end);
        mg.gain.setValueAtTime(f * 0.8, t); mg.gain.setTargetAtTime(f * 0.12, t, 0.28); osc(f, t, end, mg); mg.connect(c.frequency); osc(f * 7, t, t + 0.4, env(t, 0.05, 0.002, 0.07)); },
      vib(f, t, end){ osc(f, t, end, env(t, 0.5, 0.004, 0.85)); osc(f * 4, t, t + 0.5, env(t, 0.09, 0.002, 0.08)); },
      mar(f, t, end){ osc(f, t, end, env(t, 0.75, 0.003, 0.11)); osc(f * 4, t, t + 0.2, env(t, 0.16, 0.002, 0.025)); },
      bass(f, t, end){ const q = ctx.createBiquadFilter(), h = ctx.createGain(); q.type = 'lowpass'; q.frequency.setValueAtTime(900, t); q.frequency.setTargetAtTime(320, t, 0.12); q.connect(env(t, 0.95, 0.012, 0.55));
        osc(f, t, end, q, 'triangle'); h.gain.value = 0.22; h.connect(q); osc(f * 2, t, end, h); },
    };
    const nb = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * HISS), ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const x of seg){
      const end = x.at + x.len;
      if (x.ins === 'brush' || x.ins === 'shake'){ const n = ctx.createBufferSource(), q = ctx.createBiquadFilter(); n.buffer = nb; q.type = x.ins === 'brush' ? 'bandpass' : 'highpass'; q.frequency.value = x.ins === 'brush' ? 3600 : 5200; q.Q.value = 0.7; n.connect(q); q.connect(ctx.destination); n.start(x.at); }
      else if (x.ins === 'wood') osc(1200, x.at, end, env(x.at, 1, 0.001, 0.02));
      else INS[x.ins](440 * Math.pow(2, (x.m - 69) / 12), x.at, end);
    }
  }
  function load(){
    if (job) return job;
    const seg = []; let at = 0; const add = (ins, m, len) => { seg.push({ins, m, at, len}); at += len + 0.02; };
    for (const k in RANGE) for (let m = RANGE[k][0]; m <= RANGE[k][1]; m += 3) add(k, m, RANGE[k][2]);
    add('wood', 0, 0.12); add('brush', 0, HISS); add('shake', 0, HISS);
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const make = sr => { const o = new O(1, Math.ceil(at * sr), sr); build(o, seg); return new Promise((ok, no) => { o.oncomplete = e => ok(e.renderedBuffer); const p = o.startRendering(); if (p && p.catch) p.catch(no); }); };
    let p; try { p = make(22050); } catch (e) { p = make(44100); }                   // 옛 사파리는 22kHz 를 못 만든다
    return job = p.then(buf => {
      const by = {}; for (const x of seg) (by[x.ins] = by[x.ins] || []).push(x);
      return {buf, one:k => by[k][0], near:(k, m) => { const L = by[k]; return L[clampI(Math.round((m - L[0].m) / 3), 0, L.length - 1)]; }};
    });
  }
  const clampI = (v, a, b) => Math.max(a, Math.min(b, v));
  return {load};
})();

/* 연주자: 어떤 AudioContext 에든 붙는다 (실제 재생 · 미리 듣기 녹음 · 음량 점검이 같은 코드를 쓴다) */
function Band(ctx, out, S, kit, seed){
  const T = Score.read(S), spb = 60 / S.bpm, len = S.beats * spb, tr = S.tr || 0;
  let r0 = (seed || 1) >>> 0; const rnd = () => { r0 = (Math.imul(r0, 1664525) + 1013904223) >>> 0; return r0 / 4294967296; };
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.3;
  const bus = G(S.vol * 0.04, lp), wet = G(0.55, Band.room(ctx, bus)); lp.connect(out);
  const pan = p => { const n = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (n.pan) n.pan.value = p; n.connect(bus); n.connect(wet); return n; };
  const pEp = pan(-0.18), pVib = pan(0.24), pDr = pan(0.1), pBs = G(1, bus);
  const trem = G(1, pVib), lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 4.6; depth.gain.value = 0.16; lfo.connect(depth); depth.connect(trem.gain); lfo.start();
  function hit(x, rate, to, t, dur, v, soft){
    const n = ctx.createBufferSource(), g = ctx.createGain(), off = soft ? rnd() * (x.len - dur - 0.05) : 0, end = soft ? t + dur : Math.min(t + dur, t + x.len / rate - 0.02);
    n.buffer = kit.buf; n.playbackRate.value = rate; n.connect(g); g.connect(to);
    if (soft){ g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.25); g.gain.linearRampToValueAtTime(0, end); }
    else { g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, end, 0.05); }
    n.start(t, x.at + off, soft ? dur + 0.02 : Math.min(x.len, (end - t + 0.35) * rate));
  }
  const note = (k, m, t, dur, v, to) => { const x = kit.near(k, m + tr); hit(x, Math.pow(2, (m + tr - x.m) / 12), to, t, dur, v); };
  const ins = {
    ep:(m, t, dur, v) => note('ep', m, t, dur, v, pEp), vib:(m, t, dur, v) => note('vib', m, t, Math.max(dur, 0.7) + 0.5, v, trem),
    mar:(m, t, dur, v) => note('mar', m, t, 0.5, v, pVib), bass:(m, t, dur, v) => note('bass', m, t, dur, v, pBs),
    hiss:(t, dur, v, kind) => hit(kit.one(kind || 'brush'), 1, pDr, t, dur, v, true), wood:(f, t, v) => hit(kit.one('wood'), f / 1200, pDr, t, 0.08, v),
  };
  const root = c => { let m = 36 + c.root; if (m + tr < 38) m += 12; return m; };                       // D2–C#3
  function play(n, t0){
    const nb = T.length, k = Math.floor(n / nb), i = n % nb, M = T[i], next = T[(i + 1) % nb].cs[0], lead = S.cast[k % S.cast.length], four = S.beats === 4;
    const at = b => { const w = Math.floor(b), f = b - w; return t0 + (w + (f === 0.5 ? S.sw : f)) * spb + (rnd() - 0.5) * 0.012; }, cAt = b => M.cs[b >= M.split ? 1 : 0], hv = () => 0.88 + rnd() * 0.24;
    const comp = (b, d, v) => { const c = cAt(b), q = M.split < 99 && b < M.split ? Math.min(d, M.split - b) : d; c.v.forEach((m, j) => ins.ep(m, at(b) + j * 0.004, q * spb, v * hv() * (j ? 1 : 0.85))); };
    const bass = (m, b, d, v) => ins.bass(m, at(b), d * spb, v * hv());
    const quiet = n < 2 ? 0.75 : 1;                                                                    // 첫 두 마디는 조용히 들어온다
    // 반주
    if (S.comp === 'waltz'){ comp(0, 2.8, 0.3 * quiet); if (!lead || rnd() < 0.35) comp(1.5, 1.3, 0.16); if (M.split < 99) comp(2, 0.9, 0.24); }
    else if (S.comp === 'swing'){ const p = M.split < 99 ? [[0, 1.6], [2, 1.6]] : [[[0, 1.4], [2.5, 1.1]], [[0.5, 1.6], [3, 0.8]], [[0, 2.6]], [[1.5, 1.8]]][Math.floor(rnd() * 4)]; for (const [b, d] of p) comp(b, d, (lead ? 0.24 : 0.29) * quiet); }
    else if (S.comp === 'bossa') for (const [b, d] of i % 2 ? [[0.5, 0.9], [2, 0.8], [3.5, 0.5]] : [[0, 0.9], [1.5, 0.9], [3, 0.8]]) comp(b, d, (lead ? 0.2 : 0.25) * quiet);
    else if (S.comp === 'pad'){ comp(0, M.split < 99 ? 1.9 : 3.8, 0.24); if (M.split < 99) comp(2, 1.9, 0.22); }
    else if (S.comp === 'stab') for (const b of M.split < 99 ? [1, 3] : i % 4 === 3 ? [0, 2.5] : [1, 2.5]) comp(b, 0.22, 0.2);
    // 베이스
    const c0 = M.cs[0], c1 = M.cs[1] || c0, R = root(c0), F = R + c0.fifth, lead2 = root(next) + (rnd() < 0.5 ? 1 : -1);
    if (S.bass === 'waltz'){ bass(R, 0, M.split < 99 ? 1.9 : 2.7, 0.5 * quiet); if (M.split < 99) bass(root(c1), 2, 0.9, 0.42); else if (k % 2 && rnd() < 0.4) bass(F, 2, 0.8, 0.34); }
    else if (S.bass === 'two'){ if (k % 5 > 1 && M.split === 99){ bass(R, 0, 0.95, 0.52); bass(R + c0.third, 1, 0.95, 0.42); bass(F, 2, 0.95, 0.48); bass(lead2, 3, 0.9, 0.42); } else { bass(R, 0, 1.85, 0.52 * quiet); bass(M.split < 99 ? root(c1) : F, 2, 1.7, 0.46); if (rnd() < 0.3) bass(lead2, 3.5, 0.4, 0.3); } }
    else if (S.bass === 'bossa'){ bass(R, 0, 1.4, 0.5 * quiet); bass(F, 1.5, 0.45, 0.32); bass(F, 2, 1.4, 0.46); bass(R, 3.5, 0.4, 0.3); }
    else if (S.bass === 'heart'){ bass(R, 0, 0.7, 0.58); bass(R, 0.75, 1.1, 0.36); if (M.split < 99) bass(root(c1), 2, 1.6, 0.5); else if (i % 2) bass(F, 3, 0.9, 0.3); }
    else if (S.bass === 'pizz'){ bass(R, 0, 0.35, 0.6); bass(M.split < 99 ? root(c1) : F, 2, 0.35, 0.52); if (i % 2) bass(lead2, 3.5, 0.25, 0.4); }
    // 타악기 (처음 두 마디는 쉰다)
    if (n >= 2){
      if (S.drum === 'brush') for (let b = 0; b < 4; b++){ ins.hiss(at(b), spb * 0.8, b % 2 ? 0.055 : 0.03); if (b % 2) ins.hiss(at(b), 0.07, 0.09, 'shake'); if (b === 3 && rnd() < 0.4) ins.hiss(at(3.5), 0.06, 0.05, 'shake'); }
      else if (S.drum === 'waltz'){ if (k % 4) for (const b of [1, 2]) ins.hiss(at(b), 0.12, 0.05); }
      else if (S.drum === 'bossa') for (let b = 0; b < 4; b += 0.5){ ins.hiss(at(b), 0.055, b % 1 ? 0.06 : 0.035, 'shake'); if ((i % 2 ? [1, 2.5] : [0, 1.5, 3]).includes(b)) ins.wood(1150, at(b), 0.06); }
      else if (S.drum === 'clock') for (let b = 0; b < 4; b++) ins.wood(b % 2 ? 1500 : 1900, at(b), 0.035);
      else if (S.drum === 'wood') for (const b of [0.5, 1.5, 2.5, 3, 3.5]) ins.wood(b === 3 ? 820 : 1080, at(b), 0.09 * hv());
    }
    // 선율 — 비브라폰은 적힌 높이, 피아노는 한 옥타브 아래. 쉬는 코러스에는 네 마디에 한 번 화음 음으로 짧게 대꾸한다
    if (lead) for (const x of M.mel){ if (x.n === null) continue; ins[lead](x.n - (lead === 'ep' ? 12 : 0), at(x.at), x.dur * spb * 0.96, (lead === 'ep' ? 0.62 : lead === 'mar' ? 0.62 : 0.5) * hv() * (x.at % 2 ? 0.92 : 1)); }
    else if (i % 4 === 3 && S.drum !== 'wood'){ const v = M.cs[M.cs.length - 1].v; [0, 1, 2].forEach(j => ins.vib(v[(j + 1) % v.length] + 12, at(four ? 2 + j * 0.5 : 1 + j * 0.5), spb * 1.2, 0.26 * hv())); }
    return len;
  }
  return {play, len, bars:T.length, stop(t){ try { lfo.stop(t); } catch (e) {} }, off(){ lp.disconnect(); }};
}
/* 작은 방의 울림 */
Band.room = (ctx, out) => {
  if (Band.rc !== ctx){ const n = Math.floor(ctx.sampleRate * 1.1), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++){ const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++){ y += ((Math.random() * 2 - 1) - y) * 0.35; d[i] = y * Math.pow(1 - i / n, 3.2); } } Band.rc = ctx; Band.rb = b; }
  const v = ctx.createConvolver(); v.buffer = Band.rb; v.connect(out); return v;
};

/* ---------- 재생기 ---------- */
const Music = (() => {
  const KEY = 'founder.music', GAIN = [0, 0.5, 1, 1.9], NAME = ['끄기', '작게', '보통', '크게'];
  let level = (() => { const v = +(localStorage.getItem(KEY) || 2); return v >= 0 && v <= 3 ? Math.floor(v) : 2; })();
  let ctx = null, master = null, duck = null, cur = null, kit = null, unlocked = false, dipTill = 0, ducked = 1, held = 'desk', heldAt = -1e9, gkey = '';
  const wanted = () => level > 0 && Sound.on && unlocked && !document.hidden;

  /* 지금 어떤 곡이 어울리나 */
  function mood(){
    const cine = Cine.el && Cine.el.isConnected ? Cine.el : null;
    if (cine && cine.dataset.kind === 'meet') return 'board';
    const o = typeof C !== 'undefined' && C && C.over;
    if ($('#chron') || o) return o && (o.kind === 'bankrupt' || o.kind === 'ousted') ? 'fall' : 'finale';
    if (!C || !$('#game')) return 'title';
    return company(C);
  }
  /* 회사 형편: 런웨이 4개월 밑이면 「마감 전날 밤」, 잘나가면 「호외요」. 빨리 감을 때 곡이 널뛰지 않게 한 곡은 25초를 채운다 */
  function company(c){
    const k = c.seed + c.month + '|' + Math.round(c.cash); if (k === gkey) return held;
    const rw = rwEff(c), g = c.growth3(), good = !!c.last && c.month > 3 && rw > 6 && ((c.last.net > 0 && g > 0.02) || g > 0.12);
    const m = rw < (held === 'low' ? 6 : 4) ? 'low' : good || (held === 'up' && c.last && g > 0 && rw > 6) ? 'up' : 'desk', now = performance.now();
    if (m !== held && now - heldAt < 25e3 && cur && cur.id === held) return held;
    gkey = k; if (m !== held){ held = m; heldAt = now; }
    return held;
  }
  function fresh(){ held = 'desk'; heldAt = -1e9; gkey = ''; }

  function start(id){
    const S = SONGS[id], g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.2); g.connect(duck);
    cur = {id, g, band:Band(ctx, g, S, kit, (Math.random() * 1e9) | 1), n:0, t:t + 0.15};
  }
  function stop(sec){
    const x = cur; if (!x) return; cur = null;
    const t = ctx.currentTime; x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, sec / 4); x.band.stop(t + sec + 1.5);
    setTimeout(() => { x.band.off(); x.g.disconnect(); }, (sec + 1.6) * 1000);
  }
  function tick(){
    if (!unlocked) return;
    if (!wanted()){ if (cur) stop(0.5); return; }
    if (!ctx){
      ctx = Sound.context(); if (!ctx){ unlocked = false; return; }
      master = ctx.createGain(); master.gain.value = GAIN[level]; duck = ctx.createGain(); duck.connect(master); master.connect(ctx.destination);
    }
    if (ctx.state !== 'running') return;                                           // 브라우저가 막았으면 다음 누름을 기다린다
    if (!kit){ Kit.load().then(k => { kit = k; }, () => { unlocked = false; }); return; }   // 악기 상자를 여는 동안 (첫 곡만)
    const id = mood(), cine = Cine.el && Cine.el.isConnected && Cine.el.dataset.kind !== 'meet';
    if (cur && cur.id !== id) stop(id === 'board' || cur.id === 'board' ? 0.8 : 1.8);
    if (!cur) start(id);
    const dv = cine || performance.now() < dipTill ? 0.35 : 1;                        // 컷신 대사와 팡파르가 나올 때는 낮춘다
    if (dv !== ducked){ ducked = dv; duck.gain.setTargetAtTime(dv, ctx.currentTime, 0.25); }
    if (cur.t < ctx.currentTime) cur.t = ctx.currentTime + 0.08;                     // 잠시 멈췄다 돌아왔을 때
    while (cur.t < ctx.currentTime + 1.4) cur.t += cur.band.play(cur.n++, cur.t);
  }
  /* 브라우저는 사람이 한 번 누르기 전에는 소리를 못 내게 한다 */
  function wake(){
    unlocked = true;
    if (!wanted()) return;
    const c = Sound.context(); if (!c) return;
    if (c.state !== 'running'){ const p = c.resume(); if (p && p.then) p.then(tick, () => {}); } else if (!cur) tick();
  }
  for (const e of ['click', 'keydown', 'touchend']) document.addEventListener(e, wake, {capture:true, passive:true});
  /* 다른 탭이나 앱으로 가면 멈춘다 (배터리도 아낀다) */
  document.addEventListener('visibilitychange', () => {
    tick();
    if (!document.hidden){ if (unlocked) wake(); }
    else setTimeout(() => { if (document.hidden && ctx && ctx.state === 'running') ctx.suspend(); }, 1200);
  });
  setInterval(tick, 300);
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}   // 아이폰: 듣던 음악을 끊지 않고 무음 스위치를 따른다

  function setLevel(v){
    level = clamp(Math.round(+v) || 0, 0, 3); localStorage.setItem(KEY, level);
    if (master) master.gain.setTargetAtTime(GAIN[level] || GAIN[1], ctx.currentTime, 0.1);
    tick();
  }
  const seg = () => `<div class="seg">${NAME.map((n, i) => { const on = (Sound.on ? level : 0) === i; return `<button class="${on ? 'on' : ''}" data-ui="music:${i}" aria-pressed="${on}">${n}</button>`; }).join('')}</div>`;
  return {setLevel, seg, tick, mood, fresh, dip:ms => { dipTill = performance.now() + ms; }, get level(){ return level; }, get now(){ return cur ? cur.id : ''; }, get title(){ return cur ? SONGS[cur.id].name : ''; }};
})();
