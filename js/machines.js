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
    ghost: { src: 'ES.11', terms: ['ES.12', 'STOP.1', 'STOP.2', 'START.3', 'START.4', 'PLG.X1', 'PLA.X1'] },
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


/* ---------- shared helpers for the specialty machines ---------- */
function feedAndCT(W) {
  for (const i of [1, 2, 3]) chain(W, `1L${i}`, `DS.T${i}`, `F${i}.1`);
  chain(W, '2L1', 'F1.2', 'FU4.1'); chain(W, '2L2', 'F2.2', 'FU5.1');
  chain(W, 'H1', 'FU4.2', 'CT.H1'); chain(W, 'H2', 'FU5.2', 'CT.H2');
  chain(W, 'X1', 'CT.X1', 'FU6.1');
  chain(W, 'GND', 'CT.X2', 'GND.G1');
}
function olToMotor(W) {
  for (const i of [1, 2, 3]) { chain(W, `T${i}`, `OL.T${i}`, `TB.T${i}a`); chain(W, `T${i}`, `TB.T${i}b`, `MTR.T${i}`); }
}
function baseComps() { return powerComps('120VAC').filter(c => c.id !== 'M'); }
const door = (col, row) => ({ x: [965, 1095, 1225, 1355][col], y: [60, 300][row] });

/* ===================== MACHINE C: reversing starter ===================== */
function buildMachineC() {
  const W = [];
  feedAndCT(W);
  for (const i of [1, 2, 3]) { chain(W, `2L${i}`, `F${i}.2`, `MF.L${i}`); chain(W, `2L${i}`, `F${i}.2`, `MR.L${i}`); }
  chain(W, '3L1', 'MF.T1', 'OL.L1'); chain(W, '3L2', 'MF.T2', 'OL.L2'); chain(W, '3L3', 'MF.T3', 'OL.L3');
  chain(W, '3L3', 'MR.T1', 'OL.L3'); chain(W, '3L2', 'MR.T2', 'OL.L2'); chain(W, '3L1', 'MR.T3', 'OL.L1');
  olToMotor(W);
  chain(W, '1', 'FU6.2', 'TB.1a'); chain(W, '1', 'TB.1b', 'ES.11');
  chain(W, '2', 'ES.12', 'STOP.1');
  chain(W, '3', 'STOP.2', 'FWD.3', 'REV.3', 'TB.3b'); chain(W, '3', 'TB.3a', 'MF.13', 'MR.13');
  chain(W, '4', 'FWD.4', 'TB.4b'); chain(W, '4', 'TB.4a', 'MF.14', 'MR.21');
  chain(W, '5', 'MR.22', 'MF.A1', 'TB.5a'); chain(W, '5', 'TB.5b', 'PLG.X1');
  chain(W, '6', 'REV.4', 'TB.6b'); chain(W, '6', 'TB.6a', 'MR.14', 'MF.21');
  chain(W, '7', 'MF.22', 'MR.A1', 'TB.7a'); chain(W, '7', 'TB.7b', 'PLA.X1');
  chain(W, '8', 'MF.A2', 'MR.A2', 'OL.95');
  chain(W, '0', 'CT.X2', 'OL.96'); chain(W, '0', 'CT.X2', 'TB.0a'); chain(W, '0', 'TB.0b', 'PLG.X2', 'PLA.X2');
  const aux = [['13', '14', 0], ['21', '22', 1]];
  const comps = baseComps().concat([
    { id: 'MF', type: 'contactor', x: 40, y: 330, label: 'MF', coil: '120VAC', aux, mech: 'MR' },
    { id: 'MR', type: 'contactor', x: 265, y: 330, label: 'MR', coil: '120VAC', aux, mech: 'MF' },
    { id: 'TB', type: 'tb', x: 60, y: 590, label: 'TB1 TERMINAL STRIP', blocks: ['1', '3', '4', '5', '6', '7', '0', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 560, y: 616, label: 'GND' },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' }, door(0, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, door(1, 0)),
    Object.assign({ id: 'FWD', type: 'pb', kind: 'NO', legend: 'FORWARD', t: ['3', '4'], color: '#2e7d32' }, door(2, 0)),
    Object.assign({ id: 'REV', type: 'pb', kind: 'NO', legend: 'REVERSE', t: ['3', '4'], color: '#f9a825' }, door(3, 0)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'FORWARD', color: '#00e676', volts: 120 }, door(1, 1)),
    Object.assign({ id: 'PLA', type: 'pilot', legend: 'REVERSE', color: '#ffab00', volts: 120 }, door(2, 1)),
    { id: 'CONV', type: 'conveyor', x: 1180, y: 720, w: 280, label: 'Conveyor 3 (reversing)', motor: 'MTR' },
  ]);
  comps.find(c => c.id === 'OL').x = 500;
  return { id: 'C', name: 'Conveyor 3 — Reversing Starter', dwg: 'E-301', comps, wires: W, layout: LAYOUT, wireColor: wireColorA, startPB: ['FWD', 'REV'], motor: 'MTR', ds: 'DS', runLamp: 'PLG' };
}

/* ===================== MACHINE D: lift station with H-O-A and floats ===================== */
function buildMachineD() {
  const W = [];
  powerSection(W);
  chain(W, '1', 'FU6.2', 'TB.1a', 'M.23');
  chain(W, '1', 'TB.1b', 'HOA.H1', 'HOA.A1'); chain(W, '1', 'TB.1b', 'LSHH.1');
  chain(W, '3', 'TB.3b', 'HOA.H2'); chain(W, '3', 'TB.3b', 'LSH.2'); chain(W, '3', 'TB.3a', 'M.14', 'OL.95');
  chain(W, '4', 'HOA.A2', 'TB.4b', 'LSL.1');
  chain(W, '6', 'LSL.2', 'LSH.1'); chain(W, '6', 'LSL.2', 'TB.6b'); chain(W, '6', 'TB.6a', 'M.13');
  chain(W, '5', 'OL.96', 'M.A1');
  chain(W, '7', 'M.24', 'TB.7a'); chain(W, '7', 'TB.7b', 'PLG.X1');
  chain(W, '8', 'LSHH.2', 'TB.8b', 'PLR.X1');
  chain(W, '0', 'CT.X2', 'TB.0a'); chain(W, '0', 'CT.X2', 'M.A2'); chain(W, '0', 'TB.0b', 'PLG.X2', 'PLR.X2');
  const comps = powerComps('120VAC').concat([
    { id: 'TB', type: 'tb', x: 60, y: 590, label: 'TB1 TERMINAL STRIP', blocks: ['1', '3', '4', '6', '7', '8', '0', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 560, y: 616, label: 'GND' },
    Object.assign({ id: 'HOA', type: 'sel', legend: 'PUMP H-O-A', positions: ['HAND', 'OFF', 'AUTO'], pos: 2, contacts: [{ t: ['H1', 'H2'], on: ['HAND'] }, { t: ['A1', 'A2'], on: ['AUTO'] }] }, door(0, 0)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'PUMP RUNNING', color: '#00e676', volts: 120 }, door(0, 1)),
    Object.assign({ id: 'PLR', type: 'pilot', legend: 'HIGH LEVEL', color: '#ff1744', volts: 120 }, door(1, 1)),
    { id: 'WELL', type: 'tank', x: 1215, y: 640, label: 'Wet well', pump: 'MTR', level0: 0.5 },
    { id: 'LSL', type: 'float', x: 1218, y: 586, label: 'LSL', tank: 'WELL', sp: 0.25, dx: 30 },
    { id: 'LSH', type: 'float', x: 1300, y: 586, label: 'LSH', tank: 'WELL', sp: 0.7, dx: 30 },
    { id: 'LSHH', type: 'float', x: 1382, y: 586, label: 'LSHH', tank: 'WELL', sp: 0.9, dx: 30 },
  ]);
  const m = comps.find(c => c.id === 'MTR'); m.label = 'P1 pump motor'; delete m.load; m.x = 975;
  return { id: 'D', name: 'Lift Station — Pump with H-O-A & Floats', dwg: 'E-401', comps, wires: W, layout: LAYOUT, wireColor: wireColorA, startPB: [], motor: 'MTR', ds: 'DS', runLamp: 'PLG' };
}

/* ===================== MACHINE E: dual-channel safety relay ===================== */
function buildMachineE() {
  const W = [];
  feedAndCT(W);
  for (const i of [1, 2, 3]) { chain(W, `2L${i}`, `F${i}.2`, `K1.L${i}`); chain(W, `3L${i}`, `K1.T${i}`, `K2.L${i}`); chain(W, `4L${i}`, `K2.T${i}`, `OL.L${i}`); }
  olToMotor(W);
  chain(W, '1', 'FU6.2', 'PSU.L'); chain(W, '0', 'CT.X2', 'PSU.N');
  chain(W, '100', 'PSU.+V', 'FU7.1');
  chain(W, 'GND', 'PSU.-V', 'GND.G2');
  chain(W, '0V', 'PSU.-V', 'SR.A2', 'K1.A2', 'K2.A2', 'TB.0Va'); chain(W, '0V', 'TB.0Vb', 'PLG.X2');
  chain(W, '200', 'FU7.2', 'SR.A1'); chain(W, '200', 'FU7.2', 'OL.95');
  chain(W, '205', 'OL.96', 'TB.205a'); chain(W, '205', 'TB.205b', 'STOP.1');
  chain(W, '201', 'STOP.2', 'START.3', 'TB.201b'); chain(W, '201', 'TB.201a', 'K1.13');
  chain(W, '202', 'START.4', 'TB.202b'); chain(W, '202', 'TB.202a', 'K1.14', 'SR.13', 'SR.23');
  chain(W, '203', 'SR.14', 'K1.A1');
  chain(W, '204', 'SR.24', 'K2.A1', 'TB.204a'); chain(W, '204', 'TB.204b', 'PLG.X1');
  chain(W, '211', 'SR.S11', 'TB.211a'); chain(W, '211', 'TB.211b', 'ES.11');
  chain(W, '212', 'ES.12', 'TB.212b'); chain(W, '212', 'TB.212a', 'SR.S12');
  chain(W, '221', 'SR.S21', 'TB.221a'); chain(W, '221', 'TB.221b', 'ES.21');
  chain(W, '222', 'ES.22', 'TB.222b'); chain(W, '222', 'TB.222a', 'SR.S22');
  chain(W, '231', 'SR.S33', 'K1.21'); chain(W, '232', 'K1.22', 'K2.21');
  chain(W, '233', 'K2.22', 'TB.233a'); chain(W, '233', 'TB.233b', 'RESET.3');
  chain(W, '234', 'RESET.4', 'TB.234b'); chain(W, '234', 'TB.234a', 'SR.S34');
  const aux = [['13', '14', 0], ['21', '22', 1]];
  const comps = baseComps().concat([
    { id: 'FU7', type: 'fuse', x: 800, y: 105, label: 'FU7', rating: '3A', small: true },
    { id: 'K1', type: 'contactor', x: 40, y: 330, label: 'K1', coil: '24VDC', aux },
    { id: 'K2', type: 'contactor', x: 265, y: 330, label: 'K2', coil: '24VDC', aux },
    { id: 'PSU', type: 'psu', x: 700, y: 330, label: 'PS1' },
    { id: 'SR', type: 'safety', x: 560, y: 594, label: 'SR1' },
    { id: 'TB', type: 'tb', x: 50, y: 590, label: '', blocks: ['205', '201', '202', '204', '211', '212', '221', '222', '233', '234', '0V', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 770, y: 616, label: 'GND' },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], t2: ['21', '22'], color: '#d50000' }, door(0, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, door(1, 0)),
    Object.assign({ id: 'START', type: 'pb', kind: 'NO', legend: 'START', t: ['3', '4'], color: '#2e7d32' }, door(2, 0)),
    Object.assign({ id: 'RESET', type: 'pb', kind: 'NO', legend: 'SAFETY RESET', t: ['3', '4'], color: '#1565c0' }, door(3, 0)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'RUNNING', color: '#00e676', volts: 24 }, door(1, 1)),
    { id: 'CONV', type: 'conveyor', x: 1180, y: 720, w: 280, label: 'Robot cell infeed', motor: 'MTR' },
  ]);
  comps.find(c => c.id === 'OL').x = 490;
  comps.find(c => c.id === 'OL').label = 'OL1';
  return { id: 'E', name: 'Robot Cell Infeed — Safety Relay & Redundant Contactors', dwg: 'E-501', comps, wires: W, layout: LAYOUT, wireColor: wireColorB, startPB: ['START'], motor: 'MTR', ds: 'DS', runLamp: 'PLG' };
}

/* ===================== MACHINE F: VFD conveyor ===================== */
function buildMachineF() {
  const W = [];
  for (const i of [1, 2, 3]) {
    chain(W, `1L${i}`, `DS.T${i}`, `F${i}.1`); chain(W, `2L${i}`, `F${i}.2`, `VFD.L${i}`);
    chain(W, `T${i}`, `VFD.T${i}`, `TB.T${i}a`); chain(W, `T${i}`, `TB.T${i}b`, `MTR.T${i}`);
  }
  chain(W, '300', 'VFD.+24', 'VFD.RA'); chain(W, '300', 'VFD.+24', 'TB.300a'); chain(W, '300', 'TB.300b', 'ES.11', 'RESET.3');
  chain(W, '301', 'ES.12', 'SEL.1');
  chain(W, '302', 'SEL.2', 'TB.302b'); chain(W, '302', 'TB.302a', 'VFD.DI1');
  chain(W, '303', 'RESET.4', 'TB.303b'); chain(W, '303', 'TB.303a', 'VFD.DI2');
  chain(W, '310', 'VFD.10V', 'TB.310a'); chain(W, '310', 'TB.310b', 'POT.CW');
  chain(W, '311', 'POT.W', 'TB.311b'); chain(W, '311', 'TB.311a', 'VFD.AI1');
  chain(W, '312', 'VFD.COM', 'TB.312a'); chain(W, '312', 'TB.312b', 'POT.CCW', 'PLR.X2');
  chain(W, '304', 'VFD.RC', 'TB.304a'); chain(W, '304', 'TB.304b', 'PLR.X1');
  chain(W, 'B1', 'VFD.DC+', 'BR.B1'); chain(W, 'B2', 'BR.B2', 'VFD.R');
  [['E+', 'ENC+', '+'], ['E0', 'ENC0', '0V'], ['EA', 'A', 'A'], ['EB', 'B', 'B']].forEach(([n, o, e]) => { chain(W, n, `OPT.${o}`, `TB.${n}a`); chain(W, n, `TB.${n}b`, `ENC.${e}`); });
  chain(W, 'P1', 'OPT.PTC1', 'TB.P1a'); chain(W, 'P1', 'TB.P1b', 'MTR.P1');
  chain(W, 'P2', 'MTR.P2', 'TB.P2b'); chain(W, 'P2', 'TB.P2a', 'OPT.PTC2');
  const comps = [
    { id: 'DS', type: 'disconnect', x: 50, y: 85, label: 'DS1 DISCONNECT' },
    { id: 'F1', type: 'fuse', x: 240, y: 95, label: 'F1', rating: '15A' },
    { id: 'F2', type: 'fuse', x: 290, y: 95, label: 'F2', rating: '15A' },
    { id: 'F3', type: 'fuse', x: 340, y: 95, label: 'F3', rating: '15A' },
    { id: 'VFD', type: 'vfd', x: 200, y: 330, label: 'VFD1', brake: 'BR', opt: 'OPT' },
    { id: 'OPT', type: 'vopt', x: 560, y: 345, label: 'OPT1', vfd: 'VFD', enc: 'ENC' },
    { id: 'ENC', type: 'enc', x: 990, y: 612, label: 'ENC1', motor: 'MTR' },
    { id: 'BR', type: 'bres', x: 470, y: 130, label: 'BR1' },
    { id: 'TB', type: 'tb', x: 40, y: 590, label: '', blocks: ['300', '302', '303', '310', '311', '312', '304', 'E+', 'E0', 'EA', 'EB', 'P1', 'P2', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 620, y: 616, label: 'GND' },
    { id: 'MTR', type: 'motor', x: 985, y: 712, label: 'MTR1 Conveyor 4 motor', hp: 5, FLA: 7.6, load: 'CONV', vfd: true, ptc: true },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' }, door(0, 0)),
    Object.assign({ id: 'SEL', type: 'sel', legend: 'OFF / RUN', positions: ['OFF', 'RUN'], pos: 0, contacts: [{ t: ['1', '2'], on: ['RUN'] }] }, door(1, 0)),
    Object.assign({ id: 'RESET', type: 'pb', kind: 'NO', legend: 'DRIVE RESET', t: ['3', '4'], color: '#1565c0' }, door(2, 0)),
    Object.assign({ id: 'POT', type: 'pot', legend: 'SPEED' }, door(3, 0)),
    Object.assign({ id: 'PLR', type: 'pilot', legend: 'DRIVE FAULT', color: '#ff1744', volts: 24 }, door(0, 1)),
    { id: 'CONV', type: 'conveyor', x: 1180, y: 720, w: 280, label: 'Conveyor 4 (VFD)', motor: 'MTR' },
  ];
  return { id: 'F', name: 'Conveyor 4 — VFD Drive', dwg: 'E-601', comps, wires: W, layout: LAYOUT, wireColor: wireColorF, startPB: [], motor: 'MTR', ds: 'DS', vfd: true };
}
function wireColorF(n) { if (/^3\d\d$/.test(n)) return '#1565c0'; return wireColorA(n); }


/* ===================== MACHINE G: safeguarded VFD conveyor (light curtain, guard door, STO) ===================== */
function buildMachineG() {
  const W = [];
  feedAndCT(W);
  for (const i of [1, 2, 3]) {
    chain(W, `2L${i}`, `F${i}.2`, `VFD.L${i}`);
    chain(W, `T${i}`, `VFD.T${i}`, `TB.T${i}a`); chain(W, `T${i}`, `TB.T${i}b`, `MTR.T${i}`);
  }
  chain(W, '2L1', 'F1.2', 'FU4.1'); chain(W, '2L2', 'F2.2', 'FU5.1');
  chain(W, '1', 'FU6.2', 'PSU.L'); chain(W, '0', 'CT.X2', 'PSU.N');
  chain(W, '100', 'PSU.+V', 'FU7.1');
  chain(W, 'GND', 'PSU.-V', 'GND.G2');
  chain(W, '200', 'FU7.2', 'SR.A1', 'SR.13', 'SR.23'); chain(W, '200', 'FU7.2', 'TB.200a'); chain(W, '200', 'TB.200b', 'LC.BN');
  chain(W, '0V', 'PSU.-V', 'SR.A2', 'VFD.STOC', 'TB.0Va'); chain(W, '0V', 'TB.0Vb', 'LC.BU');
  chain(W, '211', 'LC.OSSD1', 'GS.11'); chain(W, '212', 'GS.12', 'TB.212b', 'RS.11'); chain(W, '214', 'RS.12', 'ES.11');
  chain(W, '213', 'ES.12', 'TB.213b'); chain(W, '213', 'TB.213a', 'SR.S12');
  chain(W, '221', 'LC.OSSD2', 'GS.21'); chain(W, '222', 'GS.22', 'TB.222b', 'RS.21'); chain(W, '224', 'RS.22', 'ES.21');
  chain(W, '223', 'ES.22', 'TB.223b'); chain(W, '223', 'TB.223a', 'SR.S22');
  chain(W, '231', 'SR.S33', 'TB.231a'); chain(W, '231', 'TB.231b', 'RESET.3');
  chain(W, '232', 'RESET.4', 'TB.232b'); chain(W, '232', 'TB.232a', 'SR.S34');
  chain(W, '241', 'SR.14', 'VFD.STO1'); chain(W, '242', 'SR.24', 'VFD.STO2');
  chain(W, '300', 'VFD.+24', 'VFD.RA'); chain(W, '300', 'VFD.+24', 'TB.300a'); chain(W, '300', 'TB.300b', 'SEL.1');
  chain(W, '302', 'SEL.2', 'TB.302b'); chain(W, '302', 'TB.302a', 'VFD.DI1');
  chain(W, '304', 'VFD.RC', 'TB.304a'); chain(W, '304', 'TB.304b', 'PLR.X1');
  chain(W, '312', 'VFD.COM', 'TB.312a'); chain(W, '312', 'TB.312b', 'PLR.X2');
  const comps = baseComps().filter(c => !['M', 'OL', 'MTR'].includes(c.id)).concat([
    { id: 'FU7', type: 'fuse', x: 800, y: 105, label: 'FU7', rating: '3A', small: true },
    { id: 'VFD', type: 'vfd', x: 40, y: 330, label: 'VFD2', ctrl: ['+24', 'DI1', 'DI2', 'COM', 'RA', 'RC', 'STO1', 'STO2', 'STOC'], params: { P1000: 1, P1001: 45 } },
    { id: 'PSU', type: 'psu', x: 380, y: 330, label: 'PS1' },
    { id: 'SR', type: 'safety', x: 540, y: 345, label: 'SR2' },
    { id: 'TB', type: 'tb', x: 40, y: 590, label: '', blocks: ['200', '0V', '212', '213', '222', '223', '231', '232', '300', '302', '304', '312', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 560, y: 616, label: 'GND' },
    { id: 'MTR', type: 'motor', x: 985, y: 720, label: 'MTR1 Infeed motor', hp: 5, FLA: 7.6, load: 'CONV', vfd: true },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], t2: ['21', '22'], color: '#d50000' }, door(0, 0)),
    Object.assign({ id: 'SEL', type: 'sel', legend: 'OFF / RUN', positions: ['OFF', 'RUN'], pos: 1, contacts: [{ t: ['1', '2'], on: ['RUN'] }] }, door(1, 0)),
    Object.assign({ id: 'RESET', type: 'pb', kind: 'NO', legend: 'SAFETY RESET', t: ['3', '4'], color: '#1565c0' }, door(2, 0)),
    Object.assign({ id: 'PLR', type: 'pilot', legend: 'DRIVE FAULT', color: '#ff1744', volts: 24 }, door(0, 1)),
    { id: 'LC', type: 'lcurtain', x: 1190, y: 600, label: 'LC1' },
    { id: 'GS', type: 'gswitch', x: 1340, y: 596, label: 'GS1' },
    { id: 'RS', type: 'ropesw', x: 975, y: 604, label: 'RS1' },
    { id: 'CONV', type: 'conveyor', x: 1180, y: 740, w: 280, label: 'Packaging infeed', motor: 'MTR' },
  ]);
  return { id: 'G', name: 'Packaging Cell — Light Curtain, Guard Door & STO', dwg: 'E-701', comps, wires: W, layout: LAYOUT, wireColor: wireColorG, startPB: [], motor: 'MTR', ds: 'DS', vfd: true };
}
function wireColorG(n) { if (/^[23]\d\d$/.test(n) || n === '100') return '#1565c0'; if (n === '0V') return '#90caf9'; return wireColorA(n); }


/* ===================== MACHINE I: belt-slip protection & air gate (hard-wired) ===================== */
function buildMachineI() {
  const W = [];
  powerSection(W);
  chain(W, '1', 'FU6.2', 'TB.1a', 'M.23'); chain(W, '1', 'TB.1a', 'TR.15'); chain(W, '1', 'TB.1a', 'CR.33');
  chain(W, '1', 'TB.1b', 'ES.11', 'RESET.1', 'GATE.1'); chain(W, '1', 'TB.1b', 'LS.1');
  chain(W, '2', 'ES.12', 'STOP.1');
  chain(W, '3', 'STOP.2', 'START.3', 'TB.3b'); chain(W, '3', 'TB.3a', 'M.13');
  chain(W, '4', 'START.4', 'TB.4b'); chain(W, '4', 'TB.4a', 'M.14', 'OL.95');
  chain(W, '5', 'OL.96', 'CR.11');
  chain(W, '6', 'CR.12', 'M.A1', 'TR.A1');
  chain(W, '7', 'TR.18', 'TB.7a'); chain(W, '7', 'TB.7b', 'ZSS.1');
  chain(W, '8', 'ZSS.2', 'TB.8b'); chain(W, '8', 'TB.8a', 'CR.A1', 'CR.24');
  chain(W, '9', 'RESET.2', 'TB.9b'); chain(W, '9', 'TB.9a', 'CR.23');
  chain(W, '10', 'M.24', 'TB.10a'); chain(W, '10', 'TB.10b', 'PLG.X1');
  chain(W, '11', 'CR.34', 'TB.11a'); chain(W, '11', 'TB.11b', 'PLA.X1');
  chain(W, '12', 'GATE.2', 'TB.12b', 'PS.1');
  chain(W, '13', 'PS.2', 'TB.13b'); chain(W, '13', 'TB.13a', 'SOL.1');
  chain(W, '14', 'LS.2', 'TB.14b', 'PLW.X1');
  chain(W, '0', 'CT.X2', 'TB.0a'); chain(W, '0', 'CT.X2', 'M.A2', 'TR.A2', 'CR.A2', 'SOL.2');
  chain(W, '0', 'TB.0b', 'PLG.X2', 'PLA.X2', 'PLW.X2');
  const comps = powerComps('120VAC').concat([
    { id: 'TR', type: 'timer', x: 520, y: 340, label: 'TR1', preset: 4 },
    { id: 'CR', type: 'relay', x: 620, y: 340, label: 'CR1' },
    { id: 'SOL', type: 'solv', x: 745, y: 350, label: 'SOL1', volts: 120 },
    { id: 'TB', type: 'tb', x: 40, y: 590, label: '', blocks: ['1', '3', '4', '7', '8', '9', '10', '11', '12', '13', '14', '0', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 560, y: 616, label: 'GND' },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' }, door(0, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, door(1, 0)),
    Object.assign({ id: 'START', type: 'pb', kind: 'NO', legend: 'START', t: ['3', '4'], color: '#2e7d32' }, door(2, 0)),
    Object.assign({ id: 'RESET', type: 'pb', kind: 'NC', legend: 'SLIP RESET', t: ['1', '2'], color: '#1565c0' }, door(3, 0)),
    Object.assign({ id: 'GATE', type: 'sel', legend: 'DIVERTER GATE', positions: ['CLOSE', 'OPEN'], pos: 0, contacts: [{ t: ['1', '2'], on: ['OPEN'] }] }, door(0, 1)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'RUNNING', color: '#00e676', volts: 120 }, door(1, 1)),
    Object.assign({ id: 'PLA', type: 'pilot', legend: 'BELT SLIP', color: '#ffab00', volts: 120 }, door(2, 1)),
    Object.assign({ id: 'PLW', type: 'pilot', legend: 'GATE OPEN', color: '#fafafa', volts: 120 }, door(3, 1)),
    { id: 'AIR', type: 'air', x: 975, y: 596, label: 'Air regulator' },
    { id: 'PS', type: 'pswitch', x: 1085, y: 606, label: 'PS1', sp: 60 },
    { id: 'GTE', type: 'gate', x: 1170, y: 598, label: 'Gate', valve: 'SOL' },
    { id: 'LS', type: 'limit', x: 1330, y: 610, label: 'LS1', target: 'GTE' },
    { id: 'ZSS', type: 'zss', x: 1405, y: 690, label: 'ZSS', conv: 'CONV' },
    { id: 'CONV', type: 'conveyor', x: 1180, y: 760, w: 280, label: 'Conveyor 5', motor: 'MTR' },
  ]);
  const m = comps.find(c => c.id === 'MTR'); m.label = 'MTR1 Conveyor 5 motor'; m.y = 720;
  return { id: 'I', name: 'Conveyor 5 — Belt-Slip Protection & Air Gate', dwg: 'E-801', comps, wires: W, layout: LAYOUT, wireColor: wireColorA, startPB: ['START'], motor: 'MTR', ds: 'DS', runLamp: 'PLG',
    ghost: { src: 'ES.11', terms: ['ES.12', 'STOP.1', 'STOP.2', 'START.3', 'START.4', 'PLG.X1', 'PLA.X1'] } };
}

/* ===================== MACHINE H: PLC heat press with analog sensors ===================== */
const no = (tag) => ({ t: 'no', tag }), nc = (tag) => ({ t: 'nc', tag }), ser = (...items) => ({ t: 'ser', items }), par = (...items) => ({ t: 'par', items }), cmp = (tag, op, v) => ({ t: 'cmp', tag, op, v });
const PROGRAM_H = [
  { cmt: 'Run latch', logic: ser(par(no('I0.0'), no('Run')), no('I0.1'), nc('Fault')), out: { t: 'coil', tag: 'Run' } },
  { cmt: 'Platen heater: on below 180 °C (and only if the RTD reading is sane)', logic: ser(no('Run'), cmp('AI1', '<', 180), cmp('AI1', '>', -50)), out: { t: 'coil', tag: 'Q0.1' } },
  { cmt: 'Ready to press: hot, air OK (switch AND transmitter), part present, cylinder home, die area clear', logic: ser(no('Run'), cmp('AI1', '>=', 165), no('I0.6'), cmp('AI0', '>=', 60), no('I0.3'), no('I0.4'), no('I0.7'), nc('Q0.0')), out: { t: 'ton', tag: 'T1', pre: 1.0 } },
  { cmt: 'Extend (press) — seals in until dwell is done; drops instantly if the die area is broken', logic: ser(par(no('T1.DN'), no('Q0.0')), nc('T2.DN'), no('I0.7'), no('Run')), out: { t: 'coil', tag: 'Q0.0' } },
  { cmt: 'Dwell at full stroke', logic: ser(no('Q0.0'), no('I0.5')), out: { t: 'ton', tag: 'T2', pre: 1.0 } },
  { cmt: 'Extend watchdog: commanded but extended switch not made in 3 s', logic: ser(no('Q0.0'), nc('I0.5')), out: { t: 'ton', tag: 'T3', pre: 3.0 } },
  { cmt: 'Cycle counter', logic: no('T2.DN'), out: { t: 'ctu', tag: 'C1' } },
  { cmt: 'Fault latch: extend timeout, RTD out of range, air transmitter below 4 mA, or thermocouple high-limit / out of range; cleared by RESET', logic: ser(par(no('T3.DN'), cmp('AI1', '>', 400), cmp('AI1', '<', -50), cmp('AI0', '<', -5), cmp('AI2', '>', 215), cmp('AI2', '<', -40), no('Fault')), nc('I0.2')), out: { t: 'coil', tag: 'Fault' } },
  { cmt: 'Green RUN light', logic: no('Run'), out: { t: 'coil', tag: 'Q0.2' } },
  { cmt: 'Red FAULT light', logic: no('Fault'), out: { t: 'coil', tag: 'Q0.3' } },
];
const TAGS_H = {
  'I0.0': 'START_PB', 'I0.1': 'STOP_PB_OK', 'I0.2': 'RESET_PB', 'I0.3': 'PART_PRESENT_PRX', 'I0.4': 'CYL_RETRACTED', 'I0.5': 'CYL_EXTENDED', 'I0.6': 'AIR_PS_OK', 'I0.7': 'DIE_AREA_CLEAR',
  'Q0.0': 'SOL_EXTEND', 'Q0.1': 'HEATER_CONTACTOR', 'Q0.2': 'RUN_LIGHT', 'Q0.3': 'FAULT_LIGHT', AI0: 'AIR_PSI (4-20 mA)', AI1: 'PLATEN_TEMP_C (RTD)', AI2: 'DIE_HIGH_LIMIT_C (TC)', Run: 'Run', Fault: 'Fault', T1: 'T1_READY_DELAY', T2: 'T2_DWELL', T3: 'T3_EXTEND_WATCHDOG', C1: 'C1_CYCLES',
};
function buildMachineH() {
  const W = [];
  feedAndCT(W);
  for (const i of [1, 2, 3]) chain(W, `2L${i}`, `F${i}.2`, `HC.L${i}`);
  chain(W, 'HT1', 'HC.T1', 'TB.HT1a'); chain(W, 'HT1', 'TB.HT1b', 'HTR.1');
  chain(W, 'HT2', 'HC.T2', 'TB.HT2a'); chain(W, 'HT2', 'TB.HT2b', 'HTR.2');
  chain(W, '1', 'FU6.2', 'PSU.L'); chain(W, '0', 'CT.X2', 'PSU.N');
  chain(W, '100', 'PSU.+V', 'PLC.24V'); chain(W, '100', 'PSU.+V', 'FU7.1', 'FU8.1');
  chain(W, 'GND', 'PSU.-V', 'GND.G2');
  chain(W, '0V', 'PSU.-V', 'PLC.0V', 'PLC.M', 'PLC.AI0-', 'HC.A2', 'SOL.2', 'TB.0Va');
  chain(W, '0V', 'TB.0Vb', 'PLG.X2', 'PLR.X2'); chain(W, '0V', 'TB.0Vb', 'PRX.BU', 'PEE.BU', 'PER.BU');
  chain(W, '101', 'FU7.2', 'TB.101a'); chain(W, '101', 'TB.101b', 'START.3', 'STOP.1', 'RESET.3');
  chain(W, '101', 'TB.101b', 'PRX.BN', 'PEE.BN', 'PER.BN', 'RS1.1', 'RS2.1', 'PS.1', 'PT.+');
  chain(W, '110', 'FU8.2', 'TB.110a'); chain(W, '110', 'TB.110b', 'ES.11');
  chain(W, '111', 'ES.12', 'TB.111b'); chain(W, '111', 'TB.111a', 'PLC.L+');
  [['120', 'START.4', 'I0'], ['121', 'STOP.2', 'I1'], ['122', 'RESET.4', 'I2'], ['123', 'PRX.BK', 'I3'], ['124', 'RS1.2', 'I4'], ['125', 'RS2.2', 'I5'], ['126', 'PS.2', 'I6'], ['127', 'PER.BK', 'I7']]
    .forEach(([n, from, inp]) => { chain(W, n, from, `TB.${n}b`); chain(W, n, `TB.${n}a`, `PLC.${inp}`); });
  chain(W, '130', 'PT.-', 'TB.130b'); chain(W, '130', 'TB.130a', 'PLC.AI0+');
  chain(W, '140', 'PLC.RTD+', 'TB.140a'); chain(W, '140', 'TB.140b', 'RTD.1');
  chain(W, '141', 'RTD.2', 'TB.141b'); chain(W, '141', 'TB.141a', 'PLC.RTD-');
  chain(W, '150', 'PLC.TC+', 'TB.150a'); chain(W, '150', 'TB.150b', 'TC.+');
  chain(W, '151', 'TC.-', 'TB.151b'); chain(W, '151', 'TB.151a', 'PLC.TC-');
  chain(W, '160', 'PLC.Q0', 'SOL.1'); chain(W, '161', 'PLC.Q1', 'HC.A1');
  chain(W, '162', 'PLC.Q2', 'TB.162a'); chain(W, '162', 'TB.162b', 'PLG.X1');
  chain(W, '163', 'PLC.Q3', 'TB.163a'); chain(W, '163', 'TB.163b', 'PLR.X1');
  const comps = baseComps().filter(c => !['OL', 'MTR'].includes(c.id)).concat([
    { id: 'FU7', type: 'fuse', x: 800, y: 105, label: 'FU7', rating: '2A', small: true },
    { id: 'FU8', type: 'fuse', x: 855, y: 105, label: 'FU8', rating: '3A', small: true },
    { id: 'PSU', type: 'psu', x: 30, y: 330, label: 'PS1' },
    { id: 'PLC', type: 'plc2', x: 160, y: 330, label: 'PLC2', program: PROGRAM_H, bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-', 'RTD+', 'RTD-', 'TC+', 'TC-'] },
    { id: 'HC', type: 'contactor', x: 520, y: 330, label: 'HC1', coil: '24VDC' },
    { id: 'SOL', type: 'solv', x: 750, y: 350, label: 'SOL1', volts: 24 },
    { id: 'TB', type: 'tb', x: 30, y: 590, label: '', blocks: ['101', '110', '111', '120', '121', '122', '123', '124', '125', '126', '127', '130', '140', '141', '150', '151', '162', '163', '0V', 'HT1', 'HT2'] },
    { id: 'GND', type: 'gnd', x: 740, y: 616, label: 'GND' },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' }, door(0, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, door(1, 0)),
    Object.assign({ id: 'START', type: 'pb', kind: 'NO', legend: 'START', t: ['3', '4'], color: '#2e7d32' }, door(2, 0)),
    Object.assign({ id: 'RESET', type: 'pb', kind: 'NO', legend: 'FAULT RESET', t: ['3', '4'], color: '#1565c0' }, door(3, 0)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'RUNNING', color: '#00e676', volts: 24 }, door(1, 1)),
    Object.assign({ id: 'PLR', type: 'pilot', legend: 'FAULT', color: '#ff1744', volts: 24 }, door(2, 1)),
    { id: 'AIR', type: 'air', x: 975, y: 600, label: 'Air regulator' },
    { id: 'PS', type: 'pswitch', x: 975, y: 712, label: 'PS1', sp: 60 },
    { id: 'PT', type: 'ptx', x: 1050, y: 712, label: 'PT1' },
    { id: 'PRESS', type: 'press', x: 1225, y: 640, label: 'Heat press', valve: 'SOL', heater: 'HTR' },
    { id: 'RS1', type: 'reed', x: 1120, y: 600, label: 'RS1', press: 'PRESS', at: 'ret' },
    { id: 'RS2', type: 'reed', x: 1170, y: 600, label: 'RS2', press: 'PRESS', at: 'ext' },
    { id: 'HTR', type: 'heater', x: 1120, y: 660, label: 'HTR1' },
    { id: 'RTD', type: 'rtd', x: 1120, y: 720, label: 'RTD1', press: 'PRESS' },
    { id: 'TC', type: 'tc', x: 1175, y: 720, label: 'TC1', press: 'PRESS' },
    { id: 'PRX', type: 'sens3', x: 1120, y: 840, label: 'PRX1', kind: 'prox', press: 'PRESS' },
    { id: 'PEE', type: 'emit', x: 980, y: 840, label: 'PE-E' },
    { id: 'PER', type: 'sens3', x: 1045, y: 840, label: 'PE-R', kind: 'perx', emitter: 'PEE', press: 'PRESS' },
  ]);
  return { id: 'H', name: 'Heat Press Cell — PLC with Analog Sensors', dwg: 'E-901', comps, wires: W, layout: LAYOUT, wireColor: wireColorB, startPB: ['START'], ds: 'DS', tags: TAGS_H, progress: (s) => s.c.PRESS.cycles, runLamp: 'PLG' };
}


/* ===================== MACHINE J: booster pump skid (PLC + level/flow/pressure) ===================== */
const PROGRAM_J = [
  { cmt: 'Run latch', logic: ser(par(no('I0.0'), no('Run')), no('I0.1'), nc('Fault')), out: { t: 'coil', tag: 'Run' } },
  { cmt: 'Pump: start at ≥40 % tank level, keep running down to 15 %; dry-run probe must see liquid; overload OK', logic: ser(no('Run'), par(cmp('AI0', '>=', 40), no('Q0.0')), cmp('AI0', '>=', 15), no('I0.3'), no('I0.6'), nc('Fault')), out: { t: 'coil', tag: 'Q0.0' } },
  { cmt: 'No-flow watchdog: pump running but flow switch open for 5 s', logic: ser(no('Q0.0'), nc('I0.4')), out: { t: 'ton', tag: 'T1', pre: 5.0 } },
  { cmt: 'Fault latch: no flow, overload, level or pressure transmitter below 4 mA, discharge over 120 psi; RESET clears', logic: ser(par(no('T1.DN'), nc('I0.6'), cmp('AI0', '<', -5), cmp('AI1', '<', -5), cmp('AI1', '>', 120), no('Fault')), nc('I0.2')), out: { t: 'coil', tag: 'Fault' } },
  { cmt: 'RUN light', logic: no('Run'), out: { t: 'coil', tag: 'Q0.1' } },
  { cmt: 'FAULT light', logic: no('Fault'), out: { t: 'coil', tag: 'Q0.2' } },
  { cmt: 'PUMP RUNNING light', logic: no('Q0.0'), out: { t: 'coil', tag: 'Q0.3' } },
];
const TAGS_J = {
  'I0.0': 'START_PB', 'I0.1': 'STOP_PB_OK', 'I0.2': 'RESET_PB', 'I0.3': 'TANK_NOT_DRY (cap probe)', 'I0.4': 'FLOW_SWITCH', 'I0.5': 'M1_AUX_FB', 'I0.6': 'OL1_OK', 'I0.7': 'SPARE',
  'Q0.0': 'PUMP_M1', 'Q0.1': 'RUN_LIGHT', 'Q0.2': 'FAULT_LIGHT', 'Q0.3': 'PUMP_LIGHT', AI0: 'TANK_LEVEL_% (ultrasonic)', AI1: 'DISCHARGE_PSI', Run: 'Run', Fault: 'Fault', T1: 'T1_NO_FLOW',
};
function buildMachineJ() {
  const W = [];
  powerSection(W);
  chain(W, '1', 'FU6.2', 'PSU.L'); chain(W, '0', 'CT.X2', 'PSU.N');
  chain(W, '100', 'PSU.+V', 'PLC.24V'); chain(W, '100', 'PSU.+V', 'FU7.1', 'FU8.1');
  chain(W, 'GND', 'PSU.-V', 'GND.G2');
  chain(W, '0V', 'PSU.-V', 'PLC.0V', 'PLC.M', 'PLC.AI0-', 'PLC.AI1-', 'M.A2', 'TB.0Va'); chain(W, '0V', 'TB.0Vb', 'PLG.X2', 'PLR.X2', 'PLB.X2'); chain(W, '0V', 'TB.0Vb', 'CAP.BU');
  chain(W, '101', 'FU7.2', 'TB.101a', 'M.13', 'OL.95'); chain(W, '101', 'TB.101b', 'START.3', 'STOP.1', 'RESET.3'); chain(W, '101', 'TB.101b', 'CAP.BN', 'FS.1', 'LT.+', 'PT.+');
  chain(W, '110', 'FU8.2', 'TB.110a'); chain(W, '110', 'TB.110b', 'ES.11'); chain(W, '111', 'ES.12', 'TB.111b'); chain(W, '111', 'TB.111a', 'PLC.L+');
  [['120', 'START.4', 'I0'], ['121', 'STOP.2', 'I1'], ['122', 'RESET.4', 'I2'], ['123', 'CAP.BK', 'I3'], ['124', 'FS.2', 'I4']]
    .forEach(([n, from, inp]) => { chain(W, n, from, `TB.${n}b`); chain(W, n, `TB.${n}a`, `PLC.${inp}`); });
  chain(W, '125', 'M.14', 'PLC.I5'); chain(W, '126', 'OL.96', 'PLC.I6');
  chain(W, '130', 'LT.-', 'TB.130b'); chain(W, '130', 'TB.130a', 'PLC.AI0+');
  chain(W, '131', 'PT.-', 'TB.131b'); chain(W, '131', 'TB.131a', 'PLC.AI1+');
  chain(W, '140', 'PLC.Q0', 'M.A1');
  chain(W, '141', 'PLC.Q1', 'TB.141a'); chain(W, '141', 'TB.141b', 'PLG.X1');
  chain(W, '142', 'PLC.Q2', 'TB.142a'); chain(W, '142', 'TB.142b', 'PLR.X1');
  chain(W, '143', 'PLC.Q3', 'TB.143a'); chain(W, '143', 'TB.143b', 'PLB.X1');
  const comps = powerComps('24VDC').concat([
    { id: 'PSU', type: 'psu', x: 795, y: 85, label: 'PS1' },
    { id: 'FU7', type: 'fuse', x: 470, y: 345, label: 'FU7', rating: '2A', small: true },
    { id: 'FU8', type: 'fuse', x: 470, y: 455, label: 'FU8', rating: '3A', small: true },
    { id: 'PLC', type: 'plc2', x: 540, y: 330, label: 'PLC3', program: PROGRAM_J, bot: ['L+', 'Q0', 'Q1', 'Q2', 'Q3', 'AI0+', 'AI0-', 'AI1+', 'AI1-'], cfg: { ai0lo: 0, ai0hi: 100, ai1lo: 0, ai1hi: 150 } },
    { id: 'TB', type: 'tb', x: 30, y: 590, label: '', blocks: ['101', '110', '111', '120', '121', '122', '123', '124', '130', '131', '141', '142', '143', '0V', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 600, y: 616, label: 'GND' },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' }, door(0, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, door(1, 0)),
    Object.assign({ id: 'START', type: 'pb', kind: 'NO', legend: 'START', t: ['3', '4'], color: '#2e7d32' }, door(2, 0)),
    Object.assign({ id: 'RESET', type: 'pb', kind: 'NO', legend: 'FAULT RESET', t: ['3', '4'], color: '#1565c0' }, door(3, 0)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'RUN', color: '#00e676', volts: 24 }, door(0, 1)),
    Object.assign({ id: 'PLR', type: 'pilot', legend: 'FAULT', color: '#ff1744', volts: 24 }, door(1, 1)),
    Object.assign({ id: 'PLB', type: 'pilot', legend: 'PUMP RUNNING', color: '#40c4ff', volts: 24 }, door(2, 1)),
    { id: 'TANK', type: 'tank', x: 1225, y: 640, label: 'Supply tank', pump: 'MTR', level0: 0.6, valve: 'DV' },
    { id: 'LT', type: 'ust', x: 1300, y: 590, label: 'LT1', tank: 'TANK' },
    { id: 'CAP', type: 'capx', x: 1150, y: 845, label: 'LSL1', tank: 'TANK', at: 0.08 },
    { id: 'FS', type: 'flowsw', x: 1150, y: 640, label: 'FS1', tank: 'TANK' },
    { id: 'PT', type: 'ptx', x: 1080, y: 630, label: 'PT2', src: 'TANK' },
    { id: 'DV', type: 'mvalve', x: 1170, y: 720, label: 'DV1' },
  ]);
  const m = comps.find(c => c.id === 'MTR'); m.label = 'P1 booster pump'; delete m.load; m.x = 975; m.y = 712;
  comps.find(c => c.id === 'OL').x = 260; comps.find(c => c.id === 'M').x = 30;
  return { id: 'J', name: 'Booster Pump Skid — Level, Flow & Pressure', dwg: 'E-1001', comps, wires: W, layout: LAYOUT, wireColor: wireColorB, startPB: ['START'], motor: 'MTR', ds: 'DS', tags: TAGS_J, runLamp: 'PLG' };
}

const MACHINES = { A: buildMachineA, B: buildMachineB, C: buildMachineC, D: buildMachineD, E: buildMachineE, F: buildMachineF, G: buildMachineG, H: buildMachineH, I: buildMachineI, J: buildMachineJ };
if (typeof module !== 'undefined') module.exports = { MACHINES, PROGRAM_B, TAGS_B };
