'use strict';
/* Prints for the controls & networks machines (T: Allen-Bradley / EtherNet/IP, U: Siemens / PROFINET) */
(function () {
  const { sheet, power, plcSheet } = SchematicsExtra._fp;

  function netMachine(brand) {
    const ab = brand === 'ab', N = NETX[brand];
    return function (svg, kit, titleBlock) {
      const k = sheet(svg, kit, titleBlock, 1440, 1600, ab ? 'LINE 4 TRAY INFEED — ETHERNET/IP' : 'SPIRAL FREEZER INFEED — PROFINET', ab ? 'N-401' : 'N-501');
      power(k, [90, 140, 190], '2 HP infeed belt', 3.4);
      // drive branch off the F1-F3 load side
      const DX = [262, 298, 334];
      DX.forEach((x, i) => {
        const fx = [90, 140, 190][i];
        k.dot(fx, 230 + i * 10); k.L([[fx, 230 + i * 10], [x, 230 + i * 10], [x, 300]], `F${i + 1}.2`); k.wnv(x, 270, `4L${i + 1}`);
        k.L([[x, 360], [x, 470]], `DRV.T${i + 1}`); k.wnv(x, 440, `6T${i + 1}`);
      });
      k.box(244, 300, 108, 60, ''); k.T(298, 324, ab ? 'VFD1' : 'U1', 'stb2'); k.T(298, 340, ab ? 'PowerFlex 525' : 'G120 PN', 'sts');
      k.S('circle', { cx: 298, cy: 498, r: 28 }); k.T(298, 494, 'MTR2', 'stb2'); k.T(298, 544, '1 HP metering', 'sts');
      plcSheet(k, {
        brand, plcTitle: ab ? 'PLC-4 CompactLogix' : 'PLC-SF1 S7-1200', plcSub: ab ? 'Local I/O · Ethernet port → SW1' : 'CPU 1214C DC/DC/DC · PN port → SW1',
        inputs: [
          { t: 'I0', w: '120', s: 'pbno', lab: 'START', a: 'START.3', b: 'START.4', sub: '3-4' },
          { t: 'I1', w: '121', s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', sub: '1-2' },
          { t: 'I2', w: '122', s: 'pbno', lab: 'RESET', a: 'RESET.3', b: 'RESET.4' },
          { t: 'I3', w: '111', s: 'no', lab: 'E-STOP OK', a: 'PLC.L+', b: 'PLC.I3', sub: 'jumper from [111]' },
          { t: 'I7', w: '127', s: 'no', lab: 'M1', a: 'M.13', b: 'M.14', sub: '13-14 feedback (in panel)' },
        ],
        outputs: [
          { t: 'Q0', w: '160', items: [{ s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', sub: '95-96', w: '165' }], load: { s: 'coil', lab: 'M1', a: 'M.A1', ret: 'M.A2', sub: 'infeed belt' } },
          { t: 'Q2', w: '162', load: { s: 'lamp', letter: 'G', lab: 'RUNNING', a: 'PLG.X1', ret: 'PLG.X2' } },
          { t: 'Q3', w: '163', load: { s: 'lamp', letter: 'A', lab: 'FAULT', a: 'PLR.X1', ret: 'PLR.X2' } },
        ],
        ai: [],
        title2: `SEQUENCE (${ab ? 'Logix ladder' : 'TIA LAD'}) — see the network section below`,
        notes: [
          '• Line_Run needs E-stop OK, RIO and the drive CONNECTED, and no fault.',
          '• The metering belt runs over the network: Drive Run cmd only with the guard door closed (ZS1).',
          '• Faults: M1 feedback (1 s), transfer jam (3 s), drive not running (4 s), hopper level signal bad.',
          `• Drive comm-loss action MUST be "fault": ${ab ? 'C143 = 0' : 'p2040 = 100 ms'}.`,
          '• After replacing ANY network device: restore its address/name and parameters first.',
          `• IP list: PLC ${ab ? '192.168.1.1' : '192.168.0.1'} · RIO ${N.rioIP} · drive ${N.drvIP} · laptop .100`,
        ],
      });
      // ---------- network & remote I/O section ----------
      const Y = 1080;
      k.T(40, Y, ab ? 'NETWORK (EtherNet/IP) & REMOTE I/O RIO1' : 'NETWORK (PROFINET) & REMOTE I/O rio1', 'stb2', 'start');
      k.box(60, Y + 30, 150, 50, ''); k.T(135, Y + 52, ab ? 'PLC-4' : 'PLC-SF1', 'stb2'); k.T(135, Y + 68, ab ? '192.168.1.1' : '192.168.0.1', 'sts');
      k.box(300, Y + 30, 140, 50, ''); k.T(370, Y + 52, 'SW1 switch', 'stb2'); k.T(370, Y + 68, '24 VDC from [101]', 'sts');
      k.box(540, Y + 10, 220, 40, ''); k.T(650, Y + 28, ab ? 'RIO1 1734-AENT' : 'rio1 IM 155-6 PN', 'stb2'); k.T(650, Y + 44, ab ? `IP ${N.rioIP} (switches 0-2-0)` : `name "rio1" · ${N.rioIP}`, 'sts');
      k.box(540, Y + 64, 220, 40, ''); k.T(650, Y + 82, ab ? 'VFD1 PowerFlex 525' : 'U1 G120 CU240E-2 PN', 'stb2'); k.T(650, Y + 98, ab ? `IP ${N.drvIP} (C128 = 1)` : `name "drive1" · ${N.drvIP} · telegram 1`, 'sts');
      k.L([[210, Y + 55], [300, Y + 55]]); k.L([[440, Y + 45], [500, Y + 45], [500, Y + 30], [540, Y + 30]]); k.L([[440, Y + 65], [500, Y + 65], [500, Y + 84], [540, Y + 84]]);
      k.T(255, Y + 48, 'port 1', 'sts'); k.T(470, Y + 40, '2', 'sts'); k.T(470, Y + 80, '3', 'sts');
      // station power and field I/O
      const X0 = 860, RY = Y + 150;
      k.box(X0, RY, 420, 250, ''); k.T(X0 + 210, RY + 18, ab ? 'RIO1: 1734-AENT · IB4 · OB4E · IE2C' : 'rio1: IM155-6 · DI 4x24VDC · DQ 4x24VDC · AI 2xI · server', 'stb2');
      k.L([[60, RY + 20], [X0, RY + 20]], 'RIO.+24'); k.wn(120, RY + 20, '101'); k.T(X0 + 6, RY + 34, ab ? 'V+ / FP V+ (jumper)' : 'L+ / P1 (jumper)', 'sts', 'start');
      k.L([[60, RY + 230], [X0, RY + 230]], 'RIO.0V'); k.wn(120, RY + 230, '0V'); k.T(X0 + 6, RY + 226, ab ? 'COM / FP COM' : 'M / P2', 'sts', 'start');
      const io = [
        ['PE1 tray', 'IN0', 'DI0', '210', 'PE1.BK'], ['PE2 jam', 'IN1', 'DI1', '211', 'PE2.BK'], ['ZS1 guard', 'IN2', 'DI2', '212', 'GD.BK'],
      ];
      io.forEach(([lab, a1, s1, w, t], i) => {
        const y = RY + 50 + i * 30;
        k.dot(200 + i * 20, RY + 20); k.L([[200 + i * 20, RY + 20], [200 + i * 20, y], [420, y]], 'PE1.BN');
        k.box(420, y - 10, 70, 20, ''); k.T(455, y + 4, lab, 'sts');
        k.L([[490, y], [X0, y]], t); k.wn(560, y, w); k.T(X0 + 6, y + 4, `${ab ? a1 : s1} · ${ab ? `RIO1:1:I.Pt0${i}.Data` : `%I2.${i}`}`, 'sts', 'start');
      });
      [['BLUE beacon METERING', 'OUT0', 'DQ0', '220', 'BCN.X1', 0], ['RED beacon HOPPER LOW', 'OUT1', 'DQ1', '221', 'BCR.X1', 1]].forEach(([lab, a1, s1, w, t, i]) => {
        const y = RY + 176 + i * 28;
        k.L([[X0, y], [720, y]], t); k.wn(800, y, w); k.T(X0 + 6, y + 4, `${ab ? a1 : s1} · ${ab ? `RIO1:2:O.Pt0${i}.Data` : `%Q2.${i}`}`, 'sts', 'start');
        k.lamp(707, y, i ? 'R' : 'B', ''); k.T(650, y + 4, lab, 'sts', 'end'); k.L([[694, y], [660, y], [660, RY + 230]]); k.dot(660, RY + 230);
      });
      const ay = RY + 140;
      k.dot(260, RY + 20); k.L([[260, RY + 20], [260, ay], [420, ay]], 'LT.+'); k.box(420, ay - 10, 70, 20, ''); k.T(455, ay + 4, 'LT1 level', 'sts');
      k.L([[490, ay], [X0, ay]], 'LT.-'); k.wn(560, ay, '230'); k.T(X0 + 6, ay + 4, `${ab ? 'IN0+ · RIO1:3:I.Ch0Data' : 'AI0+ · %IW256'} (4-20 mA = 0-100 %)`, 'sts', 'start');
      k.T(40, RY + 272, `• Station power and field power are fed from [101] (FU7). A lost field-power feed shows as a module diagnostic, not a lost connection.`, 'sts', 'start');
      k.T(40, RY + 290, `• ${ab ? 'Adapter address = thumbwheels (999 = DHCP default on a new adapter).' : 'A new IM / drive control unit has NO PROFINET name — assign it from TIA (Online & diagnostics).'}`, 'sts', 'start');
      return k.segs;
    };
  }
  function V(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1440, 1180, 'LINE 6 CHECKWEIGHER & REJECT', 'F-601');
    power(k, [90, 140, 190], '2 HP weigh conveyor', 3.4);
    plcSheet(k, {
      brand: 'ab', plcTitle: 'PLC-CW6 CompactLogix', plcSub: 'slot 1 DC IN · slot 2 DC OUT · slot 3 AI',
      inputs: [
        { t: 'I0', w: '120', s: 'pbno', lab: 'START', a: 'START.3', b: 'START.4', sub: '3-4' },
        { t: 'I1', w: '121', s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', sub: '1-2' },
        { t: 'I2', w: '122', s: 'pbno', lab: 'RESET', a: 'RESET.3', b: 'RESET.4' },
        { t: 'I3', w: '123', s: 'sens', lab: 'PE1', a: 'PE1.BN', b: 'PE1.BK', sub: 'infeed' },
        { t: 'I4', w: '124', s: 'no', lab: 'CW1 UNDER', a: 'CW.R1', b: 'CW.R2', sub: 'R1-R2 (pulse)' },
        { t: 'I5', w: '125', s: 'sens', lab: 'PE2', a: 'PE2.BN', b: 'PE2.BK', sub: 'bin chute' },
        { t: 'I6', w: '126', s: 'sens', lab: 'PRX1', a: 'BIN.BN', b: 'BIN.BK', sub: 'bin locked' },
        { t: 'I7', w: '127', s: 'no', lab: 'CW1 OK', a: 'CW.H1', b: 'CW.H2', sub: 'H1-H2 (held closed)' },
      ],
      outputs: [
        { t: 'Q0', w: '160', items: [{ s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', sub: '95-96', w: '165' }], load: { s: 'coil', lab: 'M1', a: 'M.A1', ret: 'M.A2', sub: 'weigh conveyor' } },
        { t: 'Q1', w: '161', load: { s: 'coil', lab: 'SOL1', a: 'SOL.1', ret: 'SOL.2', sub: 'reject blast' } },
        { t: 'Q2', w: '162', load: { s: 'lamp', letter: 'G', lab: 'RUNNING', a: 'PLG.X1', ret: 'PLG.X2' } },
        { t: 'Q3', w: '163', load: { s: 'lamp', letter: 'A', lab: 'FAULT', a: 'PLR.X1', ret: 'PLR.X2' } },
      ],
      ai: [{ t: 'AI0', w: '130', lab: 'CW1 AO', a: 'CW.AO+', b: 'CW.AO-', range: '0-1000 g' }],
      title2: 'SEQUENCE (Logix ladder, tags aliased to I/O)',
      notes: [
        '• Line_Run needs CW_Healthy (I7) and Reject_Bin_Locked (I6).',
        '• CW1 decides: a pack under the limit pulses R1-R2 → Reject_Pending → blast after 2.2 s.',
        '• Reject_Confirm_PE (I5) must see the pack drop within 3.5 s or the line FAULTS.',
        '• QA: limit 490 g for a 500 g pack. A 470 g test pack must be rejected every check.',
        '• Calibrate span ONLY with the certified 500 g weight. Zero with the table empty and clean.',
        '• Nothing may touch the weigh table (guards, cables, product build-up).',
        '• Load cell 2 mV/V, 1 kg, 10 V excitation: 500 g ≈ 10 mV.',
      ],
    });
    // load cell loop
    const Y = 1010;
    k.T(40, Y, 'LOAD CELL LC1 → CW1 (shielded 4-core)', 'stb2', 'start');
    [['EX+', 'red', '301', 'CW.EX+'], ['EX−', 'black', '302', 'CW.EX-'], ['SIG+', 'green', '303', 'LC.S+'], ['SIG−', 'white', '304', 'LC.S-']].forEach(([t, col, w, term], i) => {
      const y = Y + 30 + i * 26;
      k.L([[260, y], [700, y]], term); k.wn(480, y, w); k.T(250, y + 4, `CW1 ${t}`, 'sts', 'end'); k.T(710, y + 4, `LC1 ${t} (${col})`, 'sts', 'start');
    });
    return k.segs;
  }

  function W(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1440, 1050, 'CASE SEALER CS-1 & HOT-MELT', 'F-701');
    power(k, [90, 140, 190], '2 HP sealer drive', 3.4);
    [90, 140].forEach((fx, i) => { const x = 270 + i * 40; k.dot(fx, 232 + i * 10); k.L([[fx, 232 + i * 10], [x, 232 + i * 10], [x, 330]], `F${i + 1}.2`); k.wnv(x, 280, `7L${i + 1}`); });
    k.box(250, 330, 100, 56, ''); k.T(300, 352, 'HM1 hot-melt', 'stb2'); k.T(300, 368, '480 V 1Φ · 3 kW tank', 'sts');
    plcSheet(k, {
      brand: 's7', plcTitle: 'PLC-CS1 S7-1200', plcSub: 'CPU 1214C DC/DC/DC + SM 1231 AI',
      inputs: [
        { t: 'I0', w: '120', s: 'pbno', lab: 'START', a: 'START.3', b: 'START.4', sub: '3-4' },
        { t: 'I1', w: '121', s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', sub: '1-2' },
        { t: 'I2', w: '122', s: 'pbno', lab: 'RESET', a: 'RESET.3', b: 'RESET.4' },
        { t: 'I3', w: '123', s: 'sens', lab: 'PE1', a: 'PE1.BN', b: 'PE1.BK', sub: 'case at gun' },
        { t: 'I4', w: '124', s: 'sens', lab: 'PE2', a: 'PE2.BN', b: 'PE2.BK', sub: 'flap up' },
        { t: 'I5', w: '125', s: 'no', lab: 'HM1 READY', a: 'HMU.R1', b: 'HMU.R2', sub: 'RDY 1-2' },
      ],
      outputs: [
        { t: 'Q0', w: '160', items: [{ s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', sub: '95-96', w: '165' }], load: { s: 'coil', lab: 'M1', a: 'M.A1', ret: 'M.A2', sub: 'sealer drive' } },
        { t: 'Q1', w: '161', load: { s: 'coil', lab: 'GUN1', a: 'GUN.1', ret: 'GUN.2', sub: 'glue gun 24 V' } },
        { t: 'Q2', w: '162', load: { s: 'lamp', letter: 'G', lab: 'RUNNING', a: 'PLG.X1', ret: 'PLG.X2' } },
        { t: 'Q3', w: '163', load: { s: 'lamp', letter: 'A', lab: 'FAULT', a: 'PLR.X1', ret: 'PLR.X2' } },
      ],
      ai: [{ t: 'AI0', w: '130', lab: 'HM1 mA', a: 'HMU.AO+', b: 'HMU.AO-', range: '0-250 °C' }],
      title2: 'SEQUENCE (TIA LAD, symbolic tags)',
      notes: [
        '• "Sealer_Run" needs "HotMelt_Ready" (%I0.5): tank, hose and gun at temperature, level OK.',
        '• "Glue_Gun_1" (%Q0.1) fires while PE1 sees a case and the tank is ≥ 150 °C.',
        '• FAULT: flap up at PE2 for 1 s, or glue temperature < 150 °C for 3 s while running.',
        '• Glue spec: application 170-180 °C (setpoint 175). Below ~165 °C bonds fail — cases pop open.',
        '• Hot-melt: 175 °C glue causes serious burns. Face shield + gloves; depressurize before opening the gun.',
        '• HM1 is fed at 480 V from F1/F2 — lock out at DS1 before working on the tank or hose.',
      ],
    });
    return k.segs;
  }

  /* ---------- X: tray denester with IO-Link ---------- */
  function X(svg, kit, titleBlock) {
    const k = sheet(svg, kit, titleBlock, 1440, 1640, 'TRAY DENESTER — IO-LINK & VALVE ISLAND', 'N-601');
    power(k, [90, 140, 190], '0.75 HP outfeed conveyor', 1.6);
    plcSheet(k, {
      brand: 'ab', plcTitle: 'PLC-DN1 CompactLogix', plcSub: 'Local I/O · Ethernet port → SW1',
      inputs: [
        { t: 'I0', w: '120', s: 'pbno', lab: 'START', a: 'START.3', b: 'START.4', sub: '3-4' },
        { t: 'I1', w: '121', s: 'pbnc', lab: 'STOP', a: 'STOP.1', b: 'STOP.2', sub: '1-2' },
        { t: 'I2', w: '122', s: 'pbno', lab: 'RESET', a: 'RESET.3', b: 'RESET.4' },
        { t: 'I3', w: '111', s: 'no', lab: 'E-STOP OK', a: 'PLC.L+', b: 'PLC.I3', sub: 'jumper from [111]' },
        { t: 'I7', w: '127', s: 'no', lab: 'M1', a: 'M.13', b: 'M.14', sub: '13-14 feedback (in panel)' },
      ],
      outputs: [
        { t: 'Q0', w: '160', items: [{ s: 'nc', lab: 'OL1', a: 'OL.95', b: 'OL.96', sub: '95-96', w: '165' }], load: { s: 'coil', lab: 'M1', a: 'M.A1', ret: 'M.A2', sub: 'outfeed conveyor' } },
        { t: 'Q2', w: '162', load: { s: 'lamp', letter: 'G', lab: 'RUNNING', a: 'PLG.X1', ret: 'PLG.X2' } },
        { t: 'Q3', w: '163', load: { s: 'lamp', letter: 'A', lab: 'FAULT', a: 'PLR.X1', ret: 'PLR.X2' } },
      ],
      ai: [],
      title2: 'SEQUENCE (Logix ladder) — the cell I/O is on the IO-Link master (section below)',
      notes: [
        '• Cell_Run needs E-stop OK, IOL1 connected, VI1 data valid, magazine not empty (DS1 ≤ 520 mm).',
        '• Cycle 4.5 s: Y1 cyl A down 0-1.6 s · Y2 vacuum 0.6-3.6 s · Y3 cyl B out 2.0-3.9 s.',
        '• Watchdogs: B1 within 1.2 s of Y1, B2 within 1.2 s of Y3, vacuum ≤ −40 kPa while carrying,',
        '  air ≥ 60 psi (PS1), PS1/DS1/VS1 process data valid.',
        '• UA (valve power) comes from [111] AFTER the E-stop; US (master + sensors) from [101].',
        '• IP: PLC 192.168.1.1 · IOL1 192.168.1.30 (static) · laptop .100',
      ],
    });
    const Y = 1080;
    k.T(40, Y, 'NETWORK (EtherNet/IP) & IO-LINK MASTER IOL1', 'stb2', 'start');
    k.box(60, Y + 30, 150, 50, ''); k.T(135, Y + 52, 'PLC-DN1', 'stb2'); k.T(135, Y + 68, '192.168.1.1', 'sts');
    k.box(300, Y + 30, 140, 50, ''); k.T(370, Y + 52, 'SW1 switch', 'stb2'); k.T(370, Y + 68, '24 VDC from [101]', 'sts');
    k.L([[210, Y + 55], [300, Y + 55]]); k.L([[440, Y + 55], [540, Y + 55]]);
    const MX = 540, MY = Y + 20, MH = 380;
    k.box(MX, MY, 260, MH, ''); k.T(MX + 130, MY + 20, 'IOL1 IO-Link master', 'stb2'); k.T(MX + 130, MY + 36, '8 ports · IP 192.168.1.30 · Data Storage ON', 'sts');
    k.L([[60, MY + 70], [MX, MY + 70]], 'IOL.US+'); k.wn(260, MY + 70, '101'); k.T(MX + 6, MY + 66, 'US+ (master + sensors)', 'sts', 'start');
    k.L([[60, MY + 100], [MX, MY + 100]], 'IOL.UA+'); k.wn(260, MY + 100, '111'); k.T(MX + 6, MY + 96, 'UA+ (actuators, after E-stop)', 'sts', 'start');
    k.L([[60, MY + 130], [MX, MY + 130]], 'IOL.US-'); k.wn(260, MY + 130, '0V'); k.T(MX + 6, MY + 126, 'US− / UA−', 'sts', 'start');
    const ports = [
      ['X1', 'PS1', 'IO-Link', 'PS1 air pressure 0-10 bar (psi)', 'PS1.1', 'PS1_Air_psi'],
      ['X2', 'DS1', 'IO-Link', 'DS1 laser distance LD-600 (FAR)', 'DS1.1', 'DS1_Stack_mm'],
      ['X3', 'VS1', 'IO-Link', 'VS1 vacuum −100…0 kPa', 'VS1.1', 'VS1_Vacuum_kPa'],
      ['X4', 'VI', 'IO-Link class B', 'VI1 valve island — 5-pin cordset', 'VI.1', 'Y1 stn1 cyl A · Y2 stn2 vac · Y3 stn3 cyl B'],
      ['X5', 'B1', 'DI (SIO)', 'B1 reed — cyl A extended', 'B1.BN', 'pin 4 → B1_AExt'],
      ['X6', 'B2', 'DI (SIO)', 'B2 reed — cyl B extended', 'B2.BN', 'pin 4 → B2_BExt'],
      ['X7', 'TL', 'IO-Link', 'TL1 smart stack light G/A/R', 'TL.1', 'TL_G / TL_A / TL_R'],
      ['X8', '', 'unused', '(spare)', null, ''],
    ];
    ports.forEach(([p, dev, mode, lab, t, data], i) => {
      const y = MY + 160 + i * 27;
      k.T(MX + 250, y + 4, `${p} · ${mode}`, 'sts', 'end');
      if (!t) return;
      k.L([[MX + 260, y], [1010, y]], t); k.T(880, y - 4, `${p}/1·4·3${p === 'X4' ? '·2·5' : ''}`, 'sts');
      k.box(1010, y - 11, 360, 22, ''); k.T(1016, y + 4, `${lab} → ${data}`, 'sts', 'start');
    });
    k.T(40, MY + MH + 30, '• M12 A-coded pins: 1 = L+ (BN), 3 = L− (BU), 4 = C/Q (BK, IO-Link or switching signal), 2 = UA+ / 5 = UA− on the class B port only.', 'sts', 'start');
    k.T(40, MY + MH + 48, '• Each port has its own short-circuit protection: a shorted cordset switches only that port off (red LED) and retries.', 'sts', 'start');
    k.T(40, MY + MH + 66, '• Port validation = "identical device" (vendor/device ID). A replacement must be the same model. Data Storage restores its parameters.', 'sts', 'start');
    k.T(40, MY + MH + 84, '• Valve island VI1: station 1 → cyl A ports 2/4, station 2 → vacuum generator, station 3 → cyl B. Tubing per pneumatic print P-601.', 'sts', 'start');
    return k.segs;
  }
  Object.assign(SchematicsExtra, { T: netMachine('ab'), U: netMachine('s7'), V, W, X });
})();
