'use strict';
/* Learn: short theory primers + field calculators */
const PRIMERS = [
  { id: 'ohm', t: 'Ohm\'s law & power', b: `<p><b>V = I × R</b> and <b>P = V × I</b>. Voltage is the push, current is the flow, resistance limits it.</p>
    <ul><li>A <b>closed switch</b> (or a good wire) has ~0 Ω, so ~0 V across it while current flows.</li><li>An <b>open</b> switch or broken wire in a live circuit has the <b>full supply voltage across it</b>, because there's no current, so there's no drop anywhere else.</li>
    <li>A <b>load</b> (coil, lamp, heater) is where the voltage gets "used up". A healthy series circuit drops nearly all of its voltage across the load.</li>
    <li>A <b>bad connection</b> has some resistance. Under load it drops voltage (V = I × R) and makes heat (P = I² × R). That's why loose lugs glow on a thermal camera.</li></ul>` },
  { id: 'follow', t: 'Following the voltage (live troubleshooting)', b: `<p>Put the black lead on the <b>common</b> (wire 0, X2 or 0 V) and walk the red lead down the circuit from the source toward the load. Voltage is present up to the open, then it disappears.</p>
    <p>Or measure <b>across</b> each device: a closed contact reads ~0 V, an open one reads the full supply. The device that reads full voltage while it should be closed is your problem.</p>
    <p>Always check the <b>common side too</b>. A lost neutral or 0 V return makes everything look live up to the load, but the load still won't work.</p>` },
  { id: '3ph', t: '3-phase power', b: `<p>Three sine waves 120° apart. On a 480 V wye system each phase is <b>277 V to ground</b> and <b>480 V line-to-line</b> (480 = 277 × √3).</p>
    <ul><li>Check all three line-to-line pairs (L1-L2, L2-L3, L1-L3) <b>and</b> each phase to ground. A blown fuse often still reads some voltage through the motor windings. Measure on both sides of the fuse.</li>
    <li><b>Rotation</b> (A-B-C) sets the motor's direction. Swap any two phases to reverse it.</li>
    <li><b>Voltage unbalance</b> over 1% needs looking into. Over 5%, don't run the motor. Each 1% of voltage unbalance can cause 6-10% current unbalance.</li></ul>` },
  { id: 'motor', t: 'Motors, overloads & single-phasing', b: `<p>Nameplate <b>FLA</b> is the current at full load. Starting current (<b>LRA</b>) is about 6× FLA for a fraction of a second.</p>
    <ul><li>A motor that <b>hums but won't turn</b> is single-phasing (missing a phase) or mechanically locked. Clamp all three leads: one reading 0 A means a lost phase.</li>
    <li>Running current <b>well above FLA</b> on all three phases means mechanical overload (bearing, jam, wrong belt) or wrong voltage connection.</li>
    <li>The overload relay protects the motor. Set it to the nameplate FLA. If it trips, find out <b>why</b> before resetting.</li>
    <li>Use the megger (500/1000 V) phase-to-ground on a locked-out motor. Below 1 MΩ, the windings are bad or wet.</li></ul>` },
  { id: 'clamp', t: 'Clamp meters: finding what draws too much current', b: `<p>A clamp meter reads the magnetic field around <b>one conductor</b>. Clamp two conductors of the same circuit and the currents cancel (0 A). That's how leakage clamps work.</p>
    <ul><li>Clamp <b>each branch</b> of a circuit to find which load is drawing too much: a shorted coil, a dragging motor, a heater with a shorted section.</li>
    <li>Compare to what it <i>should</i> be: coil VA ÷ volts, heater watts ÷ volts, motor FLA.</li>
    <li>DC clamps (Hall-effect jaws) read 24 V circuits too. A 24 V coil typically draws 0.2-1 A, a PLC input ~5 mA.</li>
    <li>Feeder current = the sum of everything downstream. If the feeder reads high but every load reads normal, look for a load you haven't clamped yet, or a ground fault.</li></ul>` },
  { id: 'xfmr', t: 'Control transformers & fusing', b: `<p>The control power transformer (CPT) steps 480 V down to 120 V. Primary fuses protect the transformer, and the secondary fuse protects the control wiring.</p>
    <ul><li>X2 is usually bonded to ground, so wire 0 is the grounded common. A short from any control wire to ground blows the secondary fuse.</li>
    <li>Transformer VA ÷ secondary volts = max secondary amps (150 VA ÷ 120 V = 1.25 A).</li>
    <li>Wrong primary tap = wrong secondary voltage. Low control voltage makes contactors chatter.</li></ul>` },
  { id: 'seal', t: 'Contactors, relays & seal-in circuits', b: `<p>A 3-wire start/stop circuit: START (NO) energizes the coil, and an <b>auxiliary contact</b> in parallel with START "seals in" the coil. STOP (NC) in series breaks the seal.</p>
    <ul><li>Runs only while START is held → the seal-in contact or its wiring is open.</li><li>Won't stop → welded contacts or a shorted START/seal-in.</li>
    <li>Ohm-check contacts with power <b>off</b>: push the armature in by hand to test NO contacts closed.</li>
    <li>Coil resistance: a 120 V coil is typically tens of ohms. 0 Ω = shorted (blows fuses), OL = open.</li></ul>` },
  { id: 'plc', t: 'PLC I/O, online view & forcing', b: `<p>A PLC only knows what its inputs tell it. Check the <b>input LED</b> and the online value: if the field device is made but the input is off, the problem is in the field wiring or the input card.</p>
    <ul><li>Output ON in the program but the device is dead → check output LED, the output fuse/common, wiring and the device.</li>
    <li><b>Forcing</b> overrides an input or output in the PLC. It's a diagnostic tool for proving wiring ("force the output, does the solenoid fire?"). Never leave forces in, and make sure the area is clear: forced outputs move real equipment.</li></ul>` },
  { id: 'loop', t: '4-20 mA loops & the loop calibrator', b: `<p>A 2-wire transmitter regulates the loop current between 4 mA (0%) and 20 mA (100%). The PLC usually reads it as 1-5 V across a 250 Ω resistor.</p>
    <ul><li><b>0 mA</b> = open loop or no loop power. <b>&lt;3.8 or &gt;20.5 mA</b> = transmitter failsafe / fault.</li>
    <li><b>Measure</b>: break the loop and put the calibrator in series. Or read the 1-5 V across the input.</li>
    <li><b>Simulate</b>: disconnect the transmitter and let the calibrator act like one (it needs loop power). If the PLC reads the simulated value right, the problem is the transmitter or the process.</li>
    <li><b>Source</b>: drive mA straight into the PLC input. If the PLC reads it wrong, check the analog scaling/configuration.</li>
    <li>Scaling: value = lo + (mA − 4) ÷ 16 × (hi − lo).</li></ul>` },
  { id: 'temp', t: 'Thermal probes: RTDs, thermocouples & thermistors', b: `<p><b>RTD (PT100)</b>: platinum resistor, 100 Ω at 0 °C, about +0.385 Ω/°C (138.5 Ω at 100 °C). 2-wire RTDs read high by the lead resistance; 3- and 4-wire cancel it. Open = reads very high/upscale; shorted = reads very low.</p>
    <p><b>Thermocouple</b>: two dissimilar metals make a tiny voltage (type J ≈ 52 µV/°C, K ≈ 41 µV/°C). <b>Polarity matters</b>: reversed leads read backwards. Use the correct extension wire and set the right type in the controller. The controller adds the cold-junction temperature.</p>
    <p><b>Thermistor (PTC/NTC)</b>: used for motor winding protection. PTC jumps from ~100s of Ω to kΩ at its trip temperature.</p>
    <p>To test: compare the probe reading to a reference (thermal camera / handheld probe), measure the sensor (Ω or mV) at a known temperature, and use the calibrator to <b>simulate</b> the sensor into the input.</p>` },
  { id: 'megger', t: 'Insulation testing (megger)', b: `<p>The megger applies 500-1000 V DC and measures leakage to ground. Only on a <b>locked-out, de-energized</b> circuit. Disconnect electronics (drives, PLCs) first.</p>
    <p>Good motors read hundreds to thousands of MΩ. Below 1 MΩ is a fail. Wet windings read low and often recover after drying. A reading through a load (lamp, coil to grounded neutral) isn't an insulation failure — know your circuit.</p>` },
  { id: 'ir', t: 'Thermal imaging', b: `<p>Heat = I² × R. A loose or corroded connection under load gets hot long before it fails. Scan under <b>at least 40% load</b> and compare phase-to-phase: one lug 20 °C hotter than its neighbors is a problem.</p>
    <p>Also look for: hot overload heaters (overloaded motor), hot coils (shorted turns or overvoltage), hot motor frames (blocked cooling, bearings, overload), unbalanced fuses.</p>` },
  { id: 'pq', t: 'Power quality: unbalance, sags & harmonics', b: `<ul><li><b>Unbalance %</b> = max deviation from the average ÷ average × 100.</li>
    <li><b>Sags</b>: short dips in voltage when a big load starts, or a high-resistance connection under load. A recording meter catches what a DMM misses.</li>
    <li><b>Harmonics (THD)</b>: VFD outputs are PWM pulses. A normal DMM may read nonsense. Use a meter with a low-pass filter, or trust the drive's display.</li></ul>` },
  { id: 'vfd', t: 'VFD basics', b: `<p>A drive rectifies AC to DC (the DC bus, ~650 V on 480 V), then switches it into variable-frequency AC. Volts/Hz stays constant: 30 Hz ≈ 240 V output.</p>
    <ul><li>Read the <b>fault code</b> and fault history first. Overcurrent, overvoltage (decel too fast / no braking resistor), undervoltage (input phase loss), overtemp (fan/filters).</li>
    <li>Check the <b>parameters</b>: motor nameplate, command source, speed reference, min/max speed, accel/decel.</li>
    <li>Never megger a motor with the drive connected.</li></ul>` },
  { id: 'safety', t: 'Safety circuits', b: `<p>Safety relays monitor <b>two channels</b> (redundant contacts) and check that they agree. A single-channel fault, a cross-short between channels, or a welded output contactor (feedback loop open) locks the relay out until it's fixed and reset.</p>
    <p>Never bypass a safety device. Find out why it's tripping. Misalignment, dirt, a broken wire on one channel or a damaged switch are the usual causes.</p>` },
  { id: 'yd', t: 'Wye-delta & two-speed starters', b: `<p><b>Wye-delta (star-delta)</b> starts a 6-lead motor in wye (1/√3 voltage per winding ≈ ⅓ the starting current and torque), then a timer switches it to delta for full power. Three contactors: main (M), star (S) and delta (D). S and D must be interlocked — closing both at once is a dead short.</p>
    <p><b>Two-speed</b> motors have separate windings or a consequent-pole winding. FAST and SLOW contactors are interlocked, and each speed has its own overload.</p>` },
];

const AWG = { '14': 3.07, '12': 1.93, '10': 1.21, '8': 0.764, '6': 0.491, '4': 0.308, '2': 0.194, '1/0': 0.122, '2/0': 0.0967, '4/0': 0.0608 };
const CALCS = [
  { id: 'ohm', t: 'Ohm\'s law & power', f: [['V', 'Volts'], ['I', 'Amps'], ['R', 'Ohms'], ['P', 'Watts']], note: 'Enter any two values.', run(v) {
    let { V, I, R, P } = v; const n = [V, I, R, P].filter(x => !isNaN(x)).length;
    if (n < 2) return 'Enter any two values.';
    if (isNaN(V)) V = !isNaN(I) && !isNaN(R) ? I * R : !isNaN(P) && !isNaN(I) ? P / I : Math.sqrt(P * R);
    if (isNaN(I)) I = !isNaN(R) ? V / R : P / V;
    if (isNaN(R)) R = V / I; if (isNaN(P)) P = V * I;
    return `V = <b>${V.toFixed(2)} V</b> · I = <b>${I.toFixed(3)} A</b> · R = <b>${R.toFixed(2)} Ω</b> · P = <b>${P.toFixed(1)} W</b>`; } },
  { id: 'fla', t: 'Motor current (approx.)', f: [['HP', 'Horsepower'], ['V', 'Volts', 480], ['ph', 'Phases (1 or 3)', 3], ['eff', 'Efficiency %', 88], ['pf', 'Power factor', 0.85]], run(v) {
    const W = v.HP * 746 / (v.eff / 100);
    const I = v.ph === 1 ? W / (v.V * v.pf) : W / (Math.sqrt(3) * v.V * v.pf);
    return `Full-load ≈ <b>${I.toFixed(1)} A</b> per line · locked-rotor (start) ≈ <b>${(I * 6).toFixed(0)} A</b>. Always use the nameplate FLA for overload settings.`; } },
  { id: 'ma', t: '4-20 mA scaling', f: [['lo', 'Value at 4 mA', 0], ['hi', 'Value at 20 mA', 150], ['mA', 'Loop current (mA)'], ['val', '...or process value']], run(v) {
    const out = [];
    if (!isNaN(v.mA)) out.push(`${v.mA} mA = <b>${(v.lo + (v.mA - 4) / 16 * (v.hi - v.lo)).toFixed(2)}</b> (${((v.mA - 4) / 16 * 100).toFixed(1)}%, ${(v.mA * 0.25).toFixed(2)} V across 250 Ω)`);
    if (!isNaN(v.val)) out.push(`${v.val} = <b>${(4 + (v.val - v.lo) / (v.hi - v.lo) * 16).toFixed(2)} mA</b>`);
    return out.join('<br>') || 'Enter a current or a value.'; } },
  { id: 'rtd', t: 'RTD (Pt100 / Pt1000)', f: [['r0', 'R at 0 °C (100 or 1000)', 100], ['T', 'Temperature °C'], ['R', '...or resistance Ω']], run(v) {
    const A = 3.9083e-3, B = -5.775e-7, out = [];
    if (!isNaN(v.T)) out.push(`${v.T} °C = <b>${(v.r0 * (1 + A * v.T + B * v.T * v.T)).toFixed(2)} Ω</b>`);
    if (!isNaN(v.R)) { const x = v.R / v.r0; const T = (-A + Math.sqrt(A * A - 4 * B * (1 - x))) / (2 * B); out.push(`${v.R} Ω = <b>${T.toFixed(1)} °C</b>`); }
    return out.join('<br>') || 'Enter a temperature or a resistance.'; } },
  { id: 'tc', t: 'Thermocouple (approx.)', f: [['type', 'Type (J or K)', 'J'], ['T', 'Hot-junction °C'], ['cj', 'Cold-junction (terminal) °C', 25], ['mV', '...or measured mV']], run(v) {
    const k = String(v.type).toUpperCase() === 'K' ? 0.041 : 0.0517, out = [];
    if (!isNaN(v.T)) out.push(`${v.T} °C with terminals at ${v.cj} °C → <b>${((v.T - v.cj) * k).toFixed(3)} mV</b> at the input`);
    if (!isNaN(v.mV)) out.push(`${v.mV} mV → <b>${(v.mV / k + v.cj).toFixed(1)} °C</b>`);
    return (out.join('<br>') || 'Enter a temperature or mV.') + '<br><span class="small">Linear approximation — real tables are slightly non-linear.</span>'; } },
  { id: 'vd', t: 'Voltage drop (copper)', f: [['A', 'Load amps'], ['L', 'One-way length (ft)'], ['awg', 'Wire size (AWG)', '12'], ['V', 'Supply volts', 120], ['ph', 'Phases (1 or 3)', 1]], run(v) {
    const r = AWG[String(v.awg)]; if (!r) return 'Sizes: ' + Object.keys(AWG).join(', ');
    const vd = (v.ph === 3 ? Math.sqrt(3) : 2) * v.L * v.A * r / 1000;
    return `Drop ≈ <b>${vd.toFixed(2)} V</b> (${(vd / v.V * 100).toFixed(1)}%). Aim for under 3% on branch circuits.`; } },
  { id: 'unb', t: 'Voltage unbalance', f: [['a', 'V L1-L2'], ['b', 'V L2-L3'], ['c', 'V L3-L1']], run(v) {
    const avg = (v.a + v.b + v.c) / 3, u = Math.max(Math.abs(v.a - avg), Math.abs(v.b - avg), Math.abs(v.c - avg)) / avg * 100;
    return `Average ${avg.toFixed(1)} V · unbalance <b>${u.toFixed(2)}%</b> — ${u < 1 ? 'OK' : u < 2 ? 'investigate' : u < 5 ? 'derate the motor, find the cause' : 'do NOT run motors'}.`; } },
  { id: 'xf', t: 'Transformer current', f: [['VA', 'VA rating', 150], ['V', 'Volts', 120], ['ph', 'Phases (1 or 3)', 1]], run(v) {
    return `Full-load current = <b>${(v.ph === 3 ? v.VA / (Math.sqrt(3) * v.V) : v.VA / v.V).toFixed(2)} A</b>`; } },
];

Object.assign(App, {
  openLearn(tab, id) {
    tab = tab || 'primers';
    const prim = PRIMERS.find(p => p.id === id) || PRIMERS[0];
    const plist = Track.primers().includes(prim) ? Track.primers() : Track.primers().concat([prim]);
    $('#modal').innerHTML = `<div class="modal-card learn"><h2>📚 Learn</h2>
      <nav class="tabs ltabs"><button data-lt="primers" class="${tab === 'primers' ? 'active' : ''}">Primers</button><button data-lt="calcs" class="${tab === 'calcs' ? 'active' : ''}">Calculators</button></nav>
      <div class="learn-body">${tab === 'primers'
        ? `<div class="lr-list">${plist.map(p => `<button class="${p === prim ? 'on' : ''}" data-pr="${p.id}">${p.t}</button>`).join('')}</div><article class="lr-art"><h3>${prim.t}</h3>${prim.b}</article>`
        : `<div class="calcs">${CALCS.map(c => `<div class="calc" data-calc="${c.id}"><h4>${c.t}</h4>${c.f.map(([k, l, d]) => `<label>${l}<input data-k="${k}" ${typeof d === 'string' ? 'type="text"' : 'type="number" step="any"'} value="${d !== undefined ? d : ''}"></label>`).join('')}<div class="calc-out small">${c.note || ''}</div></div>`).join('')}</div>`}</div>
      <div class="modal-btns"><button class="btn primary" id="lr-close">Close</button></div></div>`;
    $('#modal').style.display = 'flex';
    document.querySelectorAll('[data-lt]').forEach(b => b.onclick = () => this.openLearn(b.dataset.lt));
    document.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => this.openLearn('primers', b.dataset.pr));
    $('#lr-close').onclick = () => { $('#modal').style.display = 'none'; };
    document.querySelectorAll('[data-calc]').forEach(box => {
      const c = CALCS.find(x => x.id === box.dataset.calc);
      const go = () => {
        const v = {};
        box.querySelectorAll('input').forEach(i => { v[i.dataset.k] = i.type === 'text' ? (isNaN(parseFloat(i.value)) || i.dataset.k === 'type' || i.dataset.k === 'awg' ? i.value.trim() : parseFloat(i.value)) : parseFloat(i.value); });
        try { const h = c.run(v); box.querySelector('.calc-out').innerHTML = /NaN|Infinity/.test(h) ? 'Fill in the values.' : h; } catch (e) { box.querySelector('.calc-out').textContent = 'Check the inputs.'; }
      };
      box.querySelectorAll('input').forEach(i => i.oninput = go);
    });
  },
});

/* component cards link to a primer */
const CARD_PRIMER = { contactor: 'seal', overload: 'motor', cpt: 'xfmr', fuse: 'xfmr', disconnect: '3ph', pushbutton: 'seal', estop: 'safety', pilot: 'follow', motor: 'motor', tb: 'follow', sealin: 'seal', plc: 'plc', sinksource: 'plc', psu: 'plc', photoeye: 'plc', hoa: 'seal', float: 'seal', reversing: 'seal', safetyrelay: 'safety', lightcurtain: 'safety', guardswitch: 'safety', sto: 'safety', brakeres: 'vfd', vfd: 'vfd', pot: 'vfd', dmm: 'follow', clamp: 'clamp', megger: 'megger', ncvt: 'follow', rotation: '3ph', ghost: 'follow', grounding: 'xfmr', loto: 'follow', arcflash: 'ir', limit: 'plc', solenoid: 'plc', timer: 'seal', prox: 'plc', capprox: 'plc', throughbeam: 'plc', reed: 'plc', pswitch: 'plc', loop420: 'loop', rtd: 'temp', thermocouple: 'temp', ultrasonic: 'loop', flowsw: 'plc', encoder: 'vfd', zss: 'plc', ptc: 'temp' };
(function () {
  const rc = App.renderCotd;
  App.renderCotd = function (idx) {
    rc.call(this, idx);
    const c = COMPONENTS[this.cotdIdx];
    const pid = c.primer || CARD_PRIMER[c.id];
    const btns = document.querySelector('#cotd .cotd-btns');
    if (pid && btns) {
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = '📚 Read the primer';
      b.onclick = () => this.openLearn('primers', pid);
      btns.appendChild(b);
    }
  };
})();
