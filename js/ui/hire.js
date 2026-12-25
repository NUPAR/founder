'use strict';
/* =====================================================================
   UI / HIRE — 자동 채용: 직군마다 목표를 정해 두면 「다음 달」로 넘길 때 모자란 만큼 뽑는다.
   게임 규칙이 아니라 손 대신 눌러 주는 것뿐이라, 기록에는 보통 채용(['hire', 직군, 수])으로 남는다.
   그래서 저장 재생 · 랭킹 검증에 아무 영향이 없다. 내보내는 일은 하지 않는다.
   설정은 저장 파일의 aux.hire 에: {직군: 'auto' | 목표 인원, guard: 런웨이 하한(개월)}
   ===================================================================== */
const AutoHire = (() => {
  const ORDER = ['cs', 'ops', 'dev', 'design', 'mkt', 'sales'];                 // 급한 순서 — 자리 · 돈이 모자라면 앞에서부터
  const AUTO = {
    cs:'고객 문의를 놓치지 않을 만큼', ops:'관리 부담이 생기지 않을 만큼',
    design:'개발자 6명당 1명 (개발자 3명부터)', mkt:'지금 광고비를 다룰 만큼',
  };
  const GUARDS = [3, 6, 12];
  const cfg = () => (Save.aux.hire = Save.aux.hire || {});
  const guard = () => cfg().guard || 6;
  const active = () => ORDER.some(k => cfg()[k] !== undefined);
  function set(k, v){
    const t = cfg();
    if (k === 'guard') t.guard = +v;
    else if (v === 'off') delete t[k];
    else if (v === 'auto' && AUTO[k]) t[k] = 'auto';
    else if (v === 'keep') t[k] = C.staff[k] + C.pipeline[k];
    else if (typeof t[k] === 'number') t[k] = clamp(t[k] + +v, 0, 300);          // ±1 · ±5
  }
  /* P: 이번 달 이미 뽑은 사람까지 센 회사(사본)에서, k 직군이 몇 명 더 필요한가 */
  function need(P, k){
    const t = cfg()[k], have = P.staff[k] + P.pipeline[k];
    if (t === undefined) return 0;
    if (typeof t === 'number') return Math.max(0, t - have);
    const e = P.effects(), tf = P.tfx();
    if (k === 'cs'){
      const L = P.last, grow = L ? Math.max(0, L.newC - L.lost) : 0, S = csInfo(P);
      if (S.raw >= S.need && (S.crowd || S.ov > 0)) return 0;                    // 사람이 아니라 자리 · 관리가 문제
      const want = (P.customers + grow) / S.per;                                 // 다음 달에 늘어날 고객까지
      return want > 0.3 ? Math.max(0, Math.ceil((want - S.full) / Math.max(0.1, tf.mul.cs * S.prod))) : 0;
    }
    if (k === 'ops'){
      const add = pipeAll(P), hc = P.headcount + add;
      const over = hc - 10 - (have + tf.add.ops) * tf.mul.ops * 12 - (P.execs.coo ? 40 : 0) - e.opsBonus;
      return over > 0 ? Math.ceil(over / Math.max(1, 12 * tf.mul.ops - 1)) : 0;
    }
    if (k === 'design'){
      const dev = P.staff.dev + P.pipeline.dev;
      return dev >= 3 ? Math.max(0, Math.ceil(dev / 6) - have - Math.floor(tf.add.design)) : 0;
    }
    if (k === 'mkt'){
      const sp = P.totalSpend(e) / (P.execs.cmo ? 1.6 : 1) - 5e6; if (sp <= 0) return 0;
      return Math.max(0, Math.ceil(sp / (2.5e7 * P.productivity(e, tf)) / tf.mul.mkt - tf.add.mkt - have));
    }
    return 0;
  }
  const pipeAll = c => ROLE_KEYS.reduce((s, k) => s + c.pipeline[k], 0);
  /* 지금 「다음 달」을 누르면 누구를 뽑을지. stop: 다 못 뽑는 까닭 */
  function plan(c){
    const out = {list:[], fee:0, stop:'', key:'', short:0};
    if (!active() || c.over) return out;
    const P = Object.create(c);
    P.pipeline = Object.assign({}, c.pipeline); P.hiredThisMonth = c.hiredThisMonth; P.cash = c.cash;
    for (const k of ORDER){
      const n = need(P, k); let done = 0;
      while (done < n){
        const fee = ROLES[k].salary * c.salaryLevel * 0.5, a = ['hire', k, 1], im = actImpact(P, a);
        let stop = '', key = '';
        if (P.hireCapacity() < 1){ key = 'cap'; stop = '이번 달 채용 여력을 다 썼습니다'; }
        else if (P.headcount + pipeAll(P) + 1 > P.seats){ key = 'seat'; stop = `자리가 없습니다 (${P.headcount + pipeAll(P)}/${P.seats}석)`; }
        else if (P.cash < fee){ key = 'cash'; stop = '채용 수수료가 모자랍니다'; }
        else if (im && rwEff(P, im.up, im.burn) < guard()){ key = 'runway'; stop = `런웨이가 ${guard()}개월 밑으로 내려갑니다`; }
        if (key){ if (!out.key){ out.key = key; out.stop = stop; } out.short += n - done; break; }
        P.pipeline[k]++; P.hiredThisMonth++; P.cash -= fee; out.fee += fee; done++;
      }
      if (done) out.list.push([k, done]);
    }
    return out;
  }
  const txt = list => list.map(([k, n]) => `${ROLES[k].label} ${n}명`).join(' · ');
  /* 「다음 달」 직전에: 계획대로 채용하고, 소식에 실을 한 줄을 돌려준다 */
  function run(c){
    const p = plan(c), ok = []; let fee = 0;
    for (const [k, n] of p.list){
      const before = c.cash, r = act(c, ['hire', k, n]);
      if (!r.ok) break;
      Save.push(['hire', k, n], c); ok.push([k, n]); fee += before - c.cash;
    }
    const why = p.key, news = why && why !== cfg().why;
    cfg().why = why;
    return {hired:ok.length ? `자동 채용 — ${txt(ok)} (수수료 ${won(fee)})` : '', stopped:news ? `자동 채용을 멈췄습니다 — ${p.stop}` : ''};
  }
  /* 「사람」 지면의 표 */
  function section(c){
    if (c.over) return '';
    const t = cfg(), p = plan(c); let rows = '';
    for (const k of ORDER){
      const R = ROLES[k], v = t[k], fixed = typeof v === 'number', have = c.staff[k] + c.pipeline[k];
      const b = (m, l, on) => `<button class="${on ? 'on' : ''}" data-ui="ah:${k}:${m}" aria-pressed="${!!on}">${l}</button>`;
      rows += `<div class="ah-row"><span class="k">${ic(R.icon, 'sm')}${R.label}<small class="num dim">${have}명</small></span>
        <div class="seg">${b('off', '끔', v === undefined)}${AUTO[k] ? b('auto', '필요한 만큼', v === 'auto') : ''}${b('keep', '인원 유지', fixed)}</div>
        ${fixed ? `<span class="step"><button class="btn sm" data-ui="ah:${k}:-1" aria-label="${R.label} 목표 한 명 줄이기"${v < 1 ? ' disabled' : ''}>−</button><b class="num">${v}명</b><button class="btn sm" data-ui="ah:${k}:1" aria-label="${R.label} 목표 한 명 늘리기">+</button><button class="btn sm" data-ui="ah:${k}:5" aria-label="${R.label} 목표 다섯 명 늘리기">+5</button></span>`
          : `<span class="note">${v === 'auto' ? AUTO[k] : ''}</span>`}</div>`;
    }
    const res = !active() ? '켜 둔 직군이 없습니다. 고객지원의 「필요한 만큼」부터 켜 보세요.'
      : (p.list.length ? `다음 달로 넘기면 <b>${txt(p.list)}</b>을 뽑습니다 (수수료 ${won(p.fee)}).` : p.short ? '' : '지금은 더 뽑을 사람이 없습니다.')
        + (p.short ? ` <span class="bad">${p.short}명은 못 뽑습니다 — ${p.stop}.</span>` : '');
    return sec('자동 채용', `<div class="ah">${rows}</div>
      <div class="ah-foot"><span class="k">런웨이가 이보다 짧아지면 멈춤</span><div class="seg">${GUARDS.map(g => `<button class="${guard() === g ? 'on' : ''}" data-ui="ah:guard:${g}" aria-pressed="${guard() === g}">${g}개월</button>`).join('')}</div></div>
      <p class="hint ah-res">${ic('user', 'sm')} ${res}</p>`, '모자랄 때만 뽑고, 내보내지는 않습니다');
  }
  return {set, plan, run, section, active, cfg, AUTO};
})();
