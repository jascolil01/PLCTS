'use strict';
/* Prints for the phase-2 machines */
(function () {
  const { feed, ct, rung, rails } = SchematicsExtra._h;
  const sheet = (svg, kit, titleBlock, W, H, title, dwg) => { const k = kit(svg); k.svgRef = svg; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); titleBlock(k, W, H, title, dwg); return k; };

  /* ---------------- K: wye-delta starter ---------------- */
  function K(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1400, 920, 'DUST COLLECTOR FAN  Y-Δ STARTER', 'E-701');
    const X = [90, 140, 190], XD = [270, 320, 370], XS = [460, 510, 560];
    feed(k, X);
    X.forEach((x, i) => {
      const n = i + 1;
      k.L([[x, 200], [x, 270]], `F${n}.2`); k.wnv(x, 236, `2L${n}`);
      k.dot(x, 252); k.L([[x, 252], [XD[i], 252], [XD[i], 270]], `KD.L${n}`);
      k.contactV(x, 270, `KM.L${n}`, `KM.T${n}`); k.L([[x, 310], [x, 330]], `OL.L${n}`);
      k.heaterV(x, 330, `OL.L${n}`, `OL.T${n}`); k.L([[x, 370], [x, 520]], `OL.T${n}`); k.tb(x, 450); k.wnv(x, 480, `T${n}`);
      k.contactV(XD[i], 270, `KD.L${n}`, `KD.T${n}`);
    });
    k.T(52, 294, 'KM', 'st', 'end'); k.T(52, 354, 'OL1', 'st', 'end'); k.T(395, 294, 'KD', 'st', 'start');
    const dT = ['T6', 'T4', 'T5'];
    XD.forEach((x, i) => { k.L([[x, 310], [x, 520]], `KD.T${i + 1}`); k.tb(x, 450); k.wnv(x, 480, dT[i]); });
    // star contactor taps T4, T5, T6
    [[XD[1], XS[0], 'KS.L1', 380], [XD[2], XS[1], 'KS.L2', 392], [XD[0], XS[2], 'KS.L3', 404]].forEach(([xf, xs, t, y], i) => {
      k.dot(xf, y); k.L([[xf, y], [xs, y], [xs, 420]], t);
      k.contactV(xs, 420, t, `KS.T${i + 1}`);
    });
    k.L([[XS[0], 460], [XS[0], 476], [XS[2], 476], [XS[2], 460]], 'KS.T1'); k.L([[XS[1], 460], [XS[1], 476]], 'KS.T2'); k.dot(XS[1], 476);
    k.T(585, 444, 'KS', 'st', 'start'); k.T(510, 494, 'star point (SP)', 'sts');
    k.box(60, 520, 340, 74, '');
    ['T1', 'T2', 'T3'].forEach((t, i) => k.T(X[i], 536, t, 'sts')); dT.forEach((t, i) => k.T(XD[i], 536, t, 'sts'));
    k.T(230, 562, 'MTR1  25 HP  6-lead  FLA 34 A', 'stb2'); k.T(230, 580, 'windings T1-T4 · T2-T5 · T3-T6', 'sts');
    k.T(40, 640, 'START: KM + KS → windings in STAR (277 V each).', 'sts', 'start');
    k.T(40, 656, 'After KT times out: KS drops, KD closes → DELTA (480 V each).', 'sts', 'start');
    k.T(40, 672, 'KS and KD are electrically AND mechanically interlocked —', 'sts', 'start');
    k.T(40, 688, 'both closed at once = line-to-line short.', 'sts', 'start');
    k.T(40, 712, 'OL1 is in the winding (delta) circuit: set to FLA ÷ √3 = 19.6 A.', 'sts', 'start');
    const c = ct(k, 900, 210, 880);
    const xl = 650, xr = 1350, LX = 1290;
    k.L([c.x1, [xl, c.x1[1]]], 'FU6.2');
    rails(k, xl, xr, c.x1[1], 840, 'FU6.2', 'CT.X2', '1', '0');
    k.L([c.x2, [c.x2[0], 300], [xr, 300], [xr, c.x1[1]]], 'CT.X2');
    const y1 = 380;
    const p1 = rung(k, { n: 1, y: y1, x0: xl, lx: 1010, rx: xr, items: [
      { s: 'pbnc', lab: 'E-STOP', a: 'ES.11', b: 'ES.12', w: '2', sub: '11-12', tb: 1 },
      { s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', w: '3', sub: '1-2' },
      { s: 'pbno', lab: 'START', a: 'START.3', b: 'START.4', w: '4', sub: '3-4', tb: 1 },
      { s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', w: '5', sub: '95-96' }],
      load: { s: 'coil', lab: 'KM', a: 'KM.A1', ret: 'KM.A2', sub: 'MAIN' },
      seal: { from: 2, to: 2, item: { s: 'no', lab: 'KM', a: 'KM.13', b: 'KM.14', sub: '13-14' } } });
    const n5 = p1[3] + 50;
    k.dot(n5, y1); k.L([[n5, y1], [n5, 640]], 'KT.A1');
    rung(k, { y: 480, x0: n5, lx: LX, rx: xr, items: [], load: { s: 'coil', lab: 'KT', a: 'KT.A1', ret: 'KT.A2', sub: 'on-delay 5 s' } });
    k.T(xl - 30, 484, '2', 'srung');
    rung(k, { y: 560, x0: n5, lx: LX, rx: xr, items: [
      { s: 'nc', lab: 'KT', a: 'KT.15', b: 'KT.16', w: '6', sub: '15-16 Y' },
      { s: 'nc', lab: 'KD', a: 'KD.21', b: 'KD.22', w: '7', sub: '21-22' }],
      load: { s: 'coil', lab: 'KS', a: 'KS.A1', ret: 'KS.A2', sub: 'STAR' } });
    k.T(xl - 30, 564, '3', 'srung');
    rung(k, { y: 640, x0: n5, lx: LX, rx: xr, items: [
      { s: 'no', lab: 'KT', a: 'KT.15', b: 'KT.18', w: '8', sub: '15-18 Δ' },
      { s: 'nc', lab: 'KS', a: 'KS.21', b: 'KS.22', w: '9', sub: '21-22' }],
      load: { s: 'coil', lab: 'KD', a: 'KD.A1', ret: 'KD.A2', sub: 'DELTA' } });
    k.T(xl - 30, 644, '4', 'srung');
    k.T(n5 + 120, 600, 'KT 15-16 opens / 15-18 closes after 5 s', 'sts');
    rung(k, { n: 5, y: 700, x0: xl, lx: LX, rx: xr, items: [{ s: 'no', lab: 'KS', a: 'KS.13', b: 'KS.14', w: '10', sub: '13-14', tb: 1 }], load: { s: 'lamp', letter: 'Y', lab: 'STARTING (Y)', a: 'PLS.X1', ret: 'PLS.X2' } });
    rung(k, { n: 6, y: 760, x0: xl, lx: LX, rx: xr, items: [{ s: 'no', lab: 'KD', a: 'KD.13', b: 'KD.14', w: '12', sub: '13-14', tb: 1 }], load: { s: 'lamp', letter: 'G', lab: 'RUNNING (Δ)', a: 'PLG.X1', ret: 'PLG.X2' } });
    rung(k, { n: 7, y: 820, x0: xl, lx: LX, rx: xr, items: [{ s: 'no', lab: 'OL1', a: 'OL.97', b: 'OL.98', w: '11', sub: '97-98', tb: 1 }], load: { s: 'lamp', letter: 'A', lab: 'OVERLOAD', a: 'PLA.X1', ret: 'PLA.X2' } });
    return k.segs;
  }

  /* ---------------- L: two-speed starter ---------------- */
  function L(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1400, 960, 'TRANSFER CONVEYOR  TWO-SPEED', 'E-801');
    const X = [90, 140, 190], XH = [300, 350, 400];
    feed(k, X);
    X.forEach((x, i) => {
      const n = i + 1;
      k.L([[x, 200], [x, 280]], `F${n}.2`); k.wnv(x, 236, `2L${n}`);
      k.dot(x, 256); k.L([[x, 256], [XH[i], 256], [XH[i], 280]], `KF.L${n}`);
      k.contactV(x, 280, `KSL.L${n}`, `KSL.T${n}`); k.L([[x, 320], [x, 340]], `OL1.L${n}`);
      k.heaterV(x, 340, `OL1.L${n}`, `OL1.T${n}`); k.L([[x, 380], [x, 520]], `OL1.T${n}`); k.tb(x, 450); k.wnv(x, 480, `T${n}`);
      k.contactV(XH[i], 280, `KF.L${n}`, `KF.T${n}`); k.L([[XH[i], 320], [XH[i], 340]], `OL2.L${n}`);
      k.heaterV(XH[i], 340, `OL2.L${n}`, `OL2.T${n}`); k.L([[XH[i], 380], [XH[i], 520]], `OL2.T${n}`); k.tb(XH[i], 450); k.wnv(XH[i], 480, `T1${n}`);
    });
    k.T(52, 304, 'KL', 'st', 'end'); k.T(52, 364, 'OL1', 'st', 'end'); k.T(425, 304, 'KH', 'st', 'start'); k.T(425, 364, 'OL2', 'st', 'start');
    k.box(60, 520, 380, 74, '');
    ['T1', 'T2', 'T3'].forEach((t, i) => k.T(X[i], 536, t, 'sts')); ['T11', 'T12', 'T13'].forEach((t, i) => k.T(XH[i], 536, t, 'sts'));
    k.T(250, 562, 'MTR1  2-speed  2-winding', 'stb2'); k.T(250, 580, 'LOW 900 rpm 4.5 A · HIGH 1800 rpm 8.2 A', 'sts');
    k.T(40, 640, 'KL (LOW) and KH (HIGH) are electrically and mechanically interlocked.', 'sts', 'start');
    k.T(40, 656, 'Each winding has its own overload; either OL trip stops both speeds.', 'sts', 'start');
    k.T(40, 672, 'Press STOP before changing speed.', 'sts', 'start');
    const c = ct(k, 900, 210, 880);
    const xl = 650, xr = 1350, bus = 1290, LX = 1230;
    k.L([c.x1, [xl, c.x1[1]]], 'FU6.2');
    rails(k, xl, xr, c.x1[1], 860, 'FU6.2', 'CT.X2', '1', '0');
    k.L([c.x2, [c.x2[0], 300], [xr, 300], [xr, c.x1[1]]], 'CT.X2');
    const y1 = 400, y2 = 520;
    const p1 = rung(k, { n: 1, y: y1, x0: xl, lx: LX, rx: bus, items: [
      { s: 'pbnc', lab: 'E-STOP', a: 'ES.11', b: 'ES.12', w: '2', sub: '11-12', tb: 1 },
      { s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', w: '3', sub: '1-2' },
      { s: 'pbno', lab: 'LOW', a: 'SLOW.3', b: 'SLOW.4', w: '4', sub: '3-4', tb: 1 },
      { s: 'nc', lab: 'KH', a: 'KF.21', b: 'KF.22', w: '5', sub: '21-22' }],
      load: { s: 'coil', lab: 'KL', a: 'KSL.A1', ret: 'KSL.A2', sub: 'LOW' },
      seal: { from: 2, to: 2, item: { s: 'no', lab: 'KL', a: 'KSL.13', b: 'KSL.14', sub: '13-14' } } });
    const n3 = p1[1] + 50;
    k.dot(n3, y1); k.L([[n3, y1], [n3, y2]], 'FAST.3');
    const p2 = rung(k, { y: y2, x0: n3, lx: LX, rx: bus, dot: false, items: [
      { s: 'pbno', lab: 'HIGH', a: 'FAST.3', b: 'FAST.4', w: '6', sub: '3-4', tb: 1 },
      { s: 'nc', lab: 'KL', a: 'KSL.21', b: 'KSL.22', w: '7', sub: '21-22' }],
      load: { s: 'coil', lab: 'KH', a: 'KF.A1', ret: 'KF.A2', sub: 'HIGH' },
      seal: { from: 0, to: 0, item: { s: 'no', lab: 'KH', a: 'KF.13', b: 'KF.14', sub: '13-14' } } });
    k.T(xl - 30, y2 + 4, '2', 'srung');
    k.L([[bus, y1], [bus, 800]], 'OL1.95'); k.wnv(bus, 470, '8');
    const n5 = p1[3] + 50, n7 = p2[1] + 50;
    k.dot(n5, y1); k.L([[n5, y1], [n5, 630], [LX - 13, 630]], 'PLA.X1'); k.lamp(LX, 630, 'A', 'LOW'); k.L([[LX + 13, 630], [xr, 630]], 'PLA.X2'); k.dot(xr, 630);
    k.dot(n7, y2); k.L([[n7, y2], [n7, 690], [LX - 13, 690]], 'PLG.X1'); k.lamp(LX, 690, 'G', 'HIGH'); k.L([[LX + 13, 690], [xr, 690]], 'PLG.X2'); k.dot(xr, 690);
    k.L([[LX + 13, 630], [LX + 20, 630]], 'PLA.X2');
    rung(k, { n: 3, y: 760, x0: xl, lx: 1100, rx: xr, items: [{ s: 'no', lab: 'OL1', a: 'OL1.97', b: 'OL1.98', w: '10', sub: '97-98' }],
      load: { s: 'lamp', letter: 'R', lab: 'OVERLOAD', a: 'PLR.X1', ret: 'PLR.X2' }, seal: { from: 0, to: 0, item: { s: 'no', lab: 'OL2', a: 'OL2.97', b: 'OL2.98', sub: '97-98' } } });
    k.L([[bus, 800], [bus - 220, 800], [bus - 220, 830], [bus - 200, 830]], 'OL1.95');
    k.nc(bus - 200, 830, 'OL1', 'OL1.95', 'OL1.96', '95-96');
    k.L([[bus - 160, 830], [bus - 120, 830]], 'OL1.96'); k.wn(bus - 140, 830, '9');
    k.nc(bus - 120, 830, 'OL2', 'OL2.95', 'OL2.96', '95-96'); k.L([[bus - 80, 830], [xr, 830]], 'OL2.96'); k.dot(xr, 830);
    k.T(bus - 230, 816, 'coil returns (wire 8)', 'sts', 'end');
    return k.segs;
  }

  /* ---------------- M: split-system AC ---------------- */
  function M(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1300, 880, 'SPLIT SYSTEM A/C  3 TON', 'H-101');
    const X = [100, 190];
    k.T(145, 30, '240 V 1Φ FROM HOUSE PANEL', 'stb2');
    X.forEach((x, i) => {
      const n = i + 1;
      k.T(x, 48, 'L' + n, 'stb2'); k.L([[x, 54], [x, 80]], `DS.L${n}`); k.discV(x, 80, `DS.L${n}`, `DS.T${n}`);
      k.L([[x, 124], [x, 150]], `DS.T${n}`); k.wnv(x, 136, `1L${n}`);
      k.fuseV(x, 150, 'F' + n, `F${n}.1`, `F${n}.2`); k.L([[x, 190], [x, 400]], `F${n}.2`); k.wnv(x, 205, `L${n}`);
    });
    k.S('line', { x1: 80, y1: 104, x2: 210, y2: 104, 'stroke-dasharray': '4 3' }); k.T(62, 108, 'DS1', 'st', 'end');
    // control transformer
    k.dot(100, 230); k.dot(190, 250);
    k.L([[100, 230], [380, 230], [380, 262]], 'TR.H1'); k.L([[190, 250], [470, 250], [470, 262]], 'TR.H2');
    k.S('path', { d: 'M380 262 ' + Array(6).fill('a7.5 7 0 0 1 15 0').join(' '), fill: 'none' });
    k.S('line', { x1: 380, y1: 272, x2: 470, y2: 272 }); k.S('line', { x1: 380, y1: 276, x2: 470, y2: 276 });
    k.S('path', { d: 'M380 286 ' + Array(6).fill('a7.5 7 0 0 0 15 0').join(' '), fill: 'none' });
    k.T(425, 322, 'TR1 240:24 V 40 VA', 'sts');
    k.L([[380, 286], [380, 300], [540, 300]], 'TR.X1'); k.fuseH(540, 300, 'FU1 3A', 'FU1.1', 'FU1.2');
    k.L([[470, 286], [470, 330]], 'TR.X2'); k.gnd(470, 330);
    // indoor blower
    k.dot(100, 330); k.no(220, 330, 'IFR', 'IFR.23', 'IFR.24', '23-24'); k.L([[100, 330], [220, 330]], 'IFR.23');
    k.L([[260, 330], [300, 330], [300, 360]], 'BLW.COM'); k.wn(285, 330, 'BL');
    k.S('circle', { cx: 300, cy: 380, r: 20 }); k.T(300, 384, 'BLW', 'sts');
    k.L([[300, 400], [300, 420], [190, 420]], 'BLW.RUN'); k.dot(190, 420); k.T(330, 384, 'indoor blower (cap on motor)', 'sts', 'start');
    // outdoor contactor
    k.L([[100, 400], [100, 440]], 'CC.L1'); k.L([[190, 420], [190, 440]], 'CC.L2'); k.tb(100, 420); k.tb(190, 432);
    k.contactV(100, 440, 'CC.L1', 'CC.T1'); k.contactV(190, 440, 'CC.L2', 'CC.T2'); k.T(62, 464, 'CC', 'st', 'end');
    k.L([[100, 480], [100, 600]], 'CC.T1'); k.wnv(100, 500, 'T1'); k.L([[190, 480], [190, 560]], 'CC.T2'); k.wnv(190, 500, 'T2');
    // compressor
    k.S('circle', { cx: 145, cy: 650, r: 40 }); k.T(145, 646, 'CMP', 'stb2'); k.T(145, 662, 'C  R  S', 'sts');
    k.L([[100, 600], [120, 615]], 'CMP.C'); k.L([[190, 560], [190, 600], [160, 612]], 'CMP.R');
    k.T(92, 606, 'C', 'sts', 'end'); k.T(196, 606, 'R', 'sts', 'start');
    // run capacitor HERM-C between R (T2) and S
    k.dot(190, 540); k.L([[190, 540], [300, 540]], 'CAP.C'); k.S('line', { x1: 300, y1: 528, x2: 300, y2: 552 }); k.S('path', { d: 'M310 528 q-6 12 0 24', fill: 'none' });
    k.L([[308, 540], [360, 540], [360, 700], [190, 700], [175, 683]], 'CAP.HERM'); k.T(330, 522, 'HERM 35 µF', 'sts'); k.wnv(360, 620, 'HRM'); k.T(196, 690, 'S', 'sts', 'start');
    // condenser fan
    k.dot(100, 590); k.L([[100, 590], [440, 590], [440, 620]], 'OFM.COM');
    k.S('circle', { cx: 460, cy: 650, r: 30 }); k.T(460, 654, 'OFM', 'stb2');
    k.dot(300, 540); k.L([[300, 540], [300, 500], [520, 500], [520, 640], [490, 650]], 'OFM.RUN');
    k.L([[300, 540], [300, 560], [400, 560]], 'CAP.C'); k.S('line', { x1: 400, y1: 548, x2: 400, y2: 572 }); k.S('path', { d: 'M410 548 q-6 12 0 24', fill: 'none' });
    k.L([[408, 560], [430, 560], [430, 600], [470, 600], [470, 620]], 'OFM.START'); k.T(410, 588, 'FAN 5 µF', 'sts'); k.wnv(470, 606, 'FN');
    k.T(460, 700, 'condenser fan (PSC)', 'sts'); k.T(145, 712, 'compressor (PSC)', 'sts');
    // 24 V ladder
    const xl = 640, xr = 1200;
    k.L([[580, 300], [xl, 300]], 'FU1.2'); k.T(610, 292, 'R', 'swnt');
    rails(k, xl, xr, 300, 520, 'FU1.2', 'TR.X2', 'R (24 V)', 'C');
    k.L([[470, 316], [xr, 316]], 'TR.X2'); k.dot(470, 316);
    rung(k, { n: 1, y: 380, x0: xl, lx: 1120, rx: xr, items: [
      { s: 'no', lab: 'T-STAT Y', a: 'TS.R', b: 'TS.Y', w: 'Y', sub: 'cool call', tb: 1 },
      { s: 'nc', lab: 'LPS', a: 'LPS.1', b: 'LPS.2', w: 'Y1', sub: 'opens <50 psig', tb: 1 },
      { s: 'nc', lab: 'HPS', a: 'HPS.1', b: 'HPS.2', w: 'Y2', sub: 'opens >610 psig' }],
      load: { s: 'coil', lab: 'CC', a: 'CC.A1', ret: 'CC.A2', sub: '24 VAC' } });
    rung(k, { n: 2, y: 470, x0: xl, lx: 1120, rx: xr, items: [{ s: 'no', lab: 'T-STAT G', a: 'TS.R', b: 'TS.G', w: 'G', sub: 'fan call', tb: 1 }],
      load: { s: 'coil', lab: 'IFR', a: 'IFR.A1', ret: 'IFR.A2', sub: 'fan relay' } });
    k.T(xl, 580, 'Thermostat closes R→Y (cooling) and R→G (indoor fan). Y runs through the', 'sts', 'start');
    k.T(xl, 596, 'low- and high-pressure switches to the contactor coil in the outdoor unit.', 'sts', 'start');
    k.T(xl, 612, 'C (common) is grounded at the transformer.', 'sts', 'start');
    k.T(xl, 640, 'Normal (R-410A, 95 °F): suction ≈ 118 psig, head ≈ 330 psig. Compressor RLA 11.2 A, LRA 58 A.', 'sts', 'start');
    k.T(xl, 656, 'Good compressor windings: C-R 1.8 Ω, C-S 3.9 Ω, R-S 5.7 Ω. Capacitor 35/5 µF ±6 %.', 'sts', 'start');
    return k.segs;
  }

  /* ---------------- N: air compressor ---------------- */
  function N(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1300, 880, 'PLANT AIR COMPRESSOR', 'E-901');
    const X = [90, 140, 190];
    feed(k, X);
    X.forEach((x, i) => {
      const n = i + 1;
      k.L([[x, 200], [x, 290]], `F${n}.2`); k.wnv(x, 272, `2L${n}`);
      k.contactV(x, 290, `M.L${n}`, `M.T${n}`); k.L([[x, 330], [x, 370]], `M.T${n}`);
      k.heaterV(x, 370, `OL.L${n}`, `OL.T${n}`); k.L([[x, 410], [x, 470]], `OL.T${n}`);
    });
    k.T(52, 314, 'M1', 'st', 'end'); k.T(52, 394, 'OL1', 'st', 'end');
    SchematicsExtra._h.motor(k, 510, X, 'COMPRESSOR');
    const c = ct(k, 420, 220, 400);
    const xl = 580, xr = 1240, LX = 1170;
    k.L([c.x1, [xl, c.x1[1]]], 'FU6.2');
    rails(k, xl, xr, c.x1[1], 760, 'FU6.2', 'CT.X2', '1', '0');
    k.L([c.x2, [c.x2[0], 320], [xr, 320], [xr, c.x1[1]]], 'CT.X2');
    rung(k, { n: 1, y: 400, x0: xl, lx: LX, rx: xr, items: [
      { s: 'pbnc', lab: 'E-STOP', a: 'ES.11', b: 'ES.12', w: '2', sub: '11-12', tb: 1 },
      { s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', w: '3', sub: '1-2' },
      { s: 'pbno', lab: 'START', a: 'START.3', b: 'START.4', w: '4', sub: '3-4', tb: 1 },
      { s: 'nc', lab: 'HTS', a: 'HTS.1', b: 'HTS.2', w: '5', sub: 'opens 225 °F', tb: 1 },
      { s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', w: '6', sub: '95-96' }],
      load: { s: 'coil', lab: 'M1', a: 'M.A1', ret: 'M.A2' },
      seal: { from: 2, to: 2, item: { s: 'no', lab: 'M1', a: 'M.13', b: 'M.14', sub: '13-14' } } });
    const p2 = rung(k, { n: 2, y: 510, x0: xl, lx: LX, rx: xr, items: [
      { s: 'no', lab: 'M1', a: 'M.23', b: 'M.24', w: '7', sub: '23-24', tb: 1 },
      { s: 'nc', lab: 'PS1', a: 'PS.1', b: 'PS.2', w: '8', sub: 'opens 125 / closes 105 psi' }],
      load: { s: 'box', lab: 'SV', a: 'SV.1', ret: 'SV.2', sub: 'unloader (load)' } });
    const n7 = p2[0] + 50, n8 = p2[1] + 50;
    k.dot(n7, 510); k.L([[n7, 510], [n7, 690], [LX - 13, 690]], 'PLG.X1'); k.lamp(LX, 690, 'G', 'RUNNING'); k.L([[LX + 13, 690], [xr, 690]], 'PLG.X2'); k.dot(xr, 690);
    k.dot(n8, 510); k.L([[n8, 510], [n8, 590], [LX - 13, 590]], 'PLA.X1'); k.lamp(LX, 590, 'A', 'LOADED'); k.L([[LX + 13, 590], [xr, 590]], 'PLA.X2'); k.dot(xr, 590);
    k.dot(n7 - 30, 510); k.L([[n7 - 30, 510], [n7 - 30, 640], [760, 640]], 'DT.L'); k.box(760, 628, 60, 24, ''); k.T(790, 644, 'DT1', 'sts');
    k.L([[820, 640], [930, 640]], 'DT.OUT'); k.wn(870, 640, '9'); k.box(930, 628, 44, 24, ''); k.T(952, 644, 'DV', 'sts'); k.L([[974, 640], [xr, 640]], 'DV.2'); k.dot(xr, 640);
    k.T(790, 668, 'drain timer: 2.5 s every 20 s', 'sts');
    k.T(30, 640, 'PS1 (NC) energizes the unloader solenoid SV → pump LOADS.', 'sts', 'start');
    k.T(30, 656, 'At 125 psi PS1 opens → SV drops → pump UNLOADS (motor keeps running).', 'sts', 'start');
    k.T(30, 672, 'Receiver safety valve: 150 psi. HTS stops the compressor above 225 °F.', 'sts', 'start');
    return k.segs;
  }

  /* ---------------- Q: batch oven ---------------- */
  function Q(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1400, 960, 'BATCH OVEN  TEMPERATURE CONTROL', 'E-1001');
    const X = [90, 140, 190], XH = [290, 340, 390];
    feed(k, X);
    X.forEach((x, i) => {
      const n = i + 1;
      k.L([[x, 200], [x, 290]], `F${n}.2`); k.wnv(x, 236, `2L${n}`);
      k.dot(x, 256); k.L([[x, 256], [XH[i], 256], [XH[i], 290]], `HC.L${n}`);
      k.contactV(x, 290, `MF.L${n}`, `MF.T${n}`); k.L([[x, 330], [x, 350]], `OL.L${n}`);
      k.heaterV(x, 350, `OL.L${n}`, `OL.T${n}`); k.L([[x, 390], [x, 470]], `OL.T${n}`);
      k.contactV(XH[i], 290, `HC.L${n}`, `HC.T${n}`);
    });
    k.T(52, 314, 'MF', 'st', 'end'); k.T(52, 374, 'OL1', 'st', 'end'); k.T(415, 314, 'HC', 'st', 'start');
    SchematicsExtra._h.motor(k, 510, X, 'FAN 2HP');
    k.T(140, 610, 'PTC P1-P2 → PTR T1-T2', 'sts');
    // SSR on phases 1 & 2
    [0, 1].forEach(i => { k.L([[XH[i], 330], [XH[i], 380]], `SSR.L${i + 1}`); k.box(XH[i] - 14, 380, 28, 30, ''); k.T(XH[i], 400, 'SSR', 'sts'); k.L([[XH[i], 410], [XH[i], 480]], `SSR.T${i + 1}`); k.wnv(XH[i], 450, `H${i + 1}`); });
    k.L([[XH[2], 330], [XH[2], 480]], 'HC.T3'); k.wnv(XH[2], 450, 'H3');
    k.box(270, 480, 140, 50, ''); k.T(340, 500, 'HTR 6 kW (Δ)', 'stb2'); k.T(340, 518, '3 × 115 Ω', 'sts');
    k.T(420, 404, '+/− 12 VDC from TIC-1 O+/O−', 'sts', 'start');
    const c = ct(k, 620, 230, 600);
    const xl = 700, xr = 1350, LX = 1290;
    k.L([c.x1, [xl, c.x1[1]]], 'FU6.2');
    rails(k, xl, xr, c.x1[1], 760, 'FU6.2', 'CT.X2', '1', '0');
    k.L([c.x2, [c.x2[0], 330], [xr, 330], [xr, c.x1[1]]], 'CT.X2');
    rung(k, { n: 1, y: 410, x0: xl, lx: LX, rx: xr, items: [
      { s: 'pbnc', lab: 'E-STOP', a: 'ES.11', b: 'ES.12', w: '2', sub: '11-12', tb: 1 },
      { s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', w: '3', sub: '1-2' },
      { s: 'pbno', lab: 'START', a: 'START.3', b: 'START.4', w: '4', sub: '3-4', tb: 1 },
      { s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', w: '5', sub: '95-96' },
      { s: 'no', lab: 'PTR', a: 'PTR.11', b: 'PTR.14', w: '6', sub: '11-14 (motor OK)' }],
      load: { s: 'coil', lab: 'MF', a: 'MF.A1', ret: 'MF.A2', sub: 'fan' },
      seal: { from: 2, to: 2, item: { s: 'no', lab: 'MF', a: 'MF.13', b: 'MF.14', sub: '13-14' } } });
    const p2 = rung(k, { n: 2, y: 530, x0: xl, lx: LX, rx: xr, items: [
      { s: 'no', lab: 'MF', a: 'MF.23', b: 'MF.24', w: '7', sub: '23-24', tb: 1 },
      { s: 'no', lab: 'AFS', a: 'AFS.1', b: 'AFS.2', w: '8', sub: 'airflow proven', tb: 1 },
      { s: 'no', lab: 'TSHH', a: 'HL.C', b: 'HL.NO', w: '9', sub: 'C-NO (limit OK)', tb: 1 }],
      load: { s: 'coil', lab: 'HC', a: 'HC.A1', ret: 'HC.A2', sub: 'heat' } });
    const n7 = p2[0] + 50;
    k.dot(n7, 530); k.L([[n7, 530], [n7, 610], [LX - 13, 610]], 'PLG.X1'); k.lamp(LX, 610, 'G', 'FAN RUN'); k.L([[LX + 13, 610], [xr, 610]], 'PLG.X2'); k.dot(xr, 610);
    rung(k, { n: 3, y: 670, x0: xl, lx: LX, rx: xr, items: [{ s: 'no', lab: 'HC', a: 'HC.13', b: 'HC.14', w: '10', sub: '13-14', tb: 1 }], load: { s: 'lamp', letter: 'A', lab: 'HEAT ON', a: 'PLA.X1', ret: 'PLA.X2' } });
    rung(k, { n: 4, y: 740, x0: xl, lx: LX, rx: xr, items: [{ s: 'no', lab: 'TSHH', a: 'HL.A', b: 'HL.AL', w: '11', sub: 'alarm (tripped)' }], load: { s: 'lamp', letter: 'R', lab: 'HIGH LIMIT', a: 'PLR.X1', ret: 'PLR.X2' } });
    // instrumentation
    const y0 = 690;
    k.T(40, y0, 'INSTRUMENTS (all powered from wire 1 / 0)', 'stb2', 'start');
    k.box(40, y0 + 14, 120, 50, ''); k.T(100, y0 + 34, 'TE-1 type K', 'sts'); k.T(100, y0 + 50, 'in oven', 'sts');
    k.L([[160, y0 + 30], [260, y0 + 30]], 'TCK.+'); k.wn(210, y0 + 30, 'K+'); k.L([[160, y0 + 48], [260, y0 + 48]], 'TCK.-'); k.wn(210, y0 + 48, 'K−');
    k.box(260, y0 + 14, 120, 50, ''); k.T(320, y0 + 34, 'TIC-1 PID', 'sts'); k.T(320, y0 + 50, 'SV 200 °C', 'sts');
    k.L([[380, y0 + 39], [460, y0 + 39]], 'TCC.O+'); k.wn(420, y0 + 39, 'S+'); k.T(470, y0 + 43, '→ SSR1 (+/−)', 'sts', 'start');
    k.box(40, y0 + 84, 120, 50, ''); k.T(100, y0 + 104, 'TE-2 type J', 'sts'); k.T(100, y0 + 120, 'in oven', 'sts');
    k.L([[160, y0 + 109], [260, y0 + 109]], 'HTC.+'); k.wn(210, y0 + 109, 'J+');
    k.box(260, y0 + 84, 120, 50, ''); k.T(320, y0 + 104, 'TSHH high-limit', 'sts'); k.T(320, y0 + 120, 'trips 260 °C, latches', 'sts');
    k.box(40, y0 + 154, 120, 50, ''); k.T(100, y0 + 174, 'TE-3 Pt100', 'sts'); k.T(100, y0 + 190, '3-wire', 'sts');
    k.L([[160, y0 + 166], [260, y0 + 166]], 'RTD.A'); k.wn(210, y0 + 166, 'RA'); k.L([[160, y0 + 180], [260, y0 + 180]], 'RTD.B'); k.L([[160, y0 + 194], [260, y0 + 194]], 'RTD.b'); k.wn(210, y0 + 194, 'Rb');
    k.box(260, y0 + 154, 120, 50, ''); k.T(320, y0 + 174, 'REC1 recorder', 'sts'); k.T(320, y0 + 190, 'A-B minus B-b', 'sts');
    return k.segs;
  }

  /* ---------------- O: generator + ATS ---------------- */
  function O(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1300, 880, 'STANDBY GENERATOR & ATS', 'E-1101');
    const X = [90, 140, 190], XG = [470, 520, 570];
    feed(k, X); k.T(140, 16, 'UTILITY', 'stb2');
    X.forEach((x, i) => { k.L([[x, 200], [x, 330]], `F${i + 1}.2`); k.wnv(x, 300, `2L${i + 1}`); k.T(x, 344, 'N' + (i + 1), 'sts'); });
    // generator
    k.S('circle', { cx: 520, cy: 80, r: 34 }); k.T(520, 76, 'GEN-1', 'stb2'); k.T(520, 92, '150 kW', 'sts');
    XG.forEach((x, i) => { k.L([[x, 114], [x, 160]], `GEN.G${i + 1}`); k.wnv(x, 140, `GL${i + 1}`); k.discV(x, 160, `GCB.L${i + 1}`, `GCB.T${i + 1}`); k.L([[x, 204], [x, 330]], `GCB.T${i + 1}`); k.wnv(x, 300, `EL${i + 1}`); k.T(x, 344, 'E' + (i + 1), 'sts'); });
    k.S('line', { x1: 450, y1: 184, x2: 590, y2: 184, 'stroke-dasharray': '4 3' }); k.T(605, 188, 'GEN CB', 'st', 'start');
    // ATS
    k.box(60, 350, 540, 120, ''); k.T(330, 372, 'ATS-1  automatic transfer switch', 'stb2');
    k.T(330, 392, 'NORMAL ← mechanically interlocked → EMERGENCY', 'sts');
    [0, 1, 2].forEach(i => { const x = 230 + i * 50; k.L([[x, 470], [x, 560]], `ATS.T${i + 1}`); k.wnv(x, 520, 'T' + (i + 1)); k.T(x, 484, 'T' + (i + 1), 'sts'); });
    k.T(330, 440, 'senses N1-N2-N3 · start contact S1-S2', 'sts');
    k.box(200, 560, 160, 50, ''); k.T(280, 590, 'MTR1 exhaust fan 5 HP', 'sts');
    // control / aux
    const c = ct(k, 780, 220, 760);
    k.L([c.x1, [880, c.x1[1]], [880, 420]], 'FU6.2'); k.wn(860, c.x1[1], '1');
    k.box(860, 420, 140, 50, ''); k.T(930, 440, 'CHG-1 charger', 'sts'); k.T(930, 456, '120 VAC → 13.6 VDC', 'sts');
    k.dot(880, 380); k.L([[880, 380], [1060, 380], [1060, 420]], 'BH.1'); k.box(1020, 420, 100, 50, ''); k.T(1070, 448, 'block heater', 'sts');
    k.L([[930, 470], [930, 540]], 'CHG.+'); k.box(880, 540, 100, 40, ''); k.T(930, 565, 'BAT 12 V', 'sts');
    k.L([[980, 560], [1100, 560], [1100, 620]], 'BAT.+'); k.T(1040, 552, 'B+ to generator', 'sts');
    k.box(700, 640, 520, 110, '');
    k.T(960, 662, 'GENERATOR CONTROL (12 VDC from the battery)', 'stb2');
    k.T(720, 686, '• OFF / AUTO / RUN. In AUTO it starts when S1-S2 closes (from the ATS).', 'sts', 'start');
    k.T(720, 704, '• Cranks 3 × 3 s, then OVERCRANK. Shutdowns: low oil, low fuel, high coolant temp.', 'sts', 'start');
    k.T(720, 722, '• ATS: TDES 1 s · TDNE 3 s · TDEN 5 s · TDEC 5 s. Emergency OK ≥ 430 V and ≥ 58 Hz.', 'sts', 'start');
    k.T(720, 740, '• LOCKOUT: utility disconnect AND generator control OFF (second source)!', 'sts', 'start');
    k.L([[110, 470], [110, 500], [700, 500]], 'ATS.S1'); k.wn(400, 500, 'RS1'); k.T(705, 504, '→ GEN S1', 'sts', 'start');
    k.L([[140, 470], [140, 520], [160, 520]], 'ATS.S2'); k.T(150, 536, 'RS2 → GEN S2', 'sts', 'start');
    return k.segs;
  }

  /* ---------------- P: EtherNet/IP conveyor ---------------- */
  function Pn(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1300, 900, 'PACKAGING CONVEYOR — NETWORK', 'E-1201');
    const X = [90, 140, 190];
    feed(k, X);
    X.forEach((x, i) => { k.L([[x, 200], [x, 300]], `F${i + 1}.2`); k.wnv(x, 260, `2L${i + 1}`); });
    k.box(70, 300, 140, 60, ''); k.T(140, 326, 'VFD1', 'stb2'); k.T(140, 344, 'EtherNet/IP card', 'sts');
    X.forEach((x, i) => { k.L([[x, 360], [x, 440]], `VFD.T${i + 1}`); k.tb(x, 400); });
    k.S('circle', { cx: 140, cy: 470, r: 30 }); k.T(140, 474, 'MTR1', 'stb2');
    const c = ct(k, 420, 210, 400);
    k.L([c.x1, [500, c.x1[1]], [500, 360]], 'FU6.2'); k.box(470, 360, 90, 40, ''); k.T(515, 384, 'PS1 24 VDC', 'sts');
    k.L([[515, 400], [515, 440], [1240, 440]], 'PSU.+V'); k.wn(560, 440, '100'); k.T(1246, 444, '+24 V', 'sts', 'start');
    k.L([[490, 400], [490, 760], [1240, 760]], 'PSU.-V'); k.wn(560, 760, '0V'); k.T(1246, 764, '0 V', 'sts', 'start');
    [['PLC', 'PLC1 CPU', 620], ['SW', 'SW1 switch', 760], ['HMI', 'HMI-1', 900]].forEach(([id, lab, x]) => {
      k.dot(x, 440); k.L([[x, 440], [x, 470]], id + '.+24'); k.box(x - 50, 470, 100, 40, ''); k.T(x, 494, lab, 'sts'); k.L([[x, 510], [x, 760]], id + '.0V'); k.dot(x, 760);
    });
    k.dot(1040, 440); k.fuseH(1000, 470, 'FU10 2A', 'FU10.1', 'FU10.2'); k.L([[1040, 440], [1040, 455], [980, 455], [980, 470], [1000, 470]], 'FU10.1');
    k.L([[1040, 470], [1100, 470]], 'FU10.2'); k.wn(1070, 470, '101');
    k.box(1100, 480, 130, 220, ''); k.T(1165, 500, 'RIO-1', 'stb2'); k.T(1165, 516, 'remote I/O', 'sts');
    [['I0', 'START', 'START.4', '110'], ['I1', 'STOP (NC)', 'STOP.2', '111'], ['I2', 'RESET', 'RESET.4', '112'], ['I3', 'PE1', 'PE.BK', '113']].forEach(([t, lab, from, w], i) => {
      const y = 540 + i * 30; k.L([[1100, y], [1060, y]], 'RIO.' + t); k.T(1112, y + 4, t, 'sts', 'start'); k.T(1050, y + 4, `${lab} [${w}]`, 'sts', 'end');
    });
    [['Q0', 'RUNNING lamp', '120'], ['Q1', 'FAULT lamp', '121']].forEach(([t, lab, w], i) => { const y = 670 + i * 20; k.L([[1100, y], [1060, y]], 'RIO.' + t); k.T(1112, y + 4, t, 'sts', 'start'); k.T(1050, y + 4, `${lab} [${w}]`, 'sts', 'end'); });
    // network topology
    const y0 = 560;
    k.T(40, y0, 'ETHERNET (control VLAN 192.168.1.0 / 255.255.255.0)', 'stb2', 'start');
    k.box(240, y0 + 20, 160, 40, ''); k.T(320, y0 + 44, 'SW1 managed switch', 'sts');
    [['PLC1  192.168.1.1', 'port 1', 40, y0 + 90], ['VFD1  192.168.1.21', 'port 2', 210, y0 + 130], ['RIO-1 192.168.1.20 (020)', 'port 3', 380, y0 + 90], ['HMI-1 192.168.1.10', 'port 4', 210, y0 + 190]].forEach(([lab, port, x, y]) => {
      k.box(x, y, 170, 30, ''); k.T(x + 85, y + 20, lab, 'sts'); k.S('line', { x1: x + 85, y1: y, x2: 320, y2: y0 + 60, stroke: '#0288d1', 'stroke-width': 2 }); k.T((x + 85 + 320) / 2 + 6, (y + y0 + 60) / 2, port, 'sts', 'start');
    });
    k.T(40, y0 + 250, 'Port 5 = maintenance laptop (192.168.1.50) · port 6 = OFFICE VLAN — do not use · ports 7-8 spare.', 'sts', 'start');
    k.T(40, y0 + 266, 'Remote I/O RPI 20 ms, keying "compatible". Copper runs ≤ 100 m. Keep Ethernet away from VFD output cables.', 'sts', 'start');
    return k.segs;
  }

  Object.assign(SchematicsExtra, { K, L, M, N, O, P: Pn, Q });
})();
