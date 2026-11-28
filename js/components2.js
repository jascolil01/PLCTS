'use strict';
/* Components for the specialty machines */

/* ---------------- Selector switch (maintained, 2 or 3 position) ---------------- */
TYPES.sel = {
  size: () => ({ w: 120, h: 200 }),
  terms(c) {
    const t = [];
    const n = c.contacts.length;
    c.contacts.forEach((ct, i) => {
      const x0 = n === 1 ? 35 : 22 + i * 52;
      t.push([ct.t[0], x0, 160, 'down'], [ct.t[1], x0 + (n === 1 ? 50 : 24), 160, 'down']);
    });
    return t;
  },
  init(c) { if (c.pos === undefined) c.pos = 0; },
  closed(c, i) {
    if (c.f['open' + i]) return false;
    if (c.f['weld' + i]) return true;
    return c.contacts[i].on.includes(c.positions[c.pos]);
  },
  elements(c, E) { c.contacts.forEach((ct, i) => { if (this.closed(c, i)) E.push({ k: 'S', a: P(c, ct.t[0]), b: P(c, ct.t[1]) }); }); },
  ohms(c, E) { c.contacts.forEach((ct, i) => { if (this.closed(c, i)) E.push({ k: 'R', a: P(c, ct.t[0]), b: P(c, ct.t[1]), r: 0.1 }); }); },
  angle(c) { const n = c.positions.length; return n === 2 ? [-35, 35][c.pos] : [-45, 0, 45][c.pos]; },
  render(c, g, app) {
    el('rect', { x: 18, y: 8, width: 84, height: 20, rx: 2, fill: '#212121' }, g);
    txt(g, 60, 22, c.legend, 'clbl tiny');
    const n = c.positions.length;
    c.positions.forEach((p, i) => {
      const a = (n === 2 ? [-35, 35][i] : [-45, 0, 45][i]) - 90;
      const q = polar(42, a);
      txt(g, 60 + q[0], 76 + q[1], p, 'clbl tiny');
    });
    const b = el('g', { class: 'clickable pbtn', transform: 'translate(60,80)' }, g);
    el('circle', { r: 26, fill: '#212121', stroke: '#9e9e9e', 'stroke-width': 3 }, b);
    c._knob = el('rect', { x: -7, y: -26, width: 14, height: 52, rx: 4, fill: '#eceff1', stroke: '#555' }, b);
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); app.turnSel(c, (c.pos + 1) % c.positions.length); });
    el('rect', { x: 10, y: 122, width: 100, height: 46, rx: 4, fill: '#cfd8dc', stroke: '#607d8b' }, g);
    txt(g, 60, 134, c.contacts.map(ct => ct.on.join('/')[0]).join(' | ') + ' contacts', 'tiny-dark');
  },
  refresh(c) { c._knob.setAttribute('transform', `rotate(${this.angle(c)})`); },
  inspect: (c) => `${c.legend} selector switch, maintained. Currently in ${c.positions[c.pos]}. Contacts: ${c.contacts.map(ct => `${ct.t.join('-')} closed in ${ct.on.join('/')}`).join('; ')}.`,
  menu: (c, app) => c.positions.map((p, i) => ({ label: `Turn to ${p}`, disabled: i === c.pos, run: () => app.turnSel(c, i) })),
  part: 'selector switch', cost: 64,
};

/* ---------------- Tank (lift station wet well) ---------------- */
TYPES.tank = {
  size: () => ({ w: 250, h: 250 }),
  terms: () => [],
  init(c) { c.level = c.level0 !== undefined ? c.level0 : 0.5; c.fast = false; },
  elements() { }, ohms() { },
  yOf(level) { return 240 - level * 220; },
  update(c, s, dt) {
    const m = s.c[c.pump];
    const inflow = c.fast ? 0.06 : 0.022;
    const out = m && m.state === 'run' ? 0.07 : 0;
    c.level = Math.max(0, Math.min(1, c.level + dt * (inflow - out)));
    c.dry = m && m.state === 'run' && c.level < 0.03;
  },
  render(c, g) {
    el('rect', { x: 0, y: 10, width: 250, height: 240, rx: 4, fill: '#263238', stroke: '#90a4ae', 'stroke-width': 3 }, g);
    c._water = el('rect', { x: 3, y: 100, width: 244, height: 100, fill: '#1e88e5', opacity: 0.75 }, g);
    el('rect', { x: -40, y: 30, width: 44, height: 12, fill: '#78909c' }, g);
    c._in = el('rect', { x: 3, y: 42, width: 8, height: 0, fill: '#64b5f6' }, g);
    txt(g, 125, 270, c.label, 'plbl');
    c._lv = txt(g, 200, 30, '', 'clbl small');
    c._dry = txt(g, 125, 140, '', 'warn-txt');
  },
  refresh(c) {
    const y = this.yOf(c.level);
    c._water.setAttribute('y', y); c._water.setAttribute('height', Math.max(0, 247 - y));
    c._in.setAttribute('height', Math.max(0, y - 42));
    c._lv.textContent = `${Math.round(c.level * 100)}%`;
    c._dry.textContent = c.dry ? '⚠ PUMP RUNNING DRY' : '';
  },
  inspect: (c) => `${c.label}: level ${Math.round(c.level * 100)}%. Inflow is ${c.fast ? 'HIGH (bypass open)' : 'normal'}. Floats: LSL (low, ~25%), LSH (high, ~70%), LSHH (high-high alarm, ~90%).${c.dry ? ' The pump is running with the well empty!' : ''}`,
  menu: (c, app) => [{ label: c.fast ? 'Close bypass (normal inflow)' : 'Open bypass valve (fill faster)', run: () => { c.fast = !c.fast; app.say(c.fast ? 'Bypass open — the well fills about 3× faster.' : 'Bypass closed.'); } }],
};

/* ---------------- Float switch ---------------- */
TYPES.float = {
  size: () => ({ w: 56, h: 40 }),
  terms: () => [['1', 14, 0, 'up'], ['2', 42, 0, 'up']],
  init(c) { c.closed = false; },
  level(c, s) { if (c.f.stuckDown) return 0; if (c.f.stuckUp) return 1; return s.c[c.tank].level; },
  elements(c, E) { if (c.closed) E.push({ k: 'S', a: P(c, '1'), b: P(c, '2') }); },
  ohms(c, E) { if (c.closed) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 0.2 }); },
  settle(c, s) {
    const cl = this.level(c, s) > c.sp;
    if (cl !== c.closed) { c.closed = cl; return true; }
    return false;
  },
  render(c, g) {
    el('rect', { x: 0, y: 4, width: 56, height: 32, rx: 3, fill: '#607d8b', stroke: '#263238' }, g);
    txt(g, 28, 25, c.label, 'clbl small');
    c._cord = el('path', { d: '', stroke: '#111', 'stroke-width': 2, fill: 'none' }, g);
    c._body = el('g', {}, g);
    el('ellipse', { rx: 12, ry: 7, fill: '#ffeb3b', stroke: '#5d4a00', 'stroke-width': 2 }, c._body);
    c._deb = el('path', { d: 'M-14 -4 q6 -10 14 -2 q8 -10 16 2', stroke: '#6d4c41', 'stroke-width': 4, fill: 'none', visibility: 'hidden' }, c._body);
  },
  refresh(c, s) {
    const tank = App.sim && App.sim.c[c.tank];
    if (!tank) return;
    const lv = c.f.stuckDown ? 0.02 : c.f.stuckUp ? Math.max(tank.level, c.sp + 0.12) : tank.level;
    const spY = TYPES.tank.yOf(c.sp) + tank.y - c.y;
    const wY = TYPES.tank.yOf(lv) + tank.y - c.y;
    const up = lv > c.sp;
    const bx = c.dx, by = Math.min(spY + 18, Math.max(spY - 14, up ? Math.min(wY, spY - 10) : spY + 16));
    c._body.setAttribute('transform', `translate(${bx},${by}) rotate(${up ? -25 : 50})`);
    c._cord.setAttribute('d', `M28 36 L${bx - 10} ${spY - 30} L${bx} ${by}`);
    c._deb.setAttribute('visibility', c.f.stuckDown || c.f.stuckUp ? 'visible' : 'hidden');
  },
  inspect: (c) => `${c.label}: mechanical tilt float, contact closes when the level rises above ~${Math.round(c.sp * 100)}%. Contact is currently ${c.closed ? 'CLOSED' : 'OPEN'}.` +
    (c.f.stuckDown ? ' The float is tangled in rags and debris and is held DOWN below the water.' : c.f.stuckUp ? ' The float cord is wrapped around the discharge pipe, holding the float UP.' : ' It hangs freely.'),
  menu: (c) => [{ label: 'Pull float, clean & free the cord', repair: true, run: () => { const was = c.f.stuckDown || c.f.stuckUp; c.f.stuckDown = c.f.stuckUp = false; App.say(was ? 'You pull the float, clear the rags and untangle the cord. It now hangs freely.' : 'The float was already clean and free.'); } }],
  part: 'float switch', cost: 95,
};

/* ---------------- Speed potentiometer (door) ---------------- */
TYPES.pot = {
  size: () => ({ w: 120, h: 200 }),
  terms: () => [['CW', 25, 160, 'down'], ['W', 60, 160, 'down'], ['CCW', 95, 160, 'down']],
  init(c) { if (c.pos === undefined) c.pos = 0.75; },
  elements(c, E) {
    if (c.f.open) return;
    E.push({ k: 'R', a: P(c, 'CW'), b: P(c, 'W'), r: 10000 * (1 - c.pos) + 5 });
    E.push({ k: 'R', a: P(c, 'W'), b: P(c, 'CCW'), r: 10000 * c.pos + 5 });
  },
  ohms(c, E) { this.elements(c, E); },
  render(c, g, app) {
    el('rect', { x: 18, y: 8, width: 84, height: 20, rx: 2, fill: '#212121' }, g);
    txt(g, 60, 22, c.legend, 'clbl tiny');
    el('circle', { cx: 60, cy: 74, r: 30, fill: '#37474f', stroke: '#9e9e9e' }, g);
    c._kn = el('line', { x1: 60, y1: 74, x2: 60, y2: 48, stroke: '#fff', 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    c._pct = txt(g, 60, 118, '', 'clbl tiny');
    for (const [x, d, l] of [[18, -0.1, '−'], [102, 0.1, '+']]) {
      const b = el('g', { class: 'clickable pbtn', transform: `translate(${x},74)` }, g);
      el('circle', { r: 11, fill: '#546e7a', stroke: '#cfd8dc' }, b);
      txt(b, 0, 5, l, 'clbl big');
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); c.pos = Math.max(0, Math.min(1, Math.round((c.pos + d) * 10) / 10)); app.addLog(`Speed pot set to ${Math.round(c.pos * 100)}%`); });
    }
    el('rect', { x: 10, y: 128, width: 100, height: 40, rx: 4, fill: '#cfd8dc', stroke: '#607d8b' }, g);
    txt(g, 60, 140, '10 kΩ pot', 'tiny-dark');
  },
  refresh(c) {
    c._kn.setAttribute('transform', `rotate(${-135 + c.pos * 270} 60 74)`);
    c._pct.textContent = `${Math.round(c.pos * 100)}%`;
  },
  inspect: (c) => `${c.legend}: 10 kΩ speed potentiometer. CW = 10 V reference, W = wiper (to AI1), CCW = common. Set to ${Math.round(c.pos * 100)}%.`,
  part: 'potentiometer', cost: 40,
};

/* ---------------- Variable frequency drive ---------------- */
const VFD_CTRL = ['+24', 'DI1', 'DI2', 'COM', '10V', 'AI1', 'RA', 'RC'];
const VFD_FAULTS = { F0011: 'INPUT PHASE LOSS', F0007: 'MOTOR OVERLOAD (I²t)', F0016: 'OUTPUT GROUND FAULT', F0003: 'UNDERVOLTAGE' };
TYPES.vfd = {
  size: () => ({ w: 260, h: 170 }),
  terms: () => [['L1', 40, 0, 'up'], ['L2', 80, 0, 'up'], ['L3', 120, 0, 'up'], ['T1', 40, 170, 'down'], ['T2', 80, 170, 'down'], ['T3', 120, 170, 'down'],
    ...VFD_CTRL.map((n, i) => [n, 260, 12 + i * 21, 'right'])],
  init(c) {
    c.bus = false; c.run = false; c.freq = 0; c.fault = null; c.hist = []; c.lossT = 0; c.i2t = 0; c.di2Prev = false;
    c.params = Object.assign({ P0304: 480, P0305: 7.6, P0310: 60, P1080: 0, P1082: 60, P1120: 3, P1121: 3 }, c.params || {});
  },
  ll(c, s) { return [s.vac(P(c, 'L1'), P(c, 'L2')), s.vac(P(c, 'L2'), P(c, 'L3')), s.vac(P(c, 'L1'), P(c, 'L3'))]; },
  elements(c, E) {
    for (const t of ['L1', 'L2', 'L3']) E.push({ k: 'R', a: P(c, t), b: P(c, '_in'), r: 4000 });
    E.push({ k: 'S', a: P(c, 'COM'), b: 'GND' });
    if (c.bus) {
      E.push({ k: 'V', a: P(c, '_24'), b: P(c, 'COM'), dc: 24 }); E.push({ k: 'R', a: P(c, '_24'), b: P(c, '+24'), r: 5 });
      E.push({ k: 'V', a: P(c, '_10'), b: P(c, 'COM'), dc: 10 }); E.push({ k: 'R', a: P(c, '_10'), b: P(c, '10V'), r: 20 });
    }
    E.push({ k: 'R', a: P(c, 'DI1'), b: P(c, 'COM'), r: 4700 });
    E.push({ k: 'R', a: P(c, 'DI2'), b: P(c, 'COM'), r: 4700 });
    E.push({ k: 'R', a: P(c, 'AI1'), b: P(c, 'COM'), r: 100000 });
    if (c.fault) E.push({ k: 'S', a: P(c, 'RA'), b: P(c, 'RC') });
    if (c.freq > 0.3) [0, -120, 120].forEach((a, i) => E.push({ k: 'V', a: P(c, 'T' + (i + 1)), b: P(c, '_o'), ac: polar(VPH * c.freq / 60, a) }));
  },
  ohms(c, E) {
    for (const t of ['L1', 'L2', 'L3']) E.push({ k: 'R', a: P(c, t), b: P(c, '_in'), r: 80000 });
    E.push({ k: 'S', a: P(c, 'COM'), b: 'GND' });
    E.push({ k: 'R', a: P(c, 'DI1'), b: P(c, 'COM'), r: 4700 });
    E.push({ k: 'R', a: P(c, 'DI2'), b: P(c, 'COM'), r: 4700 });
    E.push({ k: 'R', a: P(c, 'AI1'), b: P(c, 'COM'), r: 100000 });
  },
  settle(c, s) {
    const ll = this.ll(c, s);
    const bus = ll.some(v => v > 350);
    const di1 = bus && s.vdc(P(c, 'DI1'), P(c, 'COM')) > 15;
    const di2 = bus && s.vdc(P(c, 'DI2'), P(c, 'COM')) > 15;
    let ch = false;
    if (bus !== c.bus) { c.bus = bus; ch = true; if (!bus) { c.fault = null; c.freq = 0; c.run = false; } }
    if (c.di2Prev && !di2 && c.fault) { this.reset(c, s); ch = true; }
    c.di2Prev = di2;
    const run = di1 && !c.fault;
    if (run !== c.run) { c.run = run; ch = true; }
    c.ai = bus ? Math.max(0, s.vdc(P(c, 'AI1'), P(c, 'COM'))) : 0;
    c.ll = ll;
    return ch;
  },
  reset(c, s) { if (c.fault) { s.event(`VFD fault ${c.fault} reset`); c.fault = null; c.i2t = Math.min(c.i2t, 0.5); c.lossT = 0; } },
  trip(c, s, code) {
    c.fault = code; c.freq = 0; c.run = false;
    c.hist.unshift(`${code} ${VFD_FAULTS[code]} @ ${s.t.toFixed(0)} s`);
    s.event(`VFD tripped: ${code} ${VFD_FAULTS[code]}`);
  },
  update(c, s, dt) {
    if (!c.bus) return;
    const p = c.params;
    if (c.run) {
      const target = Math.max(p.P1080, Math.min(p.P1082, (c.ai / 10) * p.P1082));
      const rate = p.P1082 / Math.max(0.1, p.P1120);
      c.freq = c.freq < target ? Math.min(target, c.freq + rate * dt) : Math.max(target, c.freq - rate * dt);
    } else c.freq = Math.max(0, c.freq - (p.P1082 / Math.max(0.1, p.P1121)) * dt);
    if (c.run && c.freq > 2) {
      const outWires = ['T1', 'T2', 'T3'];
      const gf = [...s.leaks.keys()].some(t => outWires.includes(s.wireNum(t))) || s.c.MTR.f.gnd1 || s.c.MTR.f.wet;
      if (gf) return this.trip(c, s, 'F0016');
      if (c.ll.filter(v => v > 350).length < 3) { c.lossT += dt; if (c.lossT > 2.5) return this.trip(c, s, 'F0011'); } else c.lossT = 0;
      const m = s.c.MTR;
      const I = Math.max(...m.I);
      const r = I / p.P0305;
      if (r > 1.1) c.i2t += dt * (r * r - 1.2) / 30; else c.i2t = Math.max(0, c.i2t - dt * 0.05);
      if (c.i2t >= 1) return this.trip(c, s, 'F0007');
    }
  },
  render(c, g, app) {
    el('rect', { x: 0, y: 0, width: 260, height: 170, rx: 6, fill: '#263238', stroke: '#0d1418' }, g);
    for (let i = 0; i < 8; i++) el('rect', { x: 132 + (i % 4) * 22, y: 112 + Math.floor(i / 4) * 16, width: 16, height: 10, fill: '#37474f' }, g);
    txt(g, 70, 30, c.label, 'clbl big');
    txt(g, 70, 44, '5 HP 480V VFD', 'clbl tiny');
    el('rect', { x: 124, y: 14, width: 100, height: 42, rx: 3, fill: '#0b2e13', stroke: '#76ff03' }, g);
    c._l1 = txt(g, 174, 32, '', 'lcd-txt');
    c._l2 = txt(g, 174, 49, '', 'lcd-txt');
    const kp = el('g', { class: 'clickable', transform: 'translate(124,62)' }, g);
    el('rect', { width: 100, height: 34, rx: 4, fill: '#37474f', stroke: '#90a4ae' }, kp);
    txt(kp, 50, 21, '⌨ Keypad / params', 'clbl tiny');
    kp.addEventListener('pointerdown', (e) => { e.stopPropagation(); app.vfdKeypad(c); });
    txt(g, 70, 150, 'L1 L2 L3 in → T1 T2 T3 out', 'clbl tiny');
  },
  refresh(c) {
    if (!c.bus) { c._l1.textContent = ''; c._l2.textContent = ''; return; }
    if (c.fault) { c._l1.textContent = `FAULT ${c.fault}`; c._l2.textContent = VFD_FAULTS[c.fault].slice(0, 16); return; }
    const I = App.sim ? Math.max(...App.sim.c.MTR.I) : 0;
    c._l1.textContent = c.run ? `RUN ${c.freq.toFixed(1)} Hz` : `RDY  ${c.freq.toFixed(1)} Hz`;
    c._l2.textContent = `${(c.params.P0304 * c.freq / 60).toFixed(0)} V  ${I.toFixed(1)} A`;
  },
  inspect: (c) => !c.bus ? `${c.label}: display is dark — no DC bus.` :
    `${c.label}: ${c.fault ? `FAULTED — ${c.fault} ${VFD_FAULTS[c.fault]}` : c.run ? `running at ${c.freq.toFixed(1)} Hz` : 'ready, not running'}. Line-to-line input: ${c.ll.map(v => v.toFixed(0)).join(' / ')} V. Control terminals on the right: +24, DI1 (run), DI2 (reset), COM, 10V, AI1 (speed 0-10 V), RA-RC (fault relay, closes on fault). Use the keypad to see parameters and fault history.`,
  menu: (c, app) => [{ label: '⌨ Keypad: parameters & fault history', run: () => app.vfdKeypad(c) }, { label: 'Keypad RESET', run: () => { TYPES.vfd.reset(c, app.sim); } }],
  part: 'VFD', cost: 1450,
};

/* ---------------- Dual-channel safety relay ---------------- */
TYPES.safety = {
  size: () => ({ w: 180, h: 110 }),
  terms: () => [['A1', 18, 0, 'up'], ['S11', 54, 0, 'up'], ['S12', 90, 0, 'up'], ['S21', 126, 0, 'up'], ['S22', 162, 0, 'up'],
    ['A2', 15, 110, 'down'], ['S33', 40, 110, 'down'], ['S34', 65, 110, 'down'], ['13', 90, 110, 'down'], ['14', 115, 110, 'down'], ['23', 140, 110, 'down'], ['24', 165, 110, 'down']],
  init(c) { c.pw = false; c.ch1 = false; c.ch2 = false; c.en = false; c.fault = false; c.disc = 0; c.rstPrev = false; },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: 600 });
    for (const t of ['S11', 'S21', 'S33']) E.push({ k: 'R', a: P(c, 'A1'), b: P(c, t), r: 47 });
    for (const t of ['S12', 'S22', 'S34']) E.push({ k: 'R', a: P(c, t), b: P(c, 'A2'), r: 4700 });
    if (c.en && !c.f.out1) E.push({ k: 'S', a: P(c, '13'), b: P(c, '14') });
    if (c.en && !c.f.out2) E.push({ k: 'S', a: P(c, '23'), b: P(c, '24') });
  },
  ohms(c, E) {
    for (const t of ['S12', 'S22', 'S34']) E.push({ k: 'R', a: P(c, t), b: P(c, 'A2'), r: 4700 });
    E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: 2200 });
  },
  settle(c, s) {
    const pw = s.vdc(P(c, 'A1'), P(c, 'A2')) > 19;
    const ch1 = pw && s.vdc(P(c, 'S12'), P(c, 'A2')) > 15;
    const ch2 = pw && s.vdc(P(c, 'S22'), P(c, 'A2')) > 15;
    const rst = pw && s.vdc(P(c, 'S34'), P(c, 'A2')) > 15;
    let en = c.en;
    if (!pw) { en = false; c.fault = false; }
    if (en && (!ch1 || !ch2)) en = false;
    if (!ch1 && !ch2) c.fault = false;
    if (c.rstPrev && !rst && ch1 && ch2 && !c.fault && pw) en = true;
    c.rstPrev = rst;
    const ch = en !== c.en || pw !== c.pw || ch1 !== c.ch1 || ch2 !== c.ch2;
    c.en = en; c.pw = pw; c.ch1 = ch1; c.ch2 = ch2;
    return ch;
  },
  update(c, s, dt) {
    if (c.pw && c.ch1 !== c.ch2) { c.disc += dt; if (c.disc > 0.5 && !c.fault) { c.fault = true; c.en = false; s.event(`${c.label}: channel discrepancy — FAULT latched`); } }
    else c.disc = 0;
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 180, height: 110, rx: 5, fill: '#fdd835', stroke: '#6d5d00' }, g);
    txt(g, 90, 32, c.label + ' SAFETY RELAY', 'tiny-dark');
    txt(g, 90, 44, 'Cat.4 / PL e  24VDC', 'tiny-dark');
    c._leds = {};
    ['PWR', 'CH1', 'CH2', 'OUT', 'FLT'].forEach((n, i) => {
      c._leds[n] = el('circle', { cx: 22 + i * 34, cy: 62, r: 6, fill: '#333' }, g);
      txt(g, 22 + i * 34, 80, n, 'tiny-dark');
    });
  },
  refresh(c) {
    const on = { PWR: c.pw, CH1: c.ch1, CH2: c.ch2, OUT: c.en, FLT: c.fault };
    const col = { PWR: '#00e676', CH1: '#00e676', CH2: '#00e676', OUT: '#00e676', FLT: '#ff1744' };
    for (const k in on) c._leds[k].setAttribute('fill', on[k] ? col[k] : '#333');
  },
  inspect: (c) => `${c.label}: dual-channel safety relay. LEDs — PWR ${c.pw ? 'on' : 'off'}, CH1 ${c.ch1 ? 'on' : 'off'}, CH2 ${c.ch2 ? 'on' : 'off'}, OUT ${c.en ? 'on' : 'off'}, FAULT ${c.fault ? 'ON' : 'off'}. ` +
    'S11-S12 and S21-S22 are the two E-stop channels; S33-S34 is the monitored reset loop (RESET button in series with K1/K2 NC feedback contacts). Outputs close only after a reset with both channels closed. If the channels disagree for more than 0.5 s it latches a FAULT that clears only when BOTH channels open.',
  part: 'safety relay', cost: 420,
};
