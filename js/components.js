'use strict';
/*
 * Component library. Each type defines:
 *  size(c)            -> {w,h}
 *  terms(c)           -> [[name, x, y, dir]]   (local coords, dir = stub direction)
 *  init(c)            initial runtime state
 *  elements(c,E,sim)  push circuit elements for the voltage solve
 *  ohms(c,E)          push passive elements for the ohmmeter
 *  settle(c,sim)      update discrete state from voltages; return true if changed
 *  update(c,sim,dt)   time-based behaviour
 *  render(c,g,app) / refresh(c)
 *  inspect(c,sim)     text for "Inspect"
 *  part / cost        replaceable part name and price
 *  menu(c,app)        extra actions
 */
const VPH = 277;
const TYPES = {};
function hasFault(c) { return Object.keys(c.f).some(k => c.f[k] && !(typeof ROOT !== 'undefined' && ROOT[k] && ROOT[k].keep)); }
const P = (c, t) => c.id + '.' + t;

/* ---------------- Main disconnect + utility feed ---------------- */
TYPES.disconnect = {
  size: () => ({ w: 150, h: 170 }),
  terms: () => [['L1', 30, 0, 'up'], ['L2', 75, 0, 'up'], ['L3', 120, 0, 'up'], ['T1', 30, 170, 'down'], ['T2', 75, 170, 'down'], ['T3', 120, 170, 'down']],
  init(c) { c.on = true; c.locked = false; },
  elements(c, E) {
    [0, -120, 120].forEach((a, i) => E.push({ k: 'V', a: P(c, 'L' + (i + 1)), b: 'GND', ac: polar(VPH, a) }));
    if (c.on) for (let i = 1; i <= 3; i++) if (!c.f['pole' + i]) E.push({ k: 'S', a: P(c, 'L' + i), b: P(c, 'T' + i) });
  },
  ohms(c, E) {
    for (let i = 1; i <= 3; i++) {
      E.push({ k: 'R', a: P(c, 'L' + i), b: 'GND', r: 0.08 });
      if (c.on && !c.f['pole' + i]) E.push({ k: 'S', a: P(c, 'L' + i), b: P(c, 'T' + i) });
    }
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 150, height: 170, rx: 8, class: 'body-dark' }, g);
    txt(g, 75, 36, c.label, 'clbl small');
    c._st = txt(g, 75, 152, 'ON', 'clbl big');
    const h = el('g', { transform: 'translate(75,88)' }, g);
    el('circle', { r: 40, fill: '#ffd54f', stroke: '#8d6e00', 'stroke-width': 2 }, h);
    txt(h, -27, -24, 'ON', 'tiny-dark');
    txt(h, 27, -24, 'OFF', 'tiny-dark');
    c._lev = el('g', {}, h);
    el('rect', { x: -9, y: -46, width: 18, height: 64, rx: 6, fill: '#d32f2f', stroke: '#6a0000', 'stroke-width': 2 }, c._lev);
    el('circle', { r: 6, fill: '#6a0000' }, c._lev);
    c._lock = el('g', { transform: 'translate(118,112)', visibility: 'hidden' }, g);
    el('path', { d: 'M-7 0 v-8 a7 7 0 0 1 14 0 v8', fill: 'none', stroke: '#cfd8dc', 'stroke-width': 3 }, c._lock);
    el('rect', { x: -10, y: 0, width: 20, height: 16, rx: 2, fill: '#e53935', stroke: '#7f0000' }, c._lock);
    el('rect', { x: -26, y: 20, width: 46, height: 26, fill: '#fff', stroke: '#c62828', 'stroke-width': 2 }, c._lock);
    el('rect', { x: -26, y: 20, width: 46, height: 9, fill: '#c62828' }, c._lock);
    txt(c._lock, -3, 27.5, 'DANGER', 'tag-txt');
    txt(c._lock, -3, 41, 'DO NOT OPERATE', 'tag-txt2');
  },
  refresh(c) {
    c._lev.setAttribute('transform', `rotate(${c.on ? -40 : 40})`);
    c._st.textContent = c.on ? 'ON' : 'OFF';
    c._lock.setAttribute('visibility', c.locked ? 'visible' : 'hidden');
  },
  part: 'disconnect switch', cost: 310,
  inspect: (c) => `${c.label}: 30 A, 600 V rotary disconnect. Handle is ${c.on ? 'ON' : 'OFF'}${c.locked ? ', locked & tagged' : ''}. ` +
    'The LINE side (top) terminals are fed from the MCC and remain energized even with the handle OFF.',
  menu(c, app) {
    return [
      c.on ? { label: 'Turn disconnect OFF', run: () => app.setDS(c, false) }
        : { label: 'Turn disconnect ON', run: () => app.setDS(c, true), disabled: c.locked },
      !c.locked ? { label: 'Apply personal lock & tag (LOTO)', run: () => app.lock(c, true), disabled: c.on }
        : { label: 'Remove lock & tag', run: () => app.lock(c, false) },
    ];
  },
};

/* ---------------- Fuse ---------------- */
TYPES.fuse = {
  size: (c) => c.small ? { w: 28, h: 90 } : { w: 34, h: 110 },
  terms(c) { const s = this.size(c); return [['1', s.w / 2, 0, 'up'], ['2', s.w / 2, s.h, 'down']]; },
  init() { },
  elements(c, E) { if (!c.f.blown) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: c.small ? 0.05 : 0.01 }); },
  ohms(c, E) { if (!c.f.blown) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: c.small ? 0.3 : 0.02 }); },
  settle(c, s) {
    if (c.f.blown) return false;
    const a = P(c, '1'), b = P(c, '2');
    const I = (s.vac(a, b) + Math.abs(s.vdc(a, b))) / (c.small ? 0.05 : 0.01);
    if (I > 5 * (c.f.wrongRating ? 1 : parseFloat(c.rating))) { c.f.blown = true; s.event(`💥 ${c.label} BLEW (fault current about ${Math.round(I)} A)`); return true; }
    return false;
  },
  render(c, g) {
    const { w, h } = this.size(c);
    el('rect', { x: 0, y: 0, width: w, height: h, rx: 4, class: 'body-dark' }, g);
    el('rect', { x: 6, y: 18, width: w - 12, height: h - 36, rx: 3, fill: '#e8d9b0', stroke: '#8a7a50' }, g);
    el('rect', { x: 5, y: 16, width: w - 10, height: 7, fill: '#b0bec5' }, g);
    el('rect', { x: 5, y: h - 23, width: w - 10, height: 7, fill: '#b0bec5' }, g);
    c._rt = txt(g, w / 2, h / 2 + 3, c.rating, 'tiny-dark', { transform: `rotate(-90 ${w / 2} ${h / 2})` });
    txt(g, w / 2, h + 36, c.label, 'plbl');
  },
  refresh(c) { c._rt.textContent = c.f.wrongRating ? '1A' : c.rating; },
  inspect: (c) => `${c.label}: ${c.f.wrongRating ? '1A — the label says this holder needs a ' + c.rating : c.rating} ${c.small ? 'Class CC control' : 'Class J'} cartridge fuse. There is no blown-fuse indicator — you can't tell by looking. Test it with your meter.`,
  part: 'fuse', cost: 18,
};

/* ---------------- Control transformer ---------------- */
TYPES.xfmr = {
  size: () => ({ w: 150, h: 140 }),
  terms: () => [['H1', 35, 0, 'up'], ['H2', 115, 0, 'up'], ['X1', 35, 140, 'down'], ['X2', 115, 140, 'down']],
  init() { },
  elements(c, E) {
    if (c.f.openPrimary) return;
    E.push({ k: 'R', a: P(c, 'H1'), b: P(c, 'H2'), r: 1500 });
    E.push({ k: 'E', a: P(c, '_x'), b: P(c, 'X2'), cp: P(c, 'H1'), cn: P(c, 'H2'), g: (c.ratio || 0.25) * (c.f.tap600 ? 0.8 : 1) });
    E.push({ k: 'R', a: P(c, '_x'), b: P(c, 'X1'), r: 0.3 });
  },
  ohms(c, E) {
    if (!c.f.openPrimary) E.push({ k: 'R', a: P(c, 'H1'), b: P(c, 'H2'), r: 9.4 });
    E.push({ k: 'R', a: P(c, 'X1'), b: P(c, 'X2'), r: 0.4 });
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 150, height: 140, rx: 4, fill: '#5d6b78', stroke: '#2f3a44' }, g);
    for (let i = 0; i < 6; i++) el('rect', { x: 14, y: 28 + i * 12, width: 122, height: 8, fill: '#7d8b98' }, g);
    el('rect', { x: 30, y: 38, width: 90, height: 52, rx: 6, fill: '#b87333', stroke: '#6d3f15' }, g);
    txt(g, 75, 18, c.label);
    el('rect', { x: 18, y: 98, width: 114, height: 34, rx: 2, fill: '#eceff1' }, g);
    txt(g, 75, 111, `PRI ${c.pri || '480V'}  H1-H2`, 'tiny-dark');
    txt(g, 75, 125, `SEC ${c.sec || '120V'}  X1-X2  ${c.va || '150VA'}`, 'tiny-dark');
  },
  inspect: (c) => c.pri ? `${c.label}: control transformer, ${c.pri} primary (H1-H2), ${c.sec} secondary (X1-X2), ${c.va}. X2 (C) is bonded to ground.${c.f.openPrimary ? ' The windings smell burnt.' : ''}` : `${c.label}: control power transformer, multi-tap primary (480 V or 600 V), 120 V secondary (X1-X2), 150 VA. X2 is bonded to ground. ` +
    (c.f.tap600 ? 'The H1 primary lead is landed on the 600 V tap — on a 480 V supply that gives only about 96 V out.' : 'The primary is connected on the 480 V taps.'),
  menu: (c, app) => [{ label: 'Move primary lead to the 480 V tap', repair: true, run: () => { const was = c.f.tap600; c.f.tap600 = false; app.say(was ? 'You move the H1 lead from the 600 V tap to the 480 V tap. The secondary should now be ~120 V.' : 'It was already on the 480 V tap.'); } }],
  part: 'control transformer', cost: 240,
};

/* ---------------- Contactor ---------------- */
TYPES.contactor = {
  size: () => ({ w: 210, h: 170 }),
  aux: (c) => c.aux || [['13', '14', 0], ['23', '24', 0]],
  terms(c) {
    const a = this.aux(c);
    return [
      ['L1', 25, 0, 'up'], ['L2', 60, 0, 'up'], ['L3', 95, 0, 'up'], [a[0][0], 130, 0, 'up'], [a[1][0], 160, 0, 'up'], ['A1', 190, 0, 'up'],
      ['T1', 25, 170, 'down'], ['T2', 60, 170, 'down'], ['T3', 95, 170, 'down'], [a[0][1], 130, 170, 'down'], [a[1][1], 160, 170, 'down'], ['A2', 190, 170, 'down']];
  },
  init(c) { c.on = false; },
  dc: (c) => c.coil === '24VDC',
  elements(c, E) {
    const dc = this.dc(c);
    if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: c.f.coilShort ? (c.coil === '24VAC' ? 0.08 : 0.4) : dc ? 48 : c.coil === '24VAC' ? (c.f.wrongCoil ? 300 : 60) : 300 });
    this.contacts(c, E);
  },
  contacts(c, E) {
    const on = c.on || c.f.welded || !!c.manual;
    if (on) for (let i = 1; i <= 3; i++) if (!c.f['pole' + i]) E.push({ k: 'S', a: P(c, 'L' + i), b: P(c, 'T' + i) });
    for (const [a, b, nc] of this.aux(c)) {
      const closed = nc ? (!on || c.f.ilk) : on;
      if (closed && !c.f['aux' + a]) E.push({ k: 'S', a: P(c, a), b: P(c, b) });
    }
  },
  ohms(c, E) {
    if (!c.f.coilOpen) E.push({ k: 'R', a: P(c, 'A1'), b: P(c, 'A2'), r: c.f.coilShort ? 0.4 : this.dc(c) ? 48 : c.coil === '24VAC' ? (c.f.wrongCoil ? 46 : 9) : 46 });
    this.contacts(c, E);
  },
  rated(c) { return c.coil === '24VAC' ? (c.f.wrongCoil ? 120 : 24) : c.f.wrongCoil ? 480 : this.dc(c) ? 24 : 120; },
  settle(c, s) {
    const dc = this.dc(c), rated = this.rated(c);
    const v = dc ? s.vdc(P(c, 'A1'), P(c, 'A2')) : s.vac(P(c, 'A1'), P(c, 'A2'));
    let on = c.on;
    const partner = c.mech && s.c[c.mech];
    const blocked = c.f.mechJam || (partner && (partner.on || partner.f.welded) && !c.f.ilk && !partner.f.ilk);
    c.chatter = !dc && v > 0.6 * rated && v < 0.84 * rated && !blocked && !c.f.coilOpen;
    if (c.chatter) return false;
    if (!on && v > 0.75 * rated && !blocked) on = true;
    else if (on && v < 0.45 * rated) on = false;
    if (c.f.coilOpen) on = false;
    if (on !== c.on) { c.on = on; return true; }
    return false;
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 210, height: 170, rx: 6, fill: '#50565e', stroke: '#24282d' }, g);
    el('rect', { x: 8, y: 22, width: 108, height: 126, rx: 4, fill: '#3c4148' }, g);
    for (let i = 0; i < 3; i++) el('rect', { x: 16 + i * 35, y: 40, width: 18, height: 90, rx: 3, fill: '#2b2f34' }, g);
    el('rect', { x: 122, y: 22, width: 80, height: 126, rx: 4, fill: '#454b52' }, g);
    txt(g, 162, 44, c.label, 'clbl big');
    c._coilT = txt(g, 162, 60, 'Coil ' + c.coil, 'clbl tiny');
    el('rect', { x: 138, y: 72, width: 48, height: 34, rx: 3, fill: '#111' }, g);
    c._ind = el('rect', { x: 142, y: 76, width: 40, height: 14, fill: '#9e9e9e' }, g);
    c._indT = txt(g, 162, 101, 'OFF', 'clbl tiny');
    txt(g, 162, 124, this.aux(c).map(([a, b, nc]) => `${a}-${b} ${nc ? 'NC' : 'NO'}`).join('  '), 'clbl tiny');
    txt(g, 162, 138, 'aux contacts', 'clbl tiny');
  },
  refresh(c) {
    c._coilT.textContent = 'Coil ' + (c.f.wrongCoil ? (c.coil === '24VAC' ? '120VAC' : '480VAC') : c.coil);
    const on = c.on || c.f.welded || c.manual;
    c._ind.setAttribute('y', on ? 88 : 76);
    c._ind.setAttribute('fill', on ? '#43a047' : '#9e9e9e');
    c._indT.textContent = on ? 'PULLED IN' : 'OFF';
  },
  inspect: (c, sim) => `${c.label}: ${c.poles === 2 ? '2' : '3'}-pole contactor, coil ${c.f.wrongCoil ? (c.coil === '24VAC' ? '120VAC (!)' : '480VAC (!)') : c.coil}.${c.chatter ? ' It is CHATTERING — buzzing loudly and slamming in and out.' : ''} The indicator shows it is ${c.on || c.f.welded ? 'PULLED IN (contacts closed)' : 'NOT pulled in (contacts open)'}.${c.f.welded && !c.on ? ' Odd — the armature is in even though the coil isn\'t energized.' : ''} Aux contacts: ${TYPES.contactor.aux(c).map(([a, b, nc]) => `${a}-${b} ${nc ? 'NC' : 'NO'}`).join(', ')}.${c.mech ? ` Mechanically interlocked with ${c.mech}.` : ''}${c.f.mechJam ? ' The mechanical interlock lever is jammed in the "partner closed" position — this contactor physically can\'t close, and its coil hums loudly when energized.' : ''}${c.f.ilk ? ' Looking closely: the mechanical interlock lever on this side is SNAPPED OFF, and the 21-22 interlock contact looks burned and stuck.' : ''} No visible damage from the outside.${TYPES.contactor.blockedHum(c, sim) ? ' Its coil is energized but the armature can\'t close — it buzzes loudly.' : ''}`,
  blockedHum(c, s) {
    if (!s || c.on || c.f.welded || c.f.coilOpen) return false;
    const v = TYPES.contactor.dc(c) ? s.vdc(P(c, 'A1'), P(c, 'A2')) : s.vac(P(c, 'A1'), P(c, 'A2'));
    return v > 0.75 * TYPES.contactor.rated(c);
  },
  update(c, s, dt) {
    if (c.chatter) { c.chT = (c.chT || 0) - dt; if (c.chT <= 0) { c.on = !c.on; c.chT = 0.1 + Math.random() * 0.15; } }
  },
  menu: (c, app) => [c.manual
    ? { label: 'Release the armature', run: () => { c.manual = false; app.addLog(`${c.label} armature released`); } }
    : { label: 'Push armature in by hand (contact test — lock out first!)', run: () => app.pushArmature(c) }],
  part: 'contactor', cost: 165,
};

/* ---------------- Overload relay ---------------- */
TYPES.overload = {
  size: () => ({ w: 180, h: 170 }),
  terms: () => [['L1', 25, 0, 'up'], ['L2', 60, 0, 'up'], ['L3', 95, 0, 'up'], ['95', 130, 0, 'up'], ['97', 160, 0, 'up'],
    ['T1', 25, 170, 'down'], ['T2', 60, 170, 'down'], ['T3', 95, 170, 'down'], ['96', 130, 170, 'down'], ['98', 160, 170, 'down']],
  init(c) { c.tripped = !!c.startTripped; c.heat = c.tripped ? 1 : 0; },
  contacts(c, E) {
    for (let i = 1; i <= 3; i++) if (!c.f['heater' + i]) E.push({ k: 'S', a: P(c, 'L' + i), b: P(c, 'T' + i) });
    if (!c.tripped && !c.f.ncOpen) E.push({ k: 'S', a: P(c, '95'), b: P(c, '96') });
    if (c.tripped) E.push({ k: 'S', a: P(c, '97'), b: P(c, '98') });
  },
  elements(c, E) { this.contacts(c, E); },
  ohms(c, E) { this.contacts(c, E); },
  update(c, s, dt) {
    const m = s.c[c.motor];
    const I = m ? Math.max(...((c.wind === 2 ? m.I2 : m.I) || [0])) : 0;
    const r = I / (c.f.lowSetting ? (c.lowVal || 2.5) : c.FLA);
    if (r > 1.15) c.heat += dt * (r * r - 1.3) / 140 * (c.k || 1);
    else c.heat = Math.max(0, c.heat - dt * 0.08);
    if (c.heat >= 1) {
      c.heat = 1;
      if (!c.tripped) { c.tripped = true; s.event(`${c.label} overload TRIPPED (motor current ${I.toFixed(1)} A)`); }
    }
  },
  render(c, g, app) {
    el('rect', { x: 0, y: 0, width: 180, height: 170, rx: 6, fill: '#50565e', stroke: '#24282d' }, g);
    txt(g, 140, 30, c.label, 'clbl big');
    txt(g, 140, 44, 'Overload', 'clbl tiny');
    el('circle', { cx: 50, cy: 70, r: 22, fill: '#eceff1', stroke: '#222' }, g);
    for (let a = -120; a <= 120; a += 40) {
      const p = polar(17, a - 90);
      el('line', { x1: 50 + p[0] * 0.75, y1: 70 + p[1] * 0.75, x2: 50 + p[0], y2: 70 + p[1], stroke: '#333' }, g);
    }
    el('line', { x1: 50, y1: 70, x2: 62, y2: 58, stroke: '#c62828', 'stroke-width': 3 }, g);
    c._dial = txt(g, 50, 106, `FLA ${c.FLA} A`, 'clbl tiny');
    el('rect', { x: 112, y: 54, width: 56, height: 24, rx: 3, fill: '#111' }, g);
    c._flag = el('rect', { x: 115, y: 57, width: 50, height: 18, fill: '#616161' }, g);
    c._flagT = txt(g, 140, 70, 'OK', 'clbl tiny');
    const rb = el('g', { class: 'clickable', transform: 'translate(140,108)' }, g);
    el('circle', { r: 14, fill: '#1565c0', stroke: '#0d3c75', 'stroke-width': 2 }, rb);
    txt(rb, 0, 4, 'RESET', 'clbl tiny');
    rb.addEventListener('pointerdown', (e) => { e.stopPropagation(); app && app.resetOL(c); });
    txt(g, 140, 140, '95-96 NC  97-98 NO', 'clbl tiny');
  },
  refresh(c) {
    c._dial.textContent = `SET ${c.f.lowSetting ? (c.lowVal || 2.5) : c.FLA} A`;
    c._flag.setAttribute('fill', c.tripped ? '#ff9800' : '#616161');
    c._flagT.textContent = c.tripped ? 'TRIPPED' : 'OK';
  },
  inspect: (c) => `${c.label}: thermal overload relay. The FLA dial is set at ${c.f.lowSetting ? (c.lowVal || 2.5) : c.FLA} A${c.note ? ' ' + c.note : ''}. Trip flag: ${c.tripped ? 'TRIPPED' + (c.heat > 0.6 ? ' — the relay is still hot and won\'t reset yet' : ' — it has cooled and can be reset') : 'not tripped'}. 95-96 is the NC control contact, 97-98 the NO alarm contact.`,
  menu: (c, app) => [{ label: 'Press RESET', run: () => app.resetOL(c) },
    { label: `Set FLA dial to ${c.FLA} A ${c.dialWhy || '(motor nameplate)'}`, repair: true, run: () => { const was = c.f.lowSetting; c.f.lowSetting = false; app.say(was ? `You turn the FLA dial from ${c.lowVal || 2.5} A to ${c.FLA} A ${c.dialWhy || 'to match the motor nameplate'}.` : `The dial was already at ${c.FLA} A.`); } }],
  part: 'overload relay', cost: 120,
};

/* ---------------- Terminal strip ---------------- */
TYPES.tb = {
  size: (c) => ({ w: c.blocks.length * 32, h: 90 }),
  terms(c) {
    const t = [];
    c.blocks.forEach((b, i) => { t.push([b + 'a', 16 + i * 32, 0, 'up']); t.push([b + 'b', 16 + i * 32, 90, 'down']); });
    return t;
  },
  init() { },
  elements(c, E) { c.blocks.forEach(b => E.push({ k: 'S', a: P(c, b + 'a'), b: P(c, b + 'b') })); },
  ohms(c, E) { this.elements(c, E); },
  render(c, g) {
    c.blocks.forEach((b, i) => {
      const pow = /^T\d$/.test(b), zero = b === '0' || b === '0V';
      el('rect', { x: i * 32 + 1, y: 0, width: 30, height: 90, rx: 2, fill: pow ? '#9e9e9e' : zero ? '#e3f2fd' : '#e0d6c2', stroke: '#555' }, g);
      el('rect', { x: i * 32 + 4, y: 36, width: 24, height: 18, fill: '#fff', stroke: '#888' }, g);
      txt(g, i * 32 + 16, 49, b, 'tiny-dark');
    });
    txt(g, c.blocks.length * 32 + 10, 50, c.label, 'plbl', { 'text-anchor': 'start' });
  },
  inspect: (c) => `${c.label}: feed-through terminal blocks. Top screw = panel side, bottom screw = field side. Each block connects its top and bottom screws internally.`,
};

/* ---------------- Ground bar ---------------- */
TYPES.gnd = {
  size: () => ({ w: 130, h: 34 }),
  terms: () => [['G1', 16, 0, 'up'], ['G2', 48, 0, 'up'], ['G3', 80, 0, 'up'], ['G4', 112, 0, 'up']],
  init() { },
  elements(c, E) { ['G1', 'G2', 'G3', 'G4'].forEach(t => E.push({ k: 'S', a: P(c, t), b: 'GND' })); },
  ohms(c, E) { this.elements(c, E); },
  render(c, g) {
    el('rect', { x: 0, y: 6, width: 130, height: 22, rx: 3, fill: '#c9a227', stroke: '#6d5500' }, g);
    txt(g, 65, 50, 'GROUND BAR', 'plbl');
    el('path', { d: 'M55 56 h20 M58 61 h14 M62 66 h6', stroke: '#2e7d32', 'stroke-width': 2 }, g);
  },
  inspect: () => 'Equipment ground bar, bonded to the enclosure and the building grounding system. Handy as a reference point for voltage-to-ground checks.',
};

/* ---------------- Pushbutton (door) ---------------- */
TYPES.pb = {
  size: () => ({ w: 120, h: 200 }),
  terms: (c) => c.t2 ? [[c.t[0], 22, 160, 'down'], [c.t[1], 46, 160, 'down'], [c.t2[0], 74, 160, 'down'], [c.t2[1], 98, 160, 'down']]
    : [[c.t[0], 35, 160, 'down'], [c.t[1], 85, 160, 'down']],
  init(c) { c.pressed = false; },
  closed2(c) {
    if (c.f.open2) return false;
    if (c.f.welded2) return true;
    const p = c.pressed || !!c.f.stuck;
    return c.kind === 'NC' ? !p : p;
  },
  closed(c) {
    if (c.f.open) return false;
    if (c.f.welded) return true;
    const p = c.pressed || !!c.f.stuck;
    return c.kind === 'NC' ? !p : p;
  },
  elements(c, E) {
    if (this.closed(c)) E.push({ k: 'S', a: P(c, c.t[0]), b: P(c, c.t[1]) });
    if (c.t2 && this.closed2(c)) E.push({ k: 'S', a: P(c, c.t2[0]), b: P(c, c.t2[1]) });
  },
  ohms(c, E) {
    if (this.closed(c)) E.push({ k: 'R', a: P(c, c.t[0]), b: P(c, c.t[1]), r: 0.1 });
    if (c.t2 && this.closed2(c)) E.push({ k: 'R', a: P(c, c.t2[0]), b: P(c, c.t2[1]), r: 0.1 });
  },
  render(c, g, app) {
    el('rect', { x: 18, y: 8, width: 84, height: 20, rx: 2, fill: '#212121' }, g);
    txt(g, 60, 22, c.legend, 'clbl tiny');
    const b = el('g', { class: 'clickable pbtn', transform: 'translate(60,72)' }, g);
    if (c.estop) {
      el('circle', { r: 40, fill: '#ffd600', stroke: '#9e8600' }, b);
      c._cap = el('circle', { r: 30, fill: '#d50000', stroke: '#6a0000', 'stroke-width': 3 }, b);
    } else {
      el('circle', { r: 30, fill: '#9e9e9e', stroke: '#424242' }, b);
      c._cap = el('circle', { r: 23, fill: c.color, stroke: '#00000066', 'stroke-width': 3 }, b);
    }
    c._capg = b;
    const down = (e) => { e.stopPropagation(); e.preventDefault(); if (c.estop) app.toggleEstop(c); else app.pressPB(c, true); };
    const up = () => { if (!c.estop && c.pressed) app.pressPB(c, false); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    el('rect', { x: 16, y: 122, width: 88, height: 46, rx: 4, fill: '#cfd8dc', stroke: '#607d8b' }, g);
    txt(g, 60, 134, (c.kind === 'NC' ? 'NC' : 'NO') + (c.t2 ? ' ×2 (dual channel)' : ' contact'), 'tiny-dark');
  },
  refresh(c) {
    const p = c.pressed || c.f.stuck;
    c._cap.setAttribute('transform', p ? 'scale(0.86)' : '');
    c._cap.setAttribute('filter', p ? 'brightness(0.7)' : '');
  },
  inspect: (c) => `${c.legend} pushbutton with ${c.kind === 'NC' ? 'normally-closed' : 'normally-open'} contact block${c.t2 ? 's' : ''} (${c.t.join('-')}${c.t2 ? ' and ' + c.t2.join('-') : ''}). ` +
    (c.f.stuck ? 'The button is STUCK IN — the guard ring is bent and is holding the button down. ' : '') + (c.estop ? `The mushroom head is currently ${c.pressed ? 'PUSHED IN (stop) — twist to release' : 'pulled out (run position)'}.` : `It is currently ${c.pressed ? 'pressed' : 'released'}.`) +
    ' The contact block looks normal from the outside.',
  menu: (c, app) => c.estop ? [{ label: c.pressed ? 'Twist to release E-stop' : 'Push E-stop', run: () => app.toggleEstop(c) }] : [],
  part: 'pushbutton & contact block', cost: 46,
};

/* ---------------- Pilot light ---------------- */
TYPES.pilot = {
  size: () => ({ w: 120, h: 200 }),
  terms: () => [['X1', 35, 160, 'down'], ['X2', 85, 160, 'down']],
  init(c) { c.lit = false; },
  elements(c, E) { if (!c.f.burned) E.push({ k: 'R', a: P(c, 'X1'), b: P(c, 'X2'), r: c.volts === 24 ? 960 : 2400 }); },
  ohms(c, E) { if (!c.f.burned) E.push({ k: 'R', a: P(c, 'X1'), b: P(c, 'X2'), r: c.volts === 24 ? 380 : 1250 }); },
  settle(c, s) {
    const v = c.volts === 24 ? Math.abs(s.vdc(P(c, 'X1'), P(c, 'X2'))) : s.vac(P(c, 'X1'), P(c, 'X2'));
    const lit = !c.f.burned && v > 0.6 * c.volts;
    if (lit !== c.lit) { c.lit = lit; return true; }
    return false;
  },
  render(c, g) {
    el('rect', { x: 18, y: 8, width: 84, height: 20, rx: 2, fill: '#212121' }, g);
    txt(g, 60, 22, c.legend, 'clbl tiny');
    el('circle', { cx: 60, cy: 72, r: 30, fill: '#9e9e9e', stroke: '#424242' }, g);
    c._glow = el('circle', { cx: 60, cy: 72, r: 38, fill: c.color, opacity: 0, filter: 'url(#glow)' }, g);
    c._lens = el('circle', { cx: 60, cy: 72, r: 22, fill: c.color, stroke: '#00000055', 'stroke-width': 2 }, g);
    el('circle', { cx: 52, cy: 64, r: 6, fill: '#ffffff55' }, g);
    el('rect', { x: 16, y: 122, width: 88, height: 46, rx: 4, fill: '#cfd8dc', stroke: '#607d8b' }, g);
    txt(g, 60, 134, `${c.volts}V LED lamp`, 'tiny-dark');
  },
  refresh(c) {
    c._lens.setAttribute('opacity', c.lit ? 1 : 0.32);
    c._glow.setAttribute('opacity', c.lit ? 0.6 : 0);
  },
  inspect: (c) => `${c.legend} pilot light (${c.volts} V LED). It is currently ${c.lit ? 'LIT' : 'dark'}.`,
  part: 'lamp module', cost: 22,
};

/* ---------------- 3-phase motor ---------------- */
TYPES.motor = {
  size: () => ({ w: 180, h: 130 }),
  terms: (c) => c.ptc ? [['T1', 40, 0, 'up'], ['T2', 72, 0, 'up'], ['T3', 104, 0, 'up'], ['P1', 136, 0, 'up'], ['P2', 166, 0, 'up']] : [['T1', 50, 0, 'up'], ['T2', 90, 0, 'up'], ['T3', 130, 0, 'up']],
  init(c) { c.temp = 0; c.state = 'off'; c.I = [0, 0, 0]; c.rot = 0; c.shake = 0; c.dir = 1; c.speed = 0; },
  elements(c, E) {
    for (let i = 1; i <= 3; i++) if (!c.f['open' + i]) E.push({ k: 'R', a: P(c, 'T' + i), b: P(c, '_n'), r: c.f.lowV ? 12 : 35 });
    if (c.f.gnd1) E.push({ k: 'R', a: P(c, 'T1'), b: 'GND', r: 0.5 });
    if (c.f.wet) E.push({ k: 'R', a: P(c, '_n'), b: 'GND', r: 3e5 });
    if (c.ptc && !c.f.ptcOpen) E.push({ k: 'R', a: P(c, 'P1'), b: P(c, 'P2'), r: c.temp > 0.9 ? 4500 : 150 });
  },
  ohms(c, E) {
    if (c.ptc && !c.f.ptcOpen) E.push({ k: 'R', a: P(c, 'P1'), b: P(c, 'P2'), r: c.temp > 0.9 ? 4500 : 150 });
    if (c.f.wet) E.push({ k: 'R', a: P(c, '_n'), b: 'GND', r: 3e5 });
    for (let i = 1; i <= 3; i++) if (!c.f['open' + i]) E.push({ k: 'R', a: P(c, 'T' + i), b: P(c, '_n'), r: 1.05 + i * 0.02 });
    if (c.f.gnd1) E.push({ k: 'R', a: P(c, 'T1'), b: 'GND', r: 0.5 });
  },
  settle(c, s) {
    const w = [1, 2, 3].map(i => s.vac(P(c, 'T' + i), P(c, '_n')));
    const ld = c.load && s.c[c.load];
    const jam = ld && ld.f.jam;
    const iph = [1, 2, 3].map((i, k) => c.f['open' + i] ? 0 : w[k] / 35);
    const live = iph.filter(x => x > 3).length;
    let st = 'off';
    if (c.vfd) {
      const mx = Math.max(...w), mn = Math.min(...w.map((x, k) => c.f['open' + (k + 1)] ? 0 : x));
      if (mx > 20 && mn > 0.8 * mx && !jam) st = 'run'; else if (mx > 20) st = 'hum';
      c.speed = st === 'run' ? Math.min(1, mx / 277) : 0;
    } else {
      if (live === 3 && w.every(x => x > 220) && !jam) st = 'run';
      else if (live >= 2) st = 'hum';
      c.speed = st === 'run' ? 1 : 0;
    }
    if (st === 'run') {
      const ph = (i) => { const a = s.ac.v(P(c, 'T' + i)), n = s.ac.v(P(c, '_n')); return Math.atan2(a[1] - n[1], a[0] - n[0]); };
      c.dir = Math.sin(ph(1) - ph(2)) >= 0 ? 1 : -1;
    }
    c.state = st;
    if (c.vfd && st === 'hum') { c.I = iph.map(x => x * 2); return false; }
    const lf = ld && ld.loadFactor !== undefined ? ld.loadFactor : 1;
    c.I = st === 'run' ? [0.86, 0.87, 0.85].map(k => c.FLA * k * lf * (c.f.bearing ? 2.65 : c.f.lowV ? 2.9 : 1)) : st === 'hum' ? iph.map(x => x * 6.6) : [0, 0, 0];
    return false;
  },
  update(c, s, dt) {
    if (c.f.wet && c.state === 'run') { c.f.gnd1 = true; s.event('💥 The wet motor winding flashed over to the frame! Running a motor with failed insulation destroys it.'); }
    if (c.state === 'run') c.rot = (c.rot + dt * 900 * c.dir * (c.speed || 1)) % 360;
    c.temp = Math.max(0, Math.min(1.2, c.temp + dt * (c.state === 'run' ? (c.f.hot ? 1 / 18 : -1 / 60) : -1 / 25)));
    c.shake = c.state === 'hum' ? (c.shake + 1) % 4 : 0;
  },
  render(c, g) {
    c._body = el('g', {}, g);
    const b = c._body;
    el('rect', { x: 20, y: 12, width: 140, height: 26, rx: 3, fill: '#546e7a', stroke: '#263238' }, b);
    el('rect', { x: 0, y: 38, width: 150, height: 82, rx: 10, fill: '#1e88e5', stroke: '#0d47a1', 'stroke-width': 2 }, b);
    for (let i = 0; i < 6; i++) el('line', { x1: 10, y1: 48 + i * 12, x2: 140, y2: 48 + i * 12, stroke: '#1565c0', 'stroke-width': 3 }, b);
    el('rect', { x: 150, y: 72, width: 28, height: 12, fill: '#90a4ae' }, b);
    c._fan = el('g', { transform: 'translate(164,78)' }, b);
    for (let a = 0; a < 360; a += 90) el('rect', { x: -2, y: -16, width: 4, height: 16, fill: '#455a64', transform: `rotate(${a})` }, c._fan);
    el('rect', { x: 36, y: 86, width: 60, height: 22, fill: '#eceff1' }, b);
    txt(b, 66, 96, `${c.hp} HP 480V 3Φ`, 'tiny-dark');
    txt(b, 66, 105, `FLA ${c.FLA} A`, 'tiny-dark');
    txt(g, 90, 150, c.label, 'plbl');
    c._hum = txt(g, 90, 166, '', 'warn-txt');
  },
  refresh(c) {
    c._fan.setAttribute('transform', `translate(164,78) rotate(${c.rot})`);
    c._body.setAttribute('transform', c.state === 'hum' ? `translate(${[0, 1.5, 0, -1.5][c.shake]},0)` : '');
    c._hum.textContent = c.state === 'hum' ? '♪ loud hum — not turning' : c.state === 'run' ? (c.dir > 0 ? 'running ⟳ forward' : 'running ⟲ REVERSE') : '';
  },
  inspect: (c) => `${c.label}: ${c.hp} HP, 480 V, 3-phase, FLA ${c.FLA} A, wye-connected. ` +
    (c.state === 'run' ? 'It is running smoothly.' : c.state === 'hum' ? 'It is humming loudly and vibrating but the shaft is not turning!' : 'It is stopped.') +
    (c.state === 'run' ? ` Shaft rotation: ${c.dir > 0 ? 'clockwise (forward)' : 'COUNTER-clockwise (reverse)'}.` : '') +
    (c.f.lowV ? ' The terminal box is wired for the LOW-voltage (240 V) connection — T4-T7, T5-T8, T6-T9 are paralleled. On 480 V that\'s badly overvolting the windings, and the frame is very hot.' : ' Leads are connected for 480 V (high voltage).') +
    (c.f.hot ? ' The fan cover is packed solid with cardboard and plastic wrap — no cooling air, and the frame is scorching.' : '') +
    (c.ptc ? ' P1-P2 are the PTC thermistor leads (≈150 Ω cold, kΩ when overheated).' : '') +
    (c.f.wet ? ' The motor sat in floodwater last week — there is still moisture in the terminal box.' : '') +
    (c.f.bearing ? ' The drive-end bearing is growling and the motor frame is too hot to keep your hand on.' : '') +
    ' The terminal box leads are labeled T1, T2, T3.',
  part: 'motor', cost: 950,
};

/* ---------------- Conveyor (mechanical load) ---------------- */
TYPES.conveyor = {
  size: (c) => ({ w: c.w || 300, h: 140 }),
  terms: () => [],
  init(c) { c.off = 0; c.box = c.boxes ? 0.05 : -1; },
  elements() { }, ohms() { },
  update(c, s, dt) {
    const m = s.c[c.motor];
    c.dir = m ? m.dir : 1;
    const want = m && m.state === 'run' && !c.f.slip ? 1 : 0;
    c.vel = (c.vel || 0) + Math.sign(want - (c.vel || 0)) * Math.min(Math.abs(want - (c.vel || 0)), dt / 1.2);
    if (m && m.state === 'run' && !c.f.slip) {
      const v = (m.speed || 1) * (m.dir || 1);
      c.off = (c.off + dt * 60 * v + 400) % 40;
      if (c.box >= 0) { c.box = Math.max(0, c.box + dt * 0.1 * v); if (c.box > 1.02) { c.box = 0; s.event('A carton went off the end of the conveyor'); } }
    }
  },
  render(c, g, app) {
    const w = c.w || 300;
    el('rect', { x: 10, y: 96, width: 8, height: 40, fill: '#616161' }, g);
    el('rect', { x: w - 18, y: 96, width: 8, height: 40, fill: '#616161' }, g);
    el('rect', { x: 0, y: 60, width: w, height: 36, rx: 18, fill: '#263238' }, g);
    c._belt = el('line', { x1: 18, y1: 62, x2: w - 18, y2: 62, stroke: '#90a4ae', 'stroke-width': 3, 'stroke-dasharray': '14 26' }, g);
    c._rollers = [];
    for (const x of [18, w - 18]) {
      const r = el('g', { transform: `translate(${x},78)` }, g);
      el('circle', { r: 15, fill: '#78909c', stroke: '#37474f' }, r);
      el('line', { x1: -13, y1: 0, x2: 13, y2: 0, stroke: '#37474f', 'stroke-width': 2 }, r);
      el('line', { x1: 0, y1: -13, x2: 0, y2: 13, stroke: '#37474f', 'stroke-width': 2 }, r);
      c._rollers.push([r, x]);
    }
    c._jam = el('g', { visibility: 'hidden' }, g);
    el('polygon', { points: `${w * 0.45},60 ${w * 0.45 + 40},52 ${w * 0.45 + 52},78 ${w * 0.45 + 6},92`, fill: '#a1887f', stroke: '#4e342e', 'stroke-width': 2 }, c._jam);
    txt(c._jam, w * 0.45 + 26, 46, 'jammed carton', 'warn-txt');
    c._boxg = el('g', { class: 'clickable' }, g);
    el('rect', { x: -20, y: -36, width: 40, height: 36, fill: '#c8a165', stroke: '#6d4c41', 'stroke-width': 2 }, c._boxg);
    el('line', { x1: -20, y1: -24, x2: 20, y2: -24, stroke: '#6d4c41' }, c._boxg);
    txt(g, w / 2, 134, c.label, 'plbl');
    c._arrow = txt(g, w / 2, 40, '', 'warn-txt');
  },
  refresh(c) {
    const w = c.w || 300;
    c._belt.setAttribute('stroke-dashoffset', -c.off);
    c._rollers.forEach(([r, x]) => r.setAttribute('transform', `translate(${x},78) rotate(${c.off * 9})`));
    c._jam.setAttribute('visibility', c.f.jam ? 'visible' : 'hidden');
    c._arrow.textContent = c.dir < 0 ? '◀◀ belt running BACKWARDS' : '';
    if (c.box >= 0) { c._boxg.setAttribute('visibility', 'visible'); c._boxg.setAttribute('transform', `translate(${30 + c.box * (w - 60)},60)`); }
    else c._boxg.setAttribute('visibility', 'hidden');
  },
  inspect: (c) => c.f.slip ? 'The belt is slack and the drive pulley is glazed. The motor and pulley spin but the BELT ISN\'T MOVING — it\'s slipping.' : c.f.jam ? 'A crushed carton is wedged between the belt and the side guard. The belt cannot move. (Mechanical work — lock out first!)'
    : `Belt, rollers and guards look normal. ${c.box >= 0 ? `A carton is on the belt${c.box > 0.75 ? ' at the discharge end' : ''}.` : ''}`,
  menu(c, app) {
    const m = [];
    if (c.f.slip) m.push({ label: 'Re-tension the belt & clean the drive pulley', repair: true, run: () => { c.f.slip = false; app.say('You clean the glazed drive pulley and re-tension the belt. It grips now.'); } });
    if (c.f.jam) m.push({ label: 'Clear the jammed carton', repair: true, run: () => { c.f.jam = false; app.say('You pull the crushed carton out from under the guard. The belt turns freely by hand now.'); } });
    if (c.boxes) m.push({ label: 'Remove carton at end / load new carton', run: () => { c.box = 0; app.say('Carton removed; a new carton is placed at the infeed.'); } });
    return m;
  },
};

/* ---------------- 24 VDC power supply ---------------- */
TYPES.psu = {
  size: () => ({ w: 110, h: 170 }),
  terms: () => [['L', 30, 0, 'up'], ['N', 80, 0, 'up'], ['+V', 30, 170, 'down'], ['-V', 80, 170, 'down']],
  init(c) { c.on = false; },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 3000 });
    if (c.on) { E.push({ k: 'V', a: P(c, '_o'), b: P(c, '-V'), dc: 24.1 }); E.push({ k: 'R', a: P(c, '_o'), b: P(c, '+V'), r: 0.05 }); }
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'L'), b: P(c, 'N'), r: 340 }); E.push({ k: 'R', a: P(c, '+V'), b: P(c, '-V'), r: 1500 }); },
  settle(c, s) {
    const on = !c.f.dead && s.vac(P(c, 'L'), P(c, 'N')) > 85;
    if (on !== c.on) { c.on = on; return true; }
    return false;
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 110, height: 170, rx: 5, fill: '#cfd8dc', stroke: '#546e7a' }, g);
    for (let i = 0; i < 7; i++) el('rect', { x: 14 + i * 12, y: 26, width: 6, height: 40, fill: '#90a4ae' }, g);
    txt(g, 55, 80, c.label, 'tiny-dark');
    txt(g, 55, 88, '24 VDC 5A', 'tiny-dark');
    txt(g, 55, 102, 'IN 100-240VAC', 'tiny-dark');
    c._led = el('circle', { cx: 40, cy: 126, r: 6, fill: '#1b5e20' }, g);
    txt(g, 70, 130, 'DC OK', 'tiny-dark');
  },
  refresh(c) { c._led.setAttribute('fill', c.on ? '#00e676' : '#1b5e20'); },
  inspect: (c) => `${c.label}: 120 VAC in (L-N), 24 VDC out (+V/-V). The DC OK LED is ${c.on ? 'ON' : 'OFF'}.`,
  part: 'power supply', cost: 185,
};

/* ---------------- PLC ---------------- */
const PLCLogic = {
  ev(n, tags) {
    switch (n.t) {
      case 'no': return !!tags[n.tag];
      case 'nc': return !tags[n.tag];
      case 'ser': return n.items.every(x => this.ev(x, tags));
      case 'par': return n.items.some(x => this.ev(x, tags));
      case 'cmp': { const a = +tags[n.tag] || 0; return n.op === '>=' ? a >= n.v : n.op === '<' ? a < n.v : n.op === '>' ? a > n.v : a <= n.v; }
    }
    return false;
  },
  scan(prog, tags, timers, forces) {
    const fk = forces ? Object.keys(forces) : [];
    for (const k of fk) if (/^I/.test(k)) tags[k] = forces[k];
    for (const r of prog) {
      const v = this.ev(r.logic, tags);
      if (r.out.t === 'coil') tags[r.out.tag] = v;
      else if (r.out.t === 'ton') {
        const tm = timers[r.out.tag] || (timers[r.out.tag] = { acc: 0 });
        tm.en = v; if (!v) tm.acc = 0;
        tags[r.out.tag + '.EN'] = v;
        tags[r.out.tag + '.DN'] = v && tm.acc >= r.out.pre;
      } else if (r.out.t === 'ctu') {
        if (v && !tags[r.out.tag + '.CU']) tags[r.out.tag + '.ACC'] = (tags[r.out.tag + '.ACC'] || 0) + 1;
        tags[r.out.tag + '.CU'] = v;
      }
    }
    for (const k of fk) if (!/^I/.test(k)) tags[k] = forces[k];
  },
  tick(prog, timers, dt) {
    for (const r of prog) if (r.out.t === 'ton') {
      const tm = timers[r.out.tag];
      if (tm && tm.en) tm.acc = Math.min(r.out.pre, tm.acc + dt);
    }
  },
};
const PLC_TOP = ['24V', '0V', 'M', 'I0', 'I1', 'I2', 'I3', 'I4', 'I5'];
const PLC_BOT = ['L+', 'Q0', 'Q1', 'Q2'];
TYPES.plc = {
  size: () => ({ w: 275, h: 170 }),
  terms: () => [...PLC_TOP.map((n, i) => [n, 18 + i * 30, 0, 'up']), ...PLC_BOT.map((n, i) => [n, 18 + i * 30, 170, 'down'])],
  init(c) { c.powered = false; c.inp = [0, 0, 0, 0, 0, 0]; c.out = [0, 0, 0]; c.tags = {}; c.timers = {}; },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, '24V'), b: P(c, '0V'), r: 240 });
    for (let i = 0; i < 6; i++) if (!c.f['inDead' + i]) E.push({ k: 'R', a: P(c, 'I' + i), b: P(c, 'M'), r: 4700 });
    for (let i = 0; i < 3; i++) if (c.powered && c.out[i] && !c.f['outDead' + i]) E.push({ k: 'S', a: P(c, 'L+'), b: P(c, 'Q' + i) });
  },
  ohms(c, E) {
    E.push({ k: 'R', a: P(c, '24V'), b: P(c, '0V'), r: 2200 });
    for (let i = 0; i < 6; i++) if (!c.f['inDead' + i]) E.push({ k: 'R', a: P(c, 'I' + i), b: P(c, 'M'), r: 4700 });
  },
  settle(c, s) {
    const pw = s.vdc(P(c, '24V'), P(c, '0V')) > 19;
    const inp = [0, 1, 2, 3, 4, 5].map(i => (pw && !c.f['inDead' + i] && s.vdc(P(c, 'I' + i), P(c, 'M')) > 15) ? 1 : 0);
    if (!pw) { c.tags = {}; c.timers = {}; }
    else {
      inp.forEach((v, i) => c.tags['I0.' + i] = !!v);
      PLCLogic.scan(c.program, c.tags, c.timers, c.forces);
    }
    const out = [0, 1, 2].map(i => (pw && c.tags['Q0.' + i]) ? 1 : 0);
    const changed = pw !== c.powered || out.some((v, i) => v !== c.out[i]);
    c.powered = pw; c.inp = inp; c.out = out;
    return changed;
  },
  update(c, s, dt) { if (c.powered) PLCLogic.tick(c.program, c.timers, dt); },
  render(c, g, app) {
    el('rect', { x: 0, y: 0, width: 275, height: 170, rx: 5, fill: '#37474f', stroke: '#1c262b' }, g);
    el('rect', { x: 6, y: 30, width: 263, height: 110, rx: 3, fill: '#455a64' }, g);
    txt(g, 60, 52, c.label, 'clbl big');
    txt(g, 60, 66, 'CPU 6DI/3DO 24VDC', 'clbl tiny');
    c._run = el('circle', { cx: 24, cy: 84, r: 5, fill: '#1b5e20' }, g); txt(g, 46, 88, 'RUN', 'clbl tiny');
    c._pwr = el('circle', { cx: 74, cy: 84, r: 5, fill: '#1b5e20' }, g); txt(g, 96, 88, 'PWR', 'clbl tiny');
    c._in = []; c._out = [];
    for (let i = 0; i < 6; i++) {
      const x = 18 + (i + 3) * 30;
      c._in.push(el('rect', { x: x - 6, y: 34, width: 12, height: 8, fill: '#33691e' }, g));
      txt(g, x, 54, 'I0.' + i, 'clbl tiny');
    }
    for (let i = 0; i < 3; i++) {
      const x = 18 + (i + 1) * 30;
      c._out.push(el('rect', { x: x - 6, y: 128, width: 12, height: 8, fill: '#33691e' }, g));
      txt(g, x, 122, 'Q0.' + i, 'clbl tiny');
    }
    const lap = el('g', { class: 'clickable', transform: 'translate(170,90)' }, g);
    el('rect', { x: 0, y: 0, width: 92, height: 22, rx: 3, fill: '#263238', stroke: '#90a4ae' }, lap);
    txt(lap, 46, 15, '💻 Go online', 'clbl tiny');
    lap.addEventListener('pointerdown', (e) => { e.stopPropagation(); app && app.showTab('plc'); });
  },
  refresh(c) {
    c._run.setAttribute('fill', c.powered ? '#00e676' : '#1b5e20');
    c._pwr.setAttribute('fill', c.powered ? '#00e676' : '#1b5e20');
    c._in.forEach((r, i) => r.setAttribute('fill', c.inp[i] ? '#76ff03' : '#33691e'));
    c._out.forEach((r, i) => r.setAttribute('fill', c.powered && c.tags['Q0.' + i] ? '#76ff03' : '#33691e'));
  },
  inspect: (c) => c.powered
    ? `${c.label}: RUN and PWR LEDs are ON. Input LEDs ON: ${c.inp.map((v, i) => v ? 'I0.' + i : null).filter(Boolean).join(', ') || 'none'}. Output LEDs ON: ${[0, 1, 2].filter(i => c.tags['Q0.' + i]).map(i => 'Q0.' + i).join(', ') || 'none'}. (Output LEDs show what the program is commanding.)`
    : `${c.label}: all LEDs are OFF — the PLC is not powered.`,
  menu: (c, app) => [{ label: 'Go online with laptop (view program)', run: () => app.showTab('plc') }],
  part: 'PLC CPU', cost: 820,
};

/* ---------------- Photo-eye (3-wire PNP) ---------------- */
TYPES.sensor = {
  size: () => ({ w: 70, h: 54 }),
  terms: () => [['BN', 12, 0, 'up'], ['BU', 35, 0, 'up'], ['BK', 58, 0, 'up']],
  init(c) { c.powered = false; c.det = false; },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BU'), r: 2400 });
    if (c.det) E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BK'), r: 2 });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BU'), r: 12000 }); },
  settle(c, s) {
    const pw = s.vdc(P(c, 'BN'), P(c, 'BU')) > 18;
    const conv = s.c[c.conv];
    const blocked = conv && conv.box >= 0.78 && conv.box <= 0.97;
    const det = pw && !c.f.dead && (blocked || !!c.f.dirty);
    const ch = pw !== c.powered || det !== c.det;
    c.powered = pw; c.det = det;
    return ch;
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 70, height: 34, rx: 4, fill: '#ffb300', stroke: '#6d4c00' }, g);
    el('circle', { cx: 35, cy: 34, r: 9, fill: '#263238', stroke: '#000' }, g);
    c._lens = el('circle', { cx: 35, cy: 34, r: 6, fill: '#b71c1c' }, g);
    c._pl = el('circle', { cx: 12, cy: 10, r: 4, fill: '#1b5e20' }, g);
    c._ol = el('circle', { cx: 58, cy: 10, r: 4, fill: '#5d4a00' }, g);
    txt(g, -6, 24, c.label, 'plbl', { 'text-anchor': 'end' });
    c._beam = el('line', { x1: 35, y1: 44, x2: 35, y2: c.beam || 120, stroke: '#ff1744', 'stroke-width': 2, 'stroke-dasharray': '4 4', opacity: 0 }, g);
    el('rect', { x: 25, y: (c.beam || 120), width: 20, height: 8, fill: '#e53935', stroke: '#7f0000' }, g);
  },
  refresh(c) {
    c._pl.setAttribute('fill', c.powered ? '#00e676' : '#1b5e20');
    c._ol.setAttribute('fill', c.det ? '#ffea00' : '#5d4a00');
    c._beam.setAttribute('opacity', c.powered ? 0.8 : 0);
    c._lens.setAttribute('fill', c.f.dirty ? '#8d6e63' : '#b71c1c');
  },
  inspect: (c) => `${c.label}: 3-wire PNP retro-reflective photo-eye (BN = +24V, BU = 0V, BK = output). Green power LED ${c.powered ? 'ON' : 'OFF'}, yellow output LED ${c.det ? 'ON (beam blocked)' : 'OFF (beam clear)'}. ` +
    (c.f.dirty ? 'Looking closely, the lens is caked with cardboard dust.' : 'The lens is clean and aimed at the reflector.'),
  menu(c, app) {
    return [{ label: 'Clean lens & check alignment', repair: true, run: () => { const was = c.f.dirty; c.f.dirty = false; app.say(was ? 'You wipe a thick layer of cardboard dust off the lens and re-aim it at the reflector.' : 'The lens was already clean; alignment is fine.'); } }];
  },
  part: 'photo-eye', cost: 135,
};
