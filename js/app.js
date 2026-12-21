'use strict';
const $ = (s) => document.querySelector(s);
const store = {
  get(k, d) { try { const v = localStorage.getItem('plcts.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('plcts.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const App = {
  init() {
    this.renderMenu();
    $('#btn-exit').onclick = () => { if (!this.done && !confirm('Abandon this work order?')) return; this.stop(); this.showMenu(); };
    $('#btn-help').onclick = () => this.showHelp();
    $('#btn-hint').onclick = () => this.hint();
    $('#btn-complete').onclick = () => this.complete();
    document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => this.setTool(b.dataset.tool));
    document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => this.setMode(b.dataset.mode));
    document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => this.showTab(b.dataset.tab));
    $('#probe-red').onclick = () => { this.meter.next = 'red'; this.updateProbeUI(); };
    $('#probe-black').onclick = () => { this.meter.next = 'black'; this.updateProbeUI(); };
    $('#probe-clear').onclick = () => { this.meter.red = this.meter.black = null; this.meter.next = 'red'; this.drawProbes(); this.updateProbeUI(); };
    $('#clamp-clear').onclick = () => { this.clamp = null; this.drawProbes(); };
    $('#rot-clear').onclick = () => { this.rot = []; this.drawProbes(); };
    Sound.setMuted(store.get('muted', false));
    const mb = $('#btn-mute');
    const paintMute = () => { mb.innerHTML = ICON(Sound.muted ? 'mute' : 'sound', 18); mb.setAttribute('aria-pressed', String(Sound.muted)); };
    paintMute();
    mb.onclick = () => { Sound.setMuted(!Sound.muted); store.set('muted', Sound.muted); paintMute(); };
    $('#live-toggle').onchange = (e) => this.toggleLive(e.target.checked);
    $('#zoom-in').onclick = () => this.zoom(0.8);
    $('#zoom-out').onclick = () => this.zoom(1.25);
    $('#zoom-fit').onclick = () => this.fit();
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#popup')) this.hidePopup(); });
    window.addEventListener('keydown', (e) => {
      if ($('#game').hidden || e.target.tagName === 'INPUT') return;
      if (e.key === 'h') this.setTool('hand'); if (e.key === 'm') this.setTool('meter'); if (e.key === 'c') this.setTool('clamp');
      if (e.key === 'Escape') this.hidePopup();
    });
  },

  /* ================= Menu ================= */
  renderMenu() {
    const best = store.get('best', {});
    const wrap = $('#levels');
    wrap.innerHTML = '';
    for (const L of LEVELS) {
      const scs = SCENARIOS.filter(s => s.level === L.id);
      const card = document.createElement('div');
      card.className = 'level';
      card.style.setProperty('--lc', L.color);
      card.innerHTML = `<div class="lv-h"><h3>${L.name}</h3><span class="lv-m">${L.id === 'expert' ? 'PLC conveyor' : 'Hard-wired starter'}</span></div>
        <p>${L.blurb}</p>
        <button class="btn primary rnd">🎲 Random fault</button>
        <ul>${scs.map(s => `<li><button class="sc" data-id="${s.id}"><span>${s.title}</span>${best[s.id] ? `<span class="best">${'★'.repeat(best[s.id].stars)} ${best[s.id].score}</span>` : '<span class="best new">new</span>'}</button></li>`).join('')}</ul>`;
      card.querySelector('.rnd').onclick = () => { const s = scs[Math.floor(Math.random() * scs.length)]; this.start(s.id, true); };
      card.querySelectorAll('.sc').forEach(b => b.onclick = () => this.start(b.dataset.id, false));
      wrap.appendChild(card);
    }
  },
  showMenu() { $('#game').hidden = true; $('#menu-screen').hidden = false; const cb = $('#coach'); if (cb) cb.remove(); this.tutorial = false; this.renderMenu(); window.scrollTo(0, 0); },

  /* ================= Scenario start ================= */
  start(id, random, opts) {
    opts = opts || {};
    const sc = opts.sc || (opts.tutorial ? TUTORIAL : SCENARIOS.find(s => s.id === id));
    this.sc = sc; this.random = random; this.opts = opts;
    this.level = LEVELS.find(l => l.id === sc.level);
    this.def = MACHINES[sc.machine]();
    this.sim = new Sim(this.def);
    sc.setup(this.sim);
    for (let i = 0; i < 10; i++) this.sim.step(0.1);
    if (sc.after) { sc.after(this.sim); for (let i = 0; i < 3; i++) this.sim.step(0.1); }
    this.sim.events = [];
    this.initFaults = this.sim.activeFaults();
    const nv = document.getElementById('net-view'); if (nv) nv.remove(); this._netT = 0; this.netErr = {};
    this.tool = 'hand';
    this.meter = { mode: 'VAC', red: null, black: null, next: 'red' };
    this.clamp = null;
    this.clampMode = this.clampMode || 'AC';
    this.rot = [];
    if (this.resetTools) this.resetTools();
    this.ncvt = null;
    this.prevOn = {};
    this.live = false;
    this.done = false;
    this.stats = { t0: performance.now(), hints: 0, parts: [], safety: [], ohmLive: 0, liveUsed: false, timePen: 0, lastRepair: -1, verified: false, runT: 0, zeroPending: false, repairs: 0 };
    this.hintsShown = [];
    this.logs = [];
    this.readings = [];
    this.did = { clamp: new Set(), rot: [], inspect: new Set(), tug: new Set() };
    this.daily = !!opts.daily;
    this.tutorial = !!opts.tutorial;
    const cb = $('#coach'); if (cb) cb.remove();
    document.querySelectorAll('.coach-hl').forEach(e => e.classList.remove('coach-hl'));
    this.coach = null;
    $('#menu-screen').hidden = true;
    $('#game').hidden = false;
    const lbl = opts.label || (opts.tutorial ? 'Tutorial' : opts.daily ? 'Daily challenge' : this.level.name);
    $('#sc-title').innerHTML = `<span class="badge"><i class="lvl-dot" style="background:${opts.color || (opts.tutorial ? '#00acc1' : this.level.color)}"></i>${lbl}</span> ${random ? 'Work order #' + (4000 + hashStr(sc.id + dayKey()) % 999) : sc.title} <span class="mach">— ${this.def.name}</span>`;
    $('#wo-text').textContent = sc.wo;
    $('#hints').innerHTML = '';
    $('#btn-hint').innerHTML = `${ICON('bulb', 16)}Hint (−${this.level.hintCost} pts) · ${sc.hints.length} left`;
    $('#btn-hint').disabled = false;
    $('#log').innerHTML = '';
    $('#note').innerHTML = 'Click any component to <b>inspect</b>, operate or replace it. Use the <b>multimeter</b> to measure between any two terminals.';
    const lp = this.level.livePrints;
    $('#live-wrap').hidden = lp === 'off';
    $('#live-toggle').checked = false;
    $('#live-label').textContent = lp === 'free' ? 'Live voltage overlay (training aid)' : 'Live voltage overlay (−100 pts)';
    document.querySelector('[data-tab="plc"]').hidden = !this.def.tags;
    this.buildScene();
    this.prints = Schematic.build(sc.machine, $('#print-svg'));
    if (this.def.tags) { const pc = this.def.comps.find(c => c.id === 'PLC'); this.plcView = PlcView.build($('#plc-view'), pc.program, this.def.tags, pc.type === 'plc2', pc.brand); }
    else this.plcView = null;
    this.showTab('scene');
    this.setTool('hand');
    this.setMode('VAC');
    this.updateProbeUI();
    this.drawProbes();
    this.addLog(`Work order opened: ${random ? 'random fault' : sc.title}`);
    this.stop();
    this.timer = setInterval(() => this.tick(), 100);
    const firstHelp = () => { if (!store.get('helpSeen', false)) { this.showHelp(); store.set('helpSeen', true); } };
    if (this.onStart) this.onStart(opts);
    if (this.tutorial) this.startCoach();
    else if (opts.drill) this.startDrillUI();
    else this.ppeBriefing(firstHelp);
  },
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; Sound.hum(0); },

  /* ================= Scene ================= */
  buildScene() {
    const wrap = $('#scene-wrap');
    wrap.innerHTML = '';
    const svg = el('svg', { id: 'scene', viewBox: '0 0 1500 940', preserveAspectRatio: 'xMidYMid meet' });
    wrap.appendChild(svg);
    this.svg = svg;
    this.vb = { x: 0, y: 0, w: 1500, h: 940 };
    const defs = el('defs', {}, svg);
    const f = el('filter', { id: 'glow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    el('feGaussianBlur', { stdDeviation: 8 }, f);
    const pat = el('pattern', { id: 'duct', width: 16, height: 10, patternUnits: 'userSpaceOnUse' }, defs);
    el('rect', { width: 16, height: 10, fill: '#a7adb3' }, pat);
    el('rect', { x: 5, y: 0, width: 6, height: 10, fill: '#8d949a' }, pat);
    const lay = this.def.layout;
    const gBack = el('g', {}, svg), gComp = el('g', {}, svg), gTerm = el('g', {}, svg);
    this.gProbe = el('g', { 'pointer-events': 'none' }, svg);
    for (const a of lay.areas) {
      el('rect', { x: a.x, y: a.y, width: a.w, height: a.h, rx: 8, class: 'area area-' + a.kind }, gBack);
      txt(gBack, a.x + 12, a.y + a.h - 10, a.label, 'area-lbl', { 'text-anchor': 'start' });
    }
    for (const d of lay.ducts) {
      el('rect', { x: d.x, y: d.y, width: d.w, height: d.h, fill: 'url(#duct)', stroke: '#7b8288' }, gBack);
    }
    for (const n of lay.notes) txt(gBack, n.x, n.y, n.text, 'note-lbl', { 'text-anchor': 'start' });
    this.drawArcLabel(gBack);
    // wire lookup
    this.wireAt = this.sim.wireByTerm;
    this.termPos = {};
    this.termEls = {};
    for (const c of this.sim.list) {
      const T = TYPES[c.type];
      const out = lay.areas.some(a => a.kind !== 'panel' && c.x >= a.x && c.x < a.x + a.w && c.y >= a.y && c.y < a.y + a.h);
      const g = el('g', { transform: `translate(${c.x},${c.y})`, class: 'comp' + (out ? ' outside' : '') }, gComp);
      T.render(c, g, this);
      g.addEventListener('click', (e) => { if (this.dragMoved) return; this.compMenu(c, e); });
      for (const [n, x, y, dir] of T.terms(c)) {
        const id = c.id + '.' + n;
        const ax = c.x + x, ay = c.y + y;
        this.termPos[id] = { x: ax, y: ay, n, c };
        const tg = el('g', { class: 'term' }, gTerm);
        const wn = this.wireAt[id];
        if (wn !== undefined) {
          const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
          const dx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
          const col = this.def.wireColor(wn);
          el('line', { x1: ax, y1: ay, x2: ax + dx * 34, y2: ay + dy * 26, stroke: col === '#f5f5f5' ? '#9e9e9e' : col, 'stroke-width': 6, 'stroke-linecap': 'round' }, tg);
          el('line', { x1: ax, y1: ay, x2: ax + dx * 34, y2: ay + dy * 26, stroke: col, 'stroke-width': 4, 'stroke-linecap': 'round' }, tg);
          el('rect', { x: ax + dx * 24 - 13, y: ay + dy * 17 - 6, width: 26, height: 12, rx: 2, class: 'ferrule' }, tg);
          txt(tg, ax + dx * 24, ay + dy * 17 + 3.5, wn, 'ferrule-txt');
        }
        el('circle', { cx: ax, cy: ay, r: 6.5, class: 'screw' }, tg);
        el('line', { x1: ax - 4, y1: ay, x2: ax + 4, y2: ay, stroke: '#555', 'stroke-width': 1.5 }, tg);
        const hit = el('circle', { cx: ax, cy: ay, r: 11, class: 'hit', 'data-term': id }, tg);
        el('text', { x: ax + (dir === 'up' || dir === 'down' ? 0 : -14), y: ay + (dir === 'up' ? 18 : dir === 'down' ? -11 : 4), class: 'tname', 'text-anchor': 'middle', text: c.type === 'tb' ? '' : T.tshort ? T.tshort(c, n) : (T.tlabel ? T.tlabel(c, n) : n) }, tg);
        hit.addEventListener('click', (e) => { e.stopPropagation(); if (this.dragMoved) return; this.onTerm(id, e); });
        hit.addEventListener('pointerenter', (e) => this.tip(e, this.termLabel(id)));
        hit.addEventListener('pointermove', (e) => this.tip(e, this.termLabel(id)));
        hit.addEventListener('pointerleave', () => this.tip(null));
        this.termEls[id] = tg;
      }
    }
    this.setupPanZoom();
    this.refreshScene();
  },
  termLabel(id) {
    const p = this.termPos[id];
    const c = p.c;
    let name = c.label || c.legend || c.id;
    let tn = p.n;
    if (c.type === 'tb') { tn = `${p.n.slice(0, -1)} (${p.n.endsWith('a') ? 'panel side' : 'field side'})`; }
    else if (TYPES[c.type].tlabel) tn = TYPES[c.type].tlabel(c, p.n);
    const w = this.wireAt[id];
    return `<b>${name}</b> · terminal ${tn}${w !== undefined ? ` · wire <b>${w}</b>` : ''}`;
  },
  setupPanZoom() {
    const svg = this.svg;
    let drag = null;
    svg.addEventListener('pointerdown', (e) => {
      this.dragMoved = false;
      if (e.target.closest('.clickable, .pbtn')) return;
      drag = { x: e.clientX, y: e.clientY, vb: Object.assign({}, this.vb) };
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) this.dragMoved = true;
      if (!this.dragMoved) return;
      const r = svg.getBoundingClientRect();
      const s = Math.max(this.vb.w / r.width, this.vb.h / r.height);
      this.vb.x = drag.vb.x - dx * s; this.vb.y = drag.vb.y - dy * s;
      this.applyVB();
    });
    window.addEventListener('pointerup', () => { drag = null; setTimeout(() => { this.dragMoved = false; }, 0); });
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const s = Math.max(this.vb.w / r.width, this.vb.h / r.height);
      const ox = (r.width * s - this.vb.w) / 2, oy = (r.height * s - this.vb.h) / 2;
      const px = this.vb.x - ox + (e.clientX - r.left) * s, py = this.vb.y - oy + (e.clientY - r.top) * s;
      this.zoom(e.deltaY > 0 ? 1.15 : 0.87, px, py);
    }, { passive: false });
  },
  zoom(f, px, py) {
    const v = this.vb;
    if (px === undefined) { px = v.x + v.w / 2; py = v.y + v.h / 2; }
    const nw = Math.min(1800, Math.max(300, v.w * f));
    const k = nw / v.w;
    v.x = px - (px - v.x) * k; v.y = py - (py - v.y) * k; v.w = nw; v.h = v.h * k;
    this.applyVB();
  },
  fit() { this.vb = { x: 0, y: 0, w: 1500, h: 940 }; this.applyVB(); },
  applyVB() { const v = this.vb; this.svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); },
  refreshScene() {
    for (const c of this.sim.list) { const T = TYPES[c.type]; if (T.refresh) T.refresh(c); }
  },

  /* ================= Tooltip & popup ================= */
  tip(e, html) {
    const t = $('#tooltip');
    if (!e) { t.style.display = 'none'; return; }
    t.innerHTML = html;
    t.style.display = 'block';
    t.style.left = (e.clientX + 14) + 'px';
    t.style.top = (e.clientY + 14) + 'px';
  },
  popup(e, title, items) {
    const p = $('#popup');
    p.innerHTML = `<div class="pop-h">${title}</div>`;
    for (const it of items) {
      const b = document.createElement('button');
      b.className = 'pop-i' + (it.danger ? ' danger' : '') + (it.repair ? ' repair' : '');
      b.innerHTML = it.label;
      b.disabled = !!it.disabled;
      b.onclick = (ev) => { ev.stopPropagation(); this.hidePopup(); it.run(); };
      p.appendChild(b);
    }
    p.style.display = 'block';
    const w = p.offsetWidth, h = p.offsetHeight;
    p.style.left = Math.min(window.innerWidth - w - 8, e.clientX + 6) + 'px';
    p.style.top = Math.min(window.innerHeight - h - 8, e.clientY + 6) + 'px';
  },
  hidePopup() { $('#popup').style.display = 'none'; },

  compMenu(c, e) {
    if (this.onCompTool && this.onCompTool(c, e)) return;
    const T = TYPES[c.type];
    const items = [{ label: '🔍 Inspect', run: () => { this.did.inspect.add(c.id); this.say(T.inspect(c, this.sim)); } }];
    if (T.menu) for (const it of T.menu(c, this)) {
      if (it.repair) { const f = it.run; it.run = () => this.doWork(it.label, f); }
      else if (it.cfg) { const f = it.run; it.run = () => { f(); this.stats.lastRepair = this.sim.t; this.stats.verified = false; this.stats.repairs++; this.addLog('💻 ' + it.label, 'work'); this.say('Done: ' + it.label + '.'); }; }
      items.push(it);
    }
    if (c.type === 'motor') items.push({ label: '🔌 Reconnect motor leads for 480 V (high voltage)', repair: true, run: () => this.doWork('Reconnected motor for 480 V', () => { const w = c.f.lowV; c.f.lowV = false; this.say(w ? 'You re-jumper the terminal box for the high-voltage (series) connection: T4-T7, T5-T8, T6-T9 tied, T1/T2/T3 to the line.' : 'It was already connected for 480 V.'); }) });
    if (c.type === 'motor') items.push({ label: '🔀 Swap two motor leads (T1 ↔ T3) at the motor', repair: true, run: () => this.swapLeads() });
    if (T.part) items.push({ label: `🔧 Replace ${T.part} ($${T.cost})`, repair: true, run: () => this.replace(c) });
    this.popup(e, c.label || c.legend || c.id, items);
  },

  /* ================= Terminals / tools ================= */
  onTerm(id, e) {
    if (this.tool === 'meter') {
      const which = this.meter.next;
      this.meter[which] = id;
      this.meter.next = which === 'red' ? 'black' : 'red';
      this.meter.placedAt = this.sim.t;
      this.meter.logged = false;
      this.meter.ohmWarned = false;
      this.drawProbes(); this.updateProbeUI();
    } else if (this.tool === 'ncvt') {
      const v = this.sim.vac(id, 'GND');
      this.ncvt = { id, until: this.sim.t + 2, hit: v > 40 };
      if (v > 40) Sound.chirp();
      this.addLog(`Tick tester at ${this.shortTerm(id)}: ${v > 40 ? '🔴 BEEP — voltage indicated' : 'no indication'}`, 'reading');
      if (this.isLocked()) this.stats.zeroPending = false;
    } else if (this.tool === 'rot') {
      if (this.rot.length >= 3) this.rot = [];
      this.rot.push(id);
      if (this.rot.length === 3) { this.rot.logged = false; this.did.rot.push(this.rot.map(t => this.nodeKey(t))); }
      this.drawProbes();
    } else if (this.tool === 'clamp') {
      this.pickConductor(id, e, (seg) => {
        const w = this.sim.wires[seg].n;
        this.clamp = { id, seg, wire: w };
        this.did.clamp.add(w);
        this.addLog(`Clamp placed on wire ${w} at ${this.shortTerm(id)}`);
        this.drawProbes();
      });
    } else if (this.onTermTool && this.onTermTool(id, e)) {
      /* handled by thermal camera / power-quality meter / loop calibrator */
    } else {
      const items = [
        { label: '✋ Tug test the wire', run: () => this.tug(id) },
        { label: '🪛 Re-terminate & torque connection', repair: true, run: () => this.doWork('Re-terminate ' + this.shortTerm(id), () => this.reterm(id)) },
        { label: `✂ Replace damaged wire ${this.wireAt[id]}`, repair: true, run: () => this.doWork(`Replace wire ${this.wireAt[id]}`, () => this.rewire(id)) },
      ];
      if (this.wireAt[id] === undefined) items.splice(0, 3, { label: 'No wire landed on this terminal', disabled: true, run: () => {} });
      items.push({ label: '📏 Put red probe here', run: () => { this.setTool('meter'); this.meter.next = 'red'; this.onTerm(id); } });
      items.push({ label: '📏 Put black probe here', run: () => { this.setTool('meter'); this.meter.next = 'black'; this.onTerm(id); } });
      this.popup(e, this.termLabel(id), items);
    }
  },
  tug(id) {
    const safe = this.isLocked();
    if (!safe) this.violation(`Tug-tested terminal ${this.shortTerm(id)} without locking out`);
    this.stats.timePen += 10;
    this.did.tug.add(id);
    const it = this.sim.inter.get(id);
    if (it && it.kind === 'vib') this.say(`<b>Tug test ${this.shortTerm(id)}:</b> the screw is barely snug — the wire wiggles in the terminal. With vibration it will make and break contact!`);
    else if (it && it.kind === 'heat') this.say(`<b>Tug test ${this.shortTerm(id)}:</b> the screw is loose and the insulation right at the terminal is discolored brown — this connection has been overheating.`);
    else if (this.sim.hiR.has(id)) this.say(`<b>Tug test ${this.shortTerm(id)}:</b> the wire doesn't pull out, but the screw turns a full half-turn before it snugs up, and the conductor is dark and corroded — a high-resistance connection.`);
    else if (this.sim.leaks.has(id)) this.say(`<b>Tug test ${this.shortTerm(id)}:</b> tight, but the cable jacket nearby is cracked and damp. A tug test can't measure insulation — use the megohmmeter.`);
    else if (this.sim.bridges.some(([a, b]) => a === id || b === id)) this.say(`<b>Tug test ${this.shortTerm(id)}:</b> tight, but the cable here is crushed where it passes the guard hinge — two conductors are touching through the damaged insulation!`);
    else if (this.sim.shorts.has(id)) this.say(`<b>Tug test ${this.shortTerm(id)}:</b> the connection is tight, but just below the terminal the insulation is scuffed through — bare copper is rubbing on the grounded backplate!`);
    else if (this.sim.loose.has(id)) this.say(`<b>Tug test ${this.shortTerm(id)}:</b> the wire slides right out of the terminal — the screw was loose! It needs to be re-terminated.`);
    else this.say(`<b>Tug test ${this.shortTerm(id)}:</b> the wire is tight.`);
    this.addLog(`Tug test at ${this.shortTerm(id)}`);
  },
  reterm(id) {
    const was = this.sim.loose.has(id) || this.sim.inter.has(id) || this.sim.hiR.has(id);
    this.sim.hiR.delete(id);
    this.sim.loose.delete(id);
    this.sim.inter.delete(id);
    this.say(was ? `You strip back the wire, re-land it in ${this.shortTerm(id)} and torque the screw. Solid connection now.` : `You re-torque ${this.shortTerm(id)}. It was already tight.`);
  },
  rewire(id) {
    const n = this.wireAt[id];
    const hit = [...this.sim.shorts, ...this.sim.leaks.keys()].filter(t => this.wireAt[t] === n);
    hit.forEach(t => { this.sim.shorts.delete(t); this.sim.leaks.delete(t); });
    const nb = this.sim.bridges.length;
    this.sim.bridges = this.sim.bridges.filter(([a, b]) => this.wireAt[a] !== n && this.wireAt[b] !== n);
    if (nb !== this.sim.bridges.length) hit.push('bridge');
    if (hit.length) this.say(`You pull out the damaged wire ${n}, run a new one and land it. The chafed spot is gone.`);
    else { this.stats.timePen += 30; this.say(`You replace wire ${n}. The old one looked perfectly fine (+30 s).`); }
  },
  ready() {
    const s = this.sim;
    const why = [];
    if (!this.ds().on) why.push('the disconnect is OFF');
    if (s.c.OL && s.c.OL.tripped) why.push('the overload relay is tripped');
    if (s.c.ES && s.c.ES.pressed) why.push('the E-stop is pushed in');
    if (s.c.PLC && s.c.PLC.tags.Fault) why.push('the PLC fault is latched');
    if (s.c.VFD && s.c.VFD.fault) why.push('the VFD is still faulted');
    if (s.c.GS && !s.c.GS.door) why.push('the guard door is open');
    if (s.c.HOA && s.c.HOA.positions[s.c.HOA.pos] !== 'AUTO') why.push('the H-O-A switch is not back in AUTO');
    if (s.cal) why.push('the loop calibrator is still connected (field wires lifted)');
    if (this.def.ready) why.push(...this.def.ready(s));
    return why;
  },
  shortTerm(id) { const p = this.termPos[id]; if (!p) return id; return `${p.c.label || p.c.legend || p.c.id} ${p.c.type === 'tb' ? p.n.slice(0, -1) + (p.n.endsWith('a') ? '(panel)' : '(field)') : (TYPES[p.c.type].tlabel ? TYPES[p.c.type].tlabel(p.c, p.n) : p.n)}`; },

  setTool(t) {
    this.tool = t;
    document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
    document.body.dataset.tool = t;
    const help = {
      hand: 'Hand: click components to inspect/operate/replace. Click a terminal to tug-test, re-terminate or replace a wire. Press & hold buttons on the operator station.',
      meter: 'Multimeter: click a terminal to place the selected probe (red → black). V~ is high-impedance; LoZ loads the circuit to kill ghost voltage; MΩ is a 500 V insulation test and µF tests capacitors (de-energized only!).',
      clamp: 'Clamp meter: click any terminal, then pick the conductor to clamp around. Reads AC or DC amps on power, control and 24 V wiring — find what is drawing too much current.',
      thermal: 'Thermal camera: the panel is shown in infrared. Hot connections, overloaded parts and dragging motors glow. Click a spot for its temperature.',
      pq: 'Power-quality meter: clip L1, L2, L3 (click three terminals). Shows line voltages, unbalance, frequency, distortion and a waveform, and records the lowest voltage (sags) while you operate the machine.',
      cal: 'Loop calibrator: MEASURE breaks into a 4-20 mA loop to read the current. SIMULATE replaces a transmitter, RTD or thermocouple (click it) or sources a signal straight into a PLC analog input.',
      ncvt: 'Non-contact "tick" tester: click a terminal. It beeps near AC voltage — but it can be fooled by ghost voltage and never detects DC. Use it as a quick check, then confirm with your meter.',
      rot: 'Phase rotation meter: click three terminals in order for clips L1, L2, L3 to read phase presence and rotation (1-2-3 = clockwise/ABC).',
    };
    $('#tool-help').textContent = help[t];
    $('#aux-clamp').hidden = t === 'ncvt' || t === 'rot' || ['thermal', 'pq', 'cal'].includes(t);
    ['thermal', 'pq', 'cal'].forEach(k => { $('#aux-' + k).hidden = t !== k; });
    if (this.svg) this.drawThermal && this.drawThermal();
    $('#aux-ncvt').hidden = t !== 'ncvt';
    $('#aux-rot').hidden = t !== 'rot';
  },
  setMode(m) {
    if (this.meter) { this.meter.mode = m; this.meter.logged = false; this.meter.ohmWarned = false; this.meter.placedAt = this.sim ? this.sim.t : 0; }
    document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
  },
  updateProbeUI() {
    const m = this.meter;
    $('#probe-red').innerHTML = `<span class="pdot red"></span> ${m.red ? this.shortTerm(m.red) + (this.wireAt[m.red] !== undefined ? ` <small>[${this.wireAt[m.red]}]</small>` : '') : '<i>not placed</i>'}`;
    $('#probe-black').innerHTML = `<span class="pdot black"></span> ${m.black ? this.shortTerm(m.black) + (this.wireAt[m.black] !== undefined ? ` <small>[${this.wireAt[m.black]}]</small>` : '') : '<i>not placed</i>'}`;
    $('#probe-red').classList.toggle('next', m.next === 'red');
    $('#probe-black').classList.toggle('next', m.next === 'black');
  },
  drawProbes() {
    const g = this.gProbe;
    g.innerHTML = '';
    const put = (id, col, lab) => {
      const p = this.termPos[id]; if (!p) return;
      el('circle', { cx: p.x, cy: p.y, r: 11, fill: 'none', stroke: col, 'stroke-width': 4 }, g);
      el('path', { d: `M${p.x} ${p.y} l18 -30`, stroke: col, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
      el('rect', { x: p.x + 12, y: p.y - 48, width: 30, height: 18, rx: 4, fill: col }, g);
      txt(g, p.x + 27, p.y - 35, lab, 'probe-lbl');
    };
    if (this.meter.red) put(this.meter.red, '#e53935', 'V+');
    if (this.meter.black) put(this.meter.black, '#212121', 'COM');
    (this.rot || []).forEach((id, i) => {
      const p = this.termPos[id]; if (!p) return;
      const col = ['#e53935', '#fdd835', '#1e88e5'][i];
      el('circle', { cx: p.x, cy: p.y, r: 12, fill: 'none', stroke: col, 'stroke-width': 4 }, this.gProbe);
      txt(this.gProbe, p.x - 16, p.y - 14, 'L' + (i + 1), 'probe-lbl', { stroke: '#000', 'stroke-width': 3, 'paint-order': 'stroke' });
    });
    if (this.clamp) {
      const p = this.termPos[this.clamp.id];
      el('ellipse', { cx: p.x, cy: p.y + (p.y > 500 ? -14 : 14), rx: 16, ry: 9, fill: 'none', stroke: '#fbc02d', 'stroke-width': 5 }, g);
    }
    if (this.drawToolMarks) this.drawToolMarks(g);
  },

  /* ================= Meter reading ================= */
  readMeter() {
    const m = this.meter, s = this.sim;
    if (!m.red || !m.black) return { txt: '- - - -', unit: { OHM: 'Ω', VAC: 'V~', VDC: 'V⎓', LOZ: 'V~ LoZ', MEG: 'MΩ', CAP: 'µF' }[m.mode], raw: null };
    const j = () => 1 + (Math.random() - 0.5) * 0.003;
    const fmtV = (v) => { const a = Math.abs(v); return a < 0.02 ? '0.00' : a >= 100 ? v.toFixed(1) : a >= 10 ? v.toFixed(2) : v.toFixed(3); };
    if (m.mode === 'VAC') { const v = s.vac(m.red, m.black) * j(); return { txt: fmtV(v), unit: 'V~', raw: v }; }
    if (m.mode === 'VDC') { const v = s.vdc(m.red, m.black) * j(); if (Math.abs(v) >= 0.0002 && Math.abs(v) < 0.2) return { txt: (v * 1000).toFixed(2), unit: 'mV⎓', raw: v }; return { txt: fmtV(v), unit: 'V⎓', raw: v }; }
    if (m.mode === 'LOZ') { const v = s.vacLoaded(m.red, m.black, 3000) * j(); return { txt: fmtV(v), unit: 'V~ LoZ', raw: v }; }
    const live = s.vac(m.red, m.black) > 1.5 || Math.abs(s.vdc(m.red, m.black)) > 1.5 || this.liveAt(m.red) || this.liveAt(m.black);
    if (live) return { txt: 'VOLT', unit: '⚠', raw: 'live', warn: true };
    if (m.mode === 'CAP') { const uf = this.capBetween(s, m.red, m.black); return uf === null ? { txt: '0.L', unit: 'µF', raw: Infinity } : { txt: uf < 0.05 ? '0.00' : uf.toFixed(1), unit: 'µF', raw: uf }; }
    const r = s.ohms(m.red, m.black);
    if (m.mode === 'MEG') {
      if (!isFinite(r) || r > 2e9) return { txt: '>2000', unit: 'MΩ', raw: Infinity, meg: true };
      const mo = r / 1e6;
      return { txt: mo < 0.01 ? '0.00' : mo < 10 ? mo.toFixed(2) : mo.toFixed(0), unit: 'MΩ', raw: r, meg: true, bad: mo < 1 };
    }
    if (!isFinite(r) || r > 40e6) return { txt: '0.L', unit: 'MΩ', raw: Infinity };
    const rr = r + 0.15;
    if (rr < 1000) return { txt: rr < 100 ? rr.toFixed(2) : rr.toFixed(1), unit: 'Ω', raw: rr, beep: rr < 20 };
    if (rr < 1e6) return { txt: (rr / 1000).toFixed(2), unit: 'kΩ', raw: rr };
    return { txt: (rr / 1e6).toFixed(2), unit: 'MΩ', raw: rr };
  },
  capBetween(s, a, b) {
    const ca = s.c[a.split('.')[0]], cb = s.c[b.split('.')[0]];
    if (!ca || ca !== cb || !TYPES[ca.type].capAt) return null;
    return TYPES[ca.type].capAt(ca, a, b);
  },
  liveAt(t) { return this.sim.vac(t, 'GND') > 30 || Math.abs(this.sim.vdc(t, 'GND')) > 12; },
  updateMeter() {
    const r = this.readMeter();
    $('#lcd-val').textContent = r.txt;
    $('#lcd-unit').textContent = r.unit;
    $('#lcd').classList.toggle('warn', !!r.warn);
    $('#beep').classList.toggle('on', !!r.beep);
    const m = this.meter;
    if (m.red && m.black && !m.logged && this.sim.t - m.placedAt > 0.25) {
      m.logged = true;
      const label = { OHM: 'Ω', VAC: 'VAC', VDC: 'VDC', LOZ: 'LoZ VAC', MEG: 'Megger 500V', CAP: 'µF' }[m.mode];
      (this.readings = this.readings || []).push({ mode: m.mode, a: m.red, b: m.black });
      this.addLog(`${label}: <span class="r">${this.shortTerm(m.red)}</span> → <span class="b">${this.shortTerm(m.black)}</span> = <b>${r.txt} ${r.unit}</b>`, 'reading');
      if (['VAC', 'VDC', 'LOZ'].includes(m.mode) && this.isLocked()) this.stats.zeroPending = false;
      if (r.warn && !m.ohmWarned) {
        m.ohmWarned = true;
        this.stats.ohmLive++;
        if (m.mode === 'MEG') this.say('⚠ <b>The megger refuses to test: VOLTAGE PRESENT.</b> Insulation testing is only done on de-energized, locked-out circuits.'); else if (m.mode === 'CAP') this.say('⚠ <b>Voltage present — the capacitor is in a live circuit.</b> Lock out, then discharge the capacitor before testing it.'); else this.say('⚠ <b>Your meter is warning VOLTAGE PRESENT in ohms mode.</b> Never measure resistance on an energized circuit — it gives meaningless readings and can blow the meter\'s fuse. Lock out first.');
      }
      if (r.beep) this.beep();
      if (r.meg) this.say(`Megger 500 V DC: <b>${r.txt} MΩ</b>. ${r.bad ? 'Below 1 MΩ — insulation has FAILED.' : r.raw === Infinity ? 'Insulation is good.' : 'Pass (≥ 1 MΩ), but compare with past readings.'} Remember: a megger reads through any loads that connect the conductor to ground (lamps, coils to a grounded neutral, etc.).`);
    }
    // non-contact tester
    if (this.ncvt) {
      const on = this.sim.t < this.ncvt.until && this.ncvt.hit;
      $('#ncvt-tip').classList.toggle('on', on);
      $('#ncvt-where').textContent = this.sim.t < this.ncvt.until ? (this.ncvt.hit ? 'BEEP! voltage' : 'no indication') : 'touch a terminal';
    }
    // phase rotation meter
    if (this.rot && this.rot.length === 3) {
      const ph = this.rot.map(t => this.sim.phasor(t));
      const d = (a, b) => [a[0] - b[0], a[1] - b[1]];
      const mag = (v) => Math.hypot(v[0], v[1]);
      const v12 = d(ph[0], ph[1]), v23 = d(ph[1], ph[2]), v31 = d(ph[2], ph[0]);
      const ok = [mag(v12) > 60 && mag(v31) > 60, mag(v12) > 60 && mag(v23) > 60, mag(v23) > 60 && mag(v31) > 60];
      ['#rl1', '#rl2', '#rl3'].forEach((q, i) => $(q).classList.toggle('on', ok[i]));
      let dir = '- -';
      if (ok.every(Boolean)) {
        const a = (Math.atan2(v12[1], v12[0]) - Math.atan2(v23[1], v23[0]) + 4 * Math.PI) % (2 * Math.PI);
        dir = a < Math.PI ? '⟳ 1-2-3 CW' : '⟲ 3-2-1 CCW';
      } else if (ok.some(Boolean)) dir = 'PHASE MISSING';
      $('#rot-dir').textContent = dir;
      $('#rot-where').textContent = this.rot.map(t => this.shortTerm(t)).join(' / ');
      if (!this.rot.logged) { this.rot.logged = true; this.addLog(`Rotation meter on ${this.rot.map(t => this.shortTerm(t)).join(', ')}: <b>${dir}</b>`, 'reading'); }
    } else if (this.rot) {
      ['#rl1', '#rl2', '#rl3'].forEach(q => $(q).classList.remove('on'));
      $('#rot-dir').textContent = '- -';
      $('#rot-where').textContent = this.rot.length ? `clip L${this.rot.length + 1} next` : 'clip L1, L2, L3';
    }
    // clamp
    if (this.clamp) {
      const v = this.sim.segAmps(this.clamp.seg);
      const dc = this.clampMode === 'DC';
      const I = (dc ? v.dc : v.ac) * (1 + (Math.random() - 0.5) * 0.01);
      $('#clamp-val').textContent = this.fmtAmps(I);
      $('#clamp-where').textContent = 'on wire ' + this.clamp.wire;
      if (!this.clamp.logged && this.sim.t - (this.clamp.t || 0) > 0.3) { this.clamp.logged = true; this.addLog(`Clamp on wire ${this.clamp.wire} (${this.shortTerm(this.clamp.id)}): <b>${this.fmtAmps(I)} ${dc ? 'A⎓' : 'A~'}</b>`, 'reading'); }
    } else { $('#clamp-val').textContent = '- -'; $('#clamp-where').textContent = 'not clamped'; }
    $('#clamp-unit').textContent = this.clampMode === 'DC' ? 'A⎓' : 'A~';
    if (this.updateTools) this.updateTools();
  },
  fmtAmps(I) { const a = Math.abs(I); return a < 0.0005 ? '0.000' : a < 1 ? I.toFixed(3) : a < 10 ? I.toFixed(2) : I.toFixed(1); },
  // current in the conductor landed on a terminal (expert path / tests)
  clampAmps(s, wireOrTerm) {
    let segs = String(wireOrTerm).includes('.') ? s.segsAt(wireOrTerm) : [];
    if (!segs.length) { const i = s.wires.findIndex(w => w.n === wireOrTerm); if (i >= 0) segs = [i]; }
    return segs.length ? s.segAmps(segs[segs.length - 1]).ac : 0;
  },
  pickConductor(id, e, cb) {
    const segs = this.sim.segsAt(id);
    if (!segs.length) { this.say('No wire is landed on that terminal.'); return; }
    if (segs.length === 1) { cb(segs[0]); return; }
    this.popup(e || { clientX: innerWidth / 2, clientY: innerHeight / 2 }, `${this.shortTerm(id)} — two conductors are landed here. Which one?`, segs.map(i => {
      const w = this.sim.wires[i], other = w.a === id ? w.b : w.a;
      return { label: `Wire ${w.n} → toward ${this.shortTerm(other)}`, run: () => cb(i) };
    }));
  },
  beep() { Sound.beep(); },
  turnSel(c, i) { c.pos = i; this.addLog(`${c.legend} turned to ${c.positions[i]}`); },
  swapLeads() {
    this.doWork('Swapped motor leads T1 ↔ T3 at the motor', () => {
      this.sim.swapLeads('MTR.T1', 'MTR.T3');
      this.say('You swap the T1 and T3 leads in the motor terminal box. Swapping any two phases reverses a 3-phase motor.');
    });
    this.buildScene(); this.drawProbes();
  },
  vfdKeypad(c) {
    const P = {}; for (const k in VFD_PARAMS) P[k] = VFD_PARAMS[k][0];
    $('#modal').innerHTML = `<div class="modal-card"><h2>⌨ ${c.label} keypad</h2>
      <p class="small">${c.bus ? (c.fault ? `<b style="color:#ff8a80">FAULT ${c.fault} — ${VFD_FAULTS[c.fault]}</b>` : c.run ? `RUN ${c.freq.toFixed(1)} Hz` : 'READY') : 'No power — display dark.'}</p>
      <h3>Parameters</h3><table class="pen params">${Object.keys(P).map(k => `<tr><td><b>${k}</b> ${P[k]}</td><td><input type="number" step="0.1" data-p="${k}" value="${c.params[k]}" ${c.bus ? '' : 'disabled'}></td></tr>`).join('')}</table>
      <h3>Fault history</h3><div class="small">${c.hist.length ? c.hist.slice(0, 6).join('<br>') : 'No faults logged.'}</div>
      <div class="modal-btns"><button class="btn" id="vk-reset">Keypad RESET</button><button class="btn" id="vk-close">Close</button><button class="btn primary" id="vk-save" ${c.bus ? '' : 'disabled'}>Save parameters</button></div></div>`;
    $('#modal').style.display = 'flex';
    $('#vk-close').onclick = () => { $('#modal').style.display = 'none'; };
    $('#vk-reset').onclick = () => { TYPES.vfd.reset(c, this.sim); $('#modal').style.display = 'none'; this.addLog('VFD keypad RESET'); };
    $('#vk-save').onclick = () => {
      const ch = [];
      document.querySelectorAll('[data-p]').forEach(i => { const v = parseFloat(i.value); if (!isNaN(v) && v !== c.params[i.dataset.p]) { ch.push(`${i.dataset.p} ${c.params[i.dataset.p]} → ${v}`); c.params[i.dataset.p] = v; } });
      $('#modal').style.display = 'none';
      if (!ch.length) return;
      this.setParams(c);
      this.addLog('⌨ Parameters changed: ' + ch.join(', '), 'work');
      this.say('Parameters saved to the drive.');
    };
  },
  setPlcCfg(c, cfg) {
    const ch = Object.keys(cfg).filter(k => cfg[k] !== c.cfg[k]).map(k => `${k} ${c.cfg[k]} → ${cfg[k]}`);
    if (!ch.length) return;
    Object.assign(c.cfg, cfg);
    for (const k in c.base) c.f['cfg_' + k] = c.cfg[k] !== c.base[k];
    this.stats.lastRepair = this.sim.t; this.stats.verified = false; this.stats.repairs++;
    if (this.def.progress) this.stats.prog0 = this.def.progress(this.sim);
    this.addLog('💻 PLC analog setup changed: ' + ch.join(', '), 'work');
    this.say('Analog configuration downloaded to the PLC.');
  },
  setParams(c) {
    for (const k in VFD_VALID) c.f['param_' + k] = !VFD_VALID[k](c.params[k]);
    c.f.param_P1000 = c.params.P1000 !== c.base.P1000;
    this.stats.lastRepair = this.sim.t; this.stats.verified = false; this.stats.repairs++;
  },

  /* ================= Operations ================= */
  ds() { return this.sim.c[this.def.ds]; },
  isLocked() { const d = this.ds(); return !d.on && d.locked; },
  pushArmature(c) {
    if (!this.isLocked()) this.violation(`Manually operated ${c.label} with the panel energized`);
    c.manual = true;
    this.addLog(`${c.label} armature held in by hand (insulated tool)`);
    this.say(`You hold ${c.label}'s armature in with an insulated tool. Its contacts are now in the "pulled-in" position — measure them with the ohmmeter.`);
  },
  setDS(c, on) {
    if (on && c.locked) { this.say('The disconnect is locked out. Remove your lock first.'); return; }
    if (on) for (const x of this.sim.list) if (x.manual) { x.manual = false; this.say(`You released ${x.label}'s armature before re-energizing.`); }
    c.on = on;
    this.addLog(`Disconnect turned ${on ? 'ON' : 'OFF'}`);
    this.updateLoto();
  },
  lock(c, on) {
    if (on && c.on) return;
    if (on) { this.lotoChecklist(c); return; }
    c.locked = false;
    this.addLog('LOTO removed');
    this.updateLoto();
  },
  afterLock(notes) {
    this.stats.zeroPending = true;
    this.say('🔒 Lock and tag applied.' + (notes && notes.length ? `<br><b>LOTO checklist issues:</b><br>• ${notes.join('<br>• ')}` : ' Checklist complete.') + '<br><b>Now verify zero energy:</b> measure the load side of the disconnect phase-to-phase and phase-to-ground with your meter.');
    this.addLog('LOTO applied to disconnect' + (notes && notes.length ? ` (${notes.length} checklist issue(s))` : ''), notes && notes.length ? 'bad' : 'good');
    this.updateLoto();
  },
  updateLoto() {
    const d = this.ds();
    const b = $('#loto');
    b.className = 'loto ' + (d.locked ? 'locked' : d.on ? 'live' : 'off');
    b.innerHTML = d.locked ? '🔒 LOCKED OUT' : d.on ? '⚡ ENERGIZED' : '○ OFF (not locked)';
  },
  pressPB(c, down) { c.pressed = down; if (down) this.addLog(`Pressed ${c.legend}`); },
  toggleEstop(c) { c.pressed = !c.pressed; this.addLog(c.pressed ? 'E-STOP pushed in' : 'E-STOP released (twisted out)'); },
  resetOL(c) {
    if (!c.tripped) { this.say(`${c.label} reset pressed — it was not tripped.`); return; }
    if (c.heat > 0.6) { this.say(`${c.label} won't reset yet — the bimetal is still hot. Wait a few seconds and try again.`); return; }
    c.tripped = false; c.heat = Math.min(c.heat, 0.3);
    this.addLog(`${c.label} overload reset`);
    this.say(`${c.label} overload relay reset. The trip flag is back to normal.`);
  },
  violation(msg) {
    this.stats.safety.push(msg);
    this.say(`<span class="danger-txt">⚡ SAFETY VIOLATION: ${msg}.</span> In real life this is how electricians get hurt. Turn the disconnect OFF, apply your lock & tag, and verify zero energy first.`);
    this.addLog('⚠ ' + msg, 'bad');
    const s = $('#scene-wrap'); s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash');
  },
  doWork(label, fn) {
    const second = this.def.second && this.def.second(this.sim);
    if (!this.isLocked()) this.violation(`${label.replace(/^[^\w]+/, '')} — work done without lockout/tagout`);
    else if (second) this.violation(`${label.replace(/^[^\w]+/, '')} — ${second}`);
    else if (this.stats.zeroPending) { this.stats.safety.push('Did not verify absence of voltage after LOTO'); this.say('⚠ You locked out but didn\'t verify zero energy with your meter before starting work (−50).'); this.stats.zeroPending = false; }
    fn();
    this.stats.lastRepair = this.sim.t;
    this.stats.verified = false;
    this.stats.repairs++;
    if (this.def.progress) this.stats.prog0 = this.def.progress(this.sim);
    this.addLog('🔧 ' + label.replace(/<[^>]+>/g, ''), 'work');
  },
  replace(c) {
    const T = TYPES[c.type];
    this.doWork(`Replaced ${c.label || c.legend} ${T.part}`, () => {
      const needed = hasFault(c);
      this.stats.parts.push({ name: `${c.label || c.legend} ${T.part}`, cost: T.cost, needed });
      const keep = {};
      for (const k in c.f) if (c.f[k] && typeof ROOT !== 'undefined' && ROOT[k] && ROOT[k].keep) keep[k] = true;
      c.f = keep;
      if (c.type === 'overload') { c.tripped = false; c.heat = 0; }
      this.say(`You installed a new ${T.part} for ${c.label || c.legend}. ($${T.cost})`);
    });
  },
  hint() {
    const i = this.hintsShown.length;
    if (i >= this.sc.hints.length) return;
    this.hintsShown.push(i);
    this.stats.hints++;
    const d = document.createElement('div');
    d.className = 'hint';
    d.innerHTML = `<b>Hint ${i + 1}:</b> ${this.sc.hints[i]}`;
    $('#hints').appendChild(d);
    const left = this.sc.hints.length - this.hintsShown.length;
    $('#btn-hint').innerHTML = left ? `${ICON('bulb', 16)}Hint (−${this.level.hintCost} pts) · ${left} left` : 'No more hints';
    $('#btn-hint').disabled = !left;
  },
  toggleLive(on) {
    this.live = on;
    if (on && this.level.livePrints === 'penalty' && !this.stats.liveUsed) { this.stats.liveUsed = true; this.addLog('Live voltage overlay used (−100)'); }
  },
  showTab(t) {
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
    $('#tab-scene').hidden = t !== 'scene'; $('#tab-prints').hidden = t !== 'prints'; $('#tab-plc').hidden = t !== 'plc';
  },

  /* ================= Log / notes ================= */
  elapsed() { return (performance.now() - this.stats.t0) / 1000; },
  addLog(html, cls) {
    const d = document.createElement('div');
    d.className = 'log-e ' + (cls || '');
    d.innerHTML = `<span class="lt">${fmtTime(this.elapsed())}</span> ${html}`;
    const L = $('#log');
    L.prepend(d);
    while (L.children.length > 120) L.lastChild.remove();
  },
  say(html) {
    const n = $('#note');
    n.innerHTML = html;
    n.classList.remove('pulse'); void n.offsetWidth; n.classList.add('pulse');
  },

  /* ================= Loop ================= */
  tick() {
    if (this.done) return;
    const s = this.sim;
    s.step(0.1);
    for (const e of s.events) { this.addLog('⚙ ' + e, 'event'); if (/BLEW|flashed/.test(e)) Sound.bang(); }
    for (const c of s.list) if (c.type === 'contactor') {
      const on = c.on || !!c.f.welded;
      if (this.prevOn[c.id] !== undefined && this.prevOn[c.id] !== on) Sound.clunk();
      this.prevOn[c.id] = on;
    }
    const mt = s.c[this.def.motor] || { state: 'off' };
    Sound.hum(mt.state === 'hum' ? 0.05 : mt.state === 'run' ? 0.012 : 0, mt.state === 'hum' ? 120 : 60 + 60 * (mt.speed || 1));
    s.events = [];
    // verification tracking
    const mtr = s.c[this.def.motor];
    const startHeld = (this.def.startPB || []).some(id => s.c[id].pressed);
    if (this.def.progress) {
      const p = this.def.progress(s);
      if (this.stats.prog0 === undefined) this.stats.prog0 = p;
      if (p > this.stats.prog0 && !this.stats.verified && s.activeFaults().length === 0) {
        this.stats.verified = true;
        this.addLog('✔ Machine completed a full cycle after your repair', 'good');
      }
    } else {
      const runOK = this.def.runOK ? this.def.runOK(s) : (mtr && mtr.state === 'run');
      if (runOK && !startHeld) this.stats.runT += 0.1; else this.stats.runT = 0;
      if (this.stats.runT >= 3 && !this.stats.verified && s.activeFaults().length === 0) {
        this.stats.verified = true;
        this.addLog('✔ Machine ran normally for 3 s after your repair', 'good');
      }
    }
    this.refreshScene();
    this.updateMeter();
    this.updateLoto();
    $('#timer').textContent = fmtTime(this.elapsed());
    if (!$('#tab-prints').hidden) Schematic.colorize(this.prints, s, this.live);
    if (this.plcView && !$('#tab-plc').hidden) this.plcView.update(s.c.PLC);
    if (this.def.net && !$('#tab-plc').hidden && this.netView) this.netView();
    this.coachTick();
  },

  /* ================= Completion & scoring ================= */
  complete() {
    const s = this.sim;
    const notReady = this.ready();
    const fixed = s.activeFaults().length === 0 && notReady.length === 0;
    const proceed = () => {
      this.done = true;
      this.stop();
      const st = this.stats;
      const items = [];
      let score = 1000;
      const el_ = this.elapsed() + st.timePen;
      const tp = Math.min(250, Math.max(0, Math.floor((el_ - 240) / 15) * 5));
      if (tp) items.push([`Time: ${fmtTime(el_)} (over 4:00)`, -tp]);
      score -= tp;
      if (st.hints) { const v = st.hints * this.level.hintCost; items.push([`${st.hints} hint(s) used`, -v]); score -= v; }
      for (const p of st.parts.filter(p => !p.needed)) { const v = 40 + Math.round(p.cost / 10); items.push([`Unnecessary part: ${p.name} ($${p.cost})`, -v]); score -= v; }
      for (const v of st.safety) { const pen = /verify/.test(v) ? 50 : 150; items.push([`Safety: ${v}`, -pen]); score -= pen; }
      if (st.ohmLive) { const v = Math.min(3, st.ohmLive) * 25; items.push([`Ohms on an energized circuit ×${st.ohmLive}`, -v]); score -= v; }
      if (st.liveUsed) { items.push(['Used live-voltage overlay', -100]); score -= 100; }
      const forced = s.list.filter(c => c.forces && Object.keys(c.forces).length);
      if (forced.length) { items.push(['Left PLC I/O forces installed', -100]); score -= 100; }
      if (st.writeup && st.writeup.pen) { items.push([`Repair report: ${st.writeup.wrong} wrong answer(s)`, -st.writeup.pen]); score -= st.writeup.pen; }
      if (st.ppe && st.ppe.pen) { items.push([`PPE: ${st.ppe.notes.length} issue(s)`, -st.ppe.pen]); score -= st.ppe.pen; }
      if (st.loto && st.loto.pen) { items.push([`LOTO checklist: ${st.loto.notes.length} issue(s)`, -st.loto.pen]); score -= st.loto.pen; }
      if (fixed && !st.verified) { items.push(['Did not verify the machine runs after the repair', -100]); score -= 100; }
      if (!fixed) score = 0;
      score = Math.max(0, score);
      const stars = !fixed ? 0 : score >= 850 ? 3 : score >= 600 ? 2 : 1;
      if (fixed && !this.tutorial && !this.sc.combo) {
        const best = store.get('best', {});
        if (!best[this.sc.id] || best[this.sc.id].score < score) { best[this.sc.id] = { score, stars }; store.set('best', best); }
      }
      this.reviewNote = '';
      if (!this.tutorial && !this.opts.drill) this.recordJob({ id: this.sc.id, fixed, score, time: el_, safety: st.safety.length + (st.ohmLive ? 1 : 0) + (st.ppe && st.ppe.pen ? 1 : 0), hints: st.hints, unneeded: st.parts.filter(p => !p.needed).length, daily: this.daily });
      const xp = this.computeExpert(this.sc);
      const partsCost = st.parts.reduce((a, p) => a + p.cost, 0);
      $('#modal').innerHTML = `<div class="modal-card">
        <h2>${fixed ? '✅ Work order complete' : '❌ Fault not repaired'}</h2>
        <div class="stars">${fixed ? '★'.repeat(stars) + '<span class="dim">' + '★'.repeat(3 - stars) + '</span>' : ''}</div>
        <div class="score">${score} <small>pts</small></div>
        <h3>${this.sc.title}</h3>
        <p class="explain">${this.sc.explain}</p>
        ${this.daily ? '<p class="small">📅 Daily challenge</p>' : ''}
        ${this.reviewNote ? `<p class="rv-note">${this.reviewNote}</p>` : ''}
        <table class="pen">${items.length ? items.map(([t, v]) => `<tr><td>${t}</td><td>${v}</td></tr>`).join('') : '<tr><td>Clean job — no deductions!</td><td></td></tr>'}</table>
        <p class="small">Time ${fmtTime(el_)} · Parts used $${partsCost} · Readings taken ${document.querySelectorAll('.log-e.reading').length}</p>
        ${!fixed ? `<p class="small">${s.activeFaults().length ? 'The fault is still present.' : 'The fault was fixed, but the machine was not left ready to run: ' + notReady.join(', ') + '.'} Read the explanation above, then try again.</p>` : ''}
        ${this.expertHTML(xp)}
        <div class="modal-btns"><button class="btn" id="m-retry">Retry this scenario</button><button class="btn primary" id="m-menu">Back to scenarios</button></div></div>`;
      $('#modal').style.display = 'flex';
      const xb = $('#m-xp'); if (xb) xb.onclick = () => this.showExpertOnPanel(xp, () => { this.drawProbes(); $('#modal').style.display = 'flex'; });
      $('#m-retry').onclick = () => { $('#modal').style.display = 'none'; this.start(this.sc.id, this.random, Object.assign({}, this.opts, { daily: this.daily, tutorial: this.tutorial })); };
      $('#m-menu').onclick = () => { $('#modal').style.display = 'none'; this.showMenu(); };
      if (this.afterComplete) this.afterComplete({ fixed, score, time: el_, parts: partsCost, stars });
    };
    if (fixed && this.needWriteup && this.needWriteup()) { this.showWriteup(() => this.complete()); return; }
    if (!fixed) {
      $('#modal').innerHTML = `<div class="modal-card"><h2>Close out the work order?</h2><p>The machine doesn't look ready yet${notReady.length ? ' — ' + notReady.join(', ') : ''}. If it isn't actually fixed and ready to run, you'll get 0 points and see the answer. Did you test-run it?</p>
        <div class="modal-btns"><button class="btn" id="m-cancel">Keep troubleshooting</button><button class="btn danger" id="m-go">Close it out anyway</button></div></div>`;
      $('#modal').style.display = 'flex';
      $('#m-cancel').onclick = () => { $('#modal').style.display = 'none'; };
      $('#m-go').onclick = () => proceed();
    } else proceed();
  },

  showHelp() {
    $('#modal').innerHTML = `<div class="modal-card help"><h2>How to troubleshoot</h2>
      <ol>
        <li><b>Read the work order</b> and reproduce the problem: press START/STOP on the operator station (press and hold works like a real button).</li>
        <li><b>Open the Prints tab.</b> Follow the circuit on the schematic. Wire numbers on the print match the ferrule tags on the wires in the panel.</li>
        <li><b>Multimeter (M):</b> choose V~, V⎓ or Ω, then click two terminals. Red probe first, black second. Walk the circuit and find where voltage stops.</li>
        <li><b>Clamp meter (C):</b> click any terminal and pick the conductor to read AC or DC amps — motor leads, feeders, coils, heaters, 24 V circuits. Great for single-phasing, stalls and anything drawing too much current.</li>
        <li><b>Thermal camera, power-quality meter, loop calibrator:</b> see hot connections, record voltage sags and unbalance, and measure or simulate 4-20 mA / RTD / thermocouple signals.</li>
        <li><b>More tools:</b> the meter's <b>LoZ</b> mode kills ghost voltage, <b>MΩ</b> is a 500 V megger for insulation (locked out only). The <b>tick tester</b> beeps near AC voltage, and the <b>rotation meter</b> checks phase sequence. On a contactor, <b>Hand → push armature in</b> (locked out) lets you ohm-check its contacts.</li>
        <li><b>PLC / VFD:</b> click "Go online" on the PLC or the drive's keypad to see logic, I/O, parameters and fault history.</li>
        <li><b>Hand (H):</b> click a component to inspect, reset or replace it; click a terminal to tug-test or re-terminate.</li>
        <li><b>Lockout/Tagout:</b> before replacing parts or touching wiring, click the disconnect → turn OFF → apply lock. Then verify zero voltage with the meter. Line-side terminals stay live!</li>
        <li><b>Fix, remove your lock, test-run</b> the machine, then <b>Complete work order</b>. Leave it ready to run: disconnect ON, overload reset, E-stop released.</li>
      </ol>
      <p class="small">Scoring: start at 1000. Deductions for time over 4 minutes, hints, unnecessary parts ("parts cannon"), safety violations and not verifying your repair. Drag to pan, scroll to zoom.</p>
      <div class="modal-btns"><button class="btn primary" id="m-ok">Got it</button></div></div>`;
    $('#modal').style.display = 'flex';
    $('#m-ok').onclick = () => { $('#modal').style.display = 'none'; };
  },
};

window.addEventListener('DOMContentLoaded', () => App.init());
