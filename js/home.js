'use strict';
/* Home page (quick play, daily challenge, component of the day, progress & badges) and the guided tutorial */
const TOPIC = (sc) => ({ beginner: 'Control circuits', intermediate: 'Control circuits', advanced: '3-phase power & motors', expert: 'PLC & sensors', tough: 'Intermittents & field tools', safety: 'Safety circuits', vfd: 'VFDs', starters: 'Wye-delta & two-speed starters', hvac: 'HVAC/R', air: 'Compressed air', standby: 'Standby power & ATS', network: 'Industrial networks', thermal: 'Thermal probes & temperature control', food: 'Food processing (AB & Siemens)', root: 'Root cause', ctrl: 'Controls & networks (AB & Siemens)', pack: 'Food packaging', wash: 'Washdown & sanitation', iol: 'IO-Link & valve islands' })[sc.level] ||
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
    id: 'lvl_' + l, icon: '🎓', track: LEVELS.find(x => x.id === l).track, name: `${LEVELS.find(x => x.id === l).name} complete`, desc: `Solve every ${LEVELS.find(x => x.id === l).name} scenario`,
    test: (j, best) => SCENARIOS.filter(s => s.level === l).every(s => best[s.id]),
  })),
  { id: 'ghost', icon: '👻', track: 'industrial', name: 'Ghostbuster', desc: 'Solve the ghost voltage scenario', test: (j) => j.some(x => x.fixed && x.id === 't4') },
  { id: 'megger', icon: '🔌', track: 'industrial', name: 'Megger master', desc: 'Solve both insulation scenarios (t5, f4)', test: (j) => ['t5', 'f4'].every(id => j.some(x => x.fixed && x.id === id)) },
];

Object.assign(App, {
  recordJob(job) {
    const jobs = store.get('jobs', []);
    jobs.push(Object.assign({ at: Date.now() }, job));
    store.set('jobs', jobs.slice(-500));
    this.reviewNote = job.combo ? '' : Review.record(job);
    if (job.daily && job.fixed) {
      const d = store.get('daily', {});
      const k = this.dailyKey(Track.ofId(job.id));
      if (!d[k] || d[k] < job.score) d[k] = job.score;
      store.set('daily', d);
    }
  },
  dailyKey(t) { return dayKey() + ((t || Track.get()) === 'industrial' ? '' : ':' + (t || Track.get())); },
  dailyScenario() { const pool = Track.scenarios(); return pool[hashStr(this.dailyKey()) % pool.length]; },
  renderTrack() {
    const box = $('#track'); if (!box) return;
    const cur = Track.get();
    box.innerHTML = `<div class="trk-seg" role="group" aria-label="Training track">${Object.entries(TRACKS).map(([k, t]) => `<button aria-pressed="${k === cur}" class="${k === cur ? 'on' : ''}" data-track="${k}" title="${t.blurb}">${t.short} <i>${SCENARIOS.filter(s => Track.ofLevel(s.level) === k).length}</i></button>`).join('')}</div>`;
    box.querySelectorAll('[data-track]').forEach(b => b.onclick = () => { if (b.dataset.track !== Track.get()) { Track.set(b.dataset.track); this.renderMenu(); } });
  },
  renderMenu() {
    const best = store.get('best', {});
    const jobs = store.get('jobs', []);
    const POOL = Track.scenarios(), TL = Track.levels();
    this.renderTrack();
    const nw = $('#nav-wl'); if (nw) nw.onclick = () => window.WireLab && WireLab.open();
    const nl = $('#nav-learn'); if (nl) nl.onclick = () => this.openLearn && this.openLearn();
    $('#hero-count').textContent = `Energized · ${POOL.length} ${Track.info().short} scenarios · ${TL.length} level${TL.length > 1 ? 's' : ''}`;
    // hero: continue where you left off + daily challenge work order
    const dsc = this.dailyScenario();
    const dLevel = LEVELS.find(l => l.id === dsc.level);
    const dBest = (store.get('daily', {}))[this.dailyKey()];
    const tj = Track.jobs(jobs).filter(j => SCENARIOS.find(s => s.id === j.id));
    const lastLv = tj.length ? SCENARIOS.find(s => s.id === tj[tj.length - 1].id).level : null;
    const nextIn = (lv) => SCENARIOS.filter(s => s.level === lv && !best[s.id]).sort((a, b) => diffOf(a) - diffOf(b))[0];
    const cont = lastLv && nextIn(lastLv);
    const contL = cont && LEVELS.find(l => l.id === cont.level);
    $('#hero-cta').innerHTML = cont
      ? `<button class="btn primary hero-btn" id="qp-cont">Continue · ${contL.name}${ICON('arrow', 18)}</button>`
      : `<button class="btn primary hero-btn" id="qp-cont">${tj.length ? 'Pick a level below' : 'Start the guided tutorial'}${ICON('arrow', 18)}</button>`;
    $('#hero-cta').insertAdjacentHTML('beforeend', `<button class="btn hero-btn" id="qp-rnd">${ICON('dice', 18)}Random fault</button>`);
    $('#qp-cont').onclick = () => cont ? this.start(cont.id, false) : tj.length ? $('#levels-h').scrollIntoView({ behavior: 'smooth' }) : this.start(null, false, { tutorial: true });
    $('#qp-rnd').onclick = () => { const s = POOL[Math.floor(Math.random() * POOL.length)]; this.start(s.id, true); };
    const wo = String(dsc.wo || '').replace(/<[^>]+>/g, '');
    $('#hero-wo').innerHTML = `<div class="wo-top"><span class="mono">DAILY CHALLENGE · ${new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}</span><span class="tag-down">LINE DOWN</span></div>
      <p class="wo-q">${wo.length > 230 ? wo.slice(0, 228).replace(/\s+\S*$/, '') + '…' : wo}</p>
      <div class="wo-tags"><span><i class="lvl-dot" style="background:${dLevel.color}"></i>${dLevel.name}</span><span>${DIFF_NAMES[diffOf(dsc)]}</span>${dBest ? `<span>Your best today: ${dBest}</span>` : '<span>Same call for everyone today</span>'}</div>
      <button class="btn primary" id="qp-day">Take the call${ICON('arrow', 18)}</button>`;
    $('#qp-day').onclick = () => this.start(dsc.id, true, { daily: true });
    // quick play
    const due = Review.due(), queued = Review.list();
    $('#quick').innerHTML = `
      <button class="qp tut" id="qp-tut">${ICON('cap', 22, 'qi')}<b>Start here</b><span>Guided tutorial: learn the tools on a real fault</span></button>
      <button class="qp rev ${due.length ? 'hot' : ''}" id="qp-rev">${ICON('repeat', 22, 'qi')}<b>Review queue${due.length ? ` <em class="rv-n">${due.length}</em>` : ''}</b><span>${due.length ? `${due.length} missed job${due.length > 1 ? 's' : ''} due for another try` : queued.length ? `Nothing due today · next one ${Review.when(queued[0].due)} (${queued.length} in the queue)` : 'Jobs you miss come back a day later, then 3 and 7 days'}</span></button>`;
    $('#qp-tut').onclick = () => this.start(null, false, { tutorial: true });
    $('#qp-rev').onclick = () => this.openReview();
    this.renderCotd(dayNumber());
    this.renderProgress(jobs, best);
    this.renderLevels(best, lastLv);
  },
  /* levels grouped into modules; one level open at a time below the modules */
  renderLevels(best, lastLv) {
    const TL = Track.levels();
    $('#levels-sub').textContent = Track.info().blurb;
    const MODS = [
      ['Foundations', ['beginner', 'intermediate', 'advanced', 'expert']],
      ['Motors & power', ['starters', 'vfd', 'specialty', 'standby']],
      ['Controls & networks', ['safety', 'network', 'ctrl', 'iol']],
      ['Plant systems', ['air', 'thermal', 'food', 'pack', 'wash']],
      ['Mastery', ['tough', 'root']],
    ];
    const used = new Set();
    const mods = MODS.map(([n, ids]) => [n, ids.map(id => TL.find(l => l.id === id)).filter(Boolean)]).filter(m => m[1].length);
    mods.forEach(m => m[1].forEach(l => used.add(l.id)));
    const rest = TL.filter(l => !used.has(l.id));
    if (rest.length) mods.push([Track.get() === 'industrial' ? 'More' : Track.info().name, rest]);
    const saved = store.get('openLevel', null);
    let open = TL.find(l => l.id === this.openLv) || TL.find(l => l.id === saved) || TL.find(l => l.id === lastLv) || TL[0];
    this.openLv = open.id;
    const cnt = (L) => { const all = SCENARIOS.filter(s => s.level === L.id); return [all.filter(s => best[s.id]).length, all.length]; };
    const wrap = $('#levels');
    wrap.innerHTML = `<div class="mods ${mods.length === 1 ? 'one' : ''}">${mods.map(([n, ls], i) => `<section class="mod"><div class="mod-h"><span class="mono">MODULE ${String(i + 1).padStart(2, '0')}</span><h3>${n}</h3></div>
      ${ls.map(L => { const [d, t] = cnt(L); return `<button class="lv-row ${L.id === open.id ? 'on' : ''}" data-lv="${L.id}" aria-expanded="${L.id === open.id}" aria-controls="lv-detail" style="--lc:${L.color}"><span class="lv-row-t"><span><i class="lvl-dot"></i>${L.name}</span><span class="mono">${d}/${t}</span></span><span class="lv-bar"><i style="width:${(100 * d / t).toFixed(0)}%"></i></span></button>`; }).join('')}</section>`).join('')}</div>
      <section id="lv-detail" class="lv-detail" aria-live="polite"></section>`;
    wrap.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { this.openLv = b.dataset.lv; store.set('openLevel', this.openLv); this.renderLevels(store.get('best', {})); const d = $('#lv-detail'); if (d && d.getBoundingClientRect().top > innerHeight * 0.6) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    this.renderLevelDetail(open, best);
  },
  renderLevelDetail(L, best) {
    const box = $('#lv-detail');
    this.lvFilter = this.lvFilter || {};
    const all = SCENARIOS.filter(s => s.level === L.id);
    const solved = all.filter(s => best[s.id]).length;
    const f = this.lvFilter[L.id] || 0;
    const scs = all.filter(s => !f || diffOf(s) === f).sort((a, b) => diffOf(a) - diffOf(b));
    const dn = (d) => all.filter(s => diffOf(s) === d), ds = (d) => dn(d).filter(s => best[s.id]).length;
    box.className = 'lv-detail level';
    box.style.setProperty('--lc', L.color);
    box.innerHTML = `<div class="lv-h"><h3><i class="lvl-dot"></i>${L.name}</h3><span class="lv-m mono">${solved}/${all.length} solved</span></div>
      <div class="lv-bar"><i style="width:${(100 * solved / all.length).toFixed(0)}%"></i></div>
      <p>${L.blurb}</p>
      <div class="lv-tools"><div class="df-filter" role="group" aria-label="Difficulty">${[0, 1, 2, 3].map(d => `<button aria-pressed="${f === d}" class="${f === d ? 'on' : ''} ${d ? 'df' + d : ''}" data-df="${d}">${d ? `${DIFF_NAMES[d]} <i>${ds(d)}/${dn(d).length}</i>` : 'All'}</button>`).join('')}</div>
      <button class="btn primary rnd">${ICON('dice', 18)}Random ${f ? DIFF_NAMES[f].toLowerCase() + ' ' : ''}${/[A-Z]{2}/.test(L.name) ? L.name : L.name.toLowerCase()} fault</button></div>
      <ul class="sc-grid">${scs.map(s => `<li><button class="sc" data-id="${s.id}"><span class="df-dot df${diffOf(s)}" title="${DIFF_NAMES[diffOf(s)]}"></span><span class="sc-t">${s.title}</span>${best[s.id] ? `<span class="best">${'★'.repeat(best[s.id].stars)} ${best[s.id].score}</span>` : '<span class="best new">new</span>'}</button></li>`).join('')}</ul>`;
    box.querySelector('.rnd').onclick = () => { const s = scs[Math.floor(Math.random() * scs.length)]; this.start(s.id, true); };
    box.querySelectorAll('.sc').forEach(b => b.onclick = () => this.start(b.dataset.id, false));
    box.querySelectorAll('[data-df]').forEach(b => b.onclick = () => { this.lvFilter[L.id] = +b.dataset.df; this.renderLevelDetail(L, store.get('best', {})); });
  },
  renderCotd(idx) {
    const CARDS = Track.components();
    const n = CARDS.length;
    this.cotdIdx = ((idx % n) + n) % n;
    const c = CARDS[this.cotdIdx];
    const today = this.cotdIdx === ((dayNumber() % n) + n) % n;
    const url = c.video || `https://www.youtube.com/results?search_query=${encodeURIComponent(c.yt)}`;
    const box = $('#cotd');
    box.innerHTML = `<div class="cotd-h"><span>${today ? 'Component of the day' : 'Component library'}</span>
        <span class="cotd-nav"><button class="btn tiny" id="cotd-prev" title="Previous" aria-label="Previous component">◀</button><span class="small">${this.cotdIdx + 1}/${n}</span><button class="btn tiny" id="cotd-next" title="Next" aria-label="Next component">▶</button></span></div>
      <div class="cotd-body"><svg class="cotd-ic" viewBox="0 0 120 120"></svg>
        <div><h3>${c.name}</h3><p>${c.what}</p></div></div>
      <dl class="cotd-dl"><dt>How it works</dt><dd>${c.how}</dd><dt>Common failures</dt><dd>${c.fails}</dd><dt>How to test it</dt><dd>${c.test}</dd></dl>
      <div class="cotd-btns"><a class="btn yt" href="${url}" target="_blank" rel="noopener">${ICON('play', 14)}Watch on YouTube</a>
        ${c.try && Track.scenarios().find(s => s.id === c.try) ? `<button class="btn primary" id="cotd-try">Try a fault with this part</button>` : ''}</div>`;
    const ic = box.querySelector('.cotd-ic');
    (ICONS[c.icon] || ICONS.contactor)(ic);
    $('#cotd-prev').onclick = () => this.renderCotd(this.cotdIdx - 1);
    $('#cotd-next').onclick = () => this.renderCotd(this.cotdIdx + 1);
    const t = $('#cotd-try'); if (t) t.onclick = () => this.start(c.try, false);
  },
  renderProgress(jobs, best) {
    jobs = Track.jobs(jobs); best = Track.best(best);
    const POOL = Track.scenarios(), TL = Track.levels();
    const fixed = jobs.filter(j => j.fixed);
    const avg = fixed.length ? Math.round(fixed.reduce((a, j) => a + j.score, 0) / fixed.length) : 0;
    const solved = Object.keys(best).length;
    const BD = BADGES.filter(b => !b.track || b.track === Track.get());
    const earned = BD.filter(b => b.test(jobs, best));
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
    $('#progress').innerHTML = `<div class="cotd-h"><span>Your progress · ${Track.info().short}</span>${jobs.length ? '<button class="btn tiny" id="pg-reset">Reset</button>' : ''}</div>
      ${jobs.length ? `<div class="pg-stats"><div><b>${solved}</b><span>scenarios solved<br>of ${POOL.length}</span></div><div><b>${fixed.length}</b><span>jobs completed<br>(${jobs.length} attempted)</span></div><div><b>${avg}</b><span>average score<br>on fixed jobs</span></div></div>
      <div class="pg-levels">${TL.map(L => { const s = SCENARIOS.filter(x => x.level === L.id); const n = s.filter(x => best[x.id]).length; return `<div><span>${L.name}</span><div class="lv-bar"><i style="width:${100 * n / s.length}%;background:${L.color}"></i></div><span class="small">${n}/${s.length}</span></div>`; }).join('')}</div>
      <h4>Weak spots</h4>${weak.length || safetyRate > 0.3 ? `<ul class="weak">${weak.map(w => `<li><b>${w.t}</b> — avg ${Math.round(w.avg)}${w.v.fails ? `, ${w.v.fails} unfixed` : ''} <button class="btn tiny" data-topic="${w.t}">Practice</button></li>`).join('')}${safetyRate > 0.3 ? `<li><b>Safety habits</b> — ${Math.round(safetyRate * 100)}% of recent jobs had a safety issue. Lock out and verify before touching anything.</li>` : ''}</ul>` : '<p class="small">No weak spots yet — keep it up.</p>'}`
      : '<p class="small">Finish a work order and your stats, badges and weak spots will show up here (saved in this browser).</p>'}
      ${this.reviewHTML()}
      <h4>Badges <span class="small">${earned.length}/${BD.length}</span></h4>
      <div class="badges">${BD.map(b => `<span class="bdg ${earned.includes(b) ? 'on' : ''}" title="${b.name}: ${b.desc}">${b.icon}<i>${b.name}</i></span>`).join('')}</div>`;
    document.querySelectorAll('[data-topic]').forEach(b => b.onclick = () => {
      const pool = POOL.filter(s => TOPIC(s) === b.dataset.topic);
      const weakest = pool.filter(s => !best[s.id] || best[s.id].score < 850);
      const pick = (weakest.length ? weakest : pool)[Math.floor(Math.random() * (weakest.length || pool.length))];
      this.start(pick.id, true);
    });
    const rv = $('#pg-rev'); if (rv) rv.onclick = () => this.openReview();
    const r = $('#pg-reset'); if (r) r.onclick = () => { if (confirm('Erase all your progress, scores and badges?')) { store.set('jobs', []); store.set('best', {}); store.set('daily', {}); store.set('review', {}); this.renderMenu(); } };
  },

  reviewHTML() {
    const q = Review.list(); if (!q.length) return '';
    const due = q.filter(x => x.ready).length;
    return `<h4>Review queue <span class="small">${due} due · ${q.length} total</span></h4>
      <p class="small">${due ? `You have <b>${due}</b> job${due > 1 ? 's' : ''} to re-try.` : `Next one comes back ${Review.when(q[0].due)}.`} Missed jobs come back after 1, 3 and 7 days of clean replays. <button class="btn tiny" id="pg-rev">Open queue</button></p>`;
  },
  openReview() {
    const q = Review.list(), due = q.filter(x => x.ready);
    const SCx = (id) => SCENARIOS.find(s => s.id === id);
    const row = (x) => { const s = SCx(x.id), L = LEVELS.find(l => l.id === s.level); return `<tr><td><span class="lvl-dot" style="background:${L.color}"></span>${L.name} · <span class="df-tag df${diffOf(s)}">${DIFF_NAMES[diffOf(s)]}</span><div class="small">${x.ready ? '<i>Title hidden until you play it</i>' : s.title}</div></td><td class="small">${x.reason}<br>${x.ready ? '<b>due now</b>' : 'back ' + Review.when(x.due)}<br>check ${x.box + 1}/${REVIEW_DAYS.length}</td></tr>`; };
    $('#modal').innerHTML = `<div class="modal-card"><h2>🔁 Review queue · ${Track.info().short}</h2>
      <p class="small">Every job you don't fix, use hints on, take a safety hit on, or score under 800 comes back for another try: 1 day later, then 3 days, then 7. A clean replay moves it to the next step; another miss starts it over. Clear the last step and it's mastered.</p>
      ${q.length ? `<table class="pen rv-t">${q.map(row).join('')}</table>` : '<p>Your queue is empty. Nice work — or go miss something. 😉</p>'}
      <div class="modal-btns"><button class="btn" id="rv-close">Close</button>${due.length ? `<button class="btn primary" id="rv-go">▶ Start a due review (${due.length})</button>` : ''}</div></div>`;
    $('#modal').style.display = 'flex';
    $('#rv-close').onclick = () => { $('#modal').style.display = 'none'; };
    const go = $('#rv-go'); if (go) go.onclick = () => { $('#modal').style.display = 'none'; this.start(due[0].id, true, { review: true, label: '🔁 Review', color: '#5c6bc0' }); };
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
    box.innerHTML = `<div class="coach-h">Tutorial · step ${this.coach.i + 1} of ${this.coach.steps.length}<button class="btn tiny" id="coach-x">Exit tutorial</button></div><div class="coach-t">${st.text}</div>`;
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
