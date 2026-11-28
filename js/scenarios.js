'use strict';
const LEVELS = [
  { id: 'beginner', name: 'Beginner', color: '#43a047', blurb: 'One simple fault in a hard-wired 120 V control circuit. Live-voltage prints are available and hints are cheap.', livePrints: 'free', hintCost: 40 },
  { id: 'intermediate', name: 'Intermediate', color: '#1e88e5', blurb: 'Control-circuit faults that need systematic voltage tracing: contacts, wiring, seal-in circuits.', livePrints: 'penalty', hintCost: 75 },
  { id: 'advanced', name: 'Advanced', color: '#fb8c00', blurb: '3-phase power circuit and transformer faults. Clamp meter, ohm checks and LOTO discipline matter.', livePrints: 'off', hintCost: 100 },
  { id: 'expert', name: 'Expert', color: '#e53935', blurb: 'PLC-controlled conveyor: 24 VDC I/O, sensors, output modules and program logic. Go online and read the I/O.', livePrints: 'off', hintCost: 100 },
];

const SCENARIOS = [
  /* ---------------- BEGINNER ---------------- */
  {
    id: 'b1', level: 'beginner', machine: 'A', title: 'Dead control station',
    wo: 'Operator: "Conveyor 1 stopped by itself. Nothing on the control station lights up — even the white POWER ON light is out. The disconnect is ON."',
    setup(s) { s.c.FU6.f.blown = true; },
    hints: [
      'The POWER ON light is wired straight across the 120 V control circuit (wire 1 to wire 0). If it is out, suspect control power before anything else.',
      'Follow the control power path on the print: transformer secondary X1 → FU6 → wire 1. Measure X1 to X2 first, then each side of FU6 to X2/ground.',
      'If you have 120 V on the line side of FU6 but 0 V on the load side, the fuse is open. Lock out, then verify it with the ohmmeter before replacing it.',
    ],
    explain: 'FU6, the control transformer secondary fuse, was blown. The transformer made 120 V at X1, but nothing passed FU6, so wire 1 was dead: no pilot lights, no coil. A pro measures across the transformer secondary (X1–X2 = 120 V), then from each side of FU6 to X2 — 120 V in, 0 V out = open fuse. In real life, also ask WHY it blew (a shorted coil or pinched wire) before you power back up.',
  },
  {
    id: 'b2', level: 'beginner', machine: 'A', title: 'Overload light on',
    wo: 'Operator: "The conveyor jammed up and then the motor quit. Now the amber OVERLOAD light is on and START does nothing."',
    setup(s) { s.c.OL.tripped = true; s.c.OL.heat = 1; s.c.CONV.f.jam = true; },
    hints: [
      'The amber light is fed through the overload relay\'s 97-98 contact — it is telling you OL1 has tripped. Inspect the overload relay.',
      'An overload trips because the motor drew too much current. Resetting it without fixing the cause will just trip it again. Go look at the conveyor.',
      'Lock out the disconnect before reaching into the conveyor. Clear the jam, remove your lock, reset OL1 and test-run. A clamp meter on T1/T2/T3 should read near 6.5 A when running normally.',
    ],
    explain: 'A carton jammed the belt, the motor stalled and drew locked-rotor current (around 50 A), and OL1 did its job and tripped, opening 95-96 in the coil circuit. The fix is two parts: clear the mechanical cause (under LOTO!) and reset the overload. Simply resetting and restarting a jammed motor will trip again — and repeated stalls overheat the motor windings.',
  },
  {
    id: 'b3', level: 'beginner', machine: 'A', title: 'Runs, but no RUNNING light',
    wo: 'Operator: "The conveyor starts and runs fine, but the green RUNNING light never comes on. Supervisor wants it fixed — it\'s a safety indicator."',
    setup(s) { s.c.PLG.f.burned = true; },
    hints: [
      'Start the conveyor and watch it — the motor runs, so the coil circuit is fine. Only rung 2 of the print (M1 23-24 → wire 6 → green light) is in question.',
      'With the conveyor running, measure across the green lamp\'s X1 and X2 terminals on the operator station.',
      '120 V across a lamp that is dark = the lamp is bad. 0 V across it would point back toward the M1 23-24 aux contact or wire 6.',
    ],
    explain: 'The green lamp module failed open. With the motor running, there was 120 V across PLG X1–X2 but it stayed dark. When you measure full voltage across a load and it doesn\'t work, the load itself is bad (or its connections). Replacing the lamp module fixed it.',
  },
  /* ---------------- INTERMEDIATE ---------------- */
  {
    id: 'i1', level: 'intermediate', machine: 'A', title: 'Only runs while holding START',
    wo: 'Operator: "Conveyor runs as long as I hold the START button. The second I let go, it stops. It worked fine yesterday."',
    setup(s) { s.c.M.f.aux13 = true; },
    hints: [
      'In a 3-wire control circuit, something has to keep the coil energized after you release START. Look at the print: what is wired in parallel with the START button?',
      'The M1 13-14 auxiliary contact "seals in" around START. While holding START, measure from M1-13 to ground and M1-14 to ground.',
      'Release START: you should see 120 V on wire 3 (M1-13) but 0 V on wire 4 (M1-14) if the aux contact is not closing even though the contactor pulled in.',
    ],
    explain: 'The M1 13-14 auxiliary (seal-in / holding) contact was not closing. START energized the coil, but once released there was no parallel path to keep wire 4 energized. With the contactor pulled in, M1-13 had 120 V to ground but M1-14 had 0 V (only START was feeding it). Measuring ACROSS 13-14 with M1 pulled in showed 120 V instead of ~0 V — an open contact. The contactor (or its aux block) needed replacement.',
  },
  {
    id: 'i2', level: 'intermediate', machine: 'A', title: 'START does nothing',
    wo: 'Operator: "POWER ON light is on but pushing START does nothing at all. The motor doesn\'t even try. No overload light."',
    setup(s) { s.c.STOP.f.open = true; },
    hints: [
      'Control power is good (white light is on) and the OL is not tripped. Trace rung 1 from left to right: E-STOP → STOP → START → OL 95-96 → coil.',
      'Hold START and "walk" your red probe along the rung with the black probe on ground or wire 0. Find where the 120 V disappears.',
      'Voltage on one side of a closed (NC) contact but not the other means that contact is open. Check STOP 1 and STOP 2 on the operator station.',
    ],
    explain: 'The STOP button\'s normally-closed contact block failed open. Wire 2 (STOP-1) had 120 V but wire 3 (STOP-2) had none, so START had nothing to pass to the coil. The "voltage drop" method: with power on, measuring ACROSS a closed contact should read ~0 V; reading full voltage across a contact that should be closed means it is open. Replacing the contact block fixed it.',
  },
  {
    id: 'i3', level: 'intermediate', machine: 'A', title: 'Contactor won\'t pull in',
    wo: 'Maintenance tech on night shift: "Changed nothing, but now the starter won\'t pull in. I checked the E-stop and the overload. Can you take a look?"',
    setup(s) { s.loose.add('M.A1'); },
    hints: [
      'Hold START and measure directly across the coil terminals M1 A1 and A2. Then measure from wire 5 at OL1-96 to ground.',
      'If the overload output (96) has 120 V but A1 on the contactor has none, the problem is between them — wire 5.',
      'Lock out and do a "tug test" on the wire 5 terminations (hand tool → click the terminal). Re-terminate a loose connection.',
    ],
    explain: 'Wire 5 was loose at M1 terminal A1 — the screw had backed out and the wire was only resting in the terminal. 120 V was present at OL1-96 but not at M1-A1. Vibration and thermal cycling loosen terminations; a tug test on every connection you touch is good practice. Re-terminating and torquing the screw fixed it.',
  },
  {
    id: 'i4', level: 'intermediate', machine: 'A', title: 'Dead after E-stop test',
    wo: 'Safety coordinator: "We did our monthly E-stop test. After pulling the E-stop back out, the conveyor won\'t restart. The POWER ON light is on."',
    setup(s) { s.c.ES.f.open = true; },
    hints: [
      'Check first that the E-stop really is pulled out (inspect it). Then trace rung 1 from wire 1.',
      'Measure ES terminals 11 and 12 to ground. Then STOP terminal 1.',
      '120 V on ES-11 and 0 V on ES-12 with the mushroom pulled out = the E-stop contact block isn\'t closing.',
    ],
    explain: 'The E-stop\'s NC contact block was damaged (the block was knocked loose from the operator during the test, so it never re-closed). Wire 1 at ES-11 had 120 V, ES-12/wire 2 had 0 V. E-stop contact blocks are safety-critical: replace them with the correct, positively-driven (direct opening) type.',
  },
  /* ---------------- ADVANCED ---------------- */
  {
    id: 'a1', level: 'advanced', machine: 'A', title: 'Motor hums, then trips',
    wo: 'Operator: "When I hit START the starter clunks in and the motor makes a loud hum but doesn\'t turn. After a few seconds it shuts off and the OVERLOAD light comes on."',
    setup(s) { s.c.F3.f.blown = true; },
    hints: [
      'A motor that hums but won\'t turn is often single-phasing — it is missing one of its three phases. A clamp meter on T1, T2 and T3 during a start attempt tells you a lot.',
      'Find the missing phase: measure phase-to-phase (L1-L2, L2-L3, L1-L3) at each stage: disconnect load side, fuse load side, contactor load side, motor terminals.',
      'Voltage on the line side of a power fuse but not on its load side = blown fuse. Remember, replacing a fuse requires LOTO, and verify zero energy first.',
    ],
    explain: 'Power fuse F3 was blown, so the motor only got L1 and L2 — single-phasing. A 3-phase motor cannot start on one phase; it draws locked-rotor current on the two remaining legs (~45 A, clamp reading 0 A on T3) and the overload trips. Because CT1 is fed from L1-L2, control power was unaffected, which makes this fault confusing. Measure line-to-line at every point down the power path to find where the phase is lost.',
  },
  {
    id: 'a2', level: 'advanced', machine: 'A', title: 'Hums with good fuses',
    wo: 'Previous shift: "Motor hums and trips on overload. We replaced all three power fuses (they all checked good anyway). Still does it."',
    setup(s) { s.c.M.f.pole2 = true; },
    hints: [
      'Same symptom as single-phasing — and the fuses really are good. Keep following the power path further toward the motor.',
      'Hold START (contactor pulled in) and measure across each main contact: L1-T1, L2-T2, L3-T3. A closed contact should show near 0 V across it.',
      'A closed contact with ~277 V or more across it is open (burned). Also compare T1-T2, T2-T3, T1-T3 on the load side.',
    ],
    explain: 'M1\'s L2-T2 main contact was burned open. With the contactor pulled in, measuring across L2-T2 showed voltage instead of ~0 V, and the clamp meter showed 0 A on T2. Pitted/burned contacts are common on contactors that see a lot of starts or that have been opened under heavy load. Replacing the contactor (or its contact kit) cures it.',
  },
  {
    id: 'a3', level: 'advanced', machine: 'A', title: 'New fuses, still hums',
    wo: 'Supervisor: "Motor is humming and tripping the overload. We have voltage on all three phases right at the motor junction box. What now?"',
    setup(s) { s.c.MTR.f.open1 = true; },
    hints: [
      'If all three phases really are present at the motor terminals during a start attempt, the problem is likely in the motor itself.',
      'Clamp T1, T2 and T3 during a start attempt. One lead with 0 A while voltage is present on it points to an open winding.',
      'Lock out, then measure winding resistance phase-to-phase at the motor: T1-T2, T2-T3, T1-T3. They should all be equal (a few ohms).',
    ],
    explain: 'The motor\'s T1 winding was open. Voltage was present at all three leads, but T1 carried 0 A. With power locked out, T1-T2 and T1-T3 read OL (open) while T2-T3 read about 2 Ω. Balanced resistance readings are the quick health check for a 3-phase motor; one high or open reading means the motor needs rewinding or replacing.',
  },
  {
    id: 'a4', level: 'advanced', machine: 'A', title: 'No control power, FU6 good',
    wo: 'Operator: "Everything is dead on the control station. Somebody already put in a new FU6, didn\'t help."',
    setup(s) { s.c.FU5.f.blown = true; },
    hints: [
      'Measure the transformer secondary X1-X2. If there is no 120 V, go to the primary side.',
      'Measure H1-H2 (should be 480 V). Then measure across each primary fuse holder — line side to line side, load side to load side.',
      'FU4 and FU5 are the primary fuses. Measure FU4-1 to FU5-1 (should be 480 V) and FU4-2 to FU5-2. Then check each fuse with power locked out.',
    ],
    explain: 'Primary fuse FU5 was blown, so CT1 only had one side of its 480 V primary. The secondary produced nothing, so replacing FU6 didn\'t help. Work from the source: disconnect → power fuses → primary fuses → transformer → secondary fuse. Measuring FU4-1 to FU5-1 (480 V) and FU4-2 to FU5-2 (0 V) pinpoints the primary fuses.',
  },
  {
    id: 'a5', level: 'advanced', machine: 'A', title: 'Coil gets voltage, won\'t pull in',
    wo: 'Operator: "Pushing START does nothing. No hum, no clunk. POWER ON light is on, no overload light."',
    setup(s) { s.c.M.f.coilOpen = true; },
    hints: [
      'Hold START and measure directly across the M1 coil terminals A1-A2.',
      '120 V across the coil but no pull-in? The coil is the suspect. Lock out and measure coil resistance.',
      'A healthy 120 V coil reads tens of ohms on an ohmmeter. OL (open) means the coil is burned open.',
    ],
    explain: 'M1\'s coil was open (burned out). With START held, there was full 120 V across A1-A2 yet the contactor didn\'t move. With power locked out, the coil read OL instead of ~46 Ω. Voltage present at a load that doesn\'t operate → check the load. Replacing the contactor (or coil) fixed it.',
  },
  /* ---------------- EXPERT (PLC) ---------------- */
  {
    id: 'e1', level: 'expert', machine: 'B', title: 'Green light, no motion',
    wo: 'Operator: "I push START, the green RUNNING light comes on, but the conveyor never moves. There\'s no carton at the end. No fault light."',
    setup(s) { s.c.PE.f.dirty = true; },
    hints: [
      'The green light is driven by the PLC\'s Run bit, so the PLC thinks it is running. Go online (PLC laptop tab) and look at the rung that drives Q0.0.',
      'Q0.0 needs Run, NOT I0.3 (photo-eye blocked), and I0.5 (OL ok). Which condition is false? Compare the PLC input LED to the real world.',
      'If I0.3 is ON with nothing in front of the sensor, go look at the sensor itself — its yellow output LED tells you what it thinks it sees.',
    ],
    explain: 'The discharge photo-eye PE1 had a lens caked with cardboard dust, so it saw a "carton" all the time. I0.3 stayed ON and the program (correctly) refused to run the motor. Nothing electrical was broken — the PLC program and I/O LEDs led you straight to the sensor. Cleaning and re-aligning the lens fixed it.',
  },
  {
    id: 'e2', level: 'expert', machine: 'B', title: 'PLC says ON, nothing happens',
    wo: 'Operator: "Hit START. Nothing — not even the green light. A few seconds later still nothing. Somebody says the PLC output lights come on."',
    setup(s) { s.c.FU8.f.blown = true; },
    hints: [
      'If the PLC output LEDs come on, the program is commanding the outputs. The question is whether the output terminals actually have 24 V.',
      'Measure PLC L+ to 0V. The outputs can only source what is supplied to L+. Trace L+ back on the print: FU8 → wire 110 → E-STOP → wire 111.',
      'Check both sides of FU8 to 0V. 24 V in and 0 V out = blown fuse.',
    ],
    explain: 'FU8 (the output-supply fuse) was blown, so PLC L+ had no 24 V and every output was dead even though the output LEDs were lit. Remember: an output LED only shows what the program is commanding, not that voltage actually reached the terminal. Measure it.',
  },
  {
    id: 'e3', level: 'expert', machine: 'B', title: 'Fault light after 3 seconds',
    wo: 'Operator: "Green light comes on when I hit START but the conveyor never moves. About 3 seconds later the red FAULT light comes on and green goes out."',
    setup(s) { s.c.PLC.f.outDead0 = true; },
    hints: [
      'The FAULT comes from the feedback watchdog: the motor was commanded (Q0.0) but M1\'s aux feedback (I0.4) never arrived. So why didn\'t M1 pull in?',
      'Press START and quickly measure PLC Q0 to 0V while the Q0.0 LED is on. Also measure L+ to 0V.',
      'L+ has 24 V, the Q0.0 LED is on, but Q0 terminal is 0 V → the PLC output channel itself has failed.',
    ],
    explain: 'The PLC\'s Q0.0 output transistor failed open. The program set Q0.0 (LED on), L+ had 24 V, but the Q0 terminal stayed at 0 V. The watchdog timer saw no M1 feedback after 3 s and latched a fault. The fix in the field is to replace the output module/CPU (or move the output to a spare channel and update the program).',
  },
  {
    id: 'e4', level: 'expert', machine: 'B', title: 'START button ignored',
    wo: 'Operator: "Nothing happens when I hit START. No lights. The e-stop is pulled out. I pressed RESET too."',
    setup(s) { s.loose.add('PLC.I1'); },
    hints: [
      'Go online. For the Run rung to latch, I0.0 must pulse ON and I0.1 (STOP, wired NC) must be ON. Look at the input LEDs while pressing START.',
      'I0.1 should be ON whenever STOP is not pressed. If it\'s off, trace wire 121 from STOP-2 on the operator station to TB1-121 to PLC I1, measuring to 0V.',
      '24 V at TB1-121 but 0 V at the PLC I1 terminal means a bad connection between them. Lock out and tug-test the terminations.',
    ],
    explain: 'Wire 121 was loose at the PLC I1 terminal. The STOP circuit is wired NC so the PLC sees I0.1 ON when STOP is healthy — that\'s fail-safe: a broken wire acts like STOP being pressed. 24 V was present at TB1-121 but not at PLC I1. Re-terminating the wire fixed it.',
  },
  {
    id: 'e5', level: 'expert', machine: 'B', title: 'Runs 3 seconds then faults',
    wo: 'Operator: "Conveyor starts and runs, but after about 3 seconds it stops and the red FAULT light comes on. Reset, start, same thing."',
    setup(s) { s.c.M.f.aux13 = true; },
    hints: [
      'The motor runs, so the output and contactor main contacts work. What does the program do at 3 seconds? Look at T1 and the Fault rung online.',
      'Watch I0.4 (M1 aux feedback) while the motor is running. It should come on when M1 pulls in.',
      'With M1 pulled in, measure M1-13 and M1-14 to 0V. 24 V on 13 and 0 V on 14 → the aux contact isn\'t closing.',
    ],
    explain: 'M1\'s 13-14 auxiliary contact (the run feedback to I0.4) wasn\'t closing. The motor actually ran, but the PLC never got confirmation, so the 3-second watchdog timer faulted the system. This is a classic "the machine works but the PLC thinks it doesn\'t" problem. Replacing the contactor/aux block fixed it.',
  },
  {
    id: 'e6', level: 'expert', machine: 'B', title: 'Everything dark',
    wo: 'Operator: "Conveyor 2 is dead. No lights at all on the station. The disconnect handle is ON."',
    setup(s) { s.c.PSU.f.dead = true; },
    hints: [
      'Open the panel and look at the PLC LEDs and the power supply DC OK LED.',
      'Measure the power supply input L-N (should be 120 VAC), then its output +V to -V (should be 24 VDC). Mind your meter mode!',
      '120 VAC in and 0 VDC out on the supply = failed power supply.',
    ],
    explain: 'Power supply PS1 had failed: 120 VAC on its input, 0 VDC on its output, DC OK LED off. With no 24 V, the PLC, sensors and lights were all dead. Check that you are on the right meter setting — measuring a DC supply on VAC (or vice versa) can fool you.',
  },
  {
    id: 'e7', level: 'expert', machine: 'B', title: 'Contactor coil, PLC output fine',
    wo: 'Operator: "Hit START, green light on, conveyor doesn\'t move, then FAULT after a few seconds."',
    setup(s) { s.c.M.f.coilOpen = true; },
    hints: [
      'Same symptom as a failed PLC output — so prove it. Press START and measure PLC Q0 to 0V while Q0.0 is on.',
      'If Q0 has 24 V, follow wire 130 to M1-A1 and measure A1 to A2 on the contactor.',
      '24 V across A1-A2 and the contactor doesn\'t pull in → the coil. Lock out and check coil resistance (a 24 VDC coil reads ~48 Ω).',
    ],
    explain: 'M1\'s 24 VDC coil was open. The PLC output was fine (24 V at Q0 and across A1-A2), but the coil read OL on the ohmmeter. Don\'t condemn an expensive PLC until you\'ve measured: an output LED + voltage at the terminal means the PLC did its job.',
  },
];

if (typeof module !== 'undefined') module.exports = { SCENARIOS, LEVELS };
