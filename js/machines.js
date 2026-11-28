'use strict';
function chain(list, n, ...terms) { for (let i = 0; i < terms.length - 1; i++) list.push({ n, a: terms[i], b: terms[i + 1] }); }

function powerSection(W) {
  // 480V 3-phase power wiring common to both machines
  for (const i of [1, 2, 3]) {
    chain(W, `1L${i}`, `DS.T${i}`, `F${i}.1`);
    chain(W, `3L${i}`, `M.T${i}`, `OL.L${i}`);
    chain(W, `T${i}`, `OL.T${i}`, `TB.T${i}a`);
    chain(W, `T${i}`, `TB.T${i}b`, `MTR.T${i}`);
  }
  chain(W, '2L1', 'F1.2', 'M.L1'); chain(W, '2L1', 'F1.2', 'FU4.1');
  chain(W, '2L2', 'F2.2', 'M.L2'); chain(W, '2L2', 'F2.2', 'FU5.1');
  chain(W, '2L3', 'F3.2', 'M.L3');
  chain(W, 'H1', 'FU4.2', 'CT.H1');
  chain(W, 'H2', 'FU5.2', 'CT.H2');
  chain(W, 'X1', 'CT.X1', 'FU6.1');
  chain(W, 'GND', 'CT.X2', 'GND.G1');
}

function powerComps(coil) {
  return [
    { id: 'DS', type: 'disconnect', x: 50, y: 85, label: 'DS1 DISCONNECT' },
    { id: 'F1', type: 'fuse', x: 240, y: 95, label: 'F1', rating: '15A' },
    { id: 'F2', type: 'fuse', x: 290, y: 95, label: 'F2', rating: '15A' },
    { id: 'F3', type: 'fuse', x: 340, y: 95, label: 'F3', rating: '15A' },
    { id: 'FU4', type: 'fuse', x: 440, y: 105, label: 'FU4', rating: '1A', small: true },
    { id: 'FU5', type: 'fuse', x: 485, y: 105, label: 'FU5', rating: '1A', small: true },
    { id: 'CT', type: 'xfmr', x: 545, y: 90, label: 'CT1' },
    { id: 'FU6', type: 'fuse', x: 740, y: 105, label: 'FU6', rating: '2A', small: true },
    { id: 'M', type: 'contactor', x: 50, y: 330, label: 'M1', coil },
    { id: 'OL', type: 'overload', x: 310, y: 330, label: 'OL1', FLA: 7.6, motor: 'MTR' },
    { id: 'MTR', type: 'motor', x: 985, y: 700, label: 'MTR1 Conveyor motor', hp: 5, FLA: 7.6, load: 'CONV' },
  ];
}

const LAYOUT = {
  areas: [
    { x: 20, y: 20, w: 900, h: 900, label: 'MAIN CONTROL PANEL  (door open)', kind: 'panel' },
    { x: 950, y: 20, w: 530, h: 520, label: 'OPERATOR STATION  (front + contact blocks)', kind: 'station' },
    { x: 950, y: 560, w: 530, h: 360, label: 'FIELD — CONVEYOR & MOTOR', kind: 'field' },
  ],
  ducts: [
    { x: 30, y: 38, w: 880, h: 24 }, { x: 30, y: 280, w: 880, h: 26 },
    { x: 30, y: 524, w: 880, h: 42 }, { x: 30, y: 704, w: 880, h: 26 },
  ],
  notes: [
    { x: 125, y: 33, text: '▼ 480 V 3Φ feed from MCC (always live)' },
    { x: 300, y: 755, text: '▼ field wiring to operator station & motor' },
  ],
};

function wireColorA(n) {
  if (/^(\d?L\d|T\d|H\d)$/.test(n)) return '#1b1b1b';
  if (n === '0') return '#f5f5f5';
  if (n === 'GND') return '#2e7d32';
  return '#d32f2f';
}
function wireColorB(n) {
  if (n === '0V') return '#90caf9';
  if (/^1\d\d$/.test(n)) return '#1565c0';
  return wireColorA(n);
}

/* ===================== MACHINE A: hard-wired 3-wire motor starter ===================== */
function buildMachineA() {
  const W = [];
  powerSection(W);
  chain(W, '1', 'FU6.2', 'TB.1a', 'M.23', 'OL.97');
  chain(W, '1', 'TB.1b', 'ES.11', 'PLW.X1');
  chain(W, '2', 'ES.12', 'STOP.1');
  chain(W, '3', 'STOP.2', 'START.3', 'TB.3b');
  chain(W, '3', 'TB.3a', 'M.13');
  chain(W, '4', 'START.4', 'TB.4b');
  chain(W, '4', 'TB.4a', 'M.14', 'OL.95');
  chain(W, '5', 'OL.96', 'M.A1');
  chain(W, '6', 'M.24', 'TB.6a');
  chain(W, '6', 'TB.6b', 'PLG.X1');
  chain(W, '7', 'OL.98', 'TB.7a');
  chain(W, '7', 'TB.7b', 'PLA.X1');
  chain(W, '0', 'CT.X2', 'TB.0a');
  chain(W, '0', 'CT.X2', 'M.A2');
  chain(W, '0', 'TB.0b', 'PLW.X2', 'PLG.X2', 'PLA.X2');
  const comps = powerComps('120VAC').concat([
    { id: 'TB', type: 'tb', x: 60, y: 590, label: 'TB1 TERMINAL STRIP', blocks: ['1', '3', '4', '6', '7', '0', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 520, y: 616, label: 'GND' },
    { id: 'ES', type: 'pb', x: 965, y: 60, kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' },
    { id: 'STOP', type: 'pb', x: 1095, y: 60, kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' },
    { id: 'START', type: 'pb', x: 1225, y: 60, kind: 'NO', legend: 'START', t: ['3', '4'], color: '#2e7d32' },
    { id: 'PLW', type: 'pilot', x: 965, y: 300, legend: 'POWER ON', color: '#fafafa', volts: 120 },
    { id: 'PLG', type: 'pilot', x: 1095, y: 300, legend: 'RUNNING', color: '#00e676', volts: 120 },
    { id: 'PLA', type: 'pilot', x: 1225, y: 300, legend: 'OVERLOAD', color: '#ffab00', volts: 120 },
    { id: 'CONV', type: 'conveyor', x: 1180, y: 720, w: 280, label: 'Conveyor 1', motor: 'MTR' },
  ]);
  return {
    id: 'A', name: 'Conveyor 1 — Hard-wired Motor Starter', dwg: 'E-101',
    comps, wires: W, layout: LAYOUT, wireColor: wireColorA,
    startPB: ['START'], motor: 'MTR', ds: 'DS',
  };
}

/* ===================== MACHINE B: PLC controlled conveyor ===================== */
const PROGRAM_B = [
  { cmt: 'Run latch: START seals in; STOP (NC, so input is ON when healthy) and no Fault required',
    logic: { t: 'ser', items: [{ t: 'par', items: [{ t: 'no', tag: 'I0.0' }, { t: 'no', tag: 'Run' }] }, { t: 'no', tag: 'I0.1' }, { t: 'nc', tag: 'Fault' }] },
    out: { t: 'coil', tag: 'Run' } },
  { cmt: 'Motor output: running, no carton at the discharge photo-eye, overload healthy',
    logic: { t: 'ser', items: [{ t: 'no', tag: 'Run' }, { t: 'nc', tag: 'I0.3' }, { t: 'no', tag: 'I0.5' }] },
    out: { t: 'coil', tag: 'Q0.0' } },
  { cmt: 'Feedback watchdog: motor commanded but no M1 aux feedback for 3 s',
    logic: { t: 'ser', items: [{ t: 'no', tag: 'Q0.0' }, { t: 'nc', tag: 'I0.4' }] },
    out: { t: 'ton', tag: 'T1', pre: 3.0 } },
  { cmt: 'Fault latch: feedback timeout or overload tripped; cleared by RESET',
    logic: { t: 'ser', items: [{ t: 'par', items: [{ t: 'no', tag: 'T1.DN' }, { t: 'nc', tag: 'I0.5' }, { t: 'no', tag: 'Fault' }] }, { t: 'nc', tag: 'I0.2' }] },
    out: { t: 'coil', tag: 'Fault' } },
  { cmt: 'Green RUNNING light', logic: { t: 'no', tag: 'Run' }, out: { t: 'coil', tag: 'Q0.1' } },
  { cmt: 'Red FAULT light', logic: { t: 'no', tag: 'Fault' }, out: { t: 'coil', tag: 'Q0.2' } },
];
const TAGS_B = {
  'I0.0': 'START_PB', 'I0.1': 'STOP_PB_OK', 'I0.2': 'RESET_PB', 'I0.3': 'PE_DISCH_BLOCKED', 'I0.4': 'M1_AUX_FB', 'I0.5': 'OL1_OK',
  'Q0.0': 'M1_COIL', 'Q0.1': 'RUN_LIGHT', 'Q0.2': 'FAULT_LIGHT', Run: 'Run', Fault: 'Fault', T1: 'T1_FB_WATCHDOG',
};

function buildMachineB() {
  const W = [];
  powerSection(W);
  chain(W, '1', 'FU6.2', 'PSU.L');
  chain(W, '0', 'CT.X2', 'PSU.N');
  chain(W, '100', 'PSU.+V', 'PLC.24V');
  chain(W, '100', 'PSU.+V', 'FU7.1', 'FU8.1');
  chain(W, '0V', 'PSU.-V', 'PLC.0V', 'PLC.M', 'M.A2', 'TB.0Va');
  chain(W, 'GND', 'PSU.-V', 'GND.G2');
  chain(W, '0V', 'TB.0Vb', 'PLG.X2', 'PLR.X2');
  chain(W, '0V', 'TB.0Vb', 'PE.BU');
  chain(W, '101', 'FU7.2', 'TB.101a');
  chain(W, '101', 'FU7.2', 'M.13', 'OL.95');
  chain(W, '101', 'TB.101b', 'START.3', 'STOP.1', 'RESET.3');
  chain(W, '101', 'TB.101b', 'PE.BN');
  chain(W, '110', 'FU8.2', 'TB.110a');
  chain(W, '110', 'TB.110b', 'ES.11');
  chain(W, '111', 'ES.12', 'TB.111b');
  chain(W, '111', 'TB.111a', 'PLC.L+');
  chain(W, '120', 'START.4', 'TB.120b'); chain(W, '120', 'TB.120a', 'PLC.I0');
  chain(W, '121', 'STOP.2', 'TB.121b'); chain(W, '121', 'TB.121a', 'PLC.I1');
  chain(W, '122', 'RESET.4', 'TB.122b'); chain(W, '122', 'TB.122a', 'PLC.I2');
  chain(W, '123', 'PE.BK', 'TB.123b'); chain(W, '123', 'TB.123a', 'PLC.I3');
  chain(W, '124', 'M.14', 'PLC.I4');
  chain(W, '125', 'OL.96', 'PLC.I5');
  chain(W, '130', 'PLC.Q0', 'M.A1');
  chain(W, '131', 'PLC.Q1', 'TB.131a'); chain(W, '131', 'TB.131b', 'PLG.X1');
  chain(W, '132', 'PLC.Q2', 'TB.132a'); chain(W, '132', 'TB.132b', 'PLR.X1');
  const comps = powerComps('24VDC').concat([
    { id: 'FU7', type: 'fuse', x: 800, y: 105, label: 'FU7', rating: '2A', small: true },
    { id: 'FU8', type: 'fuse', x: 855, y: 105, label: 'FU8', rating: '3A', small: true },
    { id: 'PSU', type: 'psu', x: 510, y: 330, label: 'PS1' },
    { id: 'PLC', type: 'plc', x: 635, y: 330, label: 'PLC1', program: PROGRAM_B },
    { id: 'TB', type: 'tb', x: 50, y: 590, label: 'TB1 TERMINAL STRIP', blocks: ['101', '110', '111', '120', '121', '122', '123', '131', '132', '0V', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 540, y: 616, label: 'GND' },
    { id: 'ES', type: 'pb', x: 965, y: 60, kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' },
    { id: 'STOP', type: 'pb', x: 1095, y: 60, kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' },
    { id: 'START', type: 'pb', x: 1225, y: 60, kind: 'NO', legend: 'START', t: ['3', '4'], color: '#2e7d32' },
    { id: 'RESET', type: 'pb', x: 1355, y: 60, kind: 'NO', legend: 'FAULT RESET', t: ['3', '4'], color: '#1565c0' },
    { id: 'PLG', type: 'pilot', x: 1095, y: 300, legend: 'RUNNING', color: '#00e676', volts: 24 },
    { id: 'PLR', type: 'pilot', x: 1225, y: 300, legend: 'FAULT', color: '#ff1744', volts: 24 },
    { id: 'CONV', type: 'conveyor', x: 1180, y: 720, w: 280, label: 'Conveyor 2', motor: 'MTR', boxes: true },
    { id: 'PE', type: 'sensor', x: 1385, y: 640, label: 'PE1', conv: 'CONV', beam: 136 },
  ]);
  const MTR = comps.find(c => c.id === 'MTR'); MTR.label = 'MTR1 Conveyor 2 motor';
  return {
    id: 'B', name: 'Conveyor 2 — PLC Controlled', dwg: 'E-201',
    comps, wires: W, layout: LAYOUT, wireColor: wireColorB,
    startPB: ['START'], motor: 'MTR', ds: 'DS', tags: TAGS_B,
  };
}

const MACHINES = { A: buildMachineA, B: buildMachineB };
if (typeof module !== 'undefined') module.exports = { MACHINES, PROGRAM_B, TAGS_B };
