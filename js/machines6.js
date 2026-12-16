'use strict';
/* IO-Link & valve manifolds: X = tray denester / pick cell on a CompactLogix-style PLC with an 8-port IO-Link master
   on EtherNet/IP, IO-Link sensors, an IO-Link smart stack light and an IO-Link valve island. */
const PROGRAM_X = [
  { cmt: 'Cell run latch — E-stop OK, IO-Link master and valve island connected, trays in the magazine (DS1 ≤ 520 mm), no fault', logic: ser(par(no('I0.0'), no('Run')), no('I0.1'), no('I0.3'), no('IOL_OK'), no('VI_OK'), cmp('DS1_MM', '<=', 520), nc('Fault')), out: { t: 'coil', tag: 'Run' } },
  { cmt: 'Outfeed conveyor contactor M1 (through OL1 95-96)', logic: no('Run'), out: { t: 'coil', tag: 'Q0.0' } },
  { cmt: 'Pick cycle running (restarts every 4.5 s)', logic: ser(no('Run'), nc('T15.DN')), out: { t: 'coil', tag: 'Cyc' } },
  { cmt: 'Cycle step timers', logic: no('Cyc'), out: { t: 'ton', tag: 'T10', pre: 0.6 } },
  { cmt: '', logic: no('Cyc'), out: { t: 'ton', tag: 'T11', pre: 1.6 } },
  { cmt: '', logic: no('Cyc'), out: { t: 'ton', tag: 'T12', pre: 2.0 } },
  { cmt: '', logic: no('Cyc'), out: { t: 'ton', tag: 'T13', pre: 3.6 } },
  { cmt: '', logic: no('Cyc'), out: { t: 'ton', tag: 'T14', pre: 3.9 } },
  { cmt: '', logic: no('Cyc'), out: { t: 'ton', tag: 'T15', pre: 4.5 } },
  { cmt: 'Valve island station 1: cylinder A down into the magazine (0 – 1.6 s)', logic: ser(no('Cyc'), nc('T11.DN')), out: { t: 'coil', tag: 'Y1' } },
  { cmt: 'Valve island station 2: vacuum on (0.6 – 3.6 s)', logic: ser(no('Cyc'), no('T10.DN'), nc('T13.DN')), out: { t: 'coil', tag: 'Y2' } },
  { cmt: 'Valve island station 3: cylinder B out over the conveyor (2.0 – 3.9 s; the vacuum lets go at 3.6 s)', logic: ser(no('Cyc'), no('T12.DN'), nc('T14.DN')), out: { t: 'coil', tag: 'Y3' } },
  { cmt: 'Cylinder A not extended: reed B1 (master port X5, DI) not made 1.2 s after Y1', logic: ser(no('Y1'), nc('B1_AExt')), out: { t: 'ton', tag: 'T20', pre: 1.2 } },
  { cmt: 'Cylinder B not extended: reed B2 (master port X6, DI) not made 1.2 s after Y3', logic: ser(no('Y3'), nc('B2_BExt')), out: { t: 'ton', tag: 'T21', pre: 1.2 } },
  { cmt: 'Vacuum lost while carrying the tray (VS1 above −40 kPa)', logic: ser(no('Y2'), no('T11.DN'), cmp('VS1_KPA', '>', -40)), out: { t: 'ton', tag: 'T22', pre: 0.4 } },
  { cmt: 'Air pressure low (PS1 below 60 psi for 2 s)', logic: cmp('PS1_PSI', '<', 60), out: { t: 'ton', tag: 'T23', pre: 2.0 } },
  { cmt: 'IO-Link device lost / process data invalid (PS1, DS1, VS1)', logic: ser(no('IOL_OK'), par(nc('PS1_OK'), nc('DS1_OK'), nc('VS1_OK'))), out: { t: 'ton', tag: 'T24', pre: 1.0 } },
  { cmt: 'Fault latch; cleared by RESET', logic: ser(par(no('T20.DN'), no('T21.DN'), no('T22.DN'), no('T23.DN'), no('T24.DN'), no('Fault')), nc('I0.2')), out: { t: 'coil', tag: 'Fault' } },
  { cmt: 'Tray counter — cylinder B reached the conveyor', logic: no('B2_BExt'), out: { t: 'ctu', tag: 'C1' } },
  { cmt: 'Green RUNNING lamp', logic: no('Run'), out: { t: 'coil', tag: 'Q0.2' } },
  { cmt: 'Amber FAULT lamp: cell fault or no connection to the IO-Link master', logic: par(no('Fault'), nc('IOL_OK')), out: { t: 'coil', tag: 'Q0.3' } },
  { cmt: 'Stack light TL1 (IO-Link): green = running', logic: no('Run'), out: { t: 'coil', tag: 'TL_G' } },
  { cmt: 'Stack light amber = magazine getting low (DS1 > 400 mm)', logic: cmp('DS1_MM', '>', 400), out: { t: 'coil', tag: 'TL_A' } },
  { cmt: 'Stack light red = fault', logic: no('Fault'), out: { t: 'coil', tag: 'TL_R' } },
];
const TAGS_X = {
  'I0.0': 'Start_PB', 'I0.1': 'Stop_PB', 'I0.2': 'Reset_PB', 'I0.3': 'EStop_OK', 'I0.7': 'M1_Aux',
  'Q0.0': 'Outfeed_M1', 'Q0.2': 'Running_Lamp', 'Q0.3': 'Fault_Lamp',
  Run: 'Cell_Run', Fault: 'Cell_Fault', Cyc: 'Pick_Cycle', IOL_OK: 'IOL1_Conn_OK', VI_OK: 'VI1_PDin_Valid', VI_UA: 'VI1_UA_OK',
  PS1_OK: 'PS1_PDin_Valid', PS1_PSI: 'PS1_Air_psi', DS1_OK: 'DS1_PDin_Valid', DS1_MM: 'DS1_Stack_mm', VS1_OK: 'VS1_PDin_Valid', VS1_KPA: 'VS1_Vacuum_kPa',
  B1_AExt: 'IOL1_X5_CylA_Ext', B2_BExt: 'IOL1_X6_CylB_Ext', Y1: 'VI1_Stn1_CylA', Y2: 'VI1_Stn2_Vacuum', Y3: 'VI1_Stn3_CylB', TL_G: 'TL1_Green', TL_A: 'TL1_Amber', TL_R: 'TL1_Red',
  T20: 'CylA_WD', T21: 'CylB_WD', T22: 'Vac_Lost_TMR', T23: 'Air_Low_TMR', T24: 'IOL_Dev_Lost_TMR', C1: 'Tray_Count',
};
function buildMachineX() {
  const W = [];
  fpPower(W);
  chain(W, '101', 'FU7.2', 'M.13'); chain(W, '127', 'M.14', 'PLC.I7');
  chain(W, '111', 'PLC.L+', 'PLC.I3');
  chain(W, '0V', 'PSU.-V', 'PLC.0V', 'PLC.M', 'M.A2', 'TB.0Va');
  chain(W, '0V', 'TB.0Vb', 'PLG.X2', 'PLR.X2', 'NSW.0V', 'IOL.US-', 'IOL.UA-');
  chain(W, '101', 'TB.101b', 'STOP.1', 'START.3', 'RESET.3');
  chain(W, '101', 'TB.101b', 'NSW.+24', 'IOL.US+');
  chain(W, '111', 'TB.111a', 'IOL.UA+');
  [['120', 'START.4', 'I0'], ['121', 'STOP.2', 'I1'], ['122', 'RESET.4', 'I2']].forEach(([n, from, inp]) => { chain(W, n, from, `TB.${n}b`); chain(W, n, `TB.${n}a`, `PLC.${inp}`); });
  [['162', 'Q2', 'PLG.X1'], ['163', 'Q3', 'PLR.X1']].forEach(([n, q, to]) => { chain(W, n, `PLC.${q}`, `TB.${n}a`); chain(W, n, `TB.${n}b`, to); });
  // IO-Link cordsets: wire "Xp/n" = master port p, M12 pin n
  const cord = (p, dev, pins) => pins.forEach(([mp, dp]) => chain(W, `X${p}/${mp}`, `IOL.X${p}-${mp}`, `${dev}.${dp}`));
  cord(1, 'PS1', [['1', '1'], ['4', '4'], ['3', '3']]);
  cord(2, 'DS1', [['1', '1'], ['4', '4'], ['3', '3']]);
  cord(3, 'VS1', [['1', '1'], ['4', '4'], ['3', '3']]);
  cord(4, 'VI', [['1', '1'], ['4', '4'], ['3', '3'], ['2', '2'], ['5', '5']]);
  cord(5, 'B1', [['1', 'BN'], ['4', 'BK'], ['3', 'BU']]);
  cord(6, 'B2', [['1', 'BN'], ['4', 'BK'], ['3', 'BU']]);
  cord(7, 'TL', [['1', '1'], ['4', '4'], ['3', '3']]);
  const comps = fpPanelComps({
    FLA: 1.6, hp: 0.75, brand: 'ab', plcLabel: 'PLC-DN1', program: PROGRAM_X, bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3'], cfg: {},
    aiText: () => '', motorLabel: 'MTR1 outfeed conveyor', load: null,
    blocks: ['101', '110', '111', '120', '121', '122', '162', '163', '0V', 'T1', 'T2', 'T3'],
  }).concat([
    { id: 'NSW', type: 'nsw', x: 745, y: 520, label: 'SW1', brand: 'ab', ports: [['PLC', 'PLC'], ['IOL', 'IOL'], ['HMI', null], ['PC', null], ['5', null]] },
    { id: 'IOL', type: 'iolm', x: 250, y: 668, label: 'IOL1', brand: 'ab', ipAddr: '192.168.1.30', ports: {
      1: { mode: 'iol', dev: 'PS1', devId: IOL_ID.press.vid }, 2: { mode: 'iol', dev: 'DS1', devId: IOL_ID.dist.vid }, 3: { mode: 'iol', dev: 'VS1', devId: IOL_ID.vac.vid },
      4: { mode: 'iol', dev: 'VI', devId: IOL_ID.valve.vid }, 5: { mode: 'di', dev: 'B1', tag: 'B1_AExt' }, 6: { mode: 'di', dev: 'B2', tag: 'B2_BExt' }, 7: { mode: 'iol', dev: 'TL', devId: IOL_ID.light.vid }, 8: {} } },
    { id: 'PS1', type: 'iold', kind: 'press', x: 250, y: 842, label: 'PS1 air', master: 'IOL', port: 1, proc: 'PICK' },
    { id: 'DS1', type: 'iold', kind: 'dist', x: 340, y: 842, label: 'DS1 stack', master: 'IOL', port: 2, proc: 'PICK' },
    { id: 'VS1', type: 'iold', kind: 'vac', x: 430, y: 842, label: 'VS1 vac', master: 'IOL', port: 3, proc: 'PICK' },
    { id: 'VI', type: 'vterm', x: 530, y: 836, label: 'VI1 valve island', master: 'IOL', port: 4 },
    { id: 'B1', type: 'sens3', kind: 'pk', look: 'prox', press: 'PICK', at: 'aExt', x: 730, y: 848, label: 'B1', desc: 'reed switch on cylinder A — ON when A is fully extended (cup down on the tray stack). Plugged into IO-Link master port X5, used as a plain digital input.' },
    { id: 'B2', type: 'sens3', kind: 'pk', look: 'prox', press: 'PICK', at: 'bExt', x: 805, y: 848, label: 'B2', desc: 'reed switch on cylinder B — ON when B is fully extended (tray over the outfeed conveyor). IO-Link master port X6, digital input.' },
    { id: 'TL', type: 'iold', kind: 'light', x: 880, y: 842, label: 'TL1 light', master: 'IOL', port: 7 },
    { id: 'PICK', type: 'dnst', x: 1000, y: 668, label: 'DENESTER — tray pick & place', vi: 'VI' },
    { id: 'AIR', type: 'air', x: 1380, y: 845, label: 'Main air reg.' },
  ]);
  const P0 = comps.find(c => c.id === 'PLC'); P0.netx = true;
  return {
    id: 'X', name: 'Tray Denester — IO-Link Master, Sensors & Valve Island (Allen-Bradley)', dwg: 'N-601', comps, wires: W, layout: LAYOUT_FP('FIELD — DENESTER: IO-LINK MASTER, IO-LINK DEVICES, VALVE ISLAND & CYLINDERS'), wireColor: wireColorB,
    startPB: ['START'], ds: 'DS', tags: TAGS_X, motor: 'MTR', runLamp: 'PLG', arcPos: [1150, 492],
    progress: (s) => s.c.PICK.placed,
    runOK: (s) => !!(s.c.PLC.tags && s.c.PLC.tags.Run),
  };
}
Object.assign(MACHINES, { X: buildMachineX });
