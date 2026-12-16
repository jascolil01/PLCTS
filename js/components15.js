'use strict';
/* Controls & networks parts for the Allen-Bradley / Siemens network machines (T, U):
   - plc2 "netx" extension: controller modes (PROG/STOP, no program, firmware, memory card, major fault),
     forces, and tags published by network devices
   - netio: remote I/O station (AB POINT I/O 1734-AENT style / Siemens ET 200SP IM 155-6 PN style)
   - ndrv: network drive (PowerFlex 525 style on EtherNet/IP / SINAMICS G120 style on PROFINET)
   - nsw: unmanaged 24 V DIN-rail switch
   - tline: tray / product line process (two motors) */

const NETX = {
  ab: { rio: 'RIO1 (1734-AENT)', drv: 'Drive1 (PowerFlex 525)', rioIP: '192.168.1.20', drvIP: '192.168.1.21', proto: 'EtherNet/IP' },
  s7: { rio: 'rio1 (ET 200SP IM155-6 PN)', drv: 'drive1 (G120 CU240E-2 PN)', rioIP: '192.168.0.20', drvIP: '192.168.0.21', proto: 'PROFINET' },
};

/* ---------------- connection status for any network device ---------------- */
function netConn(d, s) {
  const plc = s.c[d.plc || 'PLC'], sw = s.c[d.sw || 'NSW'];
  const B = d.brand || 'ab';
  if (!plc || !plc.powered) return 'no controller';
  if (plc.f.noProg) return 'no controller (no program loaded)';
  if (!sw || !sw.pw || sw.f.dead) return 'no link (switch down)';
  if (!d.pw) return 'no power at the device';
  if (d.f.dead || d.f.card) return 'no response';
  if (d.pull) return 'no link (cable unplugged)';
  if (d.f.ip) return B === 'ab' ? `no device at ${d.ipAddr} (adapter is on DHCP — switches at 999)` : 'no device';
  if (d.f.dhcp) return `no device at ${d.ipAddr} (drive is set to DHCP — no address)`;
  if (d.f.name) return `device name "${d.pnName}" not found (device has no PROFINET name)`;
  if (d.f.telegram) return 'connection error: configured Telegram 1, drive is set to Telegram 20 (p922)';
  if (d.f.server) return 'station error: server module missing at the end of the station';
  if (d.dropping > 0) return d.dropWhy || 'timeout';
  if (d.hold > 0) return 'timeout (reconnecting)';
  return 'ok';
}
function netDrops(d, s, dt) {
  const sw = s.c[d.sw || 'NSW'];
  const dup = sw && sw.f.dupCam && sw.dupWith === d.id;
  const flaky = d.f.cable || dup;
  if (d.dropping > 0) { d.dropping -= dt; if (d.dropping <= 0) d.hold = 2; }
  else if (d.hold > 0) d.hold -= dt;
  else if (flaky && Math.random() < dt / 5) { d.dropping = 0.6 + Math.random() * 0.8; d.dropWhy = dup ? 'timeout (duplicate IP — another device answers at this address)' : 'timeout (frames lost)'; d.errs = (d.errs || 0) + 20 + Math.round(Math.random() * 30); }
  if (d.f.cable && Math.random() < dt) d.errs = (d.errs || 0) + Math.round(Math.random() * 4);
}

/* ---------------- plc2 network extension ---------------- */
(function () {
  const T = TYPES.plc2, bSettle = T.settle, bInspect = T.inspect, bMenu = T.menu, bRefresh = T.refresh, bUpdate = T.update;
  T.haltOf = (c) => c.f.noProg ? 'FAULTED — NO PROGRAM' : c.f.fw ? 'FAULTED — FIRMWARE MISMATCH' : c.f.card ? 'STOP — NO MEMORY CARD' : c.f.majorFlt ? 'FAULTED — MAJOR FAULT' : c.f.keyProg ? (c.brand === 's7' ? 'STOP' : 'PROGRAM mode') : null;
  T.settle = function (c, s) {
    if (!c.netx) return bSettle.call(this, c, s);
    const pw = s.vdc(P(c, '24V'), P(c, '0V')) > 19;
    const inp = [...Array(8).keys()].map(i => (pw && !c.f['inDead' + i] && s.vdc(P(c, 'I' + i), P(c, 'M')) > 15) ? 1 : 0);
    c.f.forced = Object.keys(c.forces || {}).length > 0;
    const halt = pw ? T.haltOf(c) : null;
    if (!pw) { c.tags = {}; c.timers = {}; c.runT = 0; }
    else {
      inp.forEach((v, i) => c.tags['I0.' + i] = !!v);
      c.tags.AI0 = c.ai[0]; c.tags.AI1 = c.ai[1];
      for (const d of s.list) { const D = TYPES[d.type]; if (D.publish) D.publish(d, s, c); }
      if (!halt) PLCLogic.scan(c.program, c.tags, c.timers, c.forces);
      else { for (const k of Object.keys(c.tags)) if (!/^(I\d|AI\d|RIO_|DRV_)/.test(k)) delete c.tags[k]; c.timers = {}; }
      // AB: "Major fault on controller if connection fails while in Run mode"
      if (!halt && c.majorOnConn && c.runT > 2 && !c.tags.RIO_OK) { c.f.majorFlt = true; s.event(`⛔ ${c.label} MAJOR FAULT: Type 3 Code 23 — connection to ${NETX[c.brand].rio} failed while in Run mode.`); }
    }
    const out = [0, 1, 2, 3].map(i => (pw && !halt && c.tags['Q0.' + i]) ? 1 : 0);
    const changed = pw !== c.powered || out.some((v, i) => v !== c.out[i]) || halt !== c.halt;
    c.powered = pw; c.inp = inp; c.out = out; c.halt = halt;
    return changed;
  };
  T.update = function (c, s, dt) {
    bUpdate.call(this, c, s, dt);
    if (c.netx) c.runT = c.powered && !c.halt ? (c.runT || 0) + dt : 0;
  };
  T.refresh = function (c) {
    bRefresh.call(this, c);
    if (c.netx && c.powered && c.halt) c._run.setAttribute('fill', Math.floor(Date.now() / 400) % 2 ? '#ff1744' : '#4a0000');
  };
  T.inspect = function (c, s) {
    if (!c.netx) return bInspect.call(this, c, s);
    const ab = c.brand === 'ab';
    if (!c.powered) return `${c.label}: all LEDs OFF — no power.`;
    let t = ab ? `${c.label} (CompactLogix-style controller): RUN LED ${c.halt ? 'off' : 'green'}, OK LED ${c.halt && c.halt !== 'PROGRAM mode' ? 'flashing RED' : 'green'}, FORCE LED ${c.f.forced ? 'solid AMBER — forces are installed and enabled' : 'off'}${c.f.batt ? ', BAT LED RED' : ''}. Keyswitch: ${c.f.keyProg ? 'PROG' : 'RUN'}. `
      : `${c.label} (S7-1200-style CPU): RUN/STOP LED ${c.halt ? 'YELLOW (STOP)' : 'GREEN (RUN)'}, ERROR LED ${c.halt && c.halt !== 'STOP' ? 'flashing RED' : 'off'}, MAINT LED ${c.f.forced ? 'YELLOW — forcing is active' : 'off'}. Memory card slot: ${c.f.card ? 'EMPTY (the SIMATIC card is missing)' : 'card fitted'}. `;
    t += c.halt ? `Mode: ${c.halt}. ` : 'Mode: RUN. ';
    t += 'Go online for the program, I/O and the diagnostics (connections, fault log / diagnostic buffer).';
    return t;
  };
  T.menu = function (c, app) {
    const m = bMenu.call(this, c, app);
    if (!c.netx) return m;
    const ab = c.brand === 'ab';
    m.push(ab ? { label: 'Turn the keyswitch to RUN', cfg: true, run: () => { c.f.keyProg = false; } }
      : { label: 'Online: set the CPU to RUN', cfg: true, run: () => { c.f.keyProg = false; } });
    m.push({ label: ab ? 'Clear the major fault (keyswitch PROG → RUN, clear faults)' : 'Clear the CPU error and restart (STOP → RUN)', cfg: true, run: () => { c.f.majorFlt = false; c.runT = 0; } });
    m.push({ label: ab ? 'Remove and disable all I/O forces' : 'Stop forcing (remove all forces)', cfg: true, run: () => { c.forces = {}; c.f.forced = false; } });
    if (ab) {
      m.push({ label: 'Replace the controller battery', repair: true, run: () => { c.f.batt = false; } });
      m.push({ label: 'Load the program from the SD card (Load Image)', cfg: true, run: () => { if (c.f.fw) { app.say('The load fails: the image on the card was saved from firmware v32 — this controller is running v20. Flash the firmware first.'); return; } c.f.noProg = false; } });
      m.push({ label: 'Flash controller firmware to v32.011 (ControlFLASH)', cfg: true, run: () => { c.f.fw = false; } });
    } else {
      m.push({ label: 'Re-insert the SIMATIC memory card', repair: true, run: () => { c.f.card = false; } });
      m.push({ label: 'Update CPU firmware to V4.6 (TIA online & diagnostics)', cfg: true, run: () => { c.f.fw = false; } });
      m.push({ label: 'Download the project from TIA Portal (hardware + software)', cfg: true, run: () => { if (c.f.fw) { app.say('Download refused: the project is configured for firmware V4.6, the CPU is on V4.2. Update the firmware or change the device version.'); return; } c.f.noProg = false; } });
    }
    return m;
  };
})();

/* ---------------- 24 V DIN-rail Ethernet switch ---------------- */
TYPES.nsw = {
  size: () => ({ w: 170, h: 90 }),
  terms: () => [['+24', 20, 90, 'down'], ['0V', 46, 90, 'down']],
  init(c) { c.pw = false; },
  elements(c, E) { if (!c.f.dead) E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 300 }); },
  ohms(c, E) { E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 900 }); },
  settle(c, s) { const pw = s.vdc(P(c, '+24'), P(c, '0V')) > 19; if (pw !== c.pw) { c.pw = pw; return true; } return false; },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 170, height: 90, rx: 4, fill: '#263238', stroke: '#111' }, g);
    c._p = [];
    (c.ports ? c.ports.map(x => x[0]) : ['PLC', 'RIO', 'DRV', 'PC', '5']).forEach((n, i) => { const x = 18 + i * 32; el('rect', { x: x - 11, y: 8, width: 22, height: 18, rx: 2, fill: '#111', stroke: '#90a4ae' }, g); txt(g, x, 38, n, 'clbl tiny'); c._p.push(led(g, x, 48)); });
    txt(g, 85, 70, c.label + ' (unmanaged, 24 V)', 'clbl tiny'); c._pw = led(g, 155, 80);
  },
  refresh(c) {
    const s = App.sim, up = c.pw && !c.f.dead;
    setLed(c._pw, up);
    const devs = (c.ports ? c.ports.map(x => x[1]) : ['PLC', 'RIO', 'DRV', null, null]).map(id => id && s && s.c[id]);
    c._p.forEach((l, i) => { const d = devs[i]; const on = up && d && (d.powered || d.pw) && !d.pull && !(d.dropping > 0); setLed(l, on || (i === 3 && up && c.f.dupCam), Math.random() < 0.5 ? '#00e676' : '#1b5e20'); });
  },
  inspect: (c) => c.pw && !c.f.dead ? `${c.label}: 5-port unmanaged Ethernet switch on the DIN rail. Port 1 PLC, 2 remote I/O, 3 drive, 4 laptop/service port${c.f.dupCam ? ' — there\'s a NEW cable in port 4 going out of the panel to the new vision camera the integrator installed last week. Its label says "IP 192.168.' + (c.brand === 's7' ? '0' : '1') + '.20"' : ''}.` : `${c.label}: all LEDs dark.${c.f.dead && c.pw ? ' 24 V is present at its terminals but nothing lights — the switch has failed.' : ''}`,
  menu: (c) => c.f.dupCam || c.wasDup ? [{ label: 'Re-address the new vision camera to .30 (free address on the IP list)', cfg: true, run: () => { c.f.dupCam = false; c.wasDup = true; } }] : [],
  part: 'Ethernet switch', cost: 320,
};

/* ---------------- remote I/O station ---------------- */
TYPES.netio = {
  size: () => ({ w: 330, h: 120 }),
  terms: () => [['+24', 18, 0, 'up'], ['0V', 44, 0, 'up'], ['L+', 74, 0, 'up'], ['M', 100, 0, 'up'],
    ['I0', 130, 120, 'down'], ['I1', 156, 120, 'down'], ['I2', 182, 120, 'down'], ['I3', 208, 120, 'down'],
    ['Q0', 238, 120, 'down'], ['Q1', 264, 120, 'down'], ['AI+', 294, 120, 'down'], ['AI-', 318, 120, 'down']],
  tlabel(c, n) {
    const ab = c.brand === 'ab';
    const map = ab ? { '+24': 'V+', '0V': 'COM', 'L+': 'FP V+', M: 'FP COM', 'AI+': 'IN0+', 'AI-': 'IN0−' } : { '+24': 'L+', '0V': 'M', 'L+': 'P1', M: 'P2', 'AI+': 'AI0+', 'AI-': 'AI0−' };
    let m;
    if ((m = /^I(\d)$/.exec(n))) return ab ? `IN${m[1]}` : `DI${m[1]}`;
    if ((m = /^Q(\d)$/.exec(n))) return ab ? `OUT${m[1]}` : `DQ${m[1]}`;
    return map[n] || n;
  },
  init(c) { c.pw = false; c.fp = false; c.inp = [0, 0, 0, 0]; c.out = [0, 0]; c.qsc = [false, false]; c.qT = [0, 0]; c.ai = 0; c.mA = 0; c.conn = 'no power at the device'; c.dropping = 0; c.hold = 0; c.errs = 0; c.lo = c.lo || 0; c.hi = c.hi || 100; },
  elements(c, E) {
    if (!c.f.dead) E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 300 });
    E.push({ k: 'R', a: P(c, 'L+'), b: P(c, 'M'), r: 2400 });
    for (let i = 0; i < 4; i++) E.push({ k: 'R', a: P(c, 'I' + i), b: P(c, 'M'), r: 4700 });
    E.push({ k: 'R', a: P(c, 'AI+'), b: P(c, 'AI-'), r: 250 });
    for (let i = 0; i < 2; i++) if (c.out[i]) E.push({ k: 'S', a: P(c, 'L+'), b: P(c, 'Q' + i) });
  },
  ohms(c, E) {
    E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 900 });
    E.push({ k: 'R', a: P(c, 'L+'), b: P(c, 'M'), r: 9000 });
    for (let i = 0; i < 4; i++) E.push({ k: 'R', a: P(c, 'I' + i), b: P(c, 'M'), r: 4700 });
    E.push({ k: 'R', a: P(c, 'AI+'), b: P(c, 'AI-'), r: 250 });
  },
  dataOK: (c) => c.conn === 'ok' && !c.f.wrongMod,
  settle(c, s) {
    const pw = s.vdc(P(c, '+24'), P(c, '0V')) > 19 && !c.f.dead;
    const fp = pw && s.vdc(P(c, 'L+'), P(c, 'M')) > 19;
    c.pw = pw; c.fp = fp;
    c.conn = netConn(c, s);
    const modOK = !c.f.wrongMod && !c.f.modDI;
    const inp = [0, 1, 2, 3].map(i => (fp && modOK && s.vdc(P(c, 'I' + i), P(c, 'M')) > 15) ? 1 : 0);
    const plc = s.c[c.plc || 'PLC'];
    const live = this.dataOK(c) && plc && plc.powered && !plc.halt && fp;
    // short-circuit protection: an output that was on in this solution, with field power, but its voltage collapsed
    for (let i = 0; i < 2; i++) if (c.out[i] && fp && s.vdc(P(c, 'Q' + i), P(c, 'M')) < 5) { c.qsc[i] = true; c.qT[i] = 2; if (!c.scLogged) s.event(`${c.label}: output ${i} switched off — short circuit / overload detected.`); c.scLogged = true; }
    const out = [0, 1].map(i => live && plc.tags['Q1.' + i] && !c.qsc[i] ? 1 : 0);
    const ch = out.some((v, i) => v !== c.out[i]) || inp.some((v, i) => v !== c.inp[i]);
    c.inp = inp; c.out = out;
    return ch;
  },
  update(c, s, dt) {
    netDrops(c, s, dt);
    for (let i = 0; i < 2; i++) if (c.qsc[i]) { c.qT[i] -= dt; if (c.qT[i] <= 0) c.qsc[i] = false; }
    c.mA = Math.max(0, s.vdc(P(c, 'AI+'), P(c, 'AI-'))) / 250 * 1000;
    c.wb = c.fp && c.mA < 1.2;
    c.ai = c.wb ? (c.brand === 's7' ? 32767 : -25) : c.lo + (c.mA - 4) / 16 * (c.hi - c.lo);
  },
  diag(c) {
    const ab = c.brand === 'ab', d = [];
    if (!c.pw) return ['no power on the adapter'];
    if (c.f.wrongMod) d.push(ab ? 'Slot 1: module mismatch — configured 1734-IB4 (4 DC IN), found 1734-OB4E (4 DC OUT). Connection to slot 1 refused (Code 16#0114, electronic keying).' : 'Slot 1: wrong module type');
    if (c.f.modDI) d.push(ab ? 'Slot 1 1734-IB4: module fault (internal) — status bits all faulted' : 'Slot 1 DI 4x24VDC: module fault — hardware fault in module');
    if (!c.fp) d.push(ab ? 'Field power loss on the input/output modules (FP V+ / FP COM): field-side channels unpowered' : 'Slot 1-3: supply voltage L+ missing (P1/P2 potential group)');
    if (c.wb) d.push(ab ? 'Slot 3 IN0: under-range / open wire (input < 3.6 mA)' : 'Slot 3 AI0: wire break (current < 1.2 mA)');
    for (let i = 0; i < 2; i++) if (c.qsc[i]) d.push(ab ? `Slot 2 OUT${i}: short circuit / overload — channel shut down, retrying` : `Slot 2 DQ${i}: short circuit — channel switched off`);
    return d;
  },
  publish(c, s, plc) {
    const ok = c.conn === 'ok';
    plc.tags.RIO_OK = ok && !c.f.wrongMod;
    for (let i = 0; i < 4; i++) plc.tags['I1.' + i] = ok && !!c.inp[i];
    plc.tags.AI4 = ok ? c.ai : 0;
  },
  render(c, g) {
    const ab = c.brand === 'ab';
    el('rect', { x: 0, y: 0, width: 330, height: 120, rx: 4, fill: ab ? '#5d6870' : '#3b474d', stroke: '#1c262b' }, g);
    el('rect', { x: 0, y: 0, width: 330, height: 5, fill: ab ? '#c62828' : '#00b2a9' }, g);
    el('rect', { x: 6, y: 14, width: 104, height: 88, rx: 2, fill: ab ? '#3e474d' : '#2e383d' }, g);
    txt(g, 58, 30, ab ? 'POINT I/O 1734-AENT' : 'ET 200SP IM155-6', 'clbl tiny'); txt(g, 58, 44, c.label, 'clbl');
    const L = ab ? ['MOD', 'NS', 'LINK'] : ['RN', 'ER', 'LK'];
    c._l = L.map((n, i) => { const l = led(g, 20 + i * 32, 62); txt(g, 20 + i * 32, 80, n, 'clbl tiny'); return l; });
    if (ab) txt(g, 58, 96, `IP switches: ${c.f.ip ? '9 9 9' : '0 2 0'}`, 'clbl tiny'); else txt(g, 58, 96, `name: ${c.f.name ? '(empty)' : c.pnName}`, 'clbl tiny');
    const mods = ab ? ['IB4', 'OB4E', 'IE2C'] : ['DI 4x', 'DQ 4x', 'AI 2x', 'SRV'];
    mods.forEach((n, i) => { const x = 118 + i * (ab ? 70 : 52); el('rect', { x, y: 14, width: ab ? 64 : 48, height: 74, rx: 2, fill: ab ? '#4b555c' : '#cfd8dc', stroke: '#263238' }, g); txt(g, x + (ab ? 32 : 24), 30, n, ab ? 'clbl tiny' : 'tiny-dark'); });
    c._srv = el('rect', { x: 118 + 3 * 52, y: 14, width: 48, height: 74, fill: '#263238', opacity: 0 }, g);
    c._in = [0, 1, 2, 3].map(i => led(g, 130 + i * 14, 52));
    c._out = [0, 1].map(i => led(g, (ab ? 200 : 182) + i * 14, 52));
    c._ai = txt(g, ab ? 290 : 250, 66, '', 'clbl tiny');
  },
  refresh(c) {
    const ab = c.brand === 'ab', ok = c.conn === 'ok', bad = this.diag(c).length > 0;
    const blink = Math.floor(Date.now() / 300) % 2;
    if (ab) {
      setLed(c._l[0], c.pw, bad ? '#ff1744' : '#00e676');
      setLed(c._l[1], c.pw && (ok || blink), ok ? '#00e676' : c.f.ip ? '#ffd600' : '#ff1744');
      setLed(c._l[2], c.pw && !c.pull && !(c.dropping > 0), '#00e676');
    } else {
      setLed(c._l[0], c.pw && (ok || blink), '#00e676');
      setLed(c._l[1], c.pw && (bad || !ok) && blink, '#ff1744');
      setLed(c._l[2], c.pw && !c.pull && !(c.dropping > 0), '#00e676');
    }
    c._in.forEach((l, i) => setLed(l, c.inp[i]));
    c._out.forEach((l, i) => setLed(l, c.out[i] || c.qsc[i], c.qsc[i] ? '#ff1744' : '#00e676'));
    c._ai.textContent = c.pw ? `${c.mA.toFixed(1)} mA` : '';
    c._srv.setAttribute('opacity', c.f.server ? 1 : 0);
  },
  inspect(c, s) {
    const ab = c.brand === 'ab';
    if (!c.pw) return `${c.label}: remote I/O station — all LEDs dark (no power at the adapter's ${ab ? 'V+/COM' : 'L+/M'}).`;
    const d = this.diag(c);
    return `${c.label}: ${ab ? 'POINT I/O 1734-AENT adapter + IB4 / OB4E / IE2C modules' : 'ET 200SP IM 155-6 PN interface + DI / DQ / AI modules + server module'}. Connection from the PLC: ${c.conn === 'ok' ? 'OK' : c.conn.toUpperCase()}. ` +
      (ab ? `Network address switches read ${c.f.ip ? '9-9-9 (that\'s the factory setting = DHCP/BOOTP)' : '0-2-0 (→ 192.168.1.20)'}. ` : `PROFINET name: ${c.f.name ? '(none — it\'s a new interface module)' : '"' + c.pnName + '"'}. `) +
      (c.f.server ? 'There is NO server module at the right-hand end of the station — just the bare backplane end. ' : '') +
      (d.length ? 'Module status: ' + d.join('; ') + '. ' : 'All modules OK. ') +
      (c.f.cable ? 'The Ethernet cable to the station is crushed flat where it runs under the guard-rail foot, and the RJ45 latch is broken. ' : '') +
      `Inputs ON: ${c.inp.map((v, i) => v ? (ab ? 'IN' : 'DI') + i : null).filter(Boolean).join(', ') || 'none'}. Analog: ${c.mA.toFixed(1)} mA.`;
  },
  menu(c, app) {
    const ab = c.brand === 'ab';
    const m = [];
    if (ab) m.push({ label: 'Set the address thumbwheels to 0-2-0 and power-cycle the adapter', repair: true, run: () => { c.f.ip = false; } });
    else m.push({ label: `TIA: Online & diagnostics → assign PROFINET device name "${c.pnName}"`, cfg: true, run: () => { c.f.name = false; } });
    m.push({ label: 'Replace the Ethernet cable to the station', repair: true, run: () => { c.f.cable = false; c.errs = 0; } });
    m.push({ label: ab ? 'Replace the slot 1 input module (1734-IB4)' : 'Replace the slot 1 DI module', repair: true, run: () => { c.f.modDI = false; c.f.wrongMod = false; } });
    if (!ab) m.push({ label: 'Fit a server module at the end of the station', repair: true, run: () => { c.f.server = false; } });
    m.push({ label: ab ? 'Replace the 1734-AENT adapter' : 'Replace the IM 155-6 interface module', repair: true, run: () => { const was = c.f.dead; c.f.dead = false; if (was && !ab) c.f.name = true; if (was && ab) c.f.ip = c.f.ip; } });
    return m;
  },
};

/* ---------------- network drive ---------------- */
TYPES.ndrv = {
  size: () => ({ w: 170, h: 200 }),
  terms: () => [['L1', 30, 0, 'up'], ['L2', 85, 0, 'up'], ['L3', 140, 0, 'up'], ['T1', 30, 200, 'down'], ['T2', 85, 200, 'down'], ['T3', 140, 200, 'down']],
  init(c) { c.bus = false; c.pw = false; c.freq = 0; c.conn = 'no power at the device'; c.dropping = 0; c.hold = 0; c.errs = 0; c.fault = null; c.lastCmd = false; },
  elements(c, E) {
    for (const t of ['L1', 'L2', 'L3']) E.push({ k: 'R', a: P(c, t), b: P(c, '_in'), r: 4000 });
    if (c.freq > 0.3) [0, -120, 120].forEach((a, i) => E.push({ k: 'V', a: P(c, 'T' + (i + 1)), b: P(c, '_o'), ac: polar(VPH * c.freq / 60, a) }));
  },
  ohms(c, E) { for (const t of ['L1', 'L2', 'L3']) E.push({ k: 'R', a: P(c, t), b: P(c, '_in'), r: 80000 }); },
  settle(c, s) {
    const bus = s.vac(P(c, 'L1'), P(c, 'L2')) > 350;
    c.bus = bus; c.pw = bus;
    c.conn = netConn(c, s);
    const plc = s.c[c.plc || 'PLC'];
    const ok = c.conn === 'ok';
    let cmd;
    if (ok) { cmd = !!(plc.tags.DrvRun && !plc.halt); c.lastCmd = cmd; if (c.fault === 'comm') c.fault = null; }
    else if (c.f.commLoss) cmd = c.lastCmd;             // comm-loss action = "continue last speed"
    else { cmd = false; if (c.freq > 1 || c.lastCmd) c.fault = 'comm'; c.lastCmd = false; }
    if (c.f.safe) cmd = false;
    if (!bus) cmd = false;
    const want = cmd ? (c.f.params ? 6 : 55) : 0;
    const ch = (want > 0) !== (c.target > 0);
    c.target = want;
    return ch;
  },
  update(c, s, dt) { netDrops(c, s, dt); const t = c.target || 0; c.freq += Math.sign(t - c.freq) * Math.min(Math.abs(t - c.freq), dt * 25); if (c.freq < 0.05) c.freq = 0; },
  code(c) {
    const ab = c.brand === 'ab';
    if (!c.bus) return '';
    if (c.f.safe) return ab ? 'F059 Safety Open' : 'A01693 STO active (no jumper on DI 4/5)';
    if (c.fault === 'comm' && c.conn !== 'ok') return ab ? 'F081 Port 1-5 DSI / Net Loss' : 'F08501 PROFINET setpoint timeout';
    if (c.conn !== 'ok') return ab ? 'Net: not connected' : 'A08511 PROFINET: no connection';
    return `${c.freq.toFixed(1)} Hz`;
  },
  publish(c, s, plc) {
    const ok = c.conn === 'ok';
    plc.tags.DRV_OK = ok && !c.f.safe;
    plc.tags.DRV_ACT = ok && c.freq > 1;
  },
  render(c, g) {
    const ab = c.brand === 'ab';
    el('rect', { x: 0, y: 0, width: 170, height: 200, rx: 6, fill: ab ? '#424242' : '#455a64', stroke: '#1c262b' }, g);
    el('rect', { x: 20, y: 20, width: 130, height: 36, rx: 3, fill: '#1b2a1f' }, g); c._d = txt(g, 85, 44, '', 'ctl-sv');
    txt(g, 85, 76, c.label, 'clbl'); txt(g, 85, 90, ab ? 'PowerFlex 525-style, EtherNet/IP' : 'G120-style, CU240E-2 PN', 'clbl tiny');
    c._ns = led(g, 40, 112); txt(g, 62, 116, ab ? 'NET A' : 'BF', 'clbl tiny');
    c._fl = led(g, 110, 112); txt(g, 132, 116, ab ? 'FAULT' : 'SF', 'clbl tiny');
    el('rect', { x: 66, y: 130, width: 38, height: 22, rx: 2, fill: '#111', stroke: '#90a4ae' }, g);
  },
  refresh(c) {
    c._d.textContent = this.code(c);
    const ok = c.conn === 'ok';
    setLed(c._ns, c.bus && (ok || Math.floor(Date.now() / 400) % 2), ok ? '#00e676' : '#ff1744');
    setLed(c._fl, c.bus && (c.f.safe || c.fault), '#ff1744');
  },
  inspect(c) {
    const ab = c.brand === 'ab';
    if (!c.bus) return `${c.label}: display dark — no power.`;
    return `${c.label}: display "${this.code(c)}". Network connection from the PLC: ${c.conn === 'ok' ? 'OK' : c.conn.toUpperCase()}. ` +
      (ab ? `Comm parameters: C128 EN Addr Sel = ${c.f.dhcp ? '2 (BOOTP/DHCP — factory default)' : '1 (Parameters)'}, IP ${c.f.dhcp ? '0.0.0.0' : c.ipAddr}. C143 EN Comm Flt Actn = ${c.f.commLoss ? '4 "Continu Last" (keeps running at the last speed if the network is lost!)' : '0 "Fault"'}. P047 Speed Ref = ${c.f.params ? '1 Drive Pot (factory default) — P041 Accel 10 s, P033 Motor OL Cur default' : '15 EtherNet/IP'}.`
        : `PROFINET name "${c.f.name ? '' : c.pnName}"${c.f.name ? ' (empty — new control unit)' : ''}. p922 telegram = ${c.f.telegram ? '20' : '1'}. p2040 fieldbus monitoring = ${c.f.commLoss ? '0 ms (OFF — keeps running if the network is lost!)' : '100 ms'}. p1000 setpoint source = ${c.f.params ? '0 (factory default after replacement — no setpoint), p1080 min = 6 Hz' : '6 (fieldbus)'}.`) +
      (c.f.safe ? (ab ? ' The S1-S2-S+ safety jumper is missing from the control terminal block (the new drive came without it fitted).' : ' DI 4/DI 5 (STO) have no jumper — STO is active.') : '') +
      (c.f.card ? ' The comm adapter has no LEDs at all.' : '') + (c.f.cable ? ' The patch cable into the drive\'s Ethernet port has a cracked RJ45 latch and the plug wiggles out when you touch it — and the cable runs right next to the motor leads.' : '');
  },
  menu(c, app) {
    const ab = c.brand === 'ab';
    const m = [];
    if (ab) m.push({ label: 'Set C128 = 1 (Parameters) and C129-C132 IP to 192.168.1.21, then power-cycle', cfg: true, run: () => { c.f.dhcp = false; } });
    else {
      m.push({ label: `TIA: assign PROFINET device name "${c.pnName}" to the drive`, cfg: true, run: () => { c.f.name = false; } });
      m.push({ label: 'Set p922 = 1 (standard telegram 1, as configured)', cfg: true, run: () => { c.f.telegram = false; } });
    }
    m.push({ label: ab ? 'Download the drive parameter backup (CCW)' : 'Download the drive parameters from the TIA project (Startdrive)', cfg: true, run: () => { c.f.params = false; } });
    m.push({ label: ab ? 'Set C143 Comm Flt Actn = 0 (Fault)' : 'Set p2040 fieldbus monitoring = 100 ms', cfg: true, run: () => { c.f.commLoss = false; } });
    m.push({ label: ab ? 'Fit the S1-S2-S+ safety jumper (no safety circuit on this drive)' : 'Wire the STO inputs per the print (DI 4/DI 5 to +24 V)', repair: true, run: () => { c.f.safe = false; } });
    m.push({ label: 'Reset drive fault', run: () => { c.fault = null; } });
    m.push({ label: 'Replace the Ethernet cable to the drive', repair: true, run: () => { c.f.cable = false; c.errs = 0; } });
    m.push({ label: 'Replace the comm adapter', repair: true, run: () => { c.f.card = false; } });
    return m;
  },
  part: 'drive', cost: 1700,
};

/* ---------------- tray / product line (two motors) ---------------- */
TYPES.tline = {
  size: (c) => ({ w: c.w || 400, h: 130 }),
  terms: () => [],
  init(c) { c.items = []; c.gap = 0; c.done = 0; c.off = [0, 0]; c.L = c.level || 62; },
  elements() { }, ohms() { },
  update(c, s, dt) {
    const m1 = s.c[c.motor], m2 = s.c[c.motor2];
    const v1 = m1 && m1.state === 'run' && !c.f.trayJam ? 0.12 : 0;
    const v2 = m2 && m2.state === 'run' && !c.f.trayJam ? 0.12 * Math.min(1, m2.speed || 0) : 0;
    c.v1 = v1; c.v2 = v2;
    c.off[0] = (c.off[0] + dt * 240 * v1) % 40; c.off[1] = (c.off[1] + dt * 240 * v2) % 40;
    if (v1 > 0) { c.gap += v1 * dt; if (c.gap > 0.18) { c.gap = 0; c.items.push({ x: 0 }); } }
    for (const it of c.items) it.x += (it.x < 0.5 ? v1 : v2) * dt;
    const n0 = c.items.length;
    c.items = c.items.filter(it => it.x <= 1);
    c.done += n0 - c.items.length;
    // trays pile up at the transfer if the metering belt isn't moving
    if (v1 > 0 && v2 < 0.03) { const q = c.items.filter(it => it.x >= 0.45 && it.x < 0.5); if (q.length > 2) c.backed = true; }
    if (v2 > 0.06) c.backed = false;
  },
  sense(c, at) {
    if (at === 'tray') return c.items.some(it => it.x > 0.08 && it.x < 0.14);
    if (at === 'jam') return !!c.f.trayJam || !!c.backed;
    if (at === 'guard') return !c.f.guardOpen;
    return false;
  },
  render(c, g) {
    const w = c.w || 400;
    el('rect', { x: 0, y: 60, width: w / 2 - 4, height: 24, rx: 12, fill: '#263238' }, g);
    el('rect', { x: w / 2 + 4, y: 60, width: w / 2 - 4, height: 24, rx: 12, fill: '#37474f' }, g);
    c._b1 = el('line', { x1: 10, y1: 62, x2: w / 2 - 14, y2: 62, stroke: '#b0bec5', 'stroke-width': 3, 'stroke-dasharray': '10 30' }, g);
    c._b2 = el('line', { x1: w / 2 + 14, y1: 62, x2: w - 10, y2: 62, stroke: '#b0bec5', 'stroke-width': 3, 'stroke-dasharray': '10 30' }, g);
    txt(g, w / 4, 100, c.lab1 || 'infeed (M1)', 'tiny-dark'); txt(g, w * 0.75, 100, c.lab2 || 'metering (drive)', 'tiny-dark');
    c._it = [];
    for (let i = 0; i < 8; i++) c._it.push(el('rect', { x: -10, y: 40, width: 20, height: 18, rx: 2, fill: '#ffe0b2', stroke: '#8d6e63', visibility: 'hidden' }, g));
    c._g = el('rect', { x: w * 0.62, y: 10, width: 60, height: 40, fill: 'none', stroke: '#ffd600', 'stroke-width': 3 }, g); txt(g, w * 0.62 + 30, 6, 'guard door', 'tiny-dark');
    txt(g, w - 40, 124, c.label, 'plbl');
    c._m = txt(g, w / 2, 20, '', 'warn-txt');
  },
  refresh(c) {
    const w = c.w || 400;
    c._b1.setAttribute('stroke-dashoffset', -c.off[0]); c._b2.setAttribute('stroke-dashoffset', -c.off[1]);
    c._it.forEach((r, i) => { const it = c.items[i]; if (!it) { r.setAttribute('visibility', 'hidden'); return; } r.setAttribute('visibility', 'visible'); r.setAttribute('x', 10 + it.x * (w - 20) - 10); });
    c._g.setAttribute('transform', c.f.guardOpen ? 'translate(0,-14)' : '');
    c._m.textContent = c.f.trayJam ? '⚠ jam at the transfer' : c.backed ? 'trays backing up' : '';
  },
  inspect: (c) => `${c.label}: trays come in on the infeed belt (M1, across-the-line) and are spaced out on the metering belt (drive). Trays through: ${c.done}. Hopper level ${c.L}%. ` + (c.f.trayJam ? 'A tray is jammed crossways at the transfer plate.' : '') + (c.f.guardOpen ? ' The guard door over the transfer is open.' : ' Guard door closed.'),
  menu: (c) => [{ label: 'Clear the jammed tray', repair: true, run: () => { c.f.trayJam = false; c.backed = false; } }, { label: 'Close the guard door', run: () => { c.f.guardOpen = false; } }],
};

/* ---------------- online diagnostics panel (I/O configuration tree / diagnostic buffer) ---------------- */
function PLC_DIAG(plc, B) {
  const s = App.sim; if (!s || !plc.powered) return '';
  const ab = B === 'ab', N = NETX[B || 'ab'];
  const rio = s.list.find(x => x.type === 'netio'), drv = s.list.find(x => x.type === 'ndrv'), sw = s.list.find(x => x.type === 'nsw');
  const row = (d, name, addr) => {
    if (!d) return '';
    const ok = d.conn === 'ok' && !(d.type === 'netio' && TYPES.netio.diag(d).length) && !(d.type === 'ndrv' && (d.f.safe || d.fault));
    const st = d.conn !== 'ok' ? d.conn : d.type === 'netio' ? (TYPES.netio.diag(d).join('; ') || 'Running') : d.f.safe ? (ab ? 'Running — drive faulted: F059 Safety Open' : 'Running — drive alarm A01693 STO active') : d.fault ? 'drive faulted' : 'Running';
    return `<tr><td>${ok ? '✓' : '⚠'} ${name}</td><td>${addr}</td><td class="${ok ? 'ok' : 'bad'}">${st}</td><td>${d.errs || 0}</td></tr>`;
  };
  const faults = [];
  if (plc.f.noProg) faults.push(ab ? 'Major fault Type 1 Code 60: non-recoverable — controller memory was cleared on power-up (battery was dead). No project in the controller.' : 'CPU has no valid user program.');
  if (plc.f.fw) faults.push(ab ? 'Controller firmware v20.011 — project and SD-card image are v32. "Revision mismatch: the project cannot be downloaded/loaded to this controller."' : 'CPU firmware V4.2 — the configured CPU is V4.6: "Version of the configured CPU does not match the module plugged."');
  if (plc.f.card) faults.push('STOP: SIMATIC memory card removed — no program (load memory is on the card).');
  if (plc.f.majorFlt) faults.push(ab ? 'Major fault Type 3 Code 23: "At least one required connection was not established before going to Run mode / failed while in Run" — RIO1 has Major Fault On Controller If Connection Fails While in Run Mode ticked.' : 'STOP caused by I/O access error (rio1 failure).');
  if (plc.f.batt) faults.push(ab ? 'Minor fault Type 10 Code 10: battery not detected or needs replacing.' : '');
  if (plc.f.keyProg) faults.push(ab ? 'Keyswitch is in PROG — the program is not scanning; outputs are held off.' : 'STOP requested from the programming device (operator stopped the CPU).');
  if (plc.f.forced) faults.push(ab ? 'I/O forces are INSTALLED and ENABLED: ' + Object.entries(plc.forces).map(([k, v]) => `${k} = ${v ? 1 : 0}`).join(', ') : 'Force active: ' + Object.entries(plc.forces).map(([k, v]) => `${k} = ${v ? 'TRUE' : 'FALSE'}`).join(', '));
  return `<div class="pd-h">${ab ? '📋 Controller status & I/O configuration (Logix-style)' : '📋 Online & diagnostics — diagnostic buffer (TIA-style)'}</div>` +
    (faults.filter(Boolean).length ? `<ul class="pd-f">${faults.filter(Boolean).map(f => `<li>${f}</li>`).join('')}</ul>` : `<div class="small">${ab ? 'No major/minor faults.' : 'No current entries in the diagnostic buffer.'}</div>`) +
    (!rio && !drv ? '' : `<table class="pd-t"><tr><th>${N.proto} device</th><th>${ab ? 'IP address' : 'device name / IP'}</th><th>status</th><th>errors</th></tr>` +
    row(rio, N.rio, ab ? N.rioIP : `${rio && rio.pnName} · ${N.rioIP}`) + row(drv, N.drv, ab ? N.drvIP : `${drv && drv.pnName} · ${N.drvIP}`) + '</table>') +
    (sw && sw.f.dupCam ? `<div class="small">Laptop note: arp -a shows two different MAC addresses answering for ${N.rioIP} over the last minute.</div>` : '');
}
