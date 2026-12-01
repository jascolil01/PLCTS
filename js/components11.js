'use strict';
/* Standby power: diesel generator + controller, battery, charger, block heater, output breaker, automatic transfer switch */

/* ---------------- 3-pole breaker (no source) ---------------- */
TYPES.brk3 = {
  size: () => ({ w: 120, h: 150 }),
  terms: () => [['L1', 24, 0, 'up'], ['L2', 60, 0, 'up'], ['L3', 96, 0, 'up'], ['T1', 24, 150, 'down'], ['T2', 60, 150, 'down'], ['T3', 96, 150, 'down']],
  init(c) { if (c.on === undefined) c.on = true; },
  elements(c, E) { if (c.on) for (let i = 1; i <= 3; i++) E.push({ k: 'S', a: P(c, 'L' + i), b: P(c, 'T' + i) }); },
  ohms(c, E) { this.elements(c, E); },
  render(c, g, app) {
    el('rect', { x: 0, y: 0, width: 120, height: 150, rx: 6, fill: '#37474f', stroke: '#111' }, g);
    txt(g, 60, 26, c.label, 'clbl tiny');
    c._h = el('rect', { x: 46, y: 50, width: 28, height: 50, rx: 4, fill: '#eceff1' }, g);
    c._t = txt(g, 60, 124, '', 'clbl');
  },
  refresh(c) { c._h.setAttribute('y', c.on ? 46 : 70); c._t.textContent = c.on ? 'ON' : 'OFF'; },
  inspect: (c) => `${c.label}: 3-pole circuit breaker, ${c.on ? 'ON (closed)' : 'OFF (open)'}.${c.f.leftOff ? ' A tag on it says "OFF for maintenance — 3rd shift" from last week.' : ''}`,
  menu: (c, app) => [{ label: c.on ? 'Turn breaker OFF' : 'Turn breaker ON', run: () => { c.on = !c.on; if (c.on && c.f.leftOff) { c.f.leftOff = false; app.stats.lastRepair = app.sim.t; app.stats.verified = false; app.stats.repairs++; } app.addLog(`${c.label} ${c.on ? 'ON' : 'OFF'}`); } }],
  part: 'breaker', cost: 480,
};

/* ---------------- 12 V starting battery ---------------- */
TYPES.bat = {
  size: () => ({ w: 90, h: 60 }),
  terms: () => [['+', 20, 0, 'up'], ['-', 70, 0, 'up']],
  init(c) { c.soc = c.soc0 !== undefined ? c.soc0 : 1; },
  emf: (c) => 11.6 + 1.0 * Math.min(c.soc, c.f.dead ? 0.3 : 1),
  elements(c, E) { E.push({ k: 'V', a: P(c, '_e'), b: P(c, '-'), dc: this.emf(c) }, { k: 'R', a: P(c, '_e'), b: P(c, '+'), r: c.f.dead ? 0.3 : 0.02 }); },
  ohms() { },
  update(c, s, dt) {
    const ch = s.c[c.chg], g = s.c[c.gen];
    if (g && g.crank) c.soc = Math.max(0, c.soc - dt * 0.01);
    else if (ch && ch.on) c.soc = Math.min(1, c.soc + dt * 0.1);
  },
  render(c, g) { el('rect', { x: 0, y: 8, width: 90, height: 52, rx: 4, fill: '#212121' }, g); el('rect', { x: 12, y: 0, width: 14, height: 10, fill: '#c62828' }, g); el('rect', { x: 64, y: 0, width: 14, height: 10, fill: '#424242' }, g); txt(g, 45, 40, '12 V', 'clbl'); txt(g, 45, 76, c.label, 'plbl'); },
  inspect: (c) => `${c.label}: 12 V starting battery (lead-acid). A healthy charged battery rests at 12.6 V and stays above ~9.6 V while cranking.${c.f.dead ? ' The case is swollen and dated 6 years ago.' : ''}`,
  part: 'starting battery', cost: 260,
};

/* ---------------- Battery charger ---------------- */
TYPES.chg = {
  size: () => ({ w: 90, h: 110 }),
  terms: () => [['L', 20, 0, 'up'], ['N', 45, 0, 'up'], ['+', 20, 110, 'down'], ['-', 70, 110, 'down']],
  init(c) { c.on = false; },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 600 });
    if (c.on) E.push({ k: 'V', a: P(c, '_o'), b: P(c, '-'), dc: 13.6 }, { k: 'R', a: P(c, '_o'), b: P(c, '+'), r: 0.6 });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 400 }); },
  settle(c, s) { const on = s.vac(P(c, 'L'), P(c, 'N')) > 90 && !c.f.fuse && !c.f.dead; if (on !== c.on) { c.on = on; return true; } return false; },
  render(c, g) { box(g, 90, 110, '#eceff1', '#607d8b'); txt(g, 45, 22, c.label, 'tiny-dark'); txt(g, 45, 34, 'BATTERY CHARGER', 'tiny-dark'); c._l = led(g, 45, 62); txt(g, 45, 78, 'CHARGING', 'tiny-dark'); txt(g, 45, 96, '120 VAC → 13.6 VDC', 'tiny-dark'); },
  refresh(c) { setLed(c._l, c.on); },
  inspect: (c) => `${c.label}: float battery charger, 120 VAC in (L-N), 13.6 VDC out (+/-). CHARGING LED ${c.on ? 'on' : 'off'}.${c.f.fuse ? ' Its DC output fuse is blackened.' : ''}`,
  menu: (c) => [{ label: 'Replace the charger DC output fuse', repair: true, run: () => { c.f.fuse = false; } }],
  part: 'battery charger', cost: 340,
};

/* ---------------- Engine block heater (120 V) ---------------- */
TYPES.bheat = {
  size: () => ({ w: 80, h: 40 }),
  terms: () => [['1', 18, 0, 'up'], ['2', 62, 0, 'up']],
  init() { },
  elements(c, E) { if (!c.f.open) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 12 }); },
  ohms(c, E) { if (!c.f.open) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 11 }); },
  render(c, g) { box(g, 80, 40, '#795548'); txt(g, 40, 25, 'BLOCK HTR', 'clbl tiny'); txt(g, 40, 56, c.label, 'plbl'); },
  inspect: (c) => `${c.label}: 1200 W engine block heater (≈11 Ω), keeps the coolant warm so the diesel starts instantly.`,
  part: 'block heater', cost: 190,
};

/* ---------------- Diesel generator set + controller ---------------- */
TYPES.gen = {
  size: () => ({ w: 300, h: 190 }),
  terms: () => [['G1', 200, 0, 'up'], ['G2', 236, 0, 'up'], ['G3', 272, 0, 'up'], ['B+', 20, 190, 'down'], ['B-', 50, 190, 'down'], ['S1', 90, 190, 'down'], ['S2', 120, 190, 'down']],
  init(c) { c.mode = c.mode || 'AUTO'; c.running = false; c.crank = false; c.alarm = ''; c.t = 0; c.att = 0; c.rest = 0; c.runT = 0; c.engT = c.cold ? 2 : 40; c.Hz = 0; c.V = 0; c.remote = false; },
  elements(c, E) {
    if (c.running && c.runT > 2) [0, -120, 120].forEach((a, i) => E.push({ k: 'V', a: P(c, 'G' + (i + 1)), b: 'GND', ac: polar(c.V, a) }));
    E.push({ k: 'V', a: P(c, '_s'), b: P(c, 'B-'), dc: 12 }, { k: 'R', a: P(c, '_s'), b: P(c, 'S1'), r: 1000 }, { k: 'R', a: P(c, 'S2'), b: P(c, 'B-'), r: 4700 });
    E.push({ k: 'R', a: P(c, 'B+'), b: P(c, 'B-'), r: c.crank ? 0.08 : 200 });
    E.push({ k: 'S', a: P(c, 'B-'), b: 'GND' });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'S2'), b: P(c, 'B-'), r: 4700 }, { k: 'S', a: P(c, 'B-'), b: 'GND' }); },
  settle(c, s) { c.remote = s.vdc(P(c, 'S2'), P(c, 'B-')) > 6; c.vb = s.vdc(P(c, 'B+'), P(c, 'B-')); return false; },
  shutdown(c, s, why) { c.running = false; c.crank = false; c.alarm = why; c.runT = 0; s.event(`Generator SHUTDOWN: ${why}`); },
  update(c, s, dt) {
    const bh = s.c[c.heater];
    const heated = bh && !bh.f.open && s.vac(P(bh, '1'), P(bh, '2')) > 90;
    c.engT += dt * ((c.running ? 85 : heated ? 40 : c.cold ? 2 : 25) - c.engT) * (c.running ? 0.05 : 0.02);
    const want = !c.alarm && (c.mode === 'RUN' || (c.mode === 'AUTO' && c.remote));
    if (c.mode === 'OFF') { c.alarm = ''; c.att = 0; }
    if (!want) { if (c.running || c.crank) s.event('Generator stopped'); c.running = false; c.crank = false; c.runT = 0; c.att = c.alarm ? c.att : 0; c.V = 0; c.Hz = 0; return; }
    if (c.running) {
      c.runT += dt;
      c.V = c.runT > 2 ? (c.f.avr ? 170 : 277) : 0; c.Hz = c.runT > 2 ? (c.f.govern ? 55 : 60) : 0;
      if (c.f.oilSender && c.runT > 2) return this.shutdown(c, s, 'LOW OIL PRESSURE');
      if (c.f.lowFuel && c.runT > 6) return this.shutdown(c, s, 'LOW FUEL');
      if (c.f.coolant && c.runT > 18) return this.shutdown(c, s, 'HIGH COOLANT TEMP');
      return;
    }
    // cranking cycle: 3 s crank, 2 s rest, 3 attempts
    if (c.rest > 0) { c.rest -= dt; return; }
    if (!c.crank) { c.crank = true; c.t = 0; c.att++; s.event(`Generator cranking (attempt ${c.att})`); return; }
    c.t += dt;
    const turns = c.vb > 9.5;
    if (turns && c.t > 1.2 && !c.f.fuelSol && c.engT > 10) { c.crank = false; c.running = true; c.runT = 0; s.event('Generator started'); return; }
    if (c.t >= 3) { c.crank = false; if (c.att >= 3) { this.shutdown(c, s, 'OVERCRANK'); return; } c.rest = 2; }
  },
  temp: (c) => c.engT,
  render(c, g, app) {
    el('rect', { x: 0, y: 20, width: 300, height: 170, rx: 8, fill: '#f9a825', stroke: '#5d4300', 'stroke-width': 3 }, g);
    for (let i = 0; i < 7; i++) el('rect', { x: 14 + i * 22, y: 40, width: 14, height: 70, rx: 3, fill: '#c17900' }, g);
    el('rect', { x: 170, y: 36, width: 120, height: 90, rx: 4, fill: '#212121' }, g);
    c._st = txt(g, 230, 62, '', 'gen-st'); c._v = txt(g, 230, 82, '', 'gen-v'); c._a = txt(g, 230, 104, '', 'gen-a');
    const modes = ['OFF', 'AUTO', 'RUN'];
    modes.forEach((m, i) => {
      const b = el('g', { class: 'clickable pbtn', transform: `translate(${186 + i * 36},140)` }, g);
      el('rect', { x: -15, y: -11, width: 30, height: 22, rx: 3, fill: '#455a64', stroke: '#111' }, b); txt(b, 0, 4, m, 'clbl tiny');
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); app && app.genMode && app.genMode(c, m); });
    });
    c._mb = el('rect', { x: 171, y: 128, width: 30, height: 24, fill: 'none', stroke: '#00e676', 'stroke-width': 2 }, g);
    txt(g, 80, 136, c.label, 'clbl'); txt(g, 80, 152, '150 kW 480 V 3Φ', 'clbl tiny');
  },
  refresh(c) {
    c._st.textContent = c.alarm ? '⚠ ' + c.alarm : c.running ? (c.runT > 2 ? 'RUNNING' : 'WARMING UP') : c.crank ? 'CRANKING' : c.mode === 'AUTO' ? 'READY (AUTO)' : c.mode;
    c._v.textContent = c.running && c.runT > 2 ? `${Math.round(c.V * 1.732)} V ${c.Hz} Hz` : `batt ${(c.vb || 0).toFixed(1)} V`;
    c._a.textContent = `engine ${Math.round(c.engT)} °C`;
    c._mb.setAttribute('x', 171 + ['OFF', 'AUTO', 'RUN'].indexOf(c.mode) * 36);
  },
  inspect: (c) => `${c.label}: diesel generator set with automatic controller. Mode ${c.mode}. ${c.alarm ? 'ALARM: ' + c.alarm + ' (latched — select OFF to reset).' : c.running ? `Running, ${Math.round(c.V * 1.732)} V, ${c.Hz} Hz.` : 'Stopped.'} Battery ${(c.vb || 0).toFixed(1)} V, engine ${Math.round(c.engT)} °C. Remote start input S1-S2 is ${c.remote ? 'CLOSED (start requested)' : 'open'}.` +
    (c.f.lowFuel ? ' The fuel gauge reads empty.' : '') + (c.f.coolant ? ' The coolant overflow bottle is empty and there\'s a puddle under the radiator.' : '') + (c.f.govern ? ' The governor speed setting has been turned down.' : ''),
  menu: (c, app) => [
    { label: 'Mode → AUTO', run: () => app.genMode(c, 'AUTO') }, { label: 'Mode → OFF (also resets alarms)', run: () => app.genMode(c, 'OFF') }, { label: 'Mode → RUN (manual, no transfer)', run: () => app.genMode(c, 'RUN') },
    { label: 'Refuel the day tank', repair: true, run: () => { c.f.lowFuel = false; } },
    { label: 'Repair the radiator leak & top up coolant', repair: true, run: () => { c.f.coolant = false; } },
    { label: 'Replace the voltage regulator (AVR)', repair: true, run: () => { c.f.avr = false; } },
    { label: 'Adjust the governor to 60 Hz', repair: true, run: () => { c.f.govern = false; } },
    { label: 'Replace the oil pressure sender', repair: true, run: () => { c.f.oilSender = false; } },
    { label: 'Replace the fuel shut-off solenoid', repair: true, run: () => { c.f.fuelSol = false; } },
    { label: 'Swap two generator output leads (G1 ↔ G3)', repair: true, run: () => { app.sim.swapLeads('GEN.G1', 'GEN.G3'); app.buildScene(); } }],
};

/* ---------------- Automatic transfer switch ---------------- */
TYPES.ats = {
  size: () => ({ w: 260, h: 200 }),
  terms: () => [['N1', 20, 0, 'up'], ['N2', 50, 0, 'up'], ['N3', 80, 0, 'up'], ['E1', 180, 0, 'up'], ['E2', 210, 0, 'up'], ['E3', 240, 0, 'up'],
    ['T1', 100, 200, 'down'], ['T2', 130, 200, 'down'], ['T3', 160, 200, 'down'], ['S1', 20, 200, 'down'], ['S2', 50, 200, 'down']],
  init(c) { c.pos = 'N'; c.test = false; c.tN = 0; c.tE = 0; c.tR = 0; c.tC = 0; c.start = false; c.nOK = true; c.eOK = false; c.on = false; c.cmd = 'N'; },
  tdne: (c) => c.f.tdne ? 300 : 3, tden: (c) => c.f.tden ? 9999 : 5,
  elements(c, E) {
    const pos = c.pos;
    if (pos === 'N') for (let i = 1; i <= 3; i++) E.push({ k: 'S', a: P(c, 'N' + i), b: P(c, 'T' + i) });
    if (pos === 'E') for (let i = 1; i <= 3; i++) E.push({ k: 'S', a: P(c, 'E' + i), b: P(c, 'T' + i) });
    if ((c.start || c.f.startWeld) && !c.f.startCt) E.push({ k: 'S', a: P(c, 'S1'), b: P(c, 'S2') });
  },
  ohms(c, E) { this.elements(c, E); },
  ll(c, s, p) { return [[1, 2], [2, 3], [3, 1]].map(([a, b]) => s.vac(P(c, p + a), P(c, p + b))); },
  settle(c, s) {
    const n = this.ll(c, s, 'N');
    if (c.f.sense2) { n[0] = 0; n[1] = 0; }
    c.nOK = !c.test && (c.f.sense1 ? n[0] > 408 : n.every(v => v > 408));
    const e = this.ll(c, s, 'E'), g = s.c[c.gen];
    c.eOK = e.every(v => v > 430) && g && g.Hz >= 58;
    c.on = c.pos === 'E';
    return false;
  },
  update(c, s, dt) {
    if (!c.nOK) { c.tN += dt; c.tR = 0; } else { c.tN = 0; }
    if (!c.nOK && c.tN > 1) c.start = true;
    if (!c.nOK && c.eOK && !c.f.inhibit) { c.tE += dt; if (c.tE > this.tdne(c) && c.cmd !== 'E') { c.cmd = 'E'; s.event('ATS: transfer to EMERGENCY'); } } else c.tE = 0;
    if (c.nOK && c.cmd === 'E') { c.tR += dt; if (c.tR > this.tden(c)) { c.cmd = 'N'; c.tR = 0; c.tC = 5; s.event('ATS: retransfer to NORMAL'); } }
    if (c.nOK && c.cmd === 'N' && c.start) { if (c.tC > 0) c.tC -= dt; else if (c.tN === 0) { c.start = false; s.event('ATS: engine start signal removed (cool-down done)'); } }
    c.pos = c.f.mech ? 'N' : c.cmd;
  },
  render(c, g, app) {
    el('rect', { x: 0, y: 14, width: 260, height: 170, rx: 6, fill: '#cfd8dc', stroke: '#455a64', 'stroke-width': 2 }, g);
    txt(g, 130, 34, c.label, 'tiny-dark');
    c._ln = led(g, 40, 60); txt(g, 40, 76, 'NORMAL OK', 'tiny-dark'); c._le = led(g, 220, 60); txt(g, 220, 76, 'EMERG OK', 'tiny-dark');
    c._pn = led(g, 90, 106); txt(g, 90, 122, 'ON NORMAL', 'tiny-dark'); c._pe = led(g, 170, 106); txt(g, 170, 122, 'ON EMERG', 'tiny-dark');
    c._msg = txt(g, 130, 146, '', 'tiny-dark');
    const b = el('g', { class: 'clickable pbtn', transform: 'translate(130,168)' }, g);
    c._tb = el('rect', { x: -44, y: -11, width: 88, height: 22, rx: 4, fill: '#fff59d', stroke: '#827717' }, b); c._tt = txt(b, 0, 4, 'TEST', 'tiny-dark');
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); app && app.atsTest && app.atsTest(c); });
  },
  refresh(c) {
    setLed(c._ln, c.nOK && !c.test); setLed(c._le, c.eOK, '#ffd600'); setLed(c._pn, c.pos === 'N'); setLed(c._pe, c.pos === 'E', '#ff6d00');
    c._msg.textContent = c.f.inhibit ? 'TRANSFER INHIBITED' : c.cmd === 'E' && c.pos !== 'E' ? 'TRANSFER FAILED' : c.start ? (c.eOK ? (c.cmd === 'E' ? 'on generator' : `TDNE ${Math.max(0, this.tdne(c) - c.tE).toFixed(0)} s`) : 'ENGINE START sent') : '';
    c._tt.textContent = c.test ? 'END TEST' : 'TEST';
  },
  inspect: (c, s) => {
    const n = TYPES.ats.ll(c, s, 'N').map(v => Math.round(v)), e = TYPES.ats.ll(c, s, 'E').map(v => Math.round(v));
    return `${c.label}: automatic transfer switch. Position: ${c.pos === 'E' ? 'EMERGENCY' : 'NORMAL'}${c.cmd === 'E' && c.pos !== 'E' ? ' — controller is commanding EMERGENCY but the switch hasn\'t moved (the operator motor doesn\'t respond)' : ''}. ` +
      `Normal source: ${c.nOK ? 'acceptable' : 'NOT acceptable'} (sensing ${c.f.sense1 ? 'phase A-B only' : '3-phase'}; controller sees ${c.f.sense2 ? `${n[0] ? 0 : 0}/0/${n[2]}` : n.join('/')} V). Emergency: ${c.eOK ? 'acceptable' : 'not acceptable'} (${e.join('/')} V). ` +
      `Engine start contact S1-S2: ${(c.start || c.f.startWeld) && !c.f.startCt ? 'CLOSED' : 'open'}${c.start ? ' (start commanded)' : ''}. Timers: TDES 1 s, TDNE ${TYPES.ats.tdne(c)} s, TDEN ${TYPES.ats.tden(c)} s, TDEC 5 s.` +
      (c.f.sense2 ? ' A sensing fuse on the normal side (phase B) looks blown.' : '') + (c.f.inhibit ? ' The TRANSFER INHIBIT switch is ON.' : '') + (c.test ? ' TEST mode is active (simulating utility failure).' : '');
  },
  menu: (c, app) => [
    { label: c.test ? 'END TEST (restore normal sensing)' : 'TEST — simulate a utility failure', run: () => app.atsTest(c) },
    { label: 'Set TDNE to 3 s', repair: true, run: () => { c.f.tdne = false; } },
    { label: 'Set TDEN to 5 s', repair: true, run: () => { c.f.tden = false; } },
    { label: 'Set normal-source sensing to 3-phase', repair: true, run: () => { c.f.sense1 = false; } },
    { label: 'Replace the phase-B sensing fuse', repair: true, run: () => { c.f.sense2 = false; } },
    { label: 'Turn TRANSFER INHIBIT off', run: () => { if (c.f.inhibit) { c.f.inhibit = false; app.stats.lastRepair = app.sim.t; app.stats.verified = false; app.stats.repairs++; } app.addLog('ATS transfer inhibit OFF'); } }],
  part: 'ATS controller & operator', cost: 2400,
};

const STANDBY_APP = {
  genMode(c, m) { c.mode = m; if (c.f.selOff && m === 'AUTO') { c.f.selOff = false; this.stats.lastRepair = this.sim.t; this.stats.verified = false; this.stats.repairs++; } this.addLog(`Generator control switch → ${m}`); },
  atsTest(c) { c.test = !c.test; this.addLog(c.test ? 'ATS TEST started (simulated utility failure)' : 'ATS TEST ended'); },
};
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('DOMContentLoaded', () => Object.assign(App, STANDBY_APP));
