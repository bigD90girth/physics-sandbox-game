// Screenshot scenes: preset builds for ?shot=, so each screenshot shows
// the game at a dramatic moment without a human playing it. A scene
// builds its parts, then (for action shots) runs the simulation a fixed
// number of steps and freezes — the frame the screenshot takes.

import { PARTS, weldTo } from './parts.js';
import { stepSim } from './simulate.js';

// Place one part through the same path the player uses, so welds form.
function put(game, key, x, y, angle = 0) {
  const def = PARTS[key];
  const body = def.body(x, y, angle);
  Matter.Composite.add(game.sim.world, body);
  Matter.Body.setStatic(body, true);
  const rec = { body, def, home: { x, y, angle }, alive: true };
  game.sim.placed.push(rec);
  game.sim.spent += def.cost;
  for (const other of Matter.Composite.allBodies(game.sim.world)) {
    if (other === body) continue;
    // Same rule as tools.js: static scenery never welds; anchors and
    // placed parts do, or the scene has no joints at all.
    if (other.isStatic && (other.label === 'ground' || other.label === 'pad')) continue;
    const a = body.bounds, b = other.bounds;
    if (a.max.x + 10 >= b.min.x && a.min.x - 10 <= b.max.x &&
        a.max.y + 10 >= b.min.y && a.min.y - 10 <= b.max.y) {
      weldTo(game.sim.world, game.sim.welds, body, other);
    }
  }
  return rec;
}

function runSteps(game, n) {
  for (let i = 0; i < n; i++) stepSim(game.sim);
}

// Cover: a tower mid-collapse under the wrecking ball, parts flying.
export function shotCover(game) {
  const ch = game.challenge;
  put(game, 'wood', 580, 600);
  put(game, 'wood', 700, 600);
  put(game, 'wood', 640, 560, 0);
  put(game, 'wood', 580, 520);
  put(game, 'wood', 700, 520);
  put(game, 'steel', 640, 480, 0);
  put(game, 'wood', 610, 440);
  put(game, 'wood', 670, 440);
  put(game, 'wood', 640, 400, 0);
  put(game, 'block', 640, 360);
  put(game, 'ball', 560, 380);
  game.startTest();
  runSteps(game, 260);
  game.freezeShot = true;
}
// over the pit, wheels still on their axles. Frozen at 20 steps, when
// the frame is centred over the gap.
export function shotVehicle(game) {
  put(game, 'wood', 480, 580, 0);
  put(game, 'wood', 480, 540, 0);
  put(game, 'wheel', 440, 618);
  put(game, 'wheel', 520, 618);
  put(game, 'steel', 480, 560, 0);
  put(game, 'block', 480, 548);
  game.tools.mouse = { x: -100, y: -100 };   // keep the ghost preview off screen
  game.startTest();
  runSteps(game, 20);
  game.freezeShot = true;
}

// Build mode: half a bridge, ghost beam snapping into place, budget shown.
export function shotBuild(game) {
  put(game, 'wood', 470, 632, 0);
  put(game, 'wood', 560, 632, 0);
  put(game, 'steel', 640, 632, 0);
  game.tools.selected = 'wood';
  game.tools.mouse = { x: 720, y: 632 };
  game.freezeShot = true;
}

// Result: bridge holding the crate, HELD banner up. Beams rest on the
// cliff tops and weld to the anchor blocks, so the span genuinely holds.
export function shotResult(game) {
  put(game, 'wood', 470, 632, 0);
  put(game, 'wood', 560, 632, 0);
  put(game, 'wood', 650, 632, 0);
  put(game, 'wood', 740, 632, 0);
  put(game, 'steel', 515, 616, 0);
  put(game, 'steel', 695, 616, 0);
  game.startTest();
  runSteps(game, 150);
  game.showResult({ held: true, stars: 3, note: 'Rock solid — and under budget.' });
  game.freezeShot = true;
}

export const SHOTS = { cover: shotCover, vehicle: shotVehicle, build: shotBuild, result: shotResult };
