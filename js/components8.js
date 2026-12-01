'use strict';
/* HVAC/R: 240 V single-phase disconnect, thermostat, dual run capacitor, PSC compressor & fan motors,
   refrigerant pressure switches, refrigeration circuit model, air filter */
const XC = (uf) => 1e6 / (2 * Math.PI * 60 * uf); // capacitive reactance used as an impedance

/* ---------------- 240 V single-phase disconnect ---------------- */
TYPES.disc1 = Object.assign({}, TYPES.disconnect, {
  terms: () => [['L1', 40, 0, 'up'], ['L2', 110, 0, 'up'], ['T1', 40, 170, 'down'], ['T2', 110, 170, 'down']],
  elements(c, E) {
    E.push({ k: 'V', a: P(c, 'L1'), b: 'GND', ac: polar(120, 0) }, { k: 'V', a: P(c, 'L2'), b: 'GND', ac: polar(120, 180) });
    if (c.on) for (let i = 1; i <= 2; i++) if (!c.f['pole' + i]) E.push({ k: 'S', a: P(c, 'L' + i), b: P(c, 'T' + i) });
  },
  ohms(c, E) {
    for (let i = 1; i <= 2; i++) { E.push({ k: 'R', a: P(c, 'L' + i), b: 'GND', r: 0.08 }); if (c.on && !c.f['pole' + i]) E.push({ k: 'S', a: P(c, 'L' + i), b: P(c, 'T' + i) }); }
  },
  inspect: (c) => `${c.label}: 60 A, 240 V single-phase fused disconnect. Handle is ${c.on ? 'ON' : 'OFF'}${c.locked ? ', locked & tagged' : ''}. L1 and L2 are each 120 V to ground, 240 V between them. The line side stays live with the handle OFF.`,
});

/* ---------------- Dual run capacitor (HERM / FAN / C) ---------------- */
TYPES.dcap = {
  size: () => ({ w: 90, h: 120 }),
  terms: () => [['HERM', 18, 0, 'up'], ['C', 45, 0, 'up'], ['FAN', 72, 0, 'up']],
  init() { },
  uf(c) { return [c.f.hermOpen ? 0 : c.f.weak ? 18 : 35, c.f.fanOpen ? 0 : c.f.wrongSize ? 2 : 5]; },
  elements(c, E) {
    const [h, f] = this.uf(c);
    if (h) E.push({ k: 'R', a: P(c, 'HERM'), b: P(c, 'C'), r: XC(h) });
    if (f) E.push({ k: 'R', a: P(c, 'FAN'), b: P(c, 'C'), r: XC(f) });
  },
  ohms() { },
  capAt(c, a, b) {
    const pair = [a, b].map(t => t.split('.')[1]).sort().join('-');
    const [h, f] = this.uf(c);
    if (pair === 'C-HERM') return h; if (pair === 'C-FAN') return f; if (pair === 'FAN-HERM') return h && f ? h * f / (h + f) : 0;
    return null;
  },
  render(c, g) {
    el('rect', { x: 10, y: 14, width: 70, height: 100, rx: 30, fill: '#b0bec5', stroke: '#455a64', 'stroke-width': 2 }, g);
    c._top = el('ellipse', { cx: 45, cy: 18, rx: 34, ry: 9, fill: '#cfd8dc', stroke: '#455a64' }, g);
    txt(g, 45, 62, '35+5 µF', 'tiny-dark'); txt(g, 45, 74, '440 VAC', 'tiny-dark');
    txt(g, 45, 134, c.label, 'plbl');
  },
  refresh(c) { c._top.setAttribute('ry', c.f.bulged ? 14 : 9); },
  inspect: (c) => `${c.label}: dual run capacitor, rated 35 µF (HERM-C) + 5 µF (FAN-C) ±6 %, 440 VAC.${c.f.bulged || c.f.hermOpen ? ' The top is domed up — the capacitor has overheated.' : ' The top is flat.'}${c.f.wrongSize ? ' The label says 35 + 2 µF — not what the fan motor nameplate calls for (5 µF).' : ''} Discharge it, then test it with the meter's µF range.`,
  part: 'dual run capacitor', cost: 38,
};

/* ---------------- Single-phase PSC compressor (C / R / S) ---------------- */
TYPES.cmpr = {
  size: () => ({ w: 150, h: 170 }),
  terms: () => [['C', 40, 0, 'up'], ['R', 75, 0, 'up'], ['S', 110, 0, 'up']],
  init(c) { c.state = 'off'; c.I = [0, 0, 0]; c.iol = 0; c.iolOpen = false; c.shake = 0; c.speed = 0; c.dir = 1; c.temp = 0; },
  elements(c, E, s) {
    if (c.f.gnd) E.push({ k: 'R', a: P(c, 'C'), b: 'GND', r: 0.5 });
    if (c.iolOpen) return;
    if (s && s.clampMode) { const v = s.vac(P(c, 'C'), P(c, 'R')); if (c.I[0] > 0.01 && v > 1) E.push({ k: 'R', a: P(c, 'C'), b: P(c, 'R'), r: v / c.I[0] }); return; }
    if (!c.f.runOpen) E.push({ k: 'R', a: P(c, 'C'), b: P(c, 'R'), r: 20 });
    if (!c.f.startOpen) E.push({ k: 'R', a: P(c, 'C'), b: P(c, 'S'), r: 30 });
  },
  ohms(c, E) {
    if (c.f.gnd) E.push({ k: 'R', a: P(c, 'C'), b: 'GND', r: 0.5 });
    if (!c.iolOpen) {
      if (!c.f.runOpen) E.push({ k: 'R', a: P(c, 'C'), b: P(c, '_i'), r: 0.05 }, { k: 'R', a: P(c, '_i'), b: P(c, 'R'), r: 1.8 });
      if (!c.f.startOpen) E.push({ k: 'R', a: P(c, '_i'), b: P(c, 'S'), r: 3.9 });
    } else {
      if (!c.f.runOpen && !c.f.startOpen) E.push({ k: 'R', a: P(c, 'R'), b: P(c, 'S'), r: 5.7 });
    }
  },
  settle(c, s) {
    const vr = s.vac(P(c, 'C'), P(c, 'R')), vs = s.vac(P(c, 'C'), P(c, 'S'));
    const rf = c.refrig && s.c[c.refrig];
    let st = 'off';
    if (!c.iolOpen && !c.f.runOpen && vr > 150) st = (vs > 40 && !c.f.startOpen && !c.f.locked && vr > 190) ? 'run' : 'hum';
    c.state = st; c.speed = st === 'run' ? 1 : 0;
    const head = rf ? rf.Pd / 330 : 1, lc = rf && rf.f.lowCharge ? 0.72 : 1;
    c.I = st === 'run' ? [c.RLA * (0.55 + 0.45 * head) * lc * (vr < 225 ? 1.38 : 1), 0, 0] : st === 'hum' ? [c.LRA * vr / 240, 0, 0] : [0, 0, 0];
    return false;
  },
  update(c, s, dt) {
    const over = c.state === 'hum' ? 1 / 6 : c.state === 'run' && c.I[0] > c.RLA * 1.3 ? 1 / 20 : 0;
    if (over) c.iol = Math.min(1.2, c.iol + dt * over); else c.iol = Math.max(0, c.iol - dt / 18);
    if (!c.iolOpen && c.iol >= 1) { c.iolOpen = true; s.event(`${c.label}: internal overload opened — compressor shell is very hot`); }
    if (c.iolOpen && c.iol < 0.3) { c.iolOpen = false; s.event(`${c.label}: internal overload reset (cooled down)`); }
    c.temp = c.iol;
    c.shake = c.state === 'hum' ? (c.shake + 1) % 4 : 0;
  },
  temp: (c) => 30 + (c.state === 'run' ? 35 : 0) + c.iol * 70,
  render(c, g) {
    c._b = el('g', {}, g);
    el('rect', { x: 15, y: 20, width: 120, height: 140, rx: 50, fill: '#263238', stroke: '#111', 'stroke-width': 2 }, c._b);
    el('rect', { x: 30, y: 0, width: 90, height: 26, rx: 4, fill: '#455a64' }, c._b);
    txt(c._b, 75, 90, 'COMPRESSOR', 'clbl tiny'); txt(c._b, 75, 104, `RLA ${c.RLA} · LRA ${c.LRA}`, 'clbl tiny');
    txt(g, 75, 182, c.label, 'plbl');
    c._st = txt(g, 75, 198, '', 'warn-txt');
  },
  refresh(c) { c._b.setAttribute('transform', c.state === 'hum' ? `translate(${[0, 1.5, 0, -1.5][c.shake]},0)` : ''); c._st.textContent = c.state === 'hum' ? '♪ humming — not starting' : c.state === 'run' ? 'running' : c.iolOpen ? 'hot — internal overload open' : ''; },
  inspect: (c) => `${c.label}: hermetic single-phase compressor (PSC), 240 V, RLA ${c.RLA} A, LRA ${c.LRA} A. Terminals C (common), R (run), S (start). ` +
    (c.state === 'run' ? 'Running.' : c.state === 'hum' ? 'Humming loudly, not starting — drawing locked-rotor current!' : c.iolOpen ? 'Off. The shell is too hot to touch — the internal overload is open; it resets on its own as it cools.' : 'Off.') +
    ' Good windings: C-R ≈ 1.8 Ω, C-S ≈ 3.9 Ω, R-S ≈ 5.7 Ω (= C-R + C-S).' + (c.f.locked ? ' Mechanically it sounds seized.' : ''),
  part: 'compressor', cost: 1450,
};

/* ---------------- PSC fan motor (condenser fan / blower) ---------------- */
TYPES.psc = {
  size: (c) => ({ w: 170, h: 140 }),
  terms: (c) => c.intCap ? [['COM', 50, 0, 'up'], ['RUN', 110, 0, 'up']] : [['COM', 40, 0, 'up'], ['RUN', 85, 0, 'up'], ['START', 130, 0, 'up']],
  init(c) { c.state = 'off'; c.I = [0, 0, 0]; c.speed = 0; c.ang = 0; c.temp = 0; c.shake = 0; c.dir = 1; },
  elements(c, E, s) {
    if (s && s.clampMode) { const v = s.vac(P(c, 'COM'), P(c, 'RUN')); if (c.I[0] > 0.01 && v > 1) E.push({ k: 'R', a: P(c, 'COM'), b: P(c, 'RUN'), r: v / c.I[0] }); return; }
    if (!c.f.open) E.push({ k: 'R', a: P(c, 'COM'), b: P(c, 'RUN'), r: 160 });
    if (!c.intCap) E.push({ k: 'R', a: P(c, 'COM'), b: P(c, 'START'), r: 200 });
  },
  ohms(c, E) {
    if (!c.f.open) E.push({ k: 'R', a: P(c, 'COM'), b: P(c, 'RUN'), r: 12.5 });
    if (!c.intCap) E.push({ k: 'R', a: P(c, 'COM'), b: P(c, 'START'), r: 21 });
  },
  settle(c, s) {
    const vr = s.vac(P(c, 'COM'), P(c, 'RUN'));
    const vs = c.intCap ? (c.f.capBad ? 0 : 66) : s.vac(P(c, 'COM'), P(c, 'START'));
    let st = 'off', sp = 0;
    if (!c.f.open && vr > 150) {
      if (c.f.seized) st = 'hum';
      else if (vs > 55) { st = 'run'; sp = 1; }
      else if (vs > 25) { st = 'run'; sp = 0.55; }
      else st = 'hum';
    }
    c.state = st; c.speed = sp;
    c.I = st === 'run' ? [c.FLA * (sp < 1 ? 1.25 : 1), 0, 0] : st === 'hum' ? [c.FLA * 3.2, 0, 0] : [0, 0, 0];
    return false;
  },
  update(c, s, dt) {
    c.ang = (c.ang + c.speed * dt * 900) % 360;
    c.temp = Math.max(0, Math.min(1.2, c.temp + dt * (c.state === 'hum' ? 1 / 12 : c.speed > 0 && c.speed < 1 ? 1 / 60 : -1 / 30)));
    c.shake = c.state === 'hum' ? (c.shake + 1) % 4 : 0;
  },
  temp: (c) => 30 + (c.state === 'run' ? 18 : 0) + c.temp * 70,
  render(c, g) {
    el('rect', { x: 0, y: 10, width: 170, height: 110, rx: 10, fill: '#546e7a', stroke: '#263238', 'stroke-width': 2 }, g);
    el('circle', { cx: 85, cy: 65, r: 44, fill: '#263238' }, g);
    c._bl = el('g', { transform: 'translate(85,65)' }, g);
    for (let a = 0; a < 360; a += 90) el('path', { d: 'M0 0 L36 -9 Q41 0 36 9 Z', fill: '#90a4ae', transform: `rotate(${a})` }, c._bl);
    txt(g, 85, 136, c.label, 'plbl'); c._st = txt(g, 85, 152, '', 'warn-txt');
  },
  refresh(c) { c._bl.setAttribute('transform', `translate(85,65) rotate(${c.ang})${c.state === 'hum' ? ` translate(${[0, 1, 0, -1][c.shake]},0)` : ''}`); c._st.textContent = c.state === 'hum' ? '♪ humming, not turning' : c.state === 'run' && c.speed < 1 ? 'turning slowly' : ''; },
  inspect: (c) => `${c.label}: ${c.hp || '1/4'} HP PSC motor, 240 V, FLA ${c.FLA} A.${c.intCap ? ' (Run capacitor mounted on the motor.)' : ' Leads: COM (black), RUN (purple → line), START (brown → capacitor FAN terminal).'} ` +
    (c.state === 'run' ? (c.speed < 1 ? 'Turning, but slowly — well below normal speed.' : 'Running normally.') : c.state === 'hum' ? 'Humming, shaft not turning.' : 'Stopped.') +
    (c.f.seized ? ' The shaft won\'t turn by hand — seized bearings.' : '') + (c.temp > 0.5 ? ' Very hot to the touch.' : ''),
  part: 'fan motor', cost: 180,
};

/* ---------------- Refrigeration circuit (pressures, airflow) ---------------- */
TYPES.refrig = {
  size: () => ({ w: 200, h: 220 }), terms: () => [],
  init(c) { c.Pd = 300; c.Ps = 300; c.ice = 0; },
  elements() { }, ohms() { },
  update(c, s, dt) {
    const cmp = s.c[c.cmp], ofm = s.c[c.ofm], blw = s.c[c.blw], flt = s.c[c.filter];
    const run = cmp && cmp.state === 'run';
    const condAir = ofm && ofm.state === 'run' ? ofm.speed : 0;
    const evapAir = (blw && blw.state === 'run' ? 1 : 0) * (flt && flt.f.dirty ? 0.35 : 1);
    c.condAir = condAir; c.evapAir = evapAir;
    let pd = 300, ps = 300;
    if (run) {
      pd = 330 + (1 - condAir) * 300 + (c.f.dirtyCoil ? 290 : 0) - (c.f.lowCharge ? 90 : 0);
      ps = 118 - (c.f.lowCharge ? 72 : 0) - (evapAir < 0.6 ? 25 + 50 * c.ice : 0);
    }
    c.ice = Math.max(0, Math.min(1, c.ice + dt * (run && evapAir < 0.6 ? 1 / 25 : -1 / 40)));
    const k = Math.min(1, dt / (run ? 3 : 6));
    c.Pd += (pd - c.Pd) * k; c.Ps += (ps - c.Ps) * k;
  },
  temp: (c) => 30 + Math.max(0, (c.Pd - 300) / 8),
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 200, height: 160, rx: 6, fill: '#90a4ae', stroke: '#37474f', 'stroke-width': 2 }, g);
    for (let i = 0; i < 14; i++) el('line', { x1: 10 + i * 13.5, y1: 8, x2: 10 + i * 13.5, y2: 152, stroke: '#607d8b', 'stroke-width': 2 }, g);
    c._dirt = el('rect', { x: 0, y: 0, width: 200, height: 160, rx: 6, fill: '#6d4c41', opacity: 0 }, g);
    txt(g, 100, 84, 'CONDENSER COIL', 'clbl tiny');
    const gauge = (x, col, lab) => { const gg = el('g', { transform: `translate(${x},190)` }, g); el('circle', { r: 22, fill: '#fff', stroke: col, 'stroke-width': 4 }, gg); const n = el('line', { x1: 0, y1: 0, x2: 0, y2: -17, stroke: '#c62828', 'stroke-width': 2 }, gg); txt(gg, 0, 36, lab, 'tiny-dark'); const v = txt(gg, 0, 12, '', 'tiny-dark'); return [n, v]; };
    c._lo = gauge(55, '#1565c0', 'SUCTION'); c._hi = gauge(145, '#c62828', 'HEAD');
    txt(g, 100, 236, c.label, 'plbl');
  },
  refresh(c) {
    c._dirt.setAttribute('opacity', c.f.dirtyCoil ? 0.55 : 0);
    const set = ([n, v], p, max) => { n.setAttribute('transform', `rotate(${-130 + 260 * Math.min(1, p / max)})`); v.textContent = Math.round(p); };
    set(c._lo, c.Ps, 300); set(c._hi, c.Pd, 700);
  },
  inspect: (c) => `${c.label} (R-410A): gauges read suction ${Math.round(c.Ps)} psig, head ${Math.round(c.Pd)} psig. Normal running on a 95 °F day ≈ 118 / 330 psig; off and equalized ≈ 300 / 300.` +
    (c.f.dirtyCoil ? ' The condenser coil fins are matted with cottonwood fluff and grass clippings.' : ' Coil fins look clean.') +
    (c.f.lowCharge ? ' There\'s an oily spot on a brazed joint near the service valves — a refrigerant leak.' : '') +
    (c.ice > 0.4 ? ' The suction line is frosted all the way back to the outdoor unit.' : '') +
    ` Condenser airflow ${Math.round(c.condAir * 100)} %, evaporator airflow ${Math.round(c.evapAir * 100)} %.`,
  menu: (c) => [
    { label: 'Clean the condenser coil', repair: true, run: () => { c.f.dirtyCoil = false; } },
    { label: 'Leak-search, repair the joint, evacuate & weigh in the charge', repair: true, run: () => { c.f.lowCharge = false; } }],
};

/* ---------------- Refrigerant pressure switch (HPS / LPS) ---------------- */
TYPES.rps = {
  size: () => ({ w: 66, h: 90 }),
  terms: () => [['1', 18, 0, 'up'], ['2', 48, 0, 'up']],
  init(c) { c.closed = true; },
  P(c, s) { const r = s.c[c.refrig]; return r ? (c.side === 'hi' ? r.Pd : r.Ps) : 0; },
  elements(c, E) { if ((c.closed || c.f.stuckClosed) && !c.f.open) E.push({ k: 'S', a: P(c, '1'), b: P(c, '2') }); },
  ohms(c, E) { if ((c.closed || c.f.stuckClosed) && !c.f.open) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 0.1 }); },
  settle(c, s) {
    const p = this.P(c, s);
    let cl = c.closed;
    if (c.side === 'hi') { if (cl && p > c.cut) cl = false; else if (!cl && p < c.cutin) cl = true; }
    else { if (cl && p < c.cut) cl = false; else if (!cl && p > c.cutin) cl = true; }
    if (cl !== c.closed) { c.closed = cl; s.event(`${c.label} ${cl ? 'closed' : 'OPENED'} at ${Math.round(p)} psig`); return true; }
    return false;
  },
  render(c, g) {
    el('rect', { x: 6, y: 10, width: 54, height: 60, rx: 6, fill: c.side === 'hi' ? '#c62828' : '#1565c0', stroke: '#222' }, g);
    txt(g, 33, 38, c.side === 'hi' ? 'HPS' : 'LPS', 'clbl'); c._st = txt(g, 33, 54, '', 'clbl tiny');
    txt(g, 33, 86, c.label, 'plbl');
  },
  refresh(c) { c._st.textContent = (c.closed || c.f.stuckClosed) && !c.f.open ? 'closed' : 'OPEN'; },
  inspect: (c, s) => `${c.label}: ${c.side === 'hi' ? 'high' : 'low'}-pressure switch on the ${c.side === 'hi' ? 'liquid' : 'suction'} line. ${c.side === 'hi' ? `Opens above ${c.cut} psig, recloses below ${c.cutin}.` : `Opens below ${c.cut} psig, recloses above ${c.cutin}.`} Auto-reset. Line pressure now ${Math.round(TYPES.rps.P(c, s))} psig.`,
  part: 'pressure switch', cost: 55,
};

/* ---------------- Thermostat ---------------- */
TYPES.tstat = {
  size: () => ({ w: 200, h: 150 }),
  terms: () => [['R', 40, 150, 'down'], ['C', 80, 150, 'down'], ['Y', 120, 150, 'down'], ['G', 160, 150, 'down']],
  init(c) { c.room = c.room0 || 80; c.sp = 72; c.mode = c.mode || 'COOL'; c.fan = c.fan || 'AUTO'; c.call = false; c.pw = false; },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'R'), b: P(c, 'C'), r: 2000 });
    if (c.pw && c.call) E.push({ k: 'S', a: P(c, 'R'), b: P(c, 'Y') });
    if (c.pw && (c.call || c.fan === 'ON')) E.push({ k: 'S', a: P(c, 'R'), b: P(c, 'G') });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'R'), b: P(c, 'C'), r: 2000 }); },
  settle(c, s) {
    const pw = s.vac(P(c, 'R'), P(c, 'C')) > 18;
    let call = c.call;
    if (!pw || c.mode !== 'COOL') call = false;
    else if (!call && c.room > c.sp + 0.5) call = true;
    else if (call && c.room < c.sp - 0.5) call = false;
    const ch = pw !== c.pw || call !== c.call;
    c.pw = pw; c.call = call;
    return ch;
  },
  update(c, s, dt) {
    const r = s.c[c.refrig], cmp = s.c[c.cmp];
    const cooling = r && cmp && cmp.state === 'run' && r.Ps > 80 && r.evapAir > 0.6;
    c.room += dt * (cooling ? -0.012 : (82 - c.room) * 0.002);
  },
  render(c, g, app) {
    el('rect', { x: 0, y: 0, width: 200, height: 130, rx: 14, fill: '#eceff1', stroke: '#90a4ae', 'stroke-width': 2 }, g);
    el('rect', { x: 20, y: 16, width: 160, height: 66, rx: 4, fill: '#1b2a1f' }, g);
    c._t = txt(g, 100, 54, '', 'tstat-big'); c._l = txt(g, 100, 74, '', 'tstat-sm');
    const b = el('g', { class: 'clickable pbtn', transform: 'translate(100,104)' }, g);
    el('rect', { x: -60, y: -12, width: 120, height: 24, rx: 12, fill: '#cfd8dc', stroke: '#607d8b' }, b);
    txt(b, 0, 5, 'MODE / FAN / SET', 'tiny-dark');
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); app && app.compMenu(c, e); });
    txt(g, 100, 145, c.label, 'plbl');
  },
  refresh(c) {
    c._t.textContent = c.pw ? `${c.room.toFixed(1)}°F` : '';
    c._l.textContent = c.pw ? `${c.mode} · set ${c.sp}° · fan ${c.fan}${c.call ? ' · ❄ COOL ON' : ''}` : '';
  },
  inspect: (c) => c.pw ? `${c.label}: room ${c.room.toFixed(1)} °F, setpoint ${c.sp} °F, mode ${c.mode}, fan ${c.fan}. ${c.call ? 'It is calling for cooling (R→Y and R→G closed).' : 'Not calling.'} Terminals: R = 24 V hot, C = common, Y = compressor, G = indoor fan.`
    : `${c.label}: the display is blank — no 24 V between R and C.`,
  menu: (c, app) => [
    { label: `Set mode COOL, fan AUTO, ${c.sp} °F`, run: () => { const w = c.mode !== 'COOL' || c.fan !== 'AUTO'; c.mode = 'COOL'; c.fan = 'AUTO'; c.f.modeWrong = false; app.addLog('Thermostat set to COOL / AUTO'); if (w) { app.stats.lastRepair = app.sim.t; app.stats.verified = false; app.stats.repairs++; } } },
    { label: 'Set mode HEAT', run: () => { c.mode = 'HEAT'; app.addLog('Thermostat set to HEAT'); } },
    { label: 'Set mode OFF', run: () => { c.mode = 'OFF'; app.addLog('Thermostat set to OFF'); } },
    { label: c.fan === 'ON' ? 'Fan: AUTO' : 'Fan: ON (run blower continuously)', run: () => { c.fan = c.fan === 'ON' ? 'AUTO' : 'ON'; app.addLog('Thermostat fan ' + c.fan); } },
    { label: 'Lower setpoint 2 °F (make it call)', run: () => { c.sp -= 2; app.addLog('Setpoint ' + c.sp); } },
  ],
  part: 'thermostat', cost: 120,
};

/* ---------------- Air filter + evaporator coil ---------------- */
TYPES.filt = {
  size: () => ({ w: 230, h: 120 }), terms: () => [],
  init() { }, elements() { }, ohms() { },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 110, height: 110, rx: 4, fill: '#eceff1', stroke: '#607d8b' }, g);
    for (let i = 0; i < 9; i++) el('line', { x1: 8 + i * 12, y1: 6, x2: 8 + i * 12, y2: 104, stroke: '#cfd8dc', 'stroke-width': 4 }, g);
    c._d = el('rect', { x: 0, y: 0, width: 110, height: 110, rx: 4, fill: '#5d4037', opacity: 0 }, g);
    el('rect', { x: 120, y: 0, width: 110, height: 110, rx: 4, fill: '#b0bec5', stroke: '#455a64' }, g);
    for (let i = 0; i < 8; i++) el('path', { d: `M126 ${8 + i * 13} h98`, stroke: '#78909c', 'stroke-width': 3 }, g);
    c._ice = el('rect', { x: 120, y: 0, width: 110, height: 110, rx: 4, fill: '#e1f5fe', opacity: 0 }, g);
    txt(g, 55, 60, 'FILTER', 'tiny-dark'); txt(g, 175, 60, 'EVAP COIL', 'tiny-dark');
    txt(g, 115, 128, c.label, 'plbl');
  },
  refresh(c) { c._d.setAttribute('opacity', c.f.dirty ? 0.7 : 0); const r = App.sim && App.sim.c[c.refrig]; c._ice.setAttribute('opacity', r ? r.ice * 0.85 : 0); },
  inspect: (c, s) => `${c.label}: ${c.f.dirty ? 'the filter is completely loaded with dust — you can\'t see light through it.' : 'filter is clean.'} ${s && s.c[c.refrig] && s.c[c.refrig].ice > 0.4 ? 'The evaporator coil is a block of ice!' : 'Evaporator coil looks normal.'}`,
  menu: (c) => [{ label: 'Replace the air filter', repair: true, run: () => { c.f.dirty = false; } }],
};
