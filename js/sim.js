'use strict';
class Sim {
  constructor(def) {
    this.def = def;
    this.c = {};
    this.list = [];
    for (const cd of def.comps) {
      const c = JSON.parse(JSON.stringify(cd));
      c.f = c.f || {};
      if (cd.program) c.program = cd.program;
      TYPES[c.type].init(c, this);
      this.c[c.id] = c;
      this.list.push(c);
    }
    this.wires = def.wires;
    this.loose = new Set();
    this.shorts = new Set();
    this.t = 0;
    this.events = [];
    this.solve();
  }
  event(msg) { this.events.push(msg); }
  wireOK(w) { return !this.loose.has(w.a) && !this.loose.has(w.b); }
  elements() {
    const E = [];
    for (const c of this.list) TYPES[c.type].elements(c, E, this);
    for (const w of this.wires) if (this.wireOK(w)) E.push({ k: 'S', a: w.a, b: w.b });
    for (const t of this.shorts) E.push({ k: 'R', a: t, b: 'GND', r: 0.05 });
    return E;
  }
  ohmElements() {
    const E = [];
    for (const c of this.list) TYPES[c.type].ohms(c, E, this);
    for (const w of this.wires) if (this.wireOK(w)) E.push({ k: 'S', a: w.a, b: w.b });
    for (const t of this.shorts) E.push({ k: 'R', a: t, b: 'GND', r: 0.05 });
    return E;
  }
  solve() {
    const E = this.elements();
    this.ac = Solver.voltages(E, 'ac');
    this.dc = Solver.voltages(E, 'dc');
  }
  vac(a, b) { const x = this.ac.v(a), y = this.ac.v(b); return Math.hypot(x[0] - y[0], x[1] - y[1]); }
  vdc(a, b) { return this.dc.v(a)[0] - this.dc.v(b)[0]; }
  ohms(a, b) { return Solver.resistance(this.ohmElements(), a, b); }
  settle() {
    for (let i = 0; i < 16; i++) {
      this.solve();
      let ch = false;
      for (const c of this.list) { const t = TYPES[c.type]; if (t.settle && t.settle(c, this)) ch = true; }
      if (!ch) break;
    }
  }
  step(dt) {
    for (const c of this.list) { const t = TYPES[c.type]; if (t.update) t.update(c, this, dt); }
    this.settle();
    this.t += dt;
  }
  activeFaults() {
    const out = [];
    for (const c of this.list) for (const k in c.f) if (c.f[k]) out.push(c.id + ':' + k);
    for (const t of this.loose) out.push('loose:' + t);
    for (const t of this.shorts) out.push('short:' + t);
    return out;
  }
}
if (typeof module !== 'undefined') module.exports = Sim;
