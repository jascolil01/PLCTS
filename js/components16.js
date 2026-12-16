'use strict';
/* Food packaging parts:
   - checkweigher: pkline in 'cw' mode (packs have a weight), lcell load cell, wind weight indicator/controller
   - case sealer: csline cases + flaps + glue, hmu hot-melt unit (480 V tank, hose, READY contact, 4-20 mA temp out),
     hgun 24 VDC glue gun */

/* ---- pkline 'cw' mode: underweight packs instead of metal packs ---- */
(function () {
  const L = TYPES.pkline, bUpdate = L.update, bInspect = L.inspect, bMenu = L.menu, bRefresh = L.refresh, bRender = L.render;
  L.update = function (c, s, dt) {
    if (c.mode !== 'cw') return bUpdate.call(this, c, s, dt);
    const ev = s.event; const n0 = c.metalShipped;
    s.event = (m) => ev.call(s, /metal/.test(m) ? '⚠ An UNDERWEIGHT pack went out to the case packer! That\'s a short-weight / legal-for-trade failure.' : m);
    bUpdate.call(this, c, s, dt);
    s.event = ev;
    for (const p of c.packs) if (p.w === undefined) p.w = p.metal ? 470 : 500 + ((p.id * 7) % 9) - 4;
    return n0;
  };
  L.render = function (c, g, app) { bRender.call(this, c, g, app); if (c.mode === 'cw') { const w = c.w || 470; el('rect', { x: w * 0.33, y: 92, width: w * 0.07 + 24, height: 8, fill: '#90a4ae', stroke: '#37474f' }, g); txt(g, w * 0.365 + 12, 112, 'weigh table', 'tiny-dark'); c._db = el('rect', { x: w * 0.34, y: 86, width: 30, height: 6, fill: '#a1887f', opacity: 0 }, g); } };
  L.refresh = function (c) { bRefresh.call(this, c); if (c.mode === 'cw') { c._pk.forEach(([r, d]) => d.setAttribute('fill', '#ef6c00')); c._db.setAttribute('opacity', c.f.debris ? 1 : 0); c._msg.textContent = c.metalShipped ? `⚠ ${c.metalShipped} underweight pack(s) shipped` : ''; } };
  L.inspect = function (c, s) {
    if (c.mode !== 'cw') return bInspect.call(this, c, s);
    return `${c.label}: sealed 500 g packs cross the weigh table (load cell underneath); the checkweigher controller flags any pack under the limit and the air blast knocks it off into a locked reject bin. QA runs a 470 g test pack (orange dot = underweight) regularly. ` +
      `Packs shipped: ${c.shipped} · rejected: ${c.rejected}${c.goodRejected ? ` (${c.goodRejected} were good weight)` : ''} · underweight packs shipped: ${c.metalShipped}. ` +
      (c.f.binOut ? 'The reject bin isn\'t latched. ' : '') +
      (c.f.debris ? 'The weigh table is caked with dried product and film scraps from the last sanitation — there\'s an extra few tens of grams sitting on it all the time. ' : '') +
      (c.f.touch ? 'The side guard was re-fitted after sanitation and its bottom edge is resting on the weigh table — the weigh section is no longer free-floating. ' : '');
  };
  L.menu = function (c, app) {
    const m = bMenu.call(this, c, app);
    if (c.mode !== 'cw') return m;
    m[0] = { label: 'Send a QA underweight test pack (470 g) down the line', run: () => { c.testNext = true; app.addLog('QA underweight test pack loaded'); app.say('A 470 g QA test pack goes onto the belt in the next few packs. It must be rejected.'); } };
    m.push({ label: 'Clean the product build-up off the weigh table', repair: true, run: () => { const w = c.f.debris; c.f.debris = false; app.say(w ? 'You scrape and wipe the dried product off the weigh table.' : 'It was already clean.'); } });
    m.push({ label: 'Re-fit the side guard clear of the weigh table', repair: true, run: () => { const w = c.f.touch; c.f.touch = false; app.say(w ? 'You loosen the guard and re-fit it with a 3 mm gap above the weigh table.' : 'The guard was already clear.'); } });
    return m;
  };
})();

/* ---------------- load cell (strain-gauge bridge, 2 mV/V, 1 kg capacity) ---------------- */
TYPES.lcell = {
  size: () => ({ w: 110, h: 60 }),
  terms: () => [['EX+', 14, 0, 'up'], ['EX-', 40, 0, 'up'], ['S+', 66, 0, 'up'], ['S-', 92, 0, 'up']],
  tlabel: (c, n) => ({ 'EX+': 'EX+ red', 'EX-': 'EX− blk', 'S+': 'SIG+ grn', 'S-': 'SIG− wht' })[n] || n,
  init(c) { c.exc = 0; c.mV = 0; c.load = 0; },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'EX+'), b: P(c, 'EX-'), r: 350 });
    const v = (c.f.reversed ? -1 : 1) * c.mV / 1000;
    E.push({ k: 'V', a: P(c, '_s'), b: P(c, 'S-'), dc: v }, { k: 'R', a: P(c, '_s'), b: P(c, 'S+'), r: 350 });
    E.push({ k: 'R', a: P(c, 'S-'), b: P(c, 'EX-'), r: 1e5 });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'EX+'), b: P(c, 'EX-'), r: 350 }, { k: 'R', a: P(c, 'S+'), b: P(c, 'S-'), r: 350 }); },
  settle(c, s) {
    const L = s.c[c.line];
    const exc = s.vdc(P(c, 'EX+'), P(c, 'EX-'));
    let g = 0;
    if (L) { const p = L.packs.find(p => p.x >= MD_AP[0] && p.x <= MD_AP[1]); g = p ? (p.w || 500) : 0; if (L.f.debris) g += 28; if (L.f.touch) g = g * 0.93 - 5; }
    if (c.f.damaged) g -= 60;
    c.load = g;
    const mV = Math.max(0, exc) * 2 * (g / 1000);
    if (Math.abs(mV - c.mV) > 0.002) { c.mV = mV; c.exc = exc; return true; }
    c.exc = exc; return false;
  },
  render(c, g) {
    el('rect', { x: 0, y: 14, width: 110, height: 30, rx: 3, fill: '#b0bec5', stroke: '#455a64' }, g);
    el('circle', { cx: 40, cy: 29, r: 8, fill: '#78909c' }, g); el('circle', { cx: 70, cy: 29, r: 8, fill: '#78909c' }, g);
    txt(g, 55, 58, c.label, 'tiny-dark');
  },
  inspect: (c) => `${c.label}: stainless shear-beam load cell under the weigh table, 1 kg capacity, 2 mV/V output, 350 Ω bridge. Cable: red EX+, black EX−, green SIG+, white SIG−. ` +
    (c.f.damaged ? 'The beam has a visible kink at the gauge area and the overload stop has been mashed — someone has stood or leaned on the weigh table. It no longer returns to zero. ' : '') +
    (c.f.reversed ? 'At the controller, the green and white signal wires are landed the other way round from the colour code on the print (this cell was replaced last week). ' : '') +
    `Signal now: ${((c.f.reversed ? -1 : 1) * c.mV).toFixed(2)} mV.`,
  menu: (c) => c.f.reversed ? [{ label: 'Swap SIG+ / SIG− at the controller to match the colour code', repair: true, run: () => { c.f.reversed = false; } }] : [],
  part: 'load cell', cost: 640,
};

/* ---------------- checkweigher weight controller ---------------- */
TYPES.wind = {
  size: () => ({ w: 230, h: 120 }),
  terms: () => [['+', 14, 0, 'up'], ['-', 36, 0, 'up'], ['R1', 62, 0, 'up'], ['R2', 84, 0, 'up'], ['H1', 110, 0, 'up'], ['H2', 132, 0, 'up'], ['AO+', 160, 0, 'up'], ['AO-', 184, 0, 'up'],
    ['EX+', 30, 120, 'down'], ['EX-', 70, 120, 'down'], ['S+', 110, 120, 'down'], ['S-', 150, 120, 'down']],
  tlabel: (c, n) => ({ 'EX+': 'EX+', 'EX-': 'EX−', 'S+': 'SIG+', 'S-': 'SIG−', '-': '0V', '+': '+24V' })[n] || n,
  init(c) { c.pw = false; c.ok = false; c.rej = false; c.rejT = 0; c.g = 0; c.err = null; c.last = null; c.n = 0; c.R = 1e4; },
  elements(c, E) {
    if (!c.f.dead) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 400 });
    if (c.pw) E.push({ k: 'V', a: P(c, 'EX+'), b: P(c, 'EX-'), dc: 10 }, { k: 'R', a: P(c, 'EX-'), b: P(c, '-'), r: 1 });
    E.push({ k: 'R', a: P(c, 'S+'), b: P(c, 'S-'), r: 1e9 });
    if (c.pw) E.push({ k: 'R', a: P(c, 'S+'), b: P(c, 'EX+'), r: 2e8 }, { k: 'R', a: P(c, 'S-'), b: P(c, 'EX-'), r: 2e8 });
    if (c.rej && !c.f.rejOpen) E.push({ k: 'S', a: P(c, 'R1'), b: P(c, 'R2') });
    if (c.ok) E.push({ k: 'S', a: P(c, 'H1'), b: P(c, 'H2') });
    E.push({ k: 'R', a: P(c, 'AO+'), b: P(c, 'AO-'), r: c.R });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 8200 }); },
  limit: (c) => c.f.limit ? 450 : 490,
  settle(c, s) {
    const pw = !c.f.dead && s.vdc(P(c, '+'), P(c, '-')) > 18;
    const mV = s.vdc(P(c, 'S+'), P(c, 'S-')) * 1000;
    let g = mV / 20 * 1000 * (c.f.span ? 0.94 : 1) + (c.f.zero ? -35 : 0);
    let err = null;
    if (pw) { if (mV > 30) err = 'Err oL (over range)'; else if (mV < -1.5) err = 'Err uL (under range)'; }
    c.g = g; c.err = err;
    const ok = pw && !err;
    const rej = ok && c.rejT > 0;
    const frac = ok ? Math.max(0, Math.min(1, g / 1000)) : 0;
    const R = pw ? (ok ? Math.max(10, 24 / ((4 + 16 * frac) / 1000) - 250) : 24 / 0.0036 - 250) : 1e7;
    const ch = pw !== c.pw || ok !== c.ok || rej !== c.rej || Math.abs(R - c.R) > 2;
    c.pw = pw; c.ok = ok; c.rej = rej; c.R = R;
    return ch;
  },
  update(c, s, dt) {
    if (c.rejT > 0) c.rejT -= dt;
    if (!c.ok) return;
    const L = s.c[c.line]; if (!L) return;
    for (const p of L.packs) if (!p.wd && p.x >= 0.375) { p.wd = true; if (p.x > MD_AP[1] + 0.02) continue; c.last = c.g; c.n++; if (c.g < this.limit(c)) c.rejT = 0.3; }
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 230, height: 120, rx: 6, fill: '#eceff1', stroke: '#546e7a', 'stroke-width': 2 }, g);
    el('rect', { x: 16, y: 20, width: 130, height: 36, rx: 3, fill: '#102027' }, g);
    c._d = txt(g, 81, 44, '', 'ctl-sv');
    c._st = txt(g, 81, 72, '', 'tiny-dark');
    txt(g, 190, 40, 'CHECK', 'tiny-dark'); txt(g, 190, 52, 'WEIGHER', 'tiny-dark');
    c._led = led(g, 190, 70);
    txt(g, 115, 100, c.label, 'plbl');
  },
  refresh(c) {
    c._d.textContent = !c.pw ? '' : c.err ? c.err.split(' (')[0] : `${Math.round(c.g)} g`;
    c._st.textContent = !c.pw ? '' : c.rej ? '▼ UNDER — REJECT' : c.last !== null ? `last ${Math.round(c.last)} g · lim ${this.limit(c)} g` : `limit ${this.limit(c)} g`;
    setLed(c._led, c.pw, c.ok ? '#00e676' : '#ff1744');
  },
  inspect(c) {
    if (!c.pw) return `${c.label}: checkweigher controller — display dark (no 24 V on + / 0V).`;
    return `${c.label}: checkweigher controller. Display ${c.err ? '"' + c.err + '"' : Math.round(c.g) + ' g (live weigh-table reading)'}. Underweight limit: ${this.limit(c)} g ${c.f.limit ? '— the QA spec on the door says <b>490 g</b>. Someone lowered it (probably to stop "too many rejects").' : '(matches the QA spec, 490 g).'} ` +
      `Last pack: ${c.last === null ? '—' : Math.round(c.last) + ' g'}. Packs weighed: ${c.n}. ` +
      `Calibration record: ${c.f.span ? 'span calibrated yesterday by night shift — the log says they used "the 1 kg weight from the QC lab". Readings with the certified 500 g test weight: 470 g.' : 'span checked last week with the certified 500 g weight, OK.'} ` +
      `${c.f.zero ? 'With the weigh table empty it reads −35 g — it hasn\'t been zeroed since the load cell work.' : ''}` +
      ` Relays: R1-R2 closes 0.3 s for an underweight pack; H1-H2 held closed while healthy. Analog out AO+/AO−: 4-20 mA = 0-1000 g (loop-powered).` +
      (c.f.rejOpen ? ' The REJECT indicator on the display flashes for underweight packs, but you can\'t hear the R1-R2 relay click.' : '');
  },
  menu(c) {
    return [
      { label: 'Zero the scale (weigh table empty and clean)', cfg: true, run: () => { c.f.zero = false; } },
      { label: 'Calibrate span with the certified 500 g test weight', cfg: true, run: () => { c.f.span = false; } },
      { label: 'Set the underweight limit to 490 g (QA spec)', cfg: true, run: () => { c.f.limit = false; } },
    ];
  },
  part: 'checkweigher controller', cost: 2400,
};

/* ---------------- hot-melt glue unit ---------------- */
TYPES.hmu = {
  size: () => ({ w: 210, h: 150 }),
  terms: () => [['L1', 20, 0, 'up'], ['L2', 50, 0, 'up'], ['R1', 90, 0, 'up'], ['R2', 116, 0, 'up'], ['AO+', 150, 0, 'up'], ['AO-', 176, 0, 'up']],
  tlabel: (c, n) => ({ R1: 'RDY 1', R2: 'RDY 2', 'AO+': 'mA+', 'AO-': 'mA−' })[n] || n,
  init(c) { c.T = c.T0 !== undefined ? c.T0 : 175; c.pw = false; c.heat = false; c.ready = false; c.R = 1e4; c.level = c.f.lowGlue ? 5 : 70; },
  sp: (c) => c.f.setpoint ? 155 : 175,
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'L1'), b: P(c, 'L2'), r: 9000 });
    if (c.heat && !c.f.htrOpen) E.push({ k: 'R', a: P(c, 'L1'), b: P(c, 'L2'), r: 77 });
    if (c.f.htrGnd) E.push({ k: 'R', a: P(c, 'L1'), b: 'GND', r: 0.4 });
    if (c.ready) E.push({ k: 'S', a: P(c, 'R1'), b: P(c, 'R2') });
    E.push({ k: 'R', a: P(c, 'AO+'), b: P(c, 'AO-'), r: c.R });
  },
  ohms(c, E) { if (!c.f.htrOpen) E.push({ k: 'R', a: P(c, 'L1'), b: P(c, 'L2'), r: 77 }); else E.push({ k: 'R', a: P(c, 'L1'), b: P(c, 'L2'), r: 9000 }); if (c.f.htrGnd) E.push({ k: 'R', a: P(c, 'L1'), b: 'GND', r: 0.4 }); },
  glueOK: (c) => c.pw && c.T >= 150 && !c.f.lowGlue && !c.f.hoseOpen,
  settle(c, s) {
    const pw = s.vac(P(c, 'L1'), P(c, 'L2')) > 400;
    const rtdErr = !!c.f.rtd;
    const heat = pw && !rtdErr && c.T < this.sp(c);
    const ready = pw && !rtdErr && c.T >= this.sp(c) - 10 && !c.f.lowGlue && !c.f.hoseOpen;
    const I = !pw ? 0 : rtdErr ? 3.6 : 4 + 16 * Math.max(0, Math.min(1, c.T / 250));
    const R = I ? Math.max(10, 24 / (I / 1000) - 250) : 1e7;
    const ch = pw !== c.pw || heat !== c.heat || ready !== c.ready || Math.abs(R - c.R) > 2;
    c.pw = pw; c.heat = heat; c.ready = ready; c.R = R;
    return ch;
  },
  update(c, s, dt) { c.T = Math.max(25, c.T + dt * (c.heat && !c.f.htrOpen ? 6 : -0.6)); },
  status(c) { return !c.pw ? '' : c.f.rtd ? 'TANK SENSOR ERR' : c.f.lowGlue ? 'LOW LEVEL' : c.f.hoseOpen ? 'HOSE 1 LOW TEMP' : c.ready ? 'READY' : 'HEATING'; },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 210, height: 150, rx: 6, fill: '#455a64', stroke: '#263238' }, g);
    el('rect', { x: 14, y: 18, width: 120, height: 46, rx: 3, fill: '#1b2a1f' }, g);
    c._d = txt(g, 74, 38, '', 'ctl-sv'); c._s = txt(g, 74, 56, '', 'clbl tiny');
    el('rect', { x: 146, y: 18, width: 50, height: 80, rx: 4, fill: '#ffcc80', stroke: '#e65100' }, g); txt(g, 171, 112, 'tank', 'clbl tiny');
    c._lv = el('rect', { x: 150, y: 22, width: 42, height: 72, fill: '#ffb74d' }, g);
    el('path', { d: 'M196 70 C 240 70, 240 150, 260 150', stroke: '#8d6e63', 'stroke-width': 6, fill: 'none' }, g);
    txt(g, 70, 86, c.label, 'clbl'); txt(g, 70, 100, 'hot-melt unit · 480 V', 'clbl tiny');
    c._rl = led(g, 30, 124); txt(g, 56, 128, 'READY', 'clbl tiny');
  },
  refresh(c) {
    c._d.textContent = c.pw ? (c.f.rtd ? '---' : `${Math.round(c.T)} °C`) : '';
    c._s.textContent = c.pw ? `SP ${this.sp(c)} · ${this.status(c)}` : '';
    const lv = c.f.lowGlue ? 0.08 : 0.7; c._lv.setAttribute('y', 22 + 72 * (1 - lv)); c._lv.setAttribute('height', 72 * lv);
    setLed(c._rl, c.ready);
  },
  inspect(c) {
    if (!c.pw) return `${c.label}: hot-melt unit — display dark (no 480 V on L1/L2).`;
    return `${c.label}: hot-melt glue unit. Tank ${c.f.rtd ? 'sensor ERROR — the display shows "---" and heating is locked out' : Math.round(c.T) + ' °C'}, setpoint ${this.sp(c)} °C${c.f.setpoint ? ' — the glue data sheet on the unit says application temperature 170-180 °C. Someone turned it down (less char, less smoke...)' : ' (glue spec 170-180 °C)'}. Status: ${this.status(c)}. ` +
      `Heater ${c.heat ? 'ON' : 'off'}. Glue level ${c.f.lowGlue ? 'almost EMPTY — the pellets are below the low-level probe' : 'OK'}. ` +
      (c.f.hoseOpen ? 'Hose 1 zone reads 24 °C and its heater shows no current — the heated hose is cold. ' : 'Hose and gun zones at temperature. ') +
      'READY contact (RDY 1-2) closes when the tank, hose and gun are all at temperature and the level is OK. 4-20 mA out = 0-250 °C tank temperature (loop-powered).' +
      (c.f.htrGnd ? ' The tank heater lead where it enters the element is charred, and the insulation is cracked — it has arced to the tank.' : '') +
      (c.f.htrOpen ? ' The tank is cold and the heater draws no current even though it is called for.' : '');
  },
  menu(c) {
    return [
      { label: 'Set the tank setpoint to 175 °C (glue spec)', cfg: true, run: () => { c.f.setpoint = false; } },
      { label: 'Fill the tank with glue pellets', cfg: true, run: () => { c.f.lowGlue = false; } },
      { label: 'Replace the heated hose (hose 1)', repair: true, run: () => { c.f.hoseOpen = false; } },
      { label: 'Replace the tank heater element', repair: true, run: () => { c.f.htrOpen = false; c.f.htrGnd = false; } },
      { label: 'Replace the tank RTD sensor', repair: true, run: () => { c.f.rtd = false; } },
    ];
  },
  part: 'hot-melt unit', cost: 8500,
};

/* ---------------- 24 VDC hot-melt gun ---------------- */
TYPES.hgun = {
  size: () => ({ w: 70, h: 60 }),
  terms: () => [['1', 18, 0, 'up'], ['2', 52, 0, 'up']],
  init(c) { c.on = false; },
  elements(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 48 }); },
  ohms(c, E) { if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 48 }); },
  settle(c, s) { const on = !c.f.coilOpen && s.vdc(P(c, '1'), P(c, '2')) > 18; if (on !== c.on) { c.on = on; return true; } return false; },
  shifted: (c) => c.on,
  render(c, g) {
    el('rect', { x: 8, y: 8, width: 54, height: 30, rx: 4, fill: '#b0bec5', stroke: '#37474f' }, g);
    el('path', { d: 'M30 38 L35 52 L40 38 Z', fill: '#546e7a' }, g);
    c._sp = el('circle', { cx: 35, cy: 56, r: 4, fill: '#ffb74d', opacity: 0 }, g);
    txt(g, 35, 28, c.label, 'tiny-dark');
  },
  refresh(c) { c._sp.setAttribute('opacity', c.on && !c.f.clog ? 1 : 0); },
  inspect: (c) => `${c.label}: hot-melt gun module with a 24 VDC solenoid (48 Ω), fired by the PLC while a case is under the gun. ${c.on ? 'It is energized' + (c.f.clog ? ' — you can hear it click, but no glue comes out of the nozzle' : ' and laying a bead') : 'Not firing'}. ` +
    (c.f.clog ? 'The nozzle tip is blocked with black char.' : ''),
  menu: (c) => [{ label: 'Clean the nozzle and replace the gun filter', repair: true, run: () => { c.f.clog = false; } }],
  part: 'glue gun module', cost: 380,
};

/* ---------------- case sealer: cases, flap folding, glue zone, compression ---------------- */
const CS_GLUE = [0.40, 0.50];
TYPES.csline = {
  size: (c) => ({ w: c.w || 520, h: 140 }),
  terms: () => [],
  init(c) { c.cases = []; c.gap = 0.3; c.n = 0; c.sealed = 0; c.popped = 0; c.off = 0; },
  elements() { }, ohms() { },
  update(c, s, dt) {
    const m = s.c[c.motor];
    const v = m && m.state === 'run' ? 0.1 : 0;
    c.v = v; c.off = (c.off + dt * 240 * v) % 40;
    if (v > 0) { c.gap += v * dt; if (c.gap >= 0.3) { c.gap = 0; c.cases.push({ x: 0, g: 0, cold: false, id: c.n++ }); } }
    const gun = s.c[c.gun], hmu = s.c[c.hmu];
    const flowing = gun && TYPES.hgun.shifted(gun) && !gun.f.clog && hmu && TYPES.hmu.glueOK(hmu);
    for (const k of c.cases) {
      k.x += v * dt;
      if (flowing && k.x >= CS_GLUE[0] && k.x <= CS_GLUE[1]) { k.g += dt; if (hmu.T < 165) k.cold = true; }
      if (k.x > 1 && !k.done) {
        k.done = true;
        if (k.g > 0.2 && !k.cold) c.sealed++;
        else { c.popped++; s.event(k.g > 0.2 ? '⚠ A case popped open after the compression section — the glue didn\'t bond (glue too cold).' : '⚠ A case came out with its top flaps unglued — no glue was applied.'); }
      }
    }
    c.cases = c.cases.filter(k => !k.done);
  },
  sense(c, at) {
    if (at === 'case') return c.cases.some(k => k.x >= CS_GLUE[0] && k.x <= CS_GLUE[1]);
    if (at === 'flap') return !!c.f.plow && c.cases.some(k => k.x >= 0.2 && k.x <= 0.36);
    return false;
  },
  render(c, g) {
    const w = c.w || 520;
    el('rect', { x: 0, y: 80, width: w, height: 22, rx: 11, fill: '#263238' }, g);
    c._b = el('line', { x1: 10, y1: 82, x2: w - 10, y2: 82, stroke: '#b0bec5', 'stroke-width': 3, 'stroke-dasharray': '10 30' }, g);
    el('rect', { x: w * 0.2, y: 20, width: w * 0.14, height: 10, fill: '#78909c' }, g); txt(g, w * 0.27, 14, 'flap plow', 'tiny-dark');
    el('rect', { x: w * CS_GLUE[0], y: 20, width: w * (CS_GLUE[1] - CS_GLUE[0]), height: 6, fill: '#ffcc80' }, g); txt(g, w * 0.45, 14, 'glue zone', 'tiny-dark');
    el('rect', { x: w * 0.62, y: 26, width: w * 0.3, height: 14, fill: '#546e7a' }, g); txt(g, w * 0.77, 14, 'compression', 'tiny-dark');
    c._k = [];
    for (let i = 0; i < 5; i++) { const r = el('g', { visibility: 'hidden' }, g); el('rect', { x: -22, y: -36, width: 44, height: 36, fill: '#d7b98e', stroke: '#6d4c41' }, r); const f = el('path', { d: 'M-22 -36 L-30 -50 M22 -36 L30 -50', stroke: '#6d4c41', 'stroke-width': 3 }, r); c._k.push([r, f]); }
    c._m = txt(g, w / 2, 126, '', 'warn-txt');
    txt(g, w - 70, 126, c.label, 'plbl');
  },
  refresh(c) {
    const w = c.w || 520;
    c._b.setAttribute('stroke-dashoffset', -c.off);
    c._k.forEach(([r, f], i) => { const k = c.cases[i]; if (!k) { r.setAttribute('visibility', 'hidden'); return; } r.setAttribute('visibility', 'visible'); r.setAttribute('transform', `translate(${12 + k.x * (w - 24)},80)`); f.setAttribute('visibility', k.x < 0.3 || (c.f.plow && k.x < 0.62) ? 'visible' : 'hidden'); });
    c._m.textContent = c.popped ? `⚠ ${c.popped} case(s) with open flaps` : '';
  },
  inspect: (c) => `${c.label}: erected cases ride through the flap plow (folds the top flaps down), past the glue gun (PE1 fires it while a case is under it), then through the compression belts while the hot-melt sets. Sealed OK: ${c.sealed} · open/popped: ${c.popped}. ` +
    (c.f.plow ? 'The flap plow rod is bent outward — the rear minor flap isn\'t being folded and catches PE2.' : 'The flap plow is straight.'),
  menu: (c) => [{ label: 'Straighten and re-set the flap plow', repair: true, run: () => { c.f.plow = false; } }],
};
