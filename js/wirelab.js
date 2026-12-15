'use strict';
/* =====================================================================
   Wiring Lab: wire real components on a board, power it up, and the
   circuit simulator grades the result.
   ===================================================================== */

/* ---- lab bench supply: 120 VAC / 24 VDC / 480 V 3-phase with a breaker ---- */
TYPES.wlsrc = {
  names: (c) => c.kind === '3ph' ? ['L1', 'L2', 'L3'] : c.kind === 'dc24' ? ['+24', '0V'] : ['L1', 'N'],
  size: (c) => ({ w: c.kind === '3ph' ? 190 : 150, h: 96 }),
  terms(c) { const n = this.names(c), w = this.size(c).w; return n.map((t, i) => [t, Math.round(w / n.length * (i + 0.5)), 96, 'down']); },
  init(c) { c.on = !!c.on; c.tripped = false; c.I = 0; },
  live: (c) => c.on && !c.tripped,
  elements(c, E) {
    const live = this.live(c);
    if (c.kind === '3ph') {
      [0, -120, 120].forEach((a, i) => {
        E.push({ k: 'V', a: P(c, '_s' + i), b: 'GND', ac: polar(VPH, a) });
        if (live) E.push({ k: 'R', a: P(c, '_s' + i), b: P(c, 'L' + (i + 1)), r: 0.02 });
      });
    } else if (c.kind === 'dc24') {
      E.push({ k: 'V', a: P(c, '_s'), b: P(c, '0V'), dc: 24 });
      if (live) E.push({ k: 'R', a: P(c, '_s'), b: P(c, '+24'), r: 0.05 });
      E.push({ k: 'S', a: P(c, '0V'), b: 'GND' });
    } else {
      E.push({ k: 'V', a: P(c, '_s'), b: P(c, 'N'), ac: [120, 0] });
      if (live) E.push({ k: 'R', a: P(c, '_s'), b: P(c, 'L1'), r: 0.05 });
      E.push({ k: 'S', a: P(c, 'N'), b: 'GND' });
    }
  },
  ohms() { },
  settle(c, s) {
    if (!this.live(c)) { c.I = 0; return false; }
    let I = 0, lim;
    if (c.kind === '3ph') { for (let i = 0; i < 3; i++) I = Math.max(I, s.vac(P(c, '_s' + i), P(c, 'L' + (i + 1))) / 0.02); lim = 60; }
    else if (c.kind === 'dc24') { I = Math.abs(s.vdc(P(c, '_s'), P(c, '+24'))) / 0.05; lim = 8; }
    else { I = s.vac(P(c, '_s'), P(c, 'L1')) / 0.05; lim = 25; }
    c.I = I;
    if (I > lim) {
      c.tripped = true;
      s.event(c.kind === 'dc24' ? `💥 SHORT CIRCUIT — the 24 V supply's electronic protection shut it down (${Math.round(I)} A)` : `💥 SHORT CIRCUIT — the supply breaker tripped (fault current about ${Math.round(I)} A)`);
      return true;
    }
    return false;
  },
  render(c, g, app) {
    const { w } = this.size(c);
    el('rect', { x: 0, y: 0, width: w, height: 96, rx: 8, fill: '#263238', stroke: '#90a4ae', 'stroke-width': 2 }, g);
    txt(g, w / 2, 20, c.kind === '3ph' ? '480 V 3Φ SUPPLY' : c.kind === 'dc24' ? '24 VDC SUPPLY' : '120 VAC SUPPLY', 'clbl');
    const b = el('g', { class: 'clickable pbtn', transform: `translate(${w / 2 - 30},32)` }, g);
    c._brk = el('rect', { width: 60, height: 26, rx: 4, fill: '#455a64', stroke: '#111' }, b);
    c._bt = txt(b, 30, 17, 'OFF', 'clbl tiny');
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); app.breaker && app.breaker(c); });
  },
  refresh(c) {
    const live = this.live(c);
    c._brk.setAttribute('fill', c.tripped ? '#e65100' : live ? '#2e7d32' : '#455a64');
    c._bt.textContent = c.tripped ? 'TRIPPED' : live ? 'ON' : 'OFF';
  },
  inspect: (c) => `Bench supply with its own breaker. ${c.kind === '3ph' ? '480 V line-to-line, 277 V to ground.' : c.kind === 'dc24' ? '24 VDC; the 0 V side is bonded to ground.' : '120 VAC; N (neutral) is bonded to ground.'}${c.tripped ? ' The breaker has TRIPPED on a short circuit.' : ''}`,
  part: 'bench supply', cost: 0,
};

/* ---- something for sensors and transmitters to sense ---- */
TYPES.wlproc = {
  size: () => ({ w: 150, h: 84 }),
  terms: () => [],
  init(c) { c.on = !!c.on; if (c.psi === undefined) c.psi = 75; },
  elements() { }, ohms() { },
  sense: (p) => !!p.on,
  STEPS: [0, 30, 75, 120, 150],
  render(c, g, app) {
    el('rect', { x: 0, y: 0, width: 150, height: 84, rx: 8, fill: '#1c262e', stroke: '#546e7a' }, g);
    const b = el('g', { class: 'clickable pbtn' }, g);
    el('rect', { x: 0, y: 0, width: 150, height: 84, rx: 8, fill: 'transparent' }, b);
    if (c.kind === 'psi') {
      el('circle', { cx: 40, cy: 42, r: 28, fill: '#eceff1', stroke: '#455a64', 'stroke-width': 3 }, b);
      c._ndl = el('line', { x1: 40, y1: 42, x2: 40, y2: 20, stroke: '#c62828', 'stroke-width': 3 }, b);
      c._v = txt(b, 108, 40, '', 'clbl');
      txt(b, 108, 58, 'tap to change', 'clbl tiny');
    } else {
      el('rect', { x: 10, y: 54, width: 130, height: 8, fill: '#455a64' }, b);
      c._tg = el('rect', { x: 0, y: 30, width: 34, height: 24, rx: 3, fill: '#b0bec5', stroke: '#37474f' }, b);
      c._v = txt(b, 75, 78, '', 'clbl tiny');
      txt(b, 75, 18, 'METAL TARGET (tap)', 'clbl tiny');
    }
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); e.preventDefault();
      if (c.kind === 'psi') { const i = this.STEPS.indexOf(c.psi); c.psi = this.STEPS[(i + 1) % this.STEPS.length]; }
      else c.on = !c.on;
      app.refresh && app.refresh();
    });
  },
  refresh(c) {
    if (c.kind === 'psi') { const a = -120 + 240 * Math.min(1, c.psi / 150); c._ndl.setAttribute('transform', `rotate(${a} 40 42)`); c._v.textContent = c.psi + ' psi'; }
    else { c._tg.setAttribute('x', c.on ? 8 : 104); c._v.textContent = c.on ? 'in front of the sensor' : 'away from the sensor'; }
  },
  inspect: (c) => c.kind === 'psi' ? `Process pressure: ${c.psi} psi. Tap it to change the pressure.` : `A steel target on a slide. It is ${c.on ? 'in front of' : 'away from'} the sensor face. Tap it to move it.`,
  part: '', cost: 0,
};

/* ---------------- lessons ---------------- */
const WL_PLC_POWER = (pfx) => [['DC.+24', 'PLC.24V'], ['DC.0V', 'PLC.0V']].concat(pfx || []);
const WL_LESSONS = [
  {
    id: 'pilot', title: 'Pilot light on a fused 120 V circuit', tag: '120 VAC', color: 'red', vb: [0, 0, 760, 330],
    intro: '<p>Every control circuit is a loop: from the hot side (L1), through a <b>fuse</b>, through the <b>load</b>, and back to the <b>neutral</b> (N). The fuse always goes on the hot side so it disconnects the voltage, not just the return.</p>',
    goal: ['L1 → fuse FU1 (either end)', 'FU1 → pilot light X1', 'Pilot light X2 → N'],
    comps: [
      { id: 'FU1', type: 'fuse', x: 300, y: 40, label: 'FU1', rating: '2A', small: true },
      { id: 'PL', type: 'pilot', x: 470, y: 20, legend: 'POWER ON', color: '#fafafa', volts: 120 },
      { id: 'SRC', type: 'wlsrc', kind: 'ac120', x: 40, y: 40 },
    ],
    pre: [],
    ans: [['SRC.L1', 'FU1.1'], ['FU1.2', 'PL.X1'], ['PL.X2', 'SRC.N']],
    hints: ['Start at the supply\'s L1 terminal and land it on the top of FU1.', 'The bottom of FU1 goes to one side of the pilot light (X1). The other side (X2) goes back to N.'],
    check(T) {
      if (!T.c.PL.lit) return 'The pilot light isn\'t lit. Follow the loop: L1 → FU1 → X1 … X2 → N. Is every link there?';
      const hx = T.netHas('PL.X2', 'SRC.N') ? 'PL.X1' : 'PL.X2', nx = hx === 'PL.X1' ? 'PL.X2' : 'PL.X1';
      if (T.series('FU1', 'SRC.L1', hx)) return null;
      if (T.series('FU1', nx, 'SRC.N')) return 'The light works, but the fuse is on the neutral side. Put it on the hot (L1) side so it actually removes the voltage.';
      return 'The light works, but the current doesn\'t go through the fuse — FU1 isn\'t protecting anything.';
    },
    learn: 'A fuse on the hot side protects the wire and disconnects the voltage. If it were on the neutral, a blown fuse would leave the lamp\'s socket still live — someone changing the bulb could get a shock.',
  },
  {
    id: 'jog', title: 'Pushbutton energizes a contactor coil', tag: '120 VAC', color: 'red', vb: [0, 0, 960, 520],
    intro: '<p>A <b>normally-open (NO)</b> pushbutton closes only while it\'s pressed. Wire it in series with the contactor\'s coil (A1-A2) and the contactor pulls in only while you hold the button — that\'s a <b>jog</b> circuit.</p>',
    goal: ['FU1 → JOG button (terminal 3)', 'JOG button (4) → contactor coil A1', 'Coil A2 → N', 'Test it: hold JOG to pull M1 in'],
    comps: [
      { id: 'FU1', type: 'fuse', x: 260, y: 40, label: 'FU1', rating: '2A', small: true },
      { id: 'JOG', type: 'pb', x: 400, y: 20, kind: 'NO', t: ['3', '4'], legend: 'JOG', color: '#2e7d32' },
      { id: 'M', type: 'contactor', x: 640, y: 300, label: 'M1', coil: '120VAC' },
      { id: 'SRC', type: 'wlsrc', kind: 'ac120', x: 40, y: 40 },
    ],
    pre: [['SRC.L1', 'FU1.1']],
    ans: [['FU1.2', 'JOG.3'], ['JOG.4', 'M.A1'], ['M.A2', 'SRC.N']],
    hints: ['The button and the coil are in series: one path from FU1 through the button, through the coil, to N.', 'FU1 bottom → JOG 3. JOG 4 → M1 A1. M1 A2 → N. The big L1/L2/L3 and T1/T2/T3 terminals are for motor power — not used here.'],
    check(T) {
      if (T.c.M.on) return 'M1 is pulled in without anyone pressing JOG. The coil is getting voltage around the button.';
      T.press('JOG');
      if (!T.c.M.on) return 'Holding JOG does nothing. Follow the loop with JOG pressed: FU1 → JOG 3-4 → A1 coil A2 → N.';
      T.release('JOG');
      if (T.c.M.on) return 'M1 stays in after JOG is released. A jog circuit should drop out as soon as you let go.';
      return null;
    },
    learn: 'The coil is the load in this circuit, just like the lamp. The contactor\'s main contacts (L1-T1 etc.) are separate — they switch the motor. The coil\'s control voltage (here 120 VAC) is printed on the coil and has nothing to do with the motor voltage.',
  },
  {
    id: 'seal', title: '3-wire start/stop with seal-in', tag: '120 VAC', color: 'red', vb: [0, 0, 960, 520],
    intro: '<p>The classic motor starter circuit. <b>STOP</b> is normally-closed (NC) and in series with everything. <b>START</b> is normally-open. An <b>auxiliary contact</b> on the contactor (13-14) is wired <b>in parallel with START</b>, so once the contactor pulls in it holds itself in ("seals in"). Pressing STOP breaks the circuit and it drops out.</p>',
    goal: ['FU1 → STOP 1, STOP 2 → START 3', 'START 4 → coil A1, coil A2 → N', 'Aux 13-14 in parallel with START (13 to the START 3 side, 14 to the START 4 side)', 'Test: START, let go — still running; STOP — drops out'],
    comps: [
      { id: 'FU1', type: 'fuse', x: 220, y: 40, label: 'FU1', rating: '2A', small: true },
      { id: 'STOP', type: 'pb', x: 320, y: 20, kind: 'NC', t: ['1', '2'], legend: 'STOP', color: '#c62828' },
      { id: 'START', type: 'pb', x: 480, y: 20, kind: 'NO', t: ['3', '4'], legend: 'START', color: '#2e7d32' },
      { id: 'M', type: 'contactor', x: 680, y: 300, label: 'M1', coil: '120VAC' },
      { id: 'SRC', type: 'wlsrc', kind: 'ac120', x: 30, y: 40 },
    ],
    pre: [['SRC.L1', 'FU1.1']],
    ans: [['FU1.2', 'STOP.1'], ['STOP.2', 'START.3'], ['START.4', 'M.A1'], ['STOP.2', 'M.13'], ['M.14', 'START.4'], ['M.A2', 'SRC.N']],
    hints: ['First build a jog circuit: FU1 → STOP → START → coil → N. Test it.', 'Now add the seal-in: a wire from STOP 2 (or START 3) to M1 13, and from M1 14 to START 4 (or A1). The aux contact is then in parallel with the START button.'],
    check(T) {
      if (T.c.M.on) return 'M1 pulls in by itself at power-up. Something bypasses the START button.';
      T.press('START');
      if (!T.c.M.on) return 'Pressing START does nothing. Check the series path: FU1 → STOP 1-2 → START 3-4 → A1 coil A2 → N.';
      T.release('START');
      if (!T.c.M.on) return 'M1 only runs while START is held: there\'s no working seal-in. M1\'s 13-14 contact must be in parallel with the START button.';
      T.press('STOP');
      if (T.c.M.on) return 'STOP doesn\'t drop M1 out. The seal-in path must go through STOP too — tie 13 to the STOP 2 / START 3 point, not to FU1.';
      T.release('STOP');
      if (T.c.M.on) return 'M1 comes back in by itself when STOP is released.';
      return null;
    },
    learn: 'This is why it\'s called "3-wire" control: three wires run out to the station (from the fuse to STOP, STOP-to-START, and the START/seal-in point back). If power drops out, the seal-in opens and the motor stays off when power comes back — "no-volt release". A 2-wire control (a maintained switch) would restart on its own.',
  },
  {
    id: 'olrun', title: 'Overload contact & a RUNNING light', tag: '120 VAC', color: 'red', vb: [0, 0, 1060, 640],
    intro: '<p>The start/stop circuit is wired for you. Two things are missing:</p><ul><li>The <b>overload relay\'s NC contact (95-96)</b> must be in series with the coil, so a tripped overload drops the contactor out.</li><li>A <b>RUNNING</b> pilot light switched by M1\'s spare aux contact <b>23-24</b>.</li></ul>',
    goal: ['Coil A2 → OL 95, OL 96 → N', 'Hot (FU1 bottom or STOP 1) → M1 23', 'M1 24 → RUNNING light X1, X2 → N', 'Test: START, trip the overload (tap OL1 → Test trip), reset it, STOP'],
    comps: [
      { id: 'FU1', type: 'fuse', x: 220, y: 40, label: 'FU1', rating: '2A', small: true },
      { id: 'STOP', type: 'pb', x: 320, y: 20, kind: 'NC', t: ['1', '2'], legend: 'STOP', color: '#c62828' },
      { id: 'START', type: 'pb', x: 480, y: 20, kind: 'NO', t: ['3', '4'], legend: 'START', color: '#2e7d32' },
      { id: 'PLG', type: 'pilot', x: 860, y: 20, legend: 'RUNNING', color: '#43a047', volts: 120 },
      { id: 'M', type: 'contactor', x: 60, y: 400, label: 'M1', coil: '120VAC' },
      { id: 'OL', type: 'overload', x: 400, y: 400, label: 'OL1', FLA: 3.4, motor: 'none' },
      { id: 'SRC', type: 'wlsrc', kind: 'ac120', x: 30, y: 40 },
    ],
    pre: [['SRC.L1', 'FU1.1'], ['FU1.2', 'STOP.1'], ['STOP.2', 'START.3'], ['STOP.2', 'M.13'], ['START.4', 'M.14'], ['START.4', 'M.A1']],
    ans: [['M.A2', 'OL.95'], ['OL.96', 'SRC.N'], ['FU1.2', 'M.23'], ['M.24', 'PLG.X1'], ['PLG.X2', 'SRC.N']],
    hints: ['Right now M1\'s coil (A2) isn\'t returned to N at all. Put the overload contact in that return: A2 → 95, 96 → N.', 'For the light: hot from FU1\'s bottom → M1 23. M1 24 → RUNNING X1. RUNNING X2 → N.'],
    check(T) {
      if (T.c.M.on || T.c.PLG.lit) return 'Something is on before START is pressed.';
      T.press('START'); T.release('START');
      if (!T.c.M.on) return 'START won\'t latch M1 in. The coil needs a return path: A2 → OL1 95-96 → N.';
      if (!T.c.PLG.lit) return 'M1 runs but the RUNNING light is off. Hot → M1 23, M1 24 → X1, X2 → N.';
      T.c.OL.tripped = true; T.run(0.5);
      if (T.c.M.on) return 'With the overload tripped, M1 is still in. OL1 95-96 must be in series with the coil.';
      if (T.c.PLG.lit) return 'The overload tripped and M1 dropped out, but the RUNNING light stayed on. Switch the light with M1\'s 23-24 contact, not straight from the hot.';
      T.c.OL.tripped = false; T.run(0.5);
      if (T.c.M.on) return 'Resetting the overload restarted M1 by itself. The seal-in should have dropped out — check the seal-in wiring.';
      T.press('START'); T.release('START'); T.press('STOP'); T.release('STOP');
      if (T.c.M.on) return 'STOP doesn\'t stop M1.';
      return null;
    },
    learn: 'Most starters put the overload contact on the A2 (neutral) side of the coil. When the overload trips, the seal-in drops out too, so the motor doesn\'t restart by itself when the overload cools and resets. The 97-98 contact (NO) is often wired to an "OVERLOAD" light or a PLC input.',
  },
  {
    id: 'motor', title: '3-phase motor power wiring', tag: '480 V', color: 'black', vb: [0, 0, 1100, 700],
    intro: '<p>Wire the power circuit from the fuses through the contactor and the overload to the motor. Keep the phases in order: <b>L1 → T1, L2 → T2, L3 → T3</b> all the way through. Swapping any two phases makes the motor run backwards.</p><p>The MOTOR selector is pre-wired to the contactor coil (24 VDC). Turn it ON to test.</p>',
    goal: ['F1/F2/F3 bottoms → M1 L1/L2/L3', 'M1 T1/T2/T3 → OL1 L1/L2/L3', 'OL1 T1/T2/T3 → motor T1/T2/T3', 'Power on, turn MOTOR to ON: it should run forward'],
    comps: [
      { id: 'F1', type: 'fuse', x: 300, y: 70, label: 'F1', rating: '10A' },
      { id: 'F2', type: 'fuse', x: 360, y: 70, label: 'F2', rating: '10A' },
      { id: 'F3', type: 'fuse', x: 420, y: 70, label: 'F3', rating: '10A' },
      { id: 'M', type: 'contactor', x: 300, y: 260, label: 'M1', coil: '24VDC' },
      { id: 'OL', type: 'overload', x: 315, y: 480, label: 'OL1', FLA: 3.4, motor: 'MTR' },
      { id: 'MTR', type: 'motor', x: 720, y: 540, label: 'MTR1', hp: 2, FLA: 3.4 },
      { id: 'SEL', type: 'sel', legend: 'MOTOR', positions: ['OFF', 'ON'], pos: 0, contacts: [{ t: ['1', '2'], on: ['ON'] }], x: 900, y: 170 },
      { id: 'SRC', type: 'wlsrc', kind: '3ph', x: 40, y: 30 },
      { id: 'DC', type: 'wlsrc', kind: 'dc24', x: 880, y: 20 },
    ],
    pre: [['SRC.L1', 'F1.1'], ['SRC.L2', 'F2.1'], ['SRC.L3', 'F3.1'], ['DC.+24', 'SEL.1'], ['SEL.2', 'M.A1'], ['M.A2', 'DC.0V']],
    ans: [['F1.2', 'M.L1'], ['F2.2', 'M.L2'], ['F3.2', 'M.L3'], ['M.T1', 'OL.L1'], ['M.T2', 'OL.L2'], ['M.T3', 'OL.L3'], ['OL.T1', 'MTR.T1'], ['OL.T2', 'MTR.T2'], ['OL.T3', 'MTR.T3']],
    hints: ['Line side is on top, load side on the bottom: fuse bottom → contactor top (L), contactor bottom (T) → overload top (L), overload bottom (T) → motor.', 'Nine wires, three per phase. Phase 1: F1 → M1 L1 → (M1 T1) → OL1 L1 → (OL1 T1) → MTR T1. Repeat for 2 and 3.'],
    check(T) {
      T.run(1);
      if (T.c.MTR.state === 'run') return 'The motor runs before the contactor closes! Something bypasses M1\'s power contacts.';
      T.c.SEL.pos = 1; T.run(1.5);
      if (!T.c.M.on) return 'M1 didn\'t pull in — the motor circuit must be shorting the control. Check for a wire from a power terminal to the coil.';
      const m = T.c.MTR;
      if (m.state === 'hum') return 'The motor hums but won\'t turn: it\'s single-phasing. One phase isn\'t making it through. Check each phase path from fuse to motor.';
      if (m.state !== 'run') return 'The motor doesn\'t run. Each of T1, T2 and T3 at the motor needs its own phase coming from F1, F2 and F3 through M1 and OL1.';
      if (m.dir < 0) return 'The motor runs BACKWARDS — two phases are crossed somewhere. Keep 1-1-1, 2-2-2, 3-3-3 all the way through.';
      if ([1, 2, 3].some(i => [1, 2, 3].some(j => T.netHas('M.T' + i, 'MTR.T' + j) || T.netHas('F' + i + '.2', 'OL.L' + j)))) return 'It runs, but the current bypasses the contactor or overload. Every phase must go through M1 and then OL1.';
      T.c.SEL.pos = 0; T.run(1);
      if (T.c.MTR.state !== 'off') return 'The motor doesn\'t stop when M1 drops out.';
      return null;
    },
    learn: 'Line side on top, load side on the bottom is the convention for contactors, overloads and breakers. Keeping phase colors and numbers consistent (here all black, numbered by phase) means anyone can trace it later. If a new motor runs backwards, swap two leads at the motor or the starter\'s load side — never on the line side of a shared feeder.',
  },
  {
    id: 'cpt', title: 'Control power transformer', tag: '480 V', color: 'black', vb: [0, 0, 1060, 660],
    intro: '<p>The control transformer steps 480 V down to 120 V for the control circuit. The primary (H1-H2) is fused on both legs. The secondary X1 is the hot side — fused. X2 is <b>bonded to ground</b> so it becomes the grounded common (wire 0).</p>',
    goal: ['L1 → FU4 → H1, L2 → FU5 → H2', 'X1 → FU6', 'X2 → pilot light X2', 'X2 → ground bar (bonding jumper)'],
    comps: [
      { id: 'FU4', type: 'fuse', x: 300, y: 60, label: 'FU4', rating: '1A', small: true },
      { id: 'FU5', type: 'fuse', x: 360, y: 60, label: 'FU5', rating: '1A', small: true },
      { id: 'CT', type: 'xfmr', x: 480, y: 230, label: 'CT1' },
      { id: 'FU6', type: 'fuse', x: 300, y: 430, label: 'FU6', rating: '2A', small: true },
      { id: 'PL', type: 'pilot', x: 800, y: 280, legend: 'CONTROL ON', color: '#fafafa', volts: 120 },
      { id: 'GND', type: 'gnd', x: 560, y: 590, label: 'GND' },
      { id: 'SRC', type: 'wlsrc', kind: '3ph', x: 40, y: 30 },
    ],
    pre: [['FU6.2', 'PL.X1']],
    ans: [['SRC.L1', 'FU4.1'], ['SRC.L2', 'FU5.1'], ['FU4.2', 'CT.H1'], ['FU5.2', 'CT.H2'], ['CT.X1', 'FU6.1'], ['CT.X2', 'PL.X2'], ['CT.X2', 'GND.G1']],
    hints: ['Primary: SRC L1 → FU4 top, FU4 bottom → H1. SRC L2 → FU5 top, FU5 bottom → H2.', 'Secondary: X1 → FU6 top (FU6 already feeds the light). X2 → the light\'s X2, and a separate jumper from X2 to the ground bar.'],
    check(T) {
      T.run(0.5);
      if (!T.c.PL.lit) return 'The CONTROL ON light is off. Check: L1/L2 → FU4/FU5 → H1/H2, then X1 → FU6 → light → back to X2.';
      if (['SRC.L1', 'SRC.L2', 'SRC.L3'].some(l => T.netHas(l, 'CT.H1') || T.netHas(l, 'CT.H2'))) return 'The light works, but a primary lead bypasses its fuse. Each line goes through FU4 or FU5 before H1/H2.';
      if (T.netHas('CT.X1', 'GND.G1')) return 'X1 is grounded — that\'s the hot side! Bond X2, not X1.';
      if (!T.series('FU6', 'CT.X1', 'PL.X1')) return 'The light works, but X1 doesn\'t go through FU6 — the secondary isn\'t fused properly.';
      if (T.s.vac('CT.X2', 'GND') > 5) return 'It works, but X2 is floating — it isn\'t bonded to ground. Add a jumper from X2 to the ground bar. Without it, a wire shorting to the panel won\'t blow FU6, and the whole control circuit can float at an unknown voltage.';
      return null;
    },
    learn: 'With X2 bonded, the control circuit has a defined reference: X1 is 120 V to ground and wire 0 is at ground. Now a hot wire rubbing through to the panel is a short circuit that blows FU6 right away, instead of sitting there waiting for a second fault (or a person) to complete the path.',
  },
  {
    id: 'abin', title: 'Pushbutton into an Allen-Bradley input', tag: 'PLC · AB', color: 'blue', brand: 'ab', vb: [0, 0, 1000, 680],
    intro: '<p>This CompactLogix-style DC input card is <b>sinking</b>: current flows <b>into</b> the input terminal from a +24 V source (the button) and out through the card\'s <b>DC COM</b>, which must be tied to 0 V. The program turns OUT0 (and the lamp) on when IN0 is on.</p><p class="small">Addresses: IN0 = <code>Local:1:I.Data.0</code>, OUT0 = <code>Local:2:O.Data.0</code>.</p>',
    goal: ['+24 → button 3', 'Button 4 → IN0', 'DC COM → 0 V', 'Test: press the button, the lamp follows'],
    comps: [
      { id: 'PB', type: 'pb', x: 60, y: 200, kind: 'NO', t: ['3', '4'], legend: 'CYCLE', color: '#2e7d32' },
      { id: 'PLC', type: 'plc2', x: 360, y: 250, label: 'PLC', brand: 'ab', bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-'], program: 'lamp' },
      { id: 'PL', type: 'pilot', x: 780, y: 420, legend: 'CYCLE ON', color: '#ffb300', volts: 24 },
      { id: 'DC', type: 'wlsrc', kind: 'dc24', x: 40, y: 30 },
    ],
    pre: WL_PLC_POWER([['DC.+24', 'PLC.L+'], ['PLC.Q0', 'PL.X1'], ['PL.X2', 'DC.0V']]),
    ans: [['DC.+24', 'PB.3'], ['PB.4', 'PLC.I0'], ['PLC.M', 'DC.0V']],
    hints: ['A sinking input needs +24 V brought to it through the button, and its common returned to 0 V.', '+24 → button 3. Button 4 → IN0. DC COM → 0 V.'],
    check(T) {
      T.run(0.5);
      if (!T.c.PLC.powered) return 'The PLC lost power — check you didn\'t short its supply.';
      if (T.c.PLC.inp[0]) return 'IN0 is on without the button pressed.';
      T.press('PB');
      if (!T.c.PLC.inp[0]) return T.netHas('PLC.M', 'DC.0V') ? 'Pressing the button doesn\'t turn IN0 on. +24 → button → IN0.' : 'Pressing the button doesn\'t turn IN0 on. Is DC COM tied to 0 V? A sinking input card needs its common returned to 0 V, or no current can flow.';
      if (!T.c.PL.lit) return 'IN0 turns on but the lamp doesn\'t. (The lamp wiring was pre-wired — did a wire get added to it?)';
      T.release('PB');
      if (T.c.PLC.inp[0]) return 'IN0 stays on after the button is released.';
      return null;
    },
    learn: 'On a sinking DC input, the field device "sources" +24 V into the terminal. That\'s why 3-wire sensors on these cards must be PNP (sourcing). The input LED only proves the card sees voltage between the terminal and its common — measure there first when an input won\'t come on.',
  },
  {
    id: 's7prox', title: 'PNP prox into a Siemens S7-1200 input', tag: 'PLC · S7', color: 'blue', brand: 's7', vb: [0, 0, 1000, 680],
    intro: '<p>A 3-wire PNP proximity sensor has three leads: <b>BN</b> (brown) +24 V, <b>BU</b> (blue) 0 V, <b>BK</b> (black) output. PNP means the output switches +24 V to the input when it sees metal.</p><p>On the S7-1200 the inputs are <b>DI.0 … DI.7</b> (<code>%I0.0</code>…), and their common is <b>1M</b>. For a PNP sensor, 1M goes to 0 V.</p>',
    goal: ['BN → +24, BU → 0 V', 'BK → DI.0 (%I0.0)', '1M → 0 V', 'Test: tap the target to move it in front of the sensor'],
    comps: [
      { id: 'PRX', type: 'sens3', kind: 'pk', look: 'prox', label: 'PRX1', press: 'TGT', at: 'x', desc: 'M18 inductive prox, PNP N.O.', x: 120, y: 400 },
      { id: 'TGT', type: 'wlproc', kind: 'metal', x: 75, y: 470 },
      { id: 'PLC', type: 'plc2', x: 360, y: 250, label: 'PLC', brand: 's7', bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-'], program: 'lamp' },
      { id: 'PL', type: 'pilot', x: 780, y: 420, legend: 'PART HERE', color: '#ffb300', volts: 24 },
      { id: 'DC', type: 'wlsrc', kind: 'dc24', x: 40, y: 30 },
    ],
    pre: WL_PLC_POWER([['DC.+24', 'PLC.L+'], ['PLC.Q0', 'PL.X1'], ['PL.X2', 'DC.0V']]),
    ans: [['DC.+24', 'PRX.BN'], ['PRX.BU', 'DC.0V'], ['PRX.BK', 'PLC.I0'], ['PLC.M', 'DC.0V']],
    hints: ['Power the sensor first: BN to +24, BU to 0 V. Its green LED comes on.', 'Then BK (the switched output) → DI.0, and the input common 1M → 0 V.'],
    check(T) {
      T.c.TGT.on = false; T.run(0.5);
      if (!T.c.PRX.pw) return 'The sensor has no power (green LED off). BN → +24 V, BU → 0 V.';
      if (T.c.PLC.inp[0]) return 'DI.0 is on with no target in front of the sensor. Is it wired to BN (always +24) instead of BK?';
      T.c.TGT.on = true; T.run(0.5);
      if (!T.c.PRX.out) return 'The sensor doesn\'t switch.';
      if (!T.c.PLC.inp[0]) return T.netHas('PLC.M', 'DC.0V') ? 'The sensor switches (yellow LED) but DI.0 doesn\'t come on. BK must land on DI.0.' : 'The sensor switches but DI.0 doesn\'t come on: the input common 1M isn\'t tied to 0 V.';
      if (!T.c.PL.lit) return 'DI.0 is on but the lamp isn\'t. Check the pre-wired output side.';
      return null;
    },
    learn: 'Most sensor problems are power or the wrong type. Check the green LED (power) and the yellow LED (output) first. If the yellow LED is on and the input isn\'t, measure BK to 0 V: about 24 V means the sensor is fine and the problem is the wire or the input card. An NPN sensor on this card would switch the input to 0 V — it would never turn on.',
  },
  {
    id: 'about', title: 'PLC output to a solenoid valve', tag: 'PLC · AB', color: 'blue', brand: 'ab', vb: [0, 0, 1000, 680],
    intro: '<p>DC outputs don\'t make their own voltage — the output card switches the <b>VDC</b> supply you bring to it. Wire VDC to +24 V, then OUT0 to the solenoid, and the solenoid\'s other side back to 0 V.</p><p>The TEST button and IN0 are pre-wired. The program turns OUT0 on while IN0 is on.</p>',
    goal: ['+24 → VDC (output supply)', 'OUT0 → solenoid 1', 'Solenoid 2 → 0 V', 'Test: press TEST, the valve shifts'],
    comps: [
      { id: 'PB', type: 'pb', x: 60, y: 200, kind: 'NO', t: ['3', '4'], legend: 'TEST', color: '#2e7d32' },
      { id: 'PLC', type: 'plc2', x: 360, y: 250, label: 'PLC', brand: 'ab', bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-'], program: 'lamp' },
      { id: 'SOL', type: 'solv', x: 800, y: 470, label: 'SOL1', volts: 24 },
      { id: 'DC', type: 'wlsrc', kind: 'dc24', x: 40, y: 30 },
    ],
    pre: WL_PLC_POWER([['DC.+24', 'PB.3'], ['PB.4', 'PLC.I0'], ['PLC.M', 'DC.0V']]),
    ans: [['DC.+24', 'PLC.L+'], ['PLC.Q0', 'SOL.1'], ['SOL.2', 'DC.0V']],
    hints: ['OUT0\'s LED can come on without any voltage at the terminal if VDC isn\'t supplied.', '+24 → VDC. OUT0 → SOL1 terminal 1. SOL1 terminal 2 → 0 V.'],
    check(T) {
      T.run(0.5);
      if (TYPES.solv.shifted(T.c.SOL)) return 'The valve is shifted without TEST pressed — it\'s wired straight to +24 instead of through the output.';
      T.press('PB');
      if (!T.c.PLC.out[0]) return 'The program didn\'t turn OUT0 on — the TEST button wiring was changed.';
      if (!TYPES.solv.shifted(T.c.SOL)) return T.s.vdc('PLC.L+', 'DC.0V') < 20 ? 'OUT0\'s LED is on but nothing happens: the output card has no VDC supply. +24 → VDC.' : 'OUT0 is on and VDC is there, but SOL1 doesn\'t get 24 V. OUT0 → SOL1, SOL1 → 0 V.';
      T.release('PB');
      if (TYPES.solv.shifted(T.c.SOL)) return 'The valve stays shifted after TEST is released.';
      return null;
    },
    learn: 'When an output LED is on but the device is dead, measure the output terminal to 0 V. 0 V there with VDC present means a dead output channel; 0 V at VDC means a supply/fuse problem. Inductive loads like solenoids and relay coils should have a suppression diode or RC across them to protect the output.',
  },
  {
    id: 'loop', title: '2-wire 4-20 mA transmitter to an analog input', tag: 'PLC · S7', color: 'blue', brand: 's7', vb: [0, 0, 1000, 680],
    intro: '<p>A 2-wire (loop-powered) transmitter has no separate power wires: the loop is <b>+24 V → PT+ → PT− → AI 0+ → 250 Ω → AI 0− → 0 V</b> (on the S7 the analog terminals are marked <b>0+</b> and <b>0−</b>). The transmitter controls the current: 4 mA = 0 psi, 20 mA = 150 psi. The PLC reads 1-5 V across its 250 Ω input.</p>',
    goal: ['+24 → PT +', 'PT − → AI 0+', 'AI 0− → 0 V', 'Test: the PLC should read the same pressure as the gauge'],
    comps: [
      { id: 'PT', type: 'ptx', x: 860, y: 300, label: 'PT1', src: 'PRC', key: 'psi', span: 150, desc: '0-150 psi, 2-wire 4-20 mA' },
      { id: 'PRC', type: 'wlproc', kind: 'psi', psi: 75, x: 810, y: 420 },
      { id: 'PLC', type: 'plc2', x: 360, y: 250, label: 'PLC', brand: 's7', bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-'], program: 'lamp', cfg: { ai0lo: 0, ai0hi: 150 }, aiText: 'psi' },
      { id: 'DC', type: 'wlsrc', kind: 'dc24', x: 40, y: 30 },
    ],
    pre: WL_PLC_POWER(),
    ans: [['DC.+24', 'PT.+'], ['PT.-', 'PLC.AI0+'], ['PLC.AI0-', 'DC.0V']],
    hints: ['It\'s one series loop. The transmitter is not connected to 0 V directly.', '+24 → PT+. PT− → AI 0+. AI 0− → 0 V.'],
    check(T) {
      T.c.PRC.psi = 75; T.run(1);
      const v = T.c.PLC.ai[0], mA = T.c.PLC.mA || 0;
      if (mA < 1) return 'The PLC reads 0 mA (−37 psi): the loop is open. Follow it: +24 → PT+ → PT− → AI 0+ → AI 0− → 0 V.';
      if (mA > 21) return `The input sees ${mA.toFixed(1)} mA — over range. The transmitter is bypassed, so +24 V goes straight into the input. PT must be in series in the loop.`;
      if (T.s.vdc('PT.+', 'PT.-') < 5) return 'The PLC reads a value, but the transmitter is connected backwards (PT− is more positive than PT+). A real transmitter has reverse-polarity protection and would read 0 mA.';
      if (Math.abs(v - 75) > 3) return `The PLC reads ${v.toFixed(0)} psi but the gauge says 75 psi. Something else is in the loop.`;
      T.c.PRC.psi = 120; T.run(1);
      if (Math.abs(T.c.PLC.ai[0] - 120) > 3) return 'The reading doesn\'t follow the pressure.';
      return null;
    },
    learn: 'Because the transmitter sets the current, the same current flows everywhere in the loop — you can measure it anywhere by breaking in with a meter or calibrator, or read 1-5 V across the 250 Ω input. 0 mA always means an open loop or no loop power: a real 0 psi is still 4 mA. That\'s the point of the "live zero".',
  },
  {
    id: 'safety', title: 'Dual-channel E-stop with a safety relay', tag: 'Safety · 24 VDC', color: 'blue', vb: [0, 0, 1060, 700],
    intro: '<p>A safety relay monitors <b>two separate channels</b> through the E-stop: S11→S12 and S21→S22. Both must be closed, and the relay only turns its outputs (13-14) on after a <b>reset</b> pulse on S33-S34. One stuck or shorted contact can\'t hide a fault the way a single contact can.</p><p>The output side (+24 → 13, 14 → M1 coil) is pre-wired.</p>',
    goal: ['A1 → +24, A2 → 0 V', 'S11 → E-stop 11, E-stop 12 → S12', 'S21 → E-stop 21, E-stop 22 → S22', 'S33 → RESET 3, RESET 4 → S34', 'Test: RESET → M1 in; E-stop → M1 out; release → stays out until RESET'],
    comps: [
      { id: 'ES', type: 'pb', x: 60, y: 200, kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], t2: ['21', '22'], color: '#d50000' },
      { id: 'RST', type: 'pb', x: 60, y: 460, kind: 'NO', t: ['3', '4'], legend: 'RESET', color: '#1565c0' },
      { id: 'SR', type: 'safety', x: 380, y: 260, label: 'SR1' },
      { id: 'M', type: 'contactor', x: 720, y: 420, label: 'M1', coil: '24VDC' },
      { id: 'DC', type: 'wlsrc', kind: 'dc24', x: 40, y: 30 },
    ],
    pre: [['DC.+24', 'SR.13'], ['SR.14', 'M.A1'], ['M.A2', 'DC.0V']],
    ans: [['DC.+24', 'SR.A1'], ['SR.A2', 'DC.0V'], ['SR.S11', 'ES.11'], ['ES.12', 'SR.S12'], ['SR.S21', 'ES.21'], ['ES.22', 'SR.S22'], ['SR.S33', 'RST.3'], ['RST.4', 'SR.S34']],
    hints: ['Power the relay first (A1/A2). Each channel leaves the relay on S_1 and comes back on S_2 through its own E-stop contact.', 'S11 → ES 11, ES 12 → S12. S21 → ES 21, ES 22 → S22. RESET goes between S33 and S34.'],
    check(T) {
      T.run(0.5);
      if (!T.c.SR.pw) return 'The safety relay has no power. A1 → +24 V, A2 → 0 V.';
      if (T.c.M.on) return 'M1 is on before RESET was pressed.';
      if (!T.c.SR.ch1 || !T.c.SR.ch2) return `Channel ${!T.c.SR.ch1 ? '1 (S11-S12)' : '2 (S21-S22)'} is open with the E-stop pulled out. Each channel loops out of the relay and back through one E-stop contact.`;
      T.tap('RST');
      if (!T.c.M.on) return 'RESET doesn\'t turn the safety relay on. RESET goes between S33 and S34.';
      T.c.ES.pressed = true; T.run(0.5);
      if (T.c.M.on) return 'The E-stop doesn\'t drop M1 out!';
      if (T.c.SR.ch1 || T.c.SR.ch2) return `Pressing the E-stop only opens one channel — channel ${T.c.SR.ch1 ? '1' : '2'} is jumpered or bypasses the E-stop. Both channels must go through the E-stop.`;
      T.c.ES.pressed = false; T.run(0.5);
      if (T.c.M.on) return 'M1 came back on by itself when the E-stop was released. It must wait for RESET.';
      T.tap('RST');
      if (!T.c.M.on) return 'After releasing the E-stop, RESET doesn\'t bring it back.';
      return null;
    },
    learn: 'Two channels mean a single welded or shorted contact is caught: the relay sees one channel open and the other not, and refuses to reset. The reset is a separate, deliberate action, so releasing the E-stop never restarts a machine. In a real category 3/4 circuit, the outputs would also drive two contactors in series with their aux contacts fed back into the reset loop.',
  },
];
const WL_PROGRAMS = {
  lamp: () => [{ cmt: 'Output follows the input', logic: no('I0.0'), out: { t: 'coil', tag: 'Q0.0' } }],
};

/* ---------------- lab engine & UI ---------------- */
const WL_COLORS = [['black', '#1b1b1b', 'Black — power'], ['red', '#d32f2f', 'Red — AC control'], ['white', '#f5f5f5', 'White — AC neutral'], ['blue', '#1e88e5', 'Blue — DC control'], ['wb', '#90caf9', 'White/blue — DC common'], ['green', '#2e7d32', 'Green — ground']];
const WireLab = {
  L: null, wires: [], hist: [], sel: null, sim: null, timer: null, powered: false, hintN: 0, color: 'red',
  progress() { return store.get('wl', {}); },
  save(id, patch) { const p = this.progress(); p[id] = Object.assign(p[id] || {}, patch); store.set('wl', p); },
  ensureDom() {
    if ($('#wirelab')) return;
    const d = document.createElement('div');
    d.id = 'wirelab'; d.hidden = true;
    d.innerHTML = `
      <header class="topbar"><button class="btn small" id="wl-back">☰ Lessons</button><div id="wl-title"></div><div class="spacer"></div>
        <button class="btn small" id="wl-pwr">⏻ Power ON</button><button class="btn small" id="wl-home">✕ Close lab</button></header>
      <div id="wl-list" class="wl-list"></div>
      <div id="wl-work" class="wl-layout" hidden>
        <section class="wl-board"><svg id="wl-svg"></svg>
          <div class="zoom"><button id="wl-zi" title="Zoom in">＋</button><button id="wl-zo" title="Zoom out">－</button><button id="wl-zf" title="Fit">⤢</button></div></section>
        <aside class="wl-side">
          <div class="card"><div class="card-h">🔌 Task</div><div id="wl-task"></div></div>
          <div class="card"><div class="card-h">Wire colour</div><div id="wl-cols" class="wl-cols"></div></div>
          <div class="wl-btns"><button class="btn primary" id="wl-test">⚡ Power up &amp; test</button><button class="btn small" id="wl-undo">↶ Undo</button><button class="btn small" id="wl-clear">Clear my wires</button><button class="btn small" id="wl-hint">💡 Hint</button><button class="btn small" id="wl-ans">Show answer</button></div>
          <div id="wl-msg" class="wl-msg"></div>
          <div class="card"><div class="card-h">Wires <span class="small" id="wl-n"></span></div><div id="wl-wires" class="wl-wires"></div></div>
          <div class="card"><div class="card-h">Log</div><div id="wl-log" class="wl-log"></div></div>
        </aside>
      </div>`;
    document.body.appendChild(d);
    $('#wl-home').onclick = () => this.close();
    $('#wl-back').onclick = () => this.showList();
    $('#wl-pwr').onclick = () => this.setPower(!this.powered);
    $('#wl-test').onclick = () => this.test();
    $('#wl-undo').onclick = () => this.undo();
    $('#wl-clear').onclick = () => { if (!this.wires.length || this.guardPower()) return; this.hist.push(this.wires.slice()); this.wires = []; this.changed(); };
    $('#wl-hint').onclick = () => this.hint();
    $('#wl-ans').onclick = () => this.showAnswer();
    $('#wl-zi').onclick = () => this.zoom(0.8); $('#wl-zo').onclick = () => this.zoom(1.25); $('#wl-zf').onclick = () => { this.vb = this.L.vb.slice(); this.applyVB(); };
  },
  open() {
    this.ensureDom();
    App.stop && App.stop();
    $('#menu-screen').hidden = true; $('#game').hidden = true; $('#wirelab').hidden = false;
    this.showList();
  },
  close() { this.stopSim(); $('#wirelab').hidden = true; App.showMenu(); },
  showList() {
    this.stopSim(); this.L = null;
    $('#wl-list').hidden = false; $('#wl-work').hidden = true; $('#wl-back').hidden = true; $('#wl-pwr').hidden = true;
    $('#wl-title').innerHTML = '<b>🔌 Wiring Lab</b> <span class="small">wire it, power it, the simulator grades it</span>';
    const p = this.progress();
    const done = WL_LESSONS.filter(l => p[l.id] && p[l.id].done).length;
    $('#wl-list').innerHTML = `<p class="wl-intro">Click a terminal, then another terminal, to run a wire between them. Click a wire to remove it. When you think it's right, <b>Power up &amp; test</b> — the circuit simulator runs the circuit and tells you what works and what doesn't. Wire colours follow NFPA 79 habits but aren't graded.</p>
      <p class="small">${done} of ${WL_LESSONS.length} lessons complete</p>
      <div class="wl-grid">${WL_LESSONS.map((l, i) => { const st = p[l.id] || {}; return `<button class="wl-card ${st.done ? 'done' : ''}" data-wl="${l.id}"><span class="wl-num">${st.done ? '✔' : i + 1}</span><b>${l.title}</b><span class="wl-tag">${l.tag}</span>${st.done && st.shown ? '<span class="small">answer viewed</span>' : st.wires && st.wires.length && !st.done ? '<span class="small">in progress</span>' : ''}</button>`; }).join('')}</div>`;
    document.querySelectorAll('[data-wl]').forEach(b => b.onclick = () => this.start(b.dataset.wl));
  },
  start(id) {
    const L = WL_LESSONS.find(l => l.id === id);
    this.L = L; this.sel = null; this.hist = []; this.hintN = 0; this.shown = false; this.log = [];
    const st = this.progress()[id] || {};
    this.wires = (st.wires || []).map(w => w.slice());
    this.color = L.color;
    $('#wl-list').hidden = true; $('#wl-work').hidden = false; $('#wl-back').hidden = false; $('#wl-pwr').hidden = false;
    $('#wl-title').innerHTML = `<b>${L.title}</b> <span class="small">${L.tag}</span>`;
    $('#wl-task').innerHTML = `${L.intro}<ol class="wl-goal">${L.goal.map(g => `<li>${g}</li>`).join('')}</ol>`;
    $('#wl-cols').innerHTML = WL_COLORS.map(([k, c, t]) => `<button class="wl-col ${k === this.color ? 'on' : ''}" data-col="${k}" title="${t}" style="--c:${c}"></button>`).join('') + '<span class="small" id="wl-colt"></span>';
    document.querySelectorAll('[data-col]').forEach(b => b.onclick = () => { this.color = b.dataset.col; document.querySelectorAll('[data-col]').forEach(x => x.classList.toggle('on', x === b)); $('#wl-colt').textContent = WL_COLORS.find(x => x[0] === this.color)[2]; });
    $('#wl-colt').textContent = WL_COLORS.find(x => x[0] === this.color)[2];
    this.msg('');
    this.vb = L.vb.slice();
    this.powered = false;
    this.build();
    this.startSim();
  },
  def(wires) {
    const L = this.L;
    const comps = L.comps.map(c => { const o = Object.assign({}, c); if (o.program) o.program = WL_PROGRAMS[o.program](); return o; });
    const W = [];
    L.pre.forEach(([a, b], i) => W.push({ n: 'p' + i, a, b }));
    wires.forEach(([a, b], i) => W.push({ n: 'u' + i, a, b }));
    return { id: 'WL', name: L.title, comps, wires: W, layout: { areas: [], ducts: [], notes: [] }, wireColor: () => '#999' };
  },
  makeSim(wires, on) {
    const s = new Sim(this.def(wires));
    for (const c of s.list) if (c.type === 'wlsrc') c.on = !!on;
    s.settle();
    return s;
  },
  /* ----- board ----- */
  build() {
    const L = this.L;
    const prevOn = this.powered;
    this.sim = this.makeSim(this.wires, prevOn);
    const svg = $('#wl-svg');
    svg.innerHTML = '';
    svg.setAttribute('viewBox', this.vb.join(' '));
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    el('rect', { x: -2000, y: -2000, width: 6000, height: 6000, fill: '#2a333d' }, svg);
    for (let x = 0; x <= L.vb[2]; x += 40) el('line', { x1: x, y1: 0, x2: x, y2: L.vb[3], stroke: '#323c47', 'stroke-width': 1 }, svg);
    for (let y = 0; y <= L.vb[3]; y += 40) el('line', { x1: 0, y1: y, x2: L.vb[2], y2: y, stroke: '#323c47', 'stroke-width': 1 }, svg);
    const gComp = el('g', {}, svg), gWire = el('g', {}, svg), gTerm = el('g', {}, svg);
    this.gAns = el('g', { 'pointer-events': 'none' }, svg);
    this.termPos = {};
    for (const c of this.sim.list) {
      const T = TYPES[c.type];
      const g = el('g', { transform: `translate(${c.x},${c.y})`, class: 'comp' }, gComp);
      T.render(c, g, this);
      g.addEventListener('click', (e) => { if (this.dragMoved || e.target.closest('.pbtn, .clickable')) return; this.compPop(c, e); });
      for (const [n, x, y, dir] of T.terms(c)) {
        const id = c.id + '.' + n, ax = c.x + x, ay = c.y + y;
        this.termPos[id] = { x: ax, y: ay, dir, n, c };
        const tg = el('g', { class: 'term' + (this.sel === id ? ' wl-sel' : '') }, gTerm);
        el('circle', { cx: ax, cy: ay, r: 6.5, class: 'screw' }, tg);
        el('line', { x1: ax - 4, y1: ay, x2: ax + 4, y2: ay, stroke: '#555', 'stroke-width': 1.5 }, tg);
        if (this.sel === id) el('circle', { cx: ax, cy: ay, r: 13, fill: 'none', stroke: '#ffeb3b', 'stroke-width': 3 }, tg);
        const hit = el('circle', { cx: ax, cy: ay, r: 12, class: 'hit', 'data-term': id }, tg);
        el('text', { x: ax + (dir === 'up' || dir === 'down' ? 0 : -14), y: ay + (dir === 'up' ? 18 : dir === 'down' ? -11 : 4), class: 'tname', 'text-anchor': 'middle', text: T.tlabel ? T.tlabel(c, n) : n }, tg);
        hit.addEventListener('click', (e) => { e.stopPropagation(); if (this.dragMoved) return; this.onTerm(id); });
        hit.addEventListener('pointerenter', (e) => App.tip(e, `<b>${this.cname(c)}</b> · ${T.tlabel ? T.tlabel(c, n) : n}${this.sel && this.sel !== id ? ' — click to wire from ' + this.tname(this.sel) : ''}`));
        hit.addEventListener('pointerleave', () => App.tip(null));
      }
    }
    L.pre.forEach(([a, b]) => this.drawWire(gWire, a, b, L.color, true));
    this.wires.forEach(([a, b, col], i) => this.drawWire(gWire, a, b, col || L.color, false, i));
    this.setupPan(svg);
    this.refresh();
    this.renderWires();
  },
  cname(c) { return c.label || c.legend || c.id; },
  tname(id) { const p = this.termPos[id]; if (!p) return id; const T = TYPES[p.c.type]; return `${this.cname(p.c)} ${T.tlabel ? T.tlabel(p.c, p.n) : p.n}`; },
  path(a, b) {
    const p = this.termPos[a], q = this.termPos[b];
    const d = (t) => t.dir === 'up' ? [0, -1] : t.dir === 'down' ? [0, 1] : t.dir === 'left' ? [-1, 0] : [1, 0];
    const k = Math.min(140, 40 + Math.hypot(q.x - p.x, q.y - p.y) * 0.25);
    const [dx1, dy1] = d(p), [dx2, dy2] = d(q);
    return `M${p.x},${p.y} C${p.x + dx1 * k},${p.y + dy1 * k} ${q.x + dx2 * k},${q.y + dy2 * k} ${q.x},${q.y}`;
  },
  drawWire(g, a, b, col, locked, i) {
    if (!this.termPos[a] || !this.termPos[b]) return;
    const c = (WL_COLORS.find(x => x[0] === col) || WL_COLORS[1])[1];
    const d = this.path(a, b);
    const w = el('g', { class: 'wl-wire' + (locked ? ' locked' : '') }, g);
    el('path', { d, fill: 'none', stroke: '#0009', 'stroke-width': 7, 'stroke-linecap': 'round' }, w);
    el('path', { d, fill: 'none', stroke: c, 'stroke-width': 4.5, 'stroke-linecap': 'round', opacity: locked ? 0.75 : 1 }, w);
    if (!locked) {
      const hit = el('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': 16, class: 'wl-whit' }, w);
      hit.addEventListener('click', (e) => { e.stopPropagation(); if (this.dragMoved) return; this.removeWire(i); });
      hit.addEventListener('pointerenter', (e) => App.tip(e, `${this.tname(a)} → ${this.tname(b)} · click to remove`));
      hit.addEventListener('pointerleave', () => App.tip(null));
    }
  },
  renderWires() {
    $('#wl-n').textContent = `(${this.wires.length} yours, ${this.L.pre.length} pre-wired)`;
    $('#wl-wires').innerHTML = this.wires.length ? this.wires.map(([a, b, col], i) => `<div class="wl-w"><i style="background:${(WL_COLORS.find(x => x[0] === col) || WL_COLORS[1])[1]}"></i>${this.tname(a)} → ${this.tname(b)} <button class="btn tiny" data-rw="${i}">✕</button></div>`).join('') : '<span class="small">No wires yet. Click a terminal to start.</span>';
    document.querySelectorAll('[data-rw]').forEach(b => b.onclick = () => this.removeWire(+b.dataset.rw));
  },
  guardPower() { if (this.powered) { this.msg('⚠ Turn the power OFF before you touch the wiring. (On the job: lock it out and test before touch.)', 'bad'); return true; } return false; },
  onTerm(id) {
    if (this.guardPower()) return;
    if (!this.sel) { this.sel = id; this.build(); this.msg(`Wiring from <b>${this.tname(id)}</b> — click the terminal at the other end (or the same terminal to cancel).`); return; }
    const a = this.sel; this.sel = null;
    if (a === id) { this.build(); this.msg(''); return; }
    const pa = this.termPos[a], pb = this.termPos[id];
    if (pa.c === pb.c && pa.c.type === 'wlsrc') { this.build(); this.msg('⚠ That wire would go straight across the supply — a dead short. Not placed.', 'bad'); return; }
    if (this.wires.some(([x, y]) => (x === a && y === id) || (x === id && y === a)) || this.L.pre.some(([x, y]) => (x === a && y === id) || (x === id && y === a))) { this.build(); this.msg('Those two terminals are already wired together.'); return; }
    this.hist.push(this.wires.slice());
    this.wires.push([a, id, this.color]);
    const n = this.landed(a), m = this.landed(id);
    this.changed();
    this.msg(`Wire added: ${this.tname(a)} → ${this.tname(id)}${n > 2 || m > 2 ? ' <span class="small">(more than two wires on one screw — on a real panel use a jumper or a second terminal)</span>' : ''}`);
  },
  landed(t) { return this.wires.filter(([a, b]) => a === t || b === t).length + this.L.pre.filter(([a, b]) => a === t || b === t).length; },
  removeWire(i) { if (this.guardPower()) return; this.hist.push(this.wires.slice()); const [w] = this.wires.splice(i, 1); this.changed(); this.msg(`Removed: ${this.tname(w[0])} → ${this.tname(w[1])}`); },
  undo() { if (this.guardPower() || !this.hist.length) return; this.wires = this.hist.pop(); this.changed(); },
  changed() { this.save(this.L.id, { wires: this.wires }); this.build(); },
  /* ----- live power ----- */
  startSim() { this.stopSim(); this.timer = setInterval(() => this.tick(), 100); },
  stopSim() { if (this.timer) clearInterval(this.timer); this.timer = null; },
  tick() {
    if (!this.sim || $('#wirelab').hidden) return;
    this.sim.step(0.1);
    if (this.sim.events.length) { for (const e of this.sim.events) this.addLog(e); this.sim.events = []; }
    this.refresh();
  },
  refresh() { if (!this.sim) return; for (const c of this.sim.list) { const T = TYPES[c.type]; if (T.refresh) try { T.refresh(c); } catch (e) { } } },
  setPower(on) {
    this.powered = on; this.sel = null;
    for (const c of this.sim.list) if (c.type === 'wlsrc') { c.on = on; if (on) c.tripped = false; }
    this.sim.settle(); this.refresh();
    $('#wl-pwr').textContent = on ? '⏻ Power OFF' : '⏻ Power ON';
    $('#wl-pwr').classList.toggle('danger', on);
    this.addLog(on ? 'Power ON — operate the buttons to try it' : 'Power OFF');
    if (!on) this.build();
  },
  breaker(c) { if (!this.powered) { this.setPower(true); return; } if (c.tripped) { c.tripped = false; this.addLog('Breaker reset'); } else this.setPower(false); },
  addLog(m) { this.log = (this.log || []).concat([m]).slice(-30); const L = $('#wl-log'); if (L) { L.innerHTML = this.log.map(x => `<div>${x}</div>`).join(''); L.scrollTop = 1e6; } },
  say(m) { this.msg(m); },
  pressPB(c, down) { c.pressed = down; if (down) this.addLog(`Pressed ${c.legend}`); },
  toggleEstop(c) { c.pressed = !c.pressed; this.addLog(c.pressed ? 'E-STOP pushed in' : 'E-STOP released'); },
  turnSel(c, i) { c.pos = i; this.addLog(`${c.legend} → ${c.positions[i]}`); },
  resetOL(c) { if (!c.tripped) { this.msg(`${c.label} wasn't tripped.`); return; } c.tripped = false; c.heat = 0; this.addLog(`${c.label} reset`); },
  pushArmature() { this.msg('Not needed in the lab — power it up and press the buttons instead.'); },
  showTab() { const p = this.sim.c.PLC; if (p) this.msg(`PLC ${p.powered ? 'powered' : 'NOT powered'} · inputs ${p.inp.map((v, i) => v ? 'I' + i : '').filter(Boolean).join(' ') || 'all off'} · outputs ${p.out.map((v, i) => v ? 'Q' + i : '').filter(Boolean).join(' ') || 'all off'}${p.mA ? ` · AI0 ${p.mA.toFixed(1)} mA = ${p.ai[0].toFixed(0)}` : ''}`); },
  setDS() { }, lock() { },
  compPop(c, e) {
    const T = TYPES[c.type];
    const items = [];
    if (T.menu) try { for (const m of T.menu(c, this)) if (!m.repair && !m.disabled && !/laptop|armature/i.test(m.label)) items.push(m); } catch (err) { }
    if (c.type === 'overload') items.push({ label: 'Press the TEST button (trips the overload)', run: () => { c.tripped = true; this.addLog(`${c.label} tripped with the test button`); } });
    let insp = ''; try { insp = T.inspect ? T.inspect(c, this.sim) : ''; } catch (err) { }
    const pop = $('#popup');
    pop.innerHTML = `<div class="pop-h">${this.cname(c)}</div>${insp ? `<div class="pop-txt">${insp}</div>` : ''}${items.map((m, i) => `<button class="pop-i" data-pi="${i}">${m.label}</button>`).join('')}<button class="pop-i" data-pi="x">Close</button>`;
    pop.style.display = 'block';
    const r = pop.getBoundingClientRect();
    pop.style.left = Math.min(e.clientX, innerWidth - r.width - 8) + 'px'; pop.style.top = Math.min(e.clientY, innerHeight - r.height - 8) + 'px';
    pop.querySelectorAll('[data-pi]').forEach(b => b.onclick = (ev) => { ev.stopPropagation(); pop.style.display = 'none'; if (b.dataset.pi !== 'x') { items[+b.dataset.pi].run(); this.refresh(); } });
  },
  /* ----- pan/zoom ----- */
  setupPan(svg) {
    if (svg._wl) return; svg._wl = true;
    let drag = null;
    svg.addEventListener('pointerdown', (e) => { this.dragMoved = false; if (e.target.closest('.clickable, .pbtn, .hit, .wl-whit')) return; drag = { x: e.clientX, y: e.clientY, vb: this.vb.slice() }; });
    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) this.dragMoved = true;
      if (!this.dragMoved) return;
      const r = svg.getBoundingClientRect(), s = Math.max(this.vb[2] / r.width, this.vb[3] / r.height);
      this.vb[0] = drag.vb[0] - dx * s; this.vb[1] = drag.vb[1] - dy * s; this.applyVB();
    });
    window.addEventListener('pointerup', () => { drag = null; setTimeout(() => { this.dragMoved = false; }, 0); });
    svg.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.15 : 0.87); }, { passive: false });
  },
  zoom(f) { const v = this.vb, cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2; v[2] *= f; v[3] *= f; v[0] = cx - v[2] / 2; v[1] = cy - v[3] / 2; this.applyVB(); },
  applyVB() { $('#wl-svg').setAttribute('viewBox', this.vb.join(' ')); },
  /* ----- grading ----- */
  nets(pairs) {
    const p = {};
    const f = (x) => { if (p[x] === undefined) p[x] = x; while (p[x] !== x) { p[x] = p[p[x]]; x = p[x]; } return x; };
    for (const [a, b] of pairs) p[f(a)] = f(b);
    return (a, b) => f(a) === f(b);
  },
  run(wires) {
    const s = this.makeSim(wires, true);
    const same = this.nets(this.L.pre.concat(wires));
    const T = {
      s, c: s.c,
      run(sec) { for (let i = 0; i < Math.round(sec * 10); i++) s.step(0.1); },
      press(id) { s.c[id].pressed = true; this.run(0.5); },
      release(id) { s.c[id].pressed = false; this.run(0.5); },
      tap(id) { this.press(id); this.release(id); },
      netHas: (a, b) => same(a, b),
      series: (f, a, b) => !same(a, b) && ((same(a, f + '.1') && same(b, f + '.2')) || (same(a, f + '.2') && same(b, f + '.1'))),
    };
    T.run(0.5);
    let err = null;
    try { err = this.L.check(T); } catch (e) { err = 'The test couldn\'t run on this wiring (' + e.message + ').'; }
    const boom = s.events.filter(e => /💥/.test(e));
    const blown = s.list.filter(c => (c.type === 'fuse' && c.f.blown) || (c.type === 'wlsrc' && c.tripped));
    if (boom.length || blown.length) err = `${boom[0] || 'A fuse blew.'} — you\'ve wired a short circuit. Look for a wire that connects a hot point straight to the return (N, 0 V or ground) without a load in between, or two different phases together.`;
    return { err, s };
  },
  compare() {
    const ua = this.nets(this.L.pre.concat(this.wires)), an = this.nets(this.L.pre.concat(this.L.ans));
    const missing = this.L.ans.filter(([a, b]) => !ua(a, b));
    const extra = this.wires.filter(([a, b]) => !an(a, b));
    return { missing, extra };
  },
  test() {
    if (this.powered) this.setPower(false);
    if (!this.wires.length) { this.msg('Run some wires first: click a terminal, then the terminal at the other end.', 'bad'); return; }
    const { err } = this.run(this.wires);
    if (err) {
      const { missing, extra } = this.compare();
      const cmp = missing.length || extra.length ? `<div class="small">Compared with the print: ${missing.length ? `${missing.length} connection${missing.length > 1 ? 's' : ''} missing` : 'nothing missing'}${extra.length ? `, ${extra.length} wire${extra.length > 1 ? 's' : ''} that land somewhere they shouldn't` : ''}.</div>` : '';
      this.msg(`❌ ${err}${cmp}`, 'bad');
      this.addLog('Test FAILED');
      this.save(this.L.id, { tries: ((this.progress()[this.L.id] || {}).tries || 0) + 1 });
      return;
    }
    const first = !(this.progress()[this.L.id] || {}).done;
    this.save(this.L.id, { done: true, shown: this.shown || (this.progress()[this.L.id] || {}).shown || false });
    this.addLog('Test PASSED');
    const { extra } = this.compare();
    const idx = WL_LESSONS.indexOf(this.L), next = WL_LESSONS[idx + 1];
    $('#modal').innerHTML = `<div class="modal-card"><h2>✅ It works!</h2><p>${this.L.title}${first ? ' — lesson complete.' : '.'}</p>
      ${extra.length ? '<p class="small">Your wiring works, but it isn\'t laid out exactly like the print. That\'s fine as long as the circuit does the same thing — just make sure the next person can follow it from the drawings.</p>' : ''}
      <p class="wl-learn">📘 ${this.L.learn}</p>
      <div class="modal-btns"><button class="btn" id="wl-m-play">Keep it powered and play with it</button>${next ? `<button class="btn primary" id="wl-m-next">Next: ${next.title}</button>` : '<button class="btn primary" id="wl-m-list">Back to lessons</button>'}</div></div>`;
    $('#modal').style.display = 'flex';
    $('#wl-m-play').onclick = () => { $('#modal').style.display = 'none'; this.build(); this.setPower(true); };
    if (next) $('#wl-m-next').onclick = () => { $('#modal').style.display = 'none'; this.start(next.id); };
    else $('#wl-m-list').onclick = () => { $('#modal').style.display = 'none'; this.showList(); };
  },
  hint() {
    const H = this.L.hints;
    if (this.hintN < H.length) { this.msg(`💡 ${H[this.hintN]}`); this.hintN++; return; }
    const { missing, extra } = this.compare();
    if (extra.length) { this.msg(`💡 This wire doesn't belong: <b>${this.tname(extra[0][0])} → ${this.tname(extra[0][1])}</b>`); return; }
    if (missing.length) { this.msg(`💡 Still needed: a connection between <b>${this.tname(missing[0][0])}</b> and <b>${this.tname(missing[0][1])}</b>`); return; }
    this.msg('💡 Your wiring matches the print. Power up &amp; test!');
  },
  showAnswer() {
    this.shown = true;
    const g = this.gAns; g.innerHTML = '';
    for (const [a, b] of this.L.ans) {
      el('path', { d: this.path(a, b), fill: 'none', stroke: '#b388ff', 'stroke-width': 3, 'stroke-dasharray': '8 6', opacity: 0.9 }, g);
    }
    this.msg(`Answer shown as purple dashed lines:<ul class="small">${this.L.ans.map(([a, b]) => `<li>${this.tname(a)} → ${this.tname(b)}</li>`).join('')}</ul><button class="btn small" id="wl-ans-use">Wire it for me</button>`);
    $('#wl-ans-use').onclick = () => { if (this.guardPower()) return; this.hist.push(this.wires.slice()); this.wires = this.L.ans.map(([a, b]) => [a, b, this.L.color]); this.changed(); this.msg('Wired from the answer. Power up &amp; test to see it work.'); };
  },
  msg(h, cls) { const m = $('#wl-msg'); if (!m) return; m.className = 'wl-msg' + (cls ? ' ' + cls : ''); m.innerHTML = h; },
};

/* home tile */
(function () {
  const rm = App.renderMenu;
  App.renderMenu = function () {
    rm.call(this);
    const q = $('#quick'); if (!q || $('#qp-wl')) return;
    const p = WireLab.progress(), done = WL_LESSONS.filter(l => p[l.id] && p[l.id].done).length;
    q.insertAdjacentHTML('beforeend', `<button class="qp wl" id="qp-wl"><span class="qi">🔌</span><b>Wiring Lab</b><span>Wire start/stop circuits, motors, PLC I/O (Allen-Bradley &amp; Siemens), sensors, 4-20 mA and safety relays — then power up and test. ${done}/${WL_LESSONS.length} done</span></button>`);
    $('#qp-wl').onclick = () => WireLab.open();
  };
})();

/* primers for the food-plant PLCs */
PRIMERS.push(
  { id: 'brands', t: 'Allen-Bradley vs Siemens: I/O addresses & terminals', b: `<p>Same electricity, different names. Know both, because most plants have both.</p>
    <table class="lr-tbl"><tr><th></th><th>Allen-Bradley (CompactLogix / Studio 5000)</th><th>Siemens (S7-1200 / TIA Portal)</th></tr>
    <tr><td>Digital input</td><td><code>Local:1:I.Data.3</code> (slot 1, point 3), shown with an alias tag like <code>Infeed_PE</code></td><td><code>%I0.3</code> (byte 0, bit 3), tag in quotes: <code>"Infeed_PE"</code></td></tr>
    <tr><td>Digital output</td><td><code>Local:2:O.Data.1</code></td><td><code>%Q0.1</code></td></tr>
    <tr><td>Analog input</td><td><code>Local:3:I.Ch0Data</code> (scaled in the module config)</td><td><code>%IW96</code> raw 0-27648, scaled with <code>NORM_X</code> / <code>SCALE_X</code></td></tr>
    <tr><td>Input common</td><td>DC COM</td><td>1M</td></tr>
    <tr><td>Output supply</td><td>VDC (and DC COM)</td><td>3L+ / 3M (on a DC/DC/DC CPU)</td></tr>
    <tr><td>Input terminals</td><td>IN0 … IN15</td><td>DI a.0 … a.7 (marked .0 … .7)</td></tr>
    <tr><td>Timer</td><td>TON with .PRE/.ACC/.DN (ms)</td><td>IEC TON with PT/ET/Q (time literal T#2s)</td></tr></table>
    <ul><li>Both cards here are <b>sinking</b> inputs (current flows in from a +24 V device), so 3-wire sensors must be <b>PNP</b>.</li>
    <li>Going online: Studio 5000 shows live tag values and highlights true rungs green. TIA Portal's "Monitor all" does the same with green solid/blue dashed lines.</li>
    <li>Forcing: Studio 5000 shows "I/O Forced" in yellow at the top. TIA uses a force table, and the CPU's MAINT LED lights. Remove all forces before you leave.</li></ul>` },
  { id: 'foodline', t: 'Food lines: metal detectors, rejects & CIP', b: `<p>In food plants, some devices are <b>CCPs</b> (critical control points). A metal detector that doesn't reject is a recall, not just downtime.</p>
    <ul><li><b>Metal detector + reject:</b> the head sees metal, the PLC times the pack to the reject point and fires the air blast, then a <b>reject-confirm</b> sensor proves it fell in the bin. Fail-safe design: the detector's "healthy" relay is closed when OK, a locked reject bin and good air pressure are run permissives, and any missed confirm stops the line.</li>
    <li>Never turn down sensitivity to stop false rejects — find the cause (wet product, vibration, a loose metal part near the aperture). Settings changes need QA sign-off, and every product since the last good test pack is on hold if a test fails.</li>
    <li><b>CIP (clean-in-place):</b> hot caustic is pumped through the lines. Verification needs <b>time, temperature, concentration (conductivity) and flow</b> all in spec. A wrong temperature scaling or an empty chemical drum means the line isn't clean even though the HMI looks fine.</li>
    <li>Route proving (swing panel / U-bend proxes) keeps caustic out of product lines. Never jumper one.</li>
    <li>Washdown: IP69K sensors, sealed cord grips, junction-box covers on. Water inside a motor or sensor is a very common first-shift failure.</li></ul>` });
