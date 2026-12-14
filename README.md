# Controls Troubleshooting Simulator

An interactive, browser-based trainer for troubleshooting industrial electrical and control problems.
You walk up to a broken machine, see the control panel, operator station and motor, and use real
tools to find and fix the fault — no multiple-choice prompts.

## Run it

It's a static site with no build step.

- **Locally:** open `index.html` in a browser.
- **GitHub Pages:** Settings → Pages → deploy from branch, root folder.

## What's simulated

Every meter reading comes from a circuit solver (complex nodal analysis) running the actual wiring:

- 480 V 3-phase feed, disconnect, power fuses, contactor, overload relay, 5 HP motor
- 480:120 V control transformer with primary/secondary fuses
- Hard-wired 3-wire start/stop control with seal-in, E-stop and pilot lights (Conveyor 1)
- 24 VDC power supply, PLC with sinking inputs / sourcing outputs, PNP photo-eye (Conveyor 2)

## What's on the home page

- **Training track** switch: **Industrial automation** (13 levels, 325 scenarios) or **HVAC/R** (25 scenarios). Random fault, the daily challenge, Double trouble, Breakdown shift, drills, the builder, progress, badges and the component library only use the track you pick. The choice is saved in your browser
- **Review queue** (spaced repetition): a job you don't fix, use hints on, take a safety hit on or score under 800 comes back 1 day later. Clean replays push it out to 3 and then 7 days until it's mastered; a miss starts it over
- **Difficulty tags**: every scenario is Easy, Medium or Hard within its level (`js/track.js`), with a filter on each level card
- **Guided tutorial** that walks you through a full job step by step
- **Random fault** from every scenario, and a **daily challenge** that's the same for everyone each day
- **Component of the day** (33 components) with how it works, common failures, how to test it, a YouTube link and a "try a fault" button. Pin a specific video by setting `video` on an entry in `js/library.js`
- **Progress**: per-level completion, badges and a weak-spots report (saved in your browser)

## Tools

| Tool | What it does |
|---|---|
| Multimeter | V AC, V DC, Ω/continuity, LoZ (ghost voltage), MΩ 500 V insulation test |
| Tick tester | Non-contact AC voltage detector (fooled by ghost voltage, blind to DC) |
| Rotation meter | Phase presence and 1-2-3 / 3-2-1 sequence |
| Clamp meter | AC/DC amps on any conductor (motor leads, feeders, coils, heaters, 24 V circuits) |
| Thermal camera | Infrared view of the panel: hot connections, overloaded parts, dragging motors |
| Power-quality meter | Line voltages, unbalance, frequency, THD, waveform and a sag recorder |
| Loop calibrator | Measure 4-20 mA in series, simulate transmitters/RTDs/thermocouples, source into PLC inputs |
| µF (on the multimeter) | Capacitor test for run capacitors |
| PLC forcing | Force inputs/outputs from the online view (−100 if you leave one in) |
| Hand | Inspect, operate, reset, replace parts, tug-test and re-terminate wires |
| Disconnect | Turn off and apply your lock & tag (LOTO) |
| Prints | Schematic with wire numbers that match the ferrule tags in the panel |
| PLC laptop | Online ladder logic view with live I/O (Expert) |

## Difficulty levels

350 scenarios, 25 in each of 14 levels:

- **Beginner** – lamps, fuses, E-stops, limit switches, air supply, sensor basics; live-voltage prints and cheap hints
- **Intermediate** – contacts, seal-in circuits, loose wiring, timers, relays, solenoid valves, pressure switches
- **Advanced** – 3-phase power, single-phasing, hot connections, wrong taps/coils/fuses, heaters
- **Expert** – PLC machines with prox, through-beam, reed switches, 4-20 mA transmitters and RTDs
- **Specialty Machines** – reversing starter, lift station (H-O-A + floats), booster pump skid
- **Safety Circuits** – light curtains, guard switches, pull-cords, safety relays, redundant contactors, Safe Torque Off
- **VFDs** – fault codes, parameters, braking resistor, cooling, encoder, motor thermistor
- **Tough Calls** – intermittents, ghost voltage, noise, thermocouples, wet insulation, reversed rotation
- **Motor Starters** – wye-delta (star-delta) and two-speed, two-winding starters
- **HVAC/R** – split-system air conditioner: thermostat, 24 V controls, run capacitor, PSC compressor and fans, pressure switches, refrigerant gauges
- **Compressed Air** – load/unload compressor: pressure switch, unloader and drain solenoids, drain timer, high-temperature switch, receiver and safety valve
- **Standby Power** – diesel generator (battery, charger, block heater, controller shutdowns) and automatic transfer switch (time delays, sensing, rotation); two-source lockout
- **Industrial Networks** – EtherNet/IP conveyor: PLC, managed switch, remote I/O, networked drive, HMI; link LEDs, ping, cable tester, IPs, VLANs, keying, noise
- **Thermal Probes** – batch oven: type K thermocouple, PID controller and SSR, latching high-limit, 3-wire RTD recorder, airflow switch, motor PTC relay

Other ways to play: **Double trouble** (two faults at once), **Breakdown shift** (three calls with a downtime bill),
**print-reading drills**, a **scenario builder** with share links, an **operator interview** and a graded **repair report**.
The **Learn** page has theory primers and field calculators. The site installs as an offline app, and progress can be
backed up and restored.

Every job starts with a PPE briefing from the panel's arc flash label, and locking out walks you through a LOTO checklist. After each job you see the **expert path**: the measurements an experienced tech would take, with the real readings, compared against yours and drawable on the panel.

## Scoring

Start at 1000. Points come off for time over 4 minutes, hints, replacing parts that weren't bad,
safety violations (working without LOTO, not verifying zero energy, ohms on a live circuit),
wrong PPE or LOTO steps, and not test-running the machine after the repair. The machine must be
left ready to run (disconnect on, overload reset, E-stop released, faults cleared).

## Code layout

```
js/solver.js      circuit solver (AC phasors + DC, ohmmeter)
js/components.js  component models + drawings
js/sim.js         simulation loop
js/machines.js    panel layouts and wiring for both machines
js/components2.js selector, float, tank, pot, VFD, safety relay
js/scenarios.js   faults, work orders, hints, explanations
js/paths.js       expert troubleshooting path for every scenario
js/schematics2.js prints for the specialty machines
js/library.js     component-of-the-day library
js/home.js        home page, progress, badges, tutorial
js/track.js       training tracks, difficulty tags, review queue
js/app2.js        expert path, PPE briefing, LOTO checklist
js/audio.js       sound effects
js/schematics.js  electrical prints
js/plcview.js     PLC online ladder view
js/app.js         UI, tools, safety, scoring
```

Adding a scenario = add an entry to `SCENARIOS` with a `setup(sim)` that injects a fault.

*Training simulation only. Follow NFPA 70E and your site's electrical safety program on real equipment.*
