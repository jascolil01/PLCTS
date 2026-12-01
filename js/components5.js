'use strict';
/* Batch 2 devices: ultrasonic level, flow switch, valve, pull-cord, encoder, VFD option card, thermocouple */

/* ---------------- Ultrasonic level transmitter (2-wire 4-20 mA) ---------------- */
TYPES.ust = {
  size: () => ({ w: 60, h: 46 }),
  terms: () => [['+', 18, 0, 'up'], ['-', 42, 0, 'up']],
  init(c) { c.R = 1e7; c.pct = 0; },
  reading(c, s) {
    const t = s.c[c.tank]; const lv = t ? t.level : 0;
    if (c.f.foam) return -1.5;
    if (c.f.echo) return 85;
    if (c.f.surge && t && t.flow > 0 && Math.random() < 0.25) return lv * 100 * 0.2;
    return lv * 100 * (c.f.span ? 0.5 : 1);
  },
  elements(c, E) { if (!c.f.dead) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: c.R }); },
  ohms() { },
  settle(c, s) {
    c.pct = this.reading(c, s);
    const mA = Math.max(3.6, 4 + 16 * Math.min(1.05, c.pct / 100));
    const R = Math.max(10, 24 / (mA / 1000) - 250);
    if (Math.abs(R - c.R) > 2) { c.R = R; return true; }
    return false;
  },
  render(c, g) {
    el('rect', { x: 10, y: 0, width: 40, height: 30, rx: 4, fill: '#eceff1', stroke: '#455a64' }, g);
    el('path', { d: 'M18 30 l-6 16 h36 l-6 -16', fill: '#90a4ae' }, g);
    c._d = txt(g, 30, 20, '', 'tiny-dark');
    txt(g, 30, 60, c.label, 'plbl');
  },
  refresh(c) { c._d.textContent = `${Math.round(c.pct)}%`; },
  inspect: (c) => `${c.label}: ultrasonic level transmitter on top of the tank, 2-wire 4-20 mA (0-100 % level). Its display reads ${Math.round(c.pct)} %.` +
    (c.f.foam ? ' The surface is covered in foam — the echo is lost, so it has gone to its 3.6 mA "lost echo" failsafe.' : '') +
    (c.f.echo ? ' It\'s aimed right at a ladder rung inside the tank — it\'s reading the rung, not the liquid.' : '') +
    (c.f.span ? ' Its setup shows "full" distance set for a tank twice this deep — every reading comes out half of actual.' : '') +
    (c.f.surge ? ' The inlet pipe splashes right under the transducer when the pump runs — the echo jumps around.' : ''),
  menu: (c, app) => [
    { label: 'Clean transducer face / knock down foam', repair: true, run: () => { const w = c.f.foam; c.f.foam = false; app.say(w ? 'You hose down the foam and wipe the transducer face. The echo locks back on.' : 'Nothing to clean.'); } },
    { label: 'Re-aim transducer / add stilling well', repair: true, run: () => { const w = c.f.echo || c.f.surge; c.f.echo = false; c.f.surge = false; app.say(w ? 'You re-aim the transducer clear of the ladder and inlet, inside a stilling well. The reading is steady.' : 'Mounting was already fine.'); } },
    { label: 'Set empty / full distances per the tag', repair: true, run: () => { const w = c.f.span; c.f.span = false; app.say(w ? 'You correct the empty and full distances to match the tank. Readings now match the sight glass.' : 'Span was already correct.'); } }],
  part: 'level transmitter', cost: 980,
};

/* ---------------- Capacitive point-level probe (3-wire PNP, low-level / dry-run) ---------------- */
TYPES.capx = Object.assign({}, TYPES.sens3, {
  sense(c, s) { if (c.f.buildup) return true; if (c.f.lowSens) return false; const t = s.c[c.tank]; return !!(t && t.level > (c.at || 0.1)); },
  settle(c, s) {
    const pw = s.vdc(P(c, 'BN'), P(c, 'BU')) > 18;
    const out = pw && !c.f.dead && this.sense(c, s);
    const ch = pw !== c.pw || out !== c.out;
    c.pw = pw; c.det = out; c.out = out;
    return ch;
  },
  render(c, g) { el('rect', { x: 0, y: 0, width: 60, height: 44, rx: 4, fill: '#7e57c2', stroke: '#311b92' }, g); c._pl = el('circle', { cx: 12, cy: 32, r: 4, fill: '#333' }, g); c._ol = el('circle', { cx: 48, cy: 32, r: 4, fill: '#333' }, g); txt(g, 30, 18, c.label, 'clbl tiny'); },
  inspect: (c) => `${c.label}: capacitive point-level probe through the tank wall near the bottom (dry-run protection). PNP output ON when it senses liquid. Power LED ${c.pw ? 'ON' : 'off'}, output LED ${c.out ? 'ON' : 'off'}.` +
    (c.f.lowSens ? ' Its sensitivity pot is turned all the way down.' : '') + (c.f.buildup ? ' The probe face is coated with sludge — it "sees" the coating as liquid.' : ''),
  menu: (c, app) => [
    { label: 'Adjust sensitivity (wet/dry calibration)', repair: true, run: () => { const w = c.f.lowSens; c.f.lowSens = false; app.say(w ? 'You calibrate the probe: LED on with liquid, off when dry.' : 'Sensitivity was already right.'); } },
    { label: 'Clean the probe face', repair: true, run: () => { const w = c.f.buildup; c.f.buildup = false; app.say(w ? 'You scrape the sludge off the probe face.' : 'The probe was clean.'); } }],
  part: 'capacitive probe', cost: 160,
});

/* ---------------- Paddle flow switch ---------------- */
TYPES.flowsw = {
  size: () => ({ w: 56, h: 50 }),
  terms: () => [['1', 14, 0, 'up'], ['2', 42, 0, 'up']],
  init(c) { c.closed = false; },
  elements(c, E) { if (c.closed) E.push({ k: 'S', a: P(c, '1'), b: P(c, '2') }); },
  ohms(c, E) { if (c.closed) E.push({ k: 'R', a: P(c, '1'), b: P(c, '2'), r: 0.2 }); },
  settle(c, s) { const t = s.c[c.tank]; const cl = !c.f.paddle && !!t && t.flow > 0.5; if (cl !== c.closed) { c.closed = cl; return true; } return false; },
  render(c, g) { el('rect', { x: 0, y: 30, width: 56, height: 14, fill: '#78909c' }, g); el('rect', { x: 14, y: 4, width: 28, height: 26, rx: 3, fill: '#1565c0' }, g); c._p = el('line', { x1: 28, y1: 37, x2: 28, y2: 48, stroke: '#fdd835', 'stroke-width': 3 }, g); txt(g, 28, 60, c.label, 'plbl'); },
  refresh(c) { c._p.setAttribute('transform', c.closed ? 'rotate(-50 28 37)' : ''); },
  inspect: (c) => `${c.label}: paddle flow switch on the discharge line. NO contact closes with flow. Contact ${c.closed ? 'CLOSED' : 'OPEN'}.` + (c.f.paddle ? ' When you pull it, the paddle blade has broken off.' : ''),
  part: 'flow switch', cost: 175,
};

/* ---------------- Manual discharge valve ---------------- */
TYPES.mvalve = {
  size: () => ({ w: 40, h: 40 }), terms: () => [], init() { }, elements() { }, ohms() { },
  render(c, g) { el('path', { d: 'M0 10 L40 30 L40 10 L0 30 Z', fill: '#90a4ae', stroke: '#37474f' }, g); c._h = el('rect', { x: 14, y: -8, width: 12, height: 18, fill: '#d32f2f' }, g); txt(g, 20, 50, c.label, 'plbl'); },
  refresh(c) { c._h.setAttribute('transform', c.f.closed ? 'rotate(90 20 10)' : ''); },
  inspect: (c) => `${c.label}: manual discharge isolation valve. Handle is ${c.f.closed ? 'ACROSS the pipe — CLOSED' : 'in line with the pipe — open'}.`,
  menu: (c, app) => [{ label: 'Open the discharge valve', run: () => { const w = c.f.closed; c.f.closed = false; app.stats.repairs++; app.stats.lastRepair = app.sim.t; app.say(w ? 'You open the discharge valve.' : 'It was already open.'); } }],
};

/* ---------------- Pull-cord (rope) emergency stop switch ---------------- */
TYPES.ropesw = {
  size: () => ({ w: 120, h: 50 }),
  terms: () => [['11', 18, 0, 'up'], ['12', 46, 0, 'up'], ['21', 74, 0, 'up'], ['22', 102, 0, 'up']],
  init(c) { c.tripped = !!c.startTripped; },
  ok(c) { return !c.tripped && !c.f.slack; },
  elements(c, E) {
    if (this.ok(c) && !c.f.open1) E.push({ k: 'S', a: P(c, '11'), b: P(c, '12') });
    if (this.ok(c) && !c.f.open2) E.push({ k: 'S', a: P(c, '21'), b: P(c, '22') });
  },
  ohms(c, E) {
    if (this.ok(c) && !c.f.open1) E.push({ k: 'R', a: P(c, '11'), b: P(c, '12'), r: 0.2 });
    if (this.ok(c) && !c.f.open2) E.push({ k: 'R', a: P(c, '21'), b: P(c, '22'), r: 0.2 });
  },
  render(c, g) {
    el('rect', { x: 0, y: 14, width: 34, height: 36, rx: 3, fill: '#fdd835', stroke: '#6d5d00' }, g);
    c._knob = el('circle', { cx: 17, cy: 28, r: 6, fill: '#1565c0' }, g);
    c._flag = txt(g, 17, 46, '', 'tiny-dark');
    c._rope = el('path', { d: 'M34 30 L120 30', stroke: '#e53935', 'stroke-width': 3, fill: 'none' }, g);
    txt(g, 80, 46, c.label + ' pull-cord', 'plbl');
  },
  refresh(c) { c._flag.textContent = c.tripped ? 'TRIP' : 'OK'; c._rope.setAttribute('d', c.f.slack ? 'M34 30 Q77 48 120 30' : 'M34 30 L120 30'); },
  inspect: (c) => `${c.label}: conveyor pull-cord emergency stop, two NC safety channels (11-12, 21-22). It latches when the cord is pulled (or goes slack) and must be reset with the blue knob. Status: ${c.tripped ? 'TRIPPED (latched)' : 'reset'}.` + (c.f.slack ? ' The cord is sagging badly — a tensioner turnbuckle has backed off, so the switch sees a "broken cord" and stays tripped.' : ''),
  menu: (c, app) => [
    { label: 'Pull the cord', run: () => { c.tripped = true; app.addLog('Pull-cord pulled'); } },
    { label: 'Reset the blue knob', run: () => { if (c.f.slack) { c.tripped = true; app.say('You twist the reset knob — it springs right back to TRIP. The cord is slack.'); return; } c.tripped = false; app.addLog('Pull-cord reset'); } },
    { label: 'Re-tension the cord to the green zone', repair: true, run: () => { const w = c.f.slack; c.f.slack = false; app.say(w ? 'You take up the turnbuckle until the tension indicator sits in the green zone.' : 'Tension was already correct.'); } }],
  part: 'pull-cord switch', cost: 340,
};

/* ---------------- Incremental encoder (HTL, A/B) ---------------- */
TYPES.enc = {
  size: () => ({ w: 76, h: 42 }),
  terms: () => [['+', 12, 0, 'up'], ['0V', 30, 0, 'up'], ['A', 48, 0, 'up'], ['B', 66, 0, 'up']],
  init(c) { c.pw = false; c.turning = false; },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, '+'), b: P(c, '0V'), r: 2400 });
    // a square wave averages ~half the supply on a DMM's DC range
    const on = c.pw && c.turning;
    if (!c.f.deadA) E.push({ k: 'R', a: on ? P(c, '+') : P(c, '0V'), b: P(c, 'A'), r: on ? 2400 : 50 });
    E.push({ k: 'R', a: on ? P(c, '+') : P(c, '0V'), b: P(c, 'B'), r: on ? 2400 : 50 });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, '+'), b: P(c, '0V'), r: 9000 }); },
  settle(c, s) {
    const pw = s.vdc(P(c, '+'), P(c, '0V')) > 15;
    const m = s.c[c.motor];
    const turning = pw && !c.f.coupling && m && m.state === 'run';
    const ch = pw !== c.pw || turning !== c.turning;
    c.pw = pw; c.turning = turning;
    return ch;
  },
  render(c, g) { el('rect', { x: 0, y: 0, width: 76, height: 42, rx: 6, fill: '#263238', stroke: '#90a4ae' }, g); txt(g, 38, 28, c.label, 'clbl tiny'); },
  inspect: (c) => `${c.label}: 1024 PPR incremental encoder on the motor\'s rear shaft (HTL, 24 V). Channels A and B are 90° apart; B leading A means reverse.` +
    (c.f.coupling ? ' The flexible coupling to the motor shaft has a cracked hub — the motor turns but the encoder shaft doesn\'t.' : '') +
    (c.f.swapAB ? ' At the option card, the white (A) and brown (B) wires are landed opposite to the print.' : '') +
    (c.f.noShield ? ' The cable shield is cut back and not landed anywhere at the drive end.' : ''),
  menu: (c, app) => [
    { label: 'Swap the A and B wires at the option card', repair: true, run: () => { c.f.swapAB = !c.f.swapAB; app.say('You swap the encoder A and B wires on the option card terminals.'); } },
    { label: 'Replace the encoder coupling', repair: true, run: () => { const w = c.f.coupling; c.f.coupling = false; app.say(w ? 'You replace the cracked coupling hub. The encoder turns with the motor again.' : 'The coupling was fine.'); } },
    { label: 'Land the cable shield on the drive\'s shield clamp', repair: true, run: () => { const w = c.f.noShield; c.f.noShield = false; app.say(w ? 'You terminate the encoder cable shield under the drive\'s EMC clamp (one end only).' : 'The shield was already landed.'); } }],
  part: 'encoder', cost: 520,
};

/* ---------------- VFD option card: encoder input + motor PTC input ---------------- */
TYPES.vopt = {
  size: () => ({ w: 150, h: 90 }),
  terms: () => [['ENC+', 15, 90, 'down'], ['ENC0', 39, 90, 'down'], ['A', 63, 90, 'down'], ['B', 87, 90, 'down'], ['PTC1', 111, 90, 'down'], ['PTC2', 135, 90, 'down']],
  init(c) { c.chk = 0; },
  elements(c, E, s) {
    const v = s && s.c[c.vfd];
    E.push({ k: 'S', a: P(c, 'ENC0'), b: 'GND' });
    if (v && v.bus) { E.push({ k: 'V', a: P(c, '_e'), b: P(c, 'ENC0'), dc: 24 }); E.push({ k: 'R', a: P(c, '_e'), b: P(c, 'ENC+'), r: 10 }); }
    E.push({ k: 'R', a: P(c, 'A'), b: P(c, 'ENC0'), r: 2200 }); E.push({ k: 'R', a: P(c, 'B'), b: P(c, 'ENC0'), r: 2200 });
  },
  ohms(c, E) { E.push({ k: 'S', a: P(c, 'ENC0'), b: 'GND' }); },
  render(c, g) { el('rect', { x: 0, y: 0, width: 150, height: 90, rx: 4, fill: '#37474f', stroke: '#90a4ae' }, g); txt(g, 75, 30, c.label, 'clbl'); txt(g, 75, 46, 'ENCODER + PTC CARD', 'clbl tiny'); },
  inspect: (c) => `${c.label}: drive option card. ENC+/ENC0 supply the encoder (24 V), A/B are the encoder inputs, PTC1-PTC2 monitor the motor thermistor (trip above ~3 kΩ).`,
  part: 'option card', cost: 310,
};

/* ---------------- Thermocouple (type J) ---------------- */
TYPES.tc = {
  size: () => ({ w: 50, h: 30 }),
  terms: () => [['+', 12, 0, 'up'], ['-', 38, 0, 'up']],
  init() { },
  elements(c, E, s) {
    if (c.f.open && !(s && s.cal && s.cal.id === c.id)) return;
    const p = s && s.c[c.press]; let T = p ? p.T : 25;
    if (s && s.cal && s.cal.id === c.id) T = s.cal.val;
    const v = 0.0517e-3 * (T - 25) * (c.f.reversed ? -1 : 1);
    E.push({ k: 'V', a: P(c, '_v'), b: P(c, '-'), dc: v }); E.push({ k: 'R', a: P(c, '_v'), b: P(c, '+'), r: 8 });
  },
  ohms(c, E) { if (!c.f.open) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 8 }); },
  render(c, g) { el('rect', { x: 0, y: 0, width: 50, height: 30, rx: 4, fill: '#ffeb3b', stroke: '#6d5d00' }, g); txt(g, 25, 20, c.label, 'tiny-dark'); },
  inspect: (c) => `${c.label}: type J thermocouple (white + / red –) in the die, used as the high-limit. About 52 µV/°C, so ~8 mV at 180 °C.` + (c.f.reversed ? ' The lead colors at the terminal are landed red on + and white on –.' : '') + (c.f.open ? ' The tip is burned off.' : ''),
  menu: (c, app) => [{ label: 'Swap the TC leads (+/–) at the PLC', repair: true, run: () => { c.f.reversed = !c.f.reversed; app.say('You swap the thermocouple leads on TC+ and TC–.'); } }],
  part: 'thermocouple', cost: 75,
};
