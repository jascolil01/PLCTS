'use strict';
/* Component cards and icons for the newer machines and tools */
Object.assign(ICONS, {
  cap(g) { el('rect', { x: 38, y: 22, width: 44, height: 80, rx: 18, fill: '#b0bec5', stroke: '#455a64', 'stroke-width': 3 }, g); el('ellipse', { cx: 60, cy: 24, rx: 22, ry: 7, fill: '#cfd8dc', stroke: '#455a64' }, g); for (const x of [48, 60, 72]) el('rect', { x: x - 3, y: 8, width: 6, height: 12, fill: '#fbc02d' }, g); },
  thermo(g) { el('rect', { x: 18, y: 28, width: 84, height: 64, rx: 12, fill: '#eceff1' }, g); el('rect', { x: 28, y: 38, width: 64, height: 30, rx: 3, fill: '#1b2a1f' }, g); el('text', { x: 60, y: 59, 'text-anchor': 'middle', fill: '#b9f6ca', 'font-size': 16, 'font-weight': 700, 'font-family': 'monospace', text: '72°' }, g); },
  gauge(g) { el('circle', { cx: 60, cy: 58, r: 38, fill: '#fff', stroke: '#c62828', 'stroke-width': 6 }, g); el('line', { x1: 60, y1: 58, x2: 84, y2: 36, stroke: '#c62828', 'stroke-width': 4 }, g); el('circle', { cx: 60, cy: 58, r: 5, fill: '#333' }, g); },
  ircam(g) { el('rect', { x: 18, y: 30, width: 70, height: 56, rx: 8, fill: '#ff6f00' }, g); el('rect', { x: 26, y: 38, width: 54, height: 40, rx: 4, fill: '#4a148c' }, g); el('circle', { cx: 53, cy: 58, r: 12, fill: '#ffd600' }, g); el('rect', { x: 46, y: 86, width: 18, height: 26, rx: 4, fill: '#424242' }, g); },
  pqm(g) { el('rect', { x: 18, y: 18, width: 84, height: 86, rx: 8, fill: '#263238' }, g); el('rect', { x: 26, y: 28, width: 68, height: 40, fill: '#0b1a10' }, g); el('path', { d: 'M28 48 q8 -18 16 0 t16 0 t16 0 t16 0', stroke: '#ff5252', fill: 'none', 'stroke-width': 3 }, g); el('path', { d: 'M28 48 q8 18 16 0 t16 0 t16 0 t16 0', stroke: '#40c4ff', fill: 'none', 'stroke-width': 3 }, g); },
  calib(g) { el('rect', { x: 24, y: 14, width: 72, height: 92, rx: 10, fill: '#ff8f00' }, g); el('rect', { x: 32, y: 24, width: 56, height: 28, fill: '#c5e1a5' }, g); el('text', { x: 60, y: 44, 'text-anchor': 'middle', fill: '#1b2a1f', 'font-size': 13, 'font-weight': 700, 'font-family': 'monospace', text: '12.00' }, g); for (let i = 0; i < 6; i++) el('rect', { x: 34 + (i % 3) * 18, y: 62 + Math.floor(i / 3) * 18, width: 14, height: 12, rx: 2, fill: '#424242' }, g); },
});
COMPONENTS.push(
  { id: 'stardelta', name: 'Wye-delta (star-delta) starter', icon: 'timer', try: 'ms1', yt: 'star delta starter explained wiring timer', primer: 'yd',
    what: 'Starts a 6-lead motor in wye (star) to cut starting current to about one third, then switches it to delta for full power.',
    how: 'KM (main) and KS (star) close first: each winding sees 277 V. After the timer (KT) times out, KS drops and KD (delta) closes so each winding sees 480 V. KS and KD are electrically and mechanically interlocked. The overload sits in the winding circuit, so it is set to FLA ÷ √3.',
    fails: 'Timer set wrong or failed (stuck in star → overload trips), star or delta contactor coil open, burned interlock contact, welded star contactor, loose motor lead (growls in star), overload set to the line FLA.',
    test: 'Watch the sequence (STAR lamp → RUN lamp). Measure the KS/KD coils when they should be in. Clamp a line lead and a winding lead in delta: line ≈ √3 × winding.' },
  { id: 'twospeed', name: 'Two-speed starter', icon: 'motor', try: 'ms14', yt: 'two speed two winding motor starter wiring', primer: 'yd',
    what: 'Runs a two-winding motor at LOW or HIGH speed. Each speed has its own contactor and overload.',
    how: 'LOW and HIGH contactors are interlocked so only one winding can be energized. Either overload\'s 95-96 contact drops both speeds. Each winding has its own rotation — swapping leads on one winding doesn\'t change the other.',
    fails: 'Coil or interlock contact open on one speed, one winding single-phasing, overload set to the other winding\'s FLA, leads crossed after a rewind, reversed rotation on one speed.',
    test: 'Test each speed separately. Clamp the winding that\'s running and compare with its own nameplate current. Check rotation on both speeds after any motor work.' },
  { id: 'runcap', name: 'Dual run capacitor', icon: 'cap', try: 'hv1', yt: 'how to test a dual run capacitor hvac', primer: 'hvac',
    what: 'Gives a PSC compressor and fan motor the phase-shifted current their start windings need. HERM-C feeds the compressor, FAN-C the condenser fan.',
    how: 'The capacitor sits in series with each motor\'s start (auxiliary) winding, shifting its current so the motor makes starting and running torque. Rated in µF ±6 % and in volts (370/440 VAC).',
    fails: 'Loses capacitance or opens (bulged top), wrong µF installed. Symptoms: compressor hums and trips its internal overload, fan hums or turns slowly.',
    test: 'Lock out, DISCHARGE it, then read µF on HERM-C and FAN-C. Within ±6 % of the label is good. Never trust looks alone.' },
  { id: 'pscmotor', name: 'PSC compressor', icon: 'motor', try: 'hv17', yt: 'how to check compressor windings c s r', primer: 'hvac',
    what: 'A hermetic single-phase compressor with C (common), R (run) and S (start) terminals.',
    how: 'Line voltage goes across C-R. The run capacitor feeds S. An internal overload in the common lead opens when the shell gets too hot and resets on its own as it cools.',
    fails: 'Open or grounded windings, seized (locked rotor), internal overload open from overheating (low voltage, high head pressure, bad capacitor).',
    test: 'Ohm C-R, C-S, R-S: R-S should equal C-R + C-S. If C-R and C-S both read open but R-S is fine, the internal overload is open — wait for it to cool. Megger each terminal to ground.' },
  { id: 'tstat', name: 'Thermostat (24 V)', icon: 'thermo', try: 'hv8', yt: 'thermostat wiring R C Y G explained', primer: 'hvac',
    what: 'Switches 24 V from R to Y (compressor), G (indoor fan) and W (heat).',
    how: 'The 24 V transformer supplies R (hot) and C (common). A call for cooling closes R-Y and R-G. Y goes through the pressure switches to the outdoor contactor coil.',
    fails: 'No C (blank display), wrong mode/settings, damaged thermostat cable (shorted Y blows the 3 A fuse), open Y wire to the outdoor unit.',
    test: 'Measure R-C at the air handler and at the thermostat. With a call, measure Y-C and G-C at the air handler and at the outdoor unit.' },
  { id: 'rps', name: 'Refrigerant pressure switches', icon: 'gauge', try: 'hv14', yt: 'hvac high pressure low pressure switch troubleshooting', primer: 'hvac',
    what: 'Safety switches in the Y circuit. The HPS opens on high head pressure, the LPS opens on low suction pressure.',
    how: 'Both are closed under normal pressures. High head (dirty coil, dead fan) opens the HPS. Low suction (low charge, iced coil, no airflow) opens the LPS. They short-cycle the system until the cause is fixed.',
    fails: 'Switch fails open, or it trips correctly because of a real problem — don\'t replace it before checking the pressures.',
    test: 'Gauges first, then measure 24 V across the switch: 24 V across = open. Never leave a safety jumpered.' },
  { id: 'ircam', name: 'Thermal (infrared) camera', icon: 'ircam', try: 'ms10', yt: 'electrical thermography basics loose connection', primer: 'ir',
    what: 'Shows surface temperature as a picture. Finds hot connections, overloaded parts and dragging motors without touching anything.',
    how: 'Every object emits infrared in proportion to its temperature. Under load, a bad connection (I²R) gets far hotter than its neighbours.',
    fails: 'Shiny metal reflects and reads low; scanning a lightly loaded circuit hides problems.',
    test: 'Scan under load and compare similar items phase-to-phase. A 10-20 °C difference deserves a closer look; much more needs repair soon.' },
  { id: 'calib', name: 'Loop calibrator', icon: 'calib', try: 'e20', yt: 'loop calibrator simulate 4-20ma transmitter', primer: 'loop',
    what: 'Measures, sources and simulates 4-20 mA signals (and RTD/thermocouple signals on process calibrators).',
    how: 'Measure: in series with the loop. Simulate: replaces a 2-wire transmitter and regulates the loop current using the PLC\'s loop power. Source: drives current into an input with its own power.',
    fails: 'Simulate mode needs loop power — no reading means no loop voltage.',
    test: 'Simulate 4, 12 and 20 mA and check the PLC reads 0, 50 and 100 % of range. Wrong scaling = configuration; right scaling = field device problem.' },
  { id: 'pqm', name: 'Power-quality meter', icon: 'pqm', try: 'a16', yt: 'power quality analyzer voltage unbalance sag', primer: 'pq',
    what: 'Records three-phase voltages over time: unbalance, sags, frequency and harmonic distortion, with a waveform view.',
    how: 'Clips on all three phases and logs min/max. It catches the voltage dip that only happens when a motor starts or a loose connection heats up.',
    fails: 'Wrong clip order gives the wrong rotation; VFD outputs need filtering to read sensibly.',
    test: 'Clip on, run the machine through its cycle, then read the recorder: unbalance under 1-2 %, no sags below about 90 %.' },
);
PRIMERS.push({ id: 'hvac', t: 'Air-conditioning basics', b: `<p>A split system moves heat: the indoor <b>evaporator</b> absorbs it, the outdoor <b>compressor</b> pumps refrigerant to high pressure, and the <b>condenser</b> coil and fan reject the heat outside.</p>
  <ul><li><b>Controls (24 V):</b> R (hot) and C (common) from the transformer. A cooling call closes R→Y (outdoor contactor) and R→G (indoor fan relay).</li>
  <li><b>Safeties:</b> the low-pressure switch opens on low suction (low charge, frozen coil, no airflow); the high-pressure switch opens on high head (dirty coil, dead condenser fan).</li>
  <li><b>Motors:</b> PSC compressor and fan use a dual run capacitor. Hum without starting = capacitor, start winding or seized.</li>
  <li><b>Gauges (R-410A, 95 °F day):</b> about 118 psig suction / 330 psig head running, about 300/300 equalized when off.</li>
  <li><b>Airflow first:</b> a dirty filter causes frozen coils and LPS trips more often than anything electrical.</li></ul>` });
