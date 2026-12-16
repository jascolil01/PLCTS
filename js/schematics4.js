'use strict';
/* Prints for the food-processing machines (R: Allen-Bradley conveyor, S: Siemens CIP skid) */
(function () {
  const { feed, ct } = SchematicsExtra._h;
  const sheet = (svg, kit, titleBlock, W, H, title, dwg) => { const k = kit(svg); k.svgRef = svg; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); titleBlock(k, W, H, title, dwg); return k; };
  const addr = (brand, t) => {
    let m;
    if ((m = /^I(\d)$/.exec(t))) return brand === 'ab' ? `IN${m[1]} · Local:1:I.Data.${m[1]}` : `DI .${m[1]} · %I0.${m[1]}`;
    if ((m = /^Q(\d)$/.exec(t))) return brand === 'ab' ? `OUT${m[1]} · Local:2:O.Data.${m[1]}` : `DQ .${m[1]} · %Q0.${m[1]}`;
    if ((m = /^AI(\d)$/.exec(t))) return brand === 'ab' ? `IN${m[1]}+ · Local:3:I.Ch${m[1]}Data` : `AI ${m[1]}+ · %IW${96 + 2 * m[1]}`;
    return t;
  };

  function power(k, X, motorLab, fla) {
    feed(k, X);
    X.forEach((x, i) => {
      const n = i + 1;
      k.L([[x, 200], [x, 290]], `F${n}.2`); k.wnv(x, 272, `2L${n}`);
      k.contactV(x, 290, `M.L${n}`, `M.T${n}`);
      k.L([[x, 330], [x, 370]], `M.T${n}`); k.wnv(x, 350, `3L${n}`);
      k.heaterV(x, 370, `OL.L${n}`, `OL.T${n}`);
      k.L([[x, 410], [x, 470]], `OL.T${n}`); k.tb(x, 440); k.wnv(x, 456, `T${n}`);
      k.L([[x, 470], [140 + (x - 140) * 0.35, 500]], `MTR.T${n}`);
    });
    k.T(52, 314, 'M1', 'st', 'end'); k.T(52, 394, 'OL1', 'st', 'end'); k.T(52, 444, 'TB1', 'st', 'end');
    k.S('circle', { cx: 140, cy: 528, r: 30 }); k.T(140, 524, 'MTR1', 'stb2'); k.T(140, 576, motorLab, 'sts'); k.T(140, 592, `FLA ${fla} A`, 'sts');
  }

  /* o: {brand, inputs:[{t:'I0', w, s, lab, a, b, sub}], outputs:[...], ai:[...], notes:[]} */
  function plcSheet(k, o) {
    const c = ct(k, 420, 210, 400);
    k.L([c.x1, [500, c.x1[1]], [500, 360]], 'FU6.2'); k.wn(470, c.x1[1], '1');
    k.box(460, 360, 100, 40, ''); k.T(510, 384, 'PS1 24 VDC', 'sts');
    const BUS = 640, PX = 900, PR = 1200, ZR = 1390, Y0 = 440, YB = 960, BT = 492;
    k.L([[530, 400], [530, Y0], [ZR - 120, Y0]], 'PSU.+V'); k.wn(570, Y0, '100'); k.T(560, Y0 - 22, '+24 V', 'sts');
    k.L([[490, 400], [490, YB], [ZR, YB], [ZR, 480]], 'PSU.-V'); k.wn(760, YB, '0V'); k.T(ZR + 6, 476, '0 V', 'sts', 'start');
    // PLC power
    k.dot(PX + 40, Y0); k.L([[PX + 40, Y0], [PX + 40, BT]], 'PLC.24V'); k.T(PX + 46, BT - 8, o.brand === 'ab' ? '+24V' : 'L+', 'sts', 'start');
    // input bus (fused 101)
    k.dot(BUS - 40, Y0); k.L([[BUS - 40, Y0], [BUS - 40, 456]], 'FU7.1'); k.fuseV(BUS - 40, 456, 'FU7 2A', 'FU7.1', 'FU7.2');
    k.L([[BUS - 40, 496], [BUS - 40, 506], [BUS, 506], [BUS, 940]], 'TB.101a'); k.wn(BUS + 18, 506, '101'); k.tb(BUS, 506);
    // PLC box
    k.box(PX, BT, PR - PX, 460, '');
    k.T((PX + PR) / 2, BT + 22, o.plcTitle, 'stb2'); k.T((PX + PR) / 2, BT + 38, o.plcSub, 'sts');
    o.inputs.forEach((d, i) => {
      const y = 560 + i * 44;
      k.dot(BUS, y);
      const xs = 720;
      k.L([[BUS, y], [xs, y]], d.a);
      if (d.s === 'pbno' || d.s === 'pbnc') k.pb(xs, y, d.lab, d.a, d.b, d.s === 'pbnc');
      else if (d.s === 'no' || d.s === 'nc') k[d.s](xs, y, d.lab, d.a, d.b);
      else { k.box(xs, y - 10, 40, 20, ''); k.T(xs + 20, y + 4, d.lab, 'sts'); }
      if (d.sub) k.T(xs + 48, y - 6, d.sub, 'sts', 'start');
      k.L([[xs + 40, y], [PX, y]], d.b); k.tb(820, y); k.wn(862, y, d.w);
      k.T(PX + 6, y + 4, addr(o.brand, d.t), 'sts', 'start');
    });
    k.L([[PX + 80, BT + 460], [PX + 80, YB]], 'PLC.M'); k.dot(PX + 80, YB); k.T(PX + 86, BT + 452, o.brand === 'ab' ? 'DC COM' : '1M', 'sts', 'start');
    // output power through the E-stop
    k.dot(1300, Y0); k.L([[1300, Y0], [1300, 466], [1280, 466]], 'FU8.1'); k.T(1306, 460, 'FU8 3A · [110]', 'sts', 'start');
    k.pb(1240, 466, 'E-STOP', 'ES.12', 'ES.11', true); k.L([[1240, 466], [PR - 40, 466], [PR - 40, BT]], 'PLC.L+'); k.wn(1200, 466, '111');
    k.T(PR - 46, BT + 14, o.brand === 'ab' ? 'VDC' : '3L+', 'sts', 'end');
    o.outputs.forEach((d, i) => {
      const y = 570 + i * 80;
      k.L([[PR, y], [PR + 30, y]], 'PLC.' + d.t); k.T(PR - 6, y + 4, addr(o.brand, d.t), 'sts', 'end'); k.wn(PR + 20, y, d.w);
      let x = PR + 30;
      for (const it of d.items || []) { k[it.s](x, y, it.lab, it.a, it.b, it.sub); x += 40; k.L([[x, y], [x + 10, y]], it.b); x += 10; if (it.w) k.wn(x - 2, y, it.w); }
      const lx = ZR - 34;
      k.L([[x, y], [lx - 13, y]], d.load.a);
      if (d.load.s === 'lamp') k.lamp(lx, y, d.load.letter, d.load.lab); else { k.coil(lx, y, d.load.lab); if (d.load.sub) k.T(lx, y + 30, d.load.sub, 'sts'); }
      k.L([[lx + 13, y], [ZR, y]], d.load.ret); k.dot(ZR, y);
      if (d.tap) { k.dot(d.tap.x, y); k.L([[d.tap.x, y], [d.tap.x, y + 36], [lx - 13, y + 36]], d.tap.a); k.lamp(lx, y + 36, d.tap.letter, ''); k.T(lx - 22, y + 58, d.tap.lab, 'sts', 'end'); k.L([[lx + 13, y + 36], [ZR, y + 36]], d.tap.ret); k.dot(ZR, y + 36); }
    });
    // analog loops
    (o.ai || []).forEach((d, i) => {
      const y = 904 + i * 26;
      k.dot(BUS, y); k.L([[BUS, y], [720, y]], d.a); k.box(720, y - 11, 56, 22, ''); k.T(748, y + 4, d.lab, 'sts');
      k.L([[776, y], [PX, y]], d.b); k.tb(820, y); k.wn(862, y, d.w); k.T(PX + 6, y + 4, addr(o.brand, d.t) + ' (4-20 mA)', 'sts', 'start');
      k.T(640 - 50, y + 4, d.range, 'sts', 'end');
    });
    k.T(40, 640, o.title2, 'stb2', 'start');
    o.notes.forEach((n, i) => k.T(40, 662 + i * 17, n, 'sts', 'start'));
  }

  function R(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1440, 1050, 'LINE 3 METAL-DETECTOR REJECT CONVEYOR', 'F-301');
    power(k, [90, 140, 190], '2 HP washdown', 3.4);
    plcSheet(k, {
      brand: 'ab', plcTitle: 'PLC-3 CompactLogix', plcSub: 'slot 1 DC IN · slot 2 DC OUT · slot 3 AI',
      inputs: [
        { t: 'I0', w: '120', s: 'pbno', lab: 'START', a: 'START.3', b: 'START.4', sub: '3-4' },
        { t: 'I1', w: '121', s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', sub: '1-2' },
        { t: 'I2', w: '122', s: 'pbno', lab: 'RESET', a: 'RESET.3', b: 'RESET.4' },
        { t: 'I3', w: '123', s: 'sens', lab: 'PE1', a: 'PE1.BN', b: 'PE1.BK', sub: 'infeed' },
        { t: 'I4', w: '124', s: 'no', lab: 'MD1 detect', a: 'MD.D1', b: 'MD.D2', sub: 'D1-D2' },
        { t: 'I5', w: '125', s: 'sens', lab: 'PE2', a: 'PE2.BN', b: 'PE2.BK', sub: 'bin chute' },
        { t: 'I6', w: '126', s: 'sens', lab: 'PRX1', a: 'BIN.BN', b: 'BIN.BK', sub: 'bin locked' },
        { t: 'I7', w: '127', s: 'no', lab: 'MD1 healthy', a: 'MD.H1', b: 'MD.H2', sub: 'H1-H2 (held closed)' },
      ],
      outputs: [
        { t: 'Q0', w: '160', items: [{ s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', sub: '95-96', w: '165' }], load: { s: 'coil', lab: 'M1', a: 'M.A1', ret: 'M.A2', sub: 'conveyor' } },
        { t: 'Q1', w: '161', load: { s: 'coil', lab: 'SOL1', a: 'SOL.1', ret: 'SOL.2', sub: 'reject blast' } },
        { t: 'Q2', w: '162', load: { s: 'lamp', letter: 'G', lab: 'RUNNING', a: 'PLG.X1', ret: 'PLG.X2' } },
        { t: 'Q3', w: '163', load: { s: 'lamp', letter: 'A', lab: 'FAULT', a: 'PLR.X1', ret: 'PLR.X2' } },
      ],
      ai: [{ t: 'AI0', w: '130', lab: 'PT1', a: 'PT.+', b: 'PT.-', range: '0-150 psi' }],
      title2: 'SEQUENCE (Logix ladder, tags aliased to I/O)',
      notes: [
        '• Line_Run needs MD_Healthy (I7) and Reject_Bin_Locked (I6). No detector = no production.',
        '• MD_Detect (I4) sets Reject_Pending. After 2.2 s travel, SOL1 blasts for 0.5 s.',
        '• Reject_Confirm_PE (I5) must see the pack drop within 3.5 s or the line FAULTS.',
        '• FAULT on reject air < 60 psi for 2 s (PT1 on Ch0). FAULT lamp also on if MD unhealthy.',
        '• MD1 relays: D1-D2 pulses on detection; H1-H2 is CLOSED when healthy (fail-safe).',
        '• QA: a 2.0 mm Fe test pack must be rejected at every check. Never bypass a reject.',
        '• Washdown: keep cord grips tight and covers on. Megger motors after a flood.',
      ],
    });
    return k.segs;
  }

  function S(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1440, 1050, 'CIP SKID — CAUSTIC WASH', 'F-401');
    power(k, [90, 140, 190], '5 HP supply pump', 7.6);
    plcSheet(k, {
      brand: 's7', plcTitle: 'PLC-CIP S7-1200', plcSub: 'CPU 1214C DC/DC/DC + SM 1231 AI',
      inputs: [
        { t: 'I0', w: '120', s: 'pbno', lab: 'CIP START', a: 'START.3', b: 'START.4', sub: '3-4' },
        { t: 'I1', w: '121', s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', sub: '1-2' },
        { t: 'I2', w: '122', s: 'pbno', lab: 'RESET', a: 'RESET.3', b: 'RESET.4' },
        { t: 'I3', w: '123', s: 'sens', lab: 'LSL', a: 'LSL.BN', b: 'LSL.BK', sub: 'tank level OK' },
        { t: 'I4', w: '124', s: 'sens', lab: 'FS1', a: 'FS.BN', b: 'FS.BK', sub: 'supply flow' },
        { t: 'I5', w: '125', s: 'sens', lab: 'ZS1', a: 'SWP.BN', b: 'SWP.BK', sub: 'swing panel CIP' },
        { t: 'I7', w: '127', s: 'no', lab: 'M1', a: 'M.13', b: 'M.14', sub: '13-14 feedback (in panel)' },
      ],
      outputs: [
        { t: 'Q0', w: '160', items: [{ s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', sub: '95-96', w: '165' }], load: { s: 'coil', lab: 'M1', a: 'M.A1', ret: 'M.A2', sub: 'supply pump' }, tap: { x: PRX(), a: 'PLG.X1', ret: 'PLG.X2', letter: 'G', lab: 'PUMP RUN [165]' } },
        { t: 'Q1', w: '161', load: { s: 'coil', lab: 'SV1', a: 'SV.1', ret: 'SV.2', sub: 'steam' } },
        { t: 'Q2', w: '162', load: { s: 'coil', lab: 'DP1', a: 'DP.+', ret: 'DP.-', sub: 'caustic dosing' } },
        { t: 'Q3', w: '163', load: { s: 'lamp', letter: 'A', lab: 'FAULT', a: 'PLR.X1', ret: 'PLR.X2' } },
      ],
      ai: [{ t: 'AI0', w: '130', lab: 'TT1', a: 'TT.+', b: 'TT.-', range: '0-150 °C' }, { t: 'AI1', w: '131', lab: 'CIT1', a: 'CT2.+', b: 'CT2.-', range: '0-200 mS/cm' }],
      title2: 'SEQUENCE (TIA LAD, symbolic tags)',
      notes: [
        '• "CIP_Run" needs "Swing_Panel_CIP" (%I0.5) — route proven before caustic moves.',
        '• "Supply_Pump_M1" (%Q0.0) runs only with "Tank_Level_OK" (%I0.3).',
        '• M1 aux 13-14 must answer in 1 s (%I0.7) and FS1 must prove flow in 5 s, or FAULT.',
        '• SV1 steam heats to 75 °C; DP1 doses caustic to 60 mS/cm — only with flow proven.',
        '• Wash spec: return ≥ 70 °C AND ≥ 55 mS/cm, held for the timed wash.',
        '• TT1 / CIT1: 2-wire 4-20 mA, scaled in the PLC (NORM_X / SCALE_X).',
        '• Caustic: face shield, gloves, apron. Lock out steam as well as electrical.',
      ],
    });
    return k.segs;
  }
  function PRX() { return 1300; }
  Object.assign(SchematicsExtra, { R, S, _fp: { sheet, power, plcSheet, addr } });
})();
