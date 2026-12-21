'use strict';
/* Job modes: double trouble (compound faults), scenario builder, breakdown shift, operator interview,
   repair report (root-cause write-up), print-reading drills, progress backup */
const SC = (id) => SCENARIOS.find(s => s.id === id);
const pickR = (a) => a[Math.floor(Math.random() * a.length)];

/* ---------- root-cause categories ---------- */
const CAUSES = {
  loose: 'Loose or open connection',
  conn: 'Overheating or intermittent connection',
  short: 'Short circuit or ground fault in the wiring',
  insul: 'Insulation breakdown or moisture',
  part: 'Failed component (internal open, short, weld or wear-out)',
  setting: 'Wrong setting, parameter or wrong part installed',
  wiring: 'Wiring or installation error',
  mech: 'Mechanical or process problem',
};
const ACTIONS = {
  replace: 'Replaced the failed part',
  wire: 'Re-terminated or repaired the wiring',
  set: 'Corrected the setting, parameter or part rating',
  adjust: 'Cleaned, adjusted, realigned or cleared the machine',
};
const CAUSE_ACTIONS = { loose: ['wire'], conn: ['wire'], short: ['wire'], insul: ['replace', 'wire'], part: ['replace'], setting: ['set', 'replace'], wiring: ['wire', 'set'], mech: ['adjust', 'replace'] };
function faultInfo(f) {
  let m;
  if ((m = /^loose:(.+)$/.exec(f))) return { cat: 'loose', comp: m[1].split('.')[0] };
  if ((m = /^short:(.+)$/.exec(f))) return { cat: 'short', comp: m[1].split('.')[0] };
  if ((m = /^leak:(.+)$/.exec(f))) return { cat: 'insul', comp: m[1].split('.')[0] };
  if ((m = /^(intermittent|hot connection):(.+)$/.exec(f))) return { cat: 'conn', comp: m[2].split('.')[0] };
  if ((m = /^bridge:([^-]+)-/.exec(f))) return { cat: 'short', comp: m[1].split('.')[0] };
  if (f === 'leads swapped') return { cat: 'wiring', comp: 'MTR' };
  const [id, k] = f.split(':');
  if (typeof ROOT !== 'undefined' && ROOT[k]) return { cat: ROOT[k].cat, comp: id };
  if (/^(param_|cfg_|lowSetting|badSet|highSp|span|tap600|darkOn|lowSens|wrongRating|wrongCoil|npn|setpoint|wrongType|addr|ipDup|baud|tcType|scale|modeWrong|wrongSize|lowSet|subnet|hmiDup|leftOff|selOff|tdne|tden|sense1|govern|inhibit|portOff|ip|mask|rpi|keying|cmdSrc|refSrc|progMode|hmiIp|inType|offset|hlSet|cycle|rtdType|keyProg|forced|noProg|fw$|majorFlt|name$|dhcp|telegram|commLoss|params$|dupCam|zero$|limit$)/.test(k)) return { cat: 'setting', comp: id };
  if (/^(reversed|swapAB|lowV|noShield|bypass|wrongTerm|crossed|noTerm|phaseSwap|unplugged|wrongPort|present|routing|copper|tooLong|safe$|cable$)/.test(k)) return { cat: 'wiring', comp: id };
  if (/^(wet|gnd)/.test(k)) return { cat: 'insul', comp: id };
  if (/^(jam|slip|misalign|marginal|gap|dirty|stuckDown|stuckUp|rag|bent|coupling|paddle|foam|echo|mechJam|bearing|hot$|fan$|low$|closed|slack|surge|clog|ice|dirtyCoil|filter|beltLoose|leakAir|drainStuck|fuel|airLock|lowRef|blocked|lowCharge|lowFuel|coolant|chkValve|intake|reliefLow|senseLine|plantLeak|cooler|probeDepth|afsTube|belt|inletBlocked|routing|loop|tooLong|lowTank|steamOff|drum|spray|binOut|balance|trayJam|guardOpen|debris|touch|plow|lowGlue)/.test(k)) return { cat: 'mech', comp: id };
  return { cat: 'part', comp: id };
}

/* ---------- compound faults ("double trouble") ---------- */
const _faultCache = {};
function scFaults(sc) {
  if (_faultCache[sc.id]) return _faultCache[sc.id];
  const s = new Sim(MACHINES[sc.machine]());
  sc.setup(s); for (let i = 0; i < 10; i++) s.step(0.1);
  if (sc.after) { sc.after(s); for (let i = 0; i < 3; i++) s.step(0.1); }
  return (_faultCache[sc.id] = s.activeFaults());
}
function makeCombo(ids, wo) {
  const scs = ids.map(SC);
  const lvOrder = LEVELS.map(l => l.id);
  const level = scs.map(s => s.level).sort((a, b) => lvOrder.indexOf(b) - lvOrder.indexOf(a))[0];
  const hints = [];
  for (let i = 0; i < 4; i++) for (const s of scs) if (s.hints[i]) hints.push(s.hints[i]);
  return {
    id: 'combo:' + ids.join('+'), combo: ids, level, machine: scs[0].machine,
    title: scs.length > 1 ? `Double trouble: ${scs.map(s => s.title).join(' + ')}` : scs[0].title,
    wo: wo || (scs[0].wo + (scs.length > 1 ? ` Maintenance log note: this machine has had more than one problem reported this week — make sure it's really fixed before you leave.` : '')),
    setup: (s) => scs.forEach(x => x.setup(s)),
    after: scs.some(x => x.after) ? (s) => scs.forEach(x => x.after && x.after(s)) : null,
    hints: hints.slice(0, 5),
    explain: scs.map((s, i) => `<b>Fault ${i + 1} — ${s.title}:</b> ${s.explain}`).join('<br><br>'),
    expert: scs.flatMap(s => EXPERT[s.id] || []).slice(0, 10),
  };
}
function comboOK(ids) {
  const scs = ids.map(SC);
  if (scs.some(s => !s) || new Set(scs.map(s => s.machine)).size !== 1 || new Set(ids).size !== ids.length) return false;
  const each = scs.map(scFaults);
  if (each.some(f => !f.length)) return false;
  const union = new Set(each.flat());
  if (union.size !== each.reduce((a, f) => a + f.length, 0)) return false;
  // shared components make the faults interfere (e.g. two faults in one contactor)
  const comps = each.map(f => new Set(f.map(x => faultInfo(x).comp)));
  for (const c of comps[0]) if (comps.slice(1).some(s => s.has(c))) return false;
  const all = scFaults(makeCombo(ids));
  return [...union].every(f => all.includes(f));
}

/* ---------- breakdown shift ---------- */
const DOWNTIME_RATE = { A: 150, B: 220, C: 150, D: 300, E: 260, F: 200, G: 280, H: 240, I: 200, J: 320, R: 400, S: 250, T: 350, U: 400, V: 380, W: 300, X: 320 };

Object.assign(App, {
  startCombo(ids, opts) {
    const sc = makeCombo(ids, opts && opts.wo);
    this.start(sc.id, !!(opts && opts.hide), Object.assign({ sc, label: '🧩 Double trouble', color: '#6a1b9a' }, opts || {}));
  },
  randomCombo() {
    const machines = Track.machines();
    for (let n = 0; n < 80; n++) {
      const m = pickR(machines);
      const pool = Track.scenarios().filter(s => s.machine === m);
      const a = pickR(pool), b = pickR(pool);
      if (a !== b && comboOK([a.id, b.id])) return [a.id, b.id];
    }
    return null;
  },
  startShift() {
    const ids = [], ms = new Set();
    let guard = 0;
    const pool = Track.scenarios(), need = Math.min(3, Track.machines().length);
    while (ids.length < 3 && guard++ < 400) { const s = pickR(pool); if (need < 3 && !ids.includes(s.id) && ms.size >= need) { ids.push(s.id); continue; } if (!ms.has(s.machine)) { ms.add(s.machine); ids.push(s.id); } }
    this.shiftState = { ids, i: 0, res: [] };
    this.nextCall();
  },
  nextCall() {
    const sh = this.shiftState;
    this.start(sh.ids[sh.i], true, { shift: true, label: `🚨 Breakdown call ${sh.i + 1}/3`, color: '#d50000' });
  },
  onStart(opts) {
    const drill = !!opts.drill;
    $('#btn-hint').hidden = drill; $('#btn-op').hidden = drill || this.tutorial; $('#btn-complete').hidden = drill;
    $('#drill').hidden = !drill;
    document.body.classList.toggle('drill', drill);
    if (!drill) this.drill = null;
    this.opAsked = new Set();
    if (!opts.shift) this.shiftState = null;
    if (opts.shift && this.shiftState) {
      const r = DOWNTIME_RATE[this.def.id] || 200;
      this.addLog(`🚨 Breakdown call ${this.shiftState.i + 1} of 3 — this line loses about $${r} for every minute it's down`, 'bad');
    }
  },
  afterComplete(r) {
    if (!(this.opts && this.opts.shift && this.shiftState)) return;
    const sh = this.shiftState;
    const rate = DOWNTIME_RATE[this.def.id] || 200;
    const down = r.time / 60 + (r.fixed ? 0 : 30);
    sh.res[sh.i] = { title: this.sc.title, machine: this.def.name, fixed: r.fixed, score: r.score, time: r.time, parts: r.parts, cost: Math.round(down * rate) };
    const last = sh.i >= sh.ids.length - 1;
    const rt = $('#m-retry'), mm = $('#m-menu');
    rt.textContent = last ? '📋 Shift report' : '▶ Next breakdown call';
    rt.onclick = () => { $('#modal').style.display = 'none'; if (last) this.shiftReport(); else { sh.i++; this.nextCall(); } };
    mm.textContent = 'Quit the shift';
    const p = document.createElement('p'); p.className = 'small';
    p.innerHTML = `🚨 Downtime on this call: <b>${fmtTime(r.time)}</b>${r.fixed ? '' : ' + 30 min while another tech is called in'} × $${rate}/min = <b>$${sh.res[sh.i].cost.toLocaleString()}</b>`;
    rt.parentElement.before(p);
  },
  shiftReport() {
    const sh = this.shiftState; const R = sh.res;
    const down = R.reduce((a, x) => a + x.cost, 0), parts = R.reduce((a, x) => a + x.parts, 0);
    const avg = Math.round(R.reduce((a, x) => a + x.score, 0) / R.length);
    const fixed = R.filter(x => x.fixed).length;
    const grade = fixed < 3 ? 'Needs another tech' : avg >= 900 ? 'Top hand 🏆' : avg >= 750 ? 'Solid shift' : 'Got it done';
    store.set('shifts', store.get('shifts', []).concat([{ at: Date.now(), avg, fixed, cost: down + parts }]).slice(-50));
    $('#modal').innerHTML = `<div class="modal-card"><h2>📋 End-of-shift report</h2>
      <div class="score">${grade}</div>
      <table class="pen">${R.map((x, i) => `<tr><td>Call ${i + 1}: ${x.machine}<div class="small">${x.title}</div></td><td>${x.fixed ? '✔ ' + x.score : '✘'}<div class="small">${fmtTime(x.time)} · $${x.cost.toLocaleString()}</div></td></tr>`).join('')}</table>
      <p>Calls fixed: <b>${fixed}/3</b> · Average score: <b>${avg}</b></p>
      <p>Downtime cost: <b>$${down.toLocaleString()}</b> · Parts: <b>$${parts.toLocaleString()}</b> · Shift total: <b>$${(down + parts).toLocaleString()}</b></p>
      <p class="small">Fast, safe, first-time-right fixes keep the downtime bill low. Swapping good parts costs twice — once for the part, once for the time.</p>
      <div class="modal-btns"><button class="btn" id="sh-again">Work another shift</button><button class="btn primary" id="sh-menu">Back to menu</button></div></div>`;
    $('#modal').style.display = 'flex';
    $('#sh-again').onclick = () => { $('#modal').style.display = 'none'; this.startShift(); };
    $('#sh-menu').onclick = () => { $('#modal').style.display = 'none'; this.shiftState = null; this.showMenu(); };
  },

  /* ---------- operator interview ---------- */
  opAnswer(q) {
    const sc = this.sc, F = this.initFaults || [], s = this.sim;
    const info = F.map(faultInfo);
    const has = (re) => F.some(f => re.test(f));
    const cat = (c) => info.some(x => x.cat === c);
    const h = hashStr(sc.id + q);
    const mtr = s.c[this.def.motor];
    const strip = (t) => t.replace(/^[^"]*"|"[^"]*$/g, '');
    if (sc.op && sc.op[q]) return sc.op[q];
    if (q === 'what') return `"${strip(sc.wo)}" — that's about all I know. I just run the machine.`;
    if (q === 'when') {
      if (F.some(f => /^intermittent:/.test(f)) && !has(/heat/)) return 'It\'s been on and off all week. It\'ll run fine for a while, then just quits for a second or two, then it\'s back like nothing happened.';
      if (cat('conn')) return 'It runs fine first thing in the morning. It\'s after it\'s been running a while — when things warm up — that it acts up.';
      if (cat('insul')) return 'Right after the wash-down last night. We had water everywhere.';
      return h % 2 ? 'Just this shift. It was fine when second shift handed it over.' : 'It quit about an hour ago, right in the middle of a run.';
    }
    if (q === 'change') {
      if (cat('setting') || cat('wiring') || has(/wrongRating|wrongCoil/)) return 'Now that you mention it — somebody from maintenance was in here yesterday swapping something out and messing with the settings. It hasn\'t been right since.';
      if (h % 3 === 0) return 'The night shift guy said he "tweaked something," but he says that every time. Probably nothing.';
      return 'Nothing that I know of. Nobody\'s touched it that I\'ve seen.';
    }
    if (q === 'sense') {
      if (has(/:blown/)) return 'There was a pop from the panel right before it died.';
      if (has(/coilShort/)) return 'There was a burning smell — like hot varnish — out of the cabinet.';
      if (has(/bearing/)) return 'The motor\'s been squealing for a few days, and it gets really hot.';
      if (has(/:jam|mechJam/)) return 'I heard grinding and then everything stopped.';
      if (cat('conn')) return 'The panel smells hot, kind of like burnt plastic, when it\'s been running.';
      if (mtr && mtr.state === 'hum') return 'When I hit start the motor just growls. It doesn\'t turn.';
      if (has(/chatter|lowV|tap600/)) return 'The contactor buzzes. Kind of a rattle.';
      return 'Nothing unusual. It just doesn\'t work.';
    }
    if (q === 'tried') return `I ${this.def.startPB && this.def.startPB.length ? 'hit start a bunch of times' : 'flipped it off and on'}${s.c.OL ? ', and I pushed the reset on the overload a couple of times' : ''}${s.c.RESET ? ', and I pressed reset' : ''}. Didn't help.`;
    if (q === 'guess') {
      const p = info.find(x => x.cat !== 'loose' && x.cat !== 'conn') || info[0];
      const c = p && s.c[p.comp];
      if (c && h % 5 < 2) return `If you ask me, it's the ${c.label || c.legend || c.id}. It's been acting weird lately. (Operators are right sometimes!)`;
      return pickR(['It\'s the PLC. It\'s always the PLC.', 'Honestly I think the motor\'s shot. It\'s old.', 'The last guy said it was a bad fuse. Probably that again.', 'Somebody said it\'s a sensor. There\'s a lot of sensors on this thing.', 'No idea. That\'s why I called you!']);
    }
    return '';
  },
  showOperator() {
    const Q = [['what', 'What exactly happened?'], ['when', 'When did it start? Is it constant or on and off?'], ['change', 'Has anything changed — repairs, parts, settings?'], ['sense', 'Did you hear, see or smell anything?'], ['tried', 'What have you already tried?'], ['guess', 'What do you think is wrong?']];
    $('#modal').innerHTML = `<div class="modal-card"><h2>🗣 Talk to the operator</h2>
      <p class="small">Operators know the machine's habits — but they're not electricians. Some answers are clues, some are guesses. Each question takes a little time (+10 s).</p>
      <div class="op-q">${Q.map(([k, t]) => `<button class="btn ${this.opAsked.has(k) ? 'asked' : ''}" data-q="${k}">${t}</button>`).join('')}</div>
      <div id="op-a" class="op-a"></div>
      <div class="modal-btns"><button class="btn primary" id="op-close">Back to work</button></div></div>`;
    $('#modal').style.display = 'flex';
    document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
      const k = b.dataset.q, a = this.opAnswer(k);
      $('#op-a').innerHTML = `<b>You:</b> ${b.textContent}<br><b>Operator:</b> ${a}`;
      if (!this.opAsked.has(k)) {
        this.opAsked.add(k); this.stats.timePen += 10; b.classList.add('asked');
        const d = document.createElement('div'); d.className = 'hint opnote'; d.innerHTML = `<b>🗣 ${b.textContent}</b> ${a}`;
        $('#hints').appendChild(d);
        this.addLog('Asked the operator: ' + b.textContent);
      }
    });
    $('#op-close').onclick = () => { $('#modal').style.display = 'none'; };
  },

  /* ---------- repair report ---------- */
  needWriteup() {
    if (this.tutorial || (this.opts && this.opts.drill) || this.stats.writeup) return false;
    const pr = this.primaryFaults();
    if (!pr.length) return false;
    if (this.autoWriteup) { this.stats.writeup = { pen: 0, wrong: 0 }; return false; }
    return true;
  },
  primaryFaults() {
    const F = this.initFaults || [];
    const nb = F.filter(f => !/:blown$/.test(f));
    return (nb.length ? nb : F).map(faultInfo);
  },
  showWriteup(done) {
    const pr = this.primaryFaults();
    const s = this.sim;
    const name = (id) => { const c = s.c[id]; if (!c) return id; return c.type === 'tb' ? `${c.label || 'Terminal strip'} (terminal strip)` : (c.label || c.legend || id); };
    const right = [...new Set(pr.map(p => p.comp))];
    const others = s.list.filter(c => !right.includes(c.id) && !['gnd', 'conveyor', 'tank'].includes(c.type)).map(c => c.id);
    const opts = [...right.slice(0, 2)];
    while (opts.length < 4 && others.length) opts.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
    opts.sort(() => Math.random() - 0.5);
    $('#modal').innerHTML = `<div class="modal-card wu"><h2>📝 Repair report</h2>
      <p class="small">Before you close the work order, fill out the repair history. Root cause matters: the next tech reads this. (−40 for each wrong answer)</p>
      <h3>1. Root cause</h3><div class="wu-opts">${Object.entries(CAUSES).map(([k, t]) => `<label><input type="radio" name="wu-cause" value="${k}"> ${t}</label>`).join('')}</div>
      <h3>2. Failed / faulty item</h3><div class="wu-opts">${opts.map(id => `<label><input type="radio" name="wu-comp" value="${id}"> ${name(id)}</label>`).join('')}</div>
      <h3>3. Corrective action</h3><div class="wu-opts">${Object.entries(ACTIONS).map(([k, t]) => `<label><input type="radio" name="wu-act" value="${k}"> ${t}</label>`).join('')}</div>
      <h3>Notes <span class="small">(optional)</span></h3><textarea id="wu-notes" rows="2" placeholder="What you found, readings, what you did..."></textarea>
      <div class="modal-btns"><button class="btn" id="wu-back">Keep working</button><button class="btn primary" id="wu-go">Submit & close work order</button></div></div>`;
    $('#modal').style.display = 'flex';
    $('#wu-back').onclick = () => { $('#modal').style.display = 'none'; };
    $('#wu-go').onclick = () => {
      const v = (n) => { const x = document.querySelector(`input[name="${n}"]:checked`); return x && x.value; };
      const cause = v('wu-cause'), comp = v('wu-comp'), act = v('wu-act');
      if (!cause || !comp || !act) { alert('Answer all three questions.'); return; }
      const okCause = pr.some(p => p.cat === cause), okComp = right.includes(comp), okAct = pr.some(p => (CAUSE_ACTIONS[p.cat] || []).includes(act));
      const wrong = [okCause, okComp, okAct].filter(x => !x).length;
      const rc = pr[0];
      this.stats.writeup = { pen: wrong * 40, wrong, note: `root cause: ${CAUSES[rc.cat]} · ${name(rc.comp)} · ${ACTIONS[CAUSE_ACTIONS[rc.cat][0]]}` };
      const n = $('#wu-notes').value.trim();
      this.addLog(`📝 Repair report filed${n ? ': ' + n.replace(/</g, '&lt;') : ''}`, 'work');
      $('#modal').style.display = 'none';
      done();
    };
  },

  /* ---------- print-reading drills ---------- */
  startDrill(mid) {
    const sc = { id: 'drill-' + mid, level: 'beginner', machine: mid, title: 'Print-reading drill', wo: '', hints: [], explain: '', setup() { } };
    this.start(sc.id, false, { sc, drill: true, label: '📐 Print drill', color: '#00897b' });
  },
  drillQuestions() {
    const def = this.def, s = this.sim;
    const byWire = {};
    for (const w of def.wires) for (const t of [w.a, w.b]) { (byWire[w.n] = byWire[w.n] || new Set()).add(t); }
    const name = (c) => c.type === 'tb' ? 'terminal strip ' + (c.label || c.id) : (c.label || c.legend || c.id);
    const wires = Object.keys(byWire).filter(n => n !== 'GND' && byWire[n].size >= 2 && byWire[n].size <= 6 && [...byWire[n]].every(t => this.termPos[t]));
    const Q = [];
    const used = new Set();
    for (let k = 0; k < 4 && wires.length; k++) {
      const n = pickR(wires.filter(x => !used.has(x)) .length ? wires.filter(x => !used.has(x)) : wires); used.add(n);
      Q.push({ t: 'land', wire: n, terms: [...byWire[n]], text: `Find wire <b>${n}</b> on the print, then click <b>every terminal</b> in the panel, door and field where wire ${n} is landed.` });
    }
    const terms = Object.keys(this.termPos).filter(t => this.wireAt[t] !== undefined && this.sim.c[t.split('.')[0]].type !== 'tb');
    const allW = [...new Set(def.wires.map(w => w.n))];
    for (let k = 0; k < 3; k++) {
      const t = pickR(terms), c = s.c[t.split('.')[0]], ans = this.wireAt[t];
      const opts = [ans]; while (opts.length < 4) { const x = pickR(allW); if (!opts.includes(x)) opts.push(x); }
      opts.sort(() => Math.random() - 0.5);
      Q.push({ t: 'wire', ans, opts, term: t, text: `Using the <b>print</b>: what wire number lands on <b>${name(c)}</b> terminal <b>${t.split('.')[1]}</b>?` });
    }
    // device between two wires
    const pairs = [];
    for (const c of s.list) {
      if (['tb', 'gnd', 'disconnect'].includes(c.type)) continue;
      const ws = [...new Set(TYPES[c.type].terms(c).map(([n]) => this.wireAt[c.id + '.' + n]).filter(x => x !== undefined && x !== 'GND'))];
      for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) {
        const owners = s.list.filter(x => !['tb', 'gnd'].includes(x.type) && TYPES[x.type].terms(x).some(([n]) => this.wireAt[x.id + '.' + n] === ws[i]) && TYPES[x.type].terms(x).some(([n]) => this.wireAt[x.id + '.' + n] === ws[j]));
        if (owners.length === 1) pairs.push({ a: ws[i], b: ws[j], c: c.id });
      }
    }
    for (let k = 0; k < 3 && pairs.length; k++) {
      const p = pairs.splice(Math.floor(Math.random() * pairs.length), 1)[0];
      Q.push({ t: 'dev', ans: p.c, text: `Which device has wire <b>${p.a}</b> on one terminal and wire <b>${p.b}</b> on another? <b>Click it</b> in the panel / field.` });
    }
    return Q.sort(() => Math.random() - 0.5).slice(0, 10);
  },
  startDrillUI() {
    this.drill = { qs: this.drillQuestions(), i: 0, score: 0, sel: new Set(), answered: false };
    this.showTab('prints');
    this.renderDrill();
  },
  renderDrill(fb) {
    const d = this.drill, q = d.qs[d.i];
    const box = $('#drill');
    $('#wo-text').innerHTML = `Print-reading drill — question <b>${d.i + 1}/${d.qs.length}</b> · score <b>${d.score}</b>. Switch between the <b>Prints</b> tab and the <b>Machine &amp; panel</b> tab.`;
    box.innerHTML = `<div class="dq">${q.text}</div>
      ${q.t === 'wire' ? `<div class="dq-opts">${q.opts.map(o => `<button class="btn" data-dopt="${o}" ${d.answered ? 'disabled' : ''}>${o}</button>`).join('')}</div>` : ''}
      ${q.t === 'land' ? `<div class="small">Selected: ${d.sel.size} terminal(s). Click again to unselect.</div><div class="dq-opts"><button class="btn" id="dq-clear" ${d.answered ? 'disabled' : ''}>Clear</button><button class="btn primary" id="dq-check" ${d.answered ? 'disabled' : ''}>Check</button></div>` : ''}
      ${fb ? `<div class="dq-fb ${fb.ok ? 'ok' : 'bad'}">${fb.msg}</div>` : ''}
      ${d.answered ? `<button class="btn primary" id="dq-next">${d.i + 1 < d.qs.length ? 'Next question ▶' : 'Finish drill'}</button>` : ''}`;
    box.querySelectorAll('[data-dopt]').forEach(b => b.onclick = () => this.drillAnswer(b.dataset.dopt === q.ans, `Wire <b>${q.ans}</b> is landed on ${this.shortTerm(q.term)}.`, [q.term]));
    const ck = $('#dq-check'); if (ck) ck.onclick = () => { const ok = q.terms.length === d.sel.size && q.terms.every(t => d.sel.has(t)); this.drillAnswer(ok, `Wire ${q.wire} lands on: ${q.terms.map(t => this.shortTerm(t)).join(', ')}.`, q.terms); };
    const cl = $('#dq-clear'); if (cl) cl.onclick = () => { d.sel.clear(); this.drawProbes(); this.renderDrill(); };
    const nx = $('#dq-next'); if (nx) nx.onclick = () => { d.i++; d.sel.clear(); d.answered = false; d.reveal = null; this.drawProbes(); if (d.i >= d.qs.length) this.endDrill(); else this.renderDrill(); };
  },
  drillAnswer(ok, msg, reveal) {
    const d = this.drill;
    d.answered = true; if (ok) d.score += 100;
    d.reveal = reveal; this.drawProbes();
    if (ok) Sound.beep();
    this.renderDrill({ ok, msg: (ok ? '✔ Correct! ' : '✘ Not quite. ') + msg + (reveal && reveal.length && reveal[0].includes('.') ? ' (shown with purple rings in the panel)' : '') });
  },
  endDrill() {
    const d = this.drill, mid = this.def.id;
    const best = store.get('drills', {});
    if (!best[mid] || best[mid] < d.score) { best[mid] = d.score; store.set('drills', best); }
    this.stop();
    $('#modal').innerHTML = `<div class="modal-card"><h2>📐 Drill complete</h2><div class="score">${d.score} <small>/ ${d.qs.length * 100}</small></div>
      <p>${this.def.name}</p><p class="small">Your best on this machine: ${best[mid]}. Print reading is the most important troubleshooting skill — every reading you take should be planned on the print first.</p>
      <div class="modal-btns"><button class="btn" id="dr-again">Another drill on this machine</button><button class="btn primary" id="dr-menu">Back to menu</button></div></div>`;
    $('#modal').style.display = 'flex';
    $('#dr-again').onclick = () => { $('#modal').style.display = 'none'; this.startDrill(mid); };
    $('#dr-menu').onclick = () => { $('#modal').style.display = 'none'; this.showMenu(); };
  },

  /* ---------- scenario builder ---------- */
  openBuilder() {
    const ms = Track.machines();
    $('#modal').innerHTML = `<div class="modal-card builder"><h2>🧪 Scenario builder</h2>
      <p class="small">Plant up to three faults on one machine, write your own work order, then play it or send the link to a friend. Faults that would fight each other (same part) are blocked.</p>
      <label>Machine <select id="bd-m">${ms.map(m => `<option value="${m}">${MACHINES[m]().name}</option>`).join('')}</select></label>
      <div id="bd-list" class="bd-list"></div>
      <label>Work order the tech will see<textarea id="bd-wo" rows="2" placeholder="Leave blank to use the first fault's work order"></textarea></label>
      <div id="bd-msg" class="small"></div>
      <div class="modal-btns"><button class="btn" id="bd-close">Close</button><button class="btn" id="bd-link">🔗 Copy share link</button><button class="btn primary" id="bd-play">▶ Play it</button></div></div>`;
    $('#modal').style.display = 'flex';
    const list = () => {
      const m = $('#bd-m').value;
      $('#bd-list').innerHTML = SCENARIOS.filter(s => s.machine === m).map(s => `<label><input type="checkbox" value="${s.id}"> <span class="lvl-dot" style="background:${LEVELS.find(l => l.id === s.level).color}"></span>${s.title}</label>`).join('');
      $('#bd-list').querySelectorAll('input').forEach(i => i.onchange = () => {
        const ids = sel();
        if (ids.length > 3) { i.checked = false; $('#bd-msg').textContent = 'Three faults max.'; return; }
        if (ids.length > 1 && !comboOK(ids)) { i.checked = false; $('#bd-msg').textContent = 'Those faults involve the same part or cancel each other out — pick a different one.'; return; }
        $('#bd-msg').textContent = ids.length ? `${ids.length} fault(s) planted.` : '';
      });
    };
    const sel = () => [...$('#bd-list').querySelectorAll('input:checked')].map(i => i.value);
    $('#bd-m').onchange = list; list();
    $('#bd-close').onclick = () => { $('#modal').style.display = 'none'; };
    const link = () => { const ids = sel(); if (!ids.length) return null; const wo = $('#bd-wo').value.trim(); return location.href.split('#')[0] + '#custom=' + ids.join(',') + (wo ? '&wo=' + encodeURIComponent(wo) : ''); };
    $('#bd-link').onclick = () => {
      const l = link(); if (!l) { $('#bd-msg').textContent = 'Pick at least one fault.'; return; }
      (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => { $('#bd-msg').textContent = 'Link copied! Anyone who opens it gets your work order — without the fault names.'; }, () => { $('#bd-msg').innerHTML = `Copy this link: <input value="${l}" style="width:100%">`; });
    };
    $('#bd-play').onclick = () => { const ids = sel(); if (!ids.length) { $('#bd-msg').textContent = 'Pick at least one fault.'; return; } $('#modal').style.display = 'none'; this.startCombo(ids, { wo: $('#bd-wo').value.trim() || undefined, hide: true, label: '🧪 Custom job', color: '#00838f' }); };
  },
  checkHash() {
    const m = /#custom=([^&]+)(?:&wo=(.*))?$/.exec(location.hash);
    if (!m) return;
    const ids = m[1].split(',').filter(SC);
    if (!ids.length || (ids.length > 1 && !comboOK(ids))) return;
    history.replaceState(null, '', location.pathname);
    this.startCombo(ids, { wo: m[2] ? decodeURIComponent(m[2]) : undefined, hide: true, label: '🧪 Shared job', color: '#00838f' });
  },

  /* ---------- progress backup ---------- */
  exportProgress() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('plcts.')) out[k] = localStorage.getItem(k); }
    const blob = new Blob([JSON.stringify({ app: 'plcts', v: 1, at: new Date().toISOString(), data: out }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `troubleshooting-progress-${dayKey()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  importProgress(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const j = JSON.parse(r.result);
        if (j.app !== 'plcts' || !j.data) throw new Error('not a progress file');
        if (!confirm('Replace the progress saved in this browser with the backup?')) return;
        for (const k in j.data) if (k.startsWith('plcts.')) localStorage.setItem(k, j.data[k]);
        this.renderMenu();
        alert('Progress restored.');
      } catch (e) { alert('That file is not a valid progress backup.'); }
    };
    r.readAsText(file);
  },
});

/* ---------- hooks into the game & home page ---------- */
(function () {
  const ot = App.onTerm, cm = App.compMenu, dm = App.drawToolMarks, rm = App.renderMenu, sm = App.showMenu;
  App.onTerm = function (id, e) {
    const d = this.drill;
    if (d) {
      const q = d.qs[d.i];
      if (q && q.t === 'land' && !d.answered) { if (d.sel.has(id)) d.sel.delete(id); else d.sel.add(id); this.drawProbes(); this.renderDrill(); }
      return;
    }
    return ot.call(this, id, e);
  };
  App.compMenu = function (c, e) {
    const d = this.drill;
    if (d) {
      const q = d.qs[d.i];
      if (q && q.t === 'dev' && !d.answered) { const a = this.sim.c[q.ans]; this.drillAnswer(c.id === q.ans, `It's <b>${a.label || a.legend || a.id}</b>.`, [q.ans]); }
      return;
    }
    return cm.call(this, c, e);
  };
  App.drawToolMarks = function (g) {
    dm.call(this, g);
    const d = this.drill;
    if (!d) return;
    for (const id of d.sel) { const p = this.termPos[id]; if (p) el('circle', { cx: p.x, cy: p.y, r: 13, fill: 'none', stroke: '#00e676', 'stroke-width': 4 }, g); }
    for (const id of d.reveal || []) {
      const p = this.termPos[id];
      if (p) el('circle', { cx: p.x, cy: p.y, r: 17, fill: 'none', stroke: '#b388ff', 'stroke-width': 4 }, g);
      else if (this.sim.c[id]) { const c = this.sim.c[id], z = TYPES[c.type].size(c); el('rect', { x: c.x - 8, y: c.y - 8, width: z.w + 16, height: z.h + 16, rx: 8, fill: 'none', stroke: '#b388ff', 'stroke-width': 5 }, g); }
    }
  };
  App.showMenu = function () { this.drill = null; document.body.classList.remove('drill'); return sm.call(this); };
  const tl = App.termLabel;
  App.termLabel = function (id) { const h = tl.call(this, id); return this.drill ? h.replace(/ · wire <b>[^<]*<\/b>/, '') : h; };
  App.renderMenu = function () {
    rm.call(this);
    const q = $('#quick');
    if (!q) return;
    q.insertAdjacentHTML('beforeend', `
      <button class="qp dbl" id="qp-dbl">${ICON('puzzle', 22, 'qi')}<b>Double trouble</b><span>Two faults on one machine. Fixing the obvious one isn't enough.</span></button>
      <button class="qp shf" id="qp-shf">${ICON('siren', 22, 'qi')}<b>Breakdown shift</b><span>Three calls in a row. The clock costs $ per minute of downtime.</span></button>
      <button class="qp drl" id="qp-drl">${ICON('ruler', 22, 'qi')}<b>Print-reading drills</b><span>Find wires and devices from the prints. No faults, just practice.</span></button>
      <button class="qp lrn" id="qp-lrn">${ICON('book', 22, 'qi')}<b>Learn &amp; calculators</b><span>Short theory primers plus Ohm's law, motor amps, 4-20 mA, RTD and more.</span></button>
      <button class="qp bld" id="qp-bld">${ICON('flask', 22, 'qi')}<b>Scenario builder</b><span>Plant your own faults and share the job with a link.</span></button>`);
    $('#qp-dbl').onclick = () => { const ids = this.randomCombo(); if (ids) this.startCombo(ids, { hide: true }); };
    $('#qp-shf').onclick = () => this.startShift();
    $('#qp-drl').onclick = () => {
      const ms = Track.machines();
      const best = store.get('drills', {});
      $('#modal').innerHTML = `<div class="modal-card"><h2>📐 Print-reading drills</h2><p class="small">10 questions: trace wire numbers between the print and the real panel, and identify devices. Pick a machine:</p>
        <div class="drill-pick">${ms.map(m => `<button class="btn" data-dm="${m}">${MACHINES[m]().name}${best[m] !== undefined ? ` <span class="small">best ${best[m]}</span>` : ''}</button>`).join('')}</div>
        <div class="modal-btns"><button class="btn" id="dp-close">Close</button></div></div>`;
      $('#modal').style.display = 'flex';
      document.querySelectorAll('[data-dm]').forEach(b => b.onclick = () => { $('#modal').style.display = 'none'; this.startDrill(b.dataset.dm); });
      $('#dp-close').onclick = () => { $('#modal').style.display = 'none'; };
    };
    $('#qp-lrn').onclick = () => this.openLearn();
    $('#qp-bld').onclick = () => this.openBuilder();
    const pg = $('#progress .cotd-h');
    if (pg) {
      pg.insertAdjacentHTML('beforeend', `<span class="pg-bk"><button class="btn tiny" id="pg-exp" title="Download a backup of your progress">⬇ Backup</button><label class="btn tiny" title="Restore progress from a backup file">⬆ Restore<input type="file" id="pg-imp" accept=".json,application/json" hidden></label></span>`);
      $('#pg-exp').onclick = () => this.exportProgress();
      $('#pg-imp').onchange = (e) => { if (e.target.files[0]) this.importProgress(e.target.files[0]); };
    }
  };
  window.addEventListener('DOMContentLoaded', () => {
    $('#btn-op').onclick = () => App.showOperator();
    setTimeout(() => App.checkHash(), 0);
    window.addEventListener('hashchange', () => App.checkHash());
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { });
  });
})();
