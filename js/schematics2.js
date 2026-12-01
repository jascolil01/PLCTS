'use strict';
/* Prints for the specialty machines, built from a small declarative ladder layout */
const SchematicsExtra = (function () {
  function feed(k, xs) {
    const { L, T, wnv, discV, fuseV } = k;
    T(140, 30, '480 V 3Φ 60 Hz FROM MCC', 'stb2');
    xs.forEach((x, i) => {
      const n = i + 1;
      T(x, 48, 'L' + n, 'stb2');
      L([[x, 54], [x, 80]], `DS.L${n}`);
      discV(x, 80, `DS.L${n}`, `DS.T${n}`);
      L([[x, 124], [x, 160]], `DS.T${n}`); wnv(x, 142, `1L${n}`);
      fuseV(x, 160, 'F' + n, `F${n}.1`, `F${n}.2`);
    });
    k.S('line', { x1: 70, y1: 104, x2: 200, y2: 104, 'stroke-dasharray': '4 3' }); T(52, 108, 'DS1', 'st', 'end');
  }
  function motor(k, y, xs, label) {
    xs.forEach((x, i) => { k.L([[x, y - 40], [x, y - 10], [140 + (x - 140) * 0.35, y + 20]], `MTR.T${i + 1}`); k.tb(x, y - 30); k.wnv(x, y - 16, 'T' + (i + 1)); });
    k.S('circle', { cx: 140, cy: y + 48, r: 30 }); k.T(140, y + 46, 'MTR1', 'stb2'); k.T(140, y + 60, label || '5HP', 'sts');
  }
  // control transformer block; returns [x1x, x1y] and [x2x, x2y] end points
  function ct(k, cx, ty, fu6x) {
    const { L, T } = k;
    k.dot(90, ty); k.dot(140, ty + 22);
    L([[90, ty], [cx - 80, ty]], 'F1.2'); L([[140, ty + 22], [cx - 80, ty + 22]], 'F2.2');
    k.fuseH(cx - 80, ty, 'FU4', 'FU4.1', 'FU4.2'); k.fuseH(cx - 80, ty + 22, '', 'FU5.1', 'FU5.2'); T(cx - 60, ty + 42, 'FU5', 'st');
    L([[cx - 40, ty], [cx - 10, ty], [cx - 10, ty + 62], [cx, ty + 62]], 'CT.H1');
    L([[cx - 40, ty + 22], [cx - 20, ty + 22], [cx - 20, ty + 30], [cx + 100, ty + 30], [cx + 100, ty + 62], [cx + 90, ty + 62]], 'CT.H2');
    const hump = (y, dir) => k.S('path', { d: `M${cx} ${y} ` + Array(6).fill(`a7.5 7 0 0 ${dir} 15 0`).join(' '), fill: 'none' });
    hump(ty + 62, 1); k.S('line', { x1: cx, y1: ty + 72, x2: cx + 90, y2: ty + 72 }); k.S('line', { x1: cx, y1: ty + 76, x2: cx + 90, y2: ty + 76 }); hump(ty + 86, 0);
    T(cx + 45, ty + 50, 'CT1 480:120V', 'sts');
    L([[cx, ty + 86], [cx - 10, ty + 86], [cx - 10, ty + 120], [fu6x, ty + 120]], 'CT.X1');
    k.fuseH(fu6x, ty + 120, 'FU6', 'FU6.1', 'FU6.2');
    L([[cx + 90, ty + 86], [cx + 100, ty + 86], [cx + 100, ty + 100]], 'CT.X2');
    k.gnd(cx + 100, ty + 100);
    return { x1: [fu6x + 40, ty + 120], x2: [cx + 100, ty + 100] };
  }
  /* Ladder rung: items laid out left→right between rail x0 and the load at lx.
     item: {s:'pbnc'|'pbno'|'no'|'nc'|'float'|'sel'|'fuse', lab, a, b, sub, w(wire # after)} */
  function rung(k, o) {
    const { L, T } = k;
    const y = o.y, x0 = o.x0, lx = o.lx || (o.end ? o.end.x + 14 : 1000), rx = o.rx;
    if (o.n !== undefined) T(x0 - 30, y + 4, String(o.n), 'srung');
    if (o.dot !== false) k.dot(x0, y);
    const n = o.items.length;
    const span = (lx - 14 - x0 - 30);
    const gap = n ? (span - n * 40) / (n + 1) : span;
    let x = x0;
    let prevTerm = o.items.length ? o.items[0].a : (o.load && o.load.a);
    const pos = [];
    o.items.forEach((it, i) => {
      const ix = x0 + 15 + gap * (i + 1) + 40 * i;
      L([[x, y], [ix, y]], i === 0 ? it.a : prevTerm);
      if (i > 0 && o.items[i - 1].w) k.wn((x + ix) / 2, y, o.items[i - 1].w);
      if (it.tb) k.tb(ix - 8, y);
      draw(k, it, ix, y);
      pos.push(ix);
      x = ix + 40; prevTerm = it.b;
    });
    const last = o.items[n - 1];
    if (o.load) {
      L([[x, y], [lx - 13, y]], n ? last.b : o.load.a);
      if (n && last.w) k.wn((x + lx - 13) / 2, y, last.w);
      if (o.load.s === 'coil') k.coil(lx, y, o.load.lab);
      else if (o.load.s === 'lamp') k.lamp(lx, y, o.load.letter, o.load.lab);
      else { k.box(lx - 22, y - 12, 44, 24, ''); T(lx, y + 4, o.load.lab, 'sts'); }
      if (o.load.sub) T(lx, y + (o.load.s === 'lamp' ? 34 : 28), o.load.sub, 'sts');
      L([[lx + (o.load.s === 'box' ? 22 : 13), y], [rx, y]], o.load.ret);
      k.dot(rx, y);
    } else if (o.end) {
      L([[x, y], [o.end.x, y]], last.b);
      if (last.w) k.wn((x + o.end.x) / 2, y, last.w);
      k.box(o.end.x, y - 12, 56, 24, ''); T(o.end.x + 28, y + 4, o.end.lab, 'sts');
    }
    if (o.seal) {
      const { from, to, item } = o.seal;
      const xa = pos[from] - gap / 2, xb = pos[to] + 40 + gap / 2;
      const ys = y + 52;
      const mx = (xa + xb) / 2 - 20;
      k.dot(xa, y); k.dot(xb, y);
      L([[xa, y], [xa, ys], [mx, ys]], item.a);
      draw(k, item, mx, ys);
      L([[mx + 40, ys], [xb, ys], [xb, y]], item.b);
    }
    return pos;
  }
  function draw(k, it, x, y) {
    if (it.s === 'pbnc' || it.s === 'pbno') k.pb(x, y, it.lab, it.a, it.b, it.s === 'pbnc', it.sub);
    else if (it.s === 'no') k.no(x, y, it.lab, it.a, it.b, it.sub);
    else if (it.s === 'nc') k.nc(x, y, it.lab, it.a, it.b, it.sub);
    else if (it.s === 'fuse') k.fuseH(x, y, it.lab, it.a, it.b);
    else if (it.s === 'float') {
      k.no(x, y, it.lab, it.a, it.b, it.sub);
      k.S('circle', { cx: x + 20, cy: y + 16, r: 5 }); k.S('line', { x1: x + 20, y1: y + 11, x2: x + 20, y2: y + 2 });
    } else if (it.s === 'sel') {
      k.no(x, y, it.lab, it.a, it.b, it.sub);
      k.S('line', { x1: x + 10, y1: y - 22, x2: x + 30, y2: y - 22 });
    }
  }
  const rails = (k, xl, xr, y0, y1, tl, tr, labL, labR) => {
    k.L([[xl, y0], [xl, y1]], tl); k.L([[xr, y0], [xr, y1]], tr);
    if (labL) k.T(xl - 4, y0 - 6, labL, 'sts', 'end'); if (labR) k.T(xr + 4, y0 - 6, labR, 'sts', 'start');
  };

  /* ---------------- C: reversing starter ---------------- */
  function C(svg, kit, titleBlock) {
    const k = kit(svg); k.svgRef = svg;
    const W = 1200, H = 820; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    titleBlock(k, W, H, 'CONVEYOR 3 REVERSING STARTER', 'E-301');
    const X = [90, 140, 190], MRX = [260, 310, 360];
    feed(k, X);
    X.forEach((x, i) => {
      const n = i + 1;
      k.L([[x, 200], [x, 270]], `F${n}.2`); k.wnv(x, 255, `2L${n}`);
      k.dot(x, 245); k.L([[x, 245], [MRX[i], 245], [MRX[i], 270]], `MR.L${n}`);
      k.contactV(x, 270, `MF.L${n}`, `MF.T${n}`);
      k.contactV(MRX[i], 270, `MR.L${n}`, `MR.T${n}`);
      k.L([[x, 310], [x, 390]], `OL.L${n}`);
    });
    k.L([[260, 310], [260, 345], [190, 345]], 'MR.T1'); k.dot(190, 345);
    k.L([[310, 310], [310, 355], [140, 355]], 'MR.T2'); k.dot(140, 355);
    k.L([[360, 310], [360, 365], [90, 365]], 'MR.T3'); k.dot(90, 365);
    k.T(52, 294, 'MF', 'st', 'end'); k.T(385, 294, 'MR', 'st', 'start');
    k.T(300, 382, 'MR swaps L1 ↔ L3', 'sts');
    X.forEach((x, i) => { k.heaterV(x, 390, `OL.L${i + 1}`, `OL.T${i + 1}`); k.L([[x, 430], [x, 470]], `OL.T${i + 1}`); });
    k.T(52, 414, 'OL1', 'st', 'end');
    motor(k, 510, X);
    const c = ct(k, 470, 190, 450);
    const xl = 590, xr = 1140;
    k.L([c.x1, [xl, c.x1[1]]], 'FU6.2'); k.wn(530, c.x1[1], '1');
    rails(k, xl, xr, 310, 620, 'FU6.2', 'CT.X2', '1', '0');
    k.L([c.x2, [c.x2[0], 290], [xr, 290], [xr, 310]], 'CT.X2');
    const y1 = 360, y2 = 500;
    const p1 = rung(k, { n: 1, y: y1, x0: xl, lx: 1000, rx: xr, items: [
      { s: 'pbnc', lab: 'E-STOP', a: 'ES.11', b: 'ES.12', w: '2', sub: '11-12' },
      { s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', w: '3', sub: '1-2' },
      { s: 'pbno', lab: 'FWD', a: 'FWD.3', b: 'FWD.4', w: '4', sub: '3-4', tb: 1 },
      { s: 'nc', lab: 'MR', a: 'MR.21', b: 'MR.22', w: '5', sub: '21-22' }],
      load: { s: 'coil', lab: 'MF', a: 'MF.A1', ret: 'MF.A2', sub: 'A1  A2 → 8 → OL 95-96 → 0' },
      seal: { from: 2, to: 2, item: { s: 'no', lab: 'MF', a: 'MF.13', b: 'MF.14', sub: '13-14' } } });
    k.dot(760, y1);
    k.L([[760, y1], [760, y2]], 'REV.3');
    const p2 = rung(k, { y: y2, x0: 760, lx: 1000, rx: xr, dot: false, items: [
      { s: 'pbno', lab: 'REV', a: 'REV.3', b: 'REV.4', w: '6', sub: '3-4', tb: 1 },
      { s: 'nc', lab: 'MF', a: 'MF.21', b: 'MF.22', w: '7', sub: '21-22' }],
      load: { s: 'coil', lab: 'MR', a: 'MR.A1', ret: 'MR.A2' },
      seal: { from: 0, to: 0, item: { s: 'no', lab: 'MR', a: 'MR.13', b: 'MR.14', sub: '13-14' } } });
    k.T(530, y2 + 4, '2', 'srung');
    const n5 = p1[3] + 55, n7 = p2[1] + 55;
    k.dot(n5, y1); k.L([[n5, y1], [n5, 440], [987, 440]], 'PLG.X1'); k.lamp(1000, 440, 'G', ''); k.L([[1013, 440], [xr, 440]], 'PLG.X2'); k.dot(xr, 440); k.T(1060, 434, 'FORWARD', 'sts');
    k.dot(n7, y2); k.L([[n7, y2], [n7, 580], [987, 580]], 'PLA.X1'); k.lamp(1000, 580, 'A', ''); k.L([[1013, 580], [xr, 580]], 'PLA.X2'); k.dot(xr, 580); k.T(1060, 574, 'REVERSE', 'sts');
    k.T(30, 760, 'Electrical interlocks: MR 21-22 in the MF coil circuit, MF 21-22 in the MR coil circuit. MF/MR are also mechanically interlocked.', 'sts', 'start');
    k.T(30, 776, 'Coil return: MF A2 & MR A2 → wire 8 → OL1 95-96 → wire 0.', 'sts', 'start');
    return k.segs;
  }

  /* ---------------- D: lift station ---------------- */
  function D(svg, kit, titleBlock) {
    const k = kit(svg); k.svgRef = svg;
    const W = 1200, H = 820; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    titleBlock(k, W, H, 'LIFT STATION PUMP CONTROL', 'E-401');
    const X = [90, 140, 190];
    feed(k, X);
    X.forEach((x, i) => {
      const n = i + 1;
      k.L([[x, 200], [x, 290]], `F${n}.2`); k.wnv(x, 272, `2L${n}`);
      k.contactV(x, 290, `M.L${n}`, `M.T${n}`); k.L([[x, 330], [x, 370]], `M.T${n}`);
      k.heaterV(x, 370, `OL.L${n}`, `OL.T${n}`); k.L([[x, 410], [x, 470]], `OL.T${n}`);
    });
    k.T(52, 314, 'M1', 'st', 'end'); k.T(52, 394, 'OL1', 'st', 'end');
    motor(k, 510, X, 'PUMP');
    const c = ct(k, 400, 220, 380);
    const xl = 560, xr = 1140;
    k.L([c.x1, [xl, c.x1[1]]], 'FU6.2');
    rails(k, xl, xr, 340, 700, 'FU6.2', 'CT.X2', '1', '0');
    k.L([c.x2, [c.x2[0], 320], [xr, 320], [xr, 340]], 'CT.X2');
    rung(k, { n: 1, y: 390, x0: xl, lx: 1020, rx: xr, items: [
      { s: 'sel', lab: 'HOA (HAND)', a: 'HOA.H1', b: 'HOA.H2', w: '3', sub: 'H1-H2', tb: 1 },
      { s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', w: '5', sub: '95-96' }],
      load: { s: 'coil', lab: 'M1', a: 'M.A1', ret: 'M.A2' } });
    k.dot(600, 390); k.L([[600, 390], [600, 470]], 'HOA.A1');
    const pos = rung(k, { y: 470, x0: 600, lx: 900, rx: 0, dot: false, items: [
      { s: 'sel', lab: 'HOA (AUTO)', a: 'HOA.A1', b: 'HOA.A2', w: '4', sub: 'A1-A2', tb: 1 },
      { s: 'float', lab: 'LSL', a: 'LSL.1', b: 'LSL.2', w: '6', sub: 'low' },
      { s: 'float', lab: 'LSH', a: 'LSH.1', b: 'LSH.2', w: '3', sub: 'high' }] });
    k.L([[pos[2] + 40, 470], [880, 470], [880, 390]], 'LSH.2'); k.dot(880, 390);
    k.dot(pos[1] + 50, 470); k.L([[pos[1] + 50, 470], [pos[1] + 50, 530], [pos[2] - 10, 530]], 'M.13');
    k.no(pos[2] - 10, 530, 'M1', 'M.13', 'M.14', '13-14 seal');
    k.L([[pos[2] + 30, 530], [880, 530], [880, 470]], 'M.14');
    k.T(500, 474, 'AUTO', 'srung');
    rung(k, { n: 2, y: 600, x0: xl, lx: 1020, rx: xr, items: [{ s: 'no', lab: 'M1', a: 'M.23', b: 'M.24', w: '7', sub: '23-24' }], load: { s: 'lamp', letter: 'G', lab: 'PUMP RUNNING', a: 'PLG.X1', ret: 'PLG.X2' } });
    rung(k, { n: 3, y: 680, x0: xl, lx: 1020, rx: xr, items: [{ s: 'float', lab: 'LSHH', a: 'LSHH.1', b: 'LSHH.2', w: '8', sub: 'high-high', tb: 1 }], load: { s: 'lamp', letter: 'R', lab: 'HIGH LEVEL', a: 'PLR.X1', ret: 'PLR.X2' } });
    k.T(30, 790, 'Floats close on RISING level: LSL ~25%, LSH ~70%, LSHH ~90%. Auto: pump starts at LSH, seals in through M1 13-14, stops when LSL opens.', 'sts', 'start');
    return k.segs;
  }

  /* ---------------- E: safety relay ---------------- */
  function E(svg, kit, titleBlock) {
    const k = kit(svg); k.svgRef = svg;
    const W = 1200, H = 900; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    titleBlock(k, W, H, 'ROBOT CELL INFEED — SAFETY CIRCUIT', 'E-501');
    const X = [90, 140, 190];
    feed(k, X);
    X.forEach((x, i) => {
      const n = i + 1;
      k.L([[x, 200], [x, 270]], `F${n}.2`); k.wnv(x, 252, `2L${n}`);
      k.contactV(x, 270, `K1.L${n}`, `K1.T${n}`); k.L([[x, 310], [x, 330]], `K1.T${n}`);
      k.contactV(x, 330, `K2.L${n}`, `K2.T${n}`); k.L([[x, 370], [x, 390]], `K2.T${n}`);
      k.heaterV(x, 390, `OL.L${n}`, `OL.T${n}`); k.L([[x, 430], [x, 480]], `OL.T${n}`);
    });
    k.T(52, 294, 'K1', 'st', 'end'); k.T(52, 354, 'K2', 'st', 'end'); k.T(52, 414, 'OL1', 'st', 'end');
    k.T(240, 340, 'redundant', 'sts', 'start'); k.T(240, 352, 'contactors', 'sts', 'start');
    motor(k, 520, X);
    const c = ct(k, 400, 200, 380);
    k.L([c.x1, [500, c.x1[1]]], 'FU6.2');
    k.box(500, 300, 80, 50, 'PS1'); k.T(540, 322, '120VAC in', 'sts'); k.T(540, 336, '24VDC out', 'sts');
    k.L([c.x2, [c.x2[0], 340], [500, 340]], 'CT.X2');
    const xl = 640, xr = 1150;
    k.L([[580, 310], [600, 310]], 'PSU.+V'); k.fuseH(600, 310, 'FU7', 'FU7.1', 'FU7.2'); k.L([[640, 310], [xl, 310], [xl, 330]], 'FU7.2');
    k.L([[580, 340], [620, 340], [620, 860], [xr, 860], [xr, 380]], 'PSU.-V'); k.T(630, 856, '0V', 'sts', 'start');
    rails(k, xl, xr, 330, 560, 'FU7.2', 'K1.A2', '', '0V'); k.T(xl + 6, 344, '+24 V (200)', 'sts', 'start');
    rung(k, { n: 1, y: 380, x0: xl, lx: 1040, rx: xr, items: [
      { s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', w: '205', sub: '95-96' },
      { s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', w: '201', sub: '1-2', tb: 1 },
      { s: 'pbno', lab: 'START', a: 'START.3', b: 'START.4', w: '202', sub: '3-4', tb: 1 },
      { s: 'no', lab: 'SR1', a: 'SR.13', b: 'SR.14', w: '203', sub: '13-14' }],
      load: { s: 'coil', lab: 'K1', a: 'K1.A1', ret: 'K1.A2' },
      seal: { from: 2, to: 2, item: { s: 'no', lab: 'K1', a: 'K1.13', b: 'K1.14', sub: '13-14' } } });
    k.dot(930, 380); k.L([[930, 380], [930, 490], [950, 490]], 'SR.23');
    k.no(950, 490, 'SR1', 'SR.23', 'SR.24', '23-24'); k.L([[990, 490], [1027, 490]], 'SR.24'); k.wn(1008, 490, '204');
    k.coil(1040, 490, 'K2'); k.L([[1053, 490], [xr, 490]], 'K2.A2'); k.dot(xr, 490);
    k.dot(1010, 490); k.L([[1010, 490], [1010, 545], [1027, 545]], 'PLG.X1'); k.lamp(1040, 545, 'G', ''); k.L([[1053, 545], [xr, 545]], 'PLG.X2'); k.T(1090, 560, 'RUNNING', 'sts');
    // safety relay channels
    k.box(260, 620, 120, 200, 'SR1 SAFETY RELAY'); ['A1', 'S11', 'S21', 'S33'].forEach((t, i) => k.T(272, 650 + i * 46, t, 'stb2', 'start'));
    ['A2', 'S12', 'S22', 'S34'].forEach((t, i) => k.T(368, 650 + i * 46, t, 'stb2', 'end'));
    rung(k, { y: 692, x0: 380, lx: 0, rx: 0, dot: false, items: [{ s: 'pbnc', lab: 'E-STOP ch1', a: 'ES.11', b: 'ES.12', sub: '11-12', w: '212', tb: 1 }], end: { x: 560, lab: '→ S12' } });
    k.T(395, 684, '211', 'swnt');
    rung(k, { y: 738, x0: 380, lx: 0, rx: 0, dot: false, items: [{ s: 'pbnc', lab: 'E-STOP ch2', a: 'ES.21', b: 'ES.22', sub: '21-22', w: '222', tb: 1 }], end: { x: 560, lab: '→ S22' } });
    k.T(395, 730, '221', 'swnt');
    rung(k, { y: 784, x0: 380, lx: 0, rx: 0, dot: false, items: [
      { s: 'nc', lab: 'K1', a: 'K1.21', b: 'K1.22', sub: '21-22 EDM', w: '232' },
      { s: 'nc', lab: 'K2', a: 'K2.21', b: 'K2.22', sub: '21-22 EDM', w: '233' },
      { s: 'pbno', lab: 'RESET', a: 'RESET.3', b: 'RESET.4', sub: '3-4', w: '234', tb: 1 }], end: { x: 900, lab: '→ S34' } });
    k.T(395, 776, '231', 'swnt');
    k.T(640, 610, 'Dual-channel E-stop (S11-S12, S21-S22). Monitored reset S33-S34 through K1/K2 mirror (NC) contacts:', 'sts', 'start');
    k.T(640, 624, 'if either contactor is welded, its NC feedback stays open and the relay will not reset.', 'sts', 'start');
    return k.segs;
  }

  /* ---------------- F: VFD ---------------- */
  function F(svg, kit, titleBlock) {
    const k = kit(svg); k.svgRef = svg;
    const W = 1200, H = 820; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    titleBlock(k, W, H, 'CONVEYOR 4 — VFD', 'E-601');
    const X = [90, 140, 190];
    feed(k, X);
    X.forEach((x, i) => { k.L([[x, 200], [x, 260]], `F${i + 1}.2`); k.wnv(x, 240, `2L${i + 1}`); });
    k.box(60, 260, 160, 100, ''); k.T(140, 300, 'VFD1', 'stitle'); k.T(140, 318, 'L1 L2 L3 → T1 T2 T3', 'sts');
    X.forEach((x, i) => k.L([[x, 360], [x, 470]], `VFD.T${i + 1}`));
    motor(k, 510, X);
    k.box(560, 120, 120, 640, 'VFD1 CONTROL TERMINALS');
    const ty = { '+24': 160, DI1: 240, DI2: 320, '10V': 420, AI1: 500, COM: 580, RA: 660, RC: 720 };
    for (const t in ty) k.T(670, ty[t] + 4, t, 'stb2', 'end');
    const x0 = 680;
    k.L([[x0, 160], [740, 160]], 'VFD.+24'); k.dot(740, 160); k.wn(710, 160, '300'); k.T(705, 150, '', 'sts');
    k.L([[740, 160], [740, 240], [760, 240]], 'ES.11');
    rung(k, { y: 240, x0: 760, lx: 0, rx: 0, dot: false, items: [
      { s: 'pbnc', lab: 'E-STOP', a: 'ES.11', b: 'ES.12', sub: '11-12', w: '301', tb: 1 },
      { s: 'sel', lab: 'OFF/RUN', a: 'SEL.1', b: 'SEL.2', sub: 'RUN', w: '302', tb: 1 }], end: { x: 1050, lab: '→ DI1' } });
    k.L([[740, 240], [740, 320], [800, 320]], 'RESET.3');
    rung(k, { y: 320, x0: 800, lx: 0, rx: 0, dot: false, items: [{ s: 'pbno', lab: 'RESET', a: 'RESET.3', b: 'RESET.4', sub: '3-4', w: '303', tb: 1 }], end: { x: 1050, lab: '→ DI2' } });
    k.L([[x0, 420], [900, 420], [900, 440]], 'POT.CW'); k.wn(800, 420, '310'); k.tb(760, 420);
    k.S('rect', { x: 892, y: 440, width: 16, height: 120, fill: 'none' });
    k.S('path', { d: 'M930 500 h-18 l6 -5 m-6 5 l6 5', fill: 'none' });
    k.L([[930, 500], [960, 500], [960, 470], [1000, 470]], 'POT.W'); k.T(1004, 474, '→ AI1 (wire 311, 0-10 V = 0-60 Hz)', 'sts', 'start');
    k.L([[x0, 500], [780, 500]], 'VFD.AI1'); k.T(784, 504, '← from pot wiper (311)', 'sts', 'start'); k.tb(740, 500);
    k.L([[900, 560], [900, 580], [x0, 580]], 'POT.CCW'); k.wn(800, 580, '312'); k.tb(760, 580);
    k.T(920, 520, 'SPEED 10 kΩ', 'sts', 'start');
    k.L([[x0, 660], [740, 660]], 'VFD.RA'); k.T(720, 652, '300 (+24)', 'sts', 'start');
    k.S('line', { x1: 740, y1: 660, x2: 740, y2: 690 }); k.T(752, 694, 'fault relay (closes on fault)', 'sts', 'start');
    k.L([[x0, 720], [960, 720]], 'VFD.RC'); k.wn(800, 720, '304'); k.tb(760, 720);
    k.lamp(973, 720, 'R', 'DRIVE FAULT'); k.L([[986, 720], [1040, 720], [1040, 580], [900, 580]], 'PLR.X2');
    k.L([[200, 280], [260, 280], [260, 230], [300, 230]], 'VFD.DC+'); k.T(206, 276, 'DC+', 'sts', 'start');
    k.L([[200, 300], [380, 300], [380, 230], [360, 230]], 'VFD.R'); k.T(206, 314, 'R', 'sts', 'start');
    k.S('rect', { x: 300, y: 222, width: 60, height: 16, fill: 'none' }); k.S('path', { d: 'M302 230 l6 -6 l8 12 l8 -12 l8 12 l8 -12 l8 12 l8 -6', fill: 'none' });
    k.T(330, 214, 'BR1 75 Ω braking resistor', 'sts');
        k.box(240, 700, 150, 90, 'OPT1 OPTION CARD');
    ['ENC+ (E+) → ENC1 +24 V', 'ENC0 (E0) → ENC1 0 V', 'A (EA), B (EB) ← ENC1 A/B', 'PTC1/PTC2 (P1/P2) ↔ motor PTC'].forEach((t, i) => k.T(248, 720 + i * 16, t, 'sts', 'start'));
    k.L([[390, 770], [440, 770]], 'MTR.P1'); k.T(444, 774, 'MTR1 P1-P2 thermistor (≈150 Ω cold)', 'sts', 'start');
    k.T(240, 620, 'COM is bonded to ground in this panel.', 'sts', 'start');
    k.T(240, 636, 'Key parameters: P0305 motor FLA, P1082 max Hz,', 'sts', 'start');
    k.T(240, 652, 'P1120 accel time. View on the drive keypad.', 'sts', 'start');
    return k.segs;
  }

  /* ---------------- G: safeguarded VFD conveyor ---------------- */
  function Gs(svg, kit, titleBlock) {
    const k = kit(svg); k.svgRef = svg;
    const W = 1200, H = 880; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    titleBlock(k, W, H, 'PACKAGING CELL — SAFETY & STO', 'E-701');
    const X = [90, 140, 190];
    feed(k, X);
    X.forEach((x, i) => { k.L([[x, 200], [x, 300]], `F${i + 1}.2`); k.wnv(x, 280, `2L${i + 1}`); });
    k.box(60, 300, 160, 90, ''); k.T(140, 336, 'VFD2', 'stitle'); k.T(140, 354, 'with Safe Torque Off', 'sts');
    X.forEach((x, i) => k.L([[x, 390], [x, 470]], `VFD.T${i + 1}`));
    motor(k, 510, X);
    const c = ct(k, 360, 200, 340);
    k.L([c.x1, [440, c.x1[1]]], 'FU6.2'); k.box(440, 300, 80, 46, 'PS1'); k.T(480, 322, '24 VDC', 'sts');
    k.L([c.x2, [c.x2[0], 336], [440, 336]], 'CT.X2');
    const xr = 1150;
    k.L([[520, 310], [540, 310]], 'PSU.+V'); k.fuseH(540, 310, 'FU7', 'FU7.1', 'FU7.2');
    k.L([[580, 310], [600, 310], [600, 640]], 'FU7.2'); k.wn(590, 300, '200');
    k.L([[520, 336], [530, 336], [530, 860], [xr, 860], [xr, 520]], 'PSU.-V'); k.T(540, 852, '0V (bonded to ground)', 'sts', 'start');
    // light curtain
    k.dot(600, 360); k.L([[600, 360], [640, 360]], 'LC.BN'); k.box(640, 340, 90, 160, ''); k.T(685, 336, 'LC1 LIGHT CURTAIN', 'stb2');
    k.T(685, 380, 'BN +24', 'sts'); k.T(685, 492, 'BU 0V', 'sts'); k.tb(620, 360);
    k.T(720, 404, 'OSSD1', 'sts', 'end'); k.T(720, 474, 'OSSD2', 'sts', 'end');
    rung(k, { y: 400, x0: 730, rx: 0, dot: false, items: [
      { s: 'nc', lab: 'GS1 ch1', a: 'GS.11', b: 'GS.12', sub: '11-12', w: '212' },
      { s: 'nc', lab: 'RS1 cord', a: 'RS.11', b: 'RS.12', sub: '11-12', w: '214', tb: 1 },
      { s: 'pbnc', lab: 'E-STOP ch1', a: 'ES.11', b: 'ES.12', sub: '11-12', w: '213', tb: 1 }], end: { x: 1080, lab: '→ SR2 S12' } });
    k.T(745, 392, '211', 'swnt');
    rung(k, { y: 470, x0: 730, rx: 0, dot: false, items: [
      { s: 'nc', lab: 'GS1 ch2', a: 'GS.21', b: 'GS.22', sub: '21-22', w: '222' },
      { s: 'nc', lab: 'RS1 cord', a: 'RS.21', b: 'RS.22', sub: '21-22', w: '224', tb: 1 },
      { s: 'pbnc', lab: 'E-STOP ch2', a: 'ES.21', b: 'ES.22', sub: '21-22', w: '223', tb: 1 }], end: { x: 1080, lab: '→ SR2 S22' } });
    k.T(745, 462, '221', 'swnt');
    k.L([[685, 500], [685, 530], [xr, 530]], 'LC.BU'); k.tb(685, 515);
    // reset & outputs
    k.T(560, 568, 'SR2', 'stb2');
    rung(k, { y: 580, x0: 600, rx: 0, dot: false, items: [{ s: 'pbno', lab: 'SAFETY RESET', a: 'RESET.3', b: 'RESET.4', sub: '3-4', w: '232', tb: 1 }], end: { x: 1020, lab: '→ SR2 S34' } });
    k.T(615, 572, 'S33 (231)', 'sts', 'start');
    k.dot(600, 640);
    rung(k, { y: 640, x0: 600, rx: 0, dot: false, items: [{ s: 'no', lab: 'SR2', a: 'SR.13', b: 'SR.14', sub: '13-14', w: '241' }], end: { x: 1020, lab: '→ VFD STO1' } });
    k.L([[600, 640], [600, 700]], 'SR.23');
    rung(k, { y: 700, x0: 600, rx: 0, dot: false, items: [{ s: 'no', lab: 'SR2', a: 'SR.23', b: 'SR.24', sub: '23-24', w: '242' }], end: { x: 1020, lab: '→ VFD STO2' } });
    k.T(1080, 676, 'STOC → 0V', 'sts', 'start');
    // drive control
    k.T(60, 650, 'VFD2 control (+24 internal, COM bonded to ground):', 'stb2', 'start');
    rung(k, { y: 700, x0: 80, rx: 0, dot: false, items: [{ s: 'sel', lab: 'OFF/RUN', a: 'SEL.1', b: 'SEL.2', sub: 'RUN', w: '302', tb: 1 }], end: { x: 300, lab: '→ DI1' } });
    k.T(84, 692, '+24 (300)', 'sts', 'start'); k.L([[80, 700], [80, 700]], 'VFD.+24');
    rung(k, { y: 770, x0: 80, rx: 0, dot: false, items: [{ s: 'no', lab: 'RA-RC', a: 'VFD.RA', b: 'VFD.RC', sub: 'fault relay', w: '304', tb: 1 }], end: { x: 300, lab: 'DRIVE FAULT ◯' } });
    k.T(84, 762, '+24 (300)', 'sts', 'start');
    k.T(60, 820, 'Speed: fixed P1000 = 1 (P1001 = 45 Hz). Light curtain OSSDs feed both channels through the guard switch and E-stop.', 'sts', 'start');
    return k.segs;
  }

  /* ---------------- I: belt slip & air gate ---------------- */
  function Is(svg, kit, titleBlock) {
    const k = kit(svg); k.svgRef = svg;
    const W = 1200, H = 900; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    titleBlock(k, W, H, 'CONVEYOR 5 — BELT SLIP & AIR GATE', 'E-801');
    const X = [90, 140, 190];
    feed(k, X);
    X.forEach((x, i) => {
      const n = i + 1;
      k.L([[x, 200], [x, 290]], `F${n}.2`); k.wnv(x, 272, `2L${n}`);
      k.contactV(x, 290, `M.L${n}`, `M.T${n}`); k.L([[x, 330], [x, 370]], `M.T${n}`);
      k.heaterV(x, 370, `OL.L${n}`, `OL.T${n}`); k.L([[x, 410], [x, 470]], `OL.T${n}`);
    });
    k.T(52, 314, 'M1', 'st', 'end'); k.T(52, 394, 'OL1', 'st', 'end');
    motor(k, 510, X);
    const c = ct(k, 400, 220, 380);
    const xl = 560, xr = 1150;
    k.L([c.x1, [xl, c.x1[1]]], 'FU6.2');
    rails(k, xl, xr, 340, 830, 'FU6.2', 'CT.X2', '1', '0');
    k.L([c.x2, [c.x2[0], 320], [xr, 320], [xr, 340]], 'CT.X2');
    rung(k, { n: 1, y: 380, x0: xl, lx: 1060, rx: xr, items: [
      { s: 'pbnc', lab: 'E-STOP', a: 'ES.11', b: 'ES.12', sub: '11-12', w: '2' },
      { s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', sub: '1-2', w: '3' },
      { s: 'pbno', lab: 'START', a: 'START.3', b: 'START.4', sub: '3-4', w: '4', tb: 1 },
      { s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', sub: '95-96', w: '5' },
      { s: 'nc', lab: 'CR1', a: 'CR.11', b: 'CR.12', sub: '11-12', w: '6' }],
      load: { s: 'coil', lab: 'M1', a: 'M.A1', ret: 'M.A2' },
      seal: { from: 2, to: 2, item: { s: 'no', lab: 'M1', a: 'M.13', b: 'M.14', sub: '13-14' } } });
    k.dot(1030, 380); k.L([[1030, 380], [1030, 480], [1047, 480]], 'TR.A1'); k.coil(1060, 480, 'TR1'); k.L([[1073, 480], [xr, 480]], 'TR.A2'); k.dot(xr, 480);
    k.T(1060, 506, 'on-delay 4 s', 'sts');
    rung(k, { n: 2, y: 560, x0: xl, lx: 1060, rx: xr, items: [
      { s: 'no', lab: 'TR1', a: 'TR.15', b: 'TR.18', sub: '15-18 (timed)', w: '7' },
      { s: 'nc', lab: 'ZSS', a: 'ZSS.1', b: 'ZSS.2', sub: 'open = moving', w: '8', tb: 1 }],
      load: { s: 'coil', lab: 'CR1', a: 'CR.A1', ret: 'CR.A2' } });
    k.dot(xl, 620); k.L([[xl, 620], [640, 620]], 'RESET.1'); k.pb(640, 620, 'SLIP RESET', 'RESET.1', 'RESET.2', true, '1-2');
    k.L([[680, 620], [760, 620]], 'RESET.2'); k.wn(720, 620, '9'); k.tb(700, 620);
    k.no(760, 620, 'CR1', 'CR.23', 'CR.24', '23-24 latch'); k.L([[800, 620], [940, 620], [940, 560]], 'CR.24'); k.dot(940, 560);
    rung(k, { n: 3, y: 680, x0: xl, lx: 1060, rx: xr, items: [{ s: 'no', lab: 'M1', a: 'M.23', b: 'M.24', sub: '23-24', w: '10', tb: 1 }], load: { s: 'lamp', letter: 'G', lab: '', a: 'PLG.X1', ret: 'PLG.X2' } });
    k.T(1110, 674, 'RUN', 'sts', 'start');
    rung(k, { n: 4, y: 730, x0: xl, lx: 1060, rx: xr, items: [{ s: 'no', lab: 'CR1', a: 'CR.33', b: 'CR.34', sub: '33-34', w: '11', tb: 1 }], load: { s: 'lamp', letter: 'A', lab: '', a: 'PLA.X1', ret: 'PLA.X2' } });
    k.T(1110, 724, 'SLIP', 'sts', 'start');
    rung(k, { n: 5, y: 780, x0: xl, lx: 1060, rx: xr, items: [
      { s: 'sel', lab: 'GATE (OPEN)', a: 'GATE.1', b: 'GATE.2', sub: '1-2', w: '12', tb: 1 },
      { s: 'no', lab: 'PS1 ≥60psi', a: 'PS.1', b: 'PS.2', sub: 'air OK', w: '13', tb: 1 }],
      load: { s: 'coil', lab: 'SOL', a: 'SOL.1', ret: 'SOL.2' } });
    rung(k, { n: 6, y: 830, x0: xl, lx: 1060, rx: xr, items: [{ s: 'no', lab: 'LS1', a: 'LS.1', b: 'LS.2', sub: 'gate open', w: '14', tb: 1 }], load: { s: 'lamp', letter: 'W', lab: '', a: 'PLW.X1', ret: 'PLW.X2' } });
    k.T(30, 760, 'Belt slip: TR1 starts with M1. If ZSS still sees no tail-pulley motion when TR1 times out,', 'sts', 'start');
    k.T(30, 774, 'CR1 picks up, latches through SLIP RESET + CR1 23-24, opens 11-12 and stops M1.', 'sts', 'start');
    return k.segs;
  }

  /* ---------------- H: heat press PLC I/O ---------------- */
  function Hs(svg, kit, titleBlock) {
    const k = kit(svg); k.svgRef = svg;
    const W = 1200, H = 900; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    titleBlock(k, W, H, 'HEAT PRESS — PLC I/O', 'E-901');
    const X = [90, 140, 190];
    feed(k, X);
    X.forEach((x, i) => { const n = i + 1; k.L([[x, 200], [x, 290]], `F${n}.2`); k.wnv(x, 272, `2L${n}`); k.contactV(x, 290, `HC.L${n}`, `HC.T${n}`); });
    k.T(52, 314, 'HC1', 'st', 'end');
    k.L([[90, 330], [90, 420], [120, 420]], 'HC.T1'); k.L([[140, 330], [140, 380], [240, 380], [240, 420], [200, 420]], 'HC.T2');
    k.box(120, 408, 80, 24, ''); k.T(160, 424, 'HTR1 3 kW', 'sts'); k.tb(90, 380); k.wnv(90, 360, 'HT1'); k.wnv(240, 400, 'HT2');
    const c = ct(k, 400, 200, 380);
    k.L([c.x1, [500, c.x1[1]]], 'FU6.2'); k.box(500, 300, 80, 46, 'PS1'); k.T(540, 322, '24 VDC', 'sts');
    k.L([c.x2, [c.x2[0], 336], [500, 336]], 'CT.X2');
    k.L([[580, 310], [600, 310]], 'PSU.+V'); k.fuseH(600, 310, 'FU7', 'FU7.1', 'FU7.2'); k.L([[640, 310], [660, 310], [660, 860]], 'FU7.2'); k.wn(650, 300, '101');
    k.L([[580, 336], [590, 336], [590, 880], [1160, 880]], 'PSU.-V'); k.T(600, 874, '0V / M / AI0– / RTD common', 'sts', 'start');
    k.box(860, 380, 80, 420, ''); k.T(900, 372, 'PLC2 IN', 'stb2');
    const ins = [
      ['I0', 'pbno', 'START', 'START.3', 'START.4', '120'], ['I1', 'pbnc', 'STOP', 'STOP.1', 'STOP.2', '121'], ['I2', 'pbno', 'RESET', 'RESET.3', 'RESET.4', '122'],
      ['I3', 'sens', 'PRX1 PNP', 'PRX.BN', 'PRX.BK', '123'], ['I4', 'no', 'RS1 retracted', 'RS1.1', 'RS1.2', '124'], ['I5', 'no', 'RS2 extended', 'RS2.1', 'RS2.2', '125'],
      ['I6', 'no', 'PS1 ≥60 psi', 'PS.1', 'PS.2', '126'], ['I7', 'sens', 'PE-R through-beam', 'PER.BN', 'PER.BK', '127']];
    ins.forEach(([inp, kind, lab, a, b, w], i) => {
      const y = 405 + i * 50;
      k.dot(660, y);
      if (kind === 'sens') { k.L([[660, y], [700, y]], a); k.box(700, y - 12, 50, 24, ''); k.T(725, y + 4, 'BK', 'sts'); k.T(725, y - 16, lab, 'st'); k.L([[750, y], [860, y]], b); }
      else { const it = { s: kind, lab, a, b }; k.L([[660, y], [700, y]], a); if (kind === 'pbno' || kind === 'pbnc') k.pb(700, y, lab, a, b, kind === 'pbnc'); else k.no(700, y, lab, a, b); k.L([[740, y], [860, y]], b); }
      k.wn(800, y, w); k.tb(780, y); k.T(900, y + 4, inp, 'stb2');
    });
    k.box(990, 380, 70, 220, ''); k.T(1025, 372, 'PLC2 OUT', 'stb2');
    k.T(1025, 400, 'L+ ← E-STOP (111)', 'sts');
    [['Q0', 'SOL1 extend', '160'], ['Q1', 'HC1 coil', '161'], ['Q2', 'RUN light', '162'], ['Q3', 'FAULT light', '163']].forEach(([q, lab, w], i) => {
      const y = 430 + i * 44; k.T(1025, y + 4, q, 'stb2'); k.L([[1060, y], [1110, y]], ['PLC.Q0', 'PLC.Q1', 'PLC.Q2', 'PLC.Q3'][i]); k.wn(1085, y, w); k.T(1114, y + 4, lab, 'sts', 'start');
    });
    // analog (drawn on the left, fed from the same +24 V field supply)
    k.T(260, 600, 'ANALOG INPUTS', 'stb2', 'start');
    k.L([[260, 640], [320, 640]], 'PT.+'); k.T(262, 632, '+24 (101)', 'sts', 'start');
    k.box(320, 628, 46, 24, ''); k.T(343, 644, 'PT1', 'sts'); k.T(343, 622, '4-20 mA', 'sts');
    k.L([[366, 640], [480, 640]], 'PT.-'); k.wn(420, 640, '130'); k.tb(400, 640);
    k.box(480, 626, 70, 30, ''); k.T(515, 645, 'AI0+', 'stb2'); k.T(515, 672, '250 Ω → AI0– (0V)', 'sts');
    k.box(480, 700, 70, 70, ''); k.T(515, 724, 'RTD+', 'stb2'); k.T(515, 760, 'RTD–', 'stb2');
    k.L([[480, 720], [420, 720], [420, 736]], 'PLC.RTD+'); k.wn(450, 712, '140'); k.box(400, 736, 40, 24, ''); k.T(420, 752, 'PT100', 'sts');
    k.L([[420, 760], [420, 770], [480, 770], [480, 760]], 'PLC.RTD-'); k.wn(455, 780, '141');
    k.box(480, 790, 70, 30, ''); k.T(515, 809, 'TC+ / TC–', 'stb2');
    k.L([[480, 805], [440, 805]], 'PLC.TC+'); k.box(400, 795, 40, 20, ''); k.T(420, 809, 'TC1 J', 'sts'); k.wn(460, 797, '150');
    k.T(30, 806, 'TC1 (type J) = die high-limit: fault above 215 °C or below -40 °C.', 'sts', 'start');
    k.T(30, 820, 'Loop: +24 → PT1+ → PT1– → AI0+ → 250 Ω → 0V, so 4-20 mA = 1-5 V at the PLC.', 'sts', 'start');
    k.T(30, 834, 'AI0 scaled 0-150 psi. AI1 = 2-wire PT100 (lead resistance adds to the reading).', 'sts', 'start');
    return k.segs;
  }

  /* ---------------- J: booster pump skid ---------------- */
  function Js(svg, kit, titleBlock) {
    const k = kit(svg); k.svgRef = svg;
    const W = 1200, H = 900; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    titleBlock(k, W, H, 'BOOSTER PUMP SKID — PLC I/O', 'E-1001');
    const X = [90, 140, 190];
    feed(k, X);
    X.forEach((x, i) => {
      const n = i + 1;
      k.L([[x, 200], [x, 290]], `F${n}.2`); k.wnv(x, 272, `2L${n}`);
      k.contactV(x, 290, `M.L${n}`, `M.T${n}`); k.L([[x, 330], [x, 370]], `M.T${n}`);
      k.heaterV(x, 370, `OL.L${n}`, `OL.T${n}`); k.L([[x, 410], [x, 470]], `OL.T${n}`);
    });
    k.T(52, 314, 'M1', 'st', 'end'); k.T(52, 394, 'OL1', 'st', 'end');
    motor(k, 510, X, 'PUMP');
    const c = ct(k, 400, 200, 380);
    k.L([c.x1, [500, c.x1[1]]], 'FU6.2'); k.box(500, 300, 80, 46, 'PS1'); k.T(540, 322, '24 VDC', 'sts');
    k.L([c.x2, [c.x2[0], 336], [500, 336]], 'CT.X2');
    k.L([[580, 310], [600, 310]], 'PSU.+V'); k.fuseH(600, 310, 'FU7', 'FU7.1', 'FU7.2'); k.L([[640, 310], [660, 310], [660, 800]], 'FU7.2'); k.wn(650, 300, '101');
    k.box(860, 380, 80, 380, ''); k.T(900, 372, 'PLC3 IN', 'stb2');
    const ins = [
      ['I0', 'pbno', 'START', 'START.3', 'START.4', '120'], ['I1', 'pbnc', 'STOP', 'STOP.1', 'STOP.2', '121'], ['I2', 'pbno', 'RESET', 'RESET.3', 'RESET.4', '122'],
      ['I3', 'sens', 'LSL1 cap probe', 'CAP.BN', 'CAP.BK', '123'], ['I4', 'no', 'FS1 flow', 'FS.1', 'FS.2', '124'], ['I5', 'no', 'M1 13-14', 'M.13', 'M.14', '125'], ['I6', 'nc', 'OL1 95-96', 'OL.95', 'OL.96', '126']];
    ins.forEach(([inp, kind, lab, a, b, w], i) => {
      const y = 405 + i * 50;
      k.dot(660, y);
      if (kind === 'sens') { k.L([[660, y], [700, y]], a); k.box(700, y - 12, 50, 24, ''); k.T(725, y + 4, 'BK', 'sts'); k.T(725, y - 16, lab, 'st'); k.L([[750, y], [860, y]], b); }
      else { k.L([[660, y], [700, y]], a); if (kind === 'pbno' || kind === 'pbnc') k.pb(700, y, lab, a, b, kind === 'pbnc'); else if (kind === 'nc') k.nc(700, y, lab, a, b); else k.no(700, y, lab, a, b); k.L([[740, y], [860, y]], b); }
      k.wn(800, y, w); k.T(900, y + 4, inp, 'stb2');
    });
    k.box(990, 380, 70, 220, ''); k.T(1025, 372, 'PLC3 OUT', 'stb2');
    [['Q0', 'M1 coil', '140'], ['Q1', 'RUN', '141'], ['Q2', 'FAULT', '142'], ['Q3', 'PUMP light', '143']].forEach(([q, lab, w], i) => {
      const y = 430 + i * 44; k.T(1025, y + 4, q, 'stb2'); k.L([[1060, y], [1110, y]], ['PLC.Q0', 'PLC.Q1', 'PLC.Q2', 'PLC.Q3'][i]); k.wn(1085, y, w); k.T(1114, y + 4, lab, 'sts', 'start');
    });
    k.T(260, 600, 'ANALOG INPUTS (4-20 mA, 250 Ω inputs)', 'stb2', 'start');
    k.L([[260, 640], [320, 640]], 'LT.+'); k.T(262, 632, '+24 (101)', 'sts', 'start'); k.box(320, 628, 46, 24, ''); k.T(343, 644, 'LT1', 'sts'); k.T(343, 622, 'ultrasonic', 'sts');
    k.L([[366, 640], [480, 640]], 'LT.-'); k.wn(420, 640, '130'); k.tb(400, 640); k.box(480, 626, 80, 30, ''); k.T(520, 645, 'AI0 level %', 'sts');
    k.L([[260, 700], [320, 700]], 'PT.+'); k.T(262, 692, '+24 (101)', 'sts', 'start'); k.box(320, 688, 46, 24, ''); k.T(343, 704, 'PT2', 'sts'); k.T(343, 682, 'discharge', 'sts');
    k.L([[366, 700], [480, 700]], 'PT.-'); k.wn(420, 700, '131'); k.tb(400, 700); k.box(480, 686, 80, 30, ''); k.T(520, 705, 'AI1 psi', 'sts');
    k.T(30, 790, 'Pump runs from 40 % down to 15 % tank level (LT1), only if LSL1 sees liquid and OL1 is OK.', 'sts', 'start');
    k.T(30, 804, 'Faults: no flow 5 s, either transmitter below 4 mA, discharge above 120 psi.', 'sts', 'start');
    return k.segs;
  }
  return { C, D, E, F, G: Gs, H: Hs, I: Is, J: Js, _h: { feed, motor, ct, rung, rails, draw } };
})();
