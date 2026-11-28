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

## Tools

| Tool | What it does |
|---|---|
| Multimeter | V AC, V DC, Ω/continuity between any two terminals (red & black probes) |
| Clamp meter | Motor current per phase — spot single-phasing and stalls |
| Hand | Inspect, operate, reset, replace parts, tug-test and re-terminate wires |
| Disconnect | Turn off and apply your lock & tag (LOTO) |
| Prints | Schematic with wire numbers that match the ferrule tags in the panel |
| PLC laptop | Online ladder logic view with live I/O (Expert) |

## Difficulty levels

- **Beginner** (15 scenarios) – single obvious faults, live-voltage print overlay, cheap hints
- **Intermediate** (15) – control circuit faults (contacts, seal-in, loose wiring)
- **Advanced** (15) – 3-phase power, single-phasing, open windings, transformer fuses
- **Expert** (15) – PLC-controlled conveyor: sensors, output modules, feedback faults

## Scoring

Start at 1000. Points come off for time over 4 minutes, hints, replacing parts that weren't bad,
safety violations (working without LOTO, not verifying zero energy, ohms on a live circuit),
and not test-running the machine after the repair.

## Code layout

```
js/solver.js      circuit solver (AC phasors + DC, ohmmeter)
js/components.js  component models + drawings
js/sim.js         simulation loop
js/machines.js    panel layouts and wiring for both machines
js/scenarios.js   faults, work orders, hints, explanations
js/schematics.js  electrical prints
js/plcview.js     PLC online ladder view
js/app.js         UI, tools, safety, scoring
```

Adding a scenario = add an entry to `SCENARIOS` with a `setup(sim)` that injects a fault.

*Training simulation only. Follow NFPA 70E and your site's electrical safety program on real equipment.*
