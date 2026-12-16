'use strict';
/* Controls & networks machines: T = tray infeed on an Allen-Bradley CompactLogix-style PLC with POINT I/O and a
   PowerFlex 525-style drive on EtherNet/IP; U = the same line on a Siemens S7-1200-style PLC with ET 200SP
   remote I/O and a G120-style drive on PROFINET. */
const PROGRAM_NET = [
  { cmt: 'Line run latch — needs E-stop OK, the remote I/O and the metering drive connected, and no fault', logic: ser(par(no('I0.0'), no('Run')), no('I0.1'), no('I0.3'), no('RIO_OK'), no('DRV_OK'), nc('Fault')), out: { t: 'coil', tag: 'Run' } },
  { cmt: 'Infeed belt contactor M1 (through OL1 95-96)', logic: no('Run'), out: { t: 'coil', tag: 'Q0.0' } },
  { cmt: 'Metering belt drive run command (over the network) — only with the transfer guard door closed', logic: ser(no('Run'), no('I1.2')), out: { t: 'coil', tag: 'DrvRun' } },
  { cmt: 'M1 feedback watchdog: aux 13-14 must answer within 1 s', logic: ser(no('Q0.0'), nc('I0.7')), out: { t: 'ton', tag: 'T1', pre: 1.0 } },
  { cmt: 'Transfer jam: jam eye blocked for 3 s', logic: ser(no('Run'), no('I1.1')), out: { t: 'ton', tag: 'T2', pre: 3.0 } },
  { cmt: 'Drive not following: commanded but not running within 4 s', logic: ser(no('DrvRun'), nc('DRV_ACT')), out: { t: 'ton', tag: 'T3', pre: 4.0 } },
  { cmt: 'Hopper level signal bad (wire break / out of range)', logic: par(cmp('AI4', '<', -5), cmp('AI4', '>', 110)), out: { t: 'ton', tag: 'T4', pre: 1.0 } },
  { cmt: 'Fault latch: feedback, jam, drive or analog fault; cleared by RESET', logic: ser(par(no('T1.DN'), no('T2.DN'), no('T3.DN'), no('T4.DN'), no('Fault')), nc('I0.2')), out: { t: 'coil', tag: 'Fault' } },
  { cmt: 'Tray counter — infeed photo-eye', logic: no('I1.0'), out: { t: 'ctu', tag: 'C1' } },
  { cmt: 'Green RUNNING lamp', logic: no('Run'), out: { t: 'coil', tag: 'Q0.2' } },
  { cmt: 'Amber FAULT lamp: line fault, or a network device not OK', logic: par(no('Fault'), nc('RIO_OK'), nc('DRV_OK')), out: { t: 'coil', tag: 'Q0.3' } },
  { cmt: 'Blue beacon at the transfer: metering belt running', logic: ser(no('DrvRun'), no('DRV_ACT')), out: { t: 'coil', tag: 'Q1.0' } },
  { cmt: 'Red beacon: hopper low (< 15 %)', logic: ser(cmp('AI4', '<', 15), cmp('AI4', '>', -5)), out: { t: 'coil', tag: 'Q1.1' } },
];
const TAGS_NET = {
  ab: {
    'I0.0': 'Start_PB', 'I0.1': 'Stop_PB', 'I0.2': 'Reset_PB', 'I0.3': 'EStop_OK', 'I0.7': 'M1_Aux', 'I1.0': 'Tray_Present_PE1', 'I1.1': 'Transfer_Jam_PE2', 'I1.2': 'Guard_Closed_ZS1',
    'Q0.0': 'Infeed_M1', 'Q0.2': 'Running_Lamp', 'Q0.3': 'Fault_Lamp', 'Q1.0': 'Metering_Beacon', 'Q1.1': 'Hopper_Low_Beacon', AI4: 'Hopper_Level_Pct',
    Run: 'Line_Run', Fault: 'Line_Fault', DrvRun: 'Drive1_Run_Cmd', RIO_OK: 'RIO1_Conn_OK', DRV_OK: 'Drive1_Conn_OK', DRV_ACT: 'Drive1_Active', T1: 'M1_FB_TMR', T2: 'Jam_TMR', T3: 'Drive_FB_TMR', T4: 'Level_Bad_TMR', C1: 'Tray_Count',
  },
  s7: {
    'I0.0': 'Start_PB', 'I0.1': 'Stop_PB', 'I0.2': 'Reset_PB', 'I0.3': 'EStop_OK', 'I0.7': 'M1_Aux', 'I1.0': 'Product_Present_PE1', 'I1.1': 'Transfer_Jam_PE2', 'I1.2': 'Guard_Closed_ZS1',
    'Q0.0': 'Infeed_M1', 'Q0.2': 'Running_Lamp', 'Q0.3': 'Fault_Lamp', 'Q1.0': 'Metering_Beacon', 'Q1.1': 'Hopper_Low_Beacon', AI4: 'Hopper_Level_Pct',
    Run: 'Line_Run', Fault: 'Line_Fault', DrvRun: 'Drive1_Run', RIO_OK: 'rio1_OK', DRV_OK: 'drive1_OK', DRV_ACT: 'drive1_Active', T1: 'M1_FB_TON', T2: 'Jam_TON', T3: 'Drive_FB_TON', T4: 'Level_Bad_TON', C1: 'Product_Count',
  },
};
function buildNetMachine(brand) {
  const ab = brand === 'ab', N = NETX[brand];
  const W = [];
  fpPower(W);
  chain(W, '101', 'FU7.2', 'M.13'); chain(W, '127', 'M.14', 'PLC.I7');
  chain(W, '111', 'PLC.L+', 'PLC.I3');
  chain(W, '0V', 'PSU.-V', 'PLC.0V', 'PLC.M', 'PLC.AI0-', 'M.A2', 'TB.0Va');
  chain(W, '0V', 'TB.0Vb', 'PLG.X2', 'PLR.X2', 'NSW.0V', 'RIO.0V', 'RIO.M', 'RIO.AI-');
  chain(W, '0V', 'RIO.M', 'PE1.BU', 'PE2.BU', 'GD.BU', 'BCN.X2', 'BCR.X2');
  chain(W, '101', 'TB.101b', 'STOP.1', 'START.3', 'RESET.3');
  chain(W, '101', 'TB.101b', 'NSW.+24', 'RIO.+24', 'RIO.L+');
  chain(W, '201', 'RIO.L+', 'PE1.BN', 'PE2.BN', 'GD.BN', 'LT.+');
  [['120', 'START.4', 'I0'], ['121', 'STOP.2', 'I1'], ['122', 'RESET.4', 'I2']].forEach(([n, from, inp]) => { chain(W, n, from, `TB.${n}b`); chain(W, n, `TB.${n}a`, `PLC.${inp}`); });
  chain(W, '210', 'PE1.BK', 'RIO.I0'); chain(W, '211', 'PE2.BK', 'RIO.I1'); chain(W, '212', 'GD.BK', 'RIO.I2');
  chain(W, '220', 'RIO.Q0', 'BCN.X1'); chain(W, '221', 'RIO.Q1', 'BCR.X1');
  chain(W, '230', 'LT.-', 'RIO.AI+');
  [['162', 'Q2', 'PLG.X1'], ['163', 'Q3', 'PLR.X1']].forEach(([n, q, to]) => { chain(W, n, `PLC.${q}`, `TB.${n}a`); chain(W, n, `TB.${n}b`, to); });
  for (const i of [1, 2, 3]) { chain(W, `4L${i}`, `F${i}.2`, `DRV.L${i}`); chain(W, `6T${i}`, `DRV.T${i}`, `MTR2.T${i}`); }
  const comps = fpPanelComps({
    FLA: 3.4, hp: 2, brand, plcLabel: ab ? 'PLC-4' : 'PLC-SF1', program: PROGRAM_NET, bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-'], cfg: { ai0lo: 0, ai0hi: 100 },
    aiText: () => '', motorLabel: ab ? 'MTR1 infeed belt' : 'MTR1 infeed belt', load: 'LINE',
    blocks: ['101', '110', '111', '120', '121', '122', '162', '163', '0V', 'T1', 'T2', 'T3'],
  }).concat([
    { id: 'NSW', type: 'nsw', x: 745, y: 520, label: 'SW1', brand, dupWith: 'RIO' },
    { id: 'RIO', type: 'netio', x: 270, y: 690, label: ab ? 'RIO1' : 'rio1', brand, ipAddr: N.rioIP, pnName: 'rio1', lo: 0, hi: 100 },
    { id: 'DRV', type: 'ndrv', x: 630, y: 664, label: ab ? 'VFD1' : 'U1', brand, ipAddr: N.drvIP, pnName: 'drive1' },
    { id: 'MTR2', type: 'motor', x: 830, y: 730, label: 'MTR2 metering belt', hp: 1, FLA: 2.1, load: 'LINE', vfd: true },
    { id: 'LINE', type: 'tline', x: 1060, y: 668, w: 400, label: ab ? 'LINE 4 — tray infeed' : 'SPIRAL FREEZER infeed', lab1: 'infeed belt (M1)', lab2: 'metering belt (drive)', motor: 'MTR', motor2: 'MTR2', level: 62 },
    { id: 'PE1', type: 'sens3', kind: 'pk', press: 'LINE', at: 'tray', x: 1075, y: 840, label: 'PE1', desc: `diffuse photo-eye at the infeed — counts ${ab ? 'trays' : 'products'}. Wired to the remote I/O station (${ab ? 'RIO1 slot 1 IN0' : 'rio1 DI0'}).` },
    { id: 'PE2', type: 'sens3', kind: 'pk', press: 'LINE', at: 'jam', x: 1205, y: 840, label: 'PE2', desc: `jam eye over the transfer plate — ON = something is sitting at the transfer (jam). Remote I/O ${ab ? 'IN1' : 'DI1'}.` },
    { id: 'GD', type: 'sens3', kind: 'pk', look: 'prox', press: 'LINE', at: 'guard', x: 1305, y: 840, label: 'ZS1', desc: `coded non-contact switch on the transfer guard door — ON = door closed. Remote I/O ${ab ? 'IN2' : 'DI2'}. (Interlock for the metering belt.)` },
    { id: 'LT', type: 'ptx', x: 1395, y: 832, label: 'LT1', src: 'LINE', key: 'L', span: 100, desc: `2-wire 4-20 mA hopper level transmitter, 0-100 %, loop-powered from the station's field power: ${ab ? 'FP V+' : 'P1'} → LT1+ → LT1– → wire 230 → ${ab ? 'IN0+' : 'AI0+'} → 250 Ω → ${ab ? 'IN0−' : 'AI0−'} → ${ab ? 'FP COM' : 'P2'}.` },
    Object.assign({ id: 'BCN', type: 'pilot', legend: 'METERING', color: '#2979ff', volts: 24 }, stn(2, 1)),
    Object.assign({ id: 'BCR', type: 'pilot', legend: 'HOPPER LOW', color: '#ff1744', volts: 24 }, stn(3, 1)),
  ]);
  const P0 = comps.find(c => c.id === 'PLC'); P0.netx = true;
  return {
    id: ab ? 'T' : 'U', name: ab ? 'Line 4 Tray Infeed — CompactLogix, POINT I/O & PowerFlex on EtherNet/IP' : 'Spiral Freezer Infeed — S7-1200, ET 200SP & G120 on PROFINET',
    dwg: ab ? 'N-401' : 'N-501', comps, wires: W, layout: LAYOUT_FP(ab ? 'FIELD — LINE 4 TRAY INFEED: REMOTE I/O, DRIVE, BELTS & SENSORS' : 'FIELD — SPIRAL FREEZER INFEED: REMOTE I/O, DRIVE, BELTS & SENSORS'), wireColor: wireColorB,
    startPB: ['START'], ds: 'DS', tags: TAGS_NET[brand], motor: 'MTR', runLamp: 'PLG', arcPos: [1150, 492],
    progress: (s) => s.c.LINE.done,
    runOK: (s) => s.c.MTR.state === 'run' && s.c.MTR2.state === 'run',
  };
}
Object.assign(MACHINES, { T: () => buildNetMachine('ab'), U: () => buildNetMachine('s7') });
