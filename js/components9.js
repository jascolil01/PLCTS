'use strict';
/* Compressed air: compressor pump + receiver, air pressure switch, 120 V solenoid valve, drain timer, temperature switch */

/* ---------------- Compressor pump, aftercooler, receiver and plant demand ---------------- */
TYPES.acomp = {
  size: () => ({ w: 300, h: 210 }), terms: () => [],
  init(c) { c.psi = c.psi0 || 0; c.dischT = 90; c.loaded = false; c.water = 0; c.relief = false; c.loadFactor = 0.45; c.pk = 0; },
  elements() { }, ohms() { },
  update(c, s, dt) {
    const m = s.c[c.motor], sv = s.c[c.sv], dv = s.c[c.dv];
    const run = m && m.state === 'run';
    const fwd = run && m.dir > 0;
    c.loaded = run && sv && sv.on;
    const pump = c.loaded && !c.f.belt;
    const out = pump && fwd ? 9 * (c.f.intake ? 0.45 : 1) : 0;
    const drain = dv && (dv.on || dv.f.stuckOpen);
    const demand = 2 + (c.f.plantLeak ? 8 : 0) + (drain ? 5 : 0) + (c.f.chkValve && !pump ? 4 : 0);
    c.psi = Math.max(0, c.psi + dt * (out - demand * Math.min(1, c.psi / 40 + 0.15)));
    const relief = c.f.reliefLow ? 110 : 150;
    c.relief = c.psi >= relief;
    if (c.relief) { if (!c.reliefEv) s.event(`${c.label}: safety relief valve popped at ${relief} psi!`); c.reliefEv = true; c.psi = relief; } else c.reliefEv = false;
    c.pk = Math.max(c.pk, c.psi);
    const target = !run ? 90 : (pump ? (fwd ? 180 : 285) : 130) + (c.f.cooler && pump ? 90 : 0);
    c.dischT += (target - c.dischT) * Math.min(1, dt / 9);
    if (!drain) c.water = Math.min(1, c.water + dt * (pump ? 0.006 : 0)); else c.water = Math.max(0, c.water - dt * 0.2);
    c.loadFactor = !run ? 0 : c.f.belt ? 0.25 : pump ? (c.f.intake ? 0.8 : 1) : 0.45;
  },
  temp: (c) => (c.dischT - 32) * 5 / 9,
  render(c, g) {
    el('rect', { x: 0, y: 120, width: 300, height: 70, rx: 35, fill: '#c62828', stroke: '#7f0000', 'stroke-width': 2 }, g);
    txt(g, 150, 160, 'RECEIVER 80 gal · MAWP 165 psi', 'clbl tiny');
    el('rect', { x: 40, y: 30, width: 120, height: 80, rx: 8, fill: '#455a64', stroke: '#263238', 'stroke-width': 2 }, g);
    for (let i = 0; i < 6; i++) el('line', { x1: 48, y1: 40 + i * 12, x2: 152, y2: 40 + i * 12, stroke: '#78909c', 'stroke-width': 3 }, g);
    txt(g, 100, 24, 'PUMP + AFTERCOOLER', 'clbl tiny');
    c._fl = el('circle', { cx: 210, cy: 70, r: 34, fill: '#90a4ae', stroke: '#37474f', 'stroke-width': 3 }, g);
    c._sp = el('line', { x1: 210, y1: 70, x2: 210, y2: 40, stroke: '#37474f', 'stroke-width': 4 }, g);
    const gg = el('g', { transform: 'translate(270,60)' }, g);
    el('circle', { r: 26, fill: '#fff', stroke: '#333', 'stroke-width': 3 }, gg);
    c._n = el('line', { x1: 0, y1: 0, x2: 0, y2: -20, stroke: '#c62828', 'stroke-width': 2.5 }, gg);
    c._pv = txt(gg, 0, 14, '', 'tiny-dark'); txt(gg, 0, 40, 'TANK psi', 'clbl tiny');
    c._st = txt(g, 150, 208, '', 'warn-txt');
    c._ang = 0;
  },
  refresh(c) {
    c._n.setAttribute('transform', `rotate(${-130 + 260 * Math.min(1, c.psi / 200)})`);
    c._pv.textContent = Math.round(c.psi);
    if (c.loaded && !c.f.belt) c._ang = (c._ang + 25) % 360;
    c._sp.setAttribute('transform', `rotate(${c._ang} 210 70)`);
    c._st.textContent = c.relief ? '💨 SAFETY VALVE BLOWING' : c.loaded ? (c.f.belt ? 'motor running — pump not turning!' : 'LOADED — pumping') : '';
  },
  inspect: (c) => `${c.label}: receiver ${Math.round(c.psi)} psi (cut-out 125, cut-in 105; safety valve 150 psi). Discharge temperature ${Math.round(c.dischT)} °F (high-temp switch opens at 225 °F). ${c.loaded ? 'Pump is LOADED (unloader solenoid energized).' : 'Pump is unloaded.'}` +
    (c.f.belt ? ' The drive belts are glazed and slipping — the flywheel barely turns.' : '') + (c.f.intake ? ' The intake filter is black and collapsed.' : '') + (c.f.cooler ? ' The aftercooler fins are packed with oily dust.' : '') +
    (c.f.chkValve ? ' You can hear air hissing back through the pump head when it unloads.' : '') + (c.f.plantLeak ? ' There\'s a loud hiss from a split hose on the plant header.' : '') + (c.f.reliefLow ? ' The safety valve is weeping and its tag says 110 psi — the wrong valve.' : '') +
    (c.water > 0.5 ? ' The tank drain hasn\'t blown down — there\'s a lot of water in the receiver.' : ''),
  menu: (c) => [
    { label: 'Replace the intake filter', repair: true, run: () => { c.f.intake = false; } },
    { label: 'Replace & tension the drive belts', repair: true, run: () => { c.f.belt = false; } },
    { label: 'Clean the aftercooler', repair: true, run: () => { c.f.cooler = false; } },
    { label: 'Replace the check valve', repair: true, run: () => { c.f.chkValve = false; } },
    { label: 'Repair the leaking plant hose', repair: true, run: () => { c.f.plantLeak = false; } },
    { label: 'Replace the safety relief valve (150 psi)', repair: true, run: () => { c.f.reliefLow = false; } }],
};

/* ---------------- Air pressure switch (NC, opens at cut-out) ---------------- */
TYPES.apsw = {
  size: () => ({ w: 70, h: 90 }),
  terms: () => [['1', 18, 0, 'up'], ['2', 52, 0, 'up']],
  init(c) { c.closed = true; },
  sp: (c) => c.f.lowSet ? [70, 90] : [105, 125],
  elements(c, E) { if ((c.closed || c.f.welded) && !c.f.open) E.push({ k: 'S', a: P(c, '1'), b: P(c, '2') }); },
  ohms(c, E) { if ((c.closed || c.f.welded) && !c.f.open) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 0.1 }); },
  settle(c, s) {
    const r = s.c[c.src]; const p = c.f.senseLine ? 0 : r ? r.psi : 0;
    const [cin, cout] = this.sp(c);
    let cl = c.closed;
    if (cl && p >= cout) cl = false; else if (!cl && p <= cin) cl = true;
    if (cl !== c.closed) { c.closed = cl; return true; }
    return false;
  },
  render(c, g) {
    el('rect', { x: 4, y: 8, width: 62, height: 64, rx: 6, fill: '#37474f', stroke: '#111' }, g);
    el('rect', { x: 28, y: 72, width: 14, height: 14, fill: '#90a4ae' }, g);
    txt(g, 35, 32, 'PS', 'clbl'); c._st = txt(g, 35, 52, '', 'clbl tiny');
    txt(g, 35, 104, c.label, 'plbl');
  },
  refresh(c) { c._st.textContent = (c.closed || c.f.welded) && !c.f.open ? 'LOAD' : 'UNLOAD'; },
  inspect: (c, s) => `${c.label}: load/unload pressure switch, NC contact 1-2. Opens (unload) at ${TYPES.apsw.sp(c)[1]} psi, recloses at ${TYPES.apsw.sp(c)[0]} psi.${c.f.lowSet ? ' Its range screw has been turned way down — the print says 105/125 psi.' : ''}${c.f.senseLine ? ' Its sensing tube is kinked and full of rusty sludge.' : ''}${c.f.welded ? ' Contacts look burned.' : ''}`,
  menu: (c) => [{ label: 'Set cut-in/cut-out to 105/125 psi', repair: true, run: () => { c.f.lowSet = false; } }, { label: 'Clear / replace the sensing line', repair: true, run: () => { c.f.senseLine = false; } }],
  part: 'pressure switch', cost: 95,
};

/* ---------------- 120 VAC solenoid valve ---------------- */
TYPES.sol120 = {
  size: () => ({ w: 70, h: 80 }),
  terms: () => [['1', 18, 0, 'up'], ['2', 52, 0, 'up']],
  init(c) { c.on = false; },
  elements(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: c.f.coilShort ? 2 : 400 }); },
  ohms(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: c.f.coilShort ? 0.6 : 180 }); },
  settle(c, s) { const on = !c.f.coilOpen && !c.f.coilShort && s.vac(P(c, '1'), P(c, '2')) > 85; if (on !== c.on) { c.on = on; return true; } return false; },
  render(c, g) {
    el('rect', { x: 10, y: 6, width: 50, height: 40, rx: 4, fill: '#212121' }, g);
    el('rect', { x: 0, y: 46, width: 70, height: 18, rx: 3, fill: '#b0bec5' }, g);
    c._led = el('circle', { cx: 35, cy: 26, r: 6, fill: '#333' }, g);
    txt(g, 35, 78, c.label, 'plbl');
  },
  refresh(c) { c._led.setAttribute('fill', c.on ? '#ffeb3b' : '#333'); },
  inspect: (c) => `${c.label}: ${c.what || '120 VAC solenoid valve'}. Coil ${c.on ? 'energized (indicator lit)' : 'not energized'}.${c.f.stuckOpen ? ' Air is blowing out of it constantly — the valve is stuck open with debris.' : ''}${c.f.coilShort ? ' The coil housing is scorched.' : ''}`,
  part: 'solenoid valve', cost: 85,
};

/* ---------------- Auto drain timer ---------------- */
TYPES.dtimer = {
  size: () => ({ w: 70, h: 100 }),
  terms: () => [['L', 14, 0, 'up'], ['N', 56, 0, 'up'], ['OUT', 35, 100, 'down']],
  init(c) { c.t = 0; c.out = false; c.pw = false; },
  elements(c, E) { E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 12000 }); if (c.out) E.push({ k: 'S', a: P(c, 'L'), b: P(c, 'OUT') }); },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 9000 }); },
  settle(c, s) { const pw = s.vac(P(c, 'L'), P(c, 'N')) > 90; const out = pw && !c.f.dead && c.t % 20 < 2.5; const ch = out !== c.out; c.pw = pw; c.out = out; return ch; },
  update(c, s, dt) { if (c.pw) c.t += dt; else c.t = 0; },
  render(c, g) { box(g, 70, 100, '#eceff1', '#607d8b'); txt(g, 35, 22, c.label, 'tiny-dark'); txt(g, 35, 34, 'DRAIN TIMER', 'tiny-dark'); c._l1 = led(g, 22, 60); c._l2 = led(g, 48, 60); txt(g, 22, 74, 'PWR', 'tiny-dark'); txt(g, 48, 74, 'OUT', 'tiny-dark'); txt(g, 35, 90, 'open 2.5 s / 20 s', 'tiny-dark'); },
  refresh(c) { setLed(c._l1, c.pw); setLed(c._l2, c.out, '#ffd600'); },
  inspect: (c) => `${c.label}: auto-drain timer. Opens the receiver drain valve for 2.5 s every 20 s while the compressor runs. PWR LED ${c.pw ? 'on' : 'off'}.${c.f.dead && c.pw ? ' The OUT LED never lights.' : ''}`,
  part: 'drain timer', cost: 75,
};

/* ---------------- Temperature switch (NC, opens hot) ---------------- */
TYPES.tsw = {
  size: () => ({ w: 60, h: 70 }),
  terms: () => [['1', 15, 0, 'up'], ['2', 45, 0, 'up']],
  init(c) { c.closed = true; },
  elements(c, E) { if (c.closed && !c.f.open) E.push({ k: 'S', a: P(c, '1'), b: P(c, '2') }); },
  ohms(c, E) { if (c.closed && !c.f.open) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 0.1 }); },
  settle(c, s) {
    const src = s.c[c.src]; const T = src ? src.dischT : 90;
    let cl = c.closed;
    if (cl && T > c.trip) { cl = false; s.event(`${c.label} OPENED at ${Math.round(T)} °F`); } else if (!cl && T < c.reset) cl = true;
    if (cl !== c.closed) { c.closed = cl; return true; }
    return false;
  },
  render(c, g) { el('rect', { x: 6, y: 6, width: 48, height: 44, rx: 6, fill: '#bf360c' }, g); txt(g, 30, 32, 'HTS', 'clbl'); txt(g, 30, 64, c.label, 'plbl'); },
  inspect: (c, s) => `${c.label}: discharge high-temperature switch, NC. Opens above ${c.trip} °F, recloses below ${c.reset} °F. Discharge now ${Math.round(s.c[c.src].dischT)} °F. Contact ${c.closed && !c.f.open ? 'closed' : 'OPEN'}.`,
  part: 'temperature switch', cost: 65,
};
