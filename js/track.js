'use strict';
/* Trade tracks (Industrial automation vs HVAC/R), scenario difficulty tags and the spaced-repetition review queue */
const TRACKS = {
  industrial: { name: 'Industrial automation', short: 'Industrial', icon: '🏭', blurb: 'Motor controls, PLCs, VFDs, safety circuits, compressed air, process heat, standby power and networks.' },
  hvac: { name: 'HVAC/R', short: 'HVAC/R', icon: '❄', blurb: 'Air conditioning and refrigeration: 24 V thermostat controls, capacitors, compressors, fan motors and pressure switches.' },
};
const LEVEL_TRACK = { hvac: 'hvac' };
LEVELS.forEach(l => { l.track = LEVEL_TRACK[l.id] || 'industrial'; });

const Track = {
  get() { const t = store.get('track', 'industrial'); return TRACKS[t] ? t : 'industrial'; },
  set(t) { store.set('track', t); },
  info() { return TRACKS[this.get()]; },
  ofLevel(id) { const L = LEVELS.find(l => l.id === id); return L ? L.track : 'industrial'; },
  ofId(id) { const sc = SCENARIOS.find(s => s.id === String(id || '').replace(/^combo:/, '').split('+')[0]); return sc ? this.ofLevel(sc.level) : 'industrial'; },
  levels() { const t = this.get(); return LEVELS.filter(l => l.track === t); },
  scenarios() { const t = this.get(); return SCENARIOS.filter(s => this.ofLevel(s.level) === t); },
  machines() { return [...new Set(this.scenarios().map(s => s.machine))]; },
  jobs(jobs) { const t = this.get(); return jobs.filter(j => this.ofId(j.id) === t); },
  best(best) { const t = this.get(); const o = {}; for (const k in best) if (this.ofId(k) === t) o[k] = best[k]; return o; },
};

/* ---------- difficulty (1 easy, 2 medium, 3 hard) — ranked within each level from the fault types,
   number of faults and length of the expert troubleshooting path ---------- */
const DIFF_NAMES = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
const DIFFICULTY = {
  b1: 3, b2: 3, b3: 2, b4: 2, b5: 2, b6: 1, b7: 1, b8: 1, b9: 2, b10: 2, b11: 3, b12: 2, b13: 2, b14: 3, b15: 3, b16: 3, b17: 1, b18: 3, b19: 3, b20: 2, b21: 1, b22: 1, b23: 2, b24: 1, b25: 2,
  i1: 2, i2: 2, i3: 3, i4: 2, i5: 1, i6: 1, i7: 2, i8: 2, i9: 2, i10: 3, i11: 3, i12: 3, i13: 2, i14: 3, i15: 3, i16: 2, i17: 2, i18: 1, i19: 3, i20: 1, i21: 1, i22: 3, i23: 1, i24: 1, i25: 1,
  a1: 2, a2: 2, a3: 2, a4: 2, a5: 1, a6: 1, a7: 2, a8: 1, a9: 2, a10: 2, a11: 3, a12: 1, a13: 3, a14: 1, a15: 2, a16: 3, a17: 3, a18: 3, a19: 3, a20: 3, a21: 2, a22: 3, a23: 1, a24: 1, a25: 1,
  e1: 2, e2: 2, e3: 1, e4: 3, e5: 1, e6: 1, e7: 2, e8: 2, e9: 1, e10: 3, e11: 1, e12: 1, e13: 2, e14: 2, e15: 3, e16: 2, e17: 3, e18: 2, e19: 3, e20: 3, e21: 1, e22: 3, e23: 3, e24: 2, e25: 1,
  c1: 1, c2: 1, c3: 2, c4: 3, c5: 1, c6: 1, c7: 2, c8: 1, d1: 3, d2: 1, d3: 1, d4: 2, d5: 3, d6: 1, d7: 2, j1: 3, j2: 3, j3: 2, j4: 3, j5: 2, j6: 2, j7: 2, j8: 2, j9: 3, j10: 3,
  g1: 3, g2: 2, g3: 3, g4: 3, g5: 2, g6: 3, g7: 2, g8: 2, g9: 1, g10: 3, g11: 3, g12: 1, g13: 1, g14: 1, g15: 2, g16: 1, g17: 2, g18: 1, g19: 1, g20: 3, g21: 1, s1: 2, s2: 2, s3: 3, s4: 2,
  f1: 2, f2: 3, f3: 2, f4: 3, v1: 1, v2: 3, v3: 3, v4: 2, v5: 2, v6: 2, v7: 2, v8: 1, v9: 1, v10: 3, v11: 3, v12: 1, v13: 3, v14: 1, v15: 1, v16: 1, v17: 2, v18: 2, v19: 1, v20: 3, v21: 2,
  t1: 3, t2: 3, t3: 3, t4: 1, t5: 2, t6: 2, t7: 2, t8: 2, t9: 1, t10: 1, t11: 3, t12: 3, t13: 1, t14: 2, t15: 2, t16: 2, t17: 2, t18: 1, t19: 1, t20: 1, t21: 1, t22: 2, t23: 3, t24: 3, t25: 3,
  ms1: 3, ms2: 1, ms3: 1, ms4: 2, ms5: 3, ms6: 2, ms7: 2, ms8: 3, ms9: 1, ms10: 3, ms11: 1, ms12: 1, ms13: 3, ms14: 1, ms15: 2, ms16: 2, ms17: 3, ms18: 2, ms19: 3, ms20: 1, ms21: 2, ms22: 1, ms23: 3, ms24: 2, ms25: 2,
  hv1: 2, hv2: 2, hv3: 1, hv4: 1, hv5: 2, hv6: 3, hv7: 3, hv8: 3, hv9: 2, hv10: 2, hv11: 2, hv12: 1, hv13: 1, hv14: 1, hv15: 3, hv16: 3, hv17: 1, hv18: 2, hv19: 1, hv20: 2, hv21: 3, hv22: 3, hv23: 2, hv24: 3, hv25: 1,
  ca1: 2, ca2: 3, ca3: 1, ca4: 2, ca5: 2, ca6: 3, ca7: 2, ca8: 2, ca9: 3, ca10: 1, ca11: 1, ca12: 1, ca13: 1, ca14: 3, ca15: 2, ca16: 3, ca17: 3, ca18: 3, ca19: 2, ca20: 1, ca21: 1, ca22: 2, ca23: 2, ca24: 1, ca25: 3,
  tp1: 1, tp2: 3, tp3: 3, tp4: 3, tp5: 3, tp6: 1, tp7: 1, tp8: 2, tp9: 1, tp10: 3, tp11: 1, tp12: 2, tp13: 2, tp14: 2, tp15: 2, tp16: 2, tp17: 2, tp18: 3, tp19: 1, tp20: 3, tp21: 1, tp22: 2, tp23: 2, tp24: 1, tp25: 3,
  sb1: 2, sb2: 3, sb3: 2, sb4: 2, sb5: 1, sb6: 1, sb7: 2, sb8: 1, sb9: 3, sb10: 3, sb11: 3, sb12: 3, sb13: 1, sb14: 3, sb15: 1, sb16: 2, sb17: 1, sb18: 2, sb19: 1, sb20: 3, sb21: 2, sb22: 3, sb23: 1, sb24: 2, sb25: 2,
  nw1: 3, nw2: 3, nw3: 3, nw4: 3, nw5: 1, nw6: 2, nw7: 2, nw8: 2, nw9: 1, nw10: 3, nw11: 3, nw12: 1, nw13: 2, nw14: 2, nw15: 2, nw16: 1, nw17: 1, nw18: 3, nw19: 3, nw20: 2, nw21: 2, nw22: 2, nw23: 2, nw24: 1, nw25: 1,
  fp1: 2, fp2: 1, fp3: 2, fp4: 1, fp5: 3, fp6: 3, fp7: 3, fp8: 1, fp9: 1, fp10: 2, fp11: 2, fp12: 2, fp13: 3, fp14: 1, fp15: 2, fp16: 1, fp17: 2, fp18: 2, fp19: 3, fp20: 3, fp21: 1, fp22: 2, fp23: 1, fp24: 3, fp25: 2,
  rc1: 2, rc2: 3, rc3: 2, rc4: 3, rc5: 3, rc6: 3, rc7: 2, rc8: 3, rc9: 2, rc10: 2, rc11: 2, rc12: 2, rc13: 3, rc14: 3, rc15: 2, rc16: 3, rc17: 3, rc18: 2, rc19: 2, rc20: 2, rc21: 2, rc22: 2, rc23: 2, rc24: 2, rc25: 2,
  cn1: 2, cn2: 2, cn3: 3, cn4: 3, cn5: 2, cn6: 3, cn7: 2, cn8: 2, cn9: 2, cn10: 3, cn11: 1, cn12: 1, cn13: 3, cn14: 2, cn15: 1, cn16: 2, cn17: 2, cn18: 3, cn19: 2, cn20: 2, cn21: 2, cn22: 2, cn23: 2, cn24: 3, cn25: 1,
  pk1: 2, pk2: 2, pk3: 1, pk4: 2, pk5: 2, pk6: 2, pk7: 1, pk8: 1, pk9: 2, pk10: 2, pk11: 2, pk12: 2, pk13: 2, pk14: 2, pk15: 2, pk16: 2, pk17: 1, pk18: 2, pk19: 1, pk20: 1, pk21: 2, pk22: 2, pk23: 2, pk24: 2, pk25: 3,
  wd1: 3, wd2: 3, wd3: 3, wd4: 3, wd5: 3, wd6: 2, wd7: 2, wd8: 3, wd9: 3, wd10: 2, wd11: 2, wd12: 3, wd13: 2, wd14: 3, wd15: 3, wd16: 1, wd17: 1, wd18: 1, wd19: 3, wd20: 3, wd21: 1, wd22: 3, wd23: 3, wd24: 3, wd25: 1,
  io1: 2, io2: 2, io3: 2, io4: 2, io5: 2, io6: 2, io7: 2, io8: 2, io9: 2, io10: 3, io11: 2, io12: 1, io13: 1, io14: 2, io15: 1, io16: 1, io17: 2, io18: 1, io19: 2, io20: 1, io21: 1, io22: 3, io23: 3, io24: 1, io25: 2,
};
const diffOf = (sc) => DIFFICULTY[sc.id] || 2;

/* ---------- review queue (spaced repetition) ----------
   A job that wasn't fixed, needed hints, had a safety issue or scored under 800 goes into the queue.
   It comes back after 1 day; each clean replay pushes it out (3 days, then 7) until it graduates.
   A miss sends it back to the start. Replays before the due date don't move it forward. */
const REVIEW_DAYS = [1, 3, 7];
const DAY_MS = 86400000;
const Review = {
  all() { return store.get('review', {}); },
  save(q) { store.set('review', q); },
  missReason(job) {
    if (!job.fixed) return 'not fixed';
    if (job.safety) return 'safety issue';
    if (job.hints) return `${job.hints} hint${job.hints > 1 ? 's' : ''}`;
    if (job.score < 800) return `score ${job.score}`;
    return '';
  },
  // returns a short note for the results screen, or ''
  record(job, now) {
    now = now || Date.now();
    const sc = SCENARIOS.find(s => s.id === job.id);
    if (!sc) return '';
    const q = this.all(), it = q[job.id], miss = this.missReason(job);
    let note = '';
    if (miss) {
      q[job.id] = { box: 0, due: now + REVIEW_DAYS[0] * DAY_MS, reason: miss, misses: ((it && it.misses) || 0) + 1, added: (it && it.added) || now };
      note = it ? `🔁 Back to the start of your review queue (${miss}) — it comes back tomorrow.` : `🔁 Added to your review queue (${miss}) — it comes back tomorrow.`;
    } else if (it) {
      if (now < it.due) note = `🔁 Clean job! This one is in your review queue — it's due ${this.when(it.due, now)}. Early replays don't count; the spacing is what makes it stick.`;
      else if (it.box + 1 >= REVIEW_DAYS.length) { delete q[job.id]; note = '🎓 Review cleared — that one\'s mastered and left your queue.'; }
      else { it.box++; it.due = now + REVIEW_DAYS[it.box] * DAY_MS; note = `🔁 Clean review! Next check in ${REVIEW_DAYS[it.box]} days (check ${it.box + 1} of ${REVIEW_DAYS.length}${it.box + 1 === REVIEW_DAYS.length ? ' — the last one' : ''}).`; }
    }
    this.save(q);
    return note;
  },
  when(t, now) {
    const d = Math.ceil((t - (now || Date.now())) / DAY_MS);
    return d <= 0 ? 'now' : d === 1 ? 'tomorrow' : `in ${d} days`;
  },
  list(now) {
    now = now || Date.now();
    const q = this.all(), t = Track.get();
    return Object.entries(q).filter(([id]) => SCENARIOS.some(s => s.id === id) && Track.ofId(id) === t)
      .map(([id, v]) => Object.assign({ id, ready: v.due <= now }, v)).sort((a, b) => a.due - b.due);
  },
  due(now) { return this.list(now).filter(x => x.ready); },
};

/* component library cards shown in each track (generic electrical cards also show in HVAC/R) */
const HVAC_GENERIC_CARDS = ['contactor', 'cpt', 'fuse', 'disconnect', 'dmm', 'clamp', 'megger', 'ncvt', 'ghost', 'loto', 'grounding', 'timer', 'ircam'];
Track.components = function () {
  const t = this.get();
  return COMPONENTS.filter(c => t === 'hvac' ? (this.ofId(c.try) === 'hvac' || HVAC_GENERIC_CARDS.includes(c.id)) : this.ofId(c.try) !== 'hvac');
};
Track.primers = function () { return this.get() === 'hvac' ? PRIMERS : PRIMERS.filter(p => p.id !== 'hvac'); };
