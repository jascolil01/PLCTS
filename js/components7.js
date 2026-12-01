'use strict';
/* Motor starters: star-delta timer, 6-lead (wye-delta) motor, two-speed motor, fan load */

/* ---------------- Star-delta timing relay (changeover: 15-16 NC timed open, 15-18 NO timed close) ---------------- */
TYPES.tdr = {
  size: () => ({ w: 90, h: 150 }),
  terms: () => [['A1', 16, 0, 'up'], ['15', 52, 0, 'up'], ['A2', 16, 150, 'down'], ['16', 52, 150, 'down'], ['18', 78, 150, 'down']],
  init(c) { c.en = false; c.acc = 0; },
  preset: (c) => c.f.badSet ? (c.badVal || 60) : (c.preset || 5),
  timed(c) { return c.en && c.acc >= this.preset(c); },
  contacts(c, E, R) {
    const t = this.timed(c);
    const add = (a, b) => E.push(R ? { k: 'R', a: P(c, a), b: P(c, b), r: 0.1 } : { k: 'S', a: P(c, a), b: P(c, b) });
    if ((!t || c.f.weld16) && !c.f.c16) add('15', '16');
    if (t && !c.f.c18) add('15', '18');
  },
  elements(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: 6000 }); this.contacts(c, E); },
  ohms(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: 2500 }); this.contacts(c, E, true); },
  settle(c, s) {
    const en = !c.f.coilOpen && s.vac(P(c, 'A1'), P(c, 'A2')) > 90;
    const was = this.timed(c);
    if (en !== c.en) { c.en = en; if (!en) c.acc = 0; return true; }
    return was !== this.timed(c);
  },
  update(c, s, dt) { if (c.en) c.acc += dt; },
  render(c, g) {
    box(g, 90, 150, '#eceff1', '#607d8b');
    txt(g, 45, 20, c.label, 'tiny-dark'); txt(g, 45, 32, 'STAR-DELTA TIMER', 'tiny-dark');
    el('circle', { cx: 45, cy: 64, r: 18, fill: '#fff', stroke: '#333' }, g);
    c._dial = el('line', { x1: 45, y1: 64, x2: 45, y2: 48, stroke: '#c62828', 'stroke-width': 3 }, g);
    c._set = txt(g, 45, 96, '', 'tiny-dark');
    c._l1 = led(g, 28, 114); c._l2 = led(g, 62, 114); txt(g, 28, 128, 'ON', 'tiny-dark'); txt(g, 62, 128, 'Δ', 'tiny-dark');
    txt(g, 45, 142, '15-16 Y · 15-18 Δ', 'tiny-dark');
  },
  refresh(c) { const p = this.preset(c); c._dial.setAttribute('transform', `rotate(${-135 + Math.min(60, p) * 4.5} 45 64)`); c._set.textContent = `SET ${p} s`; setLed(c._l1, c.en); setLed(c._l2, this.timed(c), '#ffd600'); },
  inspect: (c) => `${c.label}: star-delta timing relay, 120 VAC coil (A1-A2). When energized, 15-16 (star) stays closed for the set time, then opens, and 15-18 (delta) closes. Dial set to ${TYPES.tdr.preset(c)} s (the print says ${c.preset || 5} s). ON LED ${c.en ? 'lit' : 'off'}, Δ LED ${TYPES.tdr.timed(c) ? 'lit' : 'off'}.`,
  menu: (c, app) => [{ label: `Set the dial to ${c.preset || 5} s (per the print)`, repair: true, run: () => { const w = c.f.badSet; c.f.badSet = false; app.say(w ? `You set the timer to ${c.preset || 5} s — the motor should reach speed in star, then switch to delta.` : 'It was already set correctly.'); } }],
  part: 'star-delta timer', cost: 145,
};

/* ---------------- 6-lead motor for wye-delta starting ---------------- */
TYPES.motor6 = {
  size: () => ({ w: 200, h: 130 }),
  terms: () => [1, 2, 3, 4, 5, 6].map((n, i) => ['T' + n, 22 + i * 31, 0, 'up']),
  init(c) { c.temp = 0; c.state = 'off'; c.mode = 'off'; c.I = [0, 0, 0]; c.rot = 0; c.shake = 0; c.dir = 1; c.speed = 0; c.starT = 0; },
  Rw: 60,
  vw(c, s) { return [1, 2, 3].map(k => s.vac(P(c, 'T' + k), P(c, 'T' + (k + 3)))); },
  elements(c, E, s) {
    for (let k = 1; k <= 3; k++) {
      if (c.f['open' + k]) continue;
      let r = this.Rw;
      if (s && s.clampMode) { const v = s.vac(P(c, 'T' + k), P(c, 'T' + (k + 3))), I = c.I[k - 1]; r = I > 0.01 && v > 1 ? v / I : 1e6; }
      E.push({ k: 'R', a: P(c, 'T' + k), b: P(c, 'T' + (k + 3)), r });
    }
    if (c.f.gndT4) E.push({ k: 'R', a: P(c, 'T4'), b: 'GND', r: 0.3 });
    if (c.f.wet) E.push({ k: 'R', a: P(c, 'T1'), b: 'GND', r: 2e5 });
  },
  ohms(c, E) {
    for (let k = 1; k <= 3; k++) if (!c.f['open' + k]) E.push({ k: 'R', a: P(c, 'T' + k), b: P(c, 'T' + (k + 3)), r: 0.62 + k * 0.01 });
    if (c.f.gndT4) E.push({ k: 'R', a: P(c, 'T4'), b: 'GND', r: 0.3 });
    if (c.f.wet) E.push({ k: 'R', a: P(c, 'T1'), b: 'GND', r: 2e5 });
  },
  settle(c, s) {
    const w = this.vw(c, s);
    const live = w.map((v, k) => !c.f['open' + (k + 1)] && v > 150);
    const ld = c.load && s.c[c.load];
    const jam = ld && ld.f.jam;
    let st = 'off', mode = 'off';
    if (live.every(Boolean) && w.every(v => v > 400) && !jam) { st = 'run'; mode = 'delta'; }
    else if (live.every(Boolean) && w.every(v => v > 200 && v < 340) && !jam) { st = 'run'; mode = 'star'; }
    else if (live.filter(Boolean).length >= 2 && w.filter((v, k) => live[k]).every(v => v > 400) && !jam) { st = 'run'; mode = 'delta'; } // open-delta: runs, unbalanced
    else if (live.some(Boolean)) st = 'hum';
    if (st === 'run') {
      const ph = (k) => { const a = s.ac.v(P(c, 'T' + k)), b = s.ac.v(P(c, 'T' + (k + 3))); return Math.atan2(a[1] - b[1], a[0] - b[0]); };
      c.dir = Math.sin(ph(1) - ph(2)) >= 0 ? 1 : -1;
    }
    c.state = st; c.mode = mode;
    const F = c.FLA, sq = Math.sqrt(3), bear = c.f.bearing ? 1.9 : 1;
    if (st === 'run' && mode === 'delta') {
      const open = live.filter(x => !x).length;
      c.I = live.map(x => x ? F * 0.86 / sq * bear * (open ? 1.45 : 1) : 0);
      c.speed = 1;
    } else if (st === 'run') {
      const k = c.starT < (c.accel || 6) ? 0.45 : 0.95;
      c.I = [0, 1, 2].map(() => F * k * bear);
      c.speed = c.starT < (c.accel || 6) ? 0.55 + 0.05 * c.starT : 0.86;
    } else if (st === 'hum') {
      c.I = w.map((v, k) => live[k] ? (v / 277) * 2 * F : 0);
      c.speed = 0;
    } else { c.I = [0, 0, 0]; c.speed = 0; }
    return false;
  },
  update(c, s, dt) {
    if (c.f.wet && c.state === 'run' && c.mode === 'delta') { c.f.wet = false; c.f.gndT4 = true; s.event('💥 The damp winding flashed over to the frame!'); }
    c.starT = c.state === 'run' && c.mode === 'star' ? c.starT + dt : 0;
    if (c.state === 'run') c.rot = (c.rot + dt * 900 * c.dir * (c.speed || 1)) % 360;
    const heating = c.state === 'hum' || (c.mode === 'star' && c.starT > (c.accel || 6)) || c.f.bearing;
    c.temp = Math.max(0, Math.min(1.2, c.temp + dt * (heating ? 1 / 40 : c.state === 'run' ? -1 / 80 : -1 / 30)));
    c.shake = c.state === 'hum' ? (c.shake + 1) % 4 : 0;
  },
  render(c, g) {
    c._body = el('g', {}, g);
    const b = c._body;
    el('rect', { x: 10, y: 12, width: 180, height: 26, rx: 3, fill: '#546e7a', stroke: '#263238' }, b);
    el('rect', { x: 0, y: 38, width: 166, height: 82, rx: 10, fill: '#1565c0', stroke: '#0d47a1', 'stroke-width': 2 }, b);
    for (let i = 0; i < 6; i++) el('line', { x1: 10, y1: 48 + i * 12, x2: 156, y2: 48 + i * 12, stroke: '#0d47a1', 'stroke-width': 3 }, b);
    el('rect', { x: 166, y: 72, width: 30, height: 12, fill: '#90a4ae' }, b);
    el('rect', { x: 30, y: 84, width: 104, height: 26, fill: '#eceff1' }, b);
    txt(b, 82, 95, `${c.hp} HP 480V Δ · 6 leads`, 'tiny-dark');
    txt(b, 82, 105, `FLA ${c.FLA} A · Y-Δ start`, 'tiny-dark');
    txt(g, 100, 150, c.label, 'plbl');
    c._hum = txt(g, 100, 166, '', 'warn-txt');
  },
  refresh(c) {
    c._body.setAttribute('transform', c.state === 'hum' ? `translate(${[0, 1.5, 0, -1.5][c.shake]},0)` : '');
    c._hum.textContent = c.state === 'hum' ? '♪ loud hum — not turning' : c.state === 'run' ? (c.mode === 'star' ? `running in STAR (${c.starT > (c.accel || 6) ? 'labouring' : 'accelerating'})` : 'running in DELTA') + (c.dir < 0 ? ' ⟲ REVERSE' : '') : '';
  },
  inspect: (c) => `${c.label}: ${c.hp} HP, 480 V delta-run motor with 6 leads (T1-T4, T2-T5, T3-T6 are the three windings). FLA ${c.FLA} A. ` +
    (c.state === 'run' ? `Running in ${c.mode.toUpperCase()}.` : c.state === 'hum' ? 'Humming loudly, shaft not turning!' : 'Stopped.') +
    (c.temp > 0.5 ? ' The frame is very hot.' : '') + (c.f.bearing ? ' The bearings growl.' : '') + (c.f.wet ? ' Condensation is dripping inside the terminal box.' : '') +
    ' Star (wye) start: T4-T5-T6 tied together by KS. Delta run: KD connects T6-L1, T4-L2, T5-L3.',
  part: 'motor (25 HP, 6-lead)', cost: 2600,
};

/* ---------------- Two-speed, two-winding motor ---------------- */
TYPES.motor2s = {
  size: () => ({ w: 200, h: 130 }),
  terms: () => [['T1', 22, 0, 'up'], ['T2', 50, 0, 'up'], ['T3', 78, 0, 'up'], ['T11', 118, 0, 'up'], ['T12', 148, 0, 'up'], ['T13', 178, 0, 'up']],
  init(c) { c.temp = 0; c.state = 'off'; c.I = [0, 0, 0]; c.I2 = [0, 0, 0]; c.rot = 0; c.shake = 0; c.dir = 1; c.speed = 0; c.gear = 0; },
  W: [['T1', 'T2', 'T3', '_n1'], ['T11', 'T12', 'T13', '_n2']],
  elements(c, E, s) {
    this.W.forEach((w, j) => [0, 1, 2].forEach(k => {
      if (c.f['open' + (j * 10 + k + 1)]) return;
      let r = 35;
      if (s && s.clampMode) { const v = s.vac(P(c, w[k]), P(c, w[3])), I = (j ? c.I2 : c.I)[k]; r = I > 0.01 && v > 1 ? v / I : 1e6; }
      E.push({ k: 'R', a: P(c, w[k]), b: P(c, w[3]), r });
    }));
  },
  ohms(c, E) { this.W.forEach((w, j) => [0, 1, 2].forEach(k => { if (!c.f['open' + (j * 10 + k + 1)]) E.push({ k: 'R', a: P(c, w[k]), b: P(c, w[3]), r: j ? 1.4 : 3.1 }); })); },
  settle(c, s) {
    const vv = this.W.map(w => [0, 1, 2].map(k => s.vac(P(c, w[k]), P(c, w[3]))));
    const ok = vv.map((v, j) => v.every((x, k) => x > 220 && !c.f['open' + (j * 10 + k + 1)]));
    const any = vv.map((v, j) => v.some((x, k) => x > 100 && !c.f['open' + (j * 10 + k + 1)]));
    const ld = c.load && s.c[c.load], jam = ld && ld.f.jam;
    let st = 'off', gear = 0;
    if (any[0] && any[1]) st = 'hum';
    else if (ok[0] && !jam) { st = 'run'; gear = c.f.crossed ? 2 : 1; }
    else if (ok[1] && !jam) { st = 'run'; gear = c.f.crossed ? 1 : 2; }
    else if (any[0] || any[1]) st = 'hum';
    const wi = any[1] && !any[0] ? 1 : 0;
    if (st === 'run') {
      const w = this.W[wi];
      const ph = (k) => { const a = s.ac.v(P(c, w[k])), n = s.ac.v(P(c, w[3])); return Math.atan2(a[1] - n[1], a[0] - n[0]); };
      c.dir = Math.sin(ph(0) - ph(1)) >= 0 ? 1 : -1;
    }
    c.state = st; c.gear = gear; c.speed = gear === 2 ? 1 : gear === 1 ? 0.5 : 0;
    const b = c.f.bearing ? 2.6 : 1;
    const fla = [c.FLA1, c.FLA2];
    const cur = (j) => {
      if (st === 'run' && wi === j) return [0.86, 0.87, 0.85].map(k => fla[j] * k * b * (gear === (j ? 1 : 2) ? 1.6 : 1));
      if (st === 'hum' && any[j]) return vv[j].map((x, k) => c.f['open' + (j * 10 + k + 1)] ? 0 : x / 35 * 5.5);
      return [0, 0, 0];
    };
    c.I = cur(0); c.I2 = cur(1);
    return false;
  },
  update(c, s, dt) {
    if (c.state === 'run') c.rot = (c.rot + dt * 900 * c.dir * c.speed) % 360;
    c.temp = Math.max(0, Math.min(1.2, c.temp + dt * (c.state === 'hum' || c.f.bearing ? 1 / 30 : -1 / 60)));
    c.shake = c.state === 'hum' ? (c.shake + 1) % 4 : 0;
  },
  render(c, g) {
    c._body = el('g', {}, g);
    const b = c._body;
    el('rect', { x: 10, y: 12, width: 180, height: 26, rx: 3, fill: '#546e7a', stroke: '#263238' }, b);
    el('rect', { x: 0, y: 38, width: 166, height: 82, rx: 10, fill: '#2e7d32', stroke: '#1b5e20', 'stroke-width': 2 }, b);
    for (let i = 0; i < 6; i++) el('line', { x1: 10, y1: 48 + i * 12, x2: 156, y2: 48 + i * 12, stroke: '#1b5e20', 'stroke-width': 3 }, b);
    el('rect', { x: 166, y: 72, width: 30, height: 12, fill: '#90a4ae' }, b);
    el('rect', { x: 26, y: 84, width: 112, height: 26, fill: '#eceff1' }, b);
    txt(b, 82, 95, `2-SPEED 2-WINDING 480V`, 'tiny-dark');
    txt(b, 82, 105, `LOW ${c.FLA1} A · HIGH ${c.FLA2} A`, 'tiny-dark');
    txt(g, 100, 150, c.label, 'plbl');
    c._hum = txt(g, 100, 166, '', 'warn-txt');
  },
  refresh(c) {
    c._body.setAttribute('transform', c.state === 'hum' ? `translate(${[0, 1.5, 0, -1.5][c.shake]},0)` : '');
    c._hum.textContent = c.state === 'hum' ? '♪ loud hum — not turning' : c.state === 'run' ? `running ${c.gear === 2 ? 'HIGH (1800 rpm)' : 'LOW (900 rpm)'}${c.dir < 0 ? ' ⟲ REVERSE' : ''}` : '';
  },
  inspect: (c) => `${c.label}: two-speed, two-winding motor. LOW winding T1-T2-T3 (${c.FLA1} A), HIGH winding T11-T12-T13 (${c.FLA2} A). ` +
    (c.state === 'run' ? `Running ${c.gear === 2 ? 'HIGH' : 'LOW'} speed${c.dir < 0 ? ', shaft turning BACKWARDS' : ''}.` : c.state === 'hum' ? 'Humming loudly, not turning!' : 'Stopped.') +
    (c.f.crossed ? ' The lead tags in the terminal box are mixed up: the LOW and HIGH leads look like they were swapped when the motor was reconnected.' : '') + (c.f.bearing ? ' Bearing noise, frame hot.' : ''),
  menu: (c, app) => [
    { label: 'Re-land motor leads per the nameplate (LOW → T1-T3, HIGH → T11-T13)', repair: true, run: () => { const w = c.f.crossed; c.f.crossed = false; app.say(w ? 'You re-land the leads: the LOW winding goes to the LOW contactor, the HIGH winding to the HIGH contactor.' : 'The leads were already landed correctly.'); } },
    { label: 'Swap two HIGH-speed leads (T11 ↔ T13) at the motor', repair: true, run: () => { app.sim.swapLeads('MTR.T11', 'MTR.T13'); app.buildScene(); app.say('You swap T11 and T13 in the terminal box — that reverses the HIGH-speed rotation.'); } },
    { label: 'Swap two LOW-speed leads (T1 ↔ T3) at the motor', repair: true, run: () => { app.sim.swapLeads('MTR.T1', 'MTR.T3'); app.buildScene(); app.say('You swap T1 and T3 in the terminal box — that reverses the LOW-speed rotation.'); } }],
  part: 'two-speed motor', cost: 1850,
};

/* ---------------- Fan (mechanical load) ---------------- */
TYPES.fan = {
  size: () => ({ w: 220, h: 150 }), terms: () => [],
  init(c) { c.ang = 0; c.flow = 0; },
  elements() { }, ohms() { },
  update(c, s, dt) {
    const m = s.c[c.motor];
    const sp = m && m.state === 'run' ? m.speed * (m.dir || 1) : 0;
    c.flow += (Math.abs(sp) * (sp < 0 ? 0.35 : 1) * (c.f.belt ? 0 : 1) - c.flow) * Math.min(1, dt * 1.5);
    if (!c.f.belt) c.ang = (c.ang + sp * dt * 700) % 360;
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 220, height: 120, rx: 10, fill: '#78909c', stroke: '#37474f', 'stroke-width': 2 }, g);
    el('circle', { cx: 110, cy: 60, r: 50, fill: '#263238' }, g);
    c._bl = el('g', { transform: 'translate(110,60)' }, g);
    for (let a = 0; a < 360; a += 60) el('path', { d: 'M0 0 L40 -10 Q46 0 40 10 Z', fill: '#b0bec5', transform: `rotate(${a})` }, c._bl);
    c._fl = txt(g, 110, 136, '', 'warn-txt');
    txt(g, 110, 150, c.label, 'plbl');
  },
  refresh(c) { c._bl.setAttribute('transform', `translate(110,60) rotate(${c.ang})`); c._fl.textContent = c.flow > 0.05 ? `airflow ${Math.round(c.flow * 100)} %` : 'no airflow'; },
  inspect: (c) => `${c.label}: ${c.f.belt ? 'the drive belt is thrown — the motor spins but the fan wheel is not turning.' : c.f.jam ? 'the fan wheel is jammed against the housing.' : 'wheel and housing look normal.'} Airflow ${Math.round(c.flow * 100)} %.`,
  menu: (c) => [{ label: 'Replace / re-tension the fan belt', repair: true, run: () => { c.f.belt = false; } }, { label: 'Free the jammed wheel', repair: true, run: () => { c.f.jam = false; } }],
};
