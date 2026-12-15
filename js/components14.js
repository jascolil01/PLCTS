'use strict';
/* Food processing parts: packaging line with metal detector + air-blast reject (machine R),
   CIP skid process, chemical dosing pump (machine S), plus hooks so 3-wire sensors and 4-20 mA
   transmitters can read any process component. */

/* ---- sens3 kind 'pk': reads TYPES[process].sense(process, at) ---- */
(function () {
  const S = TYPES.sens3, baseSense = S.sense, baseInspect = S.inspect, baseRender = S.render, baseMenu = S.menu;
  S.sense = function (c, s) {
    if (c.kind !== 'pk') return baseSense.call(this, c, s);
    const p = s.c[c.press];
    if (!p || c.f.gap || c.f.fog) return false;
    return !!TYPES[p.type].sense(p, c.at, s);
  };
  S.render = function (c, g) {
    if (c.kind !== 'pk') return baseRender.call(this, c, g);
    box(g, 60, 44, c.look === 'prox' ? '#90a4ae' : '#ffb300');
    c._pl = led(g, 12, 32); c._ol = led(g, 48, 32);
    txt(g, 30, 18, c.label, 'tiny-dark');
  };
  S.inspect = function (c, s) {
    if (c.kind !== 'pk') return baseInspect.call(this, c, s);
    return `${c.label}: ${c.desc || '3-wire PNP sensor'} Brown = +24 V, blue = 0 V, black = output. Green power LED ${c.pw ? 'ON' : 'off'}, yellow output LED ${c.out ? 'ON' : 'off'}.` +
      (c.f.npn ? ' The label on this new sensor reads "NPN" — a sinking sensor. The PLC input card needs PNP (sourcing).' : ' Label: PNP.') +
      (c.f.gap ? ' The sensor has been knocked back in its bracket — it sits well out of range of its target.' : '') +
      (c.f.fog ? ' The lens is fogged over on the inside — water got past the cord grip during washdown.' : '');
  };
  S.menu = function (c, app) {
    if (c.kind !== 'pk') return baseMenu.call(this, c, app);
    const m = [];
    if (c.look === 'prox') m.push({ label: 'Re-set sensor gap to its target', repair: true, run: () => { const w = c.f.gap; c.f.gap = false; app.say(w ? 'You slide the sensor back in its bracket to the right gap and lock it.' : 'The gap was already right.'); } });
    else m.push({ label: 'Re-aim the sensor at its target', repair: true, run: () => { const w = c.f.gap; c.f.gap = false; app.say(w ? 'You re-aim the sensor and tighten the bracket. The yellow LED follows the target now.' : 'It was already aimed correctly.'); } });
    return m;
  };
  // ptx: any process value via c.src / c.key / c.span, custom description
  const X = TYPES.ptx, baseSettle = X.settle, baseXInspect = X.inspect;
  X.settle = function (c, s) {
    if (!c.key) return baseSettle.call(this, c, s);
    const p = s.c[c.src], v = p ? p[c.key] || 0 : 0;
    const frac = Math.max(0, Math.min(1, v / (c.span || 150)));
    const target = c.f.short ? 24 : (4 + 16 * frac) / 1000;
    const R = c.f.short ? 60 : Math.max(10, 24 / target - 250);
    if (Math.abs(R - c.R) > 1) { c.R = R; return true; }
    return false;
  };
  X.inspect = function (c, s) { return c.desc ? `${c.label}: ${c.desc}` + (c.f.dead ? ' Its display is blank.' : '') : baseXInspect.call(this, c, s); };
})();

/* ---------------- packaging line: belt, packs, reject nozzle and bin ---------------- */
const MD_AP = [0.33, 0.40], REJ_ZONE = [0.55, 0.67];
TYPES.pkline = {
  size: (c) => ({ w: c.w || 470, h: 150 }),
  terms: () => [],
  init(c) { c.packs = []; c.gap = 0.2; c.n = 0; c.off = 0; c.shipped = 0; c.rejected = 0; c.metalShipped = 0; c.goodRejected = 0; c.confirmT = 0; c.fall = []; c.bin = 0; c.testNext = false; },
  elements() { }, ohms() { },
  update(c, s, dt) {
    const m = s.c[c.motor];
    const v = m && m.state === 'run' && !c.f.slip ? 0.11 * (m.speed || 1) * (m.dir || 1) : 0;
    if (!v && c.v > 0) {
      /* stop procedure: packs between the detector and the reject can't be tracked through a stop — pull them for re-inspection */
      const n0 = c.packs.length; c.packs = c.packs.filter(p => p.x < 0.3 || p.x > 0.68); c.pulled = (c.pulled || 0) + n0 - c.packs.length;
    }
    c.v = v;
    c.off = (c.off + dt * 60 * v * 4 + 400) % 40;
    if (v > 0) {
      c.gap += v * dt;
      if (c.gap >= 0.2) { c.gap = 0; c.packs.push({ x: 0, metal: (c.testNext && c.n % 5 === 0) || c.n % 5 === 3, id: c.n }); if (c.testNext && c.n % 5 === 0) c.testNext = false; c.n++; }
    }
    const sol = s.c[c.valve];
    const blast = sol && TYPES.solv.shifted(sol) && airPsi(s) >= 50;
    for (const p of c.packs) {
      p.x += v * dt;
      if (blast && !p.rej && p.x >= REJ_ZONE[0] && p.x <= REJ_ZONE[1]) { p.rej = true; c.rejected++; if (!p.metal) c.goodRejected++; c.fall.push(0.3); }
      if (p.x > 1 && !p.rej) { p.gone = true; c.shipped++; if (p.metal) { c.metalShipped++; s.event('⚠ A pack with metal in it went out to the case packer! That\'s a food-safety failure.'); } }
    }
    c.packs = c.packs.filter(p => !p.rej && !p.gone && p.x >= -0.05);
    c.fall = c.fall.map(t => t - dt).filter(t => { if (t <= 0) { c.confirmT = 0.35; c.bin++; return false; } return true; });
    if (c.confirmT > 0) c.confirmT -= dt;
  },
  sense(c, at) {
    if (at === 'infeed') return c.packs.some(p => p.x > 0.06 && p.x < 0.13);
    if (at === 'bin') return c.confirmT > 0;
    if (at === 'binIn') return !c.f.binOut;
    return false;
  },
  render(c, g) {
    const w = c.w || 470;
    el('rect', { x: 0, y: 70, width: w, height: 26, rx: 13, fill: '#263238' }, g);
    c._belt = el('line', { x1: 12, y1: 72, x2: w - 12, y2: 72, stroke: '#b0bec5', 'stroke-width': 3, 'stroke-dasharray': '10 30' }, g);
    for (const x of [20, w * 0.3, w * 0.7, w - 20]) el('rect', { x: x - 4, y: 96, width: 8, height: 30, fill: '#9e9e9e' }, g);
    // reject nozzle + bin under the belt
    const rx = w * (REJ_ZONE[0] + REJ_ZONE[1]) / 2;
    el('rect', { x: rx - 8, y: 22, width: 16, height: 26, fill: '#78909c', stroke: '#37474f' }, g); txt(g, rx, 16, 'air-blast nozzle', 'tiny-dark');
    c._puff = el('ellipse', { cx: rx, cy: 58, rx: 14, ry: 8, fill: '#e1f5fe', opacity: 0 }, g);
    c._binG = el('g', { class: 'clickable' }, g);
    el('rect', { x: rx - 32, y: 104, width: 64, height: 40, fill: '#c62828', stroke: '#7f0000', 'stroke-width': 2 }, c._binG);
    el('rect', { x: rx - 28, y: 112, width: 56, height: 10, fill: '#ffcdd2' }, c._binG);
    txt(c._binG, rx, 120, 'REJECT', 'tiny-dark'); c._binT = txt(c._binG, rx, 138, '', 'tiny-dark');
    c._pk = [];
    for (let i = 0; i < 8; i++) { const r = el('g', {}, g); el('rect', { x: -12, y: -22, width: 24, height: 22, rx: 3, fill: '#fff8e1', stroke: '#8d6e63' }, r); const d = el('circle', { cx: 0, cy: -11, r: 3, fill: '#546e7a', visibility: 'hidden' }, r); c._pk.push([r, d]); }
    txt(g, w - 60, 58, c.label, 'plbl');
    c._msg = txt(g, w / 2, 8, '', 'warn-txt');
  },
  refresh(c) {
    const w = c.w || 470;
    c._belt.setAttribute('stroke-dashoffset', -c.off);
    c._pk.forEach(([r, d], i) => {
      const p = c.packs[i];
      if (!p) { r.setAttribute('visibility', 'hidden'); return; }
      r.setAttribute('visibility', 'visible'); r.setAttribute('transform', `translate(${12 + p.x * (w - 24)},70)`);
      d.setAttribute('visibility', p.metal ? 'visible' : 'hidden');
    });
    c._puff.setAttribute('opacity', c.fall.length ? 0.9 : 0);
    c._binG.setAttribute('transform', c.f.binOut ? 'translate(26,6) rotate(4)' : '');
    c._binT.textContent = c.f.binOut ? 'not latched' : `${c.bin} in bin`;
    c._msg.textContent = c.metalShipped ? `⚠ ${c.metalShipped} metal pack(s) shipped` : '';
  },
  inspect: (c) => `${c.label}: sealed retail packs ride through the metal-detector aperture; a pack the detector flags is blown off the belt by the air-blast nozzle into a locked reject bin. QA test packs (with a 2.0 mm ferrous test sphere — shown as a grey dot) go through regularly. ` +
    `Packs shipped: ${c.shipped} · rejected: ${c.rejected}${c.goodRejected ? ` (${c.goodRejected} good)` : ''} · metal packs shipped: ${c.metalShipped}${c.pulled ? ` · pulled on stops: ${c.pulled}` : ""}. ` +
    (c.f.binOut ? 'The reject bin is pulled out about an inch and the latch isn\'t engaged — the bin-in-place sensor can\'t see its target tab.' : 'The reject bin is in place and latched.') +
    (c.f.slip ? ' The belt is slipping on the drive pulley.' : ''),
  menu: (c, app) => {
    const m = [{ label: 'Send a QA test pack (2.0 mm Fe sphere) down the line', run: () => { c.testNext = true; app.addLog('QA test pack loaded at the infeed'); app.say('A QA test pack with a 2.0 mm ferrous sphere goes onto the belt in the next few packs. It must be rejected.'); } }];
    m.push({ label: 'Push the reject bin in and latch it', repair: true, run: () => { const w = c.f.binOut; c.f.binOut = false; app.say(w ? 'You push the bin home and the latch clicks. The bin sensor\'s target tab lines up with the sensor now.' : 'It was already latched.'); } });
    return m;
  },
};

/* ---------------- metal detector head (24 VDC, detect relay + healthy/fault relay) ---------------- */
TYPES.mdet = {
  size: () => ({ w: 130, h: 92 }),
  terms: () => [['+', 12, 0, 'up'], ['-', 32, 0, 'up'], ['D1', 58, 0, 'up'], ['D2', 78, 0, 'up'], ['H1', 100, 0, 'up'], ['H2', 120, 0, 'up']],
  init(c) { c.pw = false; c.det = false; c.ok = false; c.detT = 0; c.count = 0; },
  elements(c, E) {
    if (!c.f.dead) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 480 });
    if (c.det) E.push({ k: 'S', a: P(c, 'D1'), b: P(c, 'D2') });
    if (c.ok) E.push({ k: 'S', a: P(c, 'H1'), b: P(c, 'H2') });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 8200 }); },
  settle(c, s) {
    const pw = !c.f.dead && s.vdc(P(c, '+'), P(c, '-')) > 18;
    const ok = pw && !c.f.balance;
    const det = ok && c.detT > 0;
    const ch = pw !== c.pw || ok !== c.ok || det !== c.det;
    c.pw = pw; c.ok = ok; c.det = det;
    return ch;
  },
  update(c, s, dt) {
    if (c.detT > 0) c.detT -= dt;
    if (!c.ok) return;
    const L = s.c[c.line];
    if (!L) return;
    for (const p of L.packs) if (p.metal && !p.seen && p.x >= MD_AP[0] && p.x <= MD_AP[1]) { p.seen = true; if (!c.f.lowSens) { c.detT = 0.3; c.count++; } }
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 130, height: 92, rx: 6, fill: '#cfd8dc', stroke: '#546e7a', 'stroke-width': 2 }, g);
    el('rect', { x: 18, y: 52, width: 94, height: 30, rx: 3, fill: '#37474f' }, g);
    txt(g, 65, 46, 'aperture', 'tiny-dark');
    el('rect', { x: 26, y: 12, width: 78, height: 22, rx: 2, fill: '#102027' }, g);
    c._d = txt(g, 65, 27, '', 'clbl tiny');
    txt(g, 65, 106, c.label, 'plbl');
  },
  refresh(c) {
    c._d.textContent = !c.pw ? '' : !c.ok ? 'BALANCE FLT' : c.det ? '■ DETECT ■' : 'READY';
    c._d.setAttribute('fill', !c.pw ? '#333' : !c.ok ? '#ff5252' : c.det ? '#ffd600' : '#69f0ae');
  },
  inspect: (c) => `${c.label}: balanced-coil metal detector head. Powered from +24 V (wires on + / −). Detect relay D1-D2 closes for 0.3 s on each metal detection; the "healthy" relay H1-H2 is held CLOSED while the head is powered and balanced (fail-safe: power loss or a fault opens it).` +
    ` Display: ${!c.pw ? 'dark (no power)' : !c.ok ? 'BALANCE FAULT — the coil system is out of balance' : 'READY'}. Detections counted: ${c.count}.` +
    ` Sensitivity setting: ${c.f.lowSens ? '<b>Fe 4.0 mm / SS 6.0 mm</b> — the QA sheet taped to the head says it must be Fe 2.0 / SS 3.0 mm. Someone turned it down (probably to stop "false rejects").' : 'Fe 2.0 mm / SS 3.0 mm (matches the QA sheet).'}` +
    (c.f.balance ? ' There\'s condensation inside the aperture liner and the head\'s self-check reports the coils out of balance.' : ''),
  menu: (c, app) => [
    { label: 'Set sensitivity to the QA spec (Fe 2.0 / SS 3.0 mm)', cfg: true, run: () => { const w = c.f.lowSens; c.f.lowSens = false; app.addLog(`${c.label} sensitivity set to Fe 2.0 / SS 3.0 mm`, 'work'); app.say(w ? 'You set the sensitivity back to the QA spec and save it. Tell QA — product run since the change may need to be re-checked.' : 'It was already at the QA spec.'); } },
    { label: 'Dry the aperture and run auto-balance', cfg: true, run: () => { const w = c.f.balance; c.f.balance = false; app.addLog(`${c.label} auto-balance run`, 'work'); app.say(w ? 'You dry out the aperture liner and run auto-balance. The head comes back to READY.' : 'Auto-balance completes — it was already in balance.'); } },
  ],
  part: 'metal detector head', cost: 9800,
};

/* ---------------- CIP skid process: tank, supply pump flow, steam heating, caustic concentration ---------------- */
TYPES.cipx = {
  size: () => ({ w: 330, h: 200 }),
  terms: () => [],
  init(c) { c.T = 22; c.C = 8; c.level = 0.8; c.flow = 0; c.hold = 0; },
  elements() { }, ohms() { },
  update(c, s, dt) {
    const m = s.c[c.motor];
    c.level = c.f.lowTank ? 0.06 : 0.8;
    const run = m && m.state === 'run';
    c.flow = !run || c.level < 0.1 ? 0 : m.dir < 0 ? 0.35 : c.f.spray ? 0.1 : 1;
    const sv = s.c[c.steam], dp = s.c[c.dose];
    const heat = sv && TYPES.solv.shifted(sv) && !c.f.steamOff && c.flow > 0.5;
    c.T = heat ? Math.min(110, c.T + 3.5 * dt) : c.T - (c.T - 22) * 0.01 * dt;
    const dose = dp && dp.on && !dp.f.drum && c.flow > 0.5;
    c.C = dose ? Math.min(140, c.C + 3 * dt) : c.C - (c.C - 8) * 0.004 * dt;
    c.hold = c.flow > 0.5 && c.T >= 70 && c.C >= 55 ? c.hold + dt : 0;
  },
  sense(c, at) {
    if (at === 'level') return c.level > 0.2;
    if (at === 'flow') return c.flow > 0.5;
    if (at === 'route') return !c.f.route;
    return false;
  },
  render(c, g) {
    el('rect', { x: 10, y: 20, width: 90, height: 140, rx: 10, fill: '#cfd8dc', stroke: '#607d8b', 'stroke-width': 2 }, g);
    c._lv = el('rect', { x: 14, y: 40, width: 82, height: 116, rx: 6, fill: '#4fc3f7', opacity: 0.7 }, g);
    txt(g, 55, 14, 'CIP tank', 'tiny-dark');
    c._pipe = el('path', { d: 'M100 140 H170 V60 H320', fill: 'none', stroke: '#90a4ae', 'stroke-width': 8 }, g);
    c._flowL = el('path', { d: 'M100 140 H170 V60 H320', fill: 'none', stroke: '#e1f5fe', 'stroke-width': 3, 'stroke-dasharray': '8 10' }, g);
    el('rect', { x: 200, y: 44, width: 46, height: 32, rx: 4, fill: '#8d6e63' }, g); txt(g, 223, 40, 'HX (steam)', 'tiny-dark');
    txt(g, 300, 48, '→ to process', 'tiny-dark');
    c._T = txt(g, 250, 110, '', 'tiny-dark'); c._C = txt(g, 250, 126, '', 'tiny-dark'); c._H = txt(g, 250, 142, '', 'tiny-dark');
    c._sw = el('g', {}, g);
    el('rect', { x: 260, y: 160, width: 60, height: 30, rx: 3, fill: '#b0bec5', stroke: '#455a64' }, c._sw); txt(c._sw, 290, 179, 'swing panel', 'tiny-dark');
    txt(g, 165, 196, c.label, 'plbl');
    c.off = 0;
  },
  refresh(c) {
    c._lv.setAttribute('y', 40 + 116 * (1 - c.level)); c._lv.setAttribute('height', 116 * c.level);
    c.off = (c.off + 2 * c.flow) % 18; c._flowL.setAttribute('stroke-dashoffset', -c.off); c._flowL.setAttribute('opacity', c.flow ? 1 : 0);
    c._T.textContent = `return ${c.T.toFixed(0)} °C`; c._C.textContent = `cond. ${c.C.toFixed(0)} mS/cm`;
    c._H.textContent = c.hold > 0 ? `wash OK ${c.hold.toFixed(0)} s` : '';
  },
  inspect: (c) => `${c.label}: caustic CIP. The supply pump circulates solution from the tank through the steam heat exchanger to the process and back. Spec: return temperature ≥ 70 °C and conductivity ≥ 55 mS/cm for the timed wash. ` +
    `Tank level ${(c.level * 100).toFixed(0)}% · flow ${c.flow > 0.5 ? 'good' : c.flow > 0 ? 'weak' : 'none'} · return ${c.T.toFixed(1)} °C (dial thermometer) · conductivity ${c.C.toFixed(0)} mS/cm (hand meter).` +
    (c.f.steamOff ? ' The steam supply hand valve upstream of the steam solenoid is CLOSED and tagged "closed for boiler work" — the tag is dated last week.' : '') +
    (c.f.spray ? ' The supply strainer is packed with product and gasket debris — almost nothing gets through.' : '') +
    (c.f.lowTank ? ' The CIP tank is almost empty — the fill valve was left off after the last drain.' : ''),
  menu: (c, app) => [
    { label: 'Open the steam supply hand valve', run: () => { const w = c.f.steamOff; c.f.steamOff = false; app.stats.repairs++; app.stats.lastRepair = app.sim.t; app.stats.verified = false; app.say(w ? 'You confirm the boiler work is finished, remove the old tag and open the steam valve.' : 'The steam hand valve was already open.'); } },
    { label: 'Clean the supply strainer', repair: true, run: () => { const w = c.f.spray; c.f.spray = false; app.say(w ? 'You pull and clean the strainer basket — it was packed solid. Re-installed with a new gasket.' : 'The strainer was clean.'); } },
    { label: 'Fill the CIP tank', run: () => { const w = c.f.lowTank; c.f.lowTank = false; app.stats.repairs++; app.stats.lastRepair = app.sim.t; app.stats.verified = false; app.say(w ? 'You open the fill valve and bring the tank up to its working level.' : 'The tank was already at level.'); } },
  ],
};

/* ---------------- 24 VDC chemical dosing pump ---------------- */
TYPES.dpump = {
  size: () => ({ w: 70, h: 80 }),
  terms: () => [['+', 18, 0, 'up'], ['-', 52, 0, 'up']],
  init(c) { c.on = false; },
  elements(c, E) { if (!c.f.dead) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 160 }); },
  ohms(c, E) { if (!c.f.dead) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 55 }); },
  settle(c, s) { const on = !c.f.dead && s.vdc(P(c, '+'), P(c, '-')) > 18; if (on !== c.on) { c.on = on; return true; } return false; },
  render(c, g) {
    box(g, 70, 56, '#f9a825'); el('circle', { cx: 35, cy: 30, r: 16, fill: '#fff59d', stroke: '#5d4037' }, g);
    c._led = led(g, 60, 10);
    el('rect', { x: 20, y: 58, width: 30, height: 20, fill: c.f && c.f.drum ? '#eeeeee' : '#c5e1a5', stroke: '#555' }, g);
    txt(g, 35, 94, c.label, 'plbl');
  },
  refresh(c) { setLed(c._led, c.on, '#00e676'); },
  inspect: (c) => `${c.label}: 24 VDC diaphragm dosing pump, injects caustic from a drum into the CIP supply. Run LED ${c.on ? 'ON — you can hear it ticking' : 'off'}.` +
    (c.f.drum ? ' The caustic drum is EMPTY — the foot valve is sucking air. The pump runs but nothing goes in.' : ' The drum is about half full.') + (c.f.dead ? ' The pump motor is dead — 24 V at its terminals and nothing happens.' : ''),
  menu: (c, app) => [{ label: 'Change out the caustic drum (new drum, prime the pump)', repair: true, run: () => { const w = c.f.drum; c.f.drum = false; app.say(w ? 'Wearing a face shield and gloves, you swap in a full caustic drum and prime the pump.' : 'The drum had plenty — you leave it.'); } }],
  part: 'dosing pump', cost: 1450,
};
