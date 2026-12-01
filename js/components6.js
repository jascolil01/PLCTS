'use strict';
/* Tool hooks: clamp-mode loads, loop calibrator connections, thermal-camera temperatures */

/* ---------- clamp mode: loads draw their real running current ---------- */
(function () {
  const me = TYPES.motor.elements;
  TYPES.motor.elements = function (c, E, s) {
    if (!(s && s.clampMode)) return me.call(this, c, E, s);
    for (let i = 1; i <= 3; i++) {
      if (c.f['open' + i]) continue;
      const v = s.vac(P(c, 'T' + i), P(c, '_n')), I = c.I[i - 1] || 0;
      E.push({ k: 'R', a: P(c, 'T' + i), b: P(c, '_n'), r: I > 0.01 && v > 1 ? v / I : 1e6 });
    }
    if (c.f.gnd1) E.push({ k: 'R', a: P(c, 'T1'), b: 'GND', r: 0.5 });
    if (c.f.wet) E.push({ k: 'R', a: P(c, '_n'), b: 'GND', r: 3e5 });
    if (c.ptc && !c.f.ptcOpen) E.push({ k: 'R', a: P(c, 'P1'), b: P(c, 'P2'), r: c.temp > 0.9 ? 4500 : 150 });
  };
  const ve = TYPES.vfd.elements;
  TYPES.vfd.elements = function (c, E, s) {
    const n0 = E.length;
    ve.call(this, c, E, s);
    if (s && s.clampMode && c.bus) {
      const m = s.c[s.def.motor];
      const im = m ? (m.I[0] + m.I[1] + m.I[2]) / 3 : 0;
      const Iin = 0.35 + im * Math.min(1, c.freq / 60) * 0.95;
      for (let k = n0; k < n0 + 3; k++) E[k].r = 277 / Iin;
    }
  };
})();

/* ---------- loop calibrator: replace a 2-wire transmitter with a current sink ---------- */
function loopCal(T) {
  T.loop = ['+', '-'];
  T.calEls = function (c, E, s, cal) {
    if (cal.starved) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 1e5 });
    else E.push({ k: 'I', a: P(c, '+'), b: P(c, '-'), dc: cal.val / 1000 });
  };
  T.calUnit = 'mA';
}
loopCal(TYPES.ptx); loopCal(TYPES.ust);
TYPES.rtd.calUnit = '°C'; TYPES.tc.calUnit = '°C';

/* PLC analog inputs: lift the field wires and source a signal straight into the input */
const PLC2_CAL = {
  AI0: { terms: ['AI0+', 'AI0-'], unit: 'mA' }, AI1: { terms: ['AI1+', 'AI1-'], unit: 'mA' },
  RTD: { terms: ['RTD+', 'RTD-'], unit: '°C' }, TC: { terms: ['TC+', 'TC-'], unit: '°C' },
};
TYPES.plc2.calChannels = (c) => Object.keys(PLC2_CAL).filter(k => TYPES.plc2.bot(c).includes(PLC2_CAL[k].terms[0]));
TYPES.plc2.calEls = function (c, E, s, cal) {
  this.elements(c, E, s);
  const [p, m] = PLC2_CAL[cal.ch].terms;
  if (cal.ch === 'RTD') E.push({ k: 'R', a: P(c, p), b: P(c, m), r: 100 * (1 + 0.00385 * cal.val) });
  else if (cal.ch === 'TC') { E.push({ k: 'V', a: P(c, '_tc'), b: P(c, m), dc: 0.0517e-3 * (cal.val - 25) }); E.push({ k: 'R', a: P(c, '_tc'), b: P(c, p), r: 1 }); }
  else E.push({ k: 'I', a: P(c, m), b: P(c, p), dc: cal.val / 1000 });
};
(function () {
  const po = TYPES.plc2.ohms;
  TYPES.plc2.ohms = function (c, E, s) {
    po.call(this, c, E, s);
    if (s && s.cal && s.cal.id === c.id) {
      if (s.cal.ch === 'RTD') E.push({ k: 'R', a: P(c, 'RTD+'), b: P(c, 'RTD-'), r: 100 * (1 + 0.00385 * s.cal.val) });
      if (s.cal.ch === 'TC') E.push({ k: 'R', a: P(c, 'TC+'), b: P(c, 'TC-'), r: 1 });
    }
  };
})();

/* ---------- thermal camera: surface temperature of a component (°C) ---------- */
const AMB = 27;
function compTemp(c, s) {
  const T = TYPES[c.type];
  if (T.temp) return T.temp(c, s);
  const out = c.x >= 940 ? 22 : AMB;
  switch (c.type) {
    case 'motor': {
      let t = out + (c.state === 'run' ? 22 : c.state === 'hum' ? 40 : 0) + c.temp * 85;
      if (c.state === 'run' && c.f.bearing) t += 45;
      if (c.state === 'run' && c.f.lowV) t += 55;
      return t;
    }
    case 'overload': { const m = s.c[c.motor]; const I = m ? Math.max(...m.I) : 0; return AMB + 10 * Math.pow(I / (c.f.lowSetting ? 2.5 : c.FLA), 2) + c.heat * 25; }
    case 'contactor': {
      const v = TYPES.contactor.dc(c) ? Math.abs(s.vdc(P(c, 'A1'), P(c, 'A2'))) : s.vac(P(c, 'A1'), P(c, 'A2'));
      if (c.f.coilShort && v > 5) return 160;
      if (c.chatter) return 72;
      return AMB + (v > 0.5 * TYPES.contactor.rated(c) ? (c.f.mechJam ? 95 : 18) : 0);
    }
    case 'xfmr': return AMB + (s.vac(P(c, 'H1'), P(c, 'H2')) > 300 ? 16 : 0);
    case 'vfd': return AMB + (c.bus ? 8 : 0) + (c.run ? 10 * c.freq / 60 : 0) + c.temp * 45;
    case 'psu': return AMB + (c.on ? 12 : 0);
    case 'plc': case 'plc2': return AMB + (c.powered ? 9 : 0);
    case 'pilot': return c.lit ? AMB + 20 : AMB;
    case 'heater': { const v = s.vac(P(c, '1'), P(c, '2')); return c.f.open ? AMB + 4 : AMB + Math.min(260, v * v / 77 / 10); }
    case 'press': return c.T;
    case 'rtd': case 'tc': { const p = s.c[c.press]; return p ? p.T : out; }
    case 'bres': return AMB + (c.hot || 0);
    case 'fuse': return AMB + 2;
    default: return out;
  }
}
// temperature at a terminal: I²R heating of bad connections, plus heat soaked from its component
function termTemp(t, s) {
  const id = t.split('.')[0], c = s.c[id];
  let T = c ? AMB + Math.max(0, compTemp(c, s) - AMB) * 0.45 : AMB;
  if (c && c.x >= 940) T -= 5;
  const segs = s.segsAt(t);
  const amps = () => segs.reduce((a, i) => Math.max(a, Math.abs(s.segAmps(i).ac) + Math.abs(s.segAmps(i).dc)), 0);
  const r = s.hiR.get(t);
  if (r) { const I = amps(); T += Math.min(380, 3.2 * I * I * r); }
  const it = s.inter.get(t);
  if (it && it.kind === 'heat') T += 30 + 150 * it.heat;
  if (/^(\d?L\d|T\d)$/.test(s.wireNum(t) || '') && !r) { const m = s.c[s.def.motor]; if (m) T += 0.08 * Math.pow(Math.max(...m.I), 2) / 4; }
  return T;
}
