'use strict';
/* Safety field devices: coded guard door interlock switch and safety light curtain */

TYPES.gswitch = {
  size: () => ({ w: 130, h: 100 }),
  terms: () => [['11', 20, 0, 'up'], ['12', 50, 0, 'up'], ['21', 80, 0, 'up'], ['22', 110, 0, 'up']],
  init(c) { c.door = true; },
  made(c) { if (c.f.bypass) return true; return c.door && !c.f.misalign; },
  closed(c, ch) { return this.made(c) && !c.f['open' + ch]; },
  elements(c, E) {
    if (this.closed(c, 1)) E.push({ k: 'S', a: P(c, '11'), b: P(c, '12') });
    if (this.closed(c, 2)) E.push({ k: 'S', a: P(c, '21'), b: P(c, '22') });
  },
  ohms(c, E) {
    if (this.closed(c, 1)) E.push({ k: 'R', a: P(c, '11'), b: P(c, '12'), r: 0.2 });
    if (this.closed(c, 2)) E.push({ k: 'R', a: P(c, '21'), b: P(c, '22'), r: 0.2 });
  },
  render(c, g) {
    el('rect', { x: 0, y: 14, width: 130, height: 86, rx: 3, fill: '#37474f', stroke: '#90a4ae' }, g);
    c._door = el('g', {}, g);
    el('rect', { x: 6, y: 20, width: 84, height: 74, fill: '#ffd60033', stroke: '#fdd835', 'stroke-width': 3 }, c._door);
    for (let i = 1; i < 6; i++) el('line', { x1: 6 + i * 14, y1: 20, x2: 6 + i * 14, y2: 94, stroke: '#fdd83566' }, c._door);
    el('rect', { x: 78, y: 50, width: 12, height: 18, fill: '#212121' }, c._door);
    el('rect', { x: 96, y: 40, width: 28, height: 40, rx: 3, fill: '#fdd835', stroke: '#6d5d00' }, g);
    c._led = el('circle', { cx: 110, cy: 50, r: 4, fill: '#333' }, g);
    c._cheat = el('rect', { x: 88, y: 56, width: 10, height: 8, fill: '#e53935', visibility: 'hidden' }, g);
    txt(g, 65, 110, c.label + ' guard door', 'plbl');
  },
  refresh(c) {
    c._door.setAttribute('transform', c.door ? '' : 'translate(-60,0)');
    c._door.setAttribute('opacity', c.door ? 1 : 0.6);
    c._led.setAttribute('fill', this.made(c) ? '#00e676' : '#ff1744');
    c._cheat.setAttribute('visibility', c.f.bypass ? 'visible' : 'hidden');
  },
  inspect: (c) => `${c.label}: coded (RFID) guard-door interlock switch with two NC safety channels (11-12, 21-22). The door is ${c.door ? 'CLOSED' : 'OPEN'}. Switch LED: ${TYPES.gswitch.made(c) ? 'green (actuator detected)' : 'red (no actuator)'}.` +
    (c.f.misalign ? ' The actuator on the door sits a good 10 mm off the switch face — the door bracket is bent.' : '') +
    (c.f.bypass ? ' ⚠ A spare actuator is zip-tied directly onto the switch — someone has BYPASSED this guard!' : ''),
  menu(c, app) {
    const m = [{ label: c.door ? '🚪 Open the guard door' : '🚪 Close the guard door', run: () => { c.door = !c.door; app.addLog(`Guard door ${c.door ? 'closed' : 'opened'}`); } }];
    m.push({ label: 'Realign door & actuator bracket', repair: true, run: () => { const was = c.f.misalign; c.f.misalign = false; app.say(was ? 'You straighten the bent door bracket and realign the actuator to the switch face.' : 'Alignment was already good.'); } });
    m.push({ label: 'Remove cheater (bypass) actuator', repair: true, run: () => { const was = c.f.bypass; c.f.bypass = false; app.say(was ? 'You cut off the zip-tied spare actuator and turn it in to your supervisor. The guard works again.' : 'There is no bypass on this switch.'); } });
    return m;
  },
  part: 'guard interlock switch', cost: 210,
};

TYPES.lcurtain = {
  size: () => ({ w: 120, h: 110 }),
  terms: () => [['BN', 15, 0, 'up'], ['BU', 45, 0, 'up'], ['OSSD1', 75, 0, 'up'], ['OSSD2', 105, 0, 'up']],
  init(c) { c.pw = false; c.clear = false; c.reachT = 0; c.lockout = false; c.chk = 0; },
  elements(c, E) {
    E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BU'), r: 1200 });
    const on = c.pw && c.clear && !c.lockout;
    if (on) E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'OSSD1'), r: 2 });
    if (on && !c.f.ossd2) E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'OSSD2'), r: 2 });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BU'), r: 9000 }); },
  settle(c, s) {
    const pw = s.vdc(P(c, 'BN'), P(c, 'BU')) > 18;
    const conv = s.c.CONV;
    if (c.f.marginal && conv && conv.vel > 0.5 && Math.random() < 0.02) c.reachT = 0.3;
    const clear = pw && !c.f.dirty && c.reachT <= 0;
    const ch = pw !== c.pw || clear !== c.clear;
    c.pw = pw; c.clear = clear;
    return ch;
  },
  update(c, s, dt) {
    if (c.reachT > 0) c.reachT -= dt;
    c.chk -= dt;
    if (c.chk <= 0) {
      c.chk = 1;
      // OSSD cross-fault test pulses: detect the two outputs shorted together or to +24 by wiring
      const crossed = s.bridges.length && s.ohms(P(c, 'OSSD1'), P(c, 'OSSD2')) < 5;
      if (crossed && !c.lockout) { c.lockout = true; s.event(`${c.label}: OSSD cross-fault detected — LOCKOUT`); }
      if (!crossed && c.lockout) { c.lockout = false; s.event(`${c.label}: cross-fault cleared`); }
    }
  },
  render(c, g) {
    el('rect', { x: 0, y: 10, width: 14, height: 100, rx: 3, fill: '#fdd835', stroke: '#6d5d00' }, g);
    el('rect', { x: 106, y: 10, width: 14, height: 100, rx: 3, fill: '#fdd835', stroke: '#6d5d00' }, g);
    c._beams = [];
    for (let i = 0; i < 7; i++) c._beams.push(el('line', { x1: 14, y1: 20 + i * 13, x2: 106, y2: 20 + i * 13, stroke: '#ff1744', 'stroke-width': 1.5, 'stroke-dasharray': '3 4' }, g));
    c._led = el('circle', { cx: 113, cy: 98, r: 4, fill: '#333' }, g);
    c._hand = txt(g, 60, 72, '', 'big-emoji');
    c._dirt = el('rect', { x: 104, y: 30, width: 4, height: 50, fill: '#8d6e63', visibility: 'hidden' }, g);
    txt(g, 60, 124, c.label + ' light curtain', 'plbl');
  },
  refresh(c) {
    const on = c.pw && c.clear && !c.lockout;
    c._beams.forEach(b => b.setAttribute('opacity', c.pw ? (c.clear ? 0.8 : 0.25) : 0));
    c._led.setAttribute('fill', !c.pw ? '#333' : c.lockout ? (Date.now() % 600 < 300 ? '#ffd600' : '#333') : on ? '#00e676' : '#ff1744');
    c._hand.textContent = c.reachT > 0 ? '✋' : '';
    c._dirt.setAttribute('visibility', c.f.dirty ? 'visible' : 'hidden');
  },
  inspect: (c) => `${c.label}: Type 4 safety light curtain. Receiver status LED: ${!c.pw ? 'OFF (no power)' : c.lockout ? 'flashing YELLOW — LOCKOUT (cross-fault on the outputs)' : c.clear ? 'GREEN (beams clear, OSSDs on)' : 'RED (beam interrupted)'}. ` +
    'BN = +24 V, BU = 0 V, OSSD1/OSSD2 = the two PNP safety outputs (24 V when clear).' + (c.f.dirty ? ' The receiver window is coated in oily film and dust.' : '') +
    (c.f.marginal ? ' The alignment LEDs show only 1 of 4 bars of signal margin — the receiver bracket is loose and shakes when the conveyor runs.' : ' Alignment: 4 of 4 bars.'),
  menu: (c, app) => [
    { label: '✋ Reach through the light curtain', run: () => { c.reachT = 2; app.addLog('Reached through the light curtain'); } },
    { label: 'Re-align & tighten the curtain brackets', repair: true, run: () => { const w = c.f.marginal; c.f.marginal = false; app.say(w ? 'You re-align emitter and receiver to full signal margin and tighten the brackets.' : 'Alignment was already at full margin.'); } },
    { label: 'Clean receiver & emitter windows', repair: true, run: () => { const was = c.f.dirty; c.f.dirty = false; app.say(was ? 'You clean an oily film off the receiver window. The beams line up again.' : 'The windows were already clean.'); } }],
  part: 'light curtain receiver', cost: 680,
};
