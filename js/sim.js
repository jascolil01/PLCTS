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
    this.wires = def.wires.map(w => Object.assign({}, w));
    this.wireByTerm = {};
    for (const w of this.wires) { this.wireByTerm[w.a] = w.n; this.wireByTerm[w.b] = w.n; }
    this.loose = new Set();      // open connection at a terminal
    this.shorts = new Set();     // bolted fault to ground at a terminal
    this.leaks = new Map();      // insulation leakage to ground: term -> ohms
    this.inter = new Map();      // intermittent connection: term -> {kind, open, heat, t, comp}
    this.bridges = [];
    this.hiR = new Map();        // high-resistance (loose/corroded) connection at a terminal: term -> ohms           // conductors shorted together: [termA, termB]
    this.ghost = false;          // capacitive coupling between conductors in the door cable
    this.swapped = false;        // two motor leads swapped
    this.lifted = new Set();     // terminals whose field wires were lifted for a calibrator
    this.cal = null;             // loop calibrator connection {id, ch, val}
    this.t = 0;
    this.events = [];
    this.solve();
  }
  event(msg) { this.events.push(msg); }
  wireNum(t) { return this.wireByTerm[t]; }
  termOpen(t) { if (this.loose.has(t) || this.lifted.has(t)) return true; const i = this.inter.get(t); return !!(i && i.open); }
  wireOK(w) { return !this.termOpen(w.a) && !this.termOpen(w.b); }
  swapLeads(a, b) {
    for (const w of this.wires) {
      if (w.a === a) w.a = b; else if (w.a === b) w.a = a;
      if (w.b === a) w.b = b; else if (w.b === b) w.b = a;
    }
    this.wireByTerm = {};
    for (const w of this.wires) { this.wireByTerm[w.a] = w.n; this.wireByTerm[w.b] = w.n; }
    this.swapped = !this.swapped;
  }
  common(E, skip) {
    for (let i = 0; i < this.wires.length; i++) {
      const w = this.wires[i];
      if (i === skip || !this.wireOK(w)) continue;
      const r = (this.hiR.get(w.a) || 0) + (this.hiR.get(w.b) || 0);
      E.push(r ? { k: 'R', a: w.a, b: w.b, r } : { k: 'S', a: w.a, b: w.b });
    }
    for (const t of this.shorts) E.push({ k: 'R', a: t, b: 'GND', r: 0.05 });
    for (const [t, r] of this.leaks) E.push({ k: 'R', a: t, b: 'GND', r });
    for (const [a, b] of this.bridges) E.push({ k: 'S', a, b });
  }
  compElements(E) {
    for (const c of this.list) {
      const T = TYPES[c.type];
      if (this.cal && this.cal.id === c.id && T.calEls) T.calEls(c, E, this, this.cal);
      else T.elements(c, E, this);
    }
  }
  elements(skip) {
    const E = [];
    this.compElements(E);
    this.common(E, skip);
    if (this.ghost && this.def.ghost) for (const t of this.def.ghost.terms) E.push({ k: 'R', a: t, b: this.def.ghost.src, r: 5e6 });
    return E;
  }
  // wire segments landed on a terminal
  segsAt(t) { const r = []; this.wires.forEach((w, i) => { if (w.a === t || w.b === t) r.push(i); }); return r; }
  // current in one wire segment (clamp meter / loop calibrator in series). Loads use their
  // real running current (motors, drives) and the control transformer reflects its load.
  segAmps(i) {
    if (!this._amp || this._amp.t !== this.t) this._amp = { t: this.t, m: new Map() };
    if (this._amp.m.has(i)) return this._amp.m.get(i);
    const w = this.wires[i];
    let v = { ac: 0, dc: 0 };
    if (w && this.wireOK(w)) {
      this.clampMode = true;
      const E = this.elements(i);
      this.clampMode = false;
      const r = (this.hiR.get(w.a) || 0) + (this.hiR.get(w.b) || 0) + 1e-4;
      E.push({ k: 'R', a: w.a, b: w.b, r });
      const ac = Solver.voltages(E, 'ac', { refl: true }), dc = Solver.voltages(E, 'dc', { refl: true });
      const x = ac.v(w.a), y = ac.v(w.b);
      v = { ac: Math.hypot(x[0] - y[0], x[1] - y[1]) / r, dc: (dc.v(w.a)[0] - dc.v(w.b)[0]) / r };
    }
    this._amp.m.set(i, v);
    return v;
  }
  ohmElements() {
    const E = [];
    for (const c of this.list) TYPES[c.type].ohms(c, E, this);
    this.common(E);
    return E;
  }
  solve() {
    const E = this.elements();
    this.ac = Solver.voltages(E, 'ac');
    this.dc = Solver.voltages(E, 'dc');
    // a 2-wire loop simulator needs ~8 V of loop power; with less it can't regulate
    const cal = this.cal;
    if (cal && cal.loop && !cal.starved) {
      const c = this.c[cal.id], T = TYPES[c.type];
      const [p, m] = T.loop;
      if (this.vdc(P(c, p), P(c, m)) < 8) { cal.starved = true; this.solve(); }
    }
  }
  vac(a, b) { const x = this.ac.v(a), y = this.ac.v(b); return Math.hypot(x[0] - y[0], x[1] - y[1]); }
  vdc(a, b) { return this.dc.v(a)[0] - this.dc.v(b)[0]; }
  ohms(a, b) { return Solver.resistance(this.ohmElements(), a, b); }
  // AC voltage read by a low-impedance (LoZ) meter that loads the circuit with r ohms
  vacLoaded(a, b, r) {
    const E = this.elements();
    E.push({ k: 'R', a, b, r });
    const s = Solver.voltages(E, 'ac');
    const x = s.v(a), y = s.v(b);
    return Math.hypot(x[0] - y[0], x[1] - y[1]);
  }
  phasor(a) { return this.ac.v(a); }
  settle() {
    for (let i = 0; i < 16; i++) {
      this.solve();
      let ch = false;
      for (const c of this.list) { const t = TYPES[c.type]; if (t.settle && t.settle(c, this)) ch = true; }
      if (!ch) break;
    }
  }
  updateIntermittent(dt) {
    const mtr = this.c[this.def.motor];
    for (const [t, st] of this.inter) {
      if (st.kind === 'vib') {
        if (st.open) { st.t -= dt; if (st.t <= 0) st.open = false; }
        else if (mtr && mtr.state === 'run' && Math.random() < dt / (st.mean || 7)) { st.open = true; st.t = 0.4 + Math.random() * 0.6; }
      } else if (st.kind === 'rand') {
        if (st.open) { st.t -= dt; if (st.t <= 0) st.open = false; }
        else if (Math.random() < dt / (st.mean || 8)) { st.open = true; st.t = 0.5 + Math.random() * 1.5; }
      } else if (st.kind === 'heat') {
        const hot = st.comp ? !!this.c[st.comp].on : (mtr && mtr.state === 'run');
        st.heat = Math.max(0, st.heat + (hot && !st.open ? dt / (st.rise || 30) : -dt / 10));
        if (!st.open && st.heat >= 1) st.open = true;
        if (st.open && st.heat < 0.25) st.open = false;
      }
    }
  }
  step(dt) {
    this.updateIntermittent(dt);
    for (const c of this.list) { const t = TYPES[c.type]; if (t.update) t.update(c, this, dt); }
    this.settle();
    this.t += dt;
  }
  activeFaults() {
    const out = [];
    for (const c of this.list) for (const k in c.f) if (c.f[k]) out.push(c.id + ':' + k);
    for (const t of this.loose) out.push('loose:' + t);
    for (const t of this.shorts) out.push('short:' + t);
    for (const t of this.leaks.keys()) out.push('leak:' + t);
    for (const t of this.inter.keys()) out.push('intermittent:' + t);
    for (const t of this.hiR.keys()) out.push('hot connection:' + t);
    for (const [a, b] of this.bridges) out.push('bridge:' + a + '-' + b);
    if (this.swapped) out.push('leads swapped');
    return out;
  }
}
if (typeof module !== 'undefined') module.exports = Sim;
