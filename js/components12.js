'use strict';
/* Industrial networks: managed switch, PLC CPU with Ethernet, remote I/O adapter, network drive, HMI, Ethernet patch cables */

const NET = { mask: '255.255.255.0', plcIP: '192.168.1.1', rioIP: '192.168.1.20', vfdIP: '192.168.1.21', hmiIP: '192.168.1.10' };
const subnet = (ip) => ip.split('.').slice(0, 3).join('.');
const pw24 = (c, s) => s.vdc(P(c, '+24'), P(c, '0V')) > 19;

/* network evaluation, run once per step by the switch */
function netEval(s, dt) {
  dt = dt || 0.1;
  s.netDown = s.netDown || { rio: 0, vfd: 0 };
  const sw = s.list.find(c => c.type === 'esw'); if (!sw) return;
  const cabs = s.list.filter(c => c.type === 'ecab');
  const nodes = s.list.filter(c => c.ip !== undefined);
  const swUp = sw.pw && !sw.f.dead;
  const loop = cabs.some(c => c.loop && c.f.present);
  // link state per node
  for (const n of nodes) { n.link = false; n.err = 0; n.port = null; n.vlan = null; }
  for (const c of cabs) {
    if (c.loop) continue;
    const n = s.c[c.dev];
    const port = c.f.wrongPort ? c.altPort : c.port;
    const portOn = !(sw.f.portOff && port === sw.offPort);
    c.up = swUp && n && n.pw && !c.f.unplugged && !c.f.cut && portOn;
    if (!c.up) continue;
    n.link = true; n.port = port; n.vlan = port === 6 ? 'office' : 'ctrl';
    n.err = (c.f.damaged ? 0.6 : 0) + (c.f.badTerm ? 0.5 : 0) + (c.f.tooLong ? 0.45 : 0) + (c.f.routing && s.c[s.def.motor] && s.c[s.def.motor].state === 'run' ? 0.7 : 0);
  }
  const dupIP = (ip) => nodes.filter(n => n.pw && n.link && n.curIP() === ip).length > 1;
  const reach = (n, ip) => !!n && n.pw && n.link && n.vlan === 'ctrl' && subnet(n.curIP()) === subnet(NET.plcIP) && (!ip || n.curIP() === ip) && swUp;
  const plc = s.c.PLC;
  const stormy = loop && swUp;
  const conn = (n, ip) => {
    if (!plc.pw || !plc.link || plc.vlan !== 'ctrl') return 'PLC not on the network';
    if (!n || !n.pw) return n && n.bus ? 'no response (comm card)' : 'no power';
    if (!n.link) return 'no link';
    if (stormy) return Math.random() < 0.5 ? 'timeout (network storm)' : 'ok';
    if (n.vlan !== 'ctrl') return 'unreachable (wrong network)';
    if (subnet(n.curIP()) !== subnet(NET.plcIP)) return 'unreachable (wrong subnet)';
    if (n.curIP() !== ip) return `no device at ${ip}`;
    if (dupIP(ip)) return Math.random() < 0.5 ? 'timeout (duplicate IP)' : 'ok';
    if (n.f.keying) return 'connection rejected (module mismatch)';
    if (n.f.card) return 'no response';
    const e = n.err + (plc.f.rpi ? 0.5 : 0);
    if (e && Math.random() < e * 0.08) return 'timeout';
    return 'ok';
  };
  const hold = (k, r) => {
    if (/^timeout/.test(r)) s.netDown[k] = 2.5;
    if (s.netDown[k] > 0) { s.netDown[k] -= dt; if (r === 'ok') return 'timeout (reconnecting)'; }
    return r;
  };
  s.net = { rio: hold('rio', conn(s.c.RIO, NET.rioIP)), vfd: hold('vfd', conn(s.c.VFD, NET.vfdIP)), hmi: 'ok', storm: stormy };
  const h = s.c.HMI;
  s.net.hmi = !h || !h.pw ? 'no power' : !h.link ? 'no link' : stormy ? 'erratic' : h.f.hmiIp ? 'COMM ERROR (target 192.168.1.100)' : !reach(h) ? 'unreachable' : dupIP(h.curIP()) ? 'ok' : 'ok';
}

/* ---------------- Managed Ethernet switch ---------------- */
TYPES.esw = {
  size: () => ({ w: 300, h: 80 }),
  terms: () => [['+24', 20, 80, 'down'], ['0V', 46, 80, 'down']],
  init(c) { c.pw = false; },
  elements(c, E) { E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 300 }); },
  ohms(c, E) { E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 900 }); },
  settle(c, s) { const pw = pw24(c, s); if (pw !== c.pw) { c.pw = pw; return true; } return false; },
  update(c, s, dt) { netEval(s, dt); },
  port(i) { return [26 + (i - 1) * 32, 16]; },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 300, height: 80, rx: 4, fill: '#263238', stroke: '#111' }, g);
    c._leds = [];
    for (let i = 1; i <= 8; i++) { const [x] = this.port(i); el('rect', { x: x - 10, y: 6, width: 20, height: 18, rx: 2, fill: '#111', stroke: '#90a4ae' }, g); txt(g, x, 36, String(i), 'clbl tiny'); c._leds.push(led(g, x, 46)); }
    txt(g, 150, 66, c.label + ' managed switch', 'clbl tiny');
    c._pw = led(g, 284, 66);
  },
  refresh(c) {
    setLed(c._pw, c.pw && !c.f.dead);
    const s = App.sim;
    c._leds.forEach((l, i) => {
      const port = i + 1;
      const cab = s && s.list.find(x => x.type === 'ecab' && ((x.f.wrongPort ? x.altPort : x.port) === port || (x.loop && x.f.present && (port === 7 || port === 8))));
      const up = cab && (cab.loop ? true : cab.up);
      setLed(l, c.pw && !c.f.dead && up, s && s.net && s.net.storm ? (Math.random() < 0.5 ? '#ffd600' : '#333') : '#00e676');
    });
  },
  inspect: (c) => c.pw && !c.f.dead ? `${c.label}: managed 8-port Ethernet switch, 24 VDC. Port plan: 1 PLC · 2 drive · 3 remote I/O · 4 HMI · 6 = OFFICE VLAN (not the control network) · 7-8 spare. ${c.f.portOff ? `Its configuration shows port ${c.offPort} administratively DISABLED.` : 'All control ports enabled.'}` +
    (App.sim && App.sim.net && App.sim.net.storm ? ' Every port LED is blinking wildly — broadcast storm.' : '') : `${c.label}: all LEDs dark.${c.f.dead && c.pw ? ' It has 24 V but nothing lights — the switch has failed.' : ''}`,
  menu: (c) => [{ label: `Switch config: enable port ${c.offPort}`, cfg: true, run: () => { c.f.portOff = false; } }],
  part: 'Ethernet switch', cost: 650,
};

/* shared Ethernet node behaviour */
const ENODE = {
  curIP(c) { return c.f.ip ? c.badIP : c.f.hmiDup ? NET.vfdIP : c.ip; },
};

/* ---------------- PLC CPU with Ethernet ---------------- */
TYPES.cpu = {
  size: () => ({ w: 200, h: 150 }),
  terms: () => [['+24', 20, 150, 'down'], ['0V', 46, 150, 'down']],
  init(c) { c.pw = false; c.powered = false; c.tags = {}; c.timers = {}; c.link = false; c.curIP = () => c.ip; c.inp = []; },
  elements(c, E) { E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 240 }); },
  ohms(c, E) { E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 2200 }); },
  settle(c, s) {
    const pw = pw24(c, s);
    const ch = pw !== c.pw;
    c.pw = pw; c.powered = pw && !c.f.progMode;
    if (!pw) { c.tags = {}; c.timers = {}; return ch; }
    const net = s.net || {}, rio = s.c.RIO;
    const rioOK = net.rio === 'ok', vfdOK = net.vfd === 'ok';
    for (let i = 0; i < 4; i++) c.tags['I0.' + i] = rioOK && rio.inp[i] === 1;
    c.tags.ConnFault = !rioOK || !vfdOK;
    if (c.powered) PLCLogic.scan(c.program, c.tags, c.timers, c.forces);
    else for (const k of ['Run', 'DRV', 'Q0.0', 'Q0.1']) c.tags[k] = false;
    c.rioOK = rioOK; c.vfdOK = vfdOK;
    const o = ['Q0.0', 'Q0.1', 'DRV'].map(t => c.tags[t] ? 1 : 0).join('') + (rioOK ? 1 : 0);
    if (o !== c.prevO) { c.prevO = o; return true; }
    return ch;
  },
  update(c, s, dt) { if (c.powered) PLCLogic.tick(c.program, c.timers, dt); },
  render(c, g, app) {
    el('rect', { x: 0, y: 0, width: 200, height: 150, rx: 5, fill: '#37474f', stroke: '#1c262b' }, g);
    txt(g, 60, 30, c.label, 'clbl big'); txt(g, 60, 46, 'CPU · EtherNet/IP', 'clbl tiny');
    c._run = led(g, 20, 70); txt(g, 46, 74, 'RUN', 'clbl tiny'); c._io = led(g, 20, 92); txt(g, 46, 96, 'I/O', 'clbl tiny'); c._ok = led(g, 20, 114); txt(g, 46, 118, 'OK', 'clbl tiny');
    el('rect', { x: 150, y: 120, width: 28, height: 20, rx: 2, fill: '#111', stroke: '#90a4ae' }, g); txt(g, 164, 114, 'ETH', 'clbl tiny');
    c._key = txt(g, 120, 74, '', 'clbl tiny');
    const lap = el('g', { class: 'clickable', transform: 'translate(96,90)' }, g);
    el('rect', { width: 96, height: 22, rx: 3, fill: '#263238', stroke: '#90a4ae' }, lap); txt(lap, 48, 15, '💻 Go online', 'clbl tiny');
    lap.addEventListener('pointerdown', (e) => { e.stopPropagation(); app && app.showTab('plc'); });
  },
  refresh(c) {
    setLed(c._run, c.powered); setLed(c._ok, c.pw);
    setLed(c._io, c.pw && !(c.rioOK && c.vfdOK) ? (Math.floor(Date.now() / 300) % 2) : c.pw, c.pw && !(c.rioOK && c.vfdOK) ? '#ff1744' : '#00e676');
    c._key.textContent = c.pw ? (c.f.progMode ? 'key: PROG' : 'key: RUN') : '';
  },
  inspect: (c) => c.pw ? `${c.label}: PLC CPU, IP ${c.ip}. Keyswitch in ${c.f.progMode ? 'PROGRAM (the program is NOT running)' : 'RUN'}. I/O LED ${c.rioOK && c.vfdOK ? 'solid green — all connections OK' : 'flashing RED — an I/O connection is faulted'}. Connections: remote I/O ${App.sim.net.rio}, drive ${App.sim.net.vfd}.${c.f.rpi ? ' The remote I/O connection RPI is set to 1 ms.' : ''}` : `${c.label}: no power.`,
  menu: (c, app) => [
    { label: 'Go online with laptop (program, I/O, network)', run: () => app.showTab('plc') },
    { label: 'Turn the keyswitch to RUN', cfg: true, run: () => { c.f.progMode = false; } },
    { label: 'Set the remote I/O RPI to 20 ms', cfg: true, run: () => { c.f.rpi = false; } },
    { label: 'Set remote I/O keying to "compatible module"', cfg: true, run: () => { const r = app.sim.c.RIO; if (r) r.f.keying = false; } }],
  part: 'PLC CPU', cost: 1400,
};

/* ---------------- Remote I/O adapter (4 in / 2 out, 24 VDC) ---------------- */
TYPES.rio = {
  size: () => ({ w: 220, h: 150 }),
  terms: () => [['+24', 16, 0, 'up'], ['0V', 40, 0, 'up'], ['I0', 70, 0, 'up'], ['I1', 96, 0, 'up'], ['I2', 122, 0, 'up'], ['I3', 148, 0, 'up'], ['L+', 16, 150, 'down'], ['M', 40, 150, 'down'], ['Q0', 70, 150, 'down'], ['Q1', 96, 150, 'down']],
  init(c) { c.pw = false; c.inp = [0, 0, 0, 0]; c.link = false; c.curIP = () => ENODE.curIP(c); },
  elements(c, E, s) {
    E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 400 });
    for (let i = 0; i < 4; i++) if (!c.f['in' + i]) E.push({ k: 'R', a: P(c, 'I' + i), b: P(c, '0V'), r: 4700 });
    E.push({ k: 'S', a: P(c, 'M'), b: P(c, '0V') });
    const plc = s && s.c.PLC;
    const ok = s && s.net && s.net.rio === 'ok' && plc && plc.powered;
    if (c.pw && ok) ['Q0.0', 'Q0.1'].forEach((t, i) => { if (plc.tags[t]) E.push({ k: 'S', a: P(c, 'L+'), b: P(c, 'Q' + i) }); });
  },
  ohms(c, E) { E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 1200 }); for (let i = 0; i < 4; i++) E.push({ k: 'R', a: P(c, 'I' + i), b: P(c, '0V'), r: 4700 }); },
  settle(c, s) {
    const pw = pw24(c, s);
    const inp = [0, 1, 2, 3].map(i => pw && !c.f['in' + i] && s.vdc(P(c, 'I' + i), P(c, '0V')) > 15 ? 1 : 0);
    const ch = pw !== c.pw || inp.some((v, i) => v !== c.inp[i]);
    c.pw = pw; c.inp = inp;
    return ch;
  },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 220, height: 150, rx: 5, fill: '#455a64', stroke: '#1c262b' }, g);
    txt(g, 60, 34, c.label, 'clbl'); txt(g, 60, 48, 'EtherNet/IP adapter', 'clbl tiny');
    c._ms = led(g, 20, 68); txt(g, 40, 72, 'MS', 'clbl tiny'); c._ns = led(g, 20, 88); txt(g, 40, 92, 'NS', 'clbl tiny'); c._lk = led(g, 20, 108); txt(g, 40, 112, 'LNK', 'clbl tiny');
    c._in = [0, 1, 2, 3].map(i => led(g, 70 + i * 26, 30)); c._out = [0, 1].map(i => led(g, 70 + i * 26, 124));
    el('rect', { x: 150, y: 70, width: 56, height: 30, rx: 3, fill: '#eceff1' }, g); c._ip = txt(g, 178, 90, '', 'tiny-dark'); txt(g, 178, 64, 'IP switches', 'clbl tiny');
    el('rect', { x: 170, y: 112, width: 28, height: 20, rx: 2, fill: '#111', stroke: '#90a4ae' }, g);
  },
  refresh(c) {
    const s = App.sim, net = s && s.net && s.net.rio;
    setLed(c._ms, c.pw, c.f.keying ? '#ff1744' : '#00e676'); setLed(c._lk, c.pw && c.link);
    setLed(c._ns, c.pw, net === 'ok' ? '#00e676' : Math.floor(Date.now() / 300) % 2 ? '#ff1744' : '#333');
    c._in.forEach((l, i) => setLed(l, c.inp[i], '#ffd600'));
    const plc = s && s.c.PLC; c._out.forEach((l, i) => setLed(l, c.pw && net === 'ok' && plc && plc.tags['Q0.' + i], '#ffd600'));
    c._ip.textContent = c.pw ? '0' + c.curIP().split('.')[3] : '';
  },
  inspect: (c, s) => c.pw ? `${c.label}: remote I/O adapter, rotary IP switches set to ${c.curIP().split('.')[3].padStart(3, '0')} (→ ${c.curIP()}; the drawing says 020). MS ${c.f.keying ? 'RED — module identity doesn\'t match what the PLC expects' : 'green'}, NS ${s.net.rio === 'ok' ? 'solid green (connected)' : 'flashing red (connection: ' + s.net.rio + ')'}, link ${c.link ? 'on' : 'OFF'}. Inputs ${c.inp.join('')}.` +
    (c.f.in0 ? ' The input module has a burned spot near channel 0.' : '') : `${c.label}: all LEDs off — no 24 V.`,
  menu: (c) => [
    { label: 'Set the rotary IP switches to 020', cfg: true, run: () => { c.f.ip = false; } },
    { label: 'Replace the input module', repair: true, run: () => { c.f.in0 = false; } }],
  part: 'remote I/O adapter', cost: 780,
};

/* ---------------- Network drive (VFD with Ethernet comm card) ---------------- */
TYPES.vfdn = {
  size: () => ({ w: 220, h: 170 }),
  terms: () => [['L1', 30, 0, 'up'], ['L2', 70, 0, 'up'], ['L3', 110, 0, 'up'], ['T1', 30, 170, 'down'], ['T2', 70, 170, 'down'], ['T3', 110, 170, 'down']],
  init(c) { c.bus = false; c.pw = false; c.freq = 0; c.link = false; c.curIP = () => c.f.subnet ? '192.168.2.21' : c.ip; },
  elements(c, E) {
    for (const t of ['L1', 'L2', 'L3']) E.push({ k: 'R', a: P(c, t), b: P(c, '_in'), r: 4000 });
    if (c.freq > 0.3) [0, -120, 120].forEach((a, i) => E.push({ k: 'V', a: P(c, 'T' + (i + 1)), b: P(c, '_o'), ac: polar(VPH * c.freq / 60, a) }));
  },
  ohms(c, E) { for (const t of ['L1', 'L2', 'L3']) E.push({ k: 'R', a: P(c, t), b: P(c, '_in'), r: 80000 }); },
  settle(c, s) {
    const bus = s.vac(P(c, 'L1'), P(c, 'L2')) > 350;
    c.bus = bus; c.pw = bus && !c.f.card;
    const plc = s.c.PLC;
    const cmd = bus && s.net && s.net.vfd === 'ok' && plc && plc.powered && plc.tags.DRV && !c.f.cmdSrc;
    const want = cmd ? (c.f.refSrc ? 0 : 45) : 0;
    const ch = (want > 0) !== (c.freq > 0.3);
    c.target = want;
    return ch;
  },
  update(c, s, dt) { const t = c.target || 0; c.freq += Math.sign(t - c.freq) * Math.min(Math.abs(t - c.freq), dt * 30); },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 220, height: 170, rx: 6, fill: '#37474f', stroke: '#1c262b' }, g);
    el('rect', { x: 140, y: 20, width: 66, height: 40, rx: 3, fill: '#1b2a1f' }, g); c._d = txt(g, 173, 45, '', 'ctl-sv');
    txt(g, 70, 70, c.label, 'clbl'); txt(g, 70, 84, 'drive + EtherNet/IP card', 'clbl tiny');
    c._ns = led(g, 160, 90); txt(g, 182, 94, 'NS', 'clbl tiny');
    el('rect', { x: 150, y: 110, width: 28, height: 20, rx: 2, fill: '#111', stroke: '#90a4ae' }, g);
  },
  refresh(c) {
    const s = App.sim;
    c._d.textContent = c.bus ? `${c.freq.toFixed(1)} Hz` : '';
    setLed(c._ns, c.pw && c.link, s && s.net && s.net.vfd === 'ok' ? '#00e676' : '#ff1744');
  },
  inspect: (c, s) => c.bus ? `${c.label}: drive, ${c.freq.toFixed(1)} Hz. Comm card ${c.f.card ? 'DEAD — no LEDs at all' : `IP ${c.curIP()} (drawing: ${NET.vfdIP}), NS ${s.net.vfd === 'ok' ? 'green' : 'red (' + s.net.vfd + ')'}`}. Parameters: command source = ${c.f.cmdSrc ? 'TERMINALS (P0700=2)' : 'NETWORK (P0700=6)'}, speed reference = ${c.f.refSrc ? 'ANALOG input (nothing connected)' : 'NETWORK'}.` : `${c.label}: display dark — no power.`,
  menu: (c) => [
    { label: 'Set the comm card IP to 192.168.1.21', cfg: true, run: () => { c.f.subnet = false; } },
    { label: 'Parameter: command source = network (P0700 = 6)', cfg: true, run: () => { c.f.cmdSrc = false; } },
    { label: 'Parameter: speed reference = network', cfg: true, run: () => { c.f.refSrc = false; } },
    { label: 'Replace the Ethernet comm card', repair: true, run: () => { c.f.card = false; } }],
  part: 'drive', cost: 1900,
};

/* ---------------- HMI touch panel ---------------- */
TYPES.hmi = {
  size: () => ({ w: 200, h: 150 }),
  terms: () => [['+24', 30, 150, 'down'], ['0V', 60, 150, 'down']],
  init(c) { c.pw = false; c.link = false; c.curIP = () => c.f.hmiDup ? NET.vfdIP : c.ip; },
  elements(c, E) { E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 600 }); },
  ohms(c, E) { E.push({ k: 'R', a: P(c, '+24'), b: P(c, '0V'), r: 1500 }); },
  settle(c, s) { const pw = pw24(c, s); if (pw !== c.pw) { c.pw = pw; return true; } return false; },
  render(c, g) {
    el('rect', { x: 0, y: 0, width: 200, height: 140, rx: 8, fill: '#212121', stroke: '#616161', 'stroke-width': 3 }, g);
    el('rect', { x: 12, y: 12, width: 176, height: 104, rx: 3, fill: '#0d1b2a' }, g);
    c._l1 = txt(g, 100, 40, '', 'hmi-t'); c._l2 = txt(g, 100, 62, '', 'hmi-t'); c._l3 = txt(g, 100, 84, '', 'hmi-s'); c._l4 = txt(g, 100, 104, '', 'hmi-s');
    txt(g, 100, 132, c.label, 'clbl tiny');
  },
  refresh(c) {
    const s = App.sim; if (!s) return;
    if (!c.pw) { [c._l1, c._l2, c._l3, c._l4].forEach(t => t.textContent = ''); return; }
    const ok = s.net && s.net.hmi === 'ok';
    const plc = s.c.PLC, vfd = s.c.VFD;
    c._l1.textContent = ok ? `CONVEYOR ${plc.tags.Run ? 'RUNNING' : 'STOPPED'}` : '⚠ COMM ERROR';
    c._l2.textContent = ok ? `${vfd.freq.toFixed(1)} Hz` : '#####';
    c._l3.textContent = ok ? (plc.tags.Fault ? 'FAULT: I/O connection lost — press RESET' : 'No alarms') : 'no connection to PLC';
    c._l4.textContent = ok ? `RIO ${s.net.rio} · Drive ${s.net.vfd}` : `HMI ${c.curIP()}`;
  },
  inspect: (c, s) => c.pw ? `${c.label}: operator touch panel, IP ${c.curIP()} (drawing: ${NET.hmiIP}). It talks to the PLC at ${c.f.hmiIp ? '192.168.1.100 (!)' : NET.plcIP}. Status: ${s.net.hmi}.` : `${c.label}: screen dark.`,
  menu: (c) => [
    { label: 'HMI settings: set this panel\'s IP to 192.168.1.10', cfg: true, run: () => { c.f.hmiDup = false; } },
    { label: 'HMI settings: set the PLC address to 192.168.1.1', cfg: true, run: () => { c.f.hmiIp = false; } }],
  part: 'HMI panel', cost: 1600,
};

/* ---------------- Ethernet patch cable ---------------- */
TYPES.ecab = {
  size: () => ({ w: 34, h: 24 }), terms: () => [],
  init() { }, elements() { }, ohms() { },
  render(c, g) {
    const [ax, ay] = c.from, [bx, by] = c.to;
    c._ln = el('path', { d: `M${ax - c.x} ${ay - c.y} C ${ax - c.x} ${ay - c.y + 60}, ${bx - c.x} ${by - c.y + 60}, ${bx - c.x} ${by - c.y}`, fill: 'none', stroke: c.color || '#29b6f6', 'stroke-width': 5, opacity: 0.85 }, g);
    el('rect', { x: 0, y: 0, width: 34, height: 24, rx: 4, fill: '#eceff1', stroke: '#0277bd', 'stroke-width': 2, class: 'clickable' }, g);
    txt(g, 17, 16, c.label, 'tiny-dark');
  },
  refresh(c) { c._ln.setAttribute('visibility', c.loop && !c.f.present ? 'hidden' : 'visible'); c._ln.setAttribute('stroke-dasharray', c.f.unplugged ? '6 6' : ''); },
  wiremap(c) {
    if (c.f.cut || c.f.damaged) return `✘ Pair 3-6 SHORTED at ${c.len - 7} m, pair 4-5 open at ${c.len - 7} m. Length ${c.len} m. The jacket is crushed there.`;
    if (c.f.badTerm) return `✘ Pair 7-8 OPEN at the ${c.dev} end (0.3 m). Length ${c.len} m. Re-terminate the RJ45.`;
    if (c.f.tooLong) return `⚠ All pairs pass wiremap, but length is ${c.len} m — over the 100 m Ethernet limit. Insertion loss FAIL.`;
    return `✔ Wiremap PASS: 1-2, 3-6, 4-5, 7-8 all correct. Length ${c.len} m.${c.f.routing ? ' (Note: it is tie-wrapped to the drive output cable for several metres.)' : ''}`;
  },
  inspect: (c) => c.loop ? (c.f.present ? `${c.label}: a patch cord plugged from switch port 7 to port 8 — a loop on the same switch!` : `${c.label}: spare patch cord, not connected.`)
    : `${c.label}: Cat 6 patch cable, ${c.dev} ↔ switch port ${c.f.wrongPort ? c.altPort : c.port}.${c.f.unplugged ? ' It is unplugged at the switch end!' : ''}${c.f.damaged ? ' Part of it is crushed under a cabinet foot.' : ''}${c.f.routing ? ' It runs in the same tray, tie-wrapped to the VFD motor cable.' : ''}${c.f.wrongPort ? ' Port 6 is labelled OFFICE.' : ''}`,
  menu: (c, app) => c.loop ? [{ label: 'Remove the loop patch cord', cfg: true, run: () => { c.f.present = false; } }] : [
    { label: '🔌 Test with the cable tester (wiremap / length)', run: () => { app.say(`<b>Cable tester on ${c.label}:</b> ${TYPES.ecab.wiremap(c)}`); app.addLog(`Cable test ${c.label}: ${TYPES.ecab.wiremap(c).replace(/<[^>]+>/g, '')}`, 'reading'); } },
    { label: 'Plug it back in firmly', cfg: true, run: () => { c.f.unplugged = false; } },
    { label: 'Re-terminate the RJ45 connector', cfg: true, run: () => { c.f.badTerm = false; } },
    { label: 'Replace the patch cable', cfg: true, run: () => { c.f.damaged = false; c.f.cut = false; c.f.badTerm = false; } },
    { label: 'Re-route it away from the drive output cable', cfg: true, run: () => { c.f.routing = false; } },
    { label: 'Install the spare switch midway (fix the >100 m run)', cfg: true, run: () => { c.f.tooLong = false; c.len = 46; } },
    { label: `Move it to switch port ${c.port}`, cfg: true, run: () => { c.f.wrongPort = false; } }],
};
