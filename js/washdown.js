'use strict';
/* Washdown & sanitation damage: water in sensor cordsets, transmitter heads and load-cell junction
   boxes, corroded M12 pins, and wet motors with a site-specific reason. Loaded after rootcause.js. */
(function () {
  const termFaults = (s, id) => {
    const pre = id + '.', has = (t) => t.startsWith(pre);
    return [...s.hiR.keys(), ...s.loose, ...s.inter.keys(), ...s.shorts, ...s.leaks.keys()].filter(has);
  };
  const clearTerms = (s, id) => {
    for (const t of termFaults(s, id)) { s.hiR.delete(t); s.loose.delete(t); s.inter.delete(t); s.shorts.delete(t); s.leaks.delete(t); }
  };

  /* ---- 3-wire sensors: water inside the M12 connector (BN→BK tracking), corroded pins ---- */
  const S = TYPES.sens3, sEl = S.elements, sOhm = S.ohms, sIn = S.inspect, sMenu = S.menu;
  S.elements = function (c, E, s) {
    sEl.call(this, c, E, s);
    if (c.f.wetCord) E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BK'), r: c.wetR || 1200 });
  };
  S.ohms = function (c, E, s) {
    sOhm.call(this, c, E, s);
    if (c.f.wetCord) E.push({ k: 'R', a: P(c, 'BN'), b: P(c, 'BK'), r: c.wetR || 1200 });
  };
  S.inspect = function (c, s) {
    let t = sIn.call(this, c, s);
    if (c.f.wetCord) t += ' You unscrew the M12 connector and water runs out — the coupling nut was never tightened and the pins sit in a puddle. Water conducts between the brown (+24 V) and black (output) pins.';
    if (s && termFaults(s, c.id).some(x => s.hiR.has(x))) t += ' The M12 connector pins are crusted green and white with corrosion (sanitizer chemical got in).';
    return t;
  };
  S.menu = function (c, app) {
    const m = sMenu ? (sMenu.call(this, c, app) || []) : [];
    m.push({
      label: 'Replace the M12 cordset (sensor to junction) and fit a sealed connector', repair: true, run: () => {
        const s = app.sim, was = !!c.f.wetCord || termFaults(s, c.id).length > 0;
        c.f.wetCord = false; clearTerms(s, c.id);
        app.say(was ? 'You fit a new washdown-rated cordset, hand-tighten the coupling nut fully and add a sealing boot. Clean, dry pins.' : 'You replace the cordset. The old one looked fine.');
      },
    });
    return m;
  };

  /* ---- 2-wire transmitters: water in the terminal head (+ to − tracking adds loop current) ---- */
  const X = TYPES.ptx, xEl = X.elements, xOhm = X.ohms, xIn = X.inspect, xMenu = X.menu;
  X.elements = function (c, E, s) {
    xEl.call(this, c, E, s);
    if (c.f.wetHead) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 15000 });
  };
  X.ohms = function (c, E, s) {
    if (xOhm) xOhm.call(this, c, E, s);
    if (c.f.wetHead) E.push({ k: 'R', a: P(c, '+'), b: P(c, '-'), r: 15000 });
  };
  X.inspect = function (c, s) {
    let t = xIn.call(this, c, s);
    if (c.f.wetHead) t += ' You unscrew the head cover: the O-ring is missing and there are droplets of water across the loop terminals. Water between + and − lets extra current bypass the transmitter, so the loop reads HIGH.';
    if (c.key && c.f.short) t += ' The housing is full of water — the cable gland is cracked. The electronics have failed and draw full current.';
    return t;
  };
  X.menu = function (c, app) {
    const m = xMenu ? (xMenu.call(this, c, app) || []) : [];
    if (c.f.wetHead) m.push({ label: 'Dry the terminal head, fit a new cover O-ring and tighten the cover', repair: true, run: () => { c.f.wetHead = false; app.say('You blow the head out, dry it, fit a new O-ring and tighten the cover down. The terminals are dry.'); } });
    return m;
  };

  /* ---- load cell: water in the junction box where the cell cable joins the extension ---- */
  const L = TYPES.lcell, lEl = L.elements, lOhm = L.ohms, lIn = L.inspect, lMenu = L.menu;
  L.elements = function (c, E, s) {
    lEl.call(this, c, E, s);
    if (c.f.wetGland) E.push({ k: 'R', a: P(c, 'S+'), b: P(c, 'S-'), r: 1500 });
    if (c.f.wetEx) E.push({ k: 'R', a: P(c, 'EX+'), b: P(c, 'S+'), r: 6e6 });
  };
  L.ohms = function (c, E, s) {
    lOhm.call(this, c, E, s);
    if (c.f.wetGland) E.push({ k: 'R', a: P(c, 'S+'), b: P(c, 'S-'), r: 1500 });
    if (c.f.wetEx) E.push({ k: 'R', a: P(c, 'EX+'), b: P(c, 'S+'), r: 6e6 });
  };
  L.inspect = function (c, s) {
    let t = lIn.call(this, c, s);
    if (c.f.wetGland || c.f.wetEx) t += ' The small junction box under the frame where the cell cable meets the extension cable has standing water in it — the lid gasket is split and the cable gland is loose. ' +
      (c.f.wetGland ? 'The water bridges the green and white SIG terminals.' : 'There is a film of water and residue between the red EX+ and green SIG+ terminals.');
    return t;
  };
  L.menu = function (c, app) {
    const m = lMenu ? (lMenu.call(this, c, app) || []) : [];
    m.push({ label: 'Dry the load-cell junction box, replace its gasket and gland', repair: true, run: () => { const w = c.f.wetGland || c.f.wetEx; c.f.wetGland = false; c.f.wetEx = false; app.say(w ? 'You dry the junction box with alcohol, clean the terminals, fit a new lid gasket and tighten a new cable gland.' : 'The junction box was dry.'); } });
    return m;
  };

  /* ---- motors: give a wet winding a washdown reason ---- */
  for (const name of ['motor', 'motor6', 'motor2s']) {
    const T = TYPES[name]; if (!T) continue;
    const bi = T.inspect;
    T.inspect = function (c, s) {
      let t = bi.call(this, c, s);
      if (c.f.wet && c.wetWhy) t = t.replace(' The motor sat in floodwater last week — there is still moisture in the terminal box.', ' ' + c.wetWhy);
      return t;
    };
  }
})();
