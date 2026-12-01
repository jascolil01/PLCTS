'use strict';
/* Phase-2 machines: K wye-delta starter, L two-speed starter (more machines are added below) */

/* ===================== MACHINE K: wye-delta (star-delta) starter ===================== */
function buildMachineK() {
  const W = [];
  feedAndCT(W);
  for (const i of [1, 2, 3]) { chain(W, `2L${i}`, `F${i}.2`, `KM.L${i}`); chain(W, `2L${i}`, `F${i}.2`, `KD.L${i}`); }
  for (const i of [1, 2, 3]) { chain(W, `3L${i}`, `KM.T${i}`, `OL.L${i}`); chain(W, `T${i}`, `OL.T${i}`, `TB.T${i}a`); chain(W, `T${i}`, `TB.T${i}b`, `MTR.T${i}`); }
  chain(W, 'T6', 'KD.T1', 'TB.T6a'); chain(W, 'T4', 'KD.T2', 'TB.T4a'); chain(W, 'T5', 'KD.T3', 'TB.T5a');
  chain(W, 'T4', 'KS.L1', 'TB.T4a'); chain(W, 'T5', 'KS.L2', 'TB.T5a'); chain(W, 'T6', 'KS.L3', 'TB.T6a');
  for (const n of [4, 5, 6]) chain(W, `T${n}`, `TB.T${n}b`, `MTR.T${n}`);
  chain(W, 'SP', 'KS.T1', 'KS.T2', 'KS.T3');
  chain(W, '1', 'FU6.2', 'TB.1a', 'KS.13', 'KD.13', 'OL.97'); chain(W, '1', 'TB.1b', 'ES.11');
  chain(W, '2', 'ES.12', 'STOP.1');
  chain(W, '3', 'STOP.2', 'START.3', 'TB.3b'); chain(W, '3', 'TB.3a', 'KM.13');
  chain(W, '4', 'START.4', 'TB.4b'); chain(W, '4', 'TB.4a', 'KM.14', 'OL.95');
  chain(W, '5', 'OL.96', 'KM.A1', 'KT.A1', 'KT.15');
  chain(W, '6', 'KT.16', 'KD.21'); chain(W, '7', 'KD.22', 'KS.A1');
  chain(W, '8', 'KT.18', 'KS.21'); chain(W, '9', 'KS.22', 'KD.A1');
  chain(W, '0', 'CT.X2', 'KM.A2', 'KS.A2', 'KD.A2', 'KT.A2'); chain(W, '0', 'CT.X2', 'TB.0a'); chain(W, '0', 'TB.0b', 'PLS.X2', 'PLG.X2', 'PLA.X2');
  chain(W, '10', 'KS.14', 'TB.10a'); chain(W, '10', 'TB.10b', 'PLS.X1');
  chain(W, '12', 'KD.14', 'TB.12a'); chain(W, '12', 'TB.12b', 'PLG.X1');
  chain(W, '11', 'OL.98', 'TB.11a'); chain(W, '11', 'TB.11b', 'PLA.X1');
  const aux = [['13', '14', 0], ['21', '22', 1]];
  const comps = baseComps().filter(c => !['OL', 'MTR'].includes(c.id)).concat([
    { id: 'KM', type: 'contactor', x: 30, y: 330, label: 'KM MAIN', coil: '120VAC' },
    { id: 'KD', type: 'contactor', x: 250, y: 330, label: 'KD DELTA', coil: '120VAC', aux, mech: 'KS' },
    { id: 'KS', type: 'contactor', x: 470, y: 330, label: 'KS STAR', coil: '120VAC', aux, mech: 'KD' },
    { id: 'OL', type: 'overload', x: 700, y: 330, label: 'OL1', FLA: 19.6, motor: 'MTR', k: 4, lowVal: 11, dialWhy: '(motor FLA 34 A ÷ √3 — the overload is inside the delta)', note: '(print: 19.6 A = FLA ÷ √3)' },
    { id: 'TB', type: 'tb', x: 40, y: 590, label: '', blocks: ['1', '3', '4', '10', '12', '11', '0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6'] },
    { id: 'KT', type: 'tdr', x: 500, y: 585, label: 'KT', preset: 5, badVal: 60 },
    { id: 'GND', type: 'gnd', x: 640, y: 616, label: 'GND' },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' }, door(0, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, door(1, 0)),
    Object.assign({ id: 'START', type: 'pb', kind: 'NO', legend: 'START', t: ['3', '4'], color: '#2e7d32' }, door(2, 0)),
    Object.assign({ id: 'PLS', type: 'pilot', legend: 'STARTING (Y)', color: '#ffd600', volts: 120 }, door(0, 1)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'RUNNING (Δ)', color: '#00e676', volts: 120 }, door(1, 1)),
    Object.assign({ id: 'PLA', type: 'pilot', legend: 'OVERLOAD', color: '#ffab00', volts: 120 }, door(2, 1)),
    { id: 'MTR', type: 'motor6', x: 965, y: 700, label: 'MTR1 Fan motor', hp: 25, FLA: 34, load: 'FAN', accel: 6 },
    { id: 'FAN', type: 'fan', x: 1240, y: 630, label: 'Dust collector fan', motor: 'MTR' },
  ]);
  comps.filter(c => /^F[123]$/.test(c.id)).forEach(c => { c.rating = '60A'; });
  return { id: 'K', name: 'Dust Collector Fan — Wye-Delta Starter', dwg: 'E-701', comps, wires: W, layout: LAYOUT, wireColor: wireColorA, startPB: ['START'], motor: 'MTR', ds: 'DS', runLamp: 'PLG',
    runOK: (s) => s.c.MTR.state === 'run' && s.c.MTR.mode === 'delta' };
}

/* ===================== MACHINE L: two-speed, two-winding starter ===================== */
function buildMachineL() {
  const W = [];
  feedAndCT(W);
  for (const i of [1, 2, 3]) {
    chain(W, `2L${i}`, `F${i}.2`, `KSL.L${i}`); chain(W, `2L${i}`, `F${i}.2`, `KF.L${i}`);
    chain(W, `3L${i}`, `KSL.T${i}`, `OL1.L${i}`); chain(W, `T${i}`, `OL1.T${i}`, `TB.T${i}a`); chain(W, `T${i}`, `TB.T${i}b`, `MTR.T${i}`);
    chain(W, `4L${i}`, `KF.T${i}`, `OL2.L${i}`); chain(W, `T1${i}`, `OL2.T${i}`, `TB.T1${i}a`); chain(W, `T1${i}`, `TB.T1${i}b`, `MTR.T1${i}`);
  }
  chain(W, '1', 'FU6.2', 'TB.1a', 'OL1.97', 'OL2.97'); chain(W, '1', 'TB.1b', 'ES.11');
  chain(W, '2', 'ES.12', 'STOP.1');
  chain(W, '3', 'STOP.2', 'SLOW.3', 'FAST.3', 'TB.3b'); chain(W, '3', 'TB.3a', 'KSL.13', 'KF.13');
  chain(W, '4', 'SLOW.4', 'TB.4b'); chain(W, '4', 'TB.4a', 'KSL.14', 'KF.21');
  chain(W, '5', 'KF.22', 'KSL.A1', 'TB.5a'); chain(W, '5', 'TB.5b', 'PLA.X1');
  chain(W, '6', 'FAST.4', 'TB.6b'); chain(W, '6', 'TB.6a', 'KF.14', 'KSL.21');
  chain(W, '7', 'KSL.22', 'KF.A1', 'TB.7a'); chain(W, '7', 'TB.7b', 'PLG.X1');
  chain(W, '8', 'KSL.A2', 'KF.A2', 'OL1.95');
  chain(W, '9', 'OL1.96', 'OL2.95');
  chain(W, '0', 'CT.X2', 'OL2.96'); chain(W, '0', 'CT.X2', 'TB.0a'); chain(W, '0', 'TB.0b', 'PLA.X2', 'PLG.X2', 'PLR.X2');
  chain(W, '10', 'OL1.98', 'OL2.98', 'TB.10a'); chain(W, '10', 'TB.10b', 'PLR.X1');
  const aux = [['13', '14', 0], ['21', '22', 1]];
  const comps = baseComps().filter(c => !['OL', 'MTR'].includes(c.id)).concat([
    { id: 'KSL', type: 'contactor', x: 30, y: 330, label: 'KL LOW', coil: '120VAC', aux, mech: 'KF' },
    { id: 'KF', type: 'contactor', x: 250, y: 330, label: 'KH HIGH', coil: '120VAC', aux, mech: 'KSL' },
    { id: 'OL1', type: 'overload', x: 480, y: 330, label: 'OL1 LOW', FLA: 4.5, motor: 'MTR', wind: 1, k: 3 },
    { id: 'OL2', type: 'overload', x: 690, y: 330, label: 'OL2 HIGH', FLA: 8.2, motor: 'MTR', wind: 2, k: 3, lowVal: 4.5, dialWhy: '(HIGH-speed winding nameplate)' },
    { id: 'TB', type: 'tb', x: 40, y: 590, label: '', blocks: ['1', '3', '4', '6', '5', '7', '10', '0', 'T1', 'T2', 'T3', 'T11', 'T12', 'T13'] },
    { id: 'GND', type: 'gnd', x: 560, y: 616, label: 'GND' },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' }, door(0, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, door(1, 0)),
    Object.assign({ id: 'SLOW', type: 'pb', kind: 'NO', legend: 'LOW SPEED', t: ['3', '4'], color: '#f9a825' }, door(2, 0)),
    Object.assign({ id: 'FAST', type: 'pb', kind: 'NO', legend: 'HIGH SPEED', t: ['3', '4'], color: '#2e7d32' }, door(3, 0)),
    Object.assign({ id: 'PLA', type: 'pilot', legend: 'LOW', color: '#ffab00', volts: 120 }, door(0, 1)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'HIGH', color: '#00e676', volts: 120 }, door(1, 1)),
    Object.assign({ id: 'PLR', type: 'pilot', legend: 'OVERLOAD', color: '#ff1744', volts: 120 }, door(2, 1)),
    { id: 'MTR', type: 'motor2s', x: 965, y: 700, label: 'MTR1 Mixer conveyor', FLA1: 4.5, FLA2: 8.2, load: 'CONV' },
    { id: 'CONV', type: 'conveyor', x: 1200, y: 720, w: 270, label: 'Transfer conveyor (2-speed)', motor: 'MTR' },
  ]);
  return { id: 'L', name: 'Transfer Conveyor — Two-Speed Starter', dwg: 'E-801', comps, wires: W, layout: LAYOUT, wireColor: wireColorA, startPB: ['SLOW', 'FAST'], motor: 'MTR', ds: 'DS' };
}

Object.assign(MACHINES, { K: buildMachineK, L: buildMachineL });

/* ===================== MACHINE M: split-system air conditioner (HVAC/R) ===================== */
const LAYOUT_M = {
  areas: [
    { x: 20, y: 20, w: 740, h: 520, label: 'AIR HANDLER — CONTROL PANEL (cover off)', kind: 'panel' },
    { x: 20, y: 560, w: 740, h: 360, label: 'AIR HANDLER — BLOWER, FILTER & EVAPORATOR', kind: 'field' },
    { x: 780, y: 20, w: 700, h: 250, label: 'HALLWAY — THERMOSTAT', kind: 'station' },
    { x: 780, y: 290, w: 700, h: 630, label: 'OUTDOOR CONDENSING UNIT (service panel off)', kind: 'field' },
  ],
  ducts: [{ x: 30, y: 38, w: 720, h: 22 }, { x: 30, y: 290, w: 720, h: 24 }],
  notes: [{ x: 110, y: 33, text: '▼ 240 V 1Φ from the house panel (always live)' }],
};
function wireColorM(n) {
  if (/^(1L\d|L\d|T\d|HRM|FN|BL)$/.test(n)) return '#1b1b1b';
  if (n === 'C') return '#1565c0'; if (n === 'R') return '#d32f2f'; if (/^Y/.test(n)) return '#fbc02d'; if (n === 'G') return '#2e7d32';
  if (n === 'GND') return '#2e7d32';
  return '#d32f2f';
}
function buildMachineM() {
  const W = [];
  chain(W, '1L1', 'DS.T1', 'F1.1'); chain(W, '1L2', 'DS.T2', 'F2.1');
  chain(W, 'L1', 'F1.2', 'TR.H1'); chain(W, 'L1', 'F1.2', 'IFR.23'); chain(W, 'L1', 'F1.2', 'TB.L1a'); chain(W, 'L1', 'TB.L1b', 'CC.L1');
  chain(W, 'L2', 'F2.2', 'TR.H2'); chain(W, 'L2', 'F2.2', 'BLW.RUN'); chain(W, 'L2', 'F2.2', 'TB.L2a'); chain(W, 'L2', 'TB.L2b', 'CC.L2');
  chain(W, 'BL', 'IFR.24', 'BLW.COM');
  chain(W, 'T1', 'CC.T1', 'CMP.C'); chain(W, 'T1', 'CC.T1', 'OFM.COM');
  chain(W, 'T2', 'CC.T2', 'CMP.R'); chain(W, 'T2', 'CC.T2', 'CAP.C'); chain(W, 'T2', 'CAP.C', 'OFM.RUN');
  chain(W, 'HRM', 'CAP.HERM', 'CMP.S'); chain(W, 'FN', 'CAP.FAN', 'OFM.START');
  chain(W, 'X1', 'TR.X1', 'FU1.1');
  chain(W, 'R', 'FU1.2', 'TB.Ra'); chain(W, 'R', 'TB.Rb', 'TS.R');
  chain(W, 'C', 'TR.X2', 'GND.G1'); chain(W, 'C', 'TR.X2', 'IFR.A2'); chain(W, 'C', 'TR.X2', 'TB.Ca'); chain(W, 'C', 'TB.Cb', 'TS.C'); chain(W, 'C', 'TB.Cb', 'CC.A2');
  chain(W, 'Y', 'TS.Y', 'TB.Yb'); chain(W, 'Y', 'TB.Ya', 'TB.Y2a'); chain(W, 'Y', 'TB.Y2b', 'LPS.1');
  chain(W, 'Y1', 'LPS.2', 'HPS.1'); chain(W, 'Y2', 'HPS.2', 'CC.A1');
  chain(W, 'G', 'TS.G', 'TB.Gb'); chain(W, 'G', 'TB.Ga', 'IFR.A1');
  const comps = [
    { id: 'DS', type: 'disc1', x: 50, y: 80, label: 'DS1 AC DISCONNECT' },
    { id: 'F1', type: 'fuse', x: 240, y: 95, label: 'F1', rating: '30A' },
    { id: 'F2', type: 'fuse', x: 300, y: 95, label: 'F2', rating: '30A' },
    { id: 'TR', type: 'xfmr', x: 380, y: 90, label: 'TR1', ratio: 0.1, pri: '240V', sec: '24V', va: '40VA' },
    { id: 'FU1', type: 'fuse', x: 575, y: 105, label: 'FU1', rating: '3A', small: true },
    { id: 'IFR', type: 'relay', x: 645, y: 80, label: 'IFR fan relay', coilV: 24 },
    { id: 'TB', type: 'tb', x: 60, y: 350, label: 'TB1', blocks: ['R', 'C', 'Y', 'G', 'Y2', 'L1', 'L2'] },
    { id: 'GND', type: 'gnd', x: 360, y: 376, label: 'GND' },
    { id: 'BLW', type: 'psc', x: 60, y: 640, label: 'BLW indoor blower', intCap: true, FLA: 2.8, hp: '1/2' },
    { id: 'FLT', type: 'filt', x: 300, y: 650, label: 'Return-air filter & evaporator', refrig: 'RF' },
    { id: 'TS', type: 'tstat', x: 820, y: 60, label: 'T-STAT', refrig: 'RF', cmp: 'CMP' },
    { id: 'CC', type: 'contactor', x: 800, y: 340, label: 'CC', coil: '24VAC', poles: 2 },
    { id: 'CAP', type: 'dcap', x: 1040, y: 350, label: 'CAP 35+5 µF' },
    { id: 'LPS', type: 'rps', x: 1160, y: 350, label: 'LPS', side: 'lo', cut: 50, cutin: 95, refrig: 'RF' },
    { id: 'HPS', type: 'rps', x: 1250, y: 350, label: 'HPS', side: 'hi', cut: 610, cutin: 440, refrig: 'RF' },
    { id: 'CMP', type: 'cmpr', x: 820, y: 640, label: 'CMP compressor', RLA: 11.2, LRA: 58, refrig: 'RF' },
    { id: 'OFM', type: 'psc', x: 1010, y: 640, label: 'OFM condenser fan', FLA: 1.4 },
    { id: 'RF', type: 'refrig', x: 1250, y: 560, label: 'Refrigerant circuit', cmp: 'CMP', ofm: 'OFM', blw: 'BLW', filter: 'FLT' },
  ];
  return { id: 'M', name: 'Split-System Air Conditioner (3-ton)', dwg: 'H-101', comps, wires: W, layout: LAYOUT_M, wireColor: wireColorM, startPB: [], motor: 'CMP', ds: 'DS', runLamp: null,
    runOK: (s) => s.c.CMP.state === 'run' && s.c.OFM.state === 'run' && s.c.OFM.speed >= 1 && s.c.BLW.state === 'run' && s.c.RF.Pd < 560 && s.c.RF.Ps > 70,
    ready: (s) => s.c.TS.mode !== 'COOL' ? ['the thermostat is not back in COOL'] : [], arcPos: [540, 400] };
}
Object.assign(MACHINES, { M: buildMachineM });

/* ===================== MACHINE N: plant air compressor ===================== */
function buildMachineN() {
  const W = [];
  powerSection(W);
  chain(W, '1', 'FU6.2', 'TB.1a', 'M.23'); chain(W, '1', 'TB.1b', 'ES.11');
  chain(W, '2', 'ES.12', 'STOP.1');
  chain(W, '3', 'STOP.2', 'START.3', 'TB.3b'); chain(W, '3', 'TB.3a', 'M.13');
  chain(W, '4', 'START.4', 'TB.4b'); chain(W, '4', 'TB.4b', 'HTS.1'); chain(W, '4', 'TB.4a', 'M.14');
  chain(W, '5', 'HTS.2', 'TB.5b'); chain(W, '5', 'TB.5a', 'OL.95');
  chain(W, '6', 'OL.96', 'M.A1');
  chain(W, '7', 'M.24', 'TB.7a', 'DT.L'); chain(W, '7', 'TB.7b', 'PLG.X1'); chain(W, '7', 'TB.7b', 'PS.1');
  chain(W, '8', 'PS.2', 'SV.1', 'TB.8b'); chain(W, '8', 'TB.8b', 'PLA.X1');
  chain(W, '9', 'DT.OUT', 'TB.9a'); chain(W, '9', 'TB.9b', 'DV.1');
  chain(W, '0', 'CT.X2', 'TB.0a'); chain(W, '0', 'CT.X2', 'M.A2'); chain(W, '0', 'CT.X2', 'DT.N');
  chain(W, '0', 'TB.0b', 'PLG.X2', 'PLA.X2'); chain(W, '0', 'TB.0b', 'SV.2', 'DV.2');
  const comps = powerComps('120VAC').concat([
    { id: 'TB', type: 'tb', x: 60, y: 590, label: '', blocks: ['1', '3', '4', '5', '7', '8', '9', '0', 'T1', 'T2', 'T3'] },
    { id: 'DT', type: 'dtimer', x: 450, y: 585, label: 'DT1' },
    { id: 'GND', type: 'gnd', x: 560, y: 616, label: 'GND' },
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' }, door(0, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, door(1, 0)),
    Object.assign({ id: 'START', type: 'pb', kind: 'NO', legend: 'START', t: ['3', '4'], color: '#2e7d32' }, door(2, 0)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'RUNNING', color: '#00e676', volts: 120 }, door(0, 1)),
    Object.assign({ id: 'PLA', type: 'pilot', legend: 'LOADED', color: '#ffab00', volts: 120 }, door(1, 1)),
    { id: 'ACP', type: 'acomp', x: 1170, y: 575, label: 'AC1 compressor & receiver', motor: 'MTR', sv: 'SV', dv: 'DV' },
    { id: 'HTS', type: 'tsw', x: 975, y: 825, label: 'HTS', src: 'ACP', trip: 225, reset: 190 },
    { id: 'PS', type: 'apsw', x: 1065, y: 815, label: 'PS1', src: 'ACP' },
    { id: 'SV', type: 'sol120', x: 1160, y: 830, label: 'SV unloader', what: '120 VAC unloader / loading solenoid — energized = pump loads' },
    { id: 'DV', type: 'sol120', x: 1250, y: 830, label: 'DV drain', what: '120 VAC receiver drain solenoid — energized = drain open' },
  ]);
  const m = comps.find(c => c.id === 'MTR'); m.label = 'MTR1 Compressor motor'; m.load = 'ACP'; m.x = 960; m.y = 600;
  comps.find(c => c.id === 'OL').k = 2;
  return { id: 'N', name: 'Plant Air Compressor', dwg: 'E-901', comps, wires: W, layout: LAYOUT, wireColor: wireColorA, startPB: ['START'], motor: 'MTR', ds: 'DS', runLamp: 'PLG' };
}
Object.assign(MACHINES, { N: buildMachineN });

/* ===================== MACHINE Q: batch oven (thermal probes) ===================== */
function wireColorQ(n) {
  if (/^(K\+|J\+)$/.test(n)) return '#fbc02d'; if (/^(K-|J-)$/.test(n)) return '#c62828';
  if (/^R[AB]$|^Rb$/.test(n)) return n === 'RA' ? '#c62828' : '#f5f5f5';
  if (/^S[+-]$/.test(n)) return '#1565c0'; if (/^P\d$/.test(n)) return '#6a1b9a';
  if (/^(\dL\d|T\d|H\d)$/.test(n)) return '#1b1b1b';
  return wireColorA(n);
}
function buildMachineQ() {
  const W = [];
  feedAndCT(W);
  for (const i of [1, 2, 3]) {
    chain(W, `2L${i}`, `F${i}.2`, `MF.L${i}`); chain(W, `2L${i}`, `F${i}.2`, `HC.L${i}`);
    chain(W, `3L${i}`, `MF.T${i}`, `OL.L${i}`); chain(W, `T${i}`, `OL.T${i}`, `TB.T${i}a`); chain(W, `T${i}`, `TB.T${i}b`, `MTR.T${i}`);
  }
  chain(W, '4L1', 'HC.T1', 'SSR.L1'); chain(W, '4L2', 'HC.T2', 'SSR.L2');
  chain(W, 'H1', 'SSR.T1', 'TB.H1a'); chain(W, 'H1', 'TB.H1b', 'HTR.U');
  chain(W, 'H2', 'SSR.T2', 'TB.H2a'); chain(W, 'H2', 'TB.H2b', 'HTR.V');
  chain(W, 'H3', 'HC.T3', 'TB.H3a'); chain(W, 'H3', 'TB.H3b', 'HTR.W');
  chain(W, 'P1', 'MTR.P1', 'TB.P1b'); chain(W, 'P1', 'TB.P1a', 'PTR.T1');
  chain(W, 'P2', 'MTR.P2', 'TB.P2b'); chain(W, 'P2', 'TB.P2a', 'PTR.T2');
  chain(W, '1', 'FU6.2', 'TB.1a', 'MF.23'); chain(W, '1', 'FU6.2', 'PTR.A1'); chain(W, '1', 'FU6.2', 'HC.13'); chain(W, '1', 'FU6.2', 'REC.L');
  chain(W, '1', 'TB.1b', 'ES.11'); chain(W, '1', 'TB.1b', 'TCC.L', 'HL.L', 'HL.A');
  chain(W, '2', 'ES.12', 'STOP.1');
  chain(W, '3', 'STOP.2', 'START.3', 'TB.3b'); chain(W, '3', 'TB.3a', 'MF.13');
  chain(W, '4', 'START.4', 'TB.4b'); chain(W, '4', 'TB.4a', 'MF.14', 'OL.95');
  chain(W, '5', 'OL.96', 'PTR.11'); chain(W, '6', 'PTR.14', 'MF.A1');
  chain(W, '7', 'MF.24', 'TB.7a'); chain(W, '7', 'TB.7b', 'AFS.1'); chain(W, '7', 'TB.7b', 'PLG.X1');
  chain(W, '8', 'AFS.2', 'TB.8b'); chain(W, '8', 'TB.8b', 'HL.C');
  chain(W, '9', 'HL.NO', 'TB.9b'); chain(W, '9', 'TB.9a', 'HC.A1');
  chain(W, '10', 'HC.14', 'TB.10a'); chain(W, '10', 'TB.10b', 'PLA.X1');
  chain(W, '11', 'HL.AL', 'PLR.X1');
  chain(W, '0', 'CT.X2', 'TB.0a'); chain(W, '0', 'CT.X2', 'MF.A2', 'HC.A2', 'PTR.A2', 'REC.N');
  chain(W, '0', 'TB.0b', 'PLG.X2', 'PLA.X2', 'PLR.X2', 'TCC.N', 'HL.N');
  chain(W, 'S+', 'TCC.O+', 'TB.S+b'); chain(W, 'S+', 'TB.S+a', 'SSR.+'); chain(W, 'S-', 'TCC.O-', 'TB.S-b'); chain(W, 'S-', 'TB.S-a', 'SSR.-');
  chain(W, 'K+', 'TCK.+', 'TCC.TC+'); chain(W, 'K-', 'TCK.-', 'TCC.TC-');
  chain(W, 'J+', 'HTC.+', 'HL.TC+'); chain(W, 'J-', 'HTC.-', 'HL.TC-');
  chain(W, 'RA', 'RTD.A', 'TB.RAb'); chain(W, 'RA', 'TB.RAa', 'REC.A');
  chain(W, 'RB', 'RTD.B', 'TB.RBb'); chain(W, 'RB', 'TB.RBa', 'REC.B');
  chain(W, 'Rb', 'RTD.b', 'TB.Rbb'); chain(W, 'Rb', 'TB.Rba', 'REC.b');
  const comps = baseComps().filter(c => !['OL', 'MTR'].includes(c.id)).concat([
    { id: 'MF', type: 'contactor', x: 30, y: 330, label: 'MF FAN', coil: '120VAC' },
    { id: 'HC', type: 'contactor', x: 250, y: 330, label: 'HC HEAT', coil: '120VAC' },
    { id: 'OL', type: 'overload', x: 470, y: 330, label: 'OL1', FLA: 3.4, motor: 'MTR', k: 2 },
    { id: 'SSR', type: 'ssr', x: 670, y: 340, label: 'SSR1' },
    { id: 'PTR', type: 'ptcr', x: 800, y: 340, label: 'PTR' },
    { id: 'TB', type: 'tb', x: 30, y: 590, label: '', blocks: ['1', '3', '4', '7', '8', '9', '10', '0', 'S+', 'S-', 'T1', 'T2', 'T3', 'H1', 'H2', 'H3', 'P1', 'P2', 'RA', 'RB', 'Rb'] },
    { id: 'REC', type: 'rec', x: 740, y: 580, label: 'REC1' },
    { id: 'GND', type: 'gnd', x: 420, y: 760, label: 'GND' },
    Object.assign({ id: 'TCC', type: 'tctl', label: 'TIC-1' }, door(0, 0)),
    Object.assign({ id: 'HL', type: 'hlim', label: 'TSHH' }, door(1, 0)),
    Object.assign({ id: 'ES', type: 'pb', kind: 'NC', estop: true, legend: 'E-STOP', t: ['11', '12'], color: '#d50000' }, door(2, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, door(3, 0)),
    Object.assign({ id: 'START', type: 'pb', kind: 'NO', legend: 'START', t: ['3', '4'], color: '#2e7d32' }, door(0, 1)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'FAN RUN', color: '#00e676', volts: 120 }, door(1, 1)),
    Object.assign({ id: 'PLA', type: 'pilot', legend: 'HEAT ON', color: '#ffab00', volts: 120 }, door(2, 1)),
    Object.assign({ id: 'PLR', type: 'pilot', legend: 'HIGH LIMIT', color: '#ff1744', volts: 120 }, door(3, 1)),
    { id: 'OVEN', type: 'oven', x: 1160, y: 575, label: 'Batch oven', fan: 'MTR', heater: 'HTR' },
    { id: 'MTR', type: 'motor', x: 960, y: 690, label: 'MTR1 Circulation fan', hp: 2, FLA: 3.4, ptc: true, load: 'OVEN' },
    { id: 'AFS', type: 'afs', x: 1160, y: 780, label: 'AFS', oven: 'OVEN' },
    { id: 'TCK', type: 'tck', x: 1235, y: 790, label: 'TE-1 (K)', oven: 'OVEN' },
    { id: 'HTC', type: 'tc', x: 1305, y: 790, label: 'TE-2 (J)', press: 'OVEN' },
    { id: 'RTD', type: 'rtd3', x: 1370, y: 790, label: 'TE-3 RTD', oven: 'OVEN' },
    { id: 'HTR', type: 'heater3', x: 1180, y: 860, label: 'HTR 6 kW', oven: 'OVEN' },
  ]);
  comps.filter(c => /^F[123]$/.test(c.id)).forEach(c => { c.rating = '30A'; });
  return { id: 'Q', name: 'Batch Oven — Temperature Control', dwg: 'E-1001', comps, wires: W, layout: LAYOUT, wireColor: wireColorQ, startPB: ['START'], motor: 'MTR', ds: 'DS', runLamp: 'PLG',
    runOK: (s) => s.c.MTR.state === 'run' && s.c.HC.on && Math.abs(s.c.OVEN.T - 200) < 8 && Math.abs(s.c.TCC.pv - s.c.OVEN.T) < 6,
    ready: (s) => s.c.HL.trip ? ['the high-limit is still tripped (press its RESET)'] : [] };
}
Object.assign(MACHINES, { Q: buildMachineQ });

/* ===================== MACHINE O: standby generator + ATS ===================== */
const LAYOUT_O = {
  areas: [
    { x: 20, y: 20, w: 900, h: 900, label: 'ELECTRICAL ROOM — SERVICE & AUTOMATIC TRANSFER SWITCH', kind: 'panel' },
    { x: 950, y: 20, w: 530, h: 520, label: 'GENERATOR ENCLOSURE (outside)', kind: 'station' },
    { x: 950, y: 560, w: 530, h: 360, label: 'CRITICAL LOAD — EXHAUST FAN', kind: 'field' },
  ],
  ducts: [{ x: 30, y: 38, w: 880, h: 24 }, { x: 30, y: 280, w: 880, h: 26 }, { x: 30, y: 704, w: 880, h: 26 }],
  notes: [{ x: 125, y: 33, text: '▼ 480 V 3Φ utility service (always live)' }],
};
function buildMachineO() {
  const W = [];
  feedAndCT(W);
  for (const i of [1, 2, 3]) {
    chain(W, `2L${i}`, `F${i}.2`, `ATS.N${i}`);
    chain(W, `GL${i}`, `GEN.G${i}`, `GCB.L${i}`); chain(W, `EL${i}`, `GCB.T${i}`, `ATS.E${i}`);
    chain(W, `T${i}`, `ATS.T${i}`, `TB.T${i}a`); chain(W, `T${i}`, `TB.T${i}b`, `MTR.T${i}`);
  }
  chain(W, '1', 'FU6.2', 'TB.1a'); chain(W, '1', 'TB.1b', 'CHG.L'); chain(W, '1', 'TB.1b', 'BH.1');
  chain(W, '0', 'CT.X2', 'TB.0a'); chain(W, '0', 'TB.0b', 'CHG.N'); chain(W, '0', 'TB.0b', 'BH.2');
  chain(W, 'RS1', 'ATS.S1', 'TB.RS1a'); chain(W, 'RS1', 'TB.RS1b', 'GEN.S1');
  chain(W, 'RS2', 'ATS.S2', 'TB.RS2a'); chain(W, 'RS2', 'TB.RS2b', 'GEN.S2');
  chain(W, 'B+', 'BAT.+', 'GEN.B+'); chain(W, 'B+', 'BAT.+', 'CHG.+');
  chain(W, 'B-', 'BAT.-', 'GEN.B-'); chain(W, 'B-', 'BAT.-', 'CHG.-');
  const comps = baseComps().filter(c => !['OL', 'MTR'].includes(c.id)).concat([
    { id: 'ATS', type: 'ats', x: 60, y: 330, label: 'ATS-1  600 A', gen: 'GEN' },
    { id: 'TB', type: 'tb', x: 380, y: 590, label: '', blocks: ['1', '0', 'RS1', 'RS2', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 650, y: 616, label: 'GND' },
    { id: 'GEN', type: 'gen', x: 1000, y: 50, label: 'GEN-1', heater: 'BH' },
    { id: 'BAT', type: 'bat', x: 990, y: 330, label: 'BAT 12 V', chg: 'CHG', gen: 'GEN' },
    { id: 'CHG', type: 'chg', x: 1100, y: 310, label: 'CHG-1' },
    { id: 'BH', type: 'bheat', x: 1220, y: 340, label: 'Block heater' },
    { id: 'GCB', type: 'brk3', x: 1340, y: 300, label: 'GEN CB' },
    { id: 'MTR', type: 'motor', x: 985, y: 700, label: 'MTR1 Exhaust fan', hp: 5, FLA: 7.6, load: 'FAN' },
    { id: 'FAN', type: 'fan', x: 1240, y: 640, label: 'Critical exhaust fan', motor: 'MTR' },
  ]);
  comps.filter(c => /^F[123]$/.test(c.id)).forEach(c => { c.label = c.id + ' svc'; });
  return { id: 'O', name: 'Standby Generator & Automatic Transfer Switch', dwg: 'E-1101', comps, wires: W, layout: LAYOUT_O, wireColor: wireColorA, startPB: [], motor: 'MTR', ds: 'DS',
    runOK: (s) => s.c.ATS.pos === 'E' && s.c.MTR.state === 'run' && s.c.MTR.dir > 0 && s.c.GEN.running,
    ready: (s) => [s.c.GEN.mode !== 'AUTO' && 'the generator control switch is not in AUTO', s.c.GEN.alarm && 'the generator alarm is not reset', !s.c.GCB.on && 'the generator breaker is OFF', s.c.ATS.test && 'the ATS is still in TEST', s.c.ATS.pos !== 'N' && 'the ATS is not back on NORMAL', s.c.ATS.f.inhibit && 'ATS transfer inhibit is ON'].filter(Boolean),
    second: (s) => s.c.GEN.mode !== 'OFF' ? `the generator is in ${s.c.GEN.mode} and can start on its own — put its control switch in OFF and tag it (second source)` : null,
    prelock: (s) => { s.c.GEN.mode = 'OFF'; } };
}
Object.assign(MACHINES, { O: buildMachineO });

/* ===================== MACHINE P: networked conveyor (EtherNet/IP) ===================== */
const PROGRAM_P = [
  { cmt: 'Run latch: START (remote I/O I0.0) seals in; STOP (I0.1, NC) and no Fault required', logic: ser(par(no('I0.0'), no('Run')), no('I0.1'), nc('Fault')), out: { t: 'coil', tag: 'Run' } },
  { cmt: 'Drive run command over EtherNet/IP: running and no carton blocking the photo-eye (I0.3)', logic: ser(no('Run'), nc('I0.3')), out: { t: 'coil', tag: 'DRV' } },
  { cmt: 'Connection watchdog: remote I/O or drive connection lost for 1 s', logic: no('ConnFault'), out: { t: 'ton', tag: 'T1', pre: 1.0 } },
  { cmt: 'Fault latch, cleared by RESET (I0.2)', logic: ser(par(no('T1.DN'), no('Fault')), nc('I0.2')), out: { t: 'coil', tag: 'Fault' } },
  { cmt: 'RUN lamp (remote I/O Q0.0)', logic: no('Run'), out: { t: 'coil', tag: 'Q0.0' } },
  { cmt: 'FAULT lamp (remote I/O Q0.1)', logic: no('Fault'), out: { t: 'coil', tag: 'Q0.1' } },
];
const TAGS_P = { 'I0.0': 'START (RIO)', 'I0.1': 'STOP (RIO, NC)', 'I0.2': 'RESET (RIO)', 'I0.3': 'Photo-eye PE1 (RIO)', 'Q0.0': 'RUN lamp (RIO)', 'Q0.1': 'FAULT lamp (RIO)', DRV: 'Drive run (network)', ConnFault: 'I/O connection fault', T1: 'conn. watchdog', Run: 'internal', Fault: 'internal' };
const LAYOUT_P = {
  areas: [
    { x: 20, y: 20, w: 900, h: 900, label: 'CONTROL PANEL (door open)', kind: 'panel' },
    { x: 950, y: 20, w: 530, h: 520, label: 'OPERATOR DOOR — HMI & PUSHBUTTONS', kind: 'station' },
    { x: 950, y: 560, w: 530, h: 360, label: 'ON THE MACHINE — REMOTE I/O & CONVEYOR', kind: 'field' },
  ],
  ducts: [{ x: 30, y: 38, w: 880, h: 24 }, { x: 30, y: 280, w: 880, h: 26 }, { x: 30, y: 704, w: 880, h: 26 }],
  notes: [{ x: 125, y: 33, text: '▼ 480 V 3Φ feed from MCC (always live)' }, { x: 380, y: 680, text: 'blue cords = Ethernet' }],
};
function wireColorP(n) { if (/^1[012]\d$/.test(n) || n === '100' || n === '101') return '#1565c0'; if (n === '0V') return '#90caf9'; return wireColorA(n); }
function buildMachineP() {
  const W = [];
  feedAndCT(W);
  for (const i of [1, 2, 3]) { chain(W, `2L${i}`, `F${i}.2`, `VFD.L${i}`); chain(W, `T${i}`, `VFD.T${i}`, `TB.T${i}a`); chain(W, `T${i}`, `TB.T${i}b`, `MTR.T${i}`); }
  chain(W, '1', 'FU6.2', 'PSU.L'); chain(W, '0', 'CT.X2', 'PSU.N');
  chain(W, '100', 'PSU.+V', 'PLC.+24', 'SW.+24'); chain(W, '100', 'PSU.+V', 'FU10.1'); chain(W, '100', 'PSU.+V', 'TB.100a'); chain(W, '100', 'TB.100b', 'HMI.+24');
  chain(W, '101', 'FU10.2', 'TB.101a'); chain(W, '101', 'TB.101b', 'RIO.+24', 'RIO.L+'); chain(W, '101', 'TB.101b', 'START.3', 'STOP.1', 'RESET.3'); chain(W, '101', 'RIO.+24', 'PE.BN');
  chain(W, '0V', 'PSU.-V', 'PLC.0V', 'SW.0V'); chain(W, '0V', 'PSU.-V', 'GND.G2'); chain(W, '0V', 'PSU.-V', 'TB.0Va');
  chain(W, '0V', 'TB.0Vb', 'HMI.0V'); chain(W, '0V', 'TB.0Vb', 'PLG.X2', 'PLR.X2'); chain(W, '0V', 'TB.0Vb', 'RIO.0V', 'PE.BU');
  chain(W, '110', 'START.4', 'RIO.I0'); chain(W, '111', 'STOP.2', 'RIO.I1'); chain(W, '112', 'RESET.4', 'RIO.I2'); chain(W, '113', 'PE.BK', 'RIO.I3');
  chain(W, '120', 'RIO.Q0', 'PLG.X1'); chain(W, '121', 'RIO.Q1', 'PLR.X1');
  const swp = (i) => [40 + 26 + (i - 1) * 32, 560 + 16];
  const comps = baseComps().filter(c => !['OL', 'MTR'].includes(c.id)).concat([
    { id: 'VFD', type: 'vfdn', x: 40, y: 330, label: 'VFD1', ip: NET.vfdIP },
    { id: 'PSU', type: 'psu', x: 300, y: 330, label: 'PS1' },
    { id: 'FU10', type: 'fuse', x: 440, y: 345, label: 'FU10', rating: '2A', small: true },
    { id: 'PLC', type: 'cpu', x: 500, y: 330, label: 'PLC1', ip: NET.plcIP, program: PROGRAM_P },
    { id: 'SW', type: 'esw', x: 40, y: 560, label: 'SW1', offPort: 3 },
    { id: 'TB', type: 'tb', x: 400, y: 590, label: '', blocks: ['100', '101', '0V', 'T1', 'T2', 'T3'] },
    { id: 'GND', type: 'gnd', x: 640, y: 760, label: 'GND' },
    { id: 'CB1', type: 'ecab', x: 340, y: 500, label: 'CB1', dev: 'PLC', port: 1, len: 3, from: [664, 470], to: swp(1) },
    { id: 'CB2', type: 'ecab', x: 120, y: 510, label: 'CB2', dev: 'VFD', port: 2, altPort: 6, len: 2, from: [204, 452], to: swp(2) },
    { id: 'CB3', type: 'ecab', x: 720, y: 760, label: 'CB3', dev: 'RIO', port: 3, len: 38, from: swp(3), to: [1184, 722] },
    { id: 'CB4', type: 'ecab', x: 760, y: 250, label: 'CB4', dev: 'HMI', port: 4, len: 6, from: swp(4), to: [1370, 192] },
    { id: 'LOOP', type: 'ecab', x: 255, y: 650, label: 'spare', loop: true, from: swp(7), to: swp(8) },
    Object.assign({ id: 'START', type: 'pb', kind: 'NO', legend: 'START', t: ['3', '4'], color: '#2e7d32' }, door(0, 0)),
    Object.assign({ id: 'STOP', type: 'pb', kind: 'NC', legend: 'STOP', t: ['1', '2'], color: '#d32f2f' }, door(1, 0)),
    { id: 'HMI', type: 'hmi', x: 1260, y: 40, label: 'HMI-1', ip: NET.hmiIP },
    Object.assign({ id: 'RESET', type: 'pb', kind: 'NO', legend: 'RESET', t: ['3', '4'], color: '#1565c0' }, door(0, 1)),
    Object.assign({ id: 'PLG', type: 'pilot', legend: 'RUNNING', color: '#00e676', volts: 24 }, door(1, 1)),
    Object.assign({ id: 'PLR', type: 'pilot', legend: 'FAULT', color: '#ff1744', volts: 24 }, door(2, 1)),
    { id: 'RIO', type: 'rio', x: 1000, y: 600, label: 'RIO-1', ip: NET.rioIP, badIP: '192.168.1.30' },
    { id: 'PE', type: 'sensor', x: 1300, y: 830, label: 'PE1', beam: 60 },
    { id: 'MTR', type: 'motor', x: 1260, y: 610, label: 'MTR1 Conveyor', hp: 3, FLA: 4.8, vfd: true },
  ]);
  return { id: 'P', name: 'Packaging Conveyor — EtherNet/IP Network', dwg: 'E-1201', comps, wires: W, layout: LAYOUT_P, wireColor: wireColorP, startPB: ['START'], motor: 'MTR', ds: 'DS', runLamp: 'PLG', tags: TAGS_P, net: true,
    runOK: (s) => s.c.MTR.state === 'run' && s.net && s.net.rio === 'ok' && s.net.vfd === 'ok' && s.net.hmi === 'ok',
    ready: (s) => s.c.PLC.tags && s.c.PLC.tags.Fault ? ['the PLC fault is latched (press RESET)'] : [] };
}
Object.assign(MACHINES, { P: buildMachineP });
