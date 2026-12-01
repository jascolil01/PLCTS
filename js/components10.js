'use strict';
/* Thermal probes: oven process, 3-phase heater bank, SSR, PID temperature controller, FM high-limit,
   type K thermocouple, airflow switch, PTC thermistor relay, 3-wire RTD and chart recorder */
const KMV = 0.041, JMV = 0.0517;

/* ---------------- Oven (process model) ---------------- */
TYPES.oven = {
  size: () => ({ w: 300, h: 170 }), terms: () => [],
  init(c) { c.T = c.T0 !== undefined ? c.T0 : 30; c.flow = 0; },
  elements() { }, ohms() { },
  update(c, s, dt) {
    const m = s.c[c.fan];
    c.flow += ((m && m.state === 'run' && !c.f.belt ? 1 : 0) - c.flow) * Math.min(1, dt * 1.5);
    c.loadFactor = c.f.belt ? 0.4 : 1;
    const h = s.c[c.heater];
    const P = h ? (h.I || [0, 0, 0]).reduce((a, i) => a + i * i * 115, 0) : 0;
    c.P = P;
    c.T += dt * (P / 6000 * 14 - (c.T - 25) * 0.04);
  },
  productT: (c) => c.T - 4,
  temp: (c) => c.T,
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 300, height: 170, rx: 8, fill: '#9e9e9e', stroke: '#424242', 'stroke-width': 3 }, g);
    c._in = el('rect', { x: 14, y: 14, width: 200, height: 142, rx: 4, fill: '#3e2723' }, g);
    for (let i = 0; i < 3; i++) c['_rack' + i] = el('rect', { x: 30, y: 44 + i * 40, width: 168, height: 8, fill: '#8d6e63' }, g);
    el('rect', { x: 226, y: 14, width: 60, height: 142, rx: 4, fill: '#616161' }, g);
    c._fan = el('g', { transform: 'translate(256,60)' }, g);
    for (let a = 0; a < 360; a += 90) el('path', { d: 'M0 0 L20 -5 Q23 0 20 5 Z', fill: '#cfd8dc', transform: `rotate(${a})` }, c._fan);
    c._t = txt(g, 114, 100, '', 'oven-t');
    txt(g, 256, 120, 'FAN', 'clbl tiny');
    txt(g, 150, 186, c.label, 'plbl');
    c._a = 0;
  },
  refresh(c) {
    c._a = (c._a + c.flow * 30) % 360; c._fan.setAttribute('transform', `translate(256,60) rotate(${c._a})`);
    const k = Math.max(0, Math.min(1, (c.T - 30) / 250));
    c._in.setAttribute('fill', `rgb(${Math.round(62 + k * 160)},${Math.round(39 + k * 50)},${Math.round(35)})`);
    c._t.textContent = '';
  },
  inspect: (c) => `${c.label}: batch oven, recipe 200 °C. A dial thermometer on the door reads about ${Math.round(c.T / 5) * 5} °C. Circulation airflow ${Math.round(c.flow * 100)} %.` + (c.f.belt ? ' The fan belt is lying in the bottom of the fan housing.' : ''),
  menu: (c, app) => [
    { label: 'Replace the circulation fan belt', repair: true, run: () => { c.f.belt = false; } },
    { label: 'Clear the blocked fan-motor inlet / cooling cover', repair: true, run: () => { const m = app.sim.c[c.fan]; if (m) { m.f.hot = false; m.temp = Math.min(m.temp, 0.5); } } }],
};

/* ---------------- 3-phase heater bank (delta, 3 × 115 Ω) ---------------- */
TYPES.heater3 = {
  size: () => ({ w: 130, h: 46 }),
  terms: () => [['U', 22, 0, 'up'], ['V', 65, 0, 'up'], ['W', 108, 0, 'up']],
  init(c) { c.I = [0, 0, 0]; },
  pairs: [['U', 'V'], ['V', 'W'], ['W', 'U']],
  elements(c, E) { this.pairs.forEach(([a, b], i) => { if (!c.f['open' + (i + 1)]) E.push({ k: 'R', a: P(c, a), b: P(c, b), r: 115 }); }); if (c.f.gnd) E.push({ k: 'R', a: P(c, 'U'), b: 'GND', r: 1 }); },
  ohms(c, E) { this.pairs.forEach(([a, b], i) => { if (!c.f['open' + (i + 1)]) E.push({ k: 'R', a: P(c, a), b: P(c, b), r: 108 }); }); if (c.f.gnd) E.push({ k: 'R', a: P(c, 'U'), b: 'GND', r: 1 }); },
  settle(c, s) { c.I = this.pairs.map(([a, b], i) => c.f['open' + (i + 1)] ? 0 : s.vac(P(c, a), P(c, b)) / 115); return false; },
  temp(c, s) { const o = s.c[c.oven]; return (o ? o.T : 30) + (Math.max(...c.I) > 1 ? 160 : 0); },
  render(c, g) { box(g, 130, 46, '#6d4c41'); for (let i = 0; i < 3; i++) el('path', { d: `M${10 + i * 40} 30 q5 -10 10 0 t10 0 t10 0`, stroke: '#ffab91', fill: 'none', 'stroke-width': 2 }, g); txt(g, 65, 62, c.label, 'plbl'); },
  inspect: (c) => `${c.label}: 6 kW, 480 V heater bank — three 2 kW elements in delta (U-V, V-W, W-U), about 115 Ω each hot, 108 Ω cold.` + (c.f.gnd ? ' One element sheath near U is cracked and scorched.' : ''),
  part: 'heater element', cost: 240,
};

/* ---------------- Solid-state relay (2-pole, 4-32 VDC input) ---------------- */
TYPES.ssr = {
  size: () => ({ w: 100, h: 150 }),
  terms: () => [['L1', 20, 0, 'up'], ['L2', 60, 0, 'up'], ['+', 82, 0, 'up'], ['T1', 20, 150, 'down'], ['T2', 60, 150, 'down'], ['-', 82, 150, 'down']],
  init(c) { c.on = false; },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 1500 });
    if ((c.on || c.f.shorted) && !c.f.open) { E.push({ k: 'S', a: P(c, 'L1'), b: P(c, 'T1') }, { k: 'S', a: P(c, 'L2'), b: P(c, 'T2') }); }
  },
  ohms(c, E) { if (c.f.shorted) E.push({ k: 'R', a: P(c, 'L1'), b: P(c, 'T1'), r: 0.3 }, { k: 'R', a: P(c, 'L2'), b: P(c, 'T2'), r: 0.3 }); },
  settle(c, s) { const on = s.vdc(P(c, '+'), P(c, '-')) > 3; if (on !== c.on) { c.on = on; return true; } return false; },
  temp: (c) => 30 + (c.on || c.f.shorted ? 25 : 0),
  render(c, g) { box(g, 100, 150, '#263238'); el('rect', { x: 10, y: 30, width: 80, height: 70, rx: 4, fill: '#37474f' }, g); txt(g, 50, 56, c.label, 'clbl'); txt(g, 50, 70, 'SSR 2-pole', 'clbl tiny'); txt(g, 50, 82, 'in 4-32 VDC', 'clbl tiny'); c._led = led(g, 50, 116); txt(g, 50, 132, 'INPUT', 'clbl tiny'); },
  refresh(c) { setLed(c._led, c.on, '#ffd600'); },
  inspect: (c) => `${c.label}: zero-cross solid-state relay switching heater phases L1-T1 and L2-T2. DC control input (+/-) from the temperature controller. Input LED ${c.on ? 'ON' : 'off'}. SSRs usually fail SHORTED (heat stuck on) and can also fail open; the input is polarity-sensitive.${c.f.shorted ? ' The heat sink is extremely hot.' : ''}`,
  menu: (c, app) => [{ label: 'Swap the DC control input wires (+/−)', repair: true, run: () => { app.sim.swapLeads('SSR.+', 'SSR.-'); app.buildScene(); app.say('You swap the two control wires on the SSR input.'); } }],
  part: 'solid-state relay', cost: 145,
};

/* ---------------- Type K thermocouple (controller sensor) ---------------- */
TYPES.tck = {
  size: () => ({ w: 56, h: 32 }),
  terms: () => [['+', 14, 0, 'up'], ['-', 42, 0, 'up']],
  init(c) { c.n = 0; },
  junction(c, s) {
    if (s && s.cal && s.cal.id === c.id) return { Tj: s.cal.val, Tref: 25 };
    const o = s && s.c[c.oven]; const T = o ? o.T : 25;
    let Tj = c.f.probeDepth ? T - 0.3 * (T - 25) : T;
    if (c.f.noisy) Tj += c.n;
    return { Tj, Tref: c.f.copper ? 60 : 25 };
  },
  elements(c, E, s) {
    if (c.f.open && !(s && s.cal && s.cal.id === c.id)) return;
    const { Tj, Tref } = this.junction(c, s);
    const v = KMV * 1e-3 * (Tj - Tref) * (c.f.reversed ? -1 : 1);
    E.push({ k: 'V', a: P(c, '_v'), b: P(c, '-'), dc: v }, { k: 'R', a: P(c, '_v'), b: P(c, '+'), r: 10 });
  },
  ohms(c, E) { if (!c.f.open) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 10 }); },
  update(c, s, dt) { if (c.f.noisy) c.n = (Math.random() - 0.5) * 50; },
  render(c, g) { el('rect', { x: 0, y: 0, width: 56, height: 32, rx: 4, fill: '#fbc02d', stroke: '#6d5d00' }, g); txt(g, 28, 20, 'TC K', 'tiny-dark'); txt(g, 28, 46, c.label, 'plbl'); },
  calUnit: '°C',
  inspect: (c) => `${c.label}: type K thermocouple (yellow + / red −, about 41 µV/°C) in the oven, wired with KX extension cable through the junction box to the controller.` +
    (c.f.reversed ? ' At the controller the red lead is on TC+ and the yellow on TC−.' : '') + (c.f.copper ? ' Between the oven junction box (about 60 °C) and the panel someone used plain copper wire instead of KX extension wire.' : '') +
    (c.f.probeDepth ? ' The probe is only pushed in about an inch — the tip is sitting in the cooler air near the wall.' : '') + (c.f.noisy ? ' It\'s a grounded-junction probe, and its sheath touches the heater bank frame.' : '') + (c.f.open ? ' The tip is burned through.' : ''),
  menu: (c, app) => [
    { label: 'Swap the TC leads at the controller', repair: true, run: () => { c.f.reversed = !c.f.reversed; } },
    { label: 'Replace the copper run with KX extension wire', repair: true, run: () => { c.f.copper = false; } },
    { label: 'Re-insert the probe to full depth', repair: true, run: () => { c.f.probeDepth = false; } }],
  part: 'thermocouple (ungrounded)', cost: 85,
};

/* ---------------- PID temperature controller ---------------- */
TYPES.tctl = {
  size: () => ({ w: 120, h: 170 }),
  terms: () => [['L', 15, 170, 'down'], ['N', 35, 170, 'down'], ['TC+', 57, 170, 'down'], ['TC-', 77, 170, 'down'], ['O+', 97, 170, 'down'], ['O-', 115, 170, 'down']],
  init(c) { c.pw = false; c.pv = 25; c.sv = 200; c.out = 0; c.on = false; c.I = 0; c.t = 0; c.chk = 0; c.open = false; },
  cyc: (c) => c.f.cycle ? 60 : 2,
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 3000 });
    E.push({ k: 'R', a: P(c, 'TC+'), b: P(c, 'TC-'), r: 1e6 });
    if (c.pw && c.on) E.push({ k: 'V', a: P(c, '_o'), b: P(c, 'O-'), dc: 12 }, { k: 'R', a: P(c, '_o'), b: P(c, 'O+'), r: 30 });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 2500 }); },
  settle(c, s) { const pw = s.vac(P(c, 'L'), P(c, 'N')) > 90; if (pw !== c.pw) { c.pw = pw; if (!pw) c.on = false; return true; } return false; },
  update(c, s, dt) {
    if (!c.pw) return;
    c.chk -= dt;
    if (c.chk <= 0) {
      c.chk = 0.25;
      c.open = !isFinite(s.ohms(P(c, 'TC+'), P(c, 'TC-')));
      const mv = s.vdc(P(c, 'TC+'), P(c, 'TC-')) * 1000;
      c.pv = mv / (c.f.inType ? JMV : KMV) + 25 + (c.f.offset ? 30 : 0);
    }
    const e = c.sv - c.pv;
    c.I = Math.max(-0.5, Math.min(0.5, c.I + e * dt * 0.004));
    c.out = c.open ? 0 : Math.max(0, Math.min(1, 0.42 + e / 25 + c.I));
    c.t += dt;
    const on = c.out > 0 && (c.t % this.cyc(c)) < c.out * this.cyc(c);
    if (on !== c.on) { c.on = on; }
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 120, height: 150, rx: 4, fill: '#212121', stroke: '#616161', 'stroke-width': 2 }, g);
    c._pv = txt(g, 60, 40, '', 'ctl-pv'); c._sv = txt(g, 60, 66, '', 'ctl-sv');
    c._o = led(g, 22, 90); txt(g, 22, 104, 'OUT', 'clbl tiny');
    c._p = txt(g, 76, 94, '', 'clbl tiny');
    txt(g, 60, 128, c.label, 'clbl tiny'); txt(g, 60, 140, 'PID · TC K / J', 'clbl tiny');
  },
  refresh(c) {
    c._pv.textContent = !c.pw ? '' : c.open ? 'OPEN' : Math.round(c.pv);
    c._sv.textContent = c.pw ? `SV ${c.sv}` : '';
    setLed(c._o, c.pw && c.on, '#ff6d00');
    c._p.textContent = c.pw ? `${Math.round(c.out * 100)} %` : '';
  },
  inspect: (c) => c.pw ? `${c.label}: PID temperature controller. PV ${c.open ? 'OPEN (sensor break — output forced off)' : Math.round(c.pv) + ' °C'}, SV ${c.sv} °C, output ${Math.round(c.out * 100)} %. Setup: input type ${c.f.inType ? 'J' : 'K'}, PV offset ${c.f.offset ? '+30' : '0'} °C, SSR cycle time ${TYPES.tctl.cyc(c)} s. Output O+/O- is 12 VDC pulses to the SSR.`
    : `${c.label}: display dark — no power.`,
  menu: (c) => [
    { label: 'Setup: input type → K (thermocouple)', repair: true, run: () => { c.f.inType = false; } },
    { label: 'Setup: PV offset → 0 °C', repair: true, run: () => { c.f.offset = false; } },
    { label: 'Setup: SSR cycle time → 2 s', repair: true, run: () => { c.f.cycle = false; } }],
  part: 'temperature controller', cost: 320,
};

/* ---------------- High-limit controller (latching, manual reset) ---------------- */
TYPES.hlim = {
  size: () => ({ w: 120, h: 170 }),
  terms: () => [['L', 12, 170, 'down'], ['N', 30, 170, 'down'], ['TC+', 48, 170, 'down'], ['TC-', 66, 170, 'down'], ['C', 84, 170, 'down'], ['NO', 100, 170, 'down'], ['A', 84, 0, 'up'], ['AL', 108, 0, 'up']],
  init(c) { c.pw = false; c.trip = !!c.startTrip; c.pv = 25; c.chk = 0; c.open = false; },
  sp: (c) => c.f.hlSet ? 150 : 260,
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 4000 }, { k: 'R', a: P(c, 'TC+'), b: P(c, 'TC-'), r: 1e6 });
    if (c.pw && !c.trip && !c.f.relay) E.push({ k: 'S', a: P(c, 'C'), b: P(c, 'NO') });
    if (c.trip) E.push({ k: 'S', a: P(c, 'A'), b: P(c, 'AL') });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 3000 }); if (c.trip) E.push({ k: 'R', a: P(c, 'A'), b: P(c, 'AL'), r: 0.1 }); },
  settle(c, s) {
    const pw = s.vac(P(c, 'L'), P(c, 'N')) > 90;
    let ch = pw !== c.pw; c.pw = pw;
    if (pw && !c.trip && (c.open || c.pv > this.sp(c))) { c.trip = true; ch = true; s.event(`${c.label} TRIPPED — ${c.open ? 'sensor open' : 'over-temperature ' + Math.round(c.pv) + ' °C'} (manual reset)`); }
    return ch;
  },
  update(c, s, dt) {
    if (!c.pw) return;
    c.chk -= dt;
    if (c.chk <= 0) { c.chk = 0.25; c.open = !isFinite(s.ohms(P(c, 'TC+'), P(c, 'TC-'))); c.pv = s.vdc(P(c, 'TC+'), P(c, 'TC-')) * 1000 / JMV + 25; }
  },
  reset(c, s, app) {
    if (!c.trip) { app && app.say(`${c.label}: not tripped.`); return; }
    if (!c.pw) { app && app.say(`${c.label}: no power.`); return; }
    if (c.open || c.pv > this.sp(c) - 10) { app && app.say(`${c.label} won't reset: ${c.open ? 'its thermocouple reads OPEN' : 'still above the limit'}.`); return; }
    c.trip = false; app && app.addLog(`${c.label} reset`);
  },
  render(c, g, app) {
    el('rect', { x: 0, y: 0, width: 120, height: 150, rx: 4, fill: '#b71c1c', stroke: '#4a0000', 'stroke-width': 2 }, g);
    el('rect', { x: 10, y: 14, width: 100, height: 40, rx: 3, fill: '#111' }, g);
    c._pv = txt(g, 60, 42, '', 'ctl-pv');
    c._st = txt(g, 60, 72, '', 'clbl tiny');
    const b = el('g', { class: 'clickable pbtn', transform: 'translate(60,100)' }, g);
    el('rect', { x: -32, y: -12, width: 64, height: 24, rx: 4, fill: '#eceff1' }, b); txt(b, 0, 5, 'RESET', 'tiny-dark');
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); app && TYPES.hlim.reset(c, app.sim, app); });
    txt(g, 60, 134, c.label + ' HIGH LIMIT', 'clbl tiny');
  },
  refresh(c) { c._pv.textContent = !c.pw ? '' : c.open ? 'OPEN' : Math.round(c.pv); c._st.textContent = c.pw ? (c.trip ? '⚠ LIMIT TRIPPED' : `OK · limit ${TYPES.hlim.sp(c)} °C`) : ''; },
  inspect: (c) => c.pw ? `${c.label}: FM-approved high-limit controller with its own type J thermocouple. Reads ${c.open ? 'OPEN' : Math.round(c.pv) + ' °C'}, limit set to ${TYPES.hlim.sp(c)} °C${c.f.hlSet ? ' (the oven spec sheet says 260 °C)' : ''}. ${c.trip ? 'TRIPPED and latched — its C-NO contact (heater contactor circuit) is open. Needs a manual RESET once the cause is fixed.' : 'Not tripped.'}` : `${c.label}: no power.`,
  menu: (c, app) => [{ label: 'Press RESET', run: () => TYPES.hlim.reset(c, app.sim, app) }, { label: 'Set the limit to 260 °C (per the oven spec)', repair: true, run: () => { c.f.hlSet = false; } }],
  part: 'high-limit controller', cost: 410,
};

/* ---------------- Airflow (differential pressure) switch ---------------- */
TYPES.afs = {
  size: () => ({ w: 60, h: 64 }),
  terms: () => [['1', 15, 0, 'up'], ['2', 45, 0, 'up']],
  init(c) { c.closed = false; },
  elements(c, E) { if (c.closed) E.push({ k: 'S', a: P(c, '1'), b: P(c, '2') }); },
  ohms(c, E) { if (c.closed) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 0.1 }); },
  settle(c, s) { const o = s.c[c.oven]; const cl = !!o && o.flow > 0.5 && !c.f.afsTube && !c.f.open; if (cl !== c.closed) { c.closed = cl; return true; } return false; },
  render(c, g) { el('rect', { x: 4, y: 6, width: 52, height: 40, rx: 20, fill: '#eceff1', stroke: '#455a64' }, g); txt(g, 30, 30, 'AFS', 'tiny-dark'); txt(g, 30, 60, c.label, 'plbl'); },
  inspect: (c) => `${c.label}: airflow (differential pressure) switch, NO — closes when the circulation fan is moving air. Heat is only allowed with proven airflow. Contact ${c.closed ? 'closed' : 'open'}.${c.f.afsTube ? ' The pressure tube has popped off its barb.' : ''}`,
  menu: (c) => [{ label: 'Reconnect the pressure tube', repair: true, run: () => { c.f.afsTube = false; } }],
  part: 'airflow switch', cost: 90,
};

/* ---------------- PTC thermistor relay ---------------- */
TYPES.ptcr = {
  size: () => ({ w: 80, h: 150 }),
  terms: () => [['A1', 14, 0, 'up'], ['T1', 40, 0, 'up'], ['T2', 66, 0, 'up'], ['A2', 14, 150, 'down'], ['11', 40, 150, 'down'], ['14', 66, 150, 'down']],
  init(c) { c.pw = false; c.ok = true; c.R = 150; c.chk = 0; },
  elements(c, E) { E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: 4000 }); if (c.pw && c.ok) E.push({ k: 'S', a: P(c, '11'), b: P(c, '14') }); },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: 3000 }); },
  settle(c, s) {
    const pw = s.vac(P(c, 'A1'), P(c, 'A2')) > 90;
    const ok = pw && c.R < 2700;
    const ch = pw !== c.pw || ok !== c.ok;
    if (c.ok && !ok && pw) s.event(`${c.label} tripped — motor thermistor ${isFinite(c.R) ? Math.round(c.R) + ' Ω (hot)' : 'circuit OPEN'}`);
    c.pw = pw; c.ok = ok;
    return ch;
  },
  update(c, s, dt) { c.chk -= dt; if (c.chk <= 0) { c.chk = 0.4; c.R = s.ohms(P(c, 'T1'), P(c, 'T2')); } },
  render(c, g) { box(g, 80, 150, '#eceff1', '#607d8b'); txt(g, 40, 24, c.label, 'tiny-dark'); txt(g, 40, 36, 'PTC RELAY', 'tiny-dark'); c._l1 = led(g, 24, 70); c._l2 = led(g, 56, 70); txt(g, 24, 84, 'PWR', 'tiny-dark'); txt(g, 56, 84, 'TRIP', 'tiny-dark'); txt(g, 40, 120, '11-14 = OK', 'tiny-dark'); },
  refresh(c) { setLed(c._l1, c.pw); setLed(c._l2, c.pw && !c.ok, '#ff1744'); },
  inspect: (c) => `${c.label}: PTC thermistor relay for the fan motor. Trips (opens 11-14) above ~2.7 kΩ — a hot motor or an OPEN thermistor circuit. Auto-resets when the motor cools. ${c.pw ? (c.ok ? 'OK.' : 'TRIPPED.') : 'No power.'}`,
  part: 'thermistor relay', cost: 130,
};

/* ---------------- 3-wire RTD (Pt100) ---------------- */
TYPES.rtd3 = {
  size: () => ({ w: 60, h: 32 }),
  terms: () => [['A', 10, 0, 'up'], ['B', 30, 0, 'up'], ['b', 50, 0, 'up']],
  init() { },
  R(c, s) { if (s && s.cal && s.cal.id === c.id) return 100 * (1 + 0.00385 * s.cal.val); if (c.f.short) return 2; const o = s && s.c[c.oven]; return 100 * (1 + 0.00385 * (o ? TYPES.oven.productT(o) : 25)); },
  els(c, E, s) {
    E.push({ k: 'R', a: P(c, 'A'), b: P(c, '_a'), r: 0.4 }, { k: 'R', a: P(c, '_b'), b: P(c, 'B'), r: 0.4 }, { k: 'R', a: P(c, '_b'), b: P(c, 'b'), r: 0.4 });
    if (!c.f.open || (s && s.cal && s.cal.id === c.id)) E.push({ k: 'R', a: P(c, '_a'), b: P(c, '_b'), r: this.R(c, s) });
  },
  elements(c, E, s) { this.els(c, E, s); },
  ohms(c, E, s) { this.els(c, E, s); },
  render(c, g) { el('rect', { x: 0, y: 0, width: 60, height: 32, rx: 4, fill: '#eceff1', stroke: '#455a64' }, g); txt(g, 30, 20, 'Pt100', 'tiny-dark'); txt(g, 30, 46, c.label, 'plbl'); },
  calUnit: '°C',
  inspect: (c) => `${c.label}: 3-wire Pt100 RTD in the product zone. Red lead = A (one end of the element), the two white leads = B and b (both at the other end). The third wire lets the instrument cancel lead resistance.${c.f.short ? ' Water has wicked into the cable at a cracked sheath.' : ''}`,
  part: 'RTD', cost: 120,
};

/* ---------------- Chart recorder / indicator with 3-wire RTD input ---------------- */
TYPES.rec = {
  size: () => ({ w: 120, h: 150 }),
  terms: () => [['A', 20, 150, 'down'], ['B', 44, 150, 'down'], ['b', 68, 150, 'down'], ['L', 92, 150, 'down'], ['N', 112, 150, 'down']],
  init(c) { c.pw = false; c.val = null; c.err = ''; c.chk = 0; },
  elements(c, E) { E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 5000 }); },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 4000 }); },
  settle(c, s) { const pw = s.vac(P(c, 'L'), P(c, 'N')) > 90; if (pw !== c.pw) { c.pw = pw; return true; } return false; },
  update(c, s, dt) {
    if (!c.pw) return;
    c.chk -= dt; if (c.chk > 0) return; c.chk = 0.4;
    const Rab = s.ohms(P(c, 'A'), P(c, 'B')), Rbb = s.ohms(P(c, 'B'), P(c, 'b'));
    if (!isFinite(Rab)) { c.err = 'OPEN'; c.val = null; return; }
    if (!isFinite(Rbb)) { c.err = 'LEAD'; c.val = null; return; }
    const R = Rab - Rbb, r0 = c.f.rtdType ? 1000 : 100;
    c.err = ''; c.val = (R / r0 - 1) / 0.00385; c.R = R;
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 120, height: 150, rx: 4, fill: '#37474f', stroke: '#90a4ae' }, g);
    el('rect', { x: 10, y: 12, width: 100, height: 70, fill: '#f5f5f5' }, g);
    c._tr = el('polyline', { points: '', fill: 'none', stroke: '#c62828', 'stroke-width': 2 }, g);
    c._v = txt(g, 60, 104, '', 'ctl-sv');
    txt(g, 60, 126, c.label, 'clbl tiny'); txt(g, 60, 138, 'PRODUCT TEMP · RTD', 'clbl tiny');
    c._hist = [];
  },
  refresh(c) {
    c._v.textContent = !c.pw ? '' : c.err ? c.err : `${Math.round(c.val)} °C`;
    if (c.pw && !c.err) { c._hist.push(c.val); if (c._hist.length > 50) c._hist.shift(); }
    c._tr.setAttribute('points', c._hist.map((v, i) => `${10 + i * 2},${80 - Math.max(0, Math.min(66, v / 300 * 66))}`).join(' '));
  },
  inspect: (c) => c.pw ? `${c.label}: product-temperature recorder, 3-wire Pt100 input (A, B, b). It measures A-B, subtracts B-b to cancel lead resistance, and converts ohms to °C. Reading: ${c.err ? c.err + (c.err === 'LEAD' ? ' (compensation lead broken)' : ' (sensor open)') : Math.round(c.val) + ' °C'}. Input configured for ${c.f.rtdType ? 'Pt1000' : 'Pt100'}.` : `${c.label}: no power.`,
  menu: (c) => [{ label: 'Setup: input → Pt100', repair: true, run: () => { c.f.rtdType = false; } }],
  part: 'chart recorder', cost: 690,
};
