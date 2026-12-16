'use strict';
/* Root-cause faults: problems that aren't a broken part themselves but keep CAUSING one.
   Stored like any fault as c.f.r_xxx (so the job isn't done until they're fixed), with
   per-fault options in c.rp[key]. Each can:
   - add text to the component's inspect result and a repair item to its menu,
   - tick(c, s, dt, o): keep re-creating its symptom while it's still there,
   - els(c, E, s, o): add circuit elements (moisture tracking, a tapped-on load...),
   - keep: survive "replace" of the part it lives on (a mounting problem, not a part problem).
   setRoot(s, id, key, opts) is the helper scenarios use. */
const ROOT = {
  r_load: {
    cat: 'mech', fix: 'Fix the mechanical load problem',
    insp: (c, o) => o.insp || 'The drive is stiff and jerky when you rock it by hand — something mechanical is loading the motor.',
    done: (c, o) => o.done || 'You fix the mechanical problem. It turns over freely by hand now.',
  },
  r_rub: {
    cat: 'mech', fix: 'Re-route and protect the cable (grommet, clamp, spiral wrap)',
    insp: (c, o) => o.insp || `The cable from ${c.label || c.legend} rubs on a sharp frame edge with every cycle. You can see where the jacket has been worn shiny.`,
    done: (c, o) => o.done || 'You re-route the cable away from the edge, add a grommet and clamp it so it can\'t move.',
    tick(c, s, dt, o) {
      if (!o.term) return;
      if (s.shorts.has(o.term)) { o._t = 0; return; }
      if (!rcRunning(s)) return;
      o._t = (o._t || 0) + dt;
      if (o._t > (o.after || 5)) { o._t = 0; s.shorts.add(o.term); s.event(`⚠ The cable at ${c.label || c.legend} wore through on the frame edge AGAIN — it shorted to ground.`); }
    },
  },
  r_loosen: {
    cat: 'mech', fix: 'Fix the vibration (tighten the base bolts, shim and re-align)', keep: true,
    insp: (c, o) => o.insp || `${c.label || c.legend} shakes badly when it runs — the mounting bolts are loose and the base rocks.`,
    done: (c, o) => o.done || 'You shim the soft foot, torque the base bolts and check the alignment. It runs smooth now.',
    tick(c, s, dt, o) {
      if (!o.term || !rcRunning(s)) return;
      if (s.loose.has(o.term) || s.inter.has(o.term)) { o._t = 0; return; }
      o._t = (o._t || 0) + dt;
      if (o._t > (o.after || 6)) { o._t = 0; s.inter.set(o.term, { kind: 'vib', open: false, t: 0, mean: 2 }); s.event(`⚠ The vibration worked the connection at ${o.term} loose again.`); }
    },
  },
  r_diode: {
    cat: 'part', fix: 'Fit a suppression diode across the coil (flyback, cathode to +)', keep: true,
    insp: (c, o) => `${c.label} is a 24 VDC coil with NO suppression — no diode, no varistor, no LED connector. Every time the output turns it off, the collapsing field kicks back hundreds of volts into the PLC output transistor.`,
    done: () => 'You fit a flyback diode across the coil terminals (stripe to +24 V side). The kick is clamped now.',
    tick(c, s, dt, o) {
      const on = TYPES[c.type].shifted ? !!TYPES[c.type].shifted(c) : !!c.on;
      const plc = s.c[o.plc];
      if (c._rprev && !on && plc && !plc.f['outDead' + o.q]) {
        o.n = (o.n || 0) + 1;
        if (o.n >= (o.kicks || 3)) { o.n = 0; plc.f['outDead' + o.q] = true; s.event(`⚠ The PLC output feeding ${c.label} just failed again — the coil's inductive kick took out the output transistor.`); }
      }
      c._rprev = on;
    },
  },
  r_strike: {
    cat: 'mech', fix: 'Move the sensor bracket out of the product / machine path and add a guard', keep: true,
    insp: (c, o) => o.insp || `${c.label}'s bracket sits right in the path of moving parts — there are fresh impact marks on the sensor body and the bracket is bent.`,
    done: (c, o) => o.done || 'You re-mount the bracket out of the strike zone and add a guard plate. It can\'t get hit any more.',
    tick(c, s, dt, o) {
      if (!rcRunning(s)) return;
      const k = o.sym || 'gap';
      if (c.f[k]) { o._t = 0; return; }
      o._t = (o._t || 0) + dt;
      if (o._t > (o.after || 6)) { o._t = 0; c.f[k] = true; s.event(`⚠ ${c.label} got hit again.`); }
    },
  },
  r_wear: {
    cat: 'mech', fix: 'Fix the cause', keep: true,
    insp: (c, o) => o.insp || '',
    done: (c, o) => o.done || 'Fixed.',
    // re-creates a symptom fault (o.sym) on component o.on after o.after seconds of running
    tick(c, s, dt, o) {
      const t = s.c[o.on || c.id];
      if (!t || !(o.cond ? o.cond(s) : rcRunning(s))) return;
      if (t.f[o.sym]) { o._t = 0; return; }
      o._t = (o._t || 0) + dt;
      if (o._t > (o.after || 8)) { o._t = 0; t.f[o.sym] = true; if (o.msg) s.event(o.msg); }
    },
  },
  r_tap: {
    cat: 'wiring', fix: 'Remove the load that was tapped onto the control circuit',
    insp: (c, o) => o.insp || 'Someone has tapped an extra load onto the control circuit here.',
    done: (c, o) => o.done || 'You remove the extra load and tape the conductors back to the print.',
    els(c, E, s, o) { E.push({ k: 'R', a: o.a, b: o.b, r: o.r || 20 }); },
  },
  r_creep: {
    cat: 'insul', fix: 'Dry and clean the terminal strip, replace the door gasket', keep: true,
    insp: (c, o) => o.insp || 'The terminal strip is wet — there\'s a film of water and white residue across the terminals, and the door gasket is torn at the bottom.',
    done: (c, o) => o.done || 'You blow out and dry the strip, clean the residue off with contact cleaner, and replace the torn door gasket.',
    els(c, E, s, o) { E.push({ k: 'R', a: o.a, b: o.b, r: o.r || 2000 }); },
    ohm: true,
  },
  r_info: {
    cat: 'mech', fix: 'Fix the cause', insp: (c, o) => o.insp || '', done: (c, o) => o.done || 'Fixed.',
  },
};
function rcRunning(s) {
  const m = s.c[s.def.motor];
  if (s.def.runOK) { try { if (s.def.runOK(s)) return true; } catch (e) { } }
  if (m) return m.state === 'run';
  const plc = s.c.PLC;
  return !!(plc && plc.tags && plc.tags.Run);
}
function setRoot(s, id, key, opts) {
  const c = s.c[id];
  c.f[key] = true;
  c.rp = c.rp || {};
  c.rp[key] = opts || {};
}
function rootKeys(c) { return Object.keys(c.f).filter(k => c.f[k] && ROOT[k]); }
(function () {
  // inspect text + repair item on every component type
  for (const name of Object.keys(TYPES)) {
    const T = TYPES[name], bi = T.inspect, bm = T.menu;
    T.inspect = function (c, s) {
      const base = bi ? bi.call(this, c, s) : (c.label || c.id);
      const add = rootKeys(c).map(k => ROOT[k].insp(c, (c.rp && c.rp[k]) || {})).filter(Boolean);
      return add.length ? base + ' ' + add.join(' ') : base;
    };
    T.menu = function (c, app) {
      const m = bm ? (bm.call(this, c, app) || []) : [];
      // the fix only shows once you've looked closely at this part (Inspect)
      if (app && app.did && app.did.inspect && !app.did.inspect.has(c.id)) return m;
      for (const k of rootKeys(c)) {
        const R = ROOT[k], o = (c.rp && c.rp[k]) || {};
        m.push({ label: o.fix || R.fix, repair: true, run: () => { if (!c.f[k]) { app.say('That was already done.'); return; } c.f[k] = false; app.say(R.done(c, o)); } });
      }
      return m;
    };
  }
  // extra mechanical load raises motor current (balanced) — overloads trip, clamp reads high
  for (const name of ['motor', 'motor6', 'motor2s']) {
    const T = TYPES[name]; if (!T) continue;
    const bs = T.settle;
    T.settle = function (c, s) {
      const r = bs.call(this, c, s);
      const ld = c.load && s.c[c.load];
      const src = c.f.r_load ? c : ld && ld.f.r_load ? ld : null;
      if (src && c.state === 'run') {
        const k = (src.rp && src.rp.r_load && src.rp.r_load.k) || 2.4;
        if (c.I) c.I = c.I.map(x => x * k);
        if (c.I2) c.I2 = c.I2.map(x => x * k);
      }
      return r;
    };
  }
  const ps = Sim.prototype.step, pc = Sim.prototype.common;
  Sim.prototype.step = function (dt) {
    for (const c of this.list) for (const k of rootKeys(c)) if (ROOT[k].tick) { c.rp = c.rp || {}; c.rp[k] = c.rp[k] || {}; ROOT[k].tick(c, this, dt, c.rp[k]); }
    return ps.call(this, dt);
  };
  Sim.prototype.common = function (E, skip) {
    pc.call(this, E, skip);
    for (const c of this.list) for (const k of rootKeys(c)) if (ROOT[k].els) ROOT[k].els(c, E, this, (c.rp && c.rp[k]) || {});
  };
})();
