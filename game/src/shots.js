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
    // Same rule as tools.js: static ground never welds; the tower pad
    // does, so the cover tower anchors to it. Anchors and placed parts
    // weld, or the scene has no joints at all.
    if (other.isStatic && other.label === 'ground') continue;
    const a = body.bounds, b = other.bounds;
    if (a.max.x + 10 >= b.min.x && a.min.x - 10 <= b.max.x &&
        a.max.y + 10 >= b.min.y && a.min.y - 10 <= b.max.y) {
      weldTo(game.sim.world, game.sim.welds, body, other);
    }
  }
  return rec;
}

function runSteps(game, n) {
  for (let i = 0; i < n; i++) {
    // Mirror main.js: motors spin while testing, or a motor-triggered
    // scene never moves (runSteps bypasses the game loop).
    for (const p of game.sim.placed) {
      if (p.def.key === 'motor') {
        Matter.Body.setAngularVelocity(p.body,
          Math.min(p.body.angularVelocity + 0.03, 0.45));
      }
    }
    stepSim(game.sim);
  }
}

// Cover: a tower mid-collapse under the wrecking ball, parts flying.
// The tower is a proper welded stack — its layers sit 20 px apart, so
// each beam touches the one below and welds to it, and the base beams
// weld to the pad. The ball cannot topple it as one loose piece, so
// instead its wood joints snap and the top comes off in pieces, which
// is the collapse the challenge is about. Frozen at 260 steps, just
// after the first big hit.
export function shotCover(game) {
  const ch = game.challenge;
  put(game, 'wood', 580, 632);
  put(game, 'wood', 700, 632);
  put(game, 'wood', 640, 612, 0);
  put(game, 'wood', 580, 592);
  put(game, 'wood', 700, 592);
  put(game, 'wood', 640, 572, 0);
  put(game, 'wood', 580, 552);
  put(game, 'wood', 700, 552);
  put(game, 'wood', 640, 532, 0);
  put(game, 'wood', 640, 512, 0);
  put(game, 'wood', 640, 492, 0);
  put(game, 'block', 640, 472);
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

// Bridge holding: a flat deck — every beam at the same height, so the
// crate rolls across instead of catching on a step — with the crate
// mid-span and the HELD banner up. The beams weld to the anchor blocks,
// so the span genuinely holds.
export function shotBridge(game) {
  put(game, 'wood', 470, 632, 0);
  put(game, 'steel', 520, 632, 0);
  put(game, 'wood', 560, 632, 0);
  put(game, 'wood', 650, 632, 0);
  put(game, 'steel', 700, 632, 0);
  put(game, 'wood', 740, 632, 0);
  game.startTest();
  runSteps(game, 150);
  game.showResult({ held: true, stars: 3, note: 'Rock solid — and under budget.' });
  // Screenshot only: shrink the result banner to a corner badge so the
  // bridge and the crate over the river stay fully visible. Real
  // gameplay never adds this class, so play is unchanged.
  document.getElementById('banner').classList.add('compact');
  game.freezeShot = true;
}

// Domino chain mid-topple: a motor wheel the player built drives into
// the row, the first dominoes are already falling and the shelf ball is
// about to drop. A motor is the trigger a player can actually build —
// parts place flat, there is no rotate tool, so a ramp is a scene, not
// a build. Frozen mid-chain.
export function shotDomino(game) {
  put(game, 'motor', 300, 618, 0);
  game.tools.mouse = { x: -100, y: -100 };   // keep the ghost preview off screen
  game.startTest();
  runSteps(game, 150);
  game.freezeShot = true;
}

export const SHOTS = { cover: shotCover, vehicle: shotVehicle, bridge: shotBridge, domino: shotDomino };
