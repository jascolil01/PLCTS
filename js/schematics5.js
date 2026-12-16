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
  Object.assign(SchematicsExtra, { T: netMachine('ab'), U: netMachine('s7') });
})();
