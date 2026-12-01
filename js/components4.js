'use strict';
/* Sensors, pneumatics, relays and the analog PLC for machines H and I */
const box = (g, w, h, fill, stroke) => el('rect', { x: 0, y: 0, width: w, height: h, rx: 4, fill: fill || '#455a64', stroke: stroke || '#1c262b' }, g);
const led = (g, x, y) => el('circle', { cx: x, cy: y, r: 4, fill: '#333' }, g);
const setLed = (e, on, col) => e.setAttribute('fill', on ? (col || '#00e676') : '#333');
const airPsi = (s) => { const a = s.c.AIR; return a ? a.psi : 0; };

/* ---------------- Compressed air supply / regulator ---------------- */
TYPES.air = {
  size: () => ({ w: 90, h: 70 }), terms: () => [],
  init(c) { c.psi = 90; }, elements() { }, ohms() { },
  update(c) { c.psi = c.f.closed ? 0 : c.f.low ? 38 : 90; },
  render(c, g) {
    box(g, 90, 70, '#37474f');
    el('circle', { cx: 45, cy: 32, r: 22, fill: '#eceff1', stroke: '#222' }, g);
    c._nd = el('line', { x1: 45, y1: 32, x2: 45, y2: 14, stroke: '#c62828', 'stroke-width': 3 }, g);
    c._t = txt(g, 45, 48, '', 'tiny-dark');
    el('rect', { x: -12, y: 26, width: 12, height: 10, fill: c.f.closed ? '#e53935' : '#90a4ae' }, g);
    txt(g, 45, 84, c.label, 'plbl');
  },
  refresh(c) { c._nd.setAttribute('transform', `rotate(${-120 + c.psi * 1.6} 45 32)`); c._t.textContent = Math.round(c.psi) + ' psi'; },
  inspect: (c) => `${c.label}: air regulator and gauge. Reading ${Math.round(c.psi)} psi (normal 90 psi).` + (c.f.closed ? ' The supply ball valve upstream is CLOSED — someone shut it during a repair.' : '') + (c.f.low ? ' The regulator knob has been turned way down.' : ''),
  menu: (c, app) => [
    { label: 'Open the supply ball valve', run: () => { const w = c.f.closed; c.f.closed = false; app.stats.repairs++; app.stats.lastRepair = app.sim.t; app.say(w ? 'You open the ball valve. Air pressure comes up.' : 'The ball valve was already open.'); } },
    { label: 'Set regulator to 90 psi', run: () => { const w = c.f.low; c.f.low = false; app.stats.repairs++; app.stats.lastRepair = app.sim.t; app.say(w ? 'You turn the regulator back up to 90 psi.' : 'It was already at 90 psi.'); } }],
};

/* ---------------- Air pressure switch ---------------- */
TYPES.pswitch = {
  size: () => ({ w: 60, h: 56 }),
  terms: () => [['1', 15, 0, 'up'], ['2', 45, 0, 'up']],
  init(c) { c.closed = false; },
  sp: (c) => c.f.highSp ? 100 : (c.sp || 60),
  elements(c, E) { if (c.closed) E.push({ k: 'S', a: P(c, '1'), b: P(c, '2') }); },
  ohms(c, E) { if (c.closed) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 0.2 }); },
  settle(c, s) { const cl = !c.f.open && airPsi(s) >= this.sp(c); if (cl !== c.closed) { c.closed = cl; return true; } return false; },
  render(c, g) { box(g, 60, 56, '#1565c0'); txt(g, 30, 26, c.label, 'clbl'); c._s = txt(g, 30, 42, '', 'clbl tiny'); },
  refresh(c) { c._s.textContent = `SET ${this.sp(c)} psi`; },
  inspect: (c) => `${c.label}: air pressure switch, NO contact closes above the setpoint. Setpoint dial: ${TYPES.pswitch.sp(c)} psi. Contact is ${c.closed ? 'CLOSED' : 'OPEN'}.`,
  menu: (c, app) => [{ label: 'Set the switch to 60 psi', repair: true, run: () => { const w = c.f.highSp; c.f.highSp = false; app.say(w ? 'You turn the setpoint screw down from 100 psi to 60 psi.' : 'It was already at 60 psi.'); } }],
  part: 'pressure switch', cost: 120,
};

/* ---------------- Solenoid valve (coil) ---------------- */
TYPES.solv = {
  size: () => ({ w: 70, h: 120 }),
  terms: () => [['1', 18, 0, 'up'], ['2', 52, 0, 'up']],
  init(c) { c.on = false; c.manualT = 0; },
  rated: (c) => c.volts || 120,
  elements(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: c.volts === 24 ? 144 : 1800 }); },
  ohms(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: c.volts === 24 ? 144 : 420 }); },
  settle(c, s) {
    const v = c.volts === 24 ? Math.abs(s.vdc(P(c, '1'), P(c, '2'))) : s.vac(P(c, '1'), P(c, '2'));
    const on = !c.f.coilOpen && v > 0.7 * this.rated(c);
    if (on !== c.on) { c.on = on; return true; }
    return false;
  },
  update(c, s, dt) { if (c.manualT > 0) c.manualT -= dt; },
  shifted: (c) => (c.on && !c.f.stuck) || c.manualT > 0,
  render(c, g) {
    el('rect', { x: 10, y: 10, width: 50, height: 46, rx: 3, fill: '#212121' }, g);
    c._led = led(g, 50, 20);
    el('rect', { x: 4, y: 56, width: 62, height: 40, rx: 3, fill: '#90a4ae', stroke: '#455a64' }, g);
    el('circle', { cx: 35, cy: 76, r: 7, fill: '#ffd54f', stroke: '#5d4a00' }, g);
    txt(g, 35, 112, c.label + ' ' + this.rated(c) + 'V', 'plbl');
  },
  refresh(c) { setLed(c._led, c.on, '#ffd600'); },
  inspect: (c) => `${c.label}: ${TYPES.solv.rated(c)} V solenoid valve. Coil LED ${c.on ? 'ON' : 'off'}. ${c.on && c.f.stuck ? 'The coil is energized and you can feel it buzzing, but the spool isn\'t shifting — no air is going to the cylinder.' : ''}`,
  menu: (c, app) => [{ label: 'Push the manual override (yellow button)', run: () => { c.manualT = 1.5; app.addLog(`${c.label} manual override pressed`); app.say(c.f.stuck ? 'You push the manual override — nothing happens, the spool is stuck solid.' : 'You push the manual override — the valve shifts and air goes to the cylinder.'); if (c.f.stuck) c.manualT = 0; } }],
  part: 'solenoid valve', cost: 145,
};

/* ---------------- Gate cylinder + limit switch target (machine I) ---------------- */
TYPES.gate = {
  size: () => ({ w: 140, h: 90 }), terms: () => [],
  init(c) { c.pos = 0; }, elements() { }, ohms() { },
  update(c, s, dt) {
    const v = s.c[c.valve];
    const go = v && TYPES.solv.shifted(v) && airPsi(s) > 40;
    c.pos = Math.max(0, Math.min(1, c.pos + (go ? dt / 1.2 : -dt / 1.0)));
  },
  render(c, g) {
    el('rect', { x: 0, y: 30, width: 70, height: 22, rx: 3, fill: '#b0bec5', stroke: '#455a64' }, g);
    c._rod = el('rect', { x: 70, y: 37, width: 10, height: 8, fill: '#cfd8dc' }, g);
    c._gate = el('rect', { x: 80, y: 6, width: 14, height: 80, fill: '#ffb300', stroke: '#6d4c00' }, g);
    txt(g, 70, 104, c.label, 'plbl');
  },
  refresh(c) { const x = 70 + c.pos * 40; c._rod.setAttribute('width', 10 + c.pos * 40); c._gate.setAttribute('x', x + 10); },
  inspect: (c) => `${c.label}: air cylinder driving the diverter gate. Gate is ${c.pos > 0.95 ? 'fully OPEN' : c.pos < 0.05 ? 'CLOSED' : 'moving'}.`,
};

/* ---------------- Mechanical limit switch ---------------- */
TYPES.limit = {
  size: () => ({ w: 56, h: 60 }),
  terms: () => [['1', 14, 0, 'up'], ['2', 42, 0, 'up']],
  init(c) { c.closed = false; },
  elements(c, E) { if (c.closed) E.push({ k: 'S', a: P(c, '1'), b: P(c, '2') }); },
  ohms(c, E) { if (c.closed) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 0.2 }); },
  actuated(c, s) { const t = s.c[c.target]; return t && t.pos > 0.95; },
  settle(c, s) {
    const cl = c.f.welded || (!c.f.bent && !c.f.open && this.actuated(c, s));
    if (cl !== c.closed) { c.closed = cl; return true; }
    return false;
  },
  render(c, g) {
    el('rect', { x: 6, y: 18, width: 44, height: 40, rx: 3, fill: '#546e7a', stroke: '#263238' }, g);
    c._arm = el('line', { x1: 28, y1: 22, x2: 46, y2: 6, stroke: '#cfd8dc', 'stroke-width': 4 }, g);
    txt(g, 28, 46, c.label, 'clbl tiny');
  },
  refresh(c) { c._arm.setAttribute('x2', c.f.bent ? 54 : c.closed ? 40 : 46); c._arm.setAttribute('y2', c.f.bent ? 22 : c.closed ? 12 : 6); },
  inspect: (c) => `${c.label}: roller-lever limit switch, NO contact closes when the gate is fully open. Contact is ${c.closed ? 'CLOSED' : 'OPEN'}.` + (c.f.bent ? ' The lever arm is bent and swung around — the gate dog no longer reaches the roller.' : ''),
  menu: (c, app) => [{ label: 'Straighten & re-set the lever arm', repair: true, run: () => { const w = c.f.bent; c.f.bent = false; app.say(w ? 'You straighten the arm and tighten its clamp screw so the roller meets the gate dog.' : 'The lever was already set correctly.'); } }],
  part: 'limit switch', cost: 95,
};

/* ---------------- Zero-speed (motion) switch ---------------- */
TYPES.zss = {
  size: () => ({ w: 56, h: 46 }),
  terms: () => [['1', 14, 0, 'up'], ['2', 42, 0, 'up']],
  init(c) { c.closed = true; },
  elements(c, E) { if (c.closed) E.push({ k: 'S', a: P(c, '1'), b: P(c, '2') }); },
  ohms(c, E) { if (c.closed) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 0.2 }); },
  settle(c, s) {
    const conv = s.c[c.conv];
    const moving = conv && (conv.vel || 0) > 0.5 && !c.f.gap && !(c.f.flaky && Math.random() < 0.06);
    const cl = !moving;
    if (cl !== c.closed) { c.closed = cl; return true; }
    return false;
  },
  render(c, g) { box(g, 56, 46, '#ff8f00'); c._led = led(g, 46, 10); txt(g, 28, 30, c.label, 'tiny-dark'); },
  refresh(c) { setLed(c._led, !c.closed, '#00e676'); },
  inspect: (c) => `${c.label}: zero-speed switch on the TAIL pulley. Its NC contact stays closed while the pulley is NOT turning. LED ${c.closed ? 'off (no motion)' : 'ON (motion)'}.` + (c.f.gap ? ' The sensor has backed out — it\'s about 15 mm from the target wheel (spec is 3-5 mm).' : '') + (c.f.flaky ? ' The gap is about 7 mm — right at the edge of its range. Its LED flickers while the belt runs.' : ''),
  menu: (c, app) => [{ label: 'Re-gap the sensor to 4 mm', repair: true, run: () => { const w = c.f.gap || c.f.flaky; c.f.gap = false; c.f.flaky = false; app.say(w ? 'You thread the sensor back in to a 4 mm gap and lock the nut.' : 'The gap was already correct.'); } }],
  part: 'zero-speed switch', cost: 260,
};

/* ---------------- Timing relay (on-delay) ---------------- */
TYPES.timer = {
  size: () => ({ w: 80, h: 150 }),
  terms: () => [['A1', 20, 0, 'up'], ['15', 58, 0, 'up'], ['A2', 20, 150, 'down'], ['18', 58, 150, 'down']],
  init(c) { c.en = false; c.acc = 0; },
  preset: (c) => c.f.badSet ? 0.5 : (c.preset || 4),
  elements(c, E) {
    if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: 6000 });
    if (c.en && c.acc >= this.preset(c) && !c.f.contact) E.push({ k: 'S', a: P(c, '15'), b: P(c, '18') });
  },
  ohms(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: 2500 }); },
  settle(c, s) { const en = !c.f.coilOpen && s.vac(P(c, 'A1'), P(c, 'A2')) > 90; if (en !== c.en) { c.en = en; if (!en) c.acc = 0; return true; } return false; },
  update(c, s, dt) { if (c.en) c.acc += dt; },
  render(c, g) {
    box(g, 80, 150, '#eceff1', '#607d8b');
    txt(g, 40, 22, c.label, 'tiny-dark'); txt(g, 40, 34, 'ON-DELAY', 'tiny-dark');
    el('circle', { cx: 40, cy: 66, r: 18, fill: '#fff', stroke: '#333' }, g);
    c._dial = el('line', { x1: 40, y1: 66, x2: 40, y2: 50, stroke: '#c62828', 'stroke-width': 3 }, g);
    c._set = txt(g, 40, 98, '', 'tiny-dark');
    c._l1 = led(g, 24, 116); c._l2 = led(g, 56, 116); txt(g, 24, 130, 'ON', 'tiny-dark'); txt(g, 56, 130, 'TC', 'tiny-dark');
  },
  refresh(c) { const p = this.preset(c); c._dial.setAttribute('transform', `rotate(${-135 + p * 27} 40 66)`); c._set.textContent = `SET ${p} s`; setLed(c._l1, c.en); setLed(c._l2, c.en && c.acc >= p, '#ffd600'); },
  inspect: (c) => `${c.label}: on-delay timing relay, 120 VAC coil (A1-A2). Contact 15-18 closes ${TYPES.timer.preset(c)} s after the coil is energized. Dial set to ${TYPES.timer.preset(c)} s.`,
  menu: (c, app) => [{ label: 'Set the timer dial to 4 s (per the print)', repair: true, run: () => { const w = c.f.badSet; c.f.badSet = false; app.say(w ? 'You turn the dial from 0.5 s up to 4 s, as the print specifies.' : 'It was already at 4 s.'); } }],
  part: 'timing relay', cost: 110,
};

/* ---------------- Control relay (ice-cube / industrial) ---------------- */
TYPES.relay = {
  size: () => ({ w: 100, h: 150 }),
  terms: () => [['A1', 14, 0, 'up'], ['11', 38, 0, 'up'], ['23', 62, 0, 'up'], ['33', 86, 0, 'up'], ['A2', 14, 150, 'down'], ['12', 38, 150, 'down'], ['24', 62, 150, 'down'], ['34', 86, 150, 'down']],
  init(c) { c.on = false; },
  cts: [['11', '12', 1], ['23', '24', 0], ['33', '34', 0]],
  contacts(c, E, R) {
    for (const [a, b, nc] of this.cts) {
      const cl = nc ? !c.on : c.on;
      if (cl && !c.f['c' + a]) E.push(R ? { k: 'R', a: P(c, a), b: P(c, b), r: 0.1 } : { k: 'S', a: P(c, a), b: P(c, b) });
    }
  },
  elements(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: c.coilV === 24 ? 120 : 2400 }); this.contacts(c, E); },
  ohms(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: 900 }); this.contacts(c, E, true); },
  settle(c, s) { const k = (c.coilV || 120) / 120; const v = s.vac(P(c, 'A1'), P(c, 'A2')); let on = c.on; if (!on && v > 90 * k) on = true; else if (on && v < 54 * k) on = false; if (c.f.coilOpen) on = false; if (c.f.weld) on = true; if (on !== c.on) { c.on = on; return true; } return false; },
  render(c, g) {
    box(g, 100, 150, '#cfd8dc', '#607d8b');
    el('rect', { x: 14, y: 28, width: 72, height: 80, rx: 4, fill: '#b3e5fc66', stroke: '#90a4ae' }, g);
    txt(g, 50, 22, c.label, 'tiny-dark');
    c._led = led(g, 50, 120);
    txt(g, 50, 74, '11-12 NC', 'tiny-dark'); txt(g, 50, 86, '23-24 · 33-34 NO', 'tiny-dark');
  },
  refresh(c) { setLed(c._led, c.on, '#ff1744'); },
  inspect: (c) => `${c.label}: control relay, ${c.coilV || 120} VAC coil.${c.f.weld ? ' The armature is stuck in even with the coil off.' : ''} Contacts 11-12 NC, 23-24 and 33-34 NO. It is ${c.on ? 'ENERGIZED (LED on)' : 'not energized'}.`,
  part: 'control relay', cost: 70,
};

/* ---------------- Electric heater element ---------------- */
TYPES.heater = {
  size: () => ({ w: 70, h: 30 }),
  terms: () => [['1', 14, 0, 'up'], ['2', 56, 0, 'up']],
  init() { },
  elements(c, E) { if (!c.f.open) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 77 }); },
  ohms(c, E) { if (!c.f.open) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 72 }); },
  render(c, g) { box(g, 70, 30, '#6d4c41'); txt(g, 35, 20, c.label, 'clbl tiny'); },
  inspect: (c) => `${c.label}: 3 kW, 480 V cartridge heater bank in the platen (about 77 Ω hot).` + (c.f.open ? ' A burned spot is visible on one cartridge lead.' : ''),
  part: 'heater element', cost: 210,
};

/* ---------------- Heat press (cylinder, platen, part feed) ---------------- */
TYPES.press = {
  size: () => ({ w: 230, h: 250 }), terms: () => [],
  init(c) { c.pos = 0; c.T = c.T0 !== undefined ? c.T0 : 178; c.part = true; c.partT = 0; c.cycles = 0; c.hadExt = false; c.reachT = 0; },
  elements() { }, ohms() { },
  update(c, s, dt) {
    const v = s.c[c.valve];
    const ext = v && TYPES.solv.shifted(v) && airPsi(s) > 50;
    c.pos = Math.max(0, Math.min(1, c.pos + (ext ? dt / 0.9 : -dt / 0.8)));
    if (c.pos > 0.95 && c.part) c.hadExt = true;
    if (c.pos < 0.02 && c.hadExt) { c.hadExt = false; c.part = false; c.partT = 2; c.cycles++; }
    if (!c.part) { c.partT -= dt; if (c.partT <= 0) c.part = true; }
    const h = s.c[c.heater];
    const vh = h ? s.vac(P(h, '1'), P(h, '2')) : 0;
    const pw = h && !h.f.open ? vh * vh / 77 / 3000 : 0;
    c.T += dt * (pw * 9 - (c.T - 25) * 0.018);
    if (c.reachT > 0) c.reachT -= dt;
  },
  render(c, g) {
    el('rect', { x: 20, y: 0, width: 190, height: 18, fill: '#455a64' }, g);
    el('rect', { x: 20, y: 0, width: 14, height: 240, fill: '#455a64' }, g);
    el('rect', { x: 196, y: 0, width: 14, height: 240, fill: '#455a64' }, g);
    el('rect', { x: 92, y: 18, width: 46, height: 60, rx: 4, fill: '#b0bec5', stroke: '#37474f' }, g);
    c._rod = el('rect', { x: 109, y: 78, width: 12, height: 10, fill: '#cfd8dc' }, g);
    c._plat = el('rect', { x: 60, y: 88, width: 110, height: 26, rx: 3, fill: '#8d6e63' }, g);
    el('rect', { x: 50, y: 210, width: 130, height: 20, fill: '#607d8b' }, g);
    c._part = el('rect', { x: 85, y: 196, width: 60, height: 14, fill: '#9e9e9e', stroke: '#424242' }, g);
    c._T = txt(g, 115, 245, '', 'warn-txt');
    c._hand = txt(g, 190, 190, '', 'big-emoji');
    c._rag = el('path', { d: 'M150 150 q15 -10 30 0 q-10 15 -30 0', fill: '#eceff1', visibility: 'hidden' }, g);
  },
  refresh(c) {
    const y = c.pos * 80;
    c._rod.setAttribute('height', 10 + y);
    c._plat.setAttribute('y', 88 + y);
    c._plat.setAttribute('fill', c.T > 150 ? '#d84315' : c.T > 90 ? '#a1887f' : '#8d6e63');
    c._part.setAttribute('visibility', c.part ? 'visible' : 'hidden');
    c._T.textContent = `platen ${Math.round(c.T)} °C · ${c.cycles} cycles`;
    c._hand.textContent = c.reachT > 0 ? '✋' : '';
    c._rag.setAttribute('visibility', App.sim && App.sim.c.PER && App.sim.c.PER.f.rag ? 'visible' : 'hidden');
  },
  menu: (c, app) => [{ label: '✋ Reach into the die area', run: () => { c.reachT = 2; app.addLog('Reached into the die area'); } }],
  inspect: (c) => `${c.label}: pneumatic heat press. Cylinder ${c.pos > 0.95 ? 'EXTENDED' : c.pos < 0.05 ? 'retracted' : 'moving'}, platen at ${Math.round(c.T)} °C (target 165-180 °C), part ${c.part ? 'loaded in the fixture' : 'being loaded'}. ${c.cycles} cycles completed.`,
};

/* ---------------- Cylinder reed switch (2-wire) ---------------- */
TYPES.reed = {
  size: () => ({ w: 46, h: 30 }),
  terms: () => [['1', 12, 0, 'up'], ['2', 34, 0, 'up']],
  init(c) { c.closed = false; },
  elements(c, E) { E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: c.closed ? 3 : 1e7 }); },
  ohms(c, E) { if (c.closed) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 3 }); },
  settle(c, s) {
    const p = s.c[c.press]; const pos = p ? p.pos : 0;
    const cl = !c.f.slip && !c.f.dead && (c.at === 'ext' ? pos > 0.95 : pos < 0.05);
    if (cl !== c.closed) { c.closed = cl; return true; }
    return false;
  },
  render(c, g) { box(g, 46, 30, '#263238'); c._led = led(g, 38, 10); txt(g, 20, 22, c.label, 'clbl tiny'); },
  refresh(c) { setLed(c._led, c.closed, '#ff1744'); },
  inspect: (c) => `${c.label}: reed switch strapped to the cylinder body, senses the piston magnet at the ${c.at === 'ext' ? 'EXTENDED' : 'RETRACTED'} end. LED ${c.closed ? 'ON' : 'off'}.` + (c.f.slip ? ' Its clamp is loose — the switch has slid about 2 inches away from the end of the stroke.' : ''),
  menu: (c, app) => [{ label: 'Slide switch to the end of stroke & tighten', repair: true, run: () => { const w = c.f.slip; c.f.slip = false; app.say(w ? 'You slide the reed switch back to where its LED lights at end of stroke, and tighten the clamp.' : 'It was already positioned correctly.'); } }],
  part: 'reed switch', cost: 48,
};

/* ---------------- 3-wire DC sensor (inductive prox / through-beam receiver) ---------------- */
TYPES.sens3 = {
  size: () => ({ w: 60, h: 44 }),
  terms: () => [['BN', 10, 0, 'up'], ['BU', 30, 0, 'up'], ['BK', 50, 0, 'up']],
  init(c) { c.pw = false; c.det = false; c.out = false; },
  npn: (c) => !!c.f.npn,
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BU'), r: 2400 });
    if (c.out) E.push(this.npn(c) ? { k: 'R', a: P(c, 'BK'), b: P(c, 'BU'), r: 2 } : { k: 'R', a: P(c, 'BN'), b: P(c, 'BK'), r: 2 });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BU'), r: 15000 }); },
  sense(c, s) {
    if (c.kind === 'prox') { const p = s.c[c.press]; return !!(p && p.part) && !c.f.gap; }
    // through-beam receiver: "light" = beam received
    const e = s.c[c.emitter], p = s.c[c.press];
    const flick = e && e.f.marginal && p && p.pos > 0.1 && p.pos < 0.9 && Math.random() < 0.08;
    return !!(e && e.pw && !e.f.misalign && !c.f.rag && !(p && p.reachT > 0) && !flick);
  },
  settle(c, s) {
    const pw = s.vdc(P(c, 'BN'), P(c, 'BU')) > 18;
    const det = pw && !c.f.dead && this.sense(c, s);
    const out = c.kind === 'perx' ? (c.f.darkOn ? pw && !det && !c.f.dead : det) : det;
    const ch = pw !== c.pw || out !== c.out;
    c.pw = pw; c.det = det; c.out = out;
    return ch;
  },
  render(c, g) {
    box(g, 60, 44, c.kind === 'prox' ? '#90a4ae' : '#ffb300');
    c._pl = led(g, 12, 32); c._ol = led(g, 48, 32);
    txt(g, 30, 18, c.label, 'tiny-dark');
  },
  refresh(c) { setLed(c._pl, c.pw); setLed(c._ol, c.out, '#ffd600'); },
  inspect(c) {
    const base = c.kind === 'prox'
      ? `${c.label}: M18 inductive proximity sensor aimed at the part fixture. Senses metal within 8 mm.`
      : `${c.label}: through-beam photo-eye RECEIVER across the die opening. Output ON when it receives the emitter's beam (light-on), i.e. when the die area is clear.`;
    return base + ` Green power LED ${c.pw ? 'ON' : 'off'}, yellow output LED ${c.out ? 'ON' : 'off'}.` +
      (c.f.npn ? ' The label reads "NPN" — this is a sinking sensor. The rest of the machine uses PNP (sourcing) sensors.' : c.kind === 'prox' ? ' Label: PNP NO.' : '') +
      (c.f.gap ? ' The sensor has been knocked back in its bracket — it sits about 15 mm from where the part sits.' : '') +
      (c.f.darkOn ? ' The L.ON / D.ON switch on the back is set to D.ON (dark-on).' : '') +
      (c.f.rag ? ' A shop rag is draped over the receiver lens!' : '');
  },
  menu(c, app) {
    const m = [];
    if (c.kind === 'prox') m.push({ label: 'Re-set sensor gap to 4 mm', repair: true, run: () => { const w = c.f.gap; c.f.gap = false; app.say(w ? 'You slide the sensor back in its bracket to a 4 mm gap and lock it.' : 'The gap was already right.'); } });
    else {
      m.push({ label: 'Set receiver mode switch to L.ON (light-on)', repair: true, run: () => { const w = c.f.darkOn; c.f.darkOn = false; app.say(w ? 'You flip the mode switch to L.ON. The output now turns on when the beam is received.' : 'It was already on L.ON.'); } });
      m.push({ label: 'Remove obstruction from the beam', repair: true, run: () => { const w = c.f.rag; c.f.rag = false; app.say(w ? 'You pull a shop rag off the receiver.' : 'Nothing is blocking the beam.'); } });
    }
    return m;
  },
  part: 'sensor (PNP)', cost: 85,
};

/* ---------------- Through-beam emitter (2-wire power only) ---------------- */
TYPES.emit = {
  size: () => ({ w: 46, h: 44 }),
  terms: () => [['BN', 12, 0, 'up'], ['BU', 34, 0, 'up']],
  init(c) { c.pw = false; },
  elements(c, E) { E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BU'), r: 2000 }); },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BU'), r: 12000 }); },
  settle(c, s) { const pw = s.vdc(P(c, 'BN'), P(c, 'BU')) > 18 && !c.f.dead; if (pw !== c.pw) { c.pw = pw; return true; } return false; },
  render(c, g) { box(g, 46, 44, '#ffb300'); c._l = led(g, 34, 32); txt(g, 23, 18, c.label, 'tiny-dark'); },
  refresh(c) { setLed(c._l, c.pw); },
  inspect: (c) => `${c.label}: through-beam EMITTER (2-wire: BN +24 V, BU 0 V). Power LED ${c.pw ? 'ON' : 'off'}.` + (c.f.misalign ? ' Its mounting bracket has been bumped — it\'s pointing well off the receiver.' : '') + (c.f.marginal ? ' The bracket bolt is loose — the emitter shakes visibly every time the press strokes.' : ''),
  menu: (c, app) => [{ label: 'Re-align the emitter to the receiver', repair: true, run: () => { const w = c.f.misalign || c.f.marginal; c.f.misalign = false; c.f.marginal = false; app.say(w ? 'You re-aim the emitter until the receiver\'s output LED comes on solid, and tighten the bracket.' : 'Alignment was already good.'); } }],
  part: 'emitter', cost: 70,
};

/* ---------------- 2-wire 4-20 mA pressure transmitter ---------------- */
TYPES.ptx = {
  size: () => ({ w: 50, h: 60 }),
  terms: () => [['+', 14, 0, 'up'], ['-', 36, 0, 'up']],
  init(c) { c.mA = 0; c.R = 1e7; },
  elements(c, E) { if (!c.f.dead) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: c.R }); },
  ohms() { },
  settle(c, s) {
    const psi = c.src ? (s.c[c.src] ? s.c[c.src].psi || 0 : 0) : airPsi(s);
    const target = c.f.short ? 24 : (4 + 16 * Math.min(1, psi / 150)) / 1000;
    const R = c.f.short ? 60 : Math.max(10, 24 / target - 250);
    if (Math.abs(R - c.R) > 1) { c.R = R; return true; }
    return false;
  },
  render(c, g) {
    el('circle', { cx: 25, cy: 22, r: 20, fill: '#eceff1', stroke: '#455a64', 'stroke-width': 3 }, g);
    txt(g, 25, 26, 'PT', 'tiny-dark');
    el('rect', { x: 18, y: 42, width: 14, height: 16, fill: '#90a4ae' }, g);
    txt(g, 25, 74, c.label, 'plbl');
  },
  inspect: (c) => `${c.label}: 2-wire pressure transmitter, 0-150 psi → 4-20 mA, loop powered. The loop runs +24 V → PT+ → PT– → PLC AI0+ → 250 Ω input → AI0– → 0 V, so the PLC input sees 1-5 V.` + (c.f.short ? ' The transmitter\'s housing is full of water.' : ''),
  part: 'pressure transmitter', cost: 390,
};

/* ---------------- RTD (PT100) ---------------- */
TYPES.rtd = {
  size: () => ({ w: 50, h: 30 }),
  terms: () => [['1', 12, 0, 'up'], ['2', 38, 0, 'up']],
  init() { },
  R(c, s) { if (s && s.cal && s.cal.id === c.id) return 100 * (1 + 0.00385 * s.cal.val); const p = s && s.c[c.press]; const T = p ? (p.T !== undefined ? p.T : 25) : 25; return 100 * (1 + 0.00385 * T); },
  elements(c, E, s) { if (!c.f.open || (s && s.cal && s.cal.id === c.id)) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: this.R(c, s) }); },
  ohms(c, E, s) { this.elements(c, E, s); },
  render(c, g) { box(g, 50, 30, '#37474f'); txt(g, 25, 20, c.label, 'clbl tiny'); },
  inspect: (c) => `${c.label}: PT100 RTD in the platen (2-wire). 100 Ω at 0 °C, about 169 Ω at 180 °C.` + (c.f.open ? ' The sensor sheath is cracked where it enters the platen.' : ''),
  part: 'RTD', cost: 140,
};

/* ---------------- PLC with analog & RTD inputs ---------------- */
const PLC2_TOP = ['24V', '0V', 'M', 'I0', 'I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7'];
const PLC2_BOT = ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-', 'RTD+', 'RTD-'];
TYPES.plc2 = {
  size: () => ({ w: 340, h: 170 }),
  bot: (c) => c.bot || PLC2_BOT,
  terms(c) { return [...PLC2_TOP.map((n, i) => [n, 15 + i * 31, 0, 'up']), ...this.bot(c).map((n, i) => [n, 15 + i * 31, 170, 'down'])]; },
  init(c) {
    c.powered = false; c.inp = Array(8).fill(0); c.out = [0, 0, 0, 0]; c.tags = {}; c.timers = {}; c.ai = [0, 0, 0]; c.chk = 0;
    c.cfg = Object.assign({ ai0lo: 0, ai0hi: 150, ai1type: 'PT100' }, c.cfg || {});
    if (this.bot(c).includes('TC+') && !c.cfg.tcType) c.cfg.tcType = 'J';
    if (this.bot(c).includes('AI1+')) { c.cfg.ai1lo = c.cfg.ai1lo ?? 0; c.cfg.ai1hi = c.cfg.ai1hi ?? 150; delete c.cfg.ai1type; }
    c.base = Object.assign({}, c.cfg);
  },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, '24V'), b: P(c, '0V'), r: 200 });
    for (let i = 0; i < 8; i++) if (!c.f['inDead' + i]) E.push({ k: 'R', a: P(c, 'I' + i), b: P(c, 'M'), r: 4700 });
    E.push({ k: 'R', a: P(c, 'AI0+'), b: P(c, 'AI0-'), r: 250 });
    if (this.bot(c).includes('AI1+')) E.push({ k: 'R', a: P(c, 'AI1+'), b: P(c, 'AI1-'), r: 250 });
    for (let i = 0; i < 4; i++) if (c.powered && c.out[i] && !c.f['outDead' + i]) E.push({ k: 'S', a: P(c, 'L+'), b: P(c, 'Q' + i) });
  },
  ohms(c, E) {
    E.push({ k: 'R', a: P(c, '24V'), b: P(c, '0V'), r: 2200 });
    for (let i = 0; i < 8; i++) E.push({ k: 'R', a: P(c, 'I' + i), b: P(c, 'M'), r: 4700 });
    E.push({ k: 'R', a: P(c, 'AI0+'), b: P(c, 'AI0-'), r: 250 });
    if (this.bot(c).includes('AI1+')) E.push({ k: 'R', a: P(c, 'AI1+'), b: P(c, 'AI1-'), r: 250 });
  },
  readAnalog(c, s) {
    const mA = Math.max(0, s.vdc(P(c, 'AI0+'), P(c, 'AI0-'))) / 250 * 1000;
    c.mA = mA;
    c.ai[0] = c.cfg.ai0lo + (mA - 4) / 16 * (c.cfg.ai0hi - c.cfg.ai0lo);
    if (this.bot(c).includes('AI1+')) {
      const m1 = Math.max(0, s.vdc(P(c, 'AI1+'), P(c, 'AI1-'))) / 250 * 1000;
      c.mA1 = m1;
      c.ai[1] = c.cfg.ai1lo + (m1 - 4) / 16 * (c.cfg.ai1hi - c.cfg.ai1lo);
    } else {
      const R = s.ohms(P(c, 'RTD+'), P(c, 'RTD-'));
      c.rtdR = R;
      const r0 = c.cfg.ai1type === 'PT1000' ? 1000 : 100;
      c.ai[1] = !isFinite(R) || R > 5000 ? 850 : (R / r0 - 1) / 0.00385;
    }
    if (this.bot(c).includes('TC+')) {
      const open = !isFinite(s.ohms(P(c, 'TC+'), P(c, 'TC-')));
      const mV = s.vdc(P(c, 'TC+'), P(c, 'TC-')) * 1000;
      c.tcmV = mV;
      c.ai[2] = open ? 1370 : mV / (c.cfg.tcType === 'K' ? 0.041 : 0.0517) + 25;
    }
  },
  settle(c, s) {
    const pw = s.vdc(P(c, '24V'), P(c, '0V')) > 19;
    const inp = [...Array(8).keys()].map(i => (pw && !c.f['inDead' + i] && s.vdc(P(c, 'I' + i), P(c, 'M')) > 15) ? 1 : 0);
    if (!pw) { c.tags = {}; c.timers = {}; }
    else {
      inp.forEach((v, i) => c.tags['I0.' + i] = !!v);
      c.tags.AI0 = c.ai[0]; c.tags.AI1 = c.ai[1]; c.tags.AI2 = c.ai[2];
      PLCLogic.scan(c.program, c.tags, c.timers, c.forces);
    }
    const out = [0, 1, 2, 3].map(i => (pw && c.tags['Q0.' + i]) ? 1 : 0);
    const changed = pw !== c.powered || out.some((v, i) => v !== c.out[i]);
    c.powered = pw; c.inp = inp; c.out = out;
    return changed;
  },
  update(c, s, dt) {
    if (!c.powered) return;
    c.chk -= dt;
    if (c.chk <= 0) { c.chk = 0.3; this.readAnalog(c, s); }
    PLCLogic.tick(c.program, c.timers, dt);
  },
  render(c, g, app) {
    el('rect', { x: 0, y: 0, width: 340, height: 170, rx: 5, fill: '#37474f', stroke: '#1c262b' }, g);
    el('rect', { x: 6, y: 30, width: 328, height: 110, rx: 3, fill: '#455a64' }, g);
    txt(g, 52, 56, c.label, 'clbl big');
    txt(g, 52, 70, '8DI / 4DO / AI / RTD', 'clbl tiny');
    c._run = el('circle', { cx: 20, cy: 86, r: 5, fill: '#1b5e20' }, g); txt(g, 40, 90, 'RUN', 'clbl tiny');
    c._in = []; c._out = [];
    for (let i = 0; i < 8; i++) { const x = 15 + (i + 3) * 31; c._in.push(el('rect', { x: x - 6, y: 34, width: 12, height: 8, fill: '#33691e' }, g)); txt(g, x, 54, 'I0.' + i, 'clbl tiny'); }
    for (let i = 0; i < 4; i++) { const x = 15 + (i + 1) * 31; c._out.push(el('rect', { x: x - 6, y: 128, width: 12, height: 8, fill: '#33691e' }, g)); txt(g, x, 122, 'Q0.' + i, 'clbl tiny'); }
    c._ai = txt(g, 230, 112, '', 'clbl tiny');
    const lap = el('g', { class: 'clickable', transform: 'translate(120,74)' }, g);
    el('rect', { width: 92, height: 22, rx: 3, fill: '#263238', stroke: '#90a4ae' }, lap);
    txt(lap, 46, 15, '💻 Go online', 'clbl tiny');
    lap.addEventListener('pointerdown', (e) => { e.stopPropagation(); app && app.showTab('plc'); });
  },
  refresh(c) {
    c._run.setAttribute('fill', c.powered ? '#00e676' : '#1b5e20');
    c._in.forEach((r, i) => r.setAttribute('fill', c.inp[i] ? '#76ff03' : '#33691e'));
    c._out.forEach((r, i) => r.setAttribute('fill', c.powered && c.tags['Q0.' + i] ? '#76ff03' : '#33691e'));
    c._ai.textContent = c.powered ? (c.aiText ? c.aiText(c) : `AI0 ${c.ai[0].toFixed(0)} · AI1 ${c.ai[1].toFixed(0)}` + (this.bot(c).includes('TC+') ? ` · TC ${c.ai[2].toFixed(0)}` : '')) : '';
  },
  inspect: (c) => c.powered ? `${c.label}: RUN. Inputs ON: ${c.inp.map((v, i) => v ? 'I0.' + i : null).filter(Boolean).join(', ') || 'none'}. Outputs ON: ${[0, 1, 2, 3].filter(i => c.tags['Q0.' + i]).map(i => 'Q0.' + i).join(', ') || 'none'}. AI0 = ${c.ai[0].toFixed(1)} (${(c.mA || 0).toFixed(1)} mA). AI1 = ${c.ai[1].toFixed(1)}${c.mA1 !== undefined ? ` (${c.mA1.toFixed(1)} mA)` : ' °C (RTD)'}.${c.cfg.tcType ? ` TC = ${c.ai[2].toFixed(0)} °C (${(c.tcmV || 0).toFixed(2)} mV, type ${c.cfg.tcType}).` : ''} Online view shows the analog setup.`
    : `${c.label}: all LEDs OFF — no power.`,
  menu: (c, app) => [{ label: 'Go online with laptop (program, I/O, analog setup)', run: () => app.showTab('plc') }],
  part: 'PLC CPU', cost: 1100,
};
