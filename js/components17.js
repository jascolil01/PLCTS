'use strict';
/* IO-Link & valve manifold parts for machine X (tray denester / pick cell, Allen-Bradley style):
   - iolm: 8-port IO-Link master on EtherNet/IP (US sensor/master supply, UA actuator supply)
   - iold: IO-Link devices — pressure sensor, laser distance sensor, vacuum sensor, smart stack light
   - vterm: IO-Link valve island (class B port: pins 2/5 carry the actuator supply UA)
   - dnst: the denester process — cylinder A (denest), vacuum cup, cylinder B (transfer) */

const IOL_PORTS = 8;
const IOL_ID = {
  press: { model: 'PN-IOL pressure sensor 0-10 bar', vid: '0x01A2 / 0x0301' },
  dist: { model: 'LD-600 laser distance sensor 50-600 mm', vid: '0x01A2 / 0x0412' },
  distWrong: { model: 'LD-200 laser distance sensor 20-200 mm', vid: '0x01A2 / 0x0410' },
  vac: { model: 'VN-IOL vacuum sensor −100…0 kPa', vid: '0x01A2 / 0x0322' },
  light: { model: 'SL-IOL smart stack light', vid: '0x01A2 / 0x0510' },
  valve: { model: 'VTI-4 valve island, IO-Link class B', vid: '0x02B0 / 0x0040' },
};

/* ---------------- IO-Link master ---------------- */
TYPES.iolm = {
  size: () => ({ w: 710, h: 116 }),
  terms() {
    const t = [['US+', 20, 0, 'up'], ['US-', 46, 0, 'up'], ['UA+', 80, 0, 'up'], ['UA-', 106, 0, 'up']];
    let x = 16;
    for (let p = 1; p <= IOL_PORTS; p++) {
      const pins = p === 4 ? ['1', '4', '3', '2', '5'] : ['1', '4', '3'];
      for (const n of pins) { t.push([`X${p}-${n}`, x, 116, 'down']); x += 24; }
      x += 8;
    }
    return t;
  },
  tshort: (c, n) => { const m = /^X(\d)-(\d)$/.exec(n); return m ? m[2] : n; },
  tlabel: (c, n) => { const m = /^X(\d)-(\d)$/.exec(n); return m ? `X${m[1]} pin ${m[2]}${({ 1: ' L+', 3: ' L−', 4: ' C/Q', 2: ' UA+', 5: ' UA−' })[m[2]]}` : n; },
  init(c) {
    c.pw = false; c.ua = false; c.pp = {}; c.trip = {}; c.link = {}; c.di = {}; c.st = {}; c.conn = 'no power at the device';
    c.dropping = 0; c.hold = 0; c.errs = 0; c.outOK = false; c.ipAddr = c.ipAddr || '192.168.1.30';
  },
  mode(c, p) { const cfg = (c.ports[p] || {}).mode || 'off'; return c.f['mode' + p] ? (cfg === 'iol' ? 'di' : 'iol') : cfg; },
  elements(c, E) {
    if (c.f.dead) return;
    E.push({ k: 'R', a: P(c, 'US+'), b: P(c, 'US-'), r: 400 }, { k: 'R', a: P(c, 'UA+'), b: P(c, 'UA-'), r: 4000 });
    for (let p = 1; p <= IOL_PORTS; p++) {
      E.push({ k: 'R', a: P(c, 'US-'), b: P(c, `X${p}-3`), r: 0.05 });
      if (c.pw && !(c.trip[p] > 0)) E.push({ k: 'R', a: P(c, 'US+'), b: P(c, `X${p}-1`), r: 3 });
      const md = this.mode(c, p);
      if (md === 'iol' && c.pw && !(c.trip[p] > 0)) E.push({ k: 'V', a: P(c, '_d' + p), b: P(c, 'US-'), dc: 24 }, { k: 'R', a: P(c, '_d' + p), b: P(c, `X${p}-4`), r: 1000 });
      else E.push({ k: 'R', a: P(c, `X${p}-4`), b: P(c, `X${p}-3`), r: 4700 });
    }
    if (c.ua) E.push({ k: 'R', a: P(c, 'UA+'), b: P(c, 'X4-2'), r: 0.5 }, { k: 'R', a: P(c, 'UA-'), b: P(c, 'X4-5'), r: 0.05 });
  },
  ohms(c, E) {
    E.push({ k: 'R', a: P(c, 'US+'), b: P(c, 'US-'), r: 1500 }, { k: 'R', a: P(c, 'UA+'), b: P(c, 'UA-'), r: 9000 });
    for (let p = 1; p <= IOL_PORTS; p++) E.push({ k: 'R', a: P(c, 'US-'), b: P(c, `X${p}-3`), r: 0.2 }, { k: 'R', a: P(c, `X${p}-4`), b: P(c, `X${p}-3`), r: 4700 });
  },
  settle(c, s) {
    const pw = !c.f.dead && s.vdc(P(c, 'US+'), P(c, 'US-')) > 19;
    const ua = pw && s.vdc(P(c, 'UA+'), P(c, 'UA-')) > 19;
    let ch = pw !== c.pw || ua !== c.ua;
    c.pw = pw; c.ua = ua;
    for (let p = 1; p <= IOL_PORTS; p++) {
      // L+ short-circuit protection: a port that was powered in this solution but whose L+ collapsed
      c.tl = c.tl || {};
      if (c.pp[p] && s.vdc(P(c, `X${p}-1`), P(c, `X${p}-3`)) < 12) { c.trip[p] = 3; if (!c.tl[p]) s.event(`${c.label} port X${p}: L+ short circuit / overload — port supply switched off (retrying).`); c.tl[p] = true; }
      const pp = pw && !(c.trip[p] > 0);
      const cfg = c.ports[p] || {}, md = this.mode(c, p), dev = cfg.dev && s.c[cfg.dev];
      let link = false, di = false, st = 'inactive';
      if (!pw) st = 'off';
      else if (!pp) st = 'L+ short circuit — port supply off';
      else if (md === 'iol') {
        const vm = s.vdc(P(c, `X${p}-4`), P(c, `X${p}-3`));
        const devOK = dev && TYPES[dev.type].linked && TYPES[dev.type].linked(dev);
        if (!devOK || vm > 21 || vm < 8) st = cfg.mode === 'di' ? 'no IO-Link device (port is set to IO-Link, a standard switching sensor is connected)' : 'no device / communication lost';
        else if (cfg.devId && TYPES[dev.type].devId && cfg.devId !== TYPES[dev.type].devId(dev)) st = `validation error — wrong device: expected ${cfg.devId}, found ${TYPES[dev.type].devId(dev)}`;
        else { link = true; st = 'operate'; }
      } else if (md === 'di') { di = s.vdc(P(c, `X${p}-4`), P(c, `X${p}-3`)) > 15; st = cfg.mode === 'iol' ? 'set to digital input (SIO) — the IO-Link device is not being talked to' : (di ? 'DI = 1' : 'DI = 0'); }
      if (pp !== !!c.pp[p] || link !== !!c.link[p] || di !== !!c.di[p]) ch = true;
      c.pp[p] = pp; c.link[p] = link; c.di[p] = di; c.st[p] = st;
    }
    const sub = Object.create(c); sub.f = Object.assign({}, c.f, { dhcp: false, ip: false });
    c.conn = netConn(sub, s);
    if (c.conn === 'ok' && c.f.dhcp) c.conn = `no device at ${c.ipAddr} (the master is set to DHCP — factory default)`;
    return ch;
  },
  update(c, s, dt) {
    netDrops(c, s, dt);
    for (let p = 1; p <= IOL_PORTS; p++) if (c.trip[p] > 0) c.trip[p] -= dt;
  },
  devOf(c, s, p) { const id = (c.ports[p] || {}).dev; return id && s.c[id]; },
  publish(c, s, plc) {
    const ok = c.conn === 'ok';
    c.outOK = ok && plc.powered && !plc.halt;
    plc.tags.IOL_OK = ok;
    for (let p = 1; p <= IOL_PORTS; p++) {
      const cfg = c.ports[p] || {}; if (!cfg.dev && cfg.mode !== 'di') continue;
      if (cfg.mode === 'di') { plc.tags[cfg.tag || `X${p}_DI`] = ok && !!c.di[p]; continue; }
      const dev = s.c[cfg.dev], D = TYPES[dev.type];
      const pd = D.pd ? D.pd(dev, s) : { valid: true, tags: {} };
      const valid = ok && c.link[p] && pd.valid;
      plc.tags[dev.id + '_OK'] = valid;
      for (const [k, v] of Object.entries(pd.tags || {})) plc.tags[k] = valid ? v : 0;
    }
  },
  diag(c) {
    const d = [];
    if (!c.pw) return ['no power (US)'];
    if (!c.ua) d.push('UA actuator supply missing (class B port X4 pins 2/5 have no power)');
    for (let p = 1; p <= IOL_PORTS; p++) { const st = c.st[p]; if (st && !/^(operate|DI = |inactive)/.test(st)) d.push(`X${p}: ${st}`); }
    return d;
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 710, height: 116, rx: 5, fill: '#37474f', stroke: '#1c262b' }, g);
    el('rect', { x: 0, y: 0, width: 710, height: 5, fill: '#ff8f00' }, g);
    txt(g, 380, 22, `${c.label} — IO-Link master, 8 ports, EtherNet/IP`, 'clbl');
    c._us = led(g, 140, 16); txt(g, 140, 32, 'US', 'clbl tiny'); c._uaL = led(g, 165, 16); txt(g, 165, 32, 'UA', 'clbl tiny');
    c._ns = led(g, 660, 16); txt(g, 660, 32, 'NS', 'clbl tiny'); c._ms = led(g, 685, 16); txt(g, 685, 32, 'MS', 'clbl tiny');
    c._pl = []; c._pd = [];
    let x = 16;
    for (let p = 1; p <= IOL_PORTS; p++) {
      const w = (p === 4 ? 5 : 3) * 24;
      const cx = x + (w - 24) / 2;
      el('circle', { cx, cy: 60, r: 13, fill: '#212121', stroke: '#b0bec5' }, g);
      txt(g, cx, 42, `X${p}`, 'clbl tiny');
      c._pl.push(led(g, cx - 6, 82)); c._pd.push(led(g, cx + 6, 82));
      txt(g, cx, 98, ((c.ports[p] || {}).dev || (c.ports[p] || {}).tag || '').replace(/_DI$/, ''), 'clbl tiny');
      x += w + 8;
    }
  },
  refresh(c) {
    const blink = Math.floor(Date.now() / 350) % 2, ok = c.conn === 'ok';
    setLed(c._us, c.pw); setLed(c._uaL, c.ua);
    setLed(c._ns, c.pw && (ok || blink), ok ? '#00e676' : '#ff1744');
    setLed(c._ms, c.pw, this.diag(c).length > (c.ua ? 0 : 0) && this.diag(c).length ? '#ff1744' : '#00e676');
    for (let p = 1; p <= IOL_PORTS; p++) {
      const st = c.st[p] || '', md = this.mode(c, p);
      const err = /short|validation|no device|no IO-Link|not being/.test(st) && (c.ports[p] || {}).mode;
      setLed(c._pl[p - 1], c.pw && (err ? true : md === 'iol' ? c.link[p] && blink : c.di[p]), err ? '#ff1744' : md === 'iol' ? '#00e676' : '#ffd600');
      setLed(c._pd[p - 1], c.pw && c.pp[p], '#00e676');
    }
  },
  inspect(c, s) {
    if (!c.pw) return `${c.label}: IO-Link master — all LEDs dark (no US supply on its power connector).`;
    const ports = [];
    for (let p = 1; p <= IOL_PORTS; p++) {
      const cfg = c.ports[p] || {}; if (!cfg.mode) continue;
      const md = this.mode(c, p);
      ports.push(`X${p} (${cfg.dev || cfg.tag}) ${md === 'iol' ? 'IO-Link' : 'DI'}: ${c.st[p]}`);
    }
    return `${c.label}: 8-port IO-Link master on ${NETX.ab.proto}, IP ${c.ipAddr}. US (sensor/master supply) ${c.pw ? 'ON' : 'OFF'}, UA (actuator supply, after the E-stop) ${c.ua ? 'ON' : 'OFF'}. Connection from the PLC: ${c.conn === 'ok' ? 'OK' : c.conn.toUpperCase()}. ` +
      `Ports — ${ports.join(' · ')}. ` + (c.f.dsOff ? 'Web page: Data Storage is DISABLED on all ports (no automatic parameter backup/restore). ' : 'Data Storage: backup + restore enabled. ') +
      (c.f.cable ? 'The Ethernet cable to the master is kinked hard where the cabinet door hinge closes on it. ' : '') +
      'Port LEDs: left = status (green flashing = IO-Link communication, yellow = DI on, red = error), right = port power.';
  },
  menu(c, app) {
    return [
      { label: 'Set the master IP address back to 192.168.1.30 (web page, static)', cfg: true, run: () => { c.f.dhcp = false; } },
      { label: 'Download the port configuration (modes + validation) from the PLC project', cfg: true, run: () => { for (let p = 1; p <= IOL_PORTS; p++) c.f['mode' + p] = false; } },
      { label: 'Enable Data Storage (backup + restore) on the IO-Link ports', cfg: true, run: () => {
        c.f.dsOff = false; let n = 0;
        for (let p = 1; p <= IOL_PORTS; p++) { const d = this.devOf(c, app.sim, p); if (d && d.f.defaults) { d.f.defaults = false; n++; } }
        app.say(n ? `Data Storage is on. The master finds ${n} device(s) with factory parameters and restores the saved parameter set from its backup.` : 'Data Storage is on.');
      } },
      { label: 'Replace the Ethernet cable to the IO-Link master', repair: true, run: () => { c.f.cable = false; c.errs = 0; } },
    ];
  },
  part: 'IO-Link master', cost: 690,
};

/* ---------------- IO-Link sensors / stack light ---------------- */
const iolTermFaults = (s, id) => { const pre = id + '.'; return [...s.hiR.keys(), ...s.loose, ...s.inter.keys(), ...s.shorts, ...s.leaks.keys()].filter(t => t.startsWith(pre)); };
const iolClearTerms = (s, id) => { for (const t of iolTermFaults(s, id)) { s.hiR.delete(t); s.loose.delete(t); s.inter.delete(t); s.shorts.delete(t); s.leaks.delete(t); } };
TYPES.iold = {
  size: () => ({ w: 76, h: 64 }),
  terms: () => [['1', 14, 0, 'up'], ['4', 38, 0, 'up'], ['3', 62, 0, 'up']],
  tshort: (c, n) => n,
  tlabel: (c, n) => ({ 1: '1 L+ BN', 4: '4 C/Q BK', 3: '3 L− BU' })[n] || n,
  init(c) { c.pw = false; c.lk = false; c.segs = [0, 0, 0]; },
  devId: (c) => c.kind === 'dist' && c.f.wrongId ? IOL_ID.distWrong.vid : IOL_ID[c.kind].vid,
  linked: (c) => c.lk,
  elements(c, E) {
    if (c.f.dead) return;
    E.push({ k: 'R', a: P(c, '1'), b: P(c, '3'), r: c.kind === 'light' ? 300 : 1500 }, { k: 'R', a: P(c, '4'), b: P(c, '3'), r: 2000 });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, '1'), b: P(c, '3'), r: 15000 }); },
  settle(c, s) {
    const pw = !c.f.dead && s.vdc(P(c, '1'), P(c, '3')) > 18;
    const vm = s.vdc(P(c, '4'), P(c, '3'));
    const lk = pw && vm > 8 && vm < 21;
    const ch = pw !== c.pw || lk !== c.lk;
    c.pw = pw; c.lk = lk;
    if (c.kind === 'light') {
      const m = s.c[c.master], plc = s.c.PLC, on = lk && m && m.outOK && m.link[c.port];
      c.segs = ['TL_G', 'TL_A', 'TL_R'].map(t => on && plc.tags[t] ? 1 : 0);
    }
    return ch;
  },
  pd(c, s) {
    const pick = s.c[c.proc];
    if (c.kind === 'press') { const psi = airPsi(s); return { valid: true, tags: { [c.id + '_PSI']: c.f.defaults ? +(psi / 14.5).toFixed(1) : Math.round(psi) } }; }
    if (c.kind === 'vac') return { valid: true, tags: { [c.id + '_KPA']: pick ? Math.round(pick.vac) : 0 } };
    if (c.kind === 'dist') {
      const mm = pick ? TYPES.dnst.dist(pick) : 0;
      if (c.f.lens) return { valid: false, tags: {} };
      if (c.f.defaults && mm > 200) return { valid: true, tags: { [c.id + '_MM']: 32764 } };
      return { valid: true, tags: { [c.id + '_MM']: mm } };
    }
    return { valid: true, tags: {} };
  },
  render(c, g) {
    box(g, 76, 64, c.kind === 'light' ? '#263238' : '#546e7a');
    c._pl = led(g, 10, 56); c._ol = led(g, 66, 56);
    txt(g, 38, 60, c.label, 'clbl tiny');
    if (c.kind === 'light') c._sg = ['#00e676', '#ffab00', '#ff1744'].map((col, i) => { const r = el('rect', { x: 26, y: 22 + i * 9, width: 24, height: 8, rx: 2, fill: '#333' }, g); r.dataset.col = col; return r; });
    else c._v = txt(g, 38, 40, '', 'clbl');
  },
  refresh(c) {
    const blink = Math.floor(Date.now() / 300) % 2;
    setLed(c._pl, c.pw && (!c.lk || blink), '#00e676'); setLed(c._ol, c.pw && c.lk, '#ffd600');
    if (c._sg) c._sg.forEach((r, i) => r.setAttribute('fill', c.segs[i] ? r.dataset.col : '#333'));
    if (c._v) { const s = App.sim; const pd = s && this.pd(c, s); const v = pd && pd.valid && Object.values(pd.tags)[0]; c._v.textContent = c.pw ? (pd && pd.valid ? String(v) : '----') : ''; }
  },
  inspect(c, s) {
    const id = c.kind === 'dist' && c.f.wrongId ? IOL_ID.distWrong : IOL_ID[c.kind];
    let t = `${c.label}: ${id.model} (vendor / device ID ${id.vid}) on IO-Link master port X${c.port}. M12 A-coded, pin 1 L+ (brown), pin 3 L− (blue), pin 4 C/Q (black — IO-Link communication). Power LED ${c.pw ? (c.lk ? 'green FLASHING (IO-Link communication running)' : 'green steady (powered, no IO-Link communication — SIO mode)') : 'OFF'}. `;
    const pick = s && s.c[c.proc];
    if (c.kind === 'press') t += `Display: ${c.f.defaults ? (airPsi(s) / 14.5).toFixed(1) + ' bar' : Math.round(airPsi(s)) + ' psi'}. ` + (c.f.defaults ? 'Parameter menu: UNIT = bar, SP1 = 4.1 bar — these are the factory defaults. This sensor is new (date code last week). ' : 'UNIT = psi, SP1 = 60 psi. ');
    if (c.kind === 'vac') t += `Display: ${pick ? Math.round(pick.vac) : 0} kPa. `;
    if (c.kind === 'dist') t += (c.f.lens ? 'The lens is coated with a white film of tray dust and spray residue — signal quality LED is RED, the display shows "----" (no valid measurement). ' : `Display: ${pick ? TYPES.dnst.dist(pick) : 0} mm. `) +
      (c.f.defaults ? 'Parameter menu: measuring range = NEAR (50-200 mm) — factory default. The machine needs the FAR range (up to 600 mm); this sensor was swapped last night. ' : '') +
      (c.f.wrongId ? 'The label reads LD-200 — the 20-200 mm short-range model. The print and the spare-parts list call for the LD-600. ' : '');
    if (c.kind === 'light') t += `Segments lit: ${['green', 'amber', 'red'].filter((n, i) => c.segs[i]).join(', ') || 'none'}. `;
    if (s && iolTermFaults(s, c.id).some(x => s.hiR.has(x))) t += 'The M12 connector pins are green with corrosion. ';
    return t;
  },
  menu(c, app) {
    const m = [{ label: 'Replace the M12 cordset to the master', repair: true, run: () => { const s = app.sim, was = iolTermFaults(s, c.id).length > 0; iolClearTerms(s, c.id); app.say(was ? 'You fit a new M12 cordset. Clean, tight pins.' : 'You replace the cordset. The old one looked fine.'); } }];
    if (c.kind === 'press' || c.kind === 'dist') m.push({ label: 'Write the saved parameter set to the sensor (PLC AOP / IODD tool)', cfg: true, run: () => { c.f.defaults = false; } });
    if (c.kind === 'dist') m.push({ label: 'Clean the sensor lens', repair: true, run: () => { const w = c.f.lens; c.f.lens = false; app.say(w ? 'You wipe the film off the lens. Signal quality LED goes green.' : 'The lens was clean.'); } });
    return m;
  },
  part: 'IO-Link sensor', cost: 280,
};

/* ---------------- IO-Link valve island (class B) ---------------- */
TYPES.vterm = {
  size: () => ({ w: 170, h: 80 }),
  terms: () => [['1', 16, 0, 'up'], ['4', 40, 0, 'up'], ['3', 64, 0, 'up'], ['2', 88, 0, 'up'], ['5', 112, 0, 'up']],
  tshort: (c, n) => n,
  tlabel: (c, n) => ({ 1: '1 US+', 4: '4 C/Q', 3: '3 US−', 2: '2 UA+', 5: '5 UA−' })[n] || n,
  init(c) { c.pw = false; c.lk = false; c.ua = false; c.coil = [0, 0, 0, 0, 0]; },
  devId: () => IOL_ID.valve.vid,
  linked: (c) => c.lk,
  elements(c, E) {
    if (c.f.dead) return;
    E.push({ k: 'R', a: P(c, '1'), b: P(c, '3'), r: 1000 }, { k: 'R', a: P(c, '4'), b: P(c, '3'), r: 2000 });
    if (!c.f.cord4) { E.push({ k: 'R', a: P(c, '2'), b: P(c, '5'), r: 2400 }); for (let i = 1; i <= 4; i++) if (c.coil[i] && !c.f['coil' + i]) E.push({ k: 'R', a: P(c, '2'), b: P(c, '5'), r: 48 }); }
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, '1'), b: P(c, '3'), r: 9000 }, { k: 'R', a: P(c, '2'), b: P(c, '5'), r: 9000 }); },
  settle(c, s) {
    const pw = !c.f.dead && s.vdc(P(c, '1'), P(c, '3')) > 18;
    const vm = s.vdc(P(c, '4'), P(c, '3'));
    const lk = pw && vm > 8 && vm < 21;
    const ua = pw && !c.f.cord4 && s.vdc(P(c, '2'), P(c, '5')) > 19;
    const m = s.c[c.master], plc = s.c.PLC, on = lk && m && m.outOK && m.link[c.port];
    const coil = [0, 1, 2, 3, 4].map(i => i && on && ua && plc.tags['Y' + i] ? 1 : 0);
    const ch = pw !== c.pw || lk !== c.lk || ua !== c.ua || coil.some((v, i) => v !== c.coil[i]);
    c.pw = pw; c.lk = lk; c.ua = ua; c.coil = coil;
    return ch;
  },
  shifted: (c, i) => (c.coil[i] && !c.f['coil' + i]) || (i === 2 && !!c.f.mo2),
  pd: (c) => ({ valid: true, tags: { VI_UA: c.ua } }),
  diag(c) {
    const d = [];
    if (c.pw && !c.ua) d.push('UA (actuator supply) missing — valves cannot switch');
    for (let i = 1; i <= 4; i++) if (c.f['coil' + i]) d.push(`station ${i}: open load (coil wire break)`);
    return d;
  },
  render(c, g) {
    el('rect', { x: 0, y: 12, width: 170, height: 60, rx: 3, fill: '#90a4ae', stroke: '#37474f' }, g);
    txt(g, 85, 66, c.label, 'tiny-dark');
    c._st = [1, 2, 3, 4].map(i => { el('rect', { x: 20 + (i - 1) * 34, y: 18, width: 28, height: 34, rx: 2, fill: '#cfd8dc', stroke: '#37474f' }, g); txt(g, 34 + (i - 1) * 34, 46, String(i), 'tiny-dark'); return led(g, 34 + (i - 1) * 34, 26); });
    c._us = led(g, 8, 26); c._ua = led(g, 8, 40);
  },
  refresh(c) {
    setLed(c._us, c.pw, '#00e676'); setLed(c._ua, c.ua, '#00e676');
    c._st.forEach((l, i) => setLed(l, this.shifted(c, i + 1), c.f['coil' + (i + 1)] && c.coil[i + 1] ? '#ff1744' : '#ffd600'));
  },
  inspect(c, s) {
    const d = this.diag(c);
    return `${c.label}: 4-station valve island (${IOL_ID.valve.model}) on IO-Link master port X${c.port}. Station 1 = cylinder A (denest, 5/2 single solenoid), 2 = vacuum generator, 3 = cylinder B (transfer), 4 = spare. ` +
      `US LED ${c.pw ? 'ON' : 'off'}, UA LED ${c.ua ? 'ON' : 'OFF'}, IO-Link ${c.lk ? 'communicating' : 'NO communication'}. Stations shifted: ${[1, 2, 3, 4].filter(i => this.shifted(c, i)).join(', ') || 'none'}. ` +
      (c.f.cord4 ? 'The cordset to the master is a grey 4-pin A-coded sensor cable — pin 2 is not connected and there is no pin 5. A class B port needs the 5-pin cable that carries UA on pins 2 and 5. ' : '') +
      (c.f.mo2 ? 'Station 2\'s yellow manual-override button is pushed in and turned to LOCKED. ' : '') +
      (c.f.muffler1 ? 'The exhaust silencers on station 1 are black and clogged solid with oily dust — air can barely get out. ' : '') +
      (c.f.sticky3 ? 'Station 3 shifts slowly and sometimes sticks; there is brown water-and-oil sludge in its exhaust port. ' : '') +
      (c.f.swap13 ? 'The tubes from station 1 and station 3 (ports 2 and 4) are labelled for the opposite cylinders — they were swapped when station 1 was replaced on night shift. ' : '') +
      (d.length ? 'Diagnostics: ' + d.join('; ') + '.' : 'Diagnostics: none.');
  },
  menu(c, app) {
    const m = [
      { label: 'Replace the cordset with a 5-pin class B cordset (UA on pins 2/5)', repair: true, run: () => { const s = app.sim, w = c.f.cord4 || iolTermFaults(s, c.id).length > 0; c.f.cord4 = false; iolClearTerms(s, c.id); app.say(w ? 'You fit a 5-pin class B cordset. The UA LED comes on.' : 'You replace the cordset.'); } },
      { label: 'Release and lock out the manual overrides (all stations)', repair: true, run: () => { const w = c.f.mo2; c.f.mo2 = false; app.say(w ? 'You turn station 2\'s override back to AUTO.' : 'All overrides were already in AUTO.'); } },
      { label: 'Replace the clogged exhaust silencers', repair: true, run: () => { c.f.muffler1 = false; } },
      { label: 'Re-connect the tubing to match the pneumatic print', repair: true, run: () => { c.f.swap13 = false; } },
    ];
    for (let i = 1; i <= 3; i++) m.push({ label: `Replace the station ${i} valve`, repair: true, run: () => { c.f['coil' + i] = false; if (i === 3) c.f.sticky3 = false; } });
    return m;
  },
  part: 'valve island', cost: 1450,
};

/* ---------------- denester / pick process ---------------- */
TYPES.dnst = {
  size: () => ({ w: 420, h: 170 }),
  terms: () => [],
  init(c) { c.a = 0; c.b = 0; c.vac = 0; c.held = false; c.placed = 0; c.dropped = 0; },
  elements() { }, ohms() { },
  dist: (c) => c.f.empty ? 580 : 240,
  update(c, s, dt) {
    const vi = s.c[c.vi], psi = airPsi(s), air = psi > 50;
    const stA = vi && vi.f.swap13 ? 3 : 1, stB = vi && vi.f.swap13 ? 1 : 3;
    const sh = (i) => !!(vi && TYPES.vterm.shifted(vi, i));
    const spA = !air ? 0 : (c.f.flowA ? 0.45 : vi && vi.f.muffler1 ? 0.5 : 2.5);
    const spB = !air ? 0 : (vi && vi.f.sticky3 ? 0.4 : 2.5);
    const tA = sh(stA) ? 1 : 0, tB = sh(stB) ? 1 : 0;
    const bWas = c.b;
    c.a += Math.sign(tA - c.a) * Math.min(Math.abs(tA - c.a), spA * dt);
    c.b += Math.sign(tB - c.b) * Math.min(Math.abs(tB - c.b), spB * dt);
    const vOn = sh(2) && air;
    const sealed = c.held || (c.a > 0.9 && !c.f.empty);
    c.vac = !vOn ? 0 : c.f.cup ? -14 : sealed ? -65 : -8;
    if (!c.held && vOn && c.a > 0.9 && c.vac < -40) c.held = true;
    if (c.held && c.vac > -40) {
      c.held = false;
      if (bWas > 0.9) c.placed++;
      else { c.dropped++; s.event('⚠ A tray dropped off the vacuum cup before it reached the outfeed conveyor.'); }
    }
  },
  sense(c, at) { if (at === 'aExt') return c.a > 0.95; if (at === 'bExt') return c.b > 0.95; return false; },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 420, height: 170, rx: 4, fill: '#eceff1', stroke: '#90a4ae' }, g);
    txt(g, 210, 14, c.label, 'tiny-dark');
    el('rect', { x: 30, y: 90, width: 90, height: 70, fill: '#cfd8dc', stroke: '#607d8b' }, g); txt(g, 75, 152, 'tray magazine', 'tiny-dark');
    c._stack = el('rect', { x: 36, y: 100, width: 78, height: 50, fill: '#fff8e1', stroke: '#bcaaa4' }, g);
    el('rect', { x: 240, y: 140, width: 170, height: 14, fill: '#455a64' }, g); txt(g, 325, 166, 'outfeed conveyor', 'tiny-dark');
    c._head = el('g', {}, g);
    el('rect', { x: -6, y: -60, width: 12, height: 60, fill: '#b0bec5', stroke: '#455a64' }, c._head);
    el('rect', { x: -16, y: 0, width: 32, height: 6, fill: '#37474f' }, c._head);
    c._tray = el('rect', { x: -30, y: 6, width: 60, height: 10, fill: '#fff3e0', stroke: '#8d6e63' }, c._head);
    el('rect', { x: 40, y: 26, width: 340, height: 8, fill: '#90a4ae' }, g); txt(g, 210, 46, 'cylinder B (transfer) →', 'tiny-dark');
    c._t = txt(g, 330, 70, '', 'tiny-dark');
  },
  refresh(c) {
    const x = 75 + c.b * 250, y = 40 + c.a * 50;
    c._head.setAttribute('transform', `translate(${x},${y})`);
    c._tray.setAttribute('visibility', c.held ? 'visible' : 'hidden');
    c._stack.setAttribute('visibility', c.f.empty ? 'hidden' : 'visible');
    c._t.textContent = `placed ${c.placed} · dropped ${c.dropped} · vac ${Math.round(c.vac)} kPa`;
  },
  inspect: (c) => `${c.label}: cylinder A lowers the vacuum cup into the tray magazine, the cup grips the top tray, A lifts it, cylinder B carries it over the outfeed conveyor and the vacuum lets go. Trays placed: ${c.placed}, dropped: ${c.dropped}. Vacuum now ${Math.round(c.vac)} kPa. ` +
    (c.f.flowA ? 'The flow-control (needle) valve on cylinder A\'s exhaust is screwed almost fully closed — someone "slowed it down to stop the bang". ' : '') +
    (c.f.cup ? 'The vacuum cup lip is torn — a 10 mm split. ' : '') + (c.f.empty ? 'The tray magazine is EMPTY. ' : 'The magazine is full of trays. '),
  menu: (c) => [
    { label: 'Re-set the flow control on cylinder A (2 turns out from closed)', repair: true, run: () => { c.f.flowA = false; } },
    { label: 'Replace the vacuum cup', repair: true, run: () => { c.f.cup = false; } },
    { label: 'Refill the tray magazine', run: () => { c.f.empty = false; } },
  ],
};

/* ---------------- IO-Link section of the online diagnostics panel ---------------- */
(function () {
  const base = PLC_DIAG;
  PLC_DIAG = function (plc, B) {
    let h = base(plc, B);
    const s = App.sim; if (!s || !plc.powered) return h;
    const m = s.list.find(x => x.type === 'iolm'); if (!m) return h;
    const rows = [];
    for (let p = 1; p <= IOL_PORTS; p++) {
      const cfg = m.ports[p] || {}; if (!cfg.mode) continue;
      const st = m.conn === 'ok' ? (m.st[p] || '') : '— (no connection to the master)';
      const ok = /^(operate|DI = )/.test(st);
      rows.push(`<tr><td>${ok ? '✓' : '⚠'} X${p}</td><td>${cfg.dev || cfg.tag} · ${cfg.mode === 'iol' ? 'IO-Link' : 'DI'}${cfg.devId ? ' · ' + cfg.devId : ''}</td><td class="${ok ? 'ok' : 'bad'}">${st}</td></tr>`);
    }
    const vi = s.list.find(x => x.type === 'vterm'), vd = vi && m.conn === 'ok' && m.link[vi.port] ? TYPES.vterm.diag(vi) : [];
    return h + `<table class="pd-t"><tr><th>${m.label} ${m.ipAddr}</th><th>port / device</th><th>${m.conn === 'ok' ? 'port status' : m.conn}</th></tr>${rows.join('')}</table>` +
      (vd.length ? `<div class="small">${vi.label} diagnosis (IO-Link event): ${vd.join('; ')}</div>` : '');
  };
})();
