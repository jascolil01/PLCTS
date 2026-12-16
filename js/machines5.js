'use strict';
/* Food packaging machines: V = checkweigher with air-blast reject (Allen-Bradley CompactLogix-style),
   W = case sealer with a hot-melt glue system (Siemens S7-1200-style). */

/* ===================== MACHINE V: checkweigher ===================== */
const PROGRAM_V = [
  { cmt: 'Line run latch — needs the checkweigher healthy and the reject bin locked', logic: ser(par(no('I0.0'), no('Run')), no('I0.1'), no('I0.7'), no('I0.6'), nc('Fault')), out: { t: 'coil', tag: 'Run' } },
  { cmt: 'Weigh conveyor contactor M1 (through OL1 95-96)', logic: no('Run'), out: { t: 'coil', tag: 'Q0.0' } },
  { cmt: 'Pack counter — infeed photo-eye', logic: no('I0.3'), out: { t: 'ctu', tag: 'C1' } },
  { cmt: 'Underweight → reject pending until the bin photo-eye confirms the pack went in the bin', logic: ser(par(no('I0.4'), no('Pend')), no('Run'), nc('Conf')), out: { t: 'coil', tag: 'Pend' } },
  { cmt: 'Travel time from the weigh table to the air-blast nozzle', logic: no('Pend'), out: { t: 'ton', tag: 'T1', pre: 2.2 } },
  { cmt: 'Air-blast reject', logic: ser(no('T1.DN'), nc('T2.DN'), no('Pend')), out: { t: 'coil', tag: 'Q0.1' } },
  { cmt: 'Blast length', logic: no('T1.DN'), out: { t: 'ton', tag: 'T2', pre: 0.5 } },
  { cmt: 'Reject confirmed: the bin photo-eye saw the pack drop', logic: ser(no('Pend'), no('I0.5')), out: { t: 'coil', tag: 'Conf' } },
  { cmt: 'Reject-confirm watchdog: not confirmed within 3.5 s', logic: no('Pend'), out: { t: 'ton', tag: 'T3', pre: 3.5 } },
  { cmt: 'Weight signal bad (analog below 4 mA) for 1 s', logic: cmp('AI0', '<', -50), out: { t: 'ton', tag: 'T4', pre: 1.0 } },
  { cmt: 'Fault latch: reject not confirmed or weight signal bad; cleared by RESET', logic: ser(par(no('T3.DN'), no('T4.DN'), no('Fault')), nc('I0.2')), out: { t: 'coil', tag: 'Fault' } },
  { cmt: 'Green RUNNING lamp', logic: no('Run'), out: { t: 'coil', tag: 'Q0.2' } },
  { cmt: 'Amber FAULT lamp: line fault, or checkweigher not healthy', logic: par(no('Fault'), nc('I0.7')), out: { t: 'coil', tag: 'Q0.3' } },
];
const TAGS_V = {
  'I0.0': 'Start_PB', 'I0.1': 'Stop_PB', 'I0.2': 'Reset_PB', 'I0.3': 'Infeed_PE', 'I0.4': 'CW_Underweight', 'I0.5': 'Reject_Confirm_PE', 'I0.6': 'Reject_Bin_Locked', 'I0.7': 'CW_Healthy',
  'Q0.0': 'Weigh_Conv_M1', 'Q0.1': 'Reject_Blast_SOL', 'Q0.2': 'Running_Lamp', 'Q0.3': 'Fault_Lamp', AI0: 'Pack_Weight_g',
  Run: 'Line_Run', Fault: 'Line_Fault', Pend: 'Reject_Pending', Conf: 'Reject_Confirmed', T1: 'Reject_Travel_TMR', T2: 'Blast_TMR', T3: 'Confirm_WD_TMR', T4: 'Wt_Signal_Bad_TMR', C1: 'Pack_Count',
};
function buildMachineV() {
  const W = [];
  fpPower(W);
  chain(W, '0V', 'PSU.-V', 'PLC.0V', 'PLC.M', 'PLC.AI0-', 'M.A2', 'TB.0Va');
  chain(W, '0V', 'TB.0Vb', 'PLG.X2', 'PLR.X2', 'SOL.2'); chain(W, '0V', 'TB.0Vb', 'PE1.BU', 'PE2.BU', 'BIN.BU', 'CW.-');
  chain(W, '101', 'TB.101b', 'STOP.1', 'START.3', 'RESET.3'); chain(W, '101', 'TB.101b', 'PE1.BN', 'PE2.BN', 'BIN.BN', 'CW.+', 'CW.R1', 'CW.H1', 'CW.AO+');
  [['120', 'START.4', 'I0'], ['121', 'STOP.2', 'I1'], ['122', 'RESET.4', 'I2'], ['123', 'PE1.BK', 'I3'], ['124', 'CW.R2', 'I4'], ['125', 'PE2.BK', 'I5'], ['126', 'BIN.BK', 'I6'], ['127', 'CW.H2', 'I7']]
    .forEach(([n, from, inp]) => { chain(W, n, from, `TB.${n}b`); chain(W, n, `TB.${n}a`, `PLC.${inp}`); });
  chain(W, '130', 'CW.AO-', 'TB.130b'); chain(W, '130', 'TB.130a', 'PLC.AI0+');
  [['161', 'Q1', 'SOL.1'], ['162', 'Q2', 'PLG.X1'], ['163', 'Q3', 'PLR.X1']].forEach(([n, q, to]) => { chain(W, n, `PLC.${q}`, `TB.${n}a`); chain(W, n, `TB.${n}b`, to); });
  chain(W, '301', 'CW.EX+', 'LC.EX+'); chain(W, '302', 'CW.EX-', 'LC.EX-'); chain(W, '303', 'LC.S+', 'CW.S+'); chain(W, '304', 'LC.S-', 'CW.S-');
  const comps = fpPanelComps({
    FLA: 3.4, hp: 2, brand: 'ab', plcLabel: 'PLC-CW6', program: PROGRAM_V, bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-'], cfg: { ai0lo: 0, ai0hi: 1000 },
    aiText: (c) => `Ch0 ${c.ai[0].toFixed(0)} g`, motorLabel: 'MTR1 weigh conveyor motor', load: 'LINE',
    blocks: ['101', '110', '111', '120', '121', '122', '123', '124', '125', '126', '127', '130', '161', '162', '163', '0V', 'T1', 'T2', 'T3'],
  }).concat([
    { id: 'LINE', type: 'pkline', mode: 'cw', x: 260, y: 760, w: 640, label: 'LINE 6 — checkweigher → case packer', motor: 'MTR', valve: 'SOL' },
    { id: 'CW', type: 'wind', x: 1010, y: 478, label: 'CW1 checkweigher', line: 'LINE' },
    { id: 'LC', type: 'lcell', x: 452, y: 676, label: 'LC1 load cell', line: 'LINE' },
    { id: 'PE1', type: 'sens3', kind: 'pk', press: 'LINE', at: 'infeed', x: 290, y: 690, label: 'PE1', desc: 'diffuse photo-eye at the infeed — counts packs.' },
    { id: 'PE2', type: 'sens3', kind: 'pk', press: 'LINE', at: 'bin', x: 540, y: 864, label: 'PE2', desc: 'photo-eye across the reject-bin chute — confirms a rejected pack actually dropped into the bin.' },
    { id: 'BIN', type: 'sens3', kind: 'pk', look: 'prox', press: 'LINE', at: 'binIn', x: 700, y: 864, label: 'PRX1', desc: 'inductive prox that sees the steel tab on the reject bin — proves the bin is in place and locked.' },
    { id: 'SOL', type: 'solv', x: 700, y: 664, label: 'SOL1 reject', volts: 24 },
    { id: 'AIR', type: 'air', x: 800, y: 676, label: 'Reject air reg.' },
  ]);
  return {
    id: 'V', name: 'Line 6 Checkweigher & Reject (Allen-Bradley)', dwg: 'F-601', comps, wires: W, layout: LAYOUT_FP('FIELD — LINE 6 WEIGH CONVEYOR, LOAD CELL & REJECT'), wireColor: wireColorB,
    startPB: ['START'], ds: 'DS', tags: TAGS_V, motor: 'MTR', runLamp: 'PLG', arcPos: [1380, 492],
    progress: (s) => s.c.LINE.shipped + s.c.LINE.rejected,
  };
}

/* ===================== MACHINE W: case sealer with hot-melt ===================== */
const PROGRAM_W = [
  { cmt: 'Sealer run latch — needs the hot-melt unit READY', logic: ser(par(no('I0.0'), no('Run')), no('I0.1'), no('I0.5'), nc('Fault')), out: { t: 'coil', tag: 'Run' } },
  { cmt: 'Case conveyor / compression belts contactor M1', logic: no('Run'), out: { t: 'coil', tag: 'Q0.0' } },
  { cmt: 'Glue gun: fire while a case is under the gun (PE1) and the glue is hot', logic: ser(no('Run'), no('I0.3'), cmp('AI0', '>=', 150)), out: { t: 'coil', tag: 'Q0.1' } },
  { cmt: 'Flap-up detection: PE2 blocked for 1 s = a flap isn\'t folded (jam coming)', logic: ser(no('Run'), no('I0.4')), out: { t: 'ton', tag: 'T1', pre: 1.0 } },
  { cmt: 'Glue temperature low (or signal lost) while running, 3 s', logic: ser(no('Run'), cmp('AI0', '<', 150)), out: { t: 'ton', tag: 'T2', pre: 3.0 } },
  { cmt: 'Fault latch; cleared by RESET', logic: ser(par(no('T1.DN'), no('T2.DN'), no('Fault')), nc('I0.2')), out: { t: 'coil', tag: 'Fault' } },
  { cmt: 'Case counter', logic: no('I0.3'), out: { t: 'ctu', tag: 'C1' } },
  { cmt: 'Green RUNNING lamp', logic: no('Run'), out: { t: 'coil', tag: 'Q0.2' } },
  { cmt: 'Amber FAULT lamp: fault, or hot-melt not ready', logic: par(no('Fault'), nc('I0.5')), out: { t: 'coil', tag: 'Q0.3' } },
];
const TAGS_W = {
  'I0.0': 'Start_PB', 'I0.1': 'Stop_PB', 'I0.2': 'Reset_PB', 'I0.3': 'Case_At_Gun_PE1', 'I0.4': 'Flap_Up_PE2', 'I0.5': 'HotMelt_Ready',
  'Q0.0': 'Sealer_M1', 'Q0.1': 'Glue_Gun_1', 'Q0.2': 'Running_Lamp', 'Q0.3': 'Fault_Lamp', AI0: 'Glue_Tank_Temp',
  Run: 'Sealer_Run', Fault: 'Sealer_Fault', T1: 'Flap_Up_TON', T2: 'Glue_Cold_TON', C1: 'Case_Count',
};
function buildMachineW() {
  const W = [];
  fpPower(W);
  chain(W, '0V', 'PSU.-V', 'PLC.0V', 'PLC.M', 'PLC.AI0-', 'M.A2', 'TB.0Va');
  chain(W, '0V', 'TB.0Vb', 'PLG.X2', 'PLR.X2', 'GUN.2', 'PE1.BU', 'PE2.BU');
  chain(W, '101', 'TB.101b', 'STOP.1', 'START.3', 'RESET.3'); chain(W, '101', 'TB.101b', 'PE1.BN', 'PE2.BN', 'HMU.R1', 'HMU.AO+');
  [['120', 'START.4', 'I0'], ['121', 'STOP.2', 'I1'], ['122', 'RESET.4', 'I2'], ['123', 'PE1.BK', 'I3'], ['124', 'PE2.BK', 'I4'], ['125', 'HMU.R2', 'I5']]
    .forEach(([n, from, inp]) => { chain(W, n, from, `TB.${n}b`); chain(W, n, `TB.${n}a`, `PLC.${inp}`); });
  chain(W, '130', 'HMU.AO-', 'TB.130b'); chain(W, '130', 'TB.130a', 'PLC.AI0+');
  [['161', 'Q1', 'GUN.1'], ['162', 'Q2', 'PLG.X1'], ['163', 'Q3', 'PLR.X1']].forEach(([n, q, to]) => { chain(W, n, `PLC.${q}`, `TB.${n}a`); chain(W, n, `TB.${n}b`, to); });
  chain(W, '7L1', 'F1.2', 'HMU.L1'); chain(W, '7L2', 'F2.2', 'HMU.L2');
  const comps = fpPanelComps({
    FLA: 3.4, hp: 2, brand: 's7', plcLabel: 'PLC-CS1', program: PROGRAM_W, bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-'], cfg: { ai0lo: 0, ai0hi: 250 },
    aiText: (c) => `${c.ai[0].toFixed(0)} °C`, motorLabel: 'MTR1 sealer drive', load: 'LINE',
    blocks: ['101', '110', '111', '120', '121', '122', '123', '124', '125', '130', '161', '162', '163', '0V', 'T1', 'T2', 'T3'],
  }).concat([
    { id: 'LINE', type: 'csline', x: 560, y: 770, w: 520, label: 'CASE SEALER CS-1', motor: 'MTR', gun: 'GUN', hmu: 'HMU' },
    { id: 'HMU', type: 'hmu', x: 280, y: 690, label: 'HM1' },
    { id: 'GUN', type: 'hgun', x: 760, y: 672, label: 'GUN1' },
    { id: 'PE1', type: 'sens3', kind: 'pk', press: 'LINE', at: 'case', x: 860, y: 676, label: 'PE1', desc: 'diffuse photo-eye at the glue gun — ON while a case is under the gun. The PLC fires the gun from it.' },
    { id: 'PE2', type: 'sens3', kind: 'pk', press: 'LINE', at: 'flap', x: 640, y: 676, label: 'PE2', desc: 'flap-up detector after the flap plow — ON if a top flap is standing up (not folded).' },
  ]);
  return {
    id: 'W', name: 'Case Sealer with Hot-Melt Glue (Siemens)', dwg: 'F-701', comps, wires: W, layout: LAYOUT_FP('FIELD — CASE SEALER, HOT-MELT UNIT, GUN & SENSORS'), wireColor: wireColorB,
    startPB: ['START'], ds: 'DS', tags: TAGS_W, motor: 'MTR', runLamp: 'PLG', arcPos: [1150, 492],
    progress: (s) => s.c.LINE.sealed,
  };
}
Object.assign(MACHINES, { V: buildMachineV, W: buildMachineW });
