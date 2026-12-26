'use strict';
/* =====================================================================
   UI / AUDIO — 작고 부드러운 효과음 (음원 파일 없이 합성)
   ===================================================================== */
const Sound = (() => {
  let ctx = null, on = localStorage.getItem('founder.sound') !== '0', master = null;
  function init(){
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.16;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    master.connect(lp); lp.connect(ctx.destination);
    return ctx;
  }
  function tone(f, at, dur, type, vol, slide){
    const o = ctx.createOscillator(), gn = ctx.createGain(), t0 = ctx.currentTime + at;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol || 0.5, t0 + 0.012);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn); gn.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(at, dur, vol, freq){
    const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1800; f.Q.value = 0.8;
    const gn = ctx.createGain(); gn.gain.value = vol || 0.3;
    n.buffer = b; n.connect(f); f.connect(gn); gn.connect(master); n.start(ctx.currentTime + at);
  }
  const C = {
    click:() => tone(880, 0, 0.05, 'triangle', 0.25),
    tick:() => { noise(0, 0.05, 0.25, 3200); tone(520, 0.01, 0.08, 'sine', 0.2); },
    hire:() => { tone(523, 0, 0.12, 'triangle', 0.35); tone(659, 0.08, 0.16, 'triangle', 0.35); },
    fire:() => { tone(330, 0, 0.18, 'sine', 0.35); tone(262, 0.12, 0.25, 'sine', 0.35); },
    coin:() => { tone(988, 0, 0.08, 'triangle', 0.3); tone(1319, 0.06, 0.14, 'triangle', 0.3); },
    money:() => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.3, 'triangle', 0.32)); },
    loan:() => { tone(392, 0, 0.15, 'sine', 0.3); tone(349, 0.1, 0.22, 'sine', 0.3); },
    move:() => { noise(0, 0.12, 0.2, 900); tone(440, 0.05, 0.2, 'triangle', 0.3); tone(587, 0.15, 0.25, 'triangle', 0.3); },
    notice:() => { tone(698, 0, 0.12, 'sine', 0.35); tone(698, 0.16, 0.12, 'sine', 0.3); },
    party:() => { [784, 988, 1175].forEach((f, i) => tone(f, i * 0.06, 0.2, 'triangle', 0.25)); },
    good:() => { tone(587, 0, 0.12, 'triangle', 0.32); tone(880, 0.09, 0.2, 'triangle', 0.32); },
    viral:() => { [659, 784, 988, 1319].forEach((f, i) => tone(f, i * 0.05, 0.18, 'triangle', 0.25)); },
    crash:() => { noise(0, 0.35, 0.35, 500); tone(196, 0, 0.4, 'sawtooth', 0.12, 110); },
    hack:() => { for (let i = 0; i < 4; i++) tone(1200 - i * 150, i * 0.06, 0.05, 'square', 0.08); },
    confetti:() => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.06, 0.35, 'triangle', 0.28)); },
    page:() => { noise(0, 0.18, 0.22, 2400); },
    win:() => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.6, 'triangle', 0.3)); },
    lose:() => { [392, 349, 311, 262].forEach((f, i) => tone(f, i * 0.18, 0.5, 'sine', 0.3)); },
    mile:() => { [523, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.5, 'triangle', 0.3)); },
    // 컷신용
    stamp:() => { noise(0, 0.12, 0.5, 300); tone(90, 0, 0.18, 'sine', 0.6, 60); },
    slam:() => { noise(0, 0.1, 0.45, 600); tone(120, 0, 0.12, 'square', 0.12, 70); },
    shutter:() => { noise(0, 0.04, 0.35, 4200); noise(0.06, 0.05, 0.25, 3000); },
    bell:() => { [880, 1320, 880, 1320].forEach((f, i) => tone(f, i * 0.16, 0.5, 'sine', 0.3)); },
    type:() => { for (let i = 0; i < 6; i++) noise(i * 0.07, 0.03, 0.2, 2600 + (i % 3) * 400); },
    switch:() => { noise(0, 0.03, 0.4, 1800); tone(200, 0, 0.05, 'square', 0.08); },
    door:() => { noise(0, 0.3, 0.25, 400); tone(160, 0.05, 0.3, 'sine', 0.2, 120); },
    boo:() => { tone(220, 0, 0.25, 'sawtooth', 0.1, 180); tone(180, 0.22, 0.35, 'sawtooth', 0.1, 120); },
  };
  const LONG = {win:2600, lose:2600, mile:1600, confetti:1600, money:1200, bell:1800};   // 이 소리가 나는 동안은 배경음악을 낮춘다
  function play(name){
    if (!on || !C[name]) return;
    if (!init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    try { C[name](); } catch (e) {}
    if (LONG[name]) Music.dip(LONG[name]);
  }
  function toggle(){ on = !on; localStorage.setItem('founder.sound', on ? '1' : '0'); if (on) play('click'); return on; }
  return {play, toggle, context:init, get on(){ return on; }};
})();
