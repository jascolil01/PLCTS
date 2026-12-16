'use strict';
/* Brand-style PLC faces for the plc2 engine: c.brand = 'ab' (Allen-Bradley CompactLogix-style)
   or 's7' (Siemens S7-1200-style). Same I/O behaviour; different module face, terminal names and addressing. */
const PLC_BRAND = {
  ab: {
    name: 'Allen-Bradley CompactLogix-style',
    term: { '24V': '+24V', '0V': 'COM', M: 'DC COM', 'L+': 'VDC', 'AI0+': 'IN0+', 'AI0-': 'IN0−', 'AI1+': 'IN1+', 'AI1-': 'IN1−', 'RTD+': 'RTD A', 'RTD-': 'RTD B', 'TC+': 'TC+', 'TC-': 'TC−' },
    inp: (i) => `IN${i}`, out: (i) => `OUT${i}`,
    addr: (t) => t.replace(/\bAI4\b/g, 'RIO1:3:I.Ch0Data').replace(/\bI1\.(\d)/g, 'RIO1:1:I.Pt0$1.Data').replace(/\bQ1\.(\d)/g, 'RIO1:2:O.Pt0$1.Data').replace(/\bI0\.(\d)/g, 'Local:1:I.Data.$1').replace(/\bQ0\.(\d)/g, 'Local:2:O.Data.$1').replace(/\bAI(\d)\b/g, 'Local:3:I.Ch$1Data'),
  },
  s7: {
    name: 'Siemens S7-1200-style',
    term: { '24V': 'L+', '0V': 'M', M: '1M', 'L+': '3L+', 'AI0+': '0+', 'AI0-': '0−', 'AI1+': '1+', 'AI1-': '1−', 'RTD+': 'M0+', 'RTD-': 'M0−', 'TC+': 'TC+', 'TC-': 'TC−' },
    inp: (i) => `DI.${i}`, out: (i) => `DQ.${i}`,
    addr: (t) => t.replace(/\bAI4\b/g, '%IW256').replace(/\bI1\.(\d)/g, '%I2.$1').replace(/\bQ1\.(\d)/g, '%Q2.$1').replace(/\bI0\.(\d)/g, '%I0.$1').replace(/\bQ0\.(\d)/g, '%Q0.$1').replace(/\bAI(\d)\b/g, (m, d) => `%IW${96 + 2 * d}`),
  },
};
(function () {
  const T = TYPES.plc2, baseRender = T.render, baseInspect = T.inspect;
  T.tlabel = function (c, n) {
    const B = c.brand && PLC_BRAND[c.brand];
    if (!B) return n;
    let m;
    if ((m = /^I(\d)$/.exec(n))) return B.inp(m[1]);
    if ((m = /^Q(\d)$/.exec(n))) return B.out(m[1]);
    return B.term[n] || n;
  };
  T.render = function (c, g, app) {
    if (!c.brand) return baseRender.call(this, c, g, app);
    const ab = c.brand === 'ab';
    el('rect', { x: 0, y: 0, width: 340, height: 170, rx: 4, fill: ab ? '#5d6870' : '#2e383d', stroke: '#1c262b' }, g);
    if (ab) {
      // controller + I/O modules on one rail
      el('rect', { x: 4, y: 24, width: 86, height: 122, rx: 2, fill: '#3e474d' }, g);
      [[92, 'DC IN'], [190, 'DC OUT'], [258, 'ANALOG']].forEach(([x, t], i) => { el('line', { x1: x, y1: 24, x2: x, y2: 146, stroke: '#2b3237', 'stroke-width': 2 }, g); });
      txt(g, 47, 44, 'CompactLogix', 'clbl tiny'); txt(g, 47, 58, c.label, 'clbl');
      txt(g, 210, 66, 'Slot 1  DC IN', 'clbl tiny'); txt(g, 120, 146, 'Slot 2  DC OUT', 'clbl tiny'); txt(g, 296, 146, 'Slot 3  AI', 'clbl tiny');
      el('rect', { x: 0, y: 0, width: 340, height: 6, fill: '#c62828' }, g);
    } else {
      el('rect', { x: 6, y: 26, width: 328, height: 118, rx: 3, fill: '#3b474d' }, g);
      txt(g, 60, 52, 'SIMATIC', 'clbl', { fill: '#00b2a9' }); txt(g, 60, 64, 'S7-1200', 'clbl tiny');
      txt(g, 290, 66, 'CPU 1214C DC/DC/DC', 'clbl tiny'); txt(g, 290, 78, c.label, 'clbl');
      el('rect', { x: 0, y: 0, width: 340, height: 6, fill: '#00b2a9' }, g);
    }
    c._run = el('circle', { cx: 20, cy: 86, r: 5, fill: '#1b5e20' }, g); txt(g, ab ? 52 : 44, 90, ab ? 'RUN  OK' : 'RUN/STOP', 'clbl tiny');
    c._in = []; c._out = [];
    for (let i = 0; i < 8; i++) { const x = 15 + (i + 3) * 31; c._in.push(el('rect', { x: x - 6, y: 34, width: 12, height: 8, fill: '#33691e' }, g)); txt(g, x, 54, ab ? String(i) : '.' + i, 'clbl tiny'); }
    for (let i = 0; i < 4; i++) { const x = 15 + (i + 1) * 31; c._out.push(el('rect', { x: x - 6, y: 128, width: 12, height: 8, fill: '#33691e' }, g)); txt(g, x, 122, ab ? String(i) : '.' + i, 'clbl tiny'); }
    c._ai = txt(g, 250, 112, '', 'clbl tiny');
    const lap = el('g', { class: 'clickable', transform: 'translate(120,74)' }, g);
    el('rect', { width: 92, height: 22, rx: 3, fill: '#263238', stroke: '#90a4ae' }, lap);
    txt(lap, 46, 15, '💻 Go online', 'clbl tiny');
    lap.addEventListener('pointerdown', (e) => { e.stopPropagation(); app && app.showTab('plc'); });
  };
  T.inspect = function (c, s) {
    const t = baseInspect.call(this, c, s);
    const B = c.brand && PLC_BRAND[c.brand];
    return B ? `${B.addr(t)} (${B.name} addressing.)` : t;
  };
})();
