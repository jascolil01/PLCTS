'use strict';
/* Electrical prints. Every wire segment is tagged with a terminal so the
 * "live print" overlay can color it by its actual voltage to ground. */
const Schematic = (function () {
  function kit(svg) {
    const segs = [];
    const L = (pts, term) => {
      const e = el('polyline', { points: pts.map(p => p.join(',')).join(' '), class: 'sw' }, svg);
      if (term) segs.push({ e, term });
      return e;
    };
    const T = (x, y, s, cls, anchor) => el('text', { x, y, class: cls || 'st', 'text-anchor': anchor || 'middle', text: s }, svg);
    const S = (tag, a) => el(tag, Object.assign({ class: 'ssym' }, a), svg);
    const dot = (x, y) => el('circle', { cx: x, cy: y, r: 3.2, class: 'sdot' }, svg);
    const wn = (x, y, n) => { el('rect', { x: x - 12, y: y - 18, width: 24, height: 12, rx: 2, class: 'swn' }, svg); T(x, y - 9, n, 'swnt'); };
    const wnv = (x, y, n) => { el('rect', { x: x + 4, y: y - 6, width: 26, height: 12, rx: 2, class: 'swn' }, svg); T(x + 17, y + 3, n, 'swnt'); };
    const tb = (x, y, n) => { el('rect', { x: x - 4, y: y - 4, width: 8, height: 8, class: 'stb' }, svg); if (n) T(x, y + 15, n, 'stbt'); };
    const no = (x, y, lab, ta, tb_, sub) => {
      L([[x, y], [x + 15, y]], ta); L([[x + 25, y], [x + 40, y]], tb_);
      S('line', { x1: x + 15, y1: y - 10, x2: x + 15, y2: y + 10 }); S('line', { x1: x + 25, y1: y - 10, x2: x + 25, y2: y + 10 });
      T(x + 20, y - 15, lab); if (sub) T(x + 20, y + 24, sub, 'sts');
    };
    const nc = (x, y, lab, ta, tb_, sub) => { no(x, y, lab, ta, tb_, sub); S('line', { x1: x + 10, y1: y + 10, x2: x + 30, y2: y - 10 }); };
    const pb = (x, y, lab, ta, tb_, isNC, sub) => {
      L([[x, y], [x + 10, y]], ta); L([[x + 30, y], [x + 40, y]], tb_);
      S('circle', { cx: x + 10, cy: y, r: 2.6 }); S('circle', { cx: x + 30, cy: y, r: 2.6 });
      const by = isNC ? y + 5 : y - 8;
      S('line', { x1: x + 6, y1: by, x2: x + 34, y2: by });
      S('line', { x1: x + 20, y1: by, x2: x + 20, y2: y - 20 });
      S('line', { x1: x + 13, y1: y - 20, x2: x + 27, y2: y - 20 });
      T(x + 20, y - 26, lab); if (sub) T(x + 20, y + 24, sub, 'sts');
    };
    const coil = (cx, y, lab) => { S('circle', { cx, cy: y, r: 13 }); T(cx, y + 4, lab, 'stb2'); };
    const lamp = (cx, y, letter, lab) => {
      S('circle', { cx, cy: y, r: 13 });
      for (const a of [45, 135, 225, 315]) { const p = polar(13, a), q = polar(19, a); S('line', { x1: cx + p[0], y1: y + p[1], x2: cx + q[0], y2: y + q[1] }); }
      T(cx, y + 4, letter, 'stb2'); if (lab) T(cx, y + 34, lab, 'sts');
    };
    const fuseH = (x, y, lab, ta, tb_) => {
      L([[x, y], [x + 8, y]], ta); S('rect', { x: x + 8, y: y - 5, width: 24, height: 10, fill: 'none' }); S('line', { x1: x + 8, y1: y, x2: x + 32, y2: y });
      L([[x + 32, y], [x + 40, y]], tb_); T(x + 20, y - 10, lab);
    };
    const fuseV = (x, y, lab, ta, tb_) => {
      L([[x, y], [x, y + 8]], ta); S('rect', { x: x - 5, y: y + 8, width: 10, height: 24, fill: 'none' }); S('line', { x1: x, y1: y + 8, x2: x, y2: y + 32 });
      L([[x, y + 32], [x, y + 40]], tb_); T(x - 10, y + 24, lab, 'st', 'end');
    };
    const contactV = (x, y, ta, tb_) => {
      L([[x, y], [x, y + 15]], ta); L([[x, y + 25], [x, y + 40]], tb_);
      S('line', { x1: x - 10, y1: y + 15, x2: x + 10, y2: y + 15 }); S('line', { x1: x - 10, y1: y + 25, x2: x + 10, y2: y + 25 });
    };
    const heaterV = (x, y, ta, tb_) => {
      L([[x, y], [x, y + 10]], ta); L([[x, y + 30], [x, y + 40]], tb_);
      S('path', { d: `M${x} ${y + 10} h7 v6 h-14 v6 h14 v6 h-7 v2`, fill: 'none' });
    };
    const discV = (x, y, ta, tb_) => {
      L([[x, y], [x, y + 12]], ta); L([[x, y + 32], [x, y + 44]], tb_);
      S('line', { x1: x, y1: y + 32, x2: x - 12, y2: y + 14 }); S('circle', { cx: x, cy: y + 12, r: 2.4 });
    };
    const gnd = (x, y) => { S('line', { x1: x, y1: y, x2: x, y2: y + 10 }); S('line', { x1: x - 10, y1: y + 10, x2: x + 10, y2: y + 10 }); S('line', { x1: x - 6, y1: y + 14, x2: x + 6, y2: y + 14 }); S('line', { x1: x - 2, y1: y + 18, x2: x + 2, y2: y + 18 }); };
    const box = (x, y, w, h, lab) => { el('rect', { x, y, width: w, height: h, class: 'sbox' }, svg); if (lab) T(x + w / 2, y - 6, lab, 'stb2'); };
    return { segs, L, T, S, dot, wn, wnv, tb, no, nc, pb, coil, lamp, fuseH, fuseV, contactV, heaterV, discV, gnd, box };
  }

  function titleBlock(k, W, H, title, dwg) {
    el('rect', { x: 6, y: 6, width: W - 12, height: H - 12, class: 'sframe' }, k.svgRef);
    el('rect', { x: W - 336, y: H - 70, width: 330, height: 64, class: 'sframe' }, k.svgRef);
    k.T(W - 171, H - 46, title, 'stitle');
    k.T(W - 171, H - 28, `DWG ${dwg}   SHEET 1 OF 1   REV C`, 'sts');
    k.T(W - 171, H - 14, '□ = terminal block   ● = connection   [n] = wire number', 'sts');
  }

  function powerSection(k, ctrlFeedX) {
    const X = [90, 140, 190], { L, T, wnv, discV, fuseV, contactV, heaterV, dot, tb } = k;
    T(140, 30, '480 V 3Φ 60 Hz FROM MCC', 'stb2');
    X.forEach((x, i) => {
      const n = i + 1;
      T(x, 48, 'L' + n, 'stb2');
      L([[x, 54], [x, 80]], `DS.L${n}`);
      discV(x, 80, `DS.L${n}`, `DS.T${n}`);
      L([[x, 124], [x, 160]], `DS.T${n}`); wnv(x, 142, `1L${n}`);
      fuseV(x, 160, 'F' + n, `F${n}.1`, `F${n}.2`);
      L([[x, 200], [x, 290]], `F${n}.2`); wnv(x, 272, `2L${n}`);
      contactV(x, 290, `M.L${n}`, `M.T${n}`);
      L([[x, 330], [x, 370]], `M.T${n}`); wnv(x, 350, `3L${n}`);
      heaterV(x, 370, `OL.L${n}`, `OL.T${n}`);
      L([[x, 410], [x, 470]], `OL.T${n}`); tb(x, 440); wnv(x, 456, `T${n}`);
      L([[x, 470], [140 + (x - 140) * 0.35, 500]], `MTR.T${n}`);
    });
    k.S('line', { x1: 70, y1: 104, x2: 200, y2: 104, 'stroke-dasharray': '4 3' }); T(52, 108, 'DS1', 'st', 'end');
    T(52, 314, 'M1', 'st', 'end'); T(52, 394, 'OL1', 'st', 'end'); T(52, 444, 'TB1', 'st', 'end');
    k.S('circle', { cx: 140, cy: 528, r: 30 }); T(140, 524, 'MTR1', 'stb2'); T(140, 538, '5HP', 'sts'); T(140, 576, 'FLA 7.6 A', 'sts');
    // control transformer taps
    dot(90, 230); dot(140, 250);
    L([[90, 230], [262, 230]], 'F1.2'); L([[140, 250], [262, 250]], 'F2.2');
    k.fuseH(262, 230, 'FU4', 'FU4.1', 'FU4.2'); k.fuseH(262, 250, '', 'FU5.1', 'FU5.2'); T(282, 270, 'FU5');
    L([[302, 230], [340, 230], [340, 300], [350, 300]], 'CT.H1'); k.wn(322, 228, 'H1');
    L([[302, 250], [330, 250], [330, 262], [450, 262], [450, 300], [440, 300]], 'CT.H2');
    k.S('path', { d: 'M350 300 a7.5 7 0 0 1 15 0 a7.5 7 0 0 1 15 0 a7.5 7 0 0 1 15 0 a7.5 7 0 0 1 15 0 a7.5 7 0 0 1 15 0 a7.5 7 0 0 1 15 0', fill: 'none' });
    k.S('line', { x1: 350, y1: 310, x2: 440, y2: 310 }); k.S('line', { x1: 350, y1: 314, x2: 440, y2: 314 });
    k.S('path', { d: 'M350 324 a7.5 7 0 0 0 15 0 a7.5 7 0 0 0 15 0 a7.5 7 0 0 0 15 0 a7.5 7 0 0 0 15 0 a7.5 7 0 0 0 15 0 a7.5 7 0 0 0 15 0', fill: 'none' });
    T(395, 288, 'CT1 480:120V', 'sts'); T(346, 296, 'H1', 'sts', 'end'); T(446, 290, 'H2', 'sts', 'start');
    T(346, 338, 'X1', 'sts', 'end'); T(446, 338, 'X2', 'sts', 'start');
    L([[350, 324], [340, 324], [340, 380], ctrlFeedX], 'CT.X1');
  }

  function buildA(svg) {
    const k = kit(svg); k.svgRef = svg;
    const W = 1200, H = 800;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    titleBlock(k, W, H, 'CONVEYOR 1 MOTOR STARTER', 'E-101');
    const { L, T, dot, wn, tb } = k;
    powerSection(k, [360, 380]);
    k.fuseH(360, 380, 'FU6', 'FU6.1', 'FU6.2');
    // X2 grounded neutral
    L([[440, 324], [450, 324], [450, 350], [1140, 350], [1140, 690]], 'CT.X2'); wn(560, 350, 'X2/0');
    k.gnd(470, 350); dot(470, 350);
    L([[400, 380], [540, 380], [540, 690]], 'FU6.2'); wn(470, 380, '1');
    T(540, 372, 'L (120V)', 'sts', 'end'); T(1150, 344, 'N', 'sts', 'start');
    const RX = 1140;
    // Rung 1
    const y1 = 430;
    T(500, y1 + 4, '1', 'srung');
    dot(540, y1); L([[540, y1], [570, y1]], 'ES.11'); tb(555, y1);
    k.pb(570, y1, 'E-STOP', 'ES.11', 'ES.12', true, '11-12');
    L([[610, y1], [640, y1]], 'ES.12'); wn(625, y1, '2');
    k.pb(640, y1, 'STOP', 'STOP.1', 'STOP.2', true, '1-2');
    L([[680, y1], [760, y1]], 'STOP.2'); wn(735, y1, '3'); tb(705, y1); dot(720, y1);
    k.pb(760, y1, 'START', 'START.3', 'START.4', false, '3-4');
    L([[800, y1], [870, y1]], 'START.4'); wn(845, y1, '4'); tb(815, y1); dot(830, y1);
    k.nc(870, y1, 'OL1', 'OL.95', 'OL.96', '95-96');
    L([[910, y1], [987, y1]], 'OL.96'); wn(950, y1, '5');
    k.coil(1000, y1, 'M1'); L([[1013, y1], [RX, y1]], 'M.A2'); dot(RX, y1);
    T(1060, y1 - 8, 'A1    A2', 'sts');
    // seal-in
    L([[720, y1], [720, y1 + 55], [755, y1 + 55]], 'M.13');
    k.no(755, y1 + 55, 'M1', 'M.13', 'M.14', '13-14');
    L([[795, y1 + 55], [830, y1 + 55], [830, y1]], 'M.14');
    T(900, y1 + 70, '(seal-in / holding contact)', 'sts');
    T(1172, y1 + 4, '2,P', 'sref');
    // Rung 2 run light
    const y2 = 540;
    T(500, y2 + 4, '2', 'srung');
    dot(540, y2); L([[540, y2], [600, y2]], 'M.23');
    k.no(600, y2, 'M1', 'M.23', 'M.24', '23-24');
    L([[640, y2], [987, y2]], 'M.24'); wn(800, y2, '6'); tb(700, y2);
    k.lamp(1000, y2, 'G', 'RUNNING'); L([[1013, y2], [RX, y2]], 'PLG.X2'); dot(RX, y2);
    // Rung 3 OL light
    const y3 = 610;
    T(500, y3 + 4, '3', 'srung');
    dot(540, y3); L([[540, y3], [600, y3]], 'OL.97');
    k.no(600, y3, 'OL1', 'OL.97', 'OL.98', '97-98');
    L([[640, y3], [987, y3]], 'OL.98'); wn(800, y3, '7'); tb(700, y3);
    k.lamp(1000, y3, 'A', 'OVERLOAD'); L([[1013, y3], [RX, y3]], 'PLA.X2'); dot(RX, y3);
    // Rung 4 power light
    const y4 = 680;
    T(500, y4 + 4, '4', 'srung');
    L([[540, y4], [987, y4]], 'PLW.X1'); wn(800, y4, '1'); tb(700, y4);
    k.lamp(1000, y4, 'W', ''); T(1060, y4 + 4, 'POWER ON', 'sts'); L([[1013, y4], [RX, y4]], 'PLW.X2');
    T(560, 740, 'Door devices: E-STOP, STOP, START, pilot lights.  Panel: M1, OL1, TB1.', 'sts', 'start');
    return k.segs;
  }

  function buildB(svg) {
    const k = kit(svg); k.svgRef = svg;
    const W = 1200, H = 900;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    titleBlock(k, W, H, 'CONVEYOR 2 — PLC CONTROL', 'E-201');
    const { L, T, dot, wn, tb, box } = k;
    powerSection(k, [360, 380]);
    k.fuseH(360, 380, 'FU6', 'FU6.1', 'FU6.2');
    L([[440, 324], [450, 324], [450, 350], [520, 350], [520, 335], [540, 335]], 'CT.X2'); k.gnd(470, 350); dot(470, 350); wn(500, 350, '0');
    L([[400, 380], [500, 380], [500, 305], [540, 305]], 'FU6.2'); wn(470, 380, '1');
    // PSU
    box(540, 285, 110, 70, 'PS1 24VDC');
    T(560, 309, 'L', 'sts'); T(560, 339, 'N', 'sts'); T(630, 309, '+V', 'sts'); T(630, 339, '-V', 'sts');
    // +24 distribution
    L([[650, 305], [700, 305]], 'PSU.+V'); wn(680, 305, '100'); dot(700, 305);
    L([[700, 305], [700, 270], [1000, 270]], 'PSU.+V'); T(1006, 274, 'to PLC1 24V', 'sts', 'start');
    L([[700, 305], [740, 305]], 'FU7.1'); k.fuseH(740, 305, 'FU7', 'FU7.1', 'FU7.2');
    L([[700, 305], [700, 420], [740, 420]], 'FU8.1'); k.fuseH(740, 420, 'FU8', 'FU8.1', 'FU8.2');
    // 0V
    L([[650, 335], [680, 335], [680, 370], [1150, 370], [1150, 860]], 'PSU.-V'); wn(720, 370, '0V');
    T(1006, 364, '0V common (bonded to GND)', 'sts', 'start'); k.gnd(690, 370);
    // Input rail 101
    L([[780, 305], [820, 305], [820, 840], [560, 840], [560, 470]], 'FU7.2'); wn(840, 305, '101');
    T(400, 480, 'PLC INPUTS (sinking)', 'stb2');
    const ins = [
      ['I0', 'START', 'START.3', 'START.4', 'pbno', '120', 'START PB'],
      ['I1', 'STOP', 'STOP.1', 'STOP.2', 'pbnc', '121', 'STOP PB (NC)'],
      ['I2', 'RESET', 'RESET.3', 'RESET.4', 'pbno', '122', 'FAULT RESET'],
      ['I3', 'PE1', 'PE.BN', 'PE.BK', 'pe', '123', 'DISCH. PHOTO-EYE'],
      ['I4', 'M1', 'M.13', 'M.14', 'no', '124', 'M1 AUX FEEDBACK'],
      ['I5', 'OL1', 'OL.95', 'OL.96', 'nc', '125', 'OL1 OK'],
    ];
    box(250, 490, 70, 330, '');
    T(285, 834, 'PLC1 IN', 'stb2');
    ins.forEach(([inp, lab, ta, tbb, kind, w, desc], i) => {
      const y = 515 + i * 52;
      dot(560, y);
      const pin = 'PLC.' + inp;
      if (kind === 'pbno' || kind === 'pbnc') { L([[560, y], [520, y]], ta); k.pb(480, y, lab, tbb, ta, kind === 'pbnc'); tb(535, y); }
      else if (kind === 'pe') { L([[560, y], [520, y]], ta); k.box(484, y - 12, 36, 24, ''); T(502, y + 4, 'PE', 'sts'); k.S('path', { d: `M478 ${y - 4} l-8 -6 M478 ${y + 4} l-8 6`, fill: 'none' }); T(502, y - 18, 'PE1 PNP', 'st'); tb(535, y); }
      else if (kind === 'no') { L([[560, y], [520, y]], ta); k.no(480, y, lab, tbb, ta); }
      else { L([[560, y], [520, y]], ta); k.nc(480, y, lab, tbb, ta); }
      L([[480, y], [320, y]], kind === 'pe' ? 'PE.BK' : tbb);
      wn(420, y, w); if (kind !== 'no' && kind !== 'nc') tb(360, y);
      T(285, y + 4, inp, 'stb2'); T(400, y + 22, desc, 'sts');
    });
    L([[285, 820], [285, 860], [1150, 860]], 'PLC.M'); T(300, 852, 'M (input common) → 0V', 'sts', 'start');
    T(600, 532, 'PE1 BU → 0V', 'sts', 'start');
    // Output side
    L([[780, 420], [880, 420]], 'FU8.2'); wn(845, 420, '110'); tb(865, 420);
    k.pb(880, 420, 'E-STOP', 'ES.11', 'ES.12', true, '11-12');
    L([[920, 420], [960, 420], [960, 470]], 'ES.12'); wn(945, 420, '111'); tb(960, 445);
    T(970, 462, 'PLC1 L+ (output supply)', 'sts', 'start');
    box(930, 470, 60, 180, '');
    T(960, 664, 'PLC1 OUT', 'stb2');
    L([[960, 470], [960, 478]], 'PLC.L+');
    const outs = [['Q0', 'M.A1', '130', 'coil', 'M1', 'M1 COIL 24VDC', 'M.A2'], ['Q1', 'PLG.X1', '131', 'lamp', 'G', 'RUNNING', 'PLG.X2'], ['Q2', 'PLR.X1', '132', 'lamp', 'R', 'FAULT', 'PLR.X2']];
    outs.forEach(([q, ta, w, kind, lab, desc, tret], i) => {
      const y = 510 + i * 55;
      T(960, y + 4, q, 'stb2');
      L([[990, y], [1067, y]], ta); wn(1030, y, w); if (kind === 'lamp') tb(1010, y);
      if (kind === 'coil') k.coil(1080, y, lab); else k.lamp(1080, y, lab);
      L([[1093, y], [1150, y]], tret); dot(1150, y);
      T(1080, y + 28, desc, 'sts');
    });
    T(870, 700, 'Sourcing outputs: Q0-Q2 switch +24 V', 'sts', 'start');
    T(870, 716, 'from L+ to the load when the program', 'sts', 'start');
    T(870, 732, 'turns them on. E-STOP removes L+.', 'sts', 'start');
    return k.segs;
  }

  function build(machineId, svg) {
    svg.innerHTML = '';
    if (machineId === 'A') return buildA(svg);
    if (machineId === 'B') return buildB(svg);
    return SchematicsExtra[machineId](svg, kit, titleBlock);
  }
  function colorize(segs, sim, live) {
    for (const s of segs) {
      let cls = 'sw';
      if (live) {
        const a = sim.vac(s.term, 'GND'), d = Math.abs(sim.vdc(s.term, 'GND'));
        if (a > 200) cls += ' v480'; else if (a > 60) cls += ' v120'; else if (d > 12) cls += ' v24';
      }
      if (s.e.getAttribute('class') !== cls) s.e.setAttribute('class', cls);
    }
  }
  return { build, colorize };
})();
