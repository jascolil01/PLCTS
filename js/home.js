'use strict';
/* Home page (quick play, daily challenge, component of the day, progress & badges) and the guided tutorial */
const TOPIC = (sc) => ({ beginner: 'Control circuits', intermediate: 'Control circuits', advanced: '3-phase power & motors', expert: 'PLC & sensors', tough: 'Intermittents & field tools', safety: 'Safety circuits', vfd: 'VFDs', starters: 'Wye-delta & two-speed starters', hvac: 'HVAC/R', air: 'Compressed air', standby: 'Standby power & ATS', network: 'Industrial networks', thermal: 'Thermal probes & temperature control' })[sc.level] ||
  ({ C: 'Reversing starters', D: 'Pumps & level controls', E: 'Safety circuits', F: 'VFDs' })[sc.machine] || 'Other';
const dayKey = (d) => { d = d || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hashStr = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return Math.abs(h); };
const dayNumber = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

const BADGES = [
  { id: 'first', icon: '🔧', name: 'First fix', desc: 'Complete your first work order', test: (j) => j.some(x => x.fixed) },
  { id: 'ten', icon: '🧰', name: 'Journeyman', desc: 'Complete 10 work orders', test: (j) => j.filter(x => x.fixed).length >= 10 },
  { id: 'fifty', icon: '🏭', name: 'Plant veteran', desc: 'Complete 50 work orders', test: (j) => j.filter(x => x.fixed).length >= 50 },
  { id: 'perfect', icon: '💯', name: 'Perfect job', desc: 'Score 1000 on any scenario', test: (j) => j.some(x => x.fixed && x.score >= 1000) },
  { id: 'safe10', icon: '🦺', name: 'Safety first', desc: '10 completed jobs with no safety issues', test: (j) => j.filter(x => x.fixed && !x.safety).length >= 10 },
  { id: 'nohint5', icon: '🧠', name: 'No hints needed', desc: 'Solve 5 jobs without hints', test: (j) => j.filter(x => x.fixed && !x.hints).length >= 5 },
  { id: 'speed', icon: '⚡', name: 'Speed demon', desc: 'Fix a fault in under 2 minutes', test: (j) => j.some(x => x.fixed && x.time < 120) },
  { id: 'saver', icon: '💲', name: 'Parts saver', desc: '10 jobs without replacing a good part', test: (j) => j.filter(x => x.fixed && !x.unneeded).length >= 10 },
  { id: 'daily5', icon: '📅', name: 'Daily regular', desc: 'Complete 5 daily challenges', test: (j) => j.filter(x => x.fixed && x.daily).length >= 5 },
  ...LEVELS.map(l => l.id).map(l => ({
    id: 'lvl_' + l, icon: '🎓', name: `${LEVELS.find(x => x.id === l).name} complete`, desc: `Solve every ${LEVELS.find(x => x.id === l).name} scenario`,
    test: (j, best) => SCENARIOS.filter(s => s.level === l).every(s => best[s.id]),
  })),
  { id: 'ghost', icon: '👻', name: 'Ghostbuster', desc: 'Solve the ghost voltage scenario', test: (j) => j.some(x => x.fixed && x.id === 't4') },
  { id: 'megger', icon: '🔌', name: 'Megger master', desc: 'Solve both insulation scenarios (t5, f4)', test: (j) => ['t5', 'f4'].every(id => j.some(x => x.fixed && x.id === id)) },
];

Object.assign(App, {
  recordJob(job) {
    const jobs = store.get('jobs', []);
    jobs.push(Object.assign({ at: Date.now() }, job));
    store.set('jobs', jobs.slice(-500));
    if (job.daily && job.fixed) {
      const d = store.get('daily', {});
      const k = dayKey();
      if (!d[k] || d[k] < job.score) d[k] = job.score;
      store.set('daily', d);
    }
  },
  dailyScenario() { const pool = SCENARIOS; return pool[hashStr(dayKey()) % pool.length]; },
  renderMenu() {
    const best = store.get('best', {});
    const jobs = store.get('jobs', []);
    // quick play
    const dsc = this.dailyScenario();
    const dLevel = LEVELS.find(l => l.id === dsc.level);
    const dBest = (store.get('daily', {}))[dayKey()];
    $('#quick').innerHTML = `
      <button class="qp tut" id="qp-tut"><span class="qi">🎓</span><b>Start here</b><span>Guided tutorial — learn the tools on a real fault</span></button>
      <button class="qp rnd" id="qp-rnd"><span class="qi">🎲</span><b>Random fault</b><span>Any of ${SCENARIOS.length} faults, any level — no spoilers</span></button>
      <button class="qp day" id="qp-day"><span class="qi">📅</span><b>Daily challenge</b><span>${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })} · <i style="color:${dLevel.color}">${dLevel.name}</i>${dBest ? ` · your best today: ${dBest}` : ''}</span></button>`;
    $('#qp-tut').onclick = () => this.start(null, false, { tutorial: true });
    $('#qp-rnd').onclick = () => { const s = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)]; this.start(s.id, true); };
    $('#qp-day').onclick = () => this.start(dsc.id, true, { daily: true });
    this.renderCotd(dayNumber());
    this.renderProgress(jobs, best);
    // level cards
    const wrap = $('#levels');
    wrap.innerHTML = '';
    for (const L of LEVELS) {
      const scs = SCENARIOS.filter(s => s.level === L.id);
      const solved = scs.filter(s => best[s.id]).length;
      const card = document.createElement('div');
      card.className = 'level';
      card.style.setProperty('--lc', L.color);
      card.innerHTML = `<div class="lv-h"><h3>${L.name}</h3><span class="lv-m">${solved}/${scs.length} solved</span></div>
        <div class="lv-bar"><i style="width:${(100 * solved / scs.length).toFixed(0)}%"></i></div>
        <p>${L.blurb}</p>
        <button class="btn primary rnd">🎲 Random ${L.name.toLowerCase()} fault</button>
        <ul>${scs.map(s => `<li><button class="sc" data-id="${s.id}"><span>${s.title}</span>${best[s.id] ? `<span class="best">${'★'.repeat(best[s.id].stars)} ${best[s.id].score}</span>` : '<span class="best new">new</span>'}</button></li>`).join('')}</ul>`;
      card.querySelector('.rnd').onclick = () => { const s = scs[Math.floor(Math.random() * scs.length)]; this.start(s.id, true); };
      card.querySelectorAll('.sc').forEach(b => b.onclick = () => this.start(b.dataset.id, false));
      wrap.appendChild(card);
    }
  },
  renderCotd(idx) {
    const n = COMPONENTS.length;
    this.cotdIdx = ((idx % n) + n) % n;
    const c = COMPONENTS[this.cotdIdx];
    const today = this.cotdIdx === ((dayNumber() % n) + n) % n;
    const url = c.video || `https://www.youtube.com/results?search_query=${encodeURIComponent(c.yt)}`;
    const box = $('#cotd');
    box.innerHTML = `<div class="cotd-h"><span>${today ? '🔩 Component of the day' : '🔩 Component library'}</span>
        <span class="cotd-nav"><button class="btn tiny" id="cotd-prev" title="Previous">◀</button><span class="small">${this.cotdIdx + 1}/${n}</span><button class="btn tiny" id="cotd-next" title="Next">▶</button></span></div>
      <div class="cotd-body"><svg class="cotd-ic" viewBox="0 0 120 120"></svg>
        <div><h3>${c.name}</h3><p>${c.what}</p></div></div>
      <dl class="cotd-dl"><dt>How it works</dt><dd>${c.how}</dd><dt>Common failures</dt><dd>${c.fails}</dd><dt>How to test it</dt><dd>${c.test}</dd></dl>
      <div class="cotd-btns"><a class="btn yt" href="${url}" target="_blank" rel="noopener">▶ Watch on YouTube</a>
        ${c.try && SCENARIOS.find(s => s.id === c.try) ? `<button class="btn primary" id="cotd-try">Try a fault with this part</button>` : ''}</div>`;
    const ic = box.querySelector('.cotd-ic');
    (ICONS[c.icon] || ICONS.contactor)(ic);
    $('#cotd-prev').onclick = () => this.renderCotd(this.cotdIdx - 1);
    $('#cotd-next').onclick = () => this.renderCotd(this.cotdIdx + 1);
    const t = $('#cotd-try'); if (t) t.onclick = () => this.start(c.try, false);
  },
  renderProgress(jobs, best) {
    const fixed = jobs.filter(j => j.fixed);
    const avg = fixed.length ? Math.round(fixed.reduce((a, j) => a + j.score, 0) / fixed.length) : 0;
    const solved = Object.keys(best).length;
    const earned = BADGES.filter(b => b.test(jobs, best));
    // weak spots by topic (based on each scenario's latest attempts)
    const byTopic = {};
    for (const j of jobs) {
      const sc = SCENARIOS.find(s => s.id === j.id); if (!sc) continue;
      const t = TOPIC(sc);
      (byTopic[t] = byTopic[t] || { n: 0, sum: 0, fails: 0, safety: 0 });
      byTopic[t].n++; byTopic[t].sum += j.fixed ? j.score : 0; if (!j.fixed) byTopic[t].fails++; if (j.safety) byTopic[t].safety++;
    }
    const weak = Object.entries(byTopic).map(([t, v]) => ({ t, avg: v.sum / v.n, v })).filter(x => x.avg < 800 || x.v.fails).sort((a, b) => a.avg - b.avg).slice(0, 3);
    const safetyJobs = jobs.slice(-10);
    const safetyRate = safetyJobs.length ? safetyJobs.filter(j => j.safety).length / safetyJobs.length : 0;
    $('#progress').innerHTML = `<div class="cotd-h"><span>📈 Your progress</span>${jobs.length ? '<button class="btn tiny" id="pg-reset">Reset</button>' : ''}</div>
      ${jobs.length ? `<div class="pg-stats"><div><b>${solved}</b><span>scenarios solved<br>of ${SCENARIOS.length}</span></div><div><b>${fixed.length}</b><span>jobs completed<br>(${jobs.length} attempted)</span></div><div><b>${avg}</b><span>average score<br>on fixed jobs</span></div></div>
      <div class="pg-levels">${LEVELS.map(L => { const s = SCENARIOS.filter(x => x.level === L.id); const n = s.filter(x => best[x.id]).length; return `<div><span>${L.name}</span><div class="lv-bar"><i style="width:${100 * n / s.length}%;background:${L.color}"></i></div><span class="small">${n}/${s.length}</span></div>`; }).join('')}</div>
      <h4>Weak spots</h4>${weak.length || safetyRate > 0.3 ? `<ul class="weak">${weak.map(w => `<li><b>${w.t}</b> — avg ${Math.round(w.avg)}${w.v.fails ? `, ${w.v.fails} unfixed` : ''} <button class="btn tiny" data-topic="${w.t}">Practice</button></li>`).join('')}${safetyRate > 0.3 ? `<li><b>Safety habits</b> — ${Math.round(safetyRate * 100)}% of recent jobs had a safety issue. Lock out and verify before touching anything.</li>` : ''}</ul>` : '<p class="small">No weak spots yet — keep it up.</p>'}`
      : '<p class="small">Finish a work order and your stats, badges and weak spots will show up here (saved in this browser).</p>'}
      <h4>Badges <span class="small">${earned.length}/${BADGES.length}</span></h4>
      <div class="badges">${BADGES.map(b => `<span class="bdg ${earned.includes(b) ? 'on' : ''}" title="${b.name}: ${b.desc}">${b.icon}<i>${b.name}</i></span>`).join('')}</div>`;
    document.querySelectorAll('[data-topic]').forEach(b => b.onclick = () => {
      const pool = SCENARIOS.filter(s => TOPIC(s) === b.dataset.topic);
      const weakest = pool.filter(s => !best[s.id] || best[s.id].score < 850);
      const pick = (weakest.length ? weakest : pool)[Math.floor(Math.random() * (weakest.length || pool.length))];
      this.start(pick.id, true);
    });
    const r = $('#pg-reset'); if (r) r.onclick = () => { if (confirm('Erase all your progress, scores and badges?')) { store.set('jobs', []); store.set('best', {}); store.set('daily', {}); this.renderMenu(); } };
  },

  /* ---------------- guided tutorial ---------------- */
  startCoach() {
    this.coach = { i: 0, steps: TUTORIAL.coach };
    this.ppeBriefing(() => this.renderCoach());
  },
  renderCoach() {
    let box = $('#coach');
    if (!this.tutorial) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.id = 'coach'; $('#tab-scene').appendChild(box); }
    const st = this.coach.steps[this.coach.i];
    box.innerHTML = `<div class="coach-h">🎓 Tutorial · step ${this.coach.i + 1} of ${this.coach.steps.length}<button class="btn tiny" id="coach-x">Exit tutorial</button></div><div class="coach-t">${st.text}</div>`;
    $('#coach-x').onclick = () => { this.tutorial = false; box.remove(); document.querySelectorAll('.coach-hl').forEach(e => e.classList.remove('coach-hl')); this.drawProbes(); };
    document.querySelectorAll('.coach-hl').forEach(e => e.classList.remove('coach-hl'));
    if (st.sel) document.querySelectorAll(st.sel).forEach(e => e.classList.add('coach-hl'));
  },
  coachTick() {
    if (!this.tutorial || !this.coach) return;
    const st = this.coach.steps[this.coach.i];
    if (st.done && st.done(this)) {
      if (this.coach.i < this.coach.steps.length - 1) { this.coach.i++; this.renderCoach(); Sound.chirp(); }
    }
    // pulsing target rings
    let g = this.gCoach;
    if (!g || !g.isConnected) { g = this.gCoach = el('g', { 'pointer-events': 'none' }, this.svg); }
    g.innerHTML = '';
    const cur = this.coach.steps[this.coach.i];
    const r = 14 + 4 * Math.sin(Date.now() / 200);
    for (const t of cur.terms || []) { const p = this.termPos[t]; if (p) el('circle', { cx: p.x, cy: p.y, r, fill: 'none', stroke: '#00e5ff', 'stroke-width': 3 }, g); }
    if (cur.comp) { const c = this.sim.c[cur.comp]; const z = TYPES[c.type].size(c); el('rect', { x: c.x - 6, y: c.y - 6, width: z.w + 12, height: z.h + 12, rx: 8, fill: 'none', stroke: '#00e5ff', 'stroke-width': 3, 'stroke-dasharray': '8 5', 'stroke-dashoffset': (Date.now() / 40) % 26 }, g); }
  },
});

const pairIs = (app, a, b) => { const m = app.meter; const k = (t) => t && (t.startsWith('GND.') ? 'GND' : t); return m.red && m.black && ((k(m.red) === a && k(m.black) === b) || (k(m.red) === b && k(m.black) === a)); };
const TUTORIAL = {
  id: 'tut', level: 'beginner', machine: 'A', title: 'Tutorial: dead control station',
  wo: 'Operator: "Conveyor 1 stopped and nothing on the control station lights up — even POWER ON is out."',
  setup(s) { s.c.FU6.f.blown = true; },
  hints: ['Follow the tutorial steps in the box over the panel.'],
  explain: 'FU6 (control transformer secondary fuse) was blown. You proved the transformer made 120 V, found voltage on the line side of FU6 but not the load side, locked out, verified zero energy, confirmed the open fuse with the ohmmeter, replaced it, and test-ran the machine. That is the whole troubleshooting process in miniature.',
  coach: [
    { text: 'Welcome! On the left is Conveyor 1\'s <b>control panel</b> (door open), on the right the <b>operator station</b> and the <b>motor & conveyor</b>. Step 1 is always to <b>reproduce the problem</b>: press and hold the green <b>START</b> button on the operator station.', comp: 'START', done: (a) => a.sim.c.START.pressed },
    { text: 'Nothing happens, and even POWER ON is dark. Open the <b>📐 Prints</b> tab to see how control power reaches the lights.', sel: '[data-tab="prints"]', done: () => !$('#tab-prints').hidden },
    { text: 'Control power comes from transformer <b>CT1</b> (X1), through fuse <b>FU6</b>, then becomes wire 1. Tick <b>Live voltage overlay</b> to see where the voltage stops (orange = 120 V). Then go back to <b>🏭 Machine & panel</b>.', sel: '#live-wrap, [data-tab="scene"]', done: () => !$('#tab-scene').hidden },
    { text: 'Pick up your meter: select the <b>📏 Multimeter</b> tool.', sel: '[data-tool="meter"]', done: (a) => a.tool === 'meter' },
    { text: 'Set it to <b>V~</b> (AC volts) — the control circuit is 120 V AC.', sel: '[data-mode="VAC"]', done: (a) => a.meter.mode === 'VAC' },
    { text: 'Is the transformer making voltage? Click <b>CT1 X1</b> (red probe), then <b>CT1 X2</b> (black probe) at the bottom of the transformer.', terms: ['CT.X1', 'CT.X2'], done: (a) => pairIs(a, 'CT.X1', 'CT.X2') },
    { text: '~120 V — the transformer is good. Now check the line side of FU6: red on <b>FU6 terminal 1</b>, black on the <b>ground bar</b>. (Click the red probe card first if you need to choose which probe moves.)', terms: ['FU6.1', 'GND.G2'], done: (a) => pairIs(a, 'FU6.1', 'GND') },
    { text: 'Voltage is going INTO the fuse. Now move the red probe to <b>FU6 terminal 2</b> (load side).', terms: ['FU6.2'], done: (a) => pairIs(a, 'FU6.2', 'GND') },
    { text: '0 V out — <b>FU6 is open</b>. Before touching it, lock out: click the disconnect <b>DS1</b> → <b>Turn disconnect OFF</b>, then click it again → <b>Apply personal lock & tag</b>.', comp: 'DS', done: (a) => a.isLocked() },
    { text: '<b>Verify zero energy</b> before touching anything: measure DS1\'s load side <b>T1 to T2</b>. It should read 0 V.', terms: ['DS.T1', 'DS.T2'], done: (a) => a.isLocked() && !a.stats.zeroPending },
    { text: 'Confirm the fuse is bad: switch the meter to <b>Ω</b> and measure across FU6 (<b>terminal 1 to terminal 2</b>). <b>0.L</b> means open.', sel: '[data-mode="OHM"]', terms: ['FU6.1', 'FU6.2'], done: (a) => a.meter.mode === 'OHM' && pairIs(a, 'FU6.1', 'FU6.2') },
    { text: 'Replace it: switch to <b>✋ Hand</b>, click <b>FU6</b> → <b>Replace fuse</b>.', comp: 'FU6', done: (a) => !a.sim.c.FU6.f.blown },
    { text: 'Restore power: click DS1 → <b>Remove lock & tag</b>, then <b>Turn disconnect ON</b>. The POWER ON light should come on.', comp: 'DS', done: (a) => a.sim.c.DS.on },
    { text: '<b>Verify the repair</b>: press START and let the conveyor run for a few seconds.', comp: 'START', done: (a) => a.stats.verified },
    { text: '🎉 Fixed and verified! Click <b>✔ Complete work order</b> to see your score and the expert path.', sel: '#btn-complete' },
  ],
};
