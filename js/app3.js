'use strict';
/* Field tools: thermal camera, power-quality meter / scope, loop calibrator, PLC forcing */
const IRON = [[0, [0, 0, 64]], [0.25, [90, 0, 160]], [0.5, [208, 16, 96]], [0.7, [255, 112, 0]], [0.88, [255, 208, 0]], [1, [255, 255, 255]]];
function ironColor(t, lo, hi) {
  const x = Math.max(0, Math.min(1, (t - lo) / (hi - lo)));
  for (let i = 1; i < IRON.length; i++) if (x <= IRON[i][0]) {
    const [a, ca] = IRON[i - 1], [b, cb] = IRON[i], k = (x - a) / (b - a);
    return `rgb(${ca.map((v, j) => Math.round(v + (cb[j] - v) * k)).join(',')})`;
  }
  return '#fff';
}

Object.assign(App, {
  initTools() {
    document.querySelectorAll('[data-cmode]').forEach(b => b.onclick = () => {
      this.clampMode = b.dataset.cmode;
      document.querySelectorAll('[data-cmode]').forEach(x => x.classList.toggle('active', x === b));
      if (this.clamp) { this.clamp.logged = false; this.clamp.t = this.sim.t; }
    });
    document.querySelectorAll('[data-calmode]').forEach(b => b.onclick = () => this.setCalMode(b.dataset.calmode));
    $('#cal-set').oninput = () => {
      const v = parseFloat($('#cal-set').value);
      if (this.sim && this.sim.cal && !isNaN(v)) { this.sim.cal.val = v; this.sim.cal.starved = false; this.calLogged = false; }
    };
    $('#cal-clear').onclick = () => this.calDisconnect();
    $('#pq-clear').onclick = () => { this.pq = { clips: [] }; this.drawProbes(); };
    $('#plc-view').addEventListener('pointerdown', (e) => {
      const io = e.target.closest('[data-io]');
      if (io) this.forcePlc(io.dataset.io);
    });
  },
  resetTools() {
    this.pq = { clips: [] };
    this.calMode = 'MEAS';
    this.calMeas = null;
    this.therm = { spot: null, t: -1 };
    this.calLogged = false;
    if (this.did) this.did.therm = new Set();
    this.setCalMode && $('#aux-cal') && this.setCalMode('MEAS');
  },

  /* ---------- terminal / component clicks for the new tools ---------- */
  onTermTool(id, e) {
    if (this.tool === 'thermal') {
      const T = termTemp(id, this.sim);
      this.therm.spot = { term: id };
      (this.did.therm = this.did.therm || new Set()).add(id);
      this.addLog(`Thermal camera spot on ${this.shortTerm(id)}: <b>${T.toFixed(0)} °C</b>`, 'reading');
      return true;
    }
    if (this.tool === 'pq') {
      if (this.pq.clips.length >= 3) this.pq = { clips: [] };
      this.pq.clips.push(id);
      this.pq.min = null; this.pq.max = null; this.pq.sags = 0; this.pq.logged = false;
      this.drawProbes();
      return true;
    }
    if (this.tool === 'cal') {
      if (this.calMode === 'MEAS') {
        this.pickConductor(id, e, (seg) => {
          this.calMeas = { id, seg, wire: this.sim.wires[seg].n, t: this.sim.t };
          (this.did.clamp = this.did.clamp || new Set()).add(this.calMeas.wire);
          this.addLog(`Loop calibrator connected in series with wire ${this.calMeas.wire} at ${this.shortTerm(id)}`);
          this.drawProbes();
        });
      } else this.say('In SIMULATE mode, click a transmitter, RTD, thermocouple or the PLC itself (to source into an analog input).');
      return true;
    }
    return false;
  },
  onCompTool(c, e) {
    if (this.tool === 'thermal') {
      const T = compTemp(c, this.sim);
      this.therm.spot = { comp: c.id };
      (this.did.therm = this.did.therm || new Set()).add(c.id);
      this.addLog(`Thermal camera on ${c.label || c.legend || c.id}: <b>${T.toFixed(0)} °C</b>`, 'reading');
      return true;
    }
    if (this.tool === 'cal' && this.calMode === 'SIM') {
      const T = TYPES[c.type];
      if (T.calChannels) {
        const ch = T.calChannels(c);
        this.popup(e, `${c.label}: source a signal into which input? (its field wires are lifted)`, ch.map(k => ({ label: `${k} — ${PLC2_CAL[k].unit === 'mA' ? 'source mA' : 'simulate °C'}`, run: () => this.calConnect(c, k) })));
        return true;
      }
      if (T.calUnit) { this.calConnect(c, null); return true; }
      this.say(`${c.label || c.legend || c.id} isn't an analog device — the calibrator can simulate 2-wire transmitters, RTDs and thermocouples, or source into a PLC analog input.`);
      return true;
    }
    return false;
  },

  /* ---------- loop calibrator ---------- */
  setCalMode(m) {
    this.calMode = m;
    document.querySelectorAll('[data-calmode]').forEach(x => x.classList.toggle('active', x.dataset.calmode === m));
    $('#cal-set-wrap').hidden = m !== 'SIM';
    if (m === 'MEAS' && !(this.sim && this.sim.cal)) $('#cal-where').textContent = 'Measure: click a terminal, then pick the conductor to break into.';
    if (m === 'SIM' && !(this.sim && this.sim.cal)) $('#cal-where').textContent = 'Simulate: click a transmitter, RTD or thermocouple to replace it, or click the PLC to source into an input.';
  },
  calConnect(c, ch) {
    const s = this.sim;
    if (s.cal) this.calDisconnect(true);
    const unit = ch ? PLC2_CAL[ch].unit : TYPES[c.type].calUnit;
    let v = parseFloat($('#cal-set').value);
    if (isNaN(v) || (unit === 'mA' && (v < 0 || v > 24))) { v = unit === 'mA' ? 12 : 100; $('#cal-set').value = v; }
    s.cal = { id: c.id, ch, val: v, loop: !ch && !!TYPES[c.type].loop, unit };
    if (ch) for (const t of PLC2_CAL[ch].terms) s.lifted.add(c.id + '.' + t);
    $('#cal-set-unit').textContent = unit;
    this.calLogged = false;
    this.addLog(ch ? `Lifted the field wires on ${c.label} ${ch} and connected the loop calibrator (source ${unit})` : `Disconnected ${c.label} and connected the loop calibrator in its place (simulate ${unit})`, 'work');
    this.say(ch ? `Calibrator wired straight into ${c.label} ${ch}. Change the output value and watch what the PLC reads (PLC laptop). If the PLC scales it right, the input and program are good — the problem is out in the field.`
      : `${c.label} is disconnected and the calibrator is simulating it. Set a value and check what the PLC reads. If the PLC reads correctly now, the original device (or its sensing element) is the problem.`);
  },
  calDisconnect(quiet) {
    const s = this.sim;
    if (s.cal) { s.cal = null; s.lifted.clear(); if (!quiet) this.addLog('Loop calibrator disconnected — field wiring re-landed', 'work'); }
    this.calMeas = null;
    this.drawProbes();
  },

  /* ---------- PLC forcing ---------- */
  forcePlc(tag) {
    const c = this.sim.list.find(x => x.type === 'plc' || x.type === 'plc2' || x.type === 'cpu');
    if (!c || !/^(I|Q)\d/.test(tag)) return;
    if (!c.powered) { this.say('The PLC is offline — no power.'); return; }
    const f = c.forces || (c.forces = {});
    if (!(tag in f)) f[tag] = true; else if (f[tag]) f[tag] = false; else delete f[tag];
    this.addLog(tag in f ? `⚠ FORCE ${tag} ${f[tag] ? 'ON' : 'OFF'} installed` : `Force on ${tag} removed`, tag in f ? 'bad' : 'work');
    if (tag in f && /^Q/.test(tag)) this.say(`Forcing an output moves real equipment. Make sure the area is clear. Remove all forces before you leave — a forgotten force is a hazard (−100).`);
  },

  /* ---------- per-tick readouts ---------- */
  updateTools() {
    const s = this.sim;
    // thermal camera
    if (this.tool === 'thermal') {
      if (s.t - this.therm.t >= 0.5 || this.therm.t < 0) { this.therm.t = s.t; this.drawThermal(); }
      const sp = this.therm.spot;
      if (sp) {
        const T = sp.term ? termTemp(sp.term, s) : compTemp(s.c[sp.comp], s);
        $('#th-val').textContent = T.toFixed(0);
        $('#th-where').textContent = sp.term ? this.shortTerm(sp.term) : (s.c[sp.comp].label || s.c[sp.comp].legend || sp.comp);
      } else $('#th-val').textContent = '- -';
    }
    // power quality
    const pq = this.pq;
    if (pq && pq.clips.length >= 2) {
      const ph = pq.clips.map(t => s.phasor(t));
      const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      const v = [d(ph[0], ph[1]), ph[2] ? d(ph[1], ph[2]) : null, ph[2] ? d(ph[2], ph[0]) : null];
      const vfd = s.list.find(c => c.type === 'vfd');
      const onVfd = vfd && pq.clips.some(t => /^VFD\.T\d$/.test(t) || this.wireAt[t] && /^T\d$/.test(this.wireAt[t]) && s.def.vfd);
      const hz = onVfd ? (vfd.freq > 0.3 ? vfd.freq : 0) : (v[0] > 5 ? 60 : 0);
      const vs = v.filter(x => x !== null);
      const avg = vs.reduce((a, b) => a + b, 0) / vs.length;
      const unb = vs.length === 3 && avg > 20 ? Math.max(...vs.map(x => Math.abs(x - avg))) / avg * 100 : null;
      const f = (x) => x === null ? '--' : x < 1 ? '0.0' : x.toFixed(1);
      $('#pq-v12').textContent = f(v[0]); $('#pq-v23').textContent = f(v[1]); $('#pq-v31').textContent = f(v[2]);
      $('#pq-unb').textContent = unb === null ? '--' : unb.toFixed(1) + '%';
      $('#pq-hz').textContent = hz ? hz.toFixed(1) : '--';
      $('#pq-thd').textContent = avg < 5 ? '--' : onVfd ? '78%' : (2 + (s.def.vfd ? 3.5 : 0.6)).toFixed(1) + '%';
      const mn = Math.min(...vs);
      if (pq.max === null || pq.max === undefined) { pq.max = Math.max(...vs); pq.min = mn; pq.sags = 0; pq.inSag = false; }
      pq.max = Math.max(pq.max, ...vs);
      pq.min = Math.min(pq.min, mn);
      const sag = pq.max > 20 && mn < 0.85 * pq.max;
      if (sag && !pq.inSag) pq.sags++;
      pq.inSag = sag;
      $('#pq-rec').innerHTML = `Recorder: max <b>${pq.max.toFixed(1)} V</b> · min <b>${pq.min.toFixed(1)} V</b> · sags/dropouts <b>${pq.sags}</b>`;
      $('#pq-where').textContent = pq.clips.map((t, i) => `L${i + 1} ${this.shortTerm(t)}`).join(' / ') + (pq.clips.length < 3 ? ' — single-phase (add L3 for 3-phase)' : '');
      if (!pq.logged && pq.clips.length === 3) { pq.logged = true; this.addLog(`Power-quality meter on ${pq.clips.map(t => this.shortTerm(t)).join(', ')}: ${vs.map(x => x.toFixed(0)).join(' / ')} V, unbalance ${unb === null ? '--' : unb.toFixed(1) + '%'}`, 'reading'); }
      this.drawScope(ph, hz, onVfd);
    } else if (pq) {
      ['#pq-v12', '#pq-v23', '#pq-v31', '#pq-unb', '#pq-hz', '#pq-thd'].forEach(q => $(q).textContent = '--');
      $('#pq-rec').textContent = `Recorder: clip L${pq.clips.length + 1} next`;
      $('#pq-where').textContent = pq.clips.map((t, i) => `L${i + 1} ${this.shortTerm(t)}`).join(' / ');
      $('#pq-scope').innerHTML = '';
    }
    // loop calibrator
    if (s.cal) {
      const c = s.c[s.cal.id];
      const lbl = s.cal.ch ? `${c.label} ${s.cal.ch}` : c.label;
      $('#cal-val').textContent = s.cal.starved ? 'LOOP' : s.cal.val.toFixed(s.cal.unit === 'mA' ? 2 : 1);
      $('#cal-unit').textContent = s.cal.starved ? 'NO PWR' : s.cal.unit;
      $('#cal-where').innerHTML = `${s.cal.ch ? 'SOURCING into' : 'SIMULATING'} <b>${lbl}</b>${s.cal.starved ? ' — <b style="color:#ff8a80">no loop power: less than 8 V across the calibrator</b>' : ''}`;
      if (!this.calLogged) { this.calLogged = true; this.addLog(`Calibrator ${s.cal.ch ? 'sourcing' : 'simulating'} ${s.cal.starved ? '— loop power missing' : s.cal.val + ' ' + s.cal.unit} at ${lbl}`, 'reading'); }
    } else if (this.calMeas) {
      const I = s.segAmps(this.calMeas.seg).dc * 1000;
      $('#cal-val').textContent = Math.abs(I) < 0.005 ? '0.00' : I.toFixed(2);
      $('#cal-unit').textContent = 'mA⎓';
      $('#cal-where').textContent = `In series with wire ${this.calMeas.wire} at ${this.shortTerm(this.calMeas.id)}`;
      if (!this.calMeas.logged && s.t - this.calMeas.t > 0.3) { this.calMeas.logged = true; this.addLog(`Loop current in wire ${this.calMeas.wire}: <b>${Math.abs(I) < 0.005 ? '0.00' : I.toFixed(2)} mA</b>`, 'reading'); }
    } else { $('#cal-val').textContent = '- -'; $('#cal-unit').textContent = this.calMode === 'SIM' ? $('#cal-set-unit').textContent : 'mA'; }
  },
  drawScope(ph, hz, vfd) {
    const svg = $('#pq-scope');
    svg.innerHTML = '';
    for (let x = 0; x <= 240; x += 40) el('line', { x1: x, y1: 0, x2: x, y2: 70, stroke: '#1b3a24', 'stroke-width': 1 }, svg);
    el('line', { x1: 0, y1: 35, x2: 240, y2: 35, stroke: '#1b3a24' }, svg);
    const cols = ['#ff5252', '#ffd740', '#40c4ff'];
    const amp = Math.max(1, ...ph.map(p => Math.hypot(p[0], p[1])));
    const scale = 30 / Math.max(amp, 300);
    const cyc = hz ? 2 * (hz / 60) : 0;
    ph.forEach((p, k) => {
      const m = Math.hypot(p[0], p[1]), a = Math.atan2(p[1], p[0]);
      let d = '';
      for (let x = 0; x <= 240; x += 2) {
        let y = m * Math.sin(2 * Math.PI * cyc * x / 240 + a);
        if (vfd && m > 5) y = Math.sign(y) * Math.min(m * 1.15, Math.round(Math.abs(y) / m * 3) / 3 * m * 1.15);
        d += (x ? 'L' : 'M') + x + ' ' + (35 - y * scale).toFixed(1);
      }
      el('path', { d, fill: 'none', stroke: cols[k], 'stroke-width': 1.5 }, svg);
    });
  },
  drawThermal() {
    if (!this.gTherm || !this.svg.contains(this.gTherm)) { this.gTherm = el('g', { class: 'therm-ov' }); this.svg.insertBefore(this.gTherm, this.gProbe); }
    const g = this.gTherm;
    g.innerHTML = '';
    if (this.tool !== 'thermal') return;
    const s = this.sim;
    el('rect', { x: -2000, y: -2000, width: 6000, height: 6000, fill: '#05051a', opacity: 0.82 }, g);
    let mx = 0;
    const temps = s.list.map(c => compTemp(c, s));
    const lo = 24, hi = Math.max(55, Math.min(400, ...[Math.max(...temps)].concat(this.therm.hi ? [this.therm.hi] : [])));
    for (const c of s.list) {
      const T = TYPES[c.type], sz = T.size(c), t = compTemp(c, s);
      mx = Math.max(mx, t);
      el('rect', { x: c.x, y: c.y, width: sz.w, height: sz.h, rx: 6, fill: ironColor(t, lo, hi), opacity: 0.85 }, g);
    }
    for (const id in this.termPos) {
      const p = this.termPos[id];
      if (this.wireAt[id] === undefined) continue;
      const t = termTemp(id, s);
      mx = Math.max(mx, t);
      el('circle', { cx: p.x, cy: p.y, r: t > 60 ? 14 : 8, fill: ironColor(t, lo, hi), opacity: 0.95 }, g);
    }
    this.therm.hi = mx;
    $('#th-max').textContent = mx.toFixed(0) + ' °C';
    $('#th-lo').textContent = lo; $('#th-hi').textContent = Math.round(hi);
  },
  drawToolMarks(g) {
    if (this.pq) this.pq.clips.forEach((id, i) => {
      const p = this.termPos[id]; if (!p) return;
      const col = ['#ff5252', '#ffd740', '#40c4ff'][i];
      el('rect', { x: p.x - 11, y: p.y - 11, width: 22, height: 22, rx: 4, fill: 'none', stroke: col, 'stroke-width': 4 }, g);
      txt(g, p.x + 18, p.y - 14, 'V' + (i + 1), 'probe-lbl', { stroke: '#000', 'stroke-width': 3, 'paint-order': 'stroke' });
    });
    if (this.calMeas) { const p = this.termPos[this.calMeas.id]; if (p) el('rect', { x: p.x - 13, y: p.y - 13, width: 26, height: 26, fill: 'none', stroke: '#ff8f00', 'stroke-width': 4, 'stroke-dasharray': '4 3' }, g); }
    const s = this.sim;
    if (s && s.cal) {
      const c = s.c[s.cal.id];
      if (c) { const sz = TYPES[c.type].size(c); el('rect', { x: c.x - 6, y: c.y - 6, width: sz.w + 12, height: sz.h + 12, rx: 8, fill: 'none', stroke: '#ff8f00', 'stroke-width': 4, 'stroke-dasharray': '8 5' }, g); txt(g, c.x + sz.w / 2, c.y - 12, '🎛 CALIBRATOR', 'probe-lbl', { stroke: '#000', 'stroke-width': 3, 'paint-order': 'stroke' }); }
    }
  },
});
Object.assign(App, {
  /* ---------- network diagnostics (laptop on switch port 5) ---------- */
  netView() {
    const s = this.sim; if (!s.net) return;
    let box = document.getElementById('net-view');
    if (!box) { box = document.createElement('div'); box.id = 'net-view'; box.className = 'net-view'; $('#tab-plc').insertBefore(box, $('#plc-view')); box.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-ping]'); if (b) this.ping(b.dataset.ping); }); }
    if (this._netT && s.t - this._netT < 0.5) return; this._netT = s.t;
    const sw = s.c.SW, devs = [['PLC', 'PLC1 CPU', NET.plcIP], ['VFD', 'VFD1 drive', NET.vfdIP], ['RIO', 'RIO-1 remote I/O', NET.rioIP], ['HMI', 'HMI-1 panel', NET.hmiIP]];
    const stat = { VFD: s.net.vfd, RIO: s.net.rio, HMI: s.net.hmi, PLC: s.c.PLC.pw ? (s.c.PLC.f.progMode ? 'PROGRAM mode' : 'RUN') : 'no power' };
    this.netErr = this.netErr || {};
    for (const [id] of devs) { const n = s.c[id]; if (n && n.err) this.netErr[id] = (this.netErr[id] || 0) + Math.round(n.err * 40 * Math.random()); }
    box.innerHTML = `<h3>🌐 Network diagnostics <span class="small">(laptop on SW1 port 5 · 192.168.1.50)</span></h3>
      <table class="net-t"><tr><th>Device</th><th>Drawing IP</th><th>Switch port</th><th>Link</th><th>CRC errors</th><th>PLC connection</th><th></th></tr>
      ${devs.map(([id, name, ip]) => { const n = s.c[id]; const ok = /^(ok|RUN)$/.test(stat[id]); return `<tr><td>${name}</td><td>${ip}</td><td>${n.port || '--'}${n.vlan === 'office' ? ' (OFFICE VLAN)' : ''}</td><td class="${n.link ? 'ok' : 'bad'}">${n.link ? '100 Mb ✓' : 'down'}</td><td>${this.netErr[id] || 0}</td><td class="${ok ? 'ok' : 'bad'}">${stat[id]}</td><td><button class="btn tiny" data-ping="${ip}">ping</button></td></tr>`; }).join('')}
      </table>
      <p class="small">Switch SW1: ${sw.pw && !sw.f.dead ? `powered · ports 1-4 control VLAN, 6 office VLAN${sw.f.portOff ? ` · <b>port ${sw.offPort} administratively DISABLED</b>` : ''}${s.net.storm ? ' · <b style="color:#ff8a80">broadcast storm: 98 % utilization</b>' : ''}` : '<b>no response</b>'}</p>`;
  },
  ping(ip) {
    const s = this.sim, sw = s.c.SW;
    const hits = s.list.filter(n => n.ip !== undefined && n.pw && n.link && n.vlan === 'ctrl' && n.curIP() === ip);
    let r;
    if (!sw.pw || sw.f.dead) r = 'Request timed out (no link to the switch).';
    else if (s.net.storm) r = 'Reply… timed out… reply… (very slow, 60 % loss — network storm)';
    else if (!hits.length) r = 'Request timed out — nothing on the control network answers at ' + ip;
    else if (hits.length > 1) r = `Replies from TWO different MAC addresses (${hits.map(h => h.label).join(' and ')}) — duplicate IP!`;
    else { const e = hits[0].err; r = e ? `Reply from ${ip}: ${Math.round(e * 100)} % packet loss, time 1-40 ms (errors on the link)` : `Reply from ${ip}: time <1 ms, 0 % loss`; }
    this.addLog(`ping ${ip}: ${r}`, 'reading'); this.say(`<b>ping ${ip}</b><br>${r}`);
  },
});
window.addEventListener('DOMContentLoaded', () => App.initTools());
