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
