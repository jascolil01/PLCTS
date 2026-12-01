'use strict';
/* Expert path, safety briefing (PPE / LOTO), arc-flash label */
const CONDWORDS = (c, def) => {
  const [k, v] = c.split(':');
  if (k === 'off') return 'locked out';
  if (k === 'hold') return `holding ${v}`;
  if (k === 'run') return 'machine running';
  if (k === 'reset') return 'after RESET';
  if (k === 'resetol') return 'after resetting OL1';
  if (k === 'vfdreset') return 'after drive reset';
  if (k === 'manual') return `${v} armature pushed in by hand`;
  if (k === 'sel') return 'selector in RUN';
  if (k === 'box') return 'carton at the photo-eye';
  if (k === 'estop') return 'E-stop pressed';
  if (k === 'set') { const [lhs, val] = v.split('='); return `${lhs.replace('.', ' ')} set to ${val}`; }
  return c;
};
const MODEWORDS = { CAP: 'µF', VAC: 'V~', VDC: 'V⎓', OHM: 'Ω', LOZ: 'LoZ V~', MEG: 'Megger', CLAMP: 'Clamp', ROT: 'Rotation', INSPECT: 'Inspect', TUG: 'Tug test' };

Object.assign(App, {
  /* ---------- measurement helpers shared with the expert path ---------- */
  measure(sim, mode, a, b) {
    const fmtV = (v) => { const x = Math.abs(v); return x < 0.02 ? '0.00' : x >= 100 ? v.toFixed(1) : x >= 10 ? v.toFixed(2) : v.toFixed(3); };
    if (mode === 'VAC') return fmtV(sim.vac(a, b)) + ' V~';
    if (mode === 'VDC') { const v = sim.vdc(a, b); if (Math.abs(v) >= 0.0002 && Math.abs(v) < 0.2) return (v * 1000).toFixed(2) + ' mV⎓'; return fmtV(v) + ' V⎓'; }
    if (mode === 'LOZ') return fmtV(sim.vacLoaded(a, b, 3000)) + ' V~';
    const live = sim.vac(a, b) > 1.5 || Math.abs(sim.vdc(a, b)) > 1.5;
    if (live) return 'VOLT ⚠';
    if (mode === 'CAP') { const uf = this.capBetween(sim, a, b); return uf === null ? 'OL' : uf.toFixed(1) + ' µF'; }
    const r = sim.ohms(a, b);
    if (mode === 'MEG') return !isFinite(r) || r > 2e9 ? '>2000 MΩ' : (r / 1e6).toFixed(2) + ' MΩ';
    if (!isFinite(r) || r > 40e6) return 'OL';
    const rr = r + 0.15;
    return rr < 1000 ? rr.toFixed(rr < 100 ? 2 : 1) + ' Ω' : rr < 1e6 ? (rr / 1000).toFixed(2) + ' kΩ' : (rr / 1e6).toFixed(2) + ' MΩ';
  },
  rotText(sim, terms) {
    const ph = terms.map(t => sim.phasor(t));
    const d = (p, q) => [p[0] - q[0], p[1] - q[1]], mag = (v) => Math.hypot(v[0], v[1]);
    const v12 = d(ph[0], ph[1]), v23 = d(ph[1], ph[2]), v31 = d(ph[2], ph[0]);
    if (![v12, v23, v31].every(v => mag(v) > 60)) return 'PHASE MISSING';
    const a = (Math.atan2(v12[1], v12[0]) - Math.atan2(v23[1], v23[0]) + 4 * Math.PI) % (2 * Math.PI);
    return a < Math.PI ? '1-2-3 CW' : '3-2-1 CCW';
  },
  parseStep(str) {
    const p = str.split('|');
    if (p.length === 4) return { mode: p[0], a: p[1], b: '', conds: p[2], why: p[3] };
    return { mode: p[0], a: p[1], b: p[2], conds: p[3], why: p[4] };
  },
  expertSim(sc, conds) {
    const def = MACHINES[sc.machine]();
    const s = new Sim(def);
    sc.setup(s);
    for (let i = 0; i < 10; i++) s.step(0.1);
    if (sc.after) { sc.after(s); for (let i = 0; i < 3; i++) s.step(0.1); }
    const st = (n) => { for (let i = 0; i < n; i++) s.step(0.1); };
    let settle = 15;
    for (const c of conds) {
      const [k, v] = c.split(':');
      if (k === 'off') { s.c.DS.on = false; st(2); }
      else if (k === 'resetol') { s.c.OL.tripped = false; s.c.OL.heat = 0; }
      else if (k === 'vfdreset') { s.c.VFD.fault = null; }
      else if (k === 'reset') { s.c.RESET.pressed = true; st(2); s.c.RESET.pressed = false; st(2); }
      else if (k === 'wait') { settle = Math.max(settle, +v * 10); }
      else if (k === 'run') {
        if (def.startPB && def.startPB.length) { const b = s.c[def.startPB[0]]; b.pressed = true; st(3); b.pressed = false; st(8); }
        else if (s.c.HOA) { s.c.HOA.pos = 0; st(5); }
        else if (s.c.SEL) { s.c.SEL.pos = 1; settle = 30; }
      }
      else if (k === 'hold') s.c[v].pressed = true;
      else if (k === 'manual') s.c[v].manual = true;
      else if (k === 'sel') { const [id, pos] = v.split('='); s.c[id].pos = +pos; settle = 30; }
      else if (k === 'box') s.c.CONV.box = 0.85;
      else if (k === 'estop') s.c.ES.pressed = true;
      else if (k === 'set') { const [lhs, val] = v.split('='); const [id, prop] = lhs.split('.'); s.c[id][prop] = isNaN(+val) ? val : +val; settle = Math.max(settle, 40); }
    }
    st(settle);
    return s;
  },
  computeExpert(sc) {
    const steps = (sc.expert || EXPERT[sc.id] || []).map(x => this.parseStep(x));
    for (const st of steps) {
      const conds = st.conds ? st.conds.split(',') : [];
      st.condText = conds.map(c => CONDWORDS(c)).join(', ');
      try {
        const s = this.expertSim(sc, conds);
        if (['VAC', 'VDC', 'OHM', 'LOZ', 'MEG', 'CAP'].includes(st.mode)) st.reading = this.measure(s, st.mode, st.a, st.b);
        else if (st.mode === 'CLAMP') { st.reading = this.fmtAmps(this.clampAmps(s, st.a)) + ' A'; }
        else if (st.mode === 'ROT') st.reading = this.rotText(s, st.a.split(','));
        else if (st.mode === 'INSPECT') st.reading = '';
        else if (st.mode === 'TUG') st.reading = '';
      } catch (e) { st.reading = '?'; }
    }
    return steps;
  },
  nodeKey(t) {
    if (!t) return t;
    if (t.startsWith('GND.')) return 'GND';
    const w = this.wireAt[t];
    return w !== undefined ? 'w' + w : t;
  },
  userDid(st) {
    const k = (x) => this.nodeKey(x);
    if (['VAC', 'VDC', 'OHM', 'LOZ', 'MEG', 'CAP'].includes(st.mode)) {
      const fam = (m) => (m === 'LOZ' ? 'VAC' : m);
      return (this.readings || []).some(r => fam(r.mode) === fam(st.mode) &&
        ((k(r.a) === k(st.a) && k(r.b) === k(st.b)) || (k(r.a) === k(st.b) && k(r.b) === k(st.a))));
    }
    if (st.mode === 'CLAMP') return this.did.clamp.has(this.wireAt[st.a]);
    if (st.mode === 'ROT') return this.did.rot.some(set => st.a.split(',').every(t => set.includes(k(t))));
    if (st.mode === 'INSPECT') return this.did.inspect.has(st.a);
    if (st.mode === 'TUG') return this.did.tug.has(st.a);
    return false;
  },
  stepLabel(st) {
    const n = (t) => this.shortTerm(t);
    if (['VAC', 'VDC', 'OHM', 'LOZ', 'MEG', 'CAP'].includes(st.mode)) return `<b>${MODEWORDS[st.mode]}</b> ${n(st.a)} → ${n(st.b)}`;
    if (st.mode === 'CLAMP') return `<b>Clamp</b> wire ${this.wireAt[st.a]}`;
    if (st.mode === 'ROT') return `<b>Rotation</b> ${st.a.split(',').map(n).join(' / ')}`;
    if (st.mode === 'INSPECT') { const c = this.sim.c[st.a]; return `<b>Inspect</b> ${c ? (c.label || c.legend || c.id) : st.a}`; }
    if (st.mode === 'TUG') return `<b>Tug test</b> ${n(st.a)}`;
    return st.mode;
  },
  expertHTML(steps) {
    if (!steps.length) return '';
    const done = steps.filter(s => this.userDid(s)).length;
    return `<h3>How an expert would find it <span class="small">(you matched ${done}/${steps.length})</span></h3>
      <table class="xp">${steps.map((s, i) => `<tr class="${this.userDid(s) ? 'did' : ''}"><td class="xn">${i + 1}</td>
        <td>${this.stepLabel(s)}${s.condText ? `<div class="small">${s.condText}</div>` : ''}<div class="why">${s.why}</div></td>
        <td class="xr">${s.reading || ''}</td><td>${this.userDid(s) ? '✔' : ''}</td></tr>`).join('')}</table>
      <button class="btn small" id="m-xp">👁 Show the expert path on the panel</button>`;
  },
  showExpertOnPanel(steps, back) {
    $('#modal').style.display = 'none';
    this.showTab('scene');
    const g = this.gProbe; g.innerHTML = '';
    const center = (id) => { const c = this.sim.c[id]; const T = TYPES[c.type]; const z = T.size(c); return { x: c.x + z.w / 2, y: c.y + z.h / 2 }; };
    const badge = (x, y, n) => { el('circle', { cx: x, cy: y, r: 12, fill: '#7c4dff', stroke: '#fff', 'stroke-width': 2 }, g); txt(g, x, y + 4.5, String(n), 'probe-lbl'); };
    steps.forEach((st, i) => {
      const n = i + 1;
      const P = (t) => this.termPos[t];
      if (['VAC', 'VDC', 'OHM', 'LOZ', 'MEG', 'CAP'].includes(st.mode) && P(st.a) && P(st.b)) {
        el('line', { x1: P(st.a).x, y1: P(st.a).y, x2: P(st.b).x, y2: P(st.b).y, stroke: '#7c4dff', 'stroke-width': 3, 'stroke-dasharray': '7 5', opacity: 0.85 }, g);
        for (const t of [st.a, st.b]) el('circle', { cx: P(t).x, cy: P(t).y, r: 10, fill: 'none', stroke: '#7c4dff', 'stroke-width': 3 }, g);
        badge(P(st.a).x + 16, P(st.a).y - 16, n);
      } else if ((st.mode === 'CLAMP' || st.mode === 'TUG') && P(st.a)) {
        el('circle', { cx: P(st.a).x, cy: P(st.a).y, r: 13, fill: 'none', stroke: '#7c4dff', 'stroke-width': 3 }, g);
        badge(P(st.a).x + 16, P(st.a).y - 16, n);
      } else if (st.mode === 'ROT') {
        st.a.split(',').forEach(t => P(t) && el('circle', { cx: P(t).x, cy: P(t).y, r: 12, fill: 'none', stroke: '#7c4dff', 'stroke-width': 3 }, g));
        const p0 = P(st.a.split(',')[0]); if (p0) badge(p0.x - 18, p0.y - 16, n);
      } else if (st.mode === 'INSPECT' && this.sim.c[st.a]) { const c = center(st.a); badge(c.x, c.y, n); }
    });
    $('#note').innerHTML = `<b>Expert path</b><ol class="xp-list">${steps.map(s => `<li>${this.stepLabel(s)} — ${s.reading ? `<b>${s.reading}</b>. ` : ''}${s.why}${s.condText ? ` <i>(${s.condText})</i>` : ''}</li>`).join('')}</ol>
      <button class="btn small" id="xp-back">← Back to results</button>`;
    $('#xp-back').onclick = back;
  },

  /* ---------- arc flash label & PPE ---------- */
  drawArcLabel(g) {
    const lg = el('g', { class: 'clickable', transform: `translate(${(this.def.arcPos || [722, 770]).join(',')})` }, g);
    el('rect', { width: 186, height: 112, rx: 3, fill: '#fff', stroke: '#e65100', 'stroke-width': 3 }, lg);
    el('rect', { width: 186, height: 22, fill: '#ff6d00' }, lg);
    txt(lg, 93, 15, '⚠ WARNING', 'arc-h');
    const lines = ['Arc Flash and Shock Hazard', 'Nominal voltage: 480 VAC', 'Incident energy: 4.8 cal/cm²', 'Arc flash boundary: 36 in', 'PPE CATEGORY 2', 'Glove class 00 · Limited appr. 42 in'];
    lines.forEach((l, i) => txt(lg, 93, 36 + i * 13, l, i === 4 ? 'arc-b' : 'arc-t'));
    lg.addEventListener('click', (e) => { e.stopPropagation(); this.say('<b>Arc flash label:</b> 480 VAC, incident energy 4.8 cal/cm² at 18 in, arc flash boundary 36 in, <b>PPE Category 2</b>, voltage-rated gloves Class 00, limited approach 42 in, restricted approach 12 in.'); });
  },
  PPE_ITEMS: [
    { id: 'ar', t: 'Arc-rated long-sleeve shirt & pants (≥ 8 cal/cm²)', ok: true },
    { id: 'shield', t: 'Arc-rated face shield + balaclava (or arc hood)', ok: true },
    { id: 'glasses', t: 'Safety glasses', ok: true },
    { id: 'ears', t: 'Hearing protection (ear canal inserts)', ok: true },
    { id: 'gloves', t: 'Class 00 rubber voltage-rated gloves with leather protectors', ok: true },
    { id: 'hat', t: 'Hard hat (Class E)', ok: true },
    { id: 'boots', t: 'Leather work boots', ok: true },
    { id: 'poly', t: 'Polyester/nylon T-shirt under the AR clothing', ok: false, why: 'synthetics melt into your skin in an arc flash' },
    { id: 'jewel', t: 'Keep my wristwatch and ring on', ok: false, why: 'metal jewelry conducts and holds heat' },
    { id: 'bare', t: 'Rubber gloves WITHOUT leather protectors', ok: false, why: 'rubber gloves need leather protectors against cuts and punctures' },
  ],
  ppeBriefing(then) {
    const last = store.get('ppe', null);
    const items = this.PPE_ITEMS.slice().sort((a, b) => (a.id > b.id ? 1 : -1));
    $('#modal').innerHTML = `<div class="modal-card"><h2>🦺 Job briefing — dress for the panel</h2>
      <p class="small">You're about to troubleshoot inside an energized 480 V panel. Read the arc flash label on the panel door (it's also on the bottom-right of the panel view):</p>
      <div class="arc-card"><b>⚠ WARNING — Arc Flash and Shock Hazard</b><br>480 VAC · Incident energy 4.8 cal/cm² @ 18 in · Arc flash boundary 36 in<br><b>PPE Category 2</b> · Glove class 00 · Limited approach 42 in · Restricted 12 in</div>
      <h3>1 · PPE category</h3><div class="ppe-cat">${[0, 1, 2, 3, 4].map(n => `<label><input type="radio" name="ppecat" value="${n}" ${last && last.cat == n ? 'checked' : ''}> Cat ${n}</label>`).join('')}</div>
      <h3>2 · What are you wearing?</h3><div class="ppe-list">${items.map(i => `<label><input type="checkbox" data-ppe="${i.id}" ${last && last.items.includes(i.id) ? 'checked' : ''}> ${i.t}</label>`).join('')}</div>
      <div class="modal-btns"><button class="btn" id="ppe-skip">Skip PPE (−150)</button><button class="btn primary" id="ppe-go">Suit up & start</button></div></div>`;
    $('#modal').style.display = 'flex';
    $('#ppe-skip').onclick = () => { this.stats.ppe = { pen: 150, notes: ['Worked in an energized panel with no PPE'] }; $('#modal').style.display = 'none'; this.addLog('⚠ Skipped PPE', 'bad'); then && then(); };
    $('#ppe-go').onclick = () => {
      const cat = +((document.querySelector('[name=ppecat]:checked') || {}).value || -1);
      const chosen = [...document.querySelectorAll('[data-ppe]:checked')].map(i => i.dataset.ppe);
      store.set('ppe', { cat, items: chosen });
      const notes = []; let pen = 0;
      if (cat !== 2) { pen += 50; notes.push(cat < 0 ? 'No PPE category selected — read the label: Cat 2' : cat < 2 ? `PPE Cat ${cat} is not enough for the label (Cat 2)` : `Cat ${cat} is more than the label requires (Cat 2) — heavier gear slows you down and adds heat stress`); }
      for (const i of this.PPE_ITEMS) {
        if (i.ok && !chosen.includes(i.id)) { pen += 20; notes.push(`Missing: ${i.t}`); }
        if (!i.ok && chosen.includes(i.id)) { pen += 20; notes.push(`Wrong: ${i.t} — ${i.why}`); }
      }
      if (cat > 2 && pen === 50) pen = 20;
      pen = Math.min(150, pen);
      this.stats.ppe = { pen, notes };
      $('#modal').style.display = 'none';
      this.addLog(pen ? `🦺 PPE check: ${notes.length} issue(s)` : '🦺 PPE correct for Category 2', pen ? 'bad' : 'good');
      this.say(pen ? `<b>PPE check:</b><br>• ${notes.join('<br>• ')}` : '<b>PPE check:</b> correct — Category 2 arc-rated clothing, face shield + balaclava, glasses, hearing protection, Class 00 gloves with leather protectors, hard hat and leather boots.');
      then && then();
    };
  },

  /* ---------- LOTO checklist ---------- */
  LOTO_ITEMS: [
    { id: 'notify', t: 'Notify the operator and everyone affected that the machine is being locked out', ok: true },
    { id: 'stop', t: 'Stop the machine with its normal stop control', ok: true },
    { id: 'off', t: 'Turn the disconnect OFF', ok: true },
    { id: 'lock', t: 'Apply MY personal lock and tag to the disconnect', ok: true },
    { id: 'stored', t: 'Check for and release/block stored energy (capacitors, springs, air, gravity)', ok: true },
    { id: 'try', t: 'Try to start the machine (try-out) to confirm it won\'t run', ok: true },
    { id: 'test', t: 'Test for absence of voltage with a meter proven on a known live source (live-dead-live)', ok: true },
    { id: 'fuse', t: 'Pull the control fuse instead of using a lock', ok: false, why: 'pulling a fuse is not an energy-isolating device and anyone can put it back' },
    { id: 'borrow', t: 'Borrow the lock that\'s already hanging on the disconnect', ok: false, why: 'every worker uses their own lock — only the person who applied a lock removes it' },
    { id: 'key', t: 'Leave the key in the lock in case someone needs to restart', ok: false, why: 'the key stays with you, or the lock protects nobody' },
  ],
  lotoChecklist(c) {
    if (this.stats.lotoDone) { c.locked = true; this.afterLock(); return; }
    const items = this.LOTO_ITEMS.slice().sort((a, b) => (a.t > b.t ? 1 : -1));
    $('#modal').innerHTML = `<div class="modal-card"><h2>🔒 Lockout / tagout</h2><p class="small">Check every step you are doing for this lockout (and nothing you shouldn't).</p>
      <div class="ppe-list">${items.map(i => `<label><input type="checkbox" data-loto="${i.id}"> ${i.t}</label>`).join('')}</div>
      <div class="modal-btns"><button class="btn" id="loto-x">Cancel</button><button class="btn primary" id="loto-go">Apply lock & tag</button></div></div>`;
    $('#modal').style.display = 'flex';
    $('#loto-x').onclick = () => { $('#modal').style.display = 'none'; };
    $('#loto-go').onclick = () => {
      const ch = [...document.querySelectorAll('[data-loto]:checked')].map(i => i.dataset.loto);
      const notes = []; let pen = 0;
      for (const i of this.LOTO_ITEMS) {
        if (i.ok && !ch.includes(i.id)) { pen += 10; notes.push(`Missed: ${i.t}`); }
        if (!i.ok && ch.includes(i.id)) { pen += 25; notes.push(`Wrong: ${i.t} — ${i.why}`); }
      }
      this.stats.loto = { pen: Math.min(100, pen), notes };
      this.stats.lotoDone = true;
      $('#modal').style.display = 'none';
      c.locked = true;
      this.afterLock(notes);
    };
  },
});
