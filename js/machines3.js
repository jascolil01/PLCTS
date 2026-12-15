'use strict';
/* Food processing machines: R = metal-detector reject conveyor on an Allen-Bradley CompactLogix-style PLC,
   S = CIP (clean-in-place) skid on a Siemens S7-1200-style PLC. */
const LAYOUT_FP = (field) => ({
  areas: [
    { x: 20, y: 20, w: 920, h: 620, label: 'CONTROL PANEL  (NEMA 4X stainless, door open)', kind: 'panel' },
    { x: 950, y: 20, w: 530, h: 620, label: 'OPERATOR STATION  (washdown-rated)', kind: 'station' },
    { x: 20, y: 650, w: 1460, h: 270, label: field, kind: 'field' },
  ],
  ducts: [{ x: 30, y: 38, w: 900, h: 24 }, { x: 30, y: 262, w: 900, h: 24 }],
  notes: [{ x: 125, y: 33, text: '▼ 480 V 3Φ feed from MCC (always live)' }, { x: 300, y: 500, text: '▼ field wiring: stainless cord grips, sealed' }],
});
const stn = (col, row) => ({ x: [965, 1095, 1225, 1355][col], y: [50, 270][row] });
function fpPower(W) {
  feedAndCT(W);
  for (const i of [1, 2, 3]) { chain(W, `2L${i}`, `F${i}.2`, `M.L${i}`); chain(W, `3L${i}`, `M.T${i}`, `OL.L${i}`); }
  olToMotor(W);
  chain(W, '1', 'FU6.2', 'PSU.L'); chain(W, '0', 'CT.X2', 'PSU.N');
  chain(W, '100', 'PSU.+V', 'PLC.24V'); chain(W, '100', 'PSU.+V', 'FU7.1', 'FU8.1');
  chain(W, 'GND', 'PSU.-V', 'GND.G2');
  chain(W, '101', 'FU7.2', 'TB.101a');
  chain(W, '110', 'FU8.2', 'TB.110a'); chain(W, '110', 'TB.110b', 'ES.11');
  chain(W, '111', 'ES.12', 'TB.111b'); chain(W, '111', 'TB.111a', 'PLC.L+');
  chain(W, '160', 'PLC.Q0', 'OL.95'); chain(W, '165', 'OL.96', 'M.A1');
}
function fpPanelComps(o) {
  return [
    { id: 'DS', type: 'disconnect', x: 50, y: 85, label: 'DS1 DISCONNECT' },
    { id: 'F1', type: 'fuse', x: 240, y: 95, label: 'F1', rating: '10A' },
    { id: 'F2', type: 'fuse', x: 290, y: 95, label: 'F2', rating: '10A' },
    { id: 'F3', type: 'fuse', x: 340, y: 95, label: 'F3', rating: '10A' },
    { id: 'FU4', type: 'fuse', x: 440, y: 105, label: 'FU4', rating: '1A', small: true },
    { id: 'FU5', type: 'fuse', x: 485, y: 105, label: 'FU5', rating: '1A', small: true },
    { id: 'CT', type: 'xfmr', x: 545, y: 90, label: 'CT1' },
    { id: 'FU6', type: 'fuse', x: 740, y: 105, label: 'FU6', rating: '2A', small: true },
    { id: 'FU7', type: 'fuse', x: 800, y: 105, label: 'FU7', rating: '2A', small: true },
    { id: 'FU8', type: 'fuse', x: 860, y: 105, label: 'FU8', rating: '3A', small: true },
    { id: 'M', type: 'contactor', x: 30, y: 300, label: 'M1', coil: '24VDC' },
    { id: 'OL', type: 'overload', x: 250, y: 300, label: 'OL1', FLA: o.FLA, motor: 'MTR' },
    { id: 'PSU', type: 'psu', x: 445, y: 300, label: 'PS1' },
    { id: 'PLC', type: 'plc2', x: 570, y: 300, label: o.plcLabel, brand: o.brand, program: o.program, bot: o.bot, cfg: o.cfg, aiText: o.aiText },
    { id: 'TB', type: 'tb', x: 300, y: 522, label: '', blocks: o.blocks },
    { id: 'GND', type: 'gnd', x: 60, y: 540, label: 'GND' },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' }, stn(0, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, stn(1, 0)),
    Object.assign({ id: 'START', type: 'pb', kind: 'NO', legend: o.startLegend || 'START', t: ['3', '4'], color: '#2e7d32' }, stn(2, 0)),
    Object.assign({ id: 'RESET', type: 'pb', kind: 'NO', legend: 'FAULT RESET', t: ['3', '4'], color: '#1565c0' }, stn(3, 0)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: o.runLegend || 'RUNNING', color: '#00e676', volts: 24 }, stn(0, 1)),
    Object.assign({ id: 'PLR', type: 'pilot', legend: 'FAULT', color: '#ffab00', volts: 24 }, stn(1, 1)),
    { id: 'MTR', type: 'motor', x: 60, y: 700, label: o.motorLabel, hp: o.hp, FLA: o.FLA, load: o.load },
  ];
}

/* ===================== MACHINE R: metal-detector reject conveyor (Allen-Bradley style) ===================== */
const PROGRAM_R = [
  { cmt: 'Line run latch — needs the metal detector healthy and the reject bin locked (no detector, no production)', logic: ser(par(no('I0.0'), no('Run')), no('I0.1'), no('I0.7'), no('I0.6'), nc('Fault')), out: { t: 'coil', tag: 'Run' } },
  { cmt: 'Conveyor contactor M1 (through OL1 95-96)', logic: no('Run'), out: { t: 'coil', tag: 'Q0.0' } },
  { cmt: 'Pack counter — infeed photo-eye', logic: no('I0.3'), out: { t: 'ctu', tag: 'C1' } },
  { cmt: 'Metal detected → reject pending until the bin photo-eye confirms the pack went in the bin', logic: ser(par(no('I0.4'), no('Pend')), no('Run'), nc('Conf')), out: { t: 'coil', tag: 'Pend' } },
  { cmt: 'Travel time from the detector aperture to the air-blast nozzle', logic: no('Pend'), out: { t: 'ton', tag: 'T1', pre: 2.2 } },
  { cmt: 'Air-blast reject', logic: ser(no('T1.DN'), nc('T2.DN'), no('Pend')), out: { t: 'coil', tag: 'Q0.1' } },
  { cmt: 'Blast length', logic: no('T1.DN'), out: { t: 'ton', tag: 'T2', pre: 0.5 } },
  { cmt: 'Reject confirmed: the bin photo-eye saw the pack drop', logic: ser(no('Pend'), no('I0.5')), out: { t: 'coil', tag: 'Conf' } },
  { cmt: 'Reject-confirm watchdog: not confirmed within 3.5 s of the detection', logic: no('Pend'), out: { t: 'ton', tag: 'T3', pre: 3.5 } },
  { cmt: 'Reject air low: below 60 psi for 2 s', logic: cmp('AI0', '<', 60), out: { t: 'ton', tag: 'T4', pre: 2.0 } },
  { cmt: 'Fault latch: reject not confirmed or reject air low; cleared by RESET', logic: ser(par(no('T3.DN'), no('T4.DN'), no('Fault')), nc('I0.2')), out: { t: 'coil', tag: 'Fault' } },
  { cmt: 'Green RUNNING lamp', logic: no('Run'), out: { t: 'coil', tag: 'Q0.2' } },
  { cmt: 'Amber FAULT lamp: line fault, or metal detector not healthy', logic: par(no('Fault'), nc('I0.7')), out: { t: 'coil', tag: 'Q0.3' } },
];
const TAGS_R = {
  'I0.0': 'Start_PB', 'I0.1': 'Stop_PB', 'I0.2': 'Reset_PB', 'I0.3': 'Infeed_PE', 'I0.4': 'MD_Detect', 'I0.5': 'Reject_Confirm_PE', 'I0.6': 'Reject_Bin_Locked', 'I0.7': 'MD_Healthy',
  'Q0.0': 'Conveyor_M1', 'Q0.1': 'Reject_Blast_SOL', 'Q0.2': 'Running_Lamp', 'Q0.3': 'Fault_Lamp', AI0: 'Reject_Air_PSI',
  Run: 'Line_Run', Fault: 'Line_Fault', Pend: 'Reject_Pending', Conf: 'Reject_Confirmed', T1: 'Reject_Travel_TMR', T2: 'Blast_TMR', T3: 'Confirm_WD_TMR', T4: 'Air_Low_TMR', C1: 'Pack_Count',
};
function buildMachineR() {
  const W = [];
  fpPower(W);
  chain(W, '0V', 'PSU.-V', 'PLC.0V', 'PLC.M', 'PLC.AI0-', 'M.A2', 'TB.0Va');
  chain(W, '0V', 'TB.0Vb', 'PLG.X2', 'PLR.X2', 'SOL.2'); chain(W, '0V', 'TB.0Vb', 'PE1.BU', 'PE2.BU', 'BIN.BU', 'MD.-');
  chain(W, '101', 'TB.101b', 'STOP.1', 'START.3', 'RESET.3'); chain(W, '101', 'TB.101b', 'PE1.BN', 'MD.+', 'MD.D1', 'MD.H1', 'PE2.BN', 'BIN.BN', 'PT.+');
  [['120', 'START.4', 'I0'], ['121', 'STOP.2', 'I1'], ['122', 'RESET.4', 'I2'], ['123', 'PE1.BK', 'I3'], ['124', 'MD.D2', 'I4'], ['125', 'PE2.BK', 'I5'], ['126', 'BIN.BK', 'I6'], ['127', 'MD.H2', 'I7']]
    .forEach(([n, from, inp]) => { chain(W, n, from, `TB.${n}b`); chain(W, n, `TB.${n}a`, `PLC.${inp}`); });
  chain(W, '130', 'PT.-', 'TB.130b'); chain(W, '130', 'TB.130a', 'PLC.AI0+');
  [['161', 'Q1', 'SOL.1'], ['162', 'Q2', 'PLG.X1'], ['163', 'Q3', 'PLR.X1']].forEach(([n, q, to]) => { chain(W, n, `PLC.${q}`, `TB.${n}a`); chain(W, n, `TB.${n}b`, to); });
  const comps = fpPanelComps({
    FLA: 3.4, hp: 2, brand: 'ab', plcLabel: 'PLC-3', program: PROGRAM_R, bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-'], cfg: { ai0lo: 0, ai0hi: 150 },
    aiText: (c) => `Ch0 air ${c.ai[0].toFixed(0)} psi`, motorLabel: 'MTR1 washdown conveyor motor', load: 'LINE',
    blocks: ['101', '110', '111', '120', '121', '122', '123', '124', '125', '126', '127', '130', '161', '162', '163', '0V', 'T1', 'T2', 'T3'],
  }).concat([
    { id: 'LINE', type: 'pkline', x: 260, y: 760, w: 640, label: 'LINE 3 — pack conveyor → case packer', motor: 'MTR', valve: 'SOL' },
    { id: 'MD', type: 'mdet', x: 432, y: 668, label: 'MD1 metal detector', line: 'LINE' },
    { id: 'PE1', type: 'sens3', kind: 'pk', press: 'LINE', at: 'infeed', x: 290, y: 690, label: 'PE1', desc: 'diffuse photo-eye at the infeed — counts packs.' },
    { id: 'PE2', type: 'sens3', kind: 'pk', press: 'LINE', at: 'bin', x: 540, y: 864, label: 'PE2', desc: 'photo-eye across the reject-bin chute — confirms a rejected pack actually dropped into the bin.' },
    { id: 'BIN', type: 'sens3', kind: 'pk', look: 'prox', press: 'LINE', at: 'binIn', x: 700, y: 864, label: 'PRX1', desc: 'inductive prox that sees the steel tab on the reject bin — proves the bin is in place and locked.' },
    { id: 'SOL', type: 'solv', x: 700, y: 664, label: 'SOL1 reject', volts: 24 },
    { id: 'AIR', type: 'air', x: 800, y: 676, label: 'Reject air reg.' },
    { id: 'PT', type: 'ptx', x: 1000, y: 680, label: 'PT1' },
  ]);
  return {
    id: 'R', name: 'Line 3 Metal-Detector Reject Conveyor (Allen-Bradley)', dwg: 'F-301', comps, wires: W, layout: LAYOUT_FP('FIELD — LINE 3 PACK CONVEYOR, METAL DETECTOR & REJECT'), wireColor: wireColorB,
    startPB: ['START'], ds: 'DS', tags: TAGS_R, motor: 'MTR', runLamp: 'PLG', arcPos: [1150, 492],
    progress: (s) => s.c.LINE.shipped + s.c.LINE.rejected,
  };
}

/* ===================== MACHINE S: CIP skid (Siemens style) ===================== */
const PROGRAM_S = [
  { cmt: 'CIP run latch — the route must be proven (swing panel in the CIP position)', logic: ser(par(no('I0.0'), no('Run')), no('I0.1'), no('I0.5'), nc('Fault')), out: { t: 'coil', tag: 'Run' } },
  { cmt: 'Supply pump contactor M1 — only with tank level OK', logic: ser(no('Run'), no('I0.3')), out: { t: 'coil', tag: 'Q0.0' } },
  { cmt: 'Contactor feedback watchdog: M1 aux 13-14 must answer within 1 s', logic: ser(no('Q0.0'), nc('I0.7')), out: { t: 'ton', tag: 'T1', pre: 1.0 } },
  { cmt: 'No-flow watchdog: flow switch must make within 5 s', logic: ser(no('Q0.0'), nc('I0.4')), out: { t: 'ton', tag: 'T2', pre: 5.0 } },
  { cmt: 'Low tank level while running', logic: ser(no('Run'), nc('I0.3')), out: { t: 'ton', tag: 'T3', pre: 3.0 } },
  { cmt: 'Steam valve: heat to 75 °C while flow is proven', logic: ser(no('Q0.0'), no('I0.4'), cmp('AI0', '<', 75)), out: { t: 'coil', tag: 'Q0.1' } },
  { cmt: 'Caustic dosing to 60 mS/cm while flow is proven', logic: ser(no('Q0.0'), no('I0.4'), cmp('AI1', '<', 60)), out: { t: 'coil', tag: 'Q0.2' } },
  { cmt: 'Wash hold timer: return ≥ 70 °C and ≥ 55 mS/cm', logic: ser(no('Q0.0'), no('I0.4'), cmp('AI0', '>=', 70), cmp('AI1', '>=', 55)), out: { t: 'ton', tag: 'T4', pre: 600 } },
  { cmt: 'Fault latch: no feedback, no flow, low level, over-temperature (> 95 °C) or bad temperature signal (< −10 °C); cleared by RESET', logic: ser(par(no('T1.DN'), no('T2.DN'), no('T3.DN'), cmp('AI0', '>', 95), cmp('AI0', '<', -10), no('Fault')), nc('I0.2')), out: { t: 'coil', tag: 'Fault' } },
  { cmt: 'Amber FAULT lamp', logic: no('Fault'), out: { t: 'coil', tag: 'Q0.3' } },
];
const TAGS_S = {
  'I0.0': 'CIP_Start_PB', 'I0.1': 'Stop_PB', 'I0.2': 'Reset_PB', 'I0.3': 'Tank_Level_OK', 'I0.4': 'Supply_Flow_OK', 'I0.5': 'Swing_Panel_CIP', 'I0.7': 'M1_Feedback',
  'Q0.0': 'Supply_Pump_M1', 'Q0.1': 'Steam_Valve_SV1', 'Q0.2': 'Dosing_Pump_DP1', 'Q0.3': 'Fault_Lamp', AI0: 'Return_Temp_C', AI1: 'Conductivity_mS',
  Run: 'CIP_Run', Fault: 'CIP_Fault', T1: 'Feedback_WD', T2: 'NoFlow_WD', T3: 'LowLevel_TMR', T4: 'Wash_Hold_TMR',
};
function buildMachineS() {
  const W = [];
  fpPower(W);
  chain(W, '101', 'FU7.2', 'M.13'); chain(W, '127', 'M.14', 'PLC.I7');
  chain(W, '165', 'M.A1', 'TB.165a'); chain(W, '165', 'TB.165b', 'PLG.X1');
  chain(W, '0V', 'PSU.-V', 'PLC.0V', 'PLC.M', 'PLC.AI0-', 'PLC.AI1-', 'M.A2', 'TB.0Va');
  chain(W, '0V', 'TB.0Vb', 'PLG.X2', 'PLR.X2', 'SV.2', 'DP.-'); chain(W, '0V', 'TB.0Vb', 'LSL.BU', 'FS.BU', 'SWP.BU');
  chain(W, '101', 'TB.101b', 'STOP.1', 'START.3', 'RESET.3'); chain(W, '101', 'TB.101b', 'LSL.BN', 'FS.BN', 'SWP.BN', 'TT.+', 'CT2.+');
  [['120', 'START.4', 'I0'], ['121', 'STOP.2', 'I1'], ['122', 'RESET.4', 'I2'], ['123', 'LSL.BK', 'I3'], ['124', 'FS.BK', 'I4'], ['125', 'SWP.BK', 'I5']]
    .forEach(([n, from, inp]) => { chain(W, n, from, `TB.${n}b`); chain(W, n, `TB.${n}a`, `PLC.${inp}`); });
  chain(W, '130', 'TT.-', 'TB.130b'); chain(W, '130', 'TB.130a', 'PLC.AI0+');
  chain(W, '131', 'CT2.-', 'TB.131b'); chain(W, '131', 'TB.131a', 'PLC.AI1+');
  [['161', 'Q1', 'SV.1'], ['162', 'Q2', 'DP.+'], ['163', 'Q3', 'PLR.X1']].forEach(([n, q, to]) => { chain(W, n, `PLC.${q}`, `TB.${n}a`); chain(W, n, `TB.${n}b`, to); });
  const comps = fpPanelComps({
    FLA: 7.6, hp: 5, brand: 's7', plcLabel: 'PLC-CIP', program: PROGRAM_S, bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-', 'AI1+', 'AI1-'], cfg: { ai0lo: 0, ai0hi: 150, ai1lo: 0, ai1hi: 200 },
    aiText: (c) => `${c.ai[0].toFixed(0)} °C · ${c.ai[1].toFixed(0)} mS`, motorLabel: 'MTR1 CIP supply pump', load: 'CIP', startLegend: 'CIP START', runLegend: 'PUMP RUN',
    blocks: ['101', '110', '111', '120', '121', '122', '123', '124', '125', '130', '131', '161', '162', '163', '165', '0V', 'T1', 'T2', 'T3'],
  }).concat([
    { id: 'CIP', type: 'cipx', x: 300, y: 708, label: 'CIP skid — caustic wash', motor: 'MTR', steam: 'SV', dose: 'DP' },
    { id: 'LSL', type: 'sens3', kind: 'pk', look: 'prox', press: 'CIP', at: 'level', x: 310, y: 672, label: 'LSL', desc: 'capacitive level switch in the side of the CIP tank — ON when it\'s covered with solution (tank level OK).' },
    { id: 'FS', type: 'sens3', kind: 'pk', look: 'prox', press: 'CIP', at: 'flow', x: 450, y: 672, label: 'FS1', desc: 'thermal-dispersion flow switch in the supply line — ON when there\'s real flow.' },
    { id: 'TT', type: 'ptx', x: 660, y: 672, label: 'TT1', src: 'CIP', key: 'T', span: 150, desc: '2-wire RTD temperature transmitter on the CIP return, 0-150 °C → 4-20 mA, loop powered: +24 V → TT1+ → TT1– → AI0+ (250 Ω) → AI0– → 0 V.' },
    { id: 'CT2', type: 'ptx', x: 730, y: 672, label: 'CIT1', src: 'CIP', key: 'C', span: 200, desc: '2-wire conductivity transmitter on the CIP return, 0-200 mS/cm → 4-20 mA, loop powered into AI1.' },
    { id: 'SWP', type: 'sens3', kind: 'pk', look: 'prox', press: 'CIP', at: 'route', x: 810, y: 672, label: 'ZS1', desc: 'inductive prox on the swing-panel U-bend — ON when the U-bend is in the CIP position (route proven, so caustic can\'t reach product lines).' },
    { id: 'SV', type: 'solv', x: 920, y: 672, label: 'SV1 steam', volts: 24 },
    { id: 'DP', type: 'dpump', x: 1030, y: 688, label: 'DP1 caustic' },
  ]);
  return {
    id: 'S', name: 'CIP Skid — Caustic Wash (Siemens)', dwg: 'F-401', comps, wires: W, layout: LAYOUT_FP('FIELD — CIP SKID, TANK, HEAT EXCHANGER & INSTRUMENTS'), wireColor: wireColorB,
    startPB: ['START'], ds: 'DS', tags: TAGS_S, motor: 'MTR', runLamp: 'PLG', arcPos: [1150, 492],
    progress: (s) => s.c.CIP.hold,
  };
}
Object.assign(MACHINES, { R: buildMachineR, S: buildMachineS });
