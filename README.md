# Balance Bubble Elevations

A 2D physics-based adventure puzzle game built with HTML5 Canvas, CSS, and vanilla JavaScript.

## Gameplay Overview

Keep multiple dynamically drifting balance meters inside their green **Safe Zones** to lift fragile glass bubbles and guide collectible treasures to their sky platforms without exceeding each bubble's impact limit.

- **Level 1 – Beginner Balance Challenge:** Calm floating room, 3 balance meters, 5 bubble impacts allowed, unlimited adjustment energy, and 3 objects (*Star Gem*, *Moon Crystal*, *Sun Orb*).
- **Level 2 – Advanced Balance Challenge:** Twilight floating room, 4 balance meters with tighter safe zones, patrolling moving blockers, 3 bubble impacts allowed, limited Adjustment Energy (`100`), and 3 objects (*Harmony Prism*, *Cloud Bell*, *Astra Core*).

## Controls

- `←` / `→` Arrows: Adjust the selected balance meter
- `1`–`4` / `Tab` or **Click / Touch Meter**: Switch and adjust balance meters
- `↑` / `↓` Arrows or **Elevation Slider**: Adjust Elevation Control (`0%` hover to `100%` boost)
- `A` / `D` or **Click / Touch Sky**: Guide bubble horizontally
- `SPACE`: Activate Balance Stabilizer
- `M`: Toggle sound mute
- `R`: Restart current level
- `ESC`: Pause / resume

## Running Locally & Testing

Start a static HTTP server in this directory:

```bash
python -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/index.html in any modern desktop browser.

Run the automated syntax and simulation test suite with Node.js:

```bash
npm test
```
