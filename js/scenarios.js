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

/* ===================== Additional scenarios ===================== */
SCENARIOS.push(
  /* ---------------- BEGINNER ---------------- */
  {
    id: 'b4', level: 'beginner', machine: 'A', title: 'POWER ON light out',
    wo: 'Operator: "The conveyor runs fine, but the white POWER ON light is dark. Is the panel even on?"',
    setup(s) { s.c.PLW.f.burned = true; },
    hints: [
      'The machine runs, so control power must be good. Rung 4 on the print shows the POWER ON light wired straight from wire 1 to wire 0.',
      'Measure across the POWER ON light: X1 to X2 on the operator station.',
      '120 V across the lamp and it stays dark = bad lamp. Lock out before replacing it.',
    ],
    explain: 'The POWER ON lamp module failed. There was 120 V across PLW X1–X2, but it stayed dark. The motor running told you control power was fine, so only the lamp and its two wires were in question. Full voltage across a dead load = bad load.',
  },
  {
    id: 'b5', level: 'beginner', machine: 'A', title: 'Overload tripped, no amber light',
    wo: 'Operator: "The conveyor stopped and won\'t restart. Nobody knows why — no lights except POWER ON."',
    setup(s) { s.c.OL.tripped = true; s.c.OL.heat = 0.9; s.c.PLA.f.burned = true; },
    hints: [
      'Open the panel and look at each device. Does anything show a flag or indicator?',
      'OL1 is tripped. That should have turned on the amber OVERLOAD light through OL1 97-98. Why didn\'t it?',
      'Measure across the amber lamp X1–X2 while OL1 is tripped. Then reset OL1 (once it cools), lock out, and fix the lamp.',
    ],
    explain: 'Two things: OL1 had tripped (and needed a reset), and the amber OVERLOAD lamp was burned out, so the operator had no clue why the machine stopped. With OL1 tripped there was 120 V across the amber lamp but it was dark. Indicator lights are diagnostic tools — fix them, or the next person loses time too.',
  },
  {
    id: 'b6', level: 'beginner', machine: 'A', title: 'Won\'t start after lunch',
    wo: 'Operator: "Came back from lunch and the conveyor won\'t start. POWER ON light is on. I didn\'t touch anything."',
    setup(s) { s.c.ES.pressed = true; },
    hints: [
      'Before grabbing your meter, look at the operator station. Inspect each device.',
      'The E-stop is a maintained (latching) button. Is it pushed in?',
      'Twist the E-stop to release it, then press START.',
    ],
    explain: 'Someone pushed the E-stop in and left it. Nothing was broken. Always check the obvious first: E-stops, selector switches, disconnects, and tripped overloads. A 10-second look saves a 30-minute troubleshooting session. (In real life, also find out WHO pushed it and why before restarting.)',
  },
  {
    id: 'b7', level: 'beginner', machine: 'A', title: 'Amber light after a jam',
    wo: 'Operator: "A box got stuck. I pulled it out myself, but now the amber OVERLOAD light is on and START does nothing."',
    setup(s) { s.c.OL.tripped = true; s.c.OL.heat = 0.95; },
    hints: [
      'The amber light comes through OL1\'s 97-98 contact. Go look at OL1 in the panel.',
      'A thermal overload has to cool before it will reset. Wait a few seconds and press its blue RESET button.',
      'Check the conveyor is actually clear (inspect it), then test-run.',
    ],
    explain: 'The jam stalled the motor and OL1 tripped. The operator already cleared the jam, so all it needed was a reset once the overload cooled. A thermal overload won\'t reset right away — that cool-down protects the motor windings.',
  },
  {
    id: 'b8', level: 'beginner', machine: 'A', title: 'Completely dead Monday morning',
    wo: 'Operator: "Conveyor 1 is totally dead after the weekend shutdown. No lights at all."',
    setup(s) { s.c.DS.on = false; },
    hints: [
      'Start at the source. Is the panel getting power? Look at the disconnect.',
      'The disconnect handle is OFF (but no one\'s lock is on it).',
      'Before turning it on, make sure no one is working on the machine. Then turn it ON and test.',
    ],
    explain: 'The disconnect was left OFF after the weekend shutdown. Always check the disconnect first. In real life, if there had been someone else\'s lock on it, you would NEVER remove it — find that person.',
  },
  {
    id: 'b9', level: 'beginner', machine: 'A', title: 'START button feels dead',
    wo: 'Operator: "POWER ON light is on. I press START and nothing happens at all. The button feels mushy."',
    setup(s) { s.c.START.f.open = true; },
    hints: [
      'Use the live-voltage overlay on the Prints to follow rung 1 while you hold START.',
      'Measure from START terminal 3 to ground, then START terminal 4 to ground, while holding START.',
      '120 V on terminal 3 but 0 V on terminal 4 while pressed = the contact isn\'t closing.',
    ],
    explain: 'The START button\'s normally-open contact block was broken and never closed. With START held, terminal 3 (wire 3) had 120 V but terminal 4 (wire 4) had none. Replacing the pushbutton/contact block fixed it.',
  },
  {
    id: 'b10', level: 'beginner', machine: 'A', title: 'Lights out after a storm',
    wo: 'Operator: "After the thunderstorm last night nothing on Conveyor 1 lights up. The disconnect is ON."',
    setup(s) { s.c.FU4.f.blown = true; },
    hints: [
      'Turn on the live-voltage overlay on the Prints and follow the 480 V down to the control transformer.',
      'The transformer primary is fed through FU4 and FU5. Where does the color stop?',
      'Measure FU4 line side to FU5 line side (480 V), then FU4 load side to FU5 load side. Lock out and check the fuses with the ohmmeter.',
    ],
    explain: 'Primary fuse FU4 was blown — a power surge can do that. With no transformer primary voltage there was no 120 V secondary, so nothing worked. The fix was a new FU4.',
  },
  {
    id: 'b11', level: 'beginner', machine: 'A', title: 'New lamp, still no RUNNING light',
    wo: 'Day shift: "RUNNING light was out so we put a brand-new lamp in. Still dark. Motor runs fine."',
    setup(s) { s.loose.add('PLG.X1'); },
    hints: [
      'Start the conveyor and measure across the green lamp X1–X2. A new lamp with no voltage won\'t light.',
      'If there\'s no voltage across the lamp, follow wire 6 back: TB1-6 (field side) → PLG X1.',
      'Voltage at TB1-6 but not at the lamp terminal? Lock out and tug-test the lamp\'s connections.',
    ],
    explain: 'Wire 6 was loose at the green lamp\'s X1 terminal — probably disturbed when the lamp was swapped. With the motor running there was 120 V on TB1-6 but 0 V at PLG X1. Always tug-test connections after replacing a part.',
  },
  {
    id: 'b12', level: 'beginner', machine: 'A', title: 'Two problems at once',
    wo: 'Operator: "It jammed, I hit the E-stop and cleared the box. Now it won\'t restart and the amber light is on."',
    setup(s) { s.c.ES.pressed = true; s.c.OL.tripped = true; s.c.OL.heat = 0.9; },
    hints: [
      'There may be more than one thing stopping this machine. Check every device on rung 1.',
      'The amber light means OL1 is tripped. What about the E-stop?',
      'Release the E-stop AND reset OL1 (after it cools), then test-run.',
    ],
    explain: 'Two "faults": the E-stop was still pushed in, and OL1 had tripped from the jam. Fixing only one would still leave the machine dead. When you find one problem, keep checking the whole circuit.',
  },
  {
    id: 'b13', level: 'beginner', machine: 'A', title: 'STOP button won\'t pop out',
    wo: 'Operator: "A forklift bumped the control station. Now it won\'t start. POWER ON light still works."',
    setup(s) { s.c.STOP.f.stuck = true; },
    hints: [
      'Physical damage first: look carefully at each pushbutton on the operator station.',
      'Inspect the STOP button. Is it in its normal position?',
      'A STOP button stuck pressed holds its NC contact open. Lock out and replace it.',
    ],
    explain: 'The forklift bent the STOP button\'s guard ring, holding the button pressed. Its NC contact stayed open, so rung 1 was broken at wire 2/3. Replacing the damaged operator fixed it.',
  },
  {
    id: 'b14', level: 'beginner', machine: 'A', title: 'Dead after station cleaning',
    wo: 'Sanitation crew washed down the operator station last night. Now START doesn\'t do anything. POWER ON is lit.',
    setup(s) { s.loose.add('ES.12'); },
    hints: [
      'Use the live overlay on rung 1 while holding START. Where does the voltage stop?',
      'Check both terminals of the E-stop (11 and 12) and STOP terminal 1, measuring to ground.',
      'Voltage on ES-11 but not ES-12 with the E-stop pulled out — is it the contact or the wire? Lock out and tug-test.',
    ],
    explain: 'Wire 2 had worked loose at E-STOP terminal 12. ES-11 had 120 V but ES-12 had none. Tug testing found the loose wire and re-terminating fixed it. (The E-stop contact itself was fine — an ohm check across 11-12 with power off reads near 0 Ω.)',
  },
  {
    id: 'b15', level: 'beginner', machine: 'A', title: 'Starter won\'t pull in',
    wo: 'Electrician: "I tidied up the wiring in the panel last night. Now the starter doesn\'t pull in. Lights work."',
    setup(s) { s.loose.add('M.A2'); },
    hints: [
      'Hold START and measure across the coil A1 to A2.',
      'If A1–A2 reads 0 V, measure A1 to ground and A2 to ground. A coil needs BOTH sides: wire 5 and wire 0.',
      'A1 has 120 V to ground but there\'s no voltage across the coil? The neutral side is open. Tug-test A2.',
    ],
    explain: 'The neutral wire 0 was loose at M1-A2. A1 had 120 V to ground, but the coil had no return path, so the voltage across A1–A2 was ~0. Many people only check the "hot" side — a load needs both sides of the circuit.',
  },

  /* ---------------- INTERMEDIATE ---------------- */
  {
    id: 'i5', level: 'intermediate', machine: 'A', title: 'STOP doesn\'t stop it',
    wo: 'Supervisor: "The STOP button doesn\'t stop the conveyor! We had to use the E-stop. Fix it now."',
    setup(s) { s.c.STOP.f.welded = true; },
    hints: [
      'Start the conveyor and press STOP. Watch M1. Then lock out and think about which contact should have opened.',
      'With the machine stopped and locked out, use the ohmmeter across STOP 1-2 while pressing STOP.',
      'A NC contact that reads ~0 Ω while pressed is welded/stuck closed.',
    ],
    explain: 'The STOP button\'s NC contact had welded closed, so pressing STOP didn\'t break rung 1. This is a SAFETY problem — the machine can\'t be stopped normally. An ohm check across 1-2 showed near 0 Ω whether pressed or not. Replace the contact block.',
  },
  {
    id: 'i6', level: 'intermediate', machine: 'A', title: 'Starts by itself',
    wo: 'Operator: "As soon as I pull out the E-stop, the conveyor starts without me pressing START! And it restarts when I let go of STOP. I left the E-stop in."',
    setup(s) { s.c.START.f.welded = true; s.c.ES.pressed = true; },
    hints: [
      'A machine starting by itself means something is completing rung 1 without the operator. What normally starts it?',
      'Lock out and check START 3-4 with the ohmmeter, without pressing it.',
      'A normally-open contact that reads ~0 Ω at rest is welded closed.',
    ],
    explain: 'The START button\'s NO contact had welded closed. Rung 1 was complete whenever the E-stop and STOP were closed, so the conveyor started on its own. Unexpected startup is one of the most dangerous faults there is.',
  },
  {
    id: 'i7', level: 'intermediate', machine: 'A', title: 'No start, overload looks fine',
    wo: 'Operator: "START does nothing. POWER ON light is on, no amber light. The overload flag looks normal."',
    setup(s) { s.c.OL.f.ncOpen = true; },
    hints: [
      'Walk rung 1 with your meter while holding START: ES → STOP → START → OL1 95-96 → coil.',
      'Measure OL1-95 and OL1-96 to ground while holding START.',
      '120 V on 95 and 0 V on 96 with OL1 not tripped = its control contact has failed.',
    ],
    explain: 'OL1\'s 95-96 control contact had failed open even though the relay wasn\'t tripped (the trip flag showed normal). Wire 4 at OL1-95 had 120 V, wire 5 at OL1-96 had none. Don\'t trust indicators alone — measure. Replacing OL1 fixed it.',
  },
  {
    id: 'i8', level: 'intermediate', machine: 'A', title: 'RUNNING light out, lamp is good',
    wo: 'Day shift: "Motor runs but no green RUNNING light. We swapped the lamp with the POWER ON lamp — that lamp works fine over there."',
    setup(s) { s.c.M.f.aux23 = true; },
    hints: [
      'Rung 2: wire 1 → M1 23-24 → wire 6 → green lamp. With the motor running, where is voltage missing?',
      'Measure M1-23 and M1-24 to ground with the motor running.',
      'M1 is pulled in, 23 has 120 V and 24 has 0 V — the aux contact isn\'t closing.',
    ],
    explain: 'M1\'s 23-24 auxiliary contact wasn\'t closing, so the RUNNING lamp never got power. Swapping lamps proved the lamp was good. With M1 pulled in, 23 had 120 V and 24 had 0 V. Replacing the contactor (or its aux block) fixed it.',
  },
  {
    id: 'i9', level: 'intermediate', machine: 'A', title: 'START ignored, buttons test good',
    wo: 'Tech: "START does nothing. I checked all three buttons on the bench — they\'re fine. POWER ON is lit."',
    setup(s) { s.loose.add('TB.4b'); },
    hints: [
      'If the buttons are good, think about the wiring between the operator station and the panel.',
      'Hold START. Measure START-4 to ground, then TB1-4 field side, then TB1-4 panel side.',
      'Voltage on the door but not at the terminal strip = an open in that wire. Lock out and tug-test.',
    ],
    explain: 'Wire 4 was loose at TB1-4 on the field side. With START held, START-4 had 120 V but TB1-4 had none. Field wiring at terminal strips takes a beating from vibration and door movement.',
  },
  {
    id: 'i10', level: 'intermediate', machine: 'A', title: 'Holds only while pressed (again)',
    wo: 'Tech: "Conveyor only runs while you hold START. I already replaced the contactor — no change."',
    setup(s) { s.loose.add('M.13'); },
    hints: [
      'The contactor is new, so suspect the seal-in WIRING: wire 3 to M1-13 and wire 4 from M1-14.',
      'With the conveyor running (START held), measure M1-13 to ground and TB1-3 panel side to ground.',
      '120 V at TB1-3 but 0 V at M1-13 = wire 3 isn\'t connected to the contactor. Lock out and tug-test.',
    ],
    explain: 'Wire 3 was loose at M1-13 — likely not torqued when the contactor was replaced. The seal-in contact closed but had no supply. "Replacing the part didn\'t fix it" should point you at the connections to that part.',
  },
  {
    id: 'i11', level: 'intermediate', machine: 'A', title: 'FU6 blows on START',
    wo: 'Tech: "FU6 blew. I put in a new one, the POWER ON light came on, then it blew again the moment I pressed START."',
    setup(s) { s.c.FU6.f.blown = true; s.shorts.add('OL.95'); },
    hints: [
      'A fuse that blows on START means START connects something to a short. What gets energized when START closes?',
      'Lock out. With the ohmmeter, measure each control wire to ground. A healthy control wire should NOT read near 0 Ω to ground.',
      'Wire 4 reads near 0 Ω to ground. Tug-test its terminals to find the damage, then replace the wire.',
    ],
    explain: 'Wire 4 had chafed through its insulation where it entered the duct at OL1-95, shorting to the grounded backplate. When START closed, 120 V went straight to ground and FU6 blew. With power locked out, wire 4 read ~0 Ω to ground. Replacing fuses again would never fix it — find the short.',
  },
  {
    id: 'i12', level: 'intermediate', machine: 'A', title: 'Fuse blows as the starter clunks in',
    wo: 'Operator: "I press START, the starter clunks in, and everything goes dark. They said FU6 blew again."',
    setup(s) { s.c.FU6.f.blown = true; s.shorts.add('M.24'); },
    hints: [
      'This time the fuse blows when M1 pulls in, not when START closes. Which contacts close when M1 pulls in?',
      'M1 13-14 and 23-24 close. Lock out and ohm-test wires 4 and 6 to ground.',
      'Wire 6 reads ~0 Ω to ground. Find the damaged spot and replace the wire.',
    ],
    explain: 'Wire 6 (from M1-24 to the RUNNING light) was shorted to ground at M1-24. When M1 pulled in, 23-24 connected wire 1 to the short and FU6 blew. Timing tells you which circuit is involved.',
  },
  {
    id: 'i13', level: 'intermediate', machine: 'A', title: 'POWER ON out, FU6 good',
    wo: 'Operator: "No lights on the control station, START does nothing. The tech says FU6 is fine and there\'s 120 V in the panel."',
    setup(s) { s.loose.add('TB.1b'); },
    hints: [
      'Wire 1 leaves the panel through TB1-1 and goes to the operator station. Is it getting there?',
      'Measure TB1-1 panel side and field side to ground, then E-STOP terminal 11.',
      'Panel side live, field side dead — a bad connection at the terminal block. Lock out and tug-test.',
    ],
    explain: 'Wire 1 was loose at TB1-1 on the field side, so nothing on the door had power: no POWER ON light and no voltage to E-STOP/STOP/START. The panel side of the terminal block had 120 V; the field side had none.',
  },
  {
    id: 'i14', level: 'intermediate', machine: 'A', title: 'Runs, but every light is out',
    wo: 'Operator: "The conveyor starts and stops normally, but none of the lights on the station work. Not even POWER ON."',
    setup(s) { s.loose.add('TB.0b'); },
    hints: [
      'All three lamps share something. What do they have in common on the print?',
      'They all return to wire 0 through TB1-0. Measure across a lamp, then from its X1 to ground and X2 to ground.',
      'X1 has 120 V to ground, X2 also floats near 120 V — the neutral is open. Check TB1-0 on both sides.',
    ],
    explain: 'The common neutral wire 0 was loose at TB1-0 on the field side. Every lamp had 120 V on X1 but no return path, so 0 V across them. The motor ran fine because M1\'s coil gets wire 0 directly in the panel. Shared conductors cause "everything on that circuit" failures.',
  },
  {
    id: 'i15', level: 'intermediate', machine: 'A', title: 'Trips after 30 seconds',
    wo: 'Operator: "Every time we start it, it runs about half a minute and then trips on overload. Belt is clear, nothing is jammed."',
    setup(s) { s.c.OL.tripped = true; s.c.OL.heat = 0.55; s.c.OL.f.lowSetting = true; },
    hints: [
      'Reset OL1 and run the motor. Use the clamp meter on T1, T2 and T3. Is the motor actually overloaded?',
      'Compare the running current to the motor nameplate FLA (inspect the motor). Then inspect OL1.',
      'The motor draws normal current, but OL1\'s dial is set far below the nameplate FLA. Set it correctly.',
    ],
    explain: 'OL1\'s FLA dial was set at 2.5 A while the motor is rated 7.6 A. The motor drew a perfectly normal ~6.5 A, which looked like a big overload to the relay. The clamp meter proved the motor was healthy. Always set overloads from the motor nameplate.',
  },

  /* ---------------- ADVANCED ---------------- */
  {
    id: 'a6', level: 'advanced', machine: 'A', title: 'Dead, all control fuses good',
    wo: 'Tech: "Everything is dead on the station. I pulled FU4, FU5 and FU6 and checked them — all good."',
    setup(s) { s.c.F1.f.blown = true; },
    hints: [
      'Where does the control transformer get its 480 V? Follow H1 and H2 back on the print.',
      'FU4 is fed from 2L1 — the LOAD side of power fuse F1. Measure phase-to-phase on the line and load sides of F1-F3.',
      'L1 is present above F1 but missing below it. Lock out and check F1.',
    ],
    explain: 'Power fuse F1 was blown. Besides the motor, F1 feeds the control transformer primary (through FU4), so losing L1 killed the entire control circuit. Knowing where the control transformer is tapped is key. The motor would also have single-phased if control had worked.',
  },
  {
    id: 'a7', level: 'advanced', machine: 'A', title: 'Hums — fuses test good',
    wo: 'Tech: "Motor hums and trips the overload. I checked F1, F2, F3 out of circuit — all good. There\'s 480 coming in."',
    setup(s) { s.c.DS.f.pole3 = true; },
    hints: [
      'Single-phasing again. Measure phase-to-phase at every stage: disconnect line side, disconnect load side, fuse load side…',
      'Compare DS1 line side L1-L2-L3 with DS1 load side T1-T2-T3.',
      '480 V on all three phases on the line side, but L3 missing on the load side = a bad disconnect pole.',
    ],
    explain: 'DS1\'s L3 blade was burned and not making contact, so the motor only got two phases. The fuses were fine. Line side had 480 V on all three phases; on the load side, 1L3 read 0 V to ground. Note: replacing a disconnect means de-energizing it from the upstream MCC — its line side is always hot!',
  },
  {
    id: 'a8', level: 'advanced', machine: 'A', title: 'Three phases at the contactor',
    wo: 'Tech: "Motor hums, won\'t turn, trips out. I have all three phases on the load side of M1 when it\'s pulled in."',
    setup(s) { s.c.OL.f.heater1 = true; },
    hints: [
      'If the phases are good at M1 T1-T3, keep going: OL1 line side, OL1 load side, TB1, motor.',
      'Measure OL1 L1 to OL1 T1 while M1 is pulled in. Across a healthy heater you should see ~0 V.',
      'One phase missing on the OL1 load side = an open heater element. Replace OL1.',
    ],
    explain: 'OL1\'s phase-1 heater element was burned open. M1 delivered all three phases, but T1 was lost going through the overload, so the motor single-phased. Measuring across each heater with M1 pulled in found it.',
  },
  {
    id: 'a9', level: 'advanced', machine: 'A', title: 'TB1 has three phases',
    wo: 'Tech: "Motor hums and trips. I have 480 V phase-to-phase on all three at TB1 field side. Must be the motor."',
    setup(s) { s.loose.add('MTR.T2'); },
    hints: [
      'Before condemning the motor, measure AT the motor terminal box during a start attempt.',
      'Compare T1-T2, T2-T3 and T1-T3 at the motor terminals. Are they balanced?',
      'Unbalanced (about 240/240/480) at the motor but balanced at TB1 = a bad connection between them. Lock out and tug-test in the terminal box.',
    ],
    explain: 'The T2 lead was loose in the motor terminal box. TB1 had balanced 480 V, but at the motor screws T2 floated, so readings were roughly 240/240/480. Tug-testing the motor box connection found it — no new motor needed. Measure as close to the load as possible before condemning it.',
  },
  {
    id: 'a10', level: 'advanced', machine: 'A', title: 'Motor won\'t stop!',
    wo: 'Operator: "When they turned the disconnect on, the conveyor started by itself and STOP wouldn\'t stop it. The lights went out but the motor kept running. We shut it off at the disconnect."',
    setup(s) { s.c.DS.on = false; s.c.M.f.welded = true; },
    hints: [
      'STOP and E-stop de-energized the control circuit (the lights went out), but the motor kept going. What actually connects the motor to power?',
      'Lock out and inspect M1. Then ohm-test across each main contact L1-T1, L2-T2, L3-T3.',
      'Main contacts reading ~0 Ω with the coil de-energized = welded contacts. Replace M1.',
    ],
    explain: 'M1\'s main contacts were welded shut, so the motor ran whenever the disconnect was on — no control circuit could stop it. With the panel locked out, all three poles read ~0 Ω. Welded contacts usually come from opening heavy inrush current or from undersized contactors. This is why E-stop circuits on hazardous machines use redundant, monitored contactors.',
  },
  {
    id: 'a11', level: 'advanced', machine: 'A', title: 'Overload trips, setting is right',
    wo: 'Tech: "Trips on overload after half a minute or so. OL1 dial is set right at 7.6 A. Belt is clear."',
    setup(s) { s.c.MTR.f.bearing = true; },
    hints: [
      'Reset OL1, start the motor and clamp all three motor leads. What\'s the current vs. nameplate FLA?',
      'Balanced but high current on all three phases = the motor is really working too hard (mechanical) or failing.',
      'Inspect the motor while it runs. Listen and feel.',
    ],
    explain: 'The motor\'s drive-end bearing was failing. Current was balanced but about 2.6× FLA on all three phases, so the overload correctly tripped after ~30 s. Balanced high current points to a mechanical load problem; unbalanced current points to an electrical one. The motor (or its bearings) needed replacing.',
  },
  {
    id: 'a12', level: 'advanced', machine: 'A', title: 'No control power, every fuse good',
    wo: 'Tech: "No control power. FU4, FU5 and FU6 all test good and there\'s 480 V at the top of FU4/FU5."',
    setup(s) { s.c.CT.f.openPrimary = true; },
    hints: [
      'If the fuses are good, measure at the transformer itself: H1-H2, then X1-X2.',
      '480 V on H1-H2 but 0 V on X1-X2 = the transformer isn\'t transforming.',
      'Lock out and ohm-test the primary (H1-H2) and secondary (X1-X2) windings.',
    ],
    explain: 'The control transformer primary winding was open. H1-H2 had 480 V, but X1-X2 had 0 V. With power off, H1-H2 read OL instead of ~10 Ω. Replacing CT1 fixed it.',
  },
  {
    id: 'a13', level: 'advanced', machine: 'A', title: 'Bang, then dead',
    wo: 'Operator: "There was a loud BANG when we hit START and now everything is dead." Tech adds: "I replaced F1 and it blew again on the next start."',
    setup(s) { s.c.F1.f.blown = true; s.c.MTR.f.gnd1 = true; },
    hints: [
      'A fuse that blows instantly when the contactor closes = a dead short in the load circuit. Don\'t keep replacing fuses.',
      'Lock out. Use the ohmmeter from each motor lead (T1, T2, T3) to ground at TB1 or the motor.',
      'A motor lead reading near 0 Ω to ground = a winding shorted to the frame. Disconnect at the motor to confirm it\'s the motor, not the cable.',
    ],
    explain: 'The motor\'s T1 winding had shorted to the frame. When M1 closed, L1 went straight to ground and F1 blew — killing control power too, since CT1 is fed from L1. With power locked out, every motor lead read near 0 Ω to ground (through the windings). In the field you\'d confirm with a megohmmeter. The motor had to be replaced.',
  },
  {
    id: 'a14', level: 'advanced', machine: 'A', title: 'FU6 blows, wires are fine',
    wo: 'Tech: "FU6 blows every time START is pressed. I meggered all the control wires to ground — they\'re fine."',
    setup(s) { s.c.FU6.f.blown = true; s.c.M.f.coilShort = true; },
    hints: [
      'No ground fault, so the short is between conductors — or through a load that has failed.',
      'Lock out. Ohm-test each LOAD on the circuit that START energizes.',
      'A 120 V coil should read tens of ohms. Measure M1 A1-A2.',
    ],
    explain: 'M1\'s coil was shorted internally (about 0.4 Ω instead of ~46 Ω). Pressing START put a near short across the 120 V supply and FU6 blew. Wiring was fine. Know your normal resistance values: coils tens of ohms, lamps hundreds, a short ~0.',
  },
  {
    id: 'a15', level: 'advanced', machine: 'A', title: 'New FU5, still dead',
    wo: 'Tech: "No control power. FU5 checked open so I put in a new one. Still nothing!"',
    setup(s) { s.loose.add('FU5.2'); },
    hints: [
      'Measure H1-H2 at the transformer terminals.',
      'If H1-H2 is missing, measure from FU4 load side to FU5 load side, then to CT1 H1 and H2.',
      'FU5 load side has voltage but CT1 H2 doesn\'t — wire H2 isn\'t connected. Lock out and tug-test.',
    ],
    explain: 'Wire H2 was loose at FU5\'s load-side terminal. The previous tech replaced the fuse but didn\'t tighten the connection. FU4-2 to FU5-2 read 480 V, but CT1 H1-H2 read 0 V. Always check connections when you replace a part.',
  },

  /* ---------------- EXPERT ---------------- */
  {
    id: 'e8', level: 'expert', machine: 'B', title: 'Fault light won\'t reset',
    wo: 'Operator: "Red FAULT light is on. I press RESET and START — nothing. Overload looks fine."',
    setup(s) { s.c.FU7.f.blown = true; },
    hints: [
      'Go online. Which inputs are ON? STOP (I0.1) and OL OK (I0.5) should both be ON in a healthy machine.',
      'Several inputs are off at once. What do they have in common on the print?',
      'They\'re all fed from wire 101 through FU7. Measure FU7 both sides to 0V.',
    ],
    explain: 'FU7, the input-circuit fuse, was blown. All field inputs lost their 24 V: I0.1 (STOP OK) and I0.5 (OL OK) went off, so the program latched a fault, and RESET (also on 101) couldn\'t clear it. When several inputs drop at once, look for their common supply.',
  },
  {
    id: 'e9', level: 'expert', machine: 'B', title: 'New START button, still nothing',
    wo: 'Operator: "Nothing happens when I press START. No fault light. Maintenance already replaced the START button."',
    setup(s) { s.c.PLC.f.inDead0 = true; },
    hints: [
      'Go online and watch I0.0 while someone holds START.',
      'I0.0 never turns on. Measure PLC I0 to 0V (or to M) while START is held.',
      '24 V at the PLC input terminal but the input LED and program bit stay off = a failed PLC input channel.',
    ],
    explain: 'The PLC\'s I0.0 input channel had failed. With START held there was 24 V between I0 and M, but the PLC never saw it. Fix: replace the CPU/input module (or move the wire to a spare input and change the program). Measure at the PLC terminal to split "field problem" from "PLC problem".',
  },
  {
    id: 'e10', level: 'expert', machine: 'B', title: 'Cartons on the floor',
    wo: 'Operator: "Cartons are running right off the end of the conveyor onto the floor! It used to stop when a carton reached the end."',
    setup(s) { s.loose.add('TB.123a'); },
    hints: [
      'Run the conveyor and watch a carton reach the end. Watch the photo-eye\'s yellow LED AND PLC input I0.3.',
      'The sensor\'s LED turns on, but I0.3 doesn\'t. Follow wire 123 from the sensor to the PLC.',
      'Measure PE1 BK, TB1-123 field side and panel side, and PLC I3 to 0V while a carton is blocking the beam.',
    ],
    explain: 'Wire 123 was loose at TB1-123 (panel side). PE1 saw the cartons (yellow LED on, 24 V on its BK wire), but the signal never reached PLC input I0.3, so the program never stopped the motor. The sensor\'s own LED is a great split point between "sensor problem" and "wiring/PLC problem".',
  },
  {
    id: 'e11', level: 'expert', machine: 'B', title: 'Cartons on the floor (again)',
    wo: 'Operator: "Cartons are running off the end. We cleaned the photo-eye lens, didn\'t help."',
    setup(s) { s.c.PE.f.dead = true; },
    hints: [
      'Run the conveyor and watch PE1 as a carton passes. Check both of its LEDs.',
      'Green (power) LED on, yellow (output) LED never comes on. Is it getting power? Measure BN to BU.',
      '24 V on BN-BU, nothing on BK when blocked, and the lens is clean = failed sensor.',
    ],
    explain: 'PE1\'s output had failed. It had 24 V power (green LED on) but never switched its output (yellow LED never lit, 0 V on BK even with a carton in front). Replacing the sensor fixed it.',
  },
  {
    id: 'e12', level: 'expert', machine: 'B', title: 'Green light never lights',
    wo: 'Operator: "The conveyor runs fine but the green RUNNING light never comes on. We put in a new lamp."',
    setup(s) { s.c.PLC.f.outDead1 = true; },
    hints: [
      'Go online while the conveyor runs. Is Q0.1 being turned on by the program?',
      'Q0.1 is ON. Measure PLC Q1 to 0V, and L+ to 0V.',
      'L+ has 24 V, Q0.1 LED is on, but Q1 terminal is 0 V = failed output channel.',
    ],
    explain: 'The PLC\'s Q0.1 output channel had failed. The program set Q0.1 (LED on) and L+ had 24 V, but the Q1 terminal stayed at 0 V. Because Q0.0 worked, you knew L+ and the CPU were fine — only that channel was bad.',
  },
  {
    id: 'e13', level: 'expert', machine: 'B', title: 'Faults after 3 seconds (wiring)',
    wo: 'Tech: "Green light on START, conveyor doesn\'t move, FAULT after 3 seconds. I replaced the contactor already."',
    setup(s) { s.loose.add('M.A1'); },
    hints: [
      'The contactor is new. Prove the PLC output first: START, then measure Q0 to 0V right away.',
      'Q0 has 24 V. Now measure M1 A1 to A2.',
      '24 V at Q0 but 0 V at M1-A1 = wire 130 is open. Lock out and tug-test both ends.',
    ],
    explain: 'Wire 130 was loose at M1-A1 — not tightened when the contactor was replaced. The PLC output worked (24 V at Q0), but the coil got nothing. The watchdog timer faulted because M1 never gave feedback.',
  },
  {
    id: 'e14', level: 'expert', machine: 'B', title: 'RESET won\'t clear the fault',
    wo: 'Operator: "The overload tripped earlier. Maintenance reset it. But the red FAULT light stays on no matter how many times I press RESET."',
    after(s) { s.c.PLC.tags.Fault = true; },
    setup(s) { s.c.RESET.f.open = true; },
    hints: [
      'Go online and look at the Fault rung. What has to be true to unlatch it?',
      'The Fault latch breaks when I0.2 (RESET) turns on. Watch I0.2 while pressing RESET.',
      'I0.2 never turns on. Measure RESET terminals 3 and 4 to 0V while pressing it.',
    ],
    explain: 'The RESET button\'s contact block was broken, so I0.2 never turned on and the latched Fault couldn\'t be cleared. 24 V on RESET-3, 0 V on RESET-4 while pressed. Replacing the contact block and pressing RESET cleared the fault.',
  },
  {
    id: 'e15', level: 'expert', machine: 'B', title: 'FU8 keeps blowing',
    wo: 'Tech: "FU8 blew. I replaced it, pressed START, and it blew again right away. Outputs are dead."',
    setup(s) { s.c.FU8.f.blown = true; s.shorts.add('PLG.X1'); },
    hints: [
      'FU8 feeds every output through the E-stop and L+. Which output turns on the instant you press START? Go online.',
      'Run latches → Q0.1 (green light) turns on instantly; Q0.0 (motor) too. Lock out and ohm-test wires 130, 131, 132 to ground/0V.',
      'A 24 V lamp should read a few hundred ohms. Wire 131 reads ~0. Find the damage and replace the wire.',
    ],
    explain: 'Wire 131 to the green RUNNING light was pinched in the operator-station door hinge and shorted to ground at PLG-X1. When Q0.1 turned on, 24 V went straight to ground and FU8 blew. Comparing each output wire\'s resistance to 0V found the one that was ~0 Ω instead of a lamp\'s ~380 Ω.',
  },
);

if (typeof module !== 'undefined') module.exports = { SCENARIOS, LEVELS };
